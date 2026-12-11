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
 */
import express, { type Request, type Response } from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { debouncedSaver, fileStore } from './server/persist';
import { World, type NightResult, type PlayerRecord } from './server/world';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const TURN_SECONDS = Math.max(30, Number(process.env.TURN_SECONDS ?? 43200));
const EARLY_WHEN_READY = process.env.EARLY_WHEN_READY !== 'false';
const DATA_FILE = process.env.DATA_FILE ?? path.join(__dirname, 'data', 'world.json');
const SEASON_TURNS = Math.max(5, Number(process.env.SEASON_TURNS ?? 55));
const JOIN_UNTIL_TURN = Math.max(1, Number(process.env.JOIN_UNTIL_TURN ?? 10));
const JOIN_CODE = process.env.JOIN_CODE ?? '';
const MAX_PLAYERS = Math.max(2, Number(process.env.MAX_PLAYERS ?? 10));
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? '';
/** Bir adresten saatte en çok kaç yeni sığınak açılabilir. */
const JOINS_PER_HOUR = Math.max(1, Number(process.env.JOINS_PER_HOUR ?? 5));

const store = fileStore(DATA_FILE);
const world = new World(
  {
    turnSeconds: TURN_SECONDS,
    earlyWhenAllReady: EARLY_WHEN_READY,
    seasonTurns: SEASON_TURNS,
    joinUntilTurn: JOIN_UNTIL_TURN,
    joinCode: JOIN_CODE,
    maxPlayers: MAX_PLAYERS,
  },
  store.load() ?? undefined,
);
const joinLog = new Map<string, number[]>();
const saver = debouncedSaver(store, () => world.data);
world.onChange = () => saver.schedule();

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

function auth(req: Request, res: Response): PlayerRecord | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const p = world.authenticate(token);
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
    const { player, token } = world.join(req.body?.name);
    res.json({ token, me: world.me(player), city: world.publicCity(isOnline) });
    broadcastCity();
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
    if (reply(res, world.restart(p), () => ({ me: world.me(p) }))) broadcastCity();
  });

  app.post('/api/city/radio', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.radio(p, req.body?.text), () => ({ ok: true }))) broadcastCity();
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

  app.post('/api/city/config', (req, res) => {
    const p = auth(req, res);
    if (!p) return;
    if (reply(res, world.configureLobby(req.body ?? {}), () => ({ city: world.publicCity(isOnline), me: world.me(p) }))) {
      broadcastCity();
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
