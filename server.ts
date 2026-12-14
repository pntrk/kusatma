/**
 * Kuşatma çok oyunculu sunucusu. Oyunun gerçeği server/world.ts'tedir; burası yalnızca ağ:
 * - HTTP: oturum açma, emirler, takas, baskın, telsiz. Her istek gizli oturum anahtarıyla gelir
 *   (Authorization: Bearer <anahtar>); oyuncu kimliği anahtardan bulunur, istemci kim olduğunu söyleyemez.
 * - WebSocket: şehir görünümü herkese, oyuncunun kendi durumu ve gece sonucu yalnızca ona gider.
 *   WebSocket'ten şehre yazılamaz; yalnızca kimlik doğrulanır.
 *
 * Ayarlar (ortam değişkeni):
 *   TURN_SECONDS        bir turun uzunluğu, varsayılan 43200 (12 saat)
 *   EARLY_WHEN_READY    herkes hazırsa gece erken çöksün mü, varsayılan true
 *   DATA_FILE           kayıt dosyası, varsayılan ./data/world.json
 *   PORT                varsayılan 3000
 *   ADMIN_TOKEN         yönetim uçları ve şehir ayarları (tur süresi, sezon) için; boşsa ikisi de kapalı
 *   RATE_PER_MIN        oyuncu başına dakikada en çok istek (yazan uçlar), varsayılan 90
 *   EVENT_LOG           olay kaydı (satır başına bir JSON), varsayılan ./data/events.jsonl; "off" kapatır
 */
import express, { type Request, type Response } from 'express';
import { appendFile, mkdirSync } from 'fs';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { debouncedSaver, fileStore, saveNightSnapshot } from './server/persist';
import { sha256Hex } from './server/sha256';
import { World, type NightResult, type PlayerRecord, type WorldEvent } from './server/world';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const TURN_SECONDS = Math.max(30, Number(process.env.TURN_SECONDS ?? 43200));
const EARLY_WHEN_READY = process.env.EARLY_WHEN_READY !== 'false';
const DATA_FILE = process.env.DATA_FILE ?? path.join(__dirname, 'data', 'world.json');
const SEASON_TURNS = Math.max(5, Number(process.env.SEASON_TURNS ?? 55));
const JOIN_UNTIL_TURN = Math.max(1, Number(process.env.JOIN_UNTIL_TURN ?? 10));
const LATE_JOIN_UNTIL_TURN = process.env.LATE_JOIN_UNTIL_TURN ? Math.max(1, Number(process.env.LATE_JOIN_UNTIL_TURN)) : undefined;
const JOIN_CODE = process.env.JOIN_CODE ?? '';
const MAX_PLAYERS = Math.max(2, Number(process.env.MAX_PLAYERS ?? 10));
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? '';
/** Bir adresten saatte en çok kaç yeni sığınak açılabilir. */
const JOINS_PER_HOUR = Math.max(1, Number(process.env.JOINS_PER_HOUR ?? 5));
/** Oyuncu (ya da adres) başına dakikada en çok yazma isteği. */
const RATE_PER_MIN = Math.max(10, Number(process.env.RATE_PER_MIN ?? 90));
const EVENT_LOG = process.env.EVENT_LOG ?? path.join(__dirname, 'data', 'events.jsonl');
const AUTH_WEBHOOK_URL = process.env.AUTH_WEBHOOK_URL ?? '';
const SNAPSHOT_RETENTION_DAYS = Math.max(1, Number(process.env.SNAPSHOT_RETENTION_DAYS ?? 14));

const store = fileStore(DATA_FILE);
const world = new World(
  {
    turnSeconds: TURN_SECONDS,
    earlyWhenAllReady: EARLY_WHEN_READY,
    seasonTurns: SEASON_TURNS,
    joinUntilTurn: JOIN_UNTIL_TURN,
    ...(LATE_JOIN_UNTIL_TURN ? { lateJoinUntilTurn: LATE_JOIN_UNTIL_TURN } : {}),
    joinCode: JOIN_CODE,
    maxPlayers: MAX_PLAYERS,
  },
  store.load() ?? undefined,
);
const joinLog = new Map<string, number[]>();
const saver = debouncedSaver(store, () => world.data);
world.onChange = () => saver.schedule();

// Olay kaydı: kim, ne, hangi tur. Şikâyet incelemesi ve kapalı deneme analizi için; sırayla eklenir.
function logEvent(e: WorldEvent | (Record<string, unknown> & { type: string })) {
  if (EVENT_LOG === 'off') return;
  appendFile(EVENT_LOG, JSON.stringify({ t: new Date().toISOString(), ...e }) + '\n', () => {});
}
if (EVENT_LOG !== 'off') mkdirSync(path.dirname(EVENT_LOG), { recursive: true });
world.onEvent = logEvent;
world.beforeNight = () => {
  saveNightSnapshot(DATA_FILE, world.data, SNAPSHOT_RETENTION_DAYS);
};

function ipHashOf(req: Request): string | undefined {
  const ip = req.ip ?? '';
  if (!ip) return undefined;
  const isLoopback = ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1';
  if (isLoopback && process.env.ENFORCE_LOCAL_IP_FILTER !== 'true') return undefined;
  return sha256Hex(`ip:${ip}`).slice(0, 20);
}

/** Kayan pencereli istek sınırı: anahtar → son bir dakikadaki istek zamanları. */
const rateLog = new Map<string, number[]>();
function rateLimited(key: string, now = Date.now()): boolean {
  const recent = (rateLog.get(key) ?? []).filter((t) => t > now - 60_000);
  recent.push(now);
  rateLog.set(key, recent);
  return recent.length > RATE_PER_MIN;
}
setInterval(() => {
  const cutoff = Date.now() - 60_000;
  for (const [k, list] of rateLog) if (!list.some((t) => t > cutoff)) rateLog.delete(k);
}, 60_000).unref();

/** Oyuncu kimliği → açık bağlantıları. */
const sockets = new Map<string, Set<WebSocket>>();
let wss: WebSocketServer;

const isOnline = (id: string) => (sockets.get(id)?.size ?? 0) > 0;

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function sendTo(playerId: string, msg: unknown) {
  for (const ws of sockets.get(playerId) ?? []) send(ws, msg);
}

function broadcastCity() {
  const payload = { type: 'city:sync', state: world.publicCity(isOnline) };
  for (const ws of wss.clients) send(ws, payload);
}

function pushMe(p: PlayerRecord) {
  sendTo(p.id, { type: 'game:sync', me: world.me(p) });
}

function pushScavenge(playerId: string) {
  const p = world.data.players[playerId];
  if (!p || p.bot) return;
  sendTo(playerId, { type: 'scavenge:sync', view: world.getScavengeView(p) });
}

/** Sunucuda durumu başkası yüzünden değişen oyunculara (ortak tüccar, takas, yeni komşu) güncel durum. */
function flushDirty(except?: string) {
  for (const id of world.dirty) {
    const p = world.data.players[id];
    if (p && id !== except) pushMe(p);
  }
  world.dirty.clear();
}

function deliverNight(results: Map<string, NightResult> | null) {
  if (!results) return;
  for (const id of results.keys()) world.dirty.delete(id);
  for (const [id, r] of results) {
    const p = world.data.players[id];
    if (!p) continue;
    sendTo(id, { type: 'game:night', before: r.before, after: r.after, me: world.me(p) });
  }
  flushDirty();
  broadcastCity();
}

function optionalPlayer(req: Request): PlayerRecord | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return token ? world.authenticate(token, ipHashOf(req)) : null;
}

function auth(req: Request, res: Response): PlayerRecord | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const p = world.authenticate(token, ipHashOf(req));
  if (!p) res.status(401).json({ error: 'Oturum geçersiz. Sayfayı yenileyip yeniden katıl.' });
  else res.locals.playerId = p.id;
  return p;
}

function reply<T>(res: Response, r: { ok: true; value: T } | { ok: false; error: string; status?: number }, body: (v: T) => unknown) {
  if (!r.ok) {
    res.status(r.status ?? 400).json({ error: r.error });
    return false;
  }
  res.json(body(r.value));
  return true;
}

async function startServer() {
  const app = express();
  // Barındırma bir vekil arkasındaysa gerçek istemci adresi (katılım sınırı için).
  if (process.env.TRUST_PROXY) app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  // Yazan uçlara oyuncu (anahtar) ya da adres başına hız sınırı; yönetim uçları hariç.
  app.use('/api', (req, res, next) => {
    if (req.method !== 'POST' || req.path.startsWith('/admin/')) return next();
    const header = req.headers.authorization ?? '';
    // Anahtar başına sınır yalnız geçerli oturuma: uydurma anahtarla her istekte yeni kova açılmasın
    // (aksi halde doğrulama kodu sınırsız denenebilirdi).
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const key = token && world.authenticate(token) ? `t:${token.slice(0, 33)}` : `ip:${req.ip ?? 'unknown'}`;
    if (rateLimited(key)) {
      res.status(429).json({ error: 'Çok hızlı istek gönderiyorsun; biraz bekleyip tekrar dene.' });
      return;
    }
    next();
  });
  // Oyuncunun şehirdeki etkileşimleri olay kaydına (takas, anlaşma, paylaşım, telsiz, ad).
  const LOGGED = /^\/api\/(city\/(trade|pact|radio)|game\/(rename|restart))/;
  app.use((req, res, next) => {
    if (req.method === 'POST' && LOGGED.test(req.path)) {
      res.on('finish', () => {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const { text: _text, ...rest } = body;
        logEvent({
          type: 'action',
          turn: world.data.turn,
          season: world.data.season ?? 1,
          path: req.path,
          status: res.statusCode,
          playerId: res.locals.playerId as string | undefined,
          body: rest,
        });
      });
    }
    next();
  });
  // Her istekten sonra, isteği gönderen dışında durumu değişen oyunculara güncel durum gider.
  // (Baskınlar artık gece emri: gece çözümüyle birlikte gelir.)
  app.use((_req, res, next) => {
    res.on('finish', () => flushDirty(res.locals.playerId as string | undefined));
    next();
  });
  const httpServer = createServer(app);
  wss = new WebSocketServer({ server: httpServer });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, turn: world.data.turn });
  });

  app.get('/api/city', (_req, res) => {
    res.json(world.publicCity(isOnline));
  });

  // Oturum: yeni oyuncu sunucuda yeni bir oyun açar. Anahtar yalnızca burada bir kez döner.
  app.post('/api/session/join', (req, res) => {
    const blocked = world.joinBlocker(req.body?.code);
    if (blocked) {
      res.status(blocked.status).json({ error: blocked.error });
      return;
    }
    const ip = req.ip ?? 'unknown';
    const hourAgo = Date.now() - 3_600_000;
    const recent = (joinLog.get(ip) ?? []).filter((t) => t > hourAgo);
    if (recent.length >= JOINS_PER_HOUR) {
      res.status(429).json({ error: 'Bu adresten çok fazla yeni sığınak açıldı; biraz sonra dene.' });
      return;
    }
    joinLog.set(ip, [...recent, Date.now()]);
    const difficulty = req.body?.difficulty === 'hardcore' ? 'hardcore' : 'standard';
    const { player, token } = world.join(req.body?.name, { ipHash: ipHashOf(req), difficulty });
    res.json({ token, me: world.me(player), city: world.publicCity(isOnline) });
    broadcastCity();
  });

  // Şifresiz e-posta ile sığınak bağlama / başka cihaza taşıma
  app.post('/api/account/request-code', async (req, res) => {
    // E-posta servisi yokken kod yanıtta döner; bağlı bir sığınağın kodunu böyle vermek, e-postayı
    // bilen herkese o sığınağı devralma yolu olurdu. Cihaz taşıma e-posta servisi ister.
    if (!AUTH_WEBHOOK_URL && world.hasAccountEmail(req.body?.email)) {
      res.status(503).json({ error: 'E-posta servisi bağlı değil; sığınak başka cihaza taşınamıyor.' });
      return;
    }
    const r = world.requestAccountCode(req.body?.email);
    if (!r.ok) {
      res.status(r.status ?? 400).json({ error: r.error });
      return;
    }
    if (AUTH_WEBHOOK_URL) {
      try {
        await fetch(AUTH_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: r.value.email,
            code: r.value.code,
            cityName: world.data.cityName,
          }),
        });
      } catch {
        res.status(502).json({ error: 'Doğrulama e-postası gönderilemedi; daha sonra tekrar dene.' });
        return;
      }
    }
    res.json({
      ok: true,
      email: r.value.email,
      ...(r.value.existingShelterName ? { existingShelterName: r.value.existingShelterName } : {}),
      // E-posta servisi bağlı değilken kapalı denemede tek kullanımlık kod doğrudan döner.
      ...(!AUTH_WEBHOOK_URL ? { devCode: r.value.code } : {}),
    });
  });

  app.post('/api/account/verify-code', (req, res) => {
    const current = optionalPlayer(req);
    const r = world.verifyAccountCode(req.body?.email, req.body?.code, current);
    if (!r.ok) {
      res.status(r.status ?? 400).json({ error: r.error });
      return;
    }
    res.locals.playerId = r.value.player.id;
    res.json({
      ok: true,
      bound: r.value.bound,
      ...(r.value.token ? { token: r.value.token } : {}),
      me: world.me(r.value.player),
      city: world.publicCity(isOnline),
    });
  });

  app.post('/api/account/logout-all', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const r = world.logoutAllDevices(p);
    if (!r.ok) {
      res.status(r.status ?? 400).json({ error: r.error });
      return;
    }
    for (const ws of sockets.get(p.id) ?? []) ws.close();
    sockets.delete(p.id);
    res.json({ token: r.value.token, me: world.me(p) });
  });

  app.get('/api/game/me', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    res.json({ me: world.me(p), city: world.publicCity(isOnline) });
  });

  app.post('/api/game/rename', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    world.rename(p, req.body?.name);
    res.json({ me: world.me(p) });
    broadcastCity();
  });

  app.post('/api/game/actions', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const actions = Array.isArray(req.body?.actions) ? (req.body.actions as unknown[]) : [];
    const r = world.applyActions(p, actions);
    if (!r.ok) {
      // Hata olsa da istemci sunucudaki gerçek durumla yeniden eşitlenir.
      res.status(r.status ?? 400).json({ error: r.error, me: world.me(p) });
      return;
    }
    res.json({ me: world.me(p) });
  });

  app.post('/api/game/undo', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    reply(res, world.undo(p), () => ({ me: world.me(p) }));
  });

  app.post('/api/game/ready', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const r = world.setReady(p, req.body?.ready !== false);
    if (reply(res, r, () => ({ me: world.me(p) }))) {
      if (r.ok && r.value.resolved) deliverNight(r.value.resolved);
      else broadcastCity();
    }
  });

  app.post('/api/game/restart', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const diff = req.body?.difficulty === 'hardcore' ? 'hardcore' : req.body?.difficulty === 'standard' ? 'standard' : undefined;
    const dayOneForce = p.state.day === 1 && req.body?.force === true;
    if (reply(res, world.restart(p, diff, dayOneForce), () => ({ me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/radio', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const r = world.radio(p, req.body?.text, {
      channel: req.body?.channel,
      recipientId: req.body?.recipientId,
    });
    if (reply(res, r, (msg) => ({ ok: true, msg, me: world.me(p) })) && r.ok) {
      if ((r.value.channel ?? 'public') === 'public') broadcastCity();
    }
  });

  app.post('/api/city/report', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    reply(res, world.reportPlayer(p, req.body?.targetPlayerId, req.body?.reason), () => ({ ok: true }));
  });

  app.post('/api/city/trade/create', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.createOffer(p, req.body ?? {}), (offer) => ({ offer, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/trade/cancel', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.cancelOffer(p, req.body?.offerId), (offer) => ({ offer, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/trade/accept', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const r = world.acceptOffer(p, req.body?.offerId);
    if (reply(res, r, (offer) => ({ offer, me: world.me(p) })) && r.ok) {
      const seller = world.data.players[r.value.sellerId];
      if (seller) pushMe(seller);
      broadcastCity();
    }
  });

  // Anlaşmalar: ittifak, ateşkes, haraç.
  app.post('/api/city/pact/propose', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.proposePact(p, req.body ?? {}), (pact) => ({ pact, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/pact/respond', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.respondPact(p, req.body?.pactId, req.body?.accept === true), (pact) => ({ pact, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/pact/cancel', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.cancelPact(p, req.body?.pactId), (pact) => ({ pact, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/pact/break', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.breakPact(p, req.body?.pactId), (pact) => ({ pact, me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/pact/share', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.shareAllianceResource(p, req.body ?? {}), (info) => ({ ...info, me: world.me(p) }))) {
      broadcastCity();
    }
  });

  // Canlı oda oda gece keşfi ve aynı mekânda çok oyunculu karşılaşma
  app.post('/api/scavenge/start', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const charId = typeof req.body?.charId === 'string' ? req.body.charId : undefined;
    const r = world.startScavenge(p, charId);
    if (reply(res, r, (v) => ({ view: v.view, me: world.me(p) })) && r.ok) {
      for (const pid of r.value.participantIds) {
        if (pid !== p.id) pushScavenge(pid);
      }
    }
  });

  app.post('/api/scavenge/action', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    const action = req.body?.action;
    if (!action || typeof action !== 'object') {
      res.status(400).json({ error: 'Geçersiz keşif eylemi.' });
      return;
    }
    const r = world.scavengeAction(p, action);
    if (reply(res, r, (v) => ({ view: v.view, extracted: v.extracted, me: world.me(p) })) && r.ok) {
      for (const pid of r.value.participantIds) {
        if (pid !== p.id) pushScavenge(pid);
      }
      if (r.value.extracted) broadcastCity();
    }
  });

  // Yönetim (kapalı deneme): ADMIN_TOKEN tanımlıysa açılır.
  const admin = (req: Request, res: Response): boolean => {
    const header = req.headers.authorization ?? '';
    if (!ADMIN_TOKEN || header !== `Bearer ${ADMIN_TOKEN}`) {
      res.status(404).json({ error: 'Bulunamadı.' });
      return false;
    }
    return true;
  };

  // Şehir ayarları (ad, tur süresi, sezon uzunluğu) herkesi etkiler: yalnız yönetici değiştirir.
  // Oyuncu oturumuyla gelen istek reddedilir; aksi halde biri turu 60 saniyeye indirip rakiplerinin gecesini atlatabilirdi.
  app.post('/api/city/config', (req, res) => {
    const header = req.headers.authorization ?? '';
    if (!ADMIN_TOKEN || header !== `Bearer ${ADMIN_TOKEN}`) {
      res.status(403).json({ error: 'Şehir ayarlarını yalnız sunucu yöneticisi değiştirebilir.' });
      return;
    }
    if (reply(res, world.configureLobby(req.body ?? {}), () => ({ city: world.publicCity(isOnline) }))) {
      for (const p of Object.values(world.data.players)) pushMe(p);
      broadcastCity();
    }
  });

  app.get('/api/admin/players', (req, res) => {
    if (!admin(req, res)) return;
    res.json({
      turn: world.data.turn,
      season: world.data.season ?? 1,
      players: Object.values(world.data.players).map((p) => ({
        id: p.id,
        name: p.name,
        day: p.state.day,
        ready: p.ready,
        waiting: Boolean(p.waiting),
        finished: Boolean(p.state.gameOver),
        online: isOnline(p.id),
      })),
    });
  });

  app.get('/api/admin/analytics', (req, res) => {
    if (!admin(req, res)) return;
    res.json(world.analyticsSummary());
  });

  app.post('/api/admin/night', (req, res) => {
    if (!admin(req, res)) return;
    deliverNight(world.resolveNight());
    res.json({ turn: world.data.turn });
  });

  app.post('/api/admin/end-season', (req, res) => {
    if (!admin(req, res)) return;
    const result = world.endSeason();
    for (const p of Object.values(world.data.players)) pushMe(p);
    broadcastCity();
    res.json({ result });
  });

  app.post('/api/admin/kick', (req, res) => {
    if (!admin(req, res)) return;
    const r = world.kick(req.body?.playerId);
    if (reply(res, r, (name) => ({ kicked: name }))) broadcastCity();
  });

  // WebSocket: yalnızca kimlik doğrulama ve dinleme. Şehre buradan yazılamaz.
  wss.on('connection', (ws) => {
    let playerId: string | null = null;
    send(ws, { type: 'city:sync', state: world.publicCity(isOnline) });
    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw)) as { type?: string; token?: string };
        if (data.type === 'player:hello' && !playerId) {
          const p = world.authenticate(data.token);
          if (!p) return;
          playerId = p.id;
          if (!sockets.has(p.id)) sockets.set(p.id, new Set());
          sockets.get(p.id)!.add(ws);
          pushMe(p);
          broadcastCity();
        }
      } catch {
        // bozuk mesaj yok sayılır
      }
    });
    ws.on('close', () => {
      if (!playerId) return;
      const set = sockets.get(playerId);
      set?.delete(ws);
      if (set && set.size === 0) sockets.delete(playerId);
      broadcastCity();
    });
  });

  // Ortak saat: tur süresi dolunca bütün gecelerin birlikte çözülmesi.
  setInterval(() => deliverNight(world.tick()), 5000);
  // Canlı çok oyunculu karşılaşma zaman aşımı (15 sn): kimse diğerinin gecesini kilitleyemez.
  setInterval(() => {
    for (const pid of world.tickScavengeTimeouts()) pushScavenge(pid);
  }, 2000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => {
      saver.flush();
      process.exit(0);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `KUŞATMA sunucusu http://0.0.0.0:${PORT} · tur ${TURN_SECONDS} sn · sezon ${SEASON_TURNS} tur (katılım ${JOIN_UNTIL_TURN}. tura kadar) · ` +
        `${JOIN_CODE ? 'davet kodlu' : 'açık katılım'} · en çok ${MAX_PLAYERS} sığınak · yönetim ${ADMIN_TOKEN ? 'açık' : 'kapalı'} · kayıt ${DATA_FILE}`,
    );
  });
}

startServer();
