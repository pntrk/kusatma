/**
 * Çevrimiçi şehrin sunucu tarafı: oyunun gerçeği burada durur.
 *
 * - Her oyuncunun GameState'i sunucuda tutulur; istemci yalnızca emir (GameAction) gönderir.
 * - Ortak saat: şehir tur tur ilerler. Tur süresi dolunca (ya da herkes hazırsa) bütün oyuncuların
 *   gecesi aynı anda çözülür. Kimse kendi gününü tek başına ilerletemez.
 * - Takas emanetlidir: ilan açılınca verilen eşya satıcının deposundan sunucuda düşer, kabulde iki
 *   depo birlikte değişir, iptalde eşya geri döner.
 * - Oyuncular arası baskın iki tarafın gerçek durumundan çözülür ve iki depoyu birlikte değiştirir.
 * - Koruma kalkanı ve tur sayısı yalnızca sunucuda hesaplanır.
 *
 * Bu sınıf ağdan habersizdir (HTTP/WebSocket server.ts'te); bu yüzden testlerle doğrudan sınanır.
 */
import { createHash, randomBytes } from 'crypto';
import { ITEMS, RAID, RAID_GRACE_DAYS } from '../src/rules/content';
import { applyAction, newGame } from '../src/rules/engine';
import { sanitizeAction } from '../src/rules/actionGuard';
import { activeCharacters, allocateWeapons, count, equippedCount, normalizeGameState } from '../src/rules/helpers';
import { buildNightTactic, type NightTacticEvent } from '../src/rules/nightTactics';
import { pvpRaiderBlocker, resolvePvpRaid } from '../src/rules/pvp';
import { defenseTier, homeSnapshot } from '../src/rules/raid';
import { Rng } from '../src/rules/rng';
import { resolveTurn } from '../src/rules/engine';
import type {
  CityTradeOffer,
  GameState,
  ItemId,
  MultiplayerCityState,
  OnlinePlayerShelter,
  RadioMessage,
  RaidLogEntry,
} from '../src/rules/types';

export interface WorldConfig {
  /** Bir turun uzunluğu (saniye). */
  turnSeconds: number;
  /** Herkes hazırsa gece süreyi beklemeden çöker. */
  earlyWhenAllReady: boolean;
  now?: () => number;
  /** Yeni oyunların ve sunucu zarlarının tohumu (testlerde sabitlenir). */
  seed?: () => number;
}

export interface PlayerRecord {
  id: string;
  name: string;
  tokenHash: string;
  state: GameState;
  /** Bu sezona katıldığı şehir turu (yeni oyuncu kalkanı buradan sayılır). */
  joinedTurn: number;
  /** Başkasına baskın yaptıysa yeni oyuncu kalkanı düşer. */
  newbieShieldBroken: boolean;
  /** En son soyulduğu tur (baskın sonrası kalkan). */
  lastRaidedTurn: number | null;
  /** En son baskına çıktığı tur (turda bir baskın). */
  lastRaidTurn: number | null;
  ready: boolean;
  /** Haritadaki yeri. */
  slot: number;
  lastRadioAt: number;
  /** Son gecenin müdahale olayı: istemcinin gönderdiği olay yerine bu kullanılır. */
  nightTactic: NightTacticEvent | null;
  /** Gün içi geri alma yığını (gece temizlenir). */
  undo: GameState[];
}

export interface WorldData {
  version: 1;
  cityName: string;
  turn: number;
  nextNightAt: number;
  seq: number;
  players: Record<string, PlayerRecord>;
  offers: CityTradeOffer[];
  radio: RadioMessage[];
  raidLogs: RaidLogEntry[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; status?: number };

/** Gecenin bir oyuncu için sonucu: istemci gece sahnesini bundan oynatır. */
export interface NightResult {
  before: GameState;
  after: GameState;
}

const MAP_SLOTS: [number, number][] = [
  [-13.5, -0.5],
  [-1.8, 5.2],
  [5.2, 4.5],
  [2.4, -4.2],
  [-4.5, -5.5],
  [8.5, -1.5],
  [-10.5, 5.5],
  [0.5, 9.0],
  [11.0, 5.0],
  [-7.0, -8.5],
];

const RADIO_COOLDOWN_MS = 10_000;
const MAX_OFFERS_PER_PLAYER = 6;
const MAX_OFFER_QTY = 20;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function fail<T>(error: string, status = 400): Result<T> {
  return { ok: false, error, status };
}

function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

function timeStr(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function emptyWorld(now: number, turnSeconds: number): WorldData {
  return {
    version: 1,
    cityName: 'Kuşatma Altındaki Şehir',
    turn: 1,
    nextNightAt: now + turnSeconds * 1000,
    seq: 0,
    players: {},
    offers: [],
    radio: [
      {
        id: 'msg_welcome',
        senderId: 'system',
        senderName: 'ŞEHİR TELSİZ AĞI',
        frequency: '104.8 MHz',
        text: 'Ortak frekans açık. Takas ilanları ve baskın haberleri bu kanaldan duyurulur.',
        timestamp: timeStr(now),
        isSystem: true,
      },
    ],
    raidLogs: [],
  };
}

export class World {
  data: WorldData;
  private readonly cfg: Required<WorldConfig>;
  /** Kayda değer bir değişiklikten sonra çağrılır (kalıcı kayıt için). */
  onChange: () => void = () => {};

  constructor(cfg: WorldConfig, data?: WorldData) {
    this.cfg = {
      now: () => Date.now(),
      seed: () => Math.floor(Math.random() * 2 ** 31),
      ...cfg,
    };
    this.data = data ?? emptyWorld(this.cfg.now(), cfg.turnSeconds);
    for (const p of Object.values(this.data.players)) {
      p.state = normalizeGameState(p.state);
      p.undo = [];
    }
  }

  private nextId(prefix: string): string {
    this.data.seq += 1;
    return `${prefix}_${this.data.seq}_${randomBytes(3).toString('hex')}`;
  }

  private changed(): void {
    this.onChange();
  }

  // -------------------------------------------------------------------------
  // Oturum
  // -------------------------------------------------------------------------

  /** Yeni oyuncu: sunucuda yeni bir oyun açılır, gizli anahtar yalnızca bir kez döner. */
  join(rawName: unknown): { player: PlayerRecord; token: string } {
    const name = cleanName(rawName);
    const token = randomBytes(24).toString('base64url');
    const id = this.nextId('p');
    const used = new Set(Object.values(this.data.players).map((p) => p.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const player: PlayerRecord = {
      id,
      name,
      tokenHash: hashToken(token),
      state: newGame(this.cfg.seed()),
      joinedTurn: this.data.turn,
      newbieShieldBroken: false,
      lastRaidedTurn: null,
      lastRaidTurn: null,
      ready: false,
      slot,
      lastRadioAt: 0,
      nightTactic: null,
      undo: [],
    };
    this.data.players[id] = player;
    this.changed();
    return { player, token };
  }

  /** Anahtardan oyuncu (anahtar sunucuda yalnızca özetiyle tutulur). */
  authenticate(token: unknown): PlayerRecord | null {
    if (typeof token !== 'string' || token.length < 16 || token.length > 200) return null;
    const h = hashToken(token);
    return Object.values(this.data.players).find((p) => p.tokenHash === h) ?? null;
  }

  rename(p: PlayerRecord, rawName: unknown): void {
    p.name = cleanName(rawName);
    this.changed();
  }

  // -------------------------------------------------------------------------
  // Gün içi emirler
  // -------------------------------------------------------------------------

  private lockedError(p: PlayerRecord): string | null {
    if (p.ready) return 'Gece emirlerin kilitli. Değiştirmek için "Emirleri değiştir"e bas.';
    return null;
  }

  /** İstemcinin gönderdiği ham eylemleri sırayla uygular; ilk hatada durur. */
  applyActions(p: PlayerRecord, rawActions: unknown[]): Result<GameState> {
    const locked = this.lockedError(p);
    if (locked) return fail(locked, 409);
    if (rawActions.length === 0 || rawActions.length > 50) return fail('Geçersiz emir listesi.');
    let next = p.state;
    for (const raw of rawActions) {
      const action = sanitizeAction(raw);
      if (!action) return fail('Tanınmayan ya da bozuk emir.');
      if (action.type === 'resolveNightTactic') {
        if (!p.nightTactic || p.nightTactic.id !== action.event.id) return fail('Bu müdahalenin zamanı geçti.');
        action.event = p.nightTactic;
      }
      let res;
      try {
        res = applyAction(next, action);
      } catch {
        return fail('Emir uygulanamadı.');
      }
      if (!res.ok) return fail(res.error);
      next = res.state;
    }
    p.undo = [...p.undo.slice(-29), p.state];
    p.state = next;
    this.changed();
    return ok(next);
  }

  undo(p: PlayerRecord): Result<GameState> {
    const locked = this.lockedError(p);
    if (locked) return fail(locked, 409);
    const last = p.undo.pop();
    if (!last) return fail('Geri alınacak işlem yok.');
    p.state = last;
    this.changed();
    return ok(last);
  }

  /** Sezonu biten oyuncu baştan başlar; yeni oyuncu kalkanı yeniden tanınır. */
  restart(p: PlayerRecord): Result<GameState> {
    if (!p.state.gameOver) return fail('Sezon sürüyor; yalnızca biten sezon yeniden başlatılabilir.');
    p.state = newGame(this.cfg.seed());
    p.joinedTurn = this.data.turn;
    p.newbieShieldBroken = false;
    p.lastRaidedTurn = null;
    p.ready = false;
    p.undo = [];
    p.nightTactic = null;
    this.changed();
    return ok(p.state);
  }

  // -------------------------------------------------------------------------
  // Ortak saat
  // -------------------------------------------------------------------------

  setReady(p: PlayerRecord, ready: boolean): Result<{ resolved: Map<string, NightResult> | null }> {
    if (p.state.gameOver) return fail('Sezonun bitti; yeni sezon başlatabilirsin.');
    if (ready && p.state.pendingDilemma) return fail('Önce bekleyen kararı ver.');
    p.ready = ready;
    this.changed();
    return ok({ resolved: this.tick() });
  }

  /** Sezonu süren oyuncular. */
  private livePlayers(): PlayerRecord[] {
    return Object.values(this.data.players).filter((p) => !p.state.gameOver);
  }

  /** Vakti geldiyse (ya da herkes hazırsa) geceyi çözer; çözüldüyse sonuçları döner. */
  tick(): Map<string, NightResult> | null {
    const live = this.livePlayers();
    const timeUp = this.cfg.now() >= this.data.nextNightAt;
    const allReady = this.cfg.earlyWhenAllReady && live.length > 0 && live.every((p) => p.ready);
    if (!timeUp && !allReady) return null;
    return this.resolveNight();
  }

  /** Bütün oyuncuların gecesi birlikte çözülür ve şehir bir tur ilerler. */
  resolveNight(): Map<string, NightResult> {
    const results = new Map<string, NightResult>();
    for (const p of Object.values(this.data.players)) {
      if (p.state.gameOver) continue;
      const before = p.state;
      // Karar bekleyen oyuncu emir vermediyse karar sabaha kalır (gece yine çöker).
      const after = resolveTurn(before);
      p.state = after;
      p.nightTactic = buildNightTactic(before, after);
      p.ready = false;
      p.undo = [];
      results.set(p.id, { before, after });
    }
    this.data.turn += 1;
    this.data.nextNightAt = this.cfg.now() + this.cfg.turnSeconds * 1000;
    // Sahibi sezonu bitirmiş ilanlar geri verilemez; ilan kalkar.
    this.data.offers = this.data.offers.filter((o) => {
      const seller = this.data.players[o.sellerId];
      return seller && !seller.state.gameOver;
    });
    this.changed();
    return results;
  }

  // -------------------------------------------------------------------------
  // Kalkan
  // -------------------------------------------------------------------------

  /** Kalkanın süreceği son turdan bir sonraki tur (bu turdan küçük ya da eşitse kalkan yok). */
  shieldUntil(p: PlayerRecord): number {
    const newbie = p.newbieShieldBroken ? 0 : p.joinedTurn + RAID_GRACE_DAYS;
    const afterRaid = p.lastRaidedTurn === null ? 0 : p.lastRaidedTurn + 1 + RAID.shieldDays;
    return Math.max(newbie, afterRaid);
  }

  shieldTurnsLeft(p: PlayerRecord): number {
    return Math.max(0, this.shieldUntil(p) - this.data.turn);
  }

  // -------------------------------------------------------------------------
  // Takas (emanetli)
  // -------------------------------------------------------------------------

  /** Depoda serbest (kuşanılmamış) adet. */
  private freeCount(state: GameState, item: ItemId): number {
    return count(state.inventory, item) - equippedCount(state, item);
  }

  createOffer(p: PlayerRecord, body: { offerItem?: unknown; offerQty?: unknown; requestItem?: unknown; requestQty?: unknown }): Result<CityTradeOffer> {
    const locked = this.lockedError(p);
    if (locked) return fail(locked, 409);
    if (p.state.gameOver) return fail('Sezonun bitti.');
    const offerItem = body.offerItem as ItemId;
    const requestItem = body.requestItem as ItemId;
    const offerQty = body.offerQty;
    const requestQty = body.requestQty;
    if (typeof offerItem !== 'string' || typeof requestItem !== 'string' || !ITEMS[offerItem] || !ITEMS[requestItem]) {
      return fail('Geçersiz takas teklifi.');
    }
    if (!isQty(offerQty) || !isQty(requestQty)) return fail(`Adet 1 ile ${MAX_OFFER_QTY} arasında olmalı.`);
    if (offerItem === requestItem) return fail('Aynı eşya kendisiyle takas edilemez.');
    if (this.data.offers.filter((o) => o.sellerId === p.id).length >= MAX_OFFERS_PER_PLAYER) {
      return fail(`En çok ${MAX_OFFERS_PER_PLAYER} açık ilanın olabilir.`);
    }
    if (this.freeCount(p.state, offerItem) < offerQty) return fail(`Depoda yeterli ${ITEMS[offerItem].name} yok.`);

    // Emanet: eşya hemen satıcının deposundan düşer.
    const inv = { ...p.state.inventory };
    inv[offerItem] = (inv[offerItem] ?? 0) - offerQty;
    if ((inv[offerItem] ?? 0) <= 0) delete inv[offerItem];
    p.state = { ...p.state, inventory: inv };

    const offer: CityTradeOffer = {
      id: this.nextId('offer'),
      sellerId: p.id,
      sellerName: p.name,
      offerItem,
      offerQty,
      requestItem,
      requestQty,
      createdAtTurn: this.data.turn,
    };
    this.data.offers.unshift(offer);
    this.systemRadio(
      'TELSİZ TAKAS İLANI',
      `${p.name}: ${offerQty} ${ITEMS[offerItem].name} veriyor, karşılığında ${requestQty} ${ITEMS[requestItem].name} arıyor.`,
    );
    this.changed();
    return ok(offer);
  }

  cancelOffer(p: PlayerRecord, offerId: unknown): Result<CityTradeOffer> {
    const idx = this.data.offers.findIndex((o) => o.id === offerId);
    if (idx === -1) return fail('Bu ilan artık yok.', 404);
    const offer = this.data.offers[idx]!;
    if (offer.sellerId !== p.id) return fail('Yalnızca kendi ilanını kaldırabilirsin.', 403);
    this.data.offers.splice(idx, 1);
    const inv = { ...p.state.inventory };
    inv[offer.offerItem] = (inv[offer.offerItem] ?? 0) + offer.offerQty;
    p.state = { ...p.state, inventory: inv };
    this.changed();
    return ok(offer);
  }

  acceptOffer(buyer: PlayerRecord, offerId: unknown): Result<CityTradeOffer> {
    const locked = this.lockedError(buyer);
    if (locked) return fail(locked, 409);
    if (buyer.state.gameOver) return fail('Sezonun bitti.');
    const idx = this.data.offers.findIndex((o) => o.id === offerId);
    if (idx === -1) return fail('Bu takas teklifi artık mevcut değil.', 404);
    const offer = this.data.offers[idx]!;
    if (offer.sellerId === buyer.id) return fail('Kendi ilanını kabul edemezsin.');
    const seller = this.data.players[offer.sellerId];
    if (!seller) return fail('Satıcı artık şehirde değil.', 404);
    if (this.freeCount(buyer.state, offer.requestItem) < offer.requestQty) {
      return fail(`Bu teklif için ${offer.requestQty} ${ITEMS[offer.requestItem].name} gerekli.`);
    }
    this.data.offers.splice(idx, 1);
    // Alıcı: istenen eşya düşer, emanetteki eşya gelir.
    const bInv = { ...buyer.state.inventory };
    bInv[offer.requestItem] = (bInv[offer.requestItem] ?? 0) - offer.requestQty;
    if ((bInv[offer.requestItem] ?? 0) <= 0) delete bInv[offer.requestItem];
    bInv[offer.offerItem] = (bInv[offer.offerItem] ?? 0) + offer.offerQty;
    buyer.state = { ...buyer.state, inventory: bInv, xp: buyer.state.xp + 5 };
    // Satıcı: karşılık gelir.
    const sInv = { ...seller.state.inventory };
    sInv[offer.requestItem] = (sInv[offer.requestItem] ?? 0) + offer.requestQty;
    seller.state = { ...seller.state, inventory: sInv, xp: seller.state.xp + 3 };
    this.systemRadio(
      'TAKAS TAMAMLANDI',
      `${buyer.name}, ${seller.name} ile takası tamamladı (${offer.offerQty} ${ITEMS[offer.offerItem].name} ⇄ ${offer.requestQty} ${ITEMS[offer.requestItem].name}).`,
    );
    this.changed();
    return ok(offer);
  }

  // -------------------------------------------------------------------------
  // Baskın
  // -------------------------------------------------------------------------

  raid(attacker: PlayerRecord, targetId: unknown, charId: unknown): Result<{ log: RaidLogEntry; defender: PlayerRecord }> {
    const locked = this.lockedError(attacker);
    if (locked) return fail(locked, 409);
    if (typeof targetId !== 'string' || typeof charId !== 'string') return fail('Geçersiz baskın isteği.');
    const target = this.data.players[targetId];
    if (!target) return fail('Hedef sığınak bulunamadı.', 404);
    if (target.id === attacker.id) return fail('Kendi sığınağına baskın yapamazsın.');
    if (target.state.gameOver) return fail('Bu sığınakta artık kimse yok.');
    if (attacker.lastRaidTurn === this.data.turn) return fail('Bu tur zaten bir baskına çıktın; ekip toparlanmalı.');
    const left = this.shieldTurnsLeft(target);
    if (left > 0) return fail(`${target.name} koruma kalkanı altında (${left} tur daha).`);
    const blocker = pvpRaiderBlocker(attacker.state, charId);
    if (blocker) return fail(blocker);

    const rng = new Rng(this.cfg.seed());
    const res = resolvePvpRaid(attacker.state, attacker.name, charId, target.state, target.name, rng, (id) => ITEMS[id].name);
    attacker.state = res.attacker;
    target.state = res.defender;
    attacker.lastRaidTurn = this.data.turn;
    attacker.newbieShieldBroken = true;
    attacker.undo = [];
    target.undo = [];
    if (res.outcome.success) target.lastRaidedTurn = this.data.turn;

    const identified = res.outcome.identified;
    const lootText =
      (Object.entries(res.loot) as [ItemId, number][]).map(([k, q]) => `${q} ${ITEMS[k].name}`).join(', ') || 'hiçbir şey';
    const log: RaidLogEntry = {
      id: this.nextId('raid'),
      turn: this.data.turn,
      attackerId: identified ? attacker.id : 'unknown',
      attackerName: identified ? attacker.name : 'Kimliği belirsiz yağmacılar',
      defenderId: target.id,
      defenderName: target.name,
      success: res.outcome.success,
      witnessIdentified: identified,
      loot: res.loot,
      summary: res.outcome.success
        ? `${identified ? attacker.name : 'Meçhul bir grup'}, ${target.name} sığınağının savunmasını aştı ve ${lootText} götürdü.`
        : `${target.name} nöbetçileri gece baskınını püskürttü.${identified ? ` Saldıranın ${attacker.name} olduğu anlaşıldı.` : ''}`,
    };
    this.data.raidLogs.unshift(log);
    this.data.raidLogs.length = Math.min(this.data.raidLogs.length, 30);
    this.systemRadio('GECE BASKIN RAPORU', log.summary);
    this.changed();
    return ok({ log, defender: target });
  }

  // -------------------------------------------------------------------------
  // Telsiz
  // -------------------------------------------------------------------------

  private systemRadio(senderName: string, text: string): void {
    this.data.radio.unshift({
      id: this.nextId('msg'),
      senderId: 'system',
      senderName,
      frequency: '104.8 MHz',
      text,
      timestamp: timeStr(this.cfg.now()),
      isSystem: true,
    });
    this.data.radio.length = Math.min(this.data.radio.length, 40);
  }

  radio(p: PlayerRecord, rawText: unknown): Result<RadioMessage> {
    if ((p.state.structures.radio ?? 0) === 0) return fail('Telsiz mesajı göndermek için sığınakta Telsiz İstasyonu kurulu olmalı.');
    const text = typeof rawText === 'string' ? rawText.trim().replace(/\s+/g, ' ').slice(0, 220) : '';
    if (!text) return fail('Mesaj boş olamaz.');
    const now = this.cfg.now();
    if (now - p.lastRadioAt < RADIO_COOLDOWN_MS) return fail('Frekans meşgul; birkaç saniye sonra tekrar dene.', 429);
    p.lastRadioAt = now;
    const msg: RadioMessage = {
      id: this.nextId('msg'),
      senderId: p.id,
      senderName: p.name,
      frequency: '104.8 MHz',
      text,
      timestamp: timeStr(now),
    };
    this.data.radio.unshift(msg);
    this.data.radio.length = Math.min(this.data.radio.length, 40);
    this.changed();
    return ok(msg);
  }

  // -------------------------------------------------------------------------
  // Herkese açık görünüm
  // -------------------------------------------------------------------------

  publicShelter(p: PlayerRecord, online: boolean): OnlinePlayerShelter {
    const s = p.state;
    const [mapX, mapZ] = MAP_SLOTS[p.slot % MAP_SLOTS.length]!;
    const ring = Math.floor(p.slot / MAP_SLOTS.length);
    const left = this.shieldTurnsLeft(p);
    return {
      playerId: p.id,
      playerName: p.name,
      shelterName: `${p.name} Bodrumu`,
      district: 'Kuşatma hattı',
      mapX: mapX + ring * 1.2,
      mapZ: mapZ + ring * 1.2,
      day: s.day,
      survivorCount: activeCharacters(s).length,
      defenseEstimate: s.gameOver ? 'Düşük' : defenseTier(homeSnapshot(s, allocateWeapons(s))),
      moralTier: s.moralRecord >= 3 ? 'İnsancıl' : s.moralRecord <= -3 ? 'Acımasız' : 'Temkinli',
      shielded: left > 0,
      shieldTurnsLeft: left,
      hasTrapAlarm: (s.structures.trapAlarm ?? 0) > 0,
      online,
      readyForNextTurn: p.ready,
      finished: Boolean(s.gameOver),
    };
  }

  publicCity(isOnline: (id: string) => boolean): MultiplayerCityState {
    return {
      cityName: this.data.cityName,
      turn: this.data.turn,
      nextNightAt: this.data.nextNightAt,
      turnSeconds: this.cfg.turnSeconds,
      earlyWhenAllReady: this.cfg.earlyWhenAllReady,
      shelters: Object.values(this.data.players).map((p) => this.publicShelter(p, isOnline(p.id))),
      tradeOffers: this.data.offers,
      radioMessages: this.data.radio,
      raidLogs: this.data.raidLogs,
    };
  }

  /** Oyuncunun kendisine dönen bilgiler. */
  me(p: PlayerRecord) {
    return {
      playerId: p.id,
      playerName: p.name,
      state: p.state,
      ready: p.ready,
      canUndo: p.undo.length > 0,
      shieldTurnsLeft: this.shieldTurnsLeft(p),
      raidedThisTurn: p.lastRaidTurn === this.data.turn,
    };
  }
}

function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 24) : '';
  return s || 'Sığınak';
}

function isQty(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_OFFER_QTY;
}
