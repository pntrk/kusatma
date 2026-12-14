/**
 * Botlu çevrimiçi şehir: sunucu olmadan, tarayıcının içinde çalışan ortak şehir.
 *
 * Gerçek sunucunun dünyası (server/world.ts) burada aynen çalışır; yalnızca öbür sığınakları insanlar
 * yerine botlar yönetir (src/sim/cityBot.ts). Botlar aynı kurallarla oynar: mekânların stoğunu, tüccarı
 * ve piyasayı paylaşır, birbirine ve oyuncuya gece baskını yapar, anlaşma önerilerine cevap verir.
 *
 * Saat kendiliğinden işler: gün süresi dolunca gece herkes için birlikte çözülür. Oyuncu "Hazırım"
 * derse botlar zaten hazır olduğu için gece hemen gelir. Sayfa kapalıyken ya da arka plandayken saat
 * durur (dönünce kalan süreden devam eder).
 *
 * store.ts, ağ isteği yerine `api()` ile buraya konuşur; WebSocket iletileri `subscribe` ile gelir.
 */
import { World, type NightResult, type PlayerRecord, type WorldData } from '../server/world';
import type { DifficultyMode } from './rules/types';
import { Rng } from './rules/rng';
import { BOT_PERSONAS, planCityBot, type BotPersona } from './sim/cityBot';

const DATA_KEY = 'kusatma/local-city-v1';
const TOKEN_KEY = 'kusatma/local-token';
const SPEED_KEY = 'kusatma/local-speed';
const DIFFICULTY_KEY = 'kusatma/difficulty';

function parseDifficulty(raw: unknown): DifficultyMode {
  return raw === 'hardcore' ? 'hardcore' : 'standard';
}

/** Gün uzunluğu seçenekleri (saniye). */
export const DAY_SPEEDS = [
  { seconds: 120, label: 'Hızlı', hint: '2 dk' },
  { seconds: 240, label: 'Normal', hint: '4 dk' },
  { seconds: 480, label: 'Rahat', hint: '8 dk' },
] as const;
const DEFAULT_SPEED = 240;

/** Şehirdeki bot sığınaklar: mahallede gerçekten rastlanacak topluluklar. */
const BOTS: { name: string; persona: keyof typeof BOT_PERSONAS }[] = [
  { name: 'Kömürcüler', persona: 'raider' },
  { name: 'Taksi Durağı', persona: 'normal' },
  { name: 'Muhtarlık', persona: 'calm' },
  { name: 'Terziler', persona: 'shadow' },
  { name: 'Eczane Ekibi', persona: 'calm' },
  { name: 'Demiryolu İşçileri', persona: 'raider' },
  { name: 'Fırıncılar Hanı', persona: 'normal' },
];
const DEFAULT_BOT_COUNT = 5;

export type LocalMessage =
  | { type: 'city:sync'; state: ReturnType<World['publicCity']> }
  | { type: 'game:sync'; me: ReturnType<World['me']> }
  | { type: 'game:night'; before: NightResult['before']; after: NightResult['after']; me: ReturnType<World['me']> };

export type LocalApiResult = { ok: true; data: unknown } | { ok: false; status: number; error: string; me?: unknown };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // depolama dolu ya da kapalı: oyun bellekte sürer
  }
}

export class LocalCity {
  readonly world: World;
  private listeners = new Set<(m: LocalMessage) => void>();
  private timer: number | undefined;
  private lastBeat = Date.now();
  private saveTimer: number | undefined;
  private rng = new Rng(Math.floor(Math.random() * 2 ** 31));
  /** Gece sahnesi, sabah raporu ya da bir karar ekrandayken saat durur. */
  private held = false;

  constructor() {
    let data: WorldData | undefined;
    const raw = read(DATA_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as WorldData & { savedAt?: number };
        // Sayfa kapalıyken saat durdu: kalan süre korunur.
        if (parsed.savedAt) parsed.nextNightAt += Math.max(0, Date.now() - parsed.savedAt);
        delete parsed.savedAt;
        data = parsed;
      } catch {
        data = undefined;
      }
    }
    const speed = Number(read(SPEED_KEY)) || DEFAULT_SPEED;
    this.world = new World(
      { turnSeconds: speed, earlyWhenAllReady: true, seasonTurns: 50, joinUntilTurn: 1_000_000, maxPlayers: 8 },
      data,
    );
    this.world.onChange = () => this.scheduleSave();
    this.ensureBots();
    this.planBots();
  }

  // -------------------------------------------------------------------------
  // Botlar
  // -------------------------------------------------------------------------

  private bots(): PlayerRecord[] {
    return Object.values(this.world.data.players).filter((p) => p.bot);
  }

  private ensureBots(targetCount = DEFAULT_BOT_COUNT): void {
    const current = this.bots();
    if (current.length > 0 && targetCount === DEFAULT_BOT_COUNT) return;
    const have = new Set(current.map((p) => p.name));
    for (const b of BOTS.slice(0, targetCount)) {
      if (!have.has(b.name)) this.world.addBot(b.name);
    }
  }

  setBotCount(count: number): void {
    const target = Math.max(1, Math.min(BOTS.length, Math.round(count)));
    const current = this.bots();
    if (current.length < target) {
      const have = new Set(current.map((p) => p.name));
      for (const b of BOTS) {
        if (this.bots().length >= target) break;
        if (!have.has(b.name)) this.world.addBot(b.name);
      }
      this.planBots();
    } else if (current.length > target) {
      const toRemove = current.slice(target);
      for (const bot of toRemove) {
        this.world.kick(bot.id);
      }
    }
    this.emitCity();
  }

  private persona(p: PlayerRecord): BotPersona {
    return BOT_PERSONAS[BOTS.find((b) => b.name === p.name)?.persona ?? 'normal']!;
  }

  /** Botlar günün emirlerini verir ve hazır olur; sezonu biten bot yeni bir aileyle döner. */
  private planBots(): void {
    for (const p of this.bots()) {
      // Sezonu biten bot sığınağa yeni bir aile yerleşir (yeni oyuncu kalkanıyla).
      if (p.state.gameOver) this.world.restart(p);
      if (!this.world.isLive(p) || p.ready) continue;
      try {
        const next = planCityBot(p.state, this.persona(p), this.rng);
        if (!this.world.setBotOrders(p, next)) this.world.setBotOrders(p, p.state);
      } catch {
        p.ready = true;
      }
    }
    this.answerPacts();
  }

  /** Botlar kendilerine gelen anlaşma önerilerine cevap verir. */
  private answerPacts(): void {
    for (const pact of [...(this.world.data.pacts ?? [])]) {
      if (pact.status !== 'proposed') continue;
      const bot = this.world.data.players[pact.inviteeId];
      if (!bot?.bot) continue;
      const proposer = this.world.data.players[pact.proposerId];
      // Teklif edenin savunması botunkinden güçlüyse ateşkesi daha kolay kabul eder.
      const strong = proposer ? this.world.publicShelter(proposer, true).defenseScore ?? 0 : 0;
      const mine = this.world.publicShelter(bot, true).defenseScore ?? 0;
      const lean = strong >= mine ? 0.25 : 0;
      const receives = pact.tribute?.receiverId === bot.id;
      const p =
        pact.kind === 'truce' ? 0.55 + lean : pact.kind === 'alliance' ? 0.35 + lean : receives ? 0.9 : 0.2 + lean;
      this.world.respondPact(bot, pact.id, this.rng.chance(Math.min(0.95, p)));
    }
  }

  // -------------------------------------------------------------------------
  // Saat ve kayıt
  // -------------------------------------------------------------------------

  start(): void {
    if (this.timer !== undefined) return;
    this.lastBeat = Date.now();
    this.timer = window.setInterval(() => this.beat(), 1000);
  }

  stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    this.save();
  }

  private beat(): void {
    const now = Date.now();
    const gap = now - this.lastBeat;
    this.lastBeat = now;
    // Arka plandayken (ya da tarayıcı sekmeyi uyuttuysa) saat durur.
    if (document.hidden || this.held || gap > 5000) {
      this.world.shiftClock(gap);
      return;
    }
    this.deliver(this.world.tick());
  }

  private scheduleSave(): void {
    if (this.saveTimer !== undefined) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = undefined;
      this.save();
    }, 800);
  }

  save(): void {
    const players: Record<string, PlayerRecord> = {};
    for (const [id, p] of Object.entries(this.world.data.players)) players[id] = { ...p, undo: [] };
    write(DATA_KEY, JSON.stringify({ ...this.world.data, players, savedAt: Date.now() }));
  }

  hold(on: boolean): void {
    this.held = on;
  }

  get speed(): number {
    return this.world.turnSeconds;
  }

  setSpeed(seconds: number): void {
    this.world.setTurnSeconds(seconds);
    write(SPEED_KEY, String(seconds));
    this.emitCity();
  }

  /** Şehri baştan kurar: bütün sığınaklar (oyuncununki dahil) yeni sezona başlar. */
  reset(): void {
    this.stop();
    write(DATA_KEY, null);
    write(TOKEN_KEY, null);
  }

  // -------------------------------------------------------------------------
  // İletiler
  // -------------------------------------------------------------------------

  subscribe(fn: (m: LocalMessage) => void): () => void {
    this.listeners.add(fn);
    fn({ type: 'city:sync', state: this.city() });
    const me = this.human();
    if (me) fn({ type: 'game:sync', me: this.world.me(me) });
    return () => this.listeners.delete(fn);
  }

  private emit(m: LocalMessage): void {
    for (const fn of this.listeners) fn(m);
  }

  private city() {
    return this.world.publicCity(() => true);
  }

  private emitCity(): void {
    this.emit({ type: 'city:sync', state: this.city() });
  }

  private human(): PlayerRecord | null {
    return this.world.authenticate(read(TOKEN_KEY));
  }

  private flushDirty(except?: string): void {
    const me = this.human();
    if (me && this.world.dirty.has(me.id) && me.id !== except) this.emit({ type: 'game:sync', me: this.world.me(me) });
    this.world.dirty.clear();
  }

  private deliver(results: Map<string, NightResult> | null): void {
    if (!results) return;
    this.planBots();
    const me = this.human();
    const mine = me ? results.get(me.id) : undefined;
    this.world.dirty.clear();
    if (me && mine) this.emit({ type: 'game:night', before: mine.before, after: me.state, me: this.world.me(me) });
    else if (me) this.emit({ type: 'game:sync', me: this.world.me(me) });
    this.emitCity();
    this.save();
  }

  // -------------------------------------------------------------------------
  // Sunucu uç noktalarının yerel karşılığı (server.ts ile aynı yollar ve cevaplar)
  // -------------------------------------------------------------------------

  api(path: string, token: string | null, body?: unknown): LocalApiResult {
    const b = (body ?? {}) as Record<string, unknown>;
    const fail = (error: string, status = 400): LocalApiResult => ({ ok: false, status, error });
    if (path === '/api/health') return { ok: true, data: { ok: true, turn: this.world.data.turn } };
    if (path === '/api/session/join') {
      const diff = parseDifficulty(b.difficulty ?? read(DIFFICULTY_KEY));
      const { player, token: t } = this.world.join(b.name, { difficulty: diff });
      write(TOKEN_KEY, t);
      this.planBots();
      this.emitCity();
      return { ok: true, data: { token: t, me: this.world.me(player), city: this.city() } };
    }
    if (path === '/api/account/request-code') {
      const r = this.world.requestAccountCode(b.email);
      if (!r.ok) return fail(r.error, r.status ?? 400);
      return {
        ok: true,
        data: {
          ok: true,
          email: r.value.email,
          devCode: r.value.code,
          ...(r.value.existingShelterName ? { existingShelterName: r.value.existingShelterName } : {}),
        },
      };
    }
    if (path === '/api/account/verify-code') {
      const current = this.world.authenticate(token);
      const r = this.world.verifyAccountCode(b.email, b.code, current);
      if (!r.ok) return fail(r.error, r.status ?? 400);
      if (r.value.token) write(TOKEN_KEY, r.value.token);
      return {
        ok: true,
        data: {
          ok: true,
          bound: r.value.bound,
          ...(r.value.token ? { token: r.value.token } : {}),
          me: this.world.me(r.value.player),
          city: this.city(),
        },
      };
    }
    const p = this.world.authenticate(token);
    if (!p) return fail('Oturum geçersiz.', 401);
    const reply = <T>(r: { ok: true; value: T } | { ok: false; error: string; status?: number }, data: (v: T) => unknown): LocalApiResult => {
      if (!r.ok) return { ok: false, status: r.status ?? 400, error: r.error, me: this.world.me(p) };
      const out: LocalApiResult = { ok: true, data: data(r.value) };
      this.flushDirty(p.id);
      this.emitCity();
      return out;
    };
    const me = () => ({ me: this.world.me(p) });
    switch (path) {
      case '/api/game/me':
        return { ok: true, data: { me: this.world.me(p), city: this.city() } };
      case '/api/game/rename':
        this.world.rename(p, b.name);
        this.emitCity();
        return { ok: true, data: me() };
      case '/api/game/actions': {
        const actions = Array.isArray(b.actions) ? b.actions : [];
        const r = this.world.applyActions(p, actions);
        if (!r.ok) return { ok: false, status: r.status ?? 400, error: r.error, me: this.world.me(p) };
        this.flushDirty(p.id);
        return { ok: true, data: me() };
      }
      case '/api/game/undo':
        return reply(this.world.undo(p), me);
      case '/api/game/ready': {
        const r = this.world.setReady(p, b.ready !== false);
        if (!r.ok) return { ok: false, status: r.status ?? 400, error: r.error };
        // Gece hemen çözüldüyse sonucu cevaptan sonra yolla (istemci önce "hazır" durumunu alsın).
        if (r.value.resolved) {
          const res = r.value.resolved;
          window.setTimeout(() => this.deliver(res), 0);
        } else this.emitCity();
        return { ok: true, data: me() };
      }
      case '/api/game/restart': {
        const diff = b.difficulty ? parseDifficulty(b.difficulty) : undefined;
        if (diff) write(DIFFICULTY_KEY, diff);
        return reply(this.world.restart(p, diff, b.force === true), me);
      }
      case '/api/account/logout-all': {
        const r = this.world.logoutAllDevices(p);
        if (!r.ok) return fail(r.error, r.status ?? 400);
        write(TOKEN_KEY, r.value.token);
        return { ok: true, data: { token: r.value.token, ...me() } };
      }
      case '/api/city/radio':
        return reply(
          this.world.radio(p, b.text, { channel: b.channel, recipientId: b.recipientId }),
          (msg) => ({ ok: true, msg, ...me() }),
        );
      case '/api/city/report':
        return reply(this.world.reportPlayer(p, b.targetPlayerId, b.reason), () => ({ ok: true }));
      case '/api/city/trade/create':
        return reply(this.world.createOffer(p, b), (offer) => ({ offer, ...me() }));
      case '/api/city/trade/cancel':
        return reply(this.world.cancelOffer(p, b.offerId), (offer) => ({ offer, ...me() }));
      case '/api/city/trade/accept':
        return reply(this.world.acceptOffer(p, b.offerId), (offer) => ({ offer, ...me() }));
      case '/api/city/pact/propose': {
        const r = reply(this.world.proposePact(p, b), (pact) => ({ pact, ...me() }));
        // Bot hemen cevap verir (telsizle konuşur gibi).
        if (r.ok) {
          this.answerPacts();
          this.flushDirty();
          this.emitCity();
          return { ok: true, data: me() };
        }
        return r;
      }
      case '/api/city/pact/respond':
        return reply(this.world.respondPact(p, b.pactId, b.accept === true), (pact) => ({ pact, ...me() }));
      case '/api/city/pact/cancel':
        return reply(this.world.cancelPact(p, b.pactId), (pact) => ({ pact, ...me() }));
      case '/api/city/pact/break':
        return reply(this.world.breakPact(p, b.pactId), (pact) => ({ pact, ...me() }));
      case '/api/city/pact/share':
        return reply(this.world.shareAllianceResource(p, b), (info) => ({ ...info, ...me() }));
      case '/api/city/config': {
        if (typeof b.botCount === 'number') {
          this.setBotCount(b.botCount);
        }
        if (typeof b.turnSeconds === 'number') {
          write(SPEED_KEY, String(b.turnSeconds));
        }
        return reply(this.world.configureLobby(b), () => ({ city: this.city(), ...me() }));
      }
      case '/api/scavenge/start': {
        const charId = typeof b.charId === 'string' ? b.charId : undefined;
        return reply(this.world.startScavenge(p, charId), (v) => ({ view: v.view, ...me() }));
      }
      case '/api/scavenge/action': {
        if (!b.action || typeof b.action !== 'object') return fail('Geçersiz keşif eylemi.', 400);
        return reply(this.world.scavengeAction(p, b.action as never), (v) => ({
          view: v.view,
          extracted: v.extracted,
          ...me(),
        }));
      }
      default:
        return fail('Bilinmeyen istek.', 404);
    }
  }
}

let instance: LocalCity | null = null;

/** Sayfada tek yerel şehir. */
export function localCity(): LocalCity {
  instance ??= new LocalCity();
  instance.start();
  return instance;
}

/** Şehri sıfırlar; bir sonraki localCity() çağrısı yepyeni bir şehir kurar. */
export function resetLocalCity(): void {
  instance?.reset();
  instance = null;
}
