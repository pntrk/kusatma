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
import { randomHex, randomToken, sha256Hex } from './sha256';
import {
  DISTRICT_DIVIDENDS,
  DISTRICT_IDS,
  DISTRICTS,
  ITEMS,
  ITEM_IDS,
  LOCATIONS,
  LOCATION_IDS,
  MARKET,
  NIGHT_MISSIONS,
  PACTS,
  PVP_RAID,
  SEASON_SCORE,
  RAID,
  RAID_GRACE_DAYS,
  SHARED_CITY,
} from '../src/rules/content';
import { applyAction, newGame } from '../src/rules/engine';
import { sanitizeAction } from '../src/rules/actionGuard';
import { activeCharacters, allocateWeapons, count, doctrineBonus, equippedCount, isBroken, normalizeGameState } from '../src/rules/helpers';
import { generateTraderStock } from '../src/rules/internal';
import { regenLocationStock } from '../src/rules/turn/world';
import { buildNightTactic, type NightTacticEvent } from '../src/rules/nightTactics';
import { collectAllySupport, resolvePvpNightRaid } from '../src/rules/pvp';
import { defenseTier, homeSnapshot, type ShelterDefender } from '../src/rules/raid';
import { publicDefenseScore } from '../src/rules/score';
import { Rng } from '../src/rules/rng';
import { resolveTurn } from '../src/rules/engine';
import {
  applyScavengeAction,
  bagCount,
  collectRemainingStock,
  createScavengeSession,
  joinScavengeSession,
  projectScavengeView,
  resolveExpiredEncounters,
  type ScavengeAction,
  type ScavengeActor,
  type ScavengeClientView,
  type ScavengeSession,
} from '../src/rules/scavengeSession';
import { ammoOf, isBridgeAccessible, isLocationKnown } from '../src/rules/helpers';
import { routeOpenTo } from '../src/rules/climate';
import { clamp } from '../src/rules/internal';
import type {
  CityPact,
  CityTradeOffer,
  DifficultyMode,
  DistrictControlInfo,
  DistrictId,
  PactKind,
  GameState,
  Inventory,
  ItemId,
  LocationId,
  MultiplayerCityState,
  OnlinePlayerShelter,
  RadioChannel,
  RadioMessage,
  RaidLogEntry,
  ReportEntry,
  RivalIntelReport,
  SeasonResult,
  SeasonScore,
  SharedRaidTarget,
} from '../src/rules/types';

export interface WorldConfig {
  /** Bir turun uzunluğu (saniye). */
  turnSeconds: number;
  /** Herkes hazırsa gece süreyi beklemeden çöker. */
  earlyWhenAllReady: boolean;
  now?: () => number;
  /** Yeni oyunların ve sunucu zarlarının tohumu (testlerde sabitlenir). */
  seed?: () => number;
  /** Sezonun son turu (bu tur çözülünce sezon biter). */
  seasonTurns?: number;
  /** Bu turdan sonra katılan bir sonraki sezonu bekler. */
  joinUntilTurn?: number;
  /** Kapalı deneme: katılmak için gereken davet kodu (boş = herkes katılır). */
  joinCode?: string;
  /** Şehirdeki en çok sığınak. */
  maxPlayers?: number;
  /**
   * Katılım süresi (joinUntilTurn) geçtikten sonra bu tura kadar gelen, beklemeden "mülteci" olarak
   * girer (tek kişi, yarım erzak). Varsayılan: sezonun son 10 turundan öncesi.
   */
  lateJoinUntilTurn?: number;
}

/** Sunucu olay kaydına giden tek satır (kim, ne, hangi tur). */
export interface WorldEvent {
  type: string;
  turn: number;
  season: number;
  playerId?: string;
  [key: string]: unknown;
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
  /** Sezona geç katıldı ya da sezonu bitip yeniden başladı: bir sonraki sezonu bekliyor. */
  waiting?: boolean;
  /** Bilgisayarın yönettiği sığınak (yerel botlu şehir). Aynı kurallarla oynar; emirlerini setBotOrders verir. */
  bot?: boolean;
  /** Bu sığınağın casusluk/sabotaj ile topladığı rakip istihbarat dosyaları. */
  intelReports?: Record<string, RivalIntelReport>;
  /** Sezona katılım süresinden sonra mülteci olarak girdi (puan tablosunda işaretlenir). */
  lateJoin?: boolean;
  /** Oyuncunun en son emir verdiği (ya da hazır dediği) şehir turu; yokluk buradan sayılır. */
  lastOrderTurn?: number;
  /** Cihazlar arası geçiş ve sığınak kurtarma için bağlanan e-posta adresi (şehir başına tekil). */
  email?: string;
  /** Ek cihaz oturum özetleri (en çok 4 ek cihaz; "diğer cihazlardan çık" ile temizlenir). */
  extraTokenHashes?: string[];
  /** Çoklu hesap suistimalini önlemek için son bağlantı IP özeti. */
  ipHash?: string;
  /** Bu sezon kaç kez oyuncu baskınına çıktığı (Barışçıl Sığınak unvanı için). */
  raidsLaunchedThisSeason?: number;
}

/** Bütün sığınakların paylaştığı şehir: mekân stokları, bölge hakimiyeti ve tek tüccar. */
export interface SharedCity {
  stock: Record<LocationId, Inventory>;
  trader: Inventory;
  /** Tüccarın yenileneceği şehir turu. */
  traderRestockTurn: number;
  /** Piyasa: eşya başına talep baskısı (MARKET). */
  pressure?: Partial<Record<ItemId, number>>;
  /** Oyuncuların tüccara sattığı ve tezgâhta duran mal: yenilenmede kaybolmaz. */
  consigned?: Inventory;
  /** 7 mahallenin sığınaklar arası hakimiyet ve nüfuz durumu. */
  districtControl?: Record<DistrictId, DistrictControlInfo>;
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
  /** Eski kayıtlarda yoktur; açılışta kurulur. */
  city?: SharedCity;
  /** Sığınaklar arası anlaşmalar (öneriler dahil). */
  pacts?: CityPact[];
  /** Kaçıncı sezon. */
  season?: number;
  /** Biten sezonlar (en yenisi başta, en çok 10). */
  history?: SeasonResult[];
  /** İttifak ve özel telsiz mesajları (herkese açık yayına sızmaz). */
  privateRadio?: RadioMessage[];
  /** Sezonlar arası kalıcı sığınak unvanları (playerId -> unvan listesi). */
  hallOfFame?: Record<string, string[]>;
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
const MAX_CODE_ATTEMPTS = 5;
const MAX_OFFERS_PER_PLAYER = 6;
const MAX_OFFER_QTY = 20;

export function hashToken(token: string): string {
  return sha256Hex(token);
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
  private readonly cfg: Omit<Required<WorldConfig>, 'lateJoinUntilTurn'> & { lateJoinUntilTurn?: number };
  /** Kayda değer bir değişiklikten sonra çağrılır (kalıcı kayıt için). */
  onChange: () => void = () => {};
  /** Olay kaydı (bkz. WorldEvent): ağ katmanı bunu dosyaya ekler. */
  onEvent: (e: WorldEvent) => void = () => {};
  /** Gece çözülmeden hemen önce çağrılır (sunucu yedeklemesi için). */
  beforeNight: () => void = () => {};
  /** Geçici tek kullanımlık e-posta doğrulama kodları (bellekte tutulur, 10 dk geçerli). */
  private readonly accountCodes = new Map<string, { code: string; expiresAt: number; attempts: number }>();
  /** Aynı gece aynı mekâna giren oyuncuların paylaştığı canlı oda oda keşif oturumları. */
  private readonly scavengeSessions = new Map<string, ScavengeSession>();
  /** Oyuncu kimliği → aktif canlı keşif oturumu anahtarı. */
  private readonly activeScavengeByPlayer = new Map<string, string>();

  private emit(type: string, data: Record<string, unknown> = {}): void {
    try {
      this.onEvent({ type, turn: this.data.turn, season: this.data.season ?? 1, ...data });
    } catch {
      // kayıt hatası oyunu durdurmaz
    }
  }

  /** Mülteci katılımının açık olduğu son tur. */
  private lateJoinCutoff(): number {
    return this.cfg.lateJoinUntilTurn ?? this.cfg.seasonTurns - 10;
  }

  /**
   * Bu tur gelen yeni sığınağın durumu: katılım süresinde normal başlangıç, sonra (sezonun son
   * turlarına kadar) mülteci, en sonda bir sonraki sezonu bekleme.
   */
  private entryFor(difficulty: DifficultyMode = 'standard'): { state: GameState; lateJoin: boolean; waiting: boolean } {
    const state = newGame(this.cfg.seed(), difficulty);
    if (this.data.turn <= this.cfg.joinUntilTurn) return { state, lateJoin: false, waiting: false };
    if (this.data.turn > this.lateJoinCutoff()) return { state, lateJoin: false, waiting: true };
    return { state: refugeeStart(state), lateJoin: true, waiting: false };
  }

  constructor(cfg: WorldConfig, data?: WorldData) {
    this.cfg = {
      now: () => Date.now(),
      seed: () => Math.floor(Math.random() * 2 ** 31),
      seasonTurns: 55,
      joinUntilTurn: 10,
      joinCode: '',
      maxPlayers: 10,
      ...cfg,
    };
    this.data = data ?? emptyWorld(this.cfg.now(), cfg.turnSeconds);
    for (const p of Object.values(this.data.players)) {
      p.state = normalizeGameState(p.state);
      p.undo = [];
    }
    this.ensureCity();
    this.syncAll();
  }

  /** Kendi durumu sunucuda değişen (ama isteği kendisi göndermemiş) oyuncular: ağ katmanı onlara durum yollar. */
  readonly dirty = new Set<string>();

  // -------------------------------------------------------------------------
  // Ortak şehir
  // -------------------------------------------------------------------------

  private ensureCity(): SharedCity {
    if (!this.data.city) {
      const stock = {} as Record<LocationId, Inventory>;
      for (const id of LOCATION_IDS) stock[id] = { ...LOCATIONS[id].stock };
      const rng = new Rng(this.cfg.seed());
      this.data.city = {
        stock,
        trader: generateTraderStock(rng, this.data.turn, this.traderScale()),
        traderRestockTurn: this.data.turn + SHARED_CITY.traderRestockTurns,
      };
    }
    for (const id of LOCATION_IDS) this.data.city.stock[id] ??= { ...LOCATIONS[id].stock };
    this.data.city.pressure ??= {};
    this.data.city.consigned ??= {};
    if (!this.data.city.districtControl) {
      const dc = {} as Record<DistrictId, DistrictControlInfo>;
      for (const d of DISTRICT_IDS) {
        dc[d] = {
          districtId: d,
          ownerId: null,
          ownerName: null,
          influence: {},
          leadPoints: 0,
          dividend: { ...DISTRICT_DIVIDENDS[d] },
        };
      }
      this.data.city.districtControl = dc;
    } else {
      for (const d of DISTRICT_IDS) {
        this.data.city.districtControl[d] ??= {
          districtId: d,
          ownerId: null,
          ownerName: null,
          influence: {},
          leadPoints: 0,
          dividend: { ...DISTRICT_DIVIDENDS[d] },
        };
      }
    }
    return this.data.city;
  }

  /** Bir sığınağın elinde tuttuğu mahalle sayısı. */
  controlledDistrictCount(playerId: string): number {
    const dc = this.ensureCity().districtControl ?? ({} as Record<DistrictId, DistrictControlInfo>);
    return DISTRICT_IDS.filter((d) => dc[d]?.ownerId === playerId).length;
  }

  /** Mekân yenilenmesinin katı: sezonu süren sığınak başına tek oyunculu hızın regenPerPlayer katı. */
  regenScale(): number {
    return Math.max(1, this.livePlayers().length * SHARED_CITY.regenPerPlayer);
  }

  /** Rafların taşıyabileceği en çok malın katı (kalabalık şehirde daha çok yer aranır). */
  shelfScale(): number {
    return Math.max(1, this.livePlayers().length * SHARED_CITY.shelfPerPlayer);
  }

  traderScale(): number {
    return Math.max(1, this.livePlayers().length * SHARED_CITY.traderPerPlayer);
  }

  /** Oyuncunun gördüğü mekân stokları, bölge hakimiyeti, istihbarat dosyaları ve tüccar ortak şehirle eşitlenir. */
  private syncPlayer(p: PlayerRecord): void {
    const city = this.ensureCity();
    const s = p.state;
    p.state = {
      ...s,
      sharedCity: {
        rivalsAt: {},
        targets: this.raidTargets(p),
        pressure: { ...city.pressure },
        supply: this.citySupply(),
        districtControl: structuredClone(city.districtControl),
        intelReports: p.intelReports ? structuredClone(p.intelReports) : {},
      },
      locations: s.locations.map((l) => ({ ...l, stock: { ...city.stock[l.id] } })),
      trader: {
        stock: { ...city.trader },
        restockDay: s.day + Math.max(1, city.traderRestockTurn - this.data.turn),
      },
    };
  }

  /** Şehrin mekânlarındaki yiyecek ve ilacın başlangıç stoğuna oranı (piyasada kıtlık fiyatı). */
  citySupply(): { food: number; medical: number } {
    const city = this.ensureCity();
    const sum = (cat: 'food' | 'medical', pick: (id: LocationId) => Inventory) =>
      LOCATION_IDS.reduce(
        (n, loc) =>
          n + (Object.entries(pick(loc)) as [ItemId, number][]).reduce((m, [id, q]) => m + (ITEMS[id].category === cat ? q : 0), 0),
        0,
      );
    const ratio = (cat: 'food' | 'medical') => {
      const init = sum(cat, (loc) => LOCATIONS[loc].stock);
      return init > 0 ? Math.round((sum(cat, (loc) => city.stock[loc]) / init) * 100) / 100 : 1;
    };
    return { food: ratio('food'), medical: ratio('medical') };
  }

  /** Bu oyuncunun gece baskın/casusluk/sabotaj/destek emri verebileceği sığınaklar. */
  private raidTargets(p: PlayerRecord): SharedRaidTarget[] {
    return Object.values(this.data.players)
      .filter((o) => o.id !== p.id && this.isLive(o))
      .map((o) => {
        const pact = this.pactBetween(p.id, o.id);
        const intel = p.intelReports?.[o.id];
        return {
          id: o.id,
          name: o.name,
          shieldTurnsLeft: this.shieldTurnsLeft(o),
          // Savunma puanı herkese açık ama yuvarlak: kimin evde, kimin nöbette olduğu ayrıntısı sızmasın.
          defenseScore: Math.round(publicDefenseScore(o.state)),
          controlledDistricts: this.controlledDistrictCount(o.id),
          ...(o.state.doctrine ? { doctrine: o.state.doctrine, doctrineLevel: o.state.doctrineLevel ?? 1 } : {}),
          ...(intel ? { intel } : {}),
          ...(o.bot ? { bot: true } : {}),
          ...(pact ? { pact: pact.kind } : {}),
        };
      });
  }

  /** Bütün oyuncuları ortak şehirle yeniden eşitler (yönetim/test). */
  resync(): void {
    this.syncAll();
  }

  private syncAll(except?: string): void {
    for (const p of Object.values(this.data.players)) {
      this.syncPlayer(p);
      if (p.id !== except) this.dirty.add(p.id);
    }
  }

  /**
   * Oyuncunun tüccarla alışverişi ortak tüccara işlenir: aldıkları ortak tezgâhtan düşer (başkası
   * almışsa reddedilir), sattıkları tezgâha eklenir ve talep baskısı ortak piyasaya geçer.
   * Değişiklik yoksa null, işlendiyse '' döner.
   */
  private settleTrader(before: GameState, after: GameState): string | null {
    const city = this.ensureCity();
    const delta: Inventory = {};
    const ids = new Set([...Object.keys(before.trader.stock), ...Object.keys(after.trader.stock)]) as Set<ItemId>;
    for (const id of ids) {
      const d = (before.trader.stock[id] ?? 0) - (after.trader.stock[id] ?? 0);
      if (d !== 0) delta[id] = d;
    }
    const pb = before.sharedCity?.pressure ?? {};
    const pa = after.sharedCity?.pressure ?? {};
    const pushed = new Set([...Object.keys(pb), ...Object.keys(pa)]) as Set<ItemId>;
    const pressure: Partial<Record<ItemId, number>> = {};
    for (const id of pushed) {
      const d = (pa[id] ?? 0) - (pb[id] ?? 0);
      if (Math.abs(d) > 1e-9) pressure[id] = d;
    }
    if (Object.keys(delta).length === 0 && Object.keys(pressure).length === 0) return null;
    for (const [id, q] of Object.entries(delta) as [ItemId, number][]) {
      if (q > 0 && (city.trader[id] ?? 0) < q) return `Tüccarda ${ITEMS[id].name} kalmadı; başka bir sığınak senden önce aldı.`;
    }
    for (const [id, q] of Object.entries(delta) as [ItemId, number][]) {
      if (q < 0) city.consigned![id] = (city.consigned![id] ?? 0) - q;
      city.trader[id] = (city.trader[id] ?? 0) - q;
      if ((city.trader[id] ?? 0) <= 0) delete city.trader[id];
    }
    for (const [id, d] of Object.entries(pressure) as [ItemId, number][]) {
      city.pressure![id] = Math.round(((city.pressure![id] ?? 0) + d) * 1000) / 1000;
    }
    return '';
  }

  private nextId(prefix: string): string {
    this.data.seq += 1;
    return `${prefix}_${this.data.seq}_${randomHex(3)}`;
  }

  private changed(): void {
    this.onChange();
  }

  // -------------------------------------------------------------------------
  // Oturum
  // -------------------------------------------------------------------------

  /** Yeni oyuncu: sunucuda yeni bir oyun açılır, gizli anahtar yalnızca bir kez döner. */
  /** Katılım engeli: davet kodu yanlış ya da şehir dolu. Engel yoksa null. */
  joinBlocker(code: unknown): { error: string; status: number } | null {
    if (this.cfg.joinCode && code !== this.cfg.joinCode) return { error: 'Bu şehir kapalı deneme: geçerli bir davet kodu gerekli.', status: 403 };
    if (Object.keys(this.data.players).length >= this.cfg.maxPlayers) return { error: 'Şehir dolu; yeni sığınak alınmıyor.', status: 403 };
    return null;
  }

  join(rawName: unknown, opts?: { ipHash?: string; difficulty?: DifficultyMode }): { player: PlayerRecord; token: string } {
    const name = cleanName(rawName);
    const token = randomToken(24);
    const id = this.nextId('p');
    const used = new Set(Object.values(this.data.players).map((p) => p.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const entry = this.entryFor(opts?.difficulty);
    const player: PlayerRecord = {
      id,
      name,
      tokenHash: hashToken(token),
      state: entry.state,
      joinedTurn: this.data.turn,
      newbieShieldBroken: false,
      lastRaidedTurn: null,
      lastRaidTurn: null,
      ready: false,
      slot,
      lastRadioAt: 0,
      nightTactic: null,
      undo: [],
      ...(opts?.ipHash ? { ipHash: opts.ipHash } : {}),
      // Katılım süresi geçtiyse mülteci olarak girer; sezon bitmek üzereyse bir sonrakini bekler.
      ...(entry.waiting ? { waiting: true } : {}),
      ...(entry.lateJoin ? { lateJoin: true } : {}),
    };
    this.data.players[id] = player;
    this.emit('join', { playerId: id, name, lateJoin: entry.lateJoin, waiting: entry.waiting });
    this.syncAll(id);
    this.changed();
    return { player, token };
  }

  /** Bilgisayarın yöneteceği bir sığınak ekler (yerel botlu şehir). Anahtarı yoktur; kimse adına giriş yapamaz. */
  addBot(name: string): PlayerRecord {
    const { player } = this.join(name);
    player.bot = true;
    player.tokenHash = '';
    return player;
  }

  /**
   * Botun bu turki emirleri: bot, kendi durumunu kurallarla (applyAction) değiştirmiş olarak verir.
   * Tüccarla yaptığı alışveriş ortak tezgâha işlenir; uymayan plan reddedilir ve eski durum kalır.
   */
  setBotOrders(p: PlayerRecord, next: GameState): boolean {
    if (!p.bot || !this.isLive(p)) return false;
    const traded = this.settleTrader(p.state, next);
    if (traded) return false;
    p.state = next;
    p.ready = true;
    if (traded === '') this.syncAll(p.id);
    this.changed();
    return true;
  }

  /** Anahtardan oyuncu (anahtar sunucuda yalnızca özetiyle tutulur). */
  authenticate(token: unknown, ipHash?: string): PlayerRecord | null {
    if (typeof token !== 'string' || token.length < 16 || token.length > 200) return null;
    const h = hashToken(token);
    const found =
      Object.values(this.data.players).find(
        (p) => p.tokenHash === h || (p.extraTokenHashes?.includes(h) ?? false),
      ) ?? null;
    if (found && ipHash && !found.bot && found.ipHash !== ipHash) {
      found.ipHash = ipHash;
    }
    return found;
  }

  /** Aynı ağ özetini paylaşan iki insan oyuncuyu tespit eder (çoklu hesap beslemesine karşı). */
  private sameNetwork(a: PlayerRecord, b: PlayerRecord): boolean {
    return Boolean(!a.bot && !b.bot && a.ipHash && b.ipHash && a.ipHash === b.ipHash);
  }

  /** Bu e-postaya bağlı bir sığınak var mı. */
  hasAccountEmail(rawEmail: unknown): boolean {
    const email = normalizeEmail(rawEmail);
    return Boolean(email && Object.values(this.data.players).some((p) => p.email === email));
  }

  /** Şifresiz hesap bağlama / cihaz taşıma için 6 haneli tek kullanımlık kod üretir. */
  requestAccountCode(rawEmail: unknown): Result<{ email: string; code: string; existingShelterName?: string }> {
    const email = normalizeEmail(rawEmail);
    if (!email) return fail('Geçerli bir e-posta adresi gir.');
    const existing = Object.values(this.data.players).find((p) => p.email === email);
    const num = 100000 + (parseInt(randomHex(4), 16) % 900000);
    const code = String(num);
    this.accountCodes.set(email, { code, expiresAt: this.cfg.now() + 10 * 60_000, attempts: 0 });
    this.emit('account_code_requested', { emailHash: sha256Hex(email).slice(0, 16), hasExisting: Boolean(existing) });
    return ok({ email, code, ...(existing ? { existingShelterName: existing.name } : {}) });
  }

  /**
   * 6 haneli kodu doğrular:
   * - Bu e-postaya bağlı bir sığınak varsa yeni cihaz oturum anahtarı üretir (mevcut cihaz düşmez).
   * - Yoksa ve istekte açık bir sığınak oturumu varsa e-postayı o sığınağa bağlar (1 e-posta = 1 sığınak).
   */
  verifyAccountCode(
    rawEmail: unknown,
    rawCode: unknown,
    current?: PlayerRecord | null,
  ): Result<{ player: PlayerRecord; token?: string; bound: boolean }> {
    const email = normalizeEmail(rawEmail);
    const code = typeof rawCode === 'string' ? rawCode.trim() : '';
    if (!email || !/^\d{6}$/.test(code)) return fail('E-posta veya 6 haneli doğrulama kodu geçersiz.');
    const pending = this.accountCodes.get(email);
    if (!pending || this.cfg.now() > pending.expiresAt || pending.code !== code) {
      // Kaba kuvvete karşı: aynı koda en çok 5 yanlış deneme; sonra kod geçersizleşir, yenisi istenir.
      if (pending && (this.cfg.now() > pending.expiresAt || ++pending.attempts >= MAX_CODE_ATTEMPTS)) {
        this.accountCodes.delete(email);
      }
      return fail('Doğrulama kodu hatalı veya süresi dolmuş.', 401);
    }
    this.accountCodes.delete(email);

    const existing = Object.values(this.data.players).find((p) => p.email === email);
    if (existing) {
      const token = randomToken(24);
      const list = [...(existing.extraTokenHashes ?? []), hashToken(token)].slice(-4);
      existing.extraTokenHashes = list;
      this.emit('account_login', { playerId: existing.id });
      this.changed();
      return ok({ player: existing, token, bound: false });
    }

    if (!current || current.bot) {
      return fail('Bu e-postaya bağlı bir sığınak bulunamadı. Önce sığınağındayken e-postanı kaydet.', 404);
    }
    current.email = email;
    this.emit('account_bound', { playerId: current.id });
    this.changed();
    return ok({ player: current, bound: true });
  }

  /** Diğer tüm cihazlardaki oturum anahtarlarını iptal eder ve bu cihaz için taze anahtar döner. */
  logoutAllDevices(p: PlayerRecord): Result<{ token: string }> {
    const token = randomToken(24);
    p.tokenHash = hashToken(token);
    p.extraTokenHashes = [];
    this.emit('account_logout_all', { playerId: p.id });
    this.changed();
    return ok({ token });
  }

  rename(p: PlayerRecord, rawName: unknown): void {
    p.name = cleanName(rawName);
    for (const x of this.data.pacts ?? []) {
      const i = x.members.indexOf(p.id);
      if (i >= 0) x.memberNames[i] = p.name;
    }
    this.syncAll(p.id);
    this.changed();
  }

  // -------------------------------------------------------------------------
  // Gün içi emirler
  // -------------------------------------------------------------------------

  private lockedError(p: PlayerRecord): string | null {
    if (p.waiting) return `Bu sezon katılım kapandı; ${this.data.season ?? 1}. sezonun bitmesini bekliyorsun.`;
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
    const traded = this.settleTrader(p.state, next);
    if (traded) return fail(traded, 409);
    // Tüccarla yapılan alışveriş geri alınamaz (mal başkasına satılmış olabilir).
    p.undo = traded === '' ? [] : [...p.undo.slice(-29), p.state];
    p.state = next;
    p.lastOrderTurn = this.data.turn;
    if (traded === '') this.syncAll(p.id);
    this.changed();
    return ok(p.state);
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
  restart(p: PlayerRecord, difficulty?: DifficultyMode, force = false): Result<GameState> {
    if (!force && !p.state.gameOver) return fail('Sezon sürüyor; yalnızca biten sezon yeniden başlatılabilir.');
    const diff: DifficultyMode = difficulty ?? p.state.difficulty ?? 'standard';
    const entry = this.entryFor(diff);
    p.state = entry.state;
    p.joinedTurn = this.data.turn;
    p.lastOrderTurn = undefined;
    // Katılım süresi geçtiyse mülteci olarak döner; sezon bitmek üzereyse bir sonrakini bekler.
    p.waiting = entry.waiting;
    p.lateJoin = entry.lateJoin;
    this.emit('restart', { playerId: p.id, lateJoin: entry.lateJoin, waiting: entry.waiting });
    p.newbieShieldBroken = false;
    p.lastRaidedTurn = null;
    p.ready = false;
    p.undo = [];
    p.nightTactic = null;
    this.syncPlayer(p);
    this.changed();
    return ok(p.state);
  }

  // -------------------------------------------------------------------------
  // Ortak saat
  // -------------------------------------------------------------------------

  setReady(p: PlayerRecord, ready: boolean): Result<{ resolved: Map<string, NightResult> | null }> {
    if (p.waiting) return fail('Bir sonraki sezonu bekliyorsun.');
    if (p.state.gameOver) return fail('Sezonun bitti; yeni sezon başlatabilirsin.');
    if (ready && p.state.pendingDilemma) return fail('Önce bekleyen kararı ver.');
    p.ready = ready;
    p.lastOrderTurn = this.data.turn;
    this.changed();
    return ok({ resolved: this.tick() });
  }

  /** Tur süresini değiştirir (yerel şehirde hız ayarı). Kalan süre yeni süreden uzunsa kısalır. */
  setTurnSeconds(sec: number): void {
    const left = Math.max(0, this.data.nextNightAt - this.cfg.now());
    this.cfg.turnSeconds = sec;
    this.data.nextNightAt = this.cfg.now() + Math.min(left, sec * 1000);
    this.changed();
  }

  get turnSeconds(): number {
    return this.cfg.turnSeconds;
  }

  /** Saati öteler: yerel şehirde sayfa kapalıyken ya da arka plandayken zaman durur. */
  shiftClock(ms: number): void {
    this.data.nextNightAt += ms;
  }

  /** Sezonu süren oyuncular. */
  private livePlayers(): PlayerRecord[] {
    return Object.values(this.data.players).filter((p) => this.isLive(p));
  }

  /** Sezonu süren (beklemede olmayan, oyunu bitmemiş) oyuncu. */
  isLive(p: PlayerRecord): boolean {
    return !p.waiting && !p.state.gameOver;
  }

  /** Vakti geldiyse (ya da herkes hazırsa) geceyi çözer; çözüldüyse sonuçları döner. */
  tick(): Map<string, NightResult> | null {
    const live = this.livePlayers();
    const timeUp = this.cfg.now() >= this.data.nextNightAt;
    const allReady = this.cfg.earlyWhenAllReady && live.length > 0 && live.every((p) => p.ready);
    if (!timeUp && !allReady) return null;
    return this.resolveNight();
  }

  /** Oyuncunun bu gece hangi mekânda kaç kişiyle aradığı, devriye gezdiği ve bölge nüfuz katkısı. */
  private nightPlan(p: PlayerRecord): {
    search: Partial<Record<LocationId, number>>;
    present: Partial<Record<LocationId, number>>;
    districtPts: Partial<Record<DistrictId, number>>;
  } {
    const search: Partial<Record<LocationId, number>> = {};
    const present: Partial<Record<LocationId, number>> = {};
    const districtPts: Partial<Record<DistrictId, number>> = {};
    const searchedDists = new Set<DistrictId>();
    const liveDone = new Set(p.state.liveScavengedIds ?? []);
    for (const c of activeCharacters(p.state)) {
      const t = c.orders.night;
      if (t.kind !== 'scavenge' || isBroken(c)) continue;
      const mission = t.mission ?? 'search';
      if (mission === 'support') continue;
      present[t.locationId] = (present[t.locationId] ?? 0) + 1;
      // Canlı keşifte binayı zaten aramış kişi gece çözümünde yeniden aramaz (turn/night.ts): raftan pay almaz.
      if ((mission === 'search' || mission === 'patrol') && !liveDone.has(c.id)) {
        search[t.locationId] = (search[t.locationId] ?? 0) + 1;
      }
      const dist = LOCATIONS[t.locationId].district;
      if (mission === 'patrol') {
        districtPts[dist] = (districtPts[dist] ?? 0) + NIGHT_MISSIONS.patrol.influenceGain;
      } else if (mission === 'search' && !searchedDists.has(dist)) {
        searchedDists.add(dist);
        districtPts[dist] = (districtPts[dist] ?? 0) + 1;
      }
    }
    return { search, present, districtPts };
  }

  /**
   * Bölge hakimiyetini günceller ve mahalleleri elinde tutan sığınaklara gecelik kaynak ikmalini öder.
   */
  private resolveDistrictControl(
    live: PlayerRecord[],
    plans: Map<string, ReturnType<World['nightPlan']>>,
    pvp: Map<string, { handled: string[]; entries: ReportEntry[] }>,
  ): void {
    const city = this.ensureCity();
    const dc = city.districtControl!;
    const slot = (id: string) => {
      let v = pvp.get(id);
      if (!v) pvp.set(id, (v = { handled: [], entries: [] }));
      return v;
    };

    for (const d of DISTRICT_IDS) {
      const info = dc[d]!;
      const nextInf: Record<string, number> = {};
      for (const p of live) {
        const add = plans.get(p.id)?.districtPts[d] ?? 0;
        const prev = add > 0 ? (info.influence[p.id] ?? 0) : Math.max(0, (info.influence[p.id] ?? 0) - 1);
        const total = Math.min(18, prev + add);
        if (total > 0) nextInf[p.id] = total;
      }
      const ranked = Object.entries(nextInf).sort((a, b) => b[1] - a[1]);
      const top = ranked[0];
      const second = ranked[1];
      let ownerId: string | null = null;
      let ownerName: string | null = null;
      let leadPoints = 0;
      if (top && top[1] >= 3 && (!second || top[1] > second[1])) {
        const owner = this.data.players[top[0]];
        if (owner && this.isLive(owner)) {
          ownerId = owner.id;
          ownerName = owner.name;
          leadPoints = top[1];
        }
      }
      const prevOwnerId = info.ownerId;
      dc[d] = {
        districtId: d,
        ownerId,
        ownerName,
        influence: nextInf,
        leadPoints,
        dividend: { ...DISTRICT_DIVIDENDS[d] },
      };

      if (ownerId && ownerId !== prevOwnerId) {
        const divText = (Object.entries(DISTRICT_DIVIDENDS[d]) as [ItemId, number][])
          .map(([id, q]) => `${q} ${ITEMS[id].name}`)
          .join(', ');
        this.systemRadio(
          'BÖLGE HAKİMİYETİ',
          `${ownerName} sığınağı ${DISTRICTS[d].name} bölgesinde stratejik kontrolü ele geçirdi (${divText}).`,
        );
      }

      if (ownerId) {
        const owner = this.data.players[ownerId]!;
        const inv = { ...owner.state.inventory };
        const itemsGiven: Inventory = {};
        const docBonus = doctrineBonus(owner.state);
        const mult = docBonus.dividendBonus >= 2 ? 2 : 1;
        for (const [item, qty] of Object.entries(DISTRICT_DIVIDENDS[d]) as [ItemId, number][]) {
          const amount = (qty ?? 0) * mult;
          if (amount <= 0) continue;
          inv[item] = (inv[item] ?? 0) + amount;
          itemsGiven[item] = amount;
        }
        const creditBonus = docBonus.dividendBonus > 0 ? 3 * docBonus.dividendBonus : 0;
        owner.state = {
          ...owner.state,
          inventory: inv,
          tradeCredit: owner.state.tradeCredit + creditBonus,
        };
        const itemText = (Object.entries(itemsGiven) as [ItemId, number][])
          .map(([id, q]) => `${q} ${ITEMS[id].name}`)
          .join(', ');
        slot(owner.id).entries.push({
          tone: 'good',
          tag: 'city',
          text: `[Bölge Hakimiyeti: ${DISTRICTS[d].name}] Kontrol ikmali depoya ulaştı: ${itemText}${creditBonus > 0 ? ` (+${creditBonus} kr Ticaret Ağı payı)` : ''}.`,
          items: itemsGiven,
          itemKind: 'loot',
        });
      }
    }
  }

  /**
   * Bütün oyuncuların gecesi birlikte çözülür ve şehir bir tur ilerler.
   * Aynı gece aynı mekânı arayan sığınaklar raftaki malı paylaşır: her birim, arayan kişi sayısına göre
   * rastgele bir sığınağa düşer. Mekânlar ve tüccar herkes için bir kez yenilenir.
   */
  resolveNight(): Map<string, NightResult> {
    try {
      this.beforeNight();
    } catch {
      // yedekleme hatası geceyi durdurmaz
    }
    const results = new Map<string, NightResult>();
    const city = this.ensureCity();
    const rng = new Rng(this.cfg.seed());
    // Gece çökerken hâlâ binada kalan canlı keşifçileri çantalarıyla birlikte otomatik çıkar.
    this.finalizeAllScavengeSessions();
    const live = this.livePlayers();
    const plans = new Map(live.map((p) => [p.id, this.nightPlan(p)]));

    // Paylaştırma: mekân başına, arayan sığınaklara düşen birimler.
    const allotted = new Map<string, Partial<Record<LocationId, Inventory>>>();
    for (const loc of LOCATION_IDS) {
      const tickets: string[] = [];
      for (const p of live) for (let i = 0; i < (plans.get(p.id)!.search[loc] ?? 0); i++) tickets.push(p.id);
      if (tickets.length === 0) continue;
      const shares = allotStock(city.stock[loc], tickets, rng);
      for (const [id, inv] of shares) {
        const m = allotted.get(id) ?? {};
        m[loc] = inv;
        allotted.set(id, m);
      }
    }

    const next = {} as Record<LocationId, Inventory>;
    const searched = new Set<LocationId>();
    for (const loc of LOCATION_IDS) {
      if (live.some((p) => (plans.get(p.id)!.search[loc] ?? 0) > 0)) {
        searched.add(loc);
        next[loc] = {};
      } else next[loc] = { ...city.stock[loc] };
    }

    // Oyuncular arası gece operasyonları ve bölge hakimiyeti: aramadan önce çözülür.
    const original = new Map(live.map((p) => [p.id, p.state]));
    const pvp = this.resolvePvpRaids(live, rng);
    this.resolveDistrictControl(live, plans, pvp);
    this.payTributes(pvp);

    for (const p of live) {
      const mine = allotted.get(p.id) ?? {};
      const rivalsAt: Partial<Record<LocationId, number>> = {};
      for (const loc of LOCATION_IDS) {
        // Müttefikler aynı mekânda birbirini rakip saymaz.
        const others = live.reduce(
          (n, o) => (o.id === p.id || this.pactBetween(p.id, o.id)?.kind === 'alliance' ? n : n + (plans.get(o.id)!.present[loc] ?? 0)),
          0,
        );
        if (others > 0 && (plans.get(p.id)!.present[loc] ?? 0) > 0) rivalsAt[loc] = others;
      }
      const before = original.get(p.id)!;
      const mineP = pvp.get(p.id);
      const injected: GameState = {
        ...p.state,
        // Kaç turdur emir vermedi: karakterler özelliklerine göre kendi bildiğini yapar (turn/absent.ts).
        absentDays: p.bot ? 0 : Math.max(0, this.data.turn - (p.lastOrderTurn ?? p.joinedTurn)),
        sharedCity: { rivalsAt, pvpHandled: mineP?.handled ?? [], pvpEntries: mineP?.entries ?? [] },
        locations: p.state.locations.map((l) => ({ ...l, stock: { ...(mine[l.id] ?? (searched.has(l.id) ? {} : city.stock[l.id])) } })),
      };
      const resolved = resolveTurn(injected);
      const { absentDays: _absent, ...after } = resolved;
      // Kalanlar ortak rafa döner; aranmayan mekânda yalnızca artış (konvoy gibi olaylar) eklenir.
      for (const l of after.locations) {
        const inj = injected.locations.find((x) => x.id === l.id)!.stock;
        if (searched.has(l.id)) {
          if (!mine[l.id]) continue;
          for (const [item, q] of Object.entries(l.stock) as [ItemId, number][]) next[l.id][item] = (next[l.id][item] ?? 0) + q;
        } else {
          for (const [item, q] of Object.entries(l.stock) as [ItemId, number][]) {
            const gain = q - (inj[item] ?? 0);
            if (gain > 0) next[l.id][item] = (next[l.id][item] ?? 0) + gain;
          }
        }
      }
      // Baskın emri tek gecelik: dönenler ertesi gece kendiliğinden yeniden saldırmaz.
      const handled = new Set(mineP?.handled ?? []);
      p.state =
        handled.size === 0
          ? after
          : {
              ...after,
              characters: after.characters.map((c) =>
                handled.has(c.id) ? { ...c, orders: { ...c.orders, night: { kind: 'sleep' as const } } } : c,
              ),
            };
      p.nightTactic = buildNightTactic(before, p.state);
      p.ready = false;
      p.undo = [];
      results.set(p.id, { before, after: p.state });
    }

    this.data.turn += 1;
    this.expirePacts();
    // Ortak yenilenme (kuşatmanın ilerleyişi şehir turuyla ölçülür).
    const scale = this.regenScale();
    const shelf = this.shelfScale();
    for (const loc of LOCATION_IDS) {
      for (const k of Object.keys(next[loc]) as ItemId[]) {
        // Olaylarla (konvoy) gelen fazlalık da rafın taşıyabileceğinden çok olamaz.
        const cap = Math.ceil((LOCATIONS[loc].stock[k] ?? 0) * 1.5 * shelf) + 4;
        next[loc][k] = Math.min(cap, next[loc][k] ?? 0);
        if ((next[loc][k] ?? 0) <= 0) delete next[loc][k];
      }
      regenLocationStock(loc, next[loc], this.data.turn, rng, scale, shelf);
    }
    city.stock = next;
    // Piyasa baskısı her gece söner.
    for (const id of Object.keys(city.pressure ?? {}) as ItemId[]) {
      const v = (city.pressure![id] ?? 0) * (1 - MARKET.decay);
      if (Math.abs(v) < 0.01) delete city.pressure![id];
      else city.pressure![id] = Math.round(v * 1000) / 1000;
    }
    if (this.data.turn >= city.traderRestockTurn) {
      // Yeni mal gelir; oyuncuların satıp henüz alınmamış malı tezgâhta kalır (kalem başına en çok 20).
      const fresh = generateTraderStock(rng, this.data.turn, this.traderScale());
      const kept: Inventory = {};
      for (const [id, q] of Object.entries(city.consigned ?? {}) as [ItemId, number][]) {
        const k = Math.min(q, city.trader[id] ?? 0, 20);
        if (k <= 0) continue;
        kept[id] = k;
        fresh[id] = Math.min(20, (fresh[id] ?? 0) + k);
      }
      city.consigned = kept;
      city.trader = fresh;
      city.traderRestockTurn = this.data.turn + SHARED_CITY.traderRestockTurns;
    }
    this.data.nextNightAt = this.cfg.now() + this.cfg.turnSeconds * 1000;
    // Sahibi sezonu bitirmiş ilanlar geri verilemez; ilan kalkar.
    this.data.offers = this.data.offers.filter((o) => {
      const seller = this.data.players[o.sellerId];
      return seller && !seller.state.gameOver;
    });
    this.syncAll();
    for (const [id, r] of results) r.after = this.data.players[id]!.state;
    this.emit('night', {
      resolvedTurn: this.data.turn - 1,
      shelters: [...results.keys()].map((id) => {
        const st = this.data.players[id]!.state;
        return { id, day: st.day, alive: activeCharacters(st).length, over: st.gameOver?.reason ?? null };
      }),
    });
    if (this.seasonOver()) this.endSeason();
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
    // Emanete giden mal geri alma ile depoya geri dönmesin (ilan da dururken çoğalırdı).
    p.undo = [];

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
    if (this.sameNetwork(buyer, seller)) {
      this.emit('multi_account_blocked', { action: 'trade', playerId: buyer.id, otherId: seller.id });
      return fail('Aynı ağ bağlantısını paylaşan sığınaklar birbiriyle doğrudan takas yapamaz.', 403);
    }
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
    // Tamamlanan takas iki tarafta da geri alınamaz (geri alma eşyayı çoğaltırdı).
    buyer.undo = [];
    seller.undo = [];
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

  /** Bu hedefin son PVP_RAID.repeatWindow turda kaç kez başarıyla soyulduğu. */
  private recentRaidsOn(targetId: string): number {
    return this.data.raidLogs.filter(
      (l) => l.defenderId === targetId && l.success && this.data.turn - l.turn < PVP_RAID.repeatWindow,
    ).length;
  }

  /**
   * Gece PvP operasyonları:
   * 1) Müttefik Savunma Desteği (`support`) hedef sığınaklara muhafız olarak yerleşir.
   * 2) Sabotaj (`sabotage`) operasyonları baskınlardan ÖNCE çözülür (akü/tuzak/barikat zayıflatır).
   * 3) Casusluk (`scout`) operasyonları çözülür ve istihbarat dosyası (`intelReports`) kaydedilir.
   * 4) Baskın (`raid`) operasyonları çözülür (müttefik ortak baskını varsa koordinasyon bonusu alır).
   */
  private resolvePvpRaids(live: PlayerRecord[], rng: Rng): Map<string, { handled: string[]; entries: ReportEntry[] }> {
    const out = new Map<string, { handled: string[]; entries: ReportEntry[] }>();
    const slot = (id: string) => {
      let v = out.get(id);
      if (!v) out.set(id, (v = { handled: [], entries: [] }));
      return v;
    };

    // 1. Müttefik Savunma Desteği (`mode === 'support'`)
    const allyDefendersMap = new Map<string, ShelterDefender[]>();
    for (const p of live) {
      const supportTargets = new Set<string>();
      for (const c of p.state.characters) {
        if (c.status !== 'active' || c.orders.night.kind !== 'raidPlayer') continue;
        if (c.orders.night.mode !== 'support') continue;
        const tid = c.orders.night.targetPlayerId;
        if (this.data.players[tid]) supportTargets.add(tid);
      }
      for (const tid of supportTargets) {
        const target = this.data.players[tid]!;
        if (this.pactBetween(p.id, target.id)?.kind !== 'alliance') {
          slot(p.id).entries.push({
            tone: 'neutral',
            tag: 'defense',
            text: `${target.name} ile aktif ittifak kalmadığı için savunma desteği birliği geri döndü.`,
          });
          continue;
        }
        const sup = collectAllySupport(p.state, p.name, target.id, target.name);
        if (sup.memberIds.length > 0) {
          p.state = sup.nextState;
          slot(p.id).handled.push(...sup.memberIds);
          if (sup.supporterEntry) slot(p.id).entries.push(sup.supporterEntry);
          if (sup.receiverEntry) slot(target.id).entries.push(sup.receiverEntry);
          const list = allyDefendersMap.get(target.id) ?? [];
          list.push(...sup.defenders);
          allyDefendersMap.set(target.id, list);
        }
      }
    }

    const raids: { attacker: PlayerRecord; targetId: string; mode: 'raid' | 'scout' | 'sabotage' }[] = [];
    for (const p of live) {
      const targets: string[] = [];
      for (const c of p.state.characters) {
        if (c.status !== 'active' || c.orders.night.kind !== 'raidPlayer') continue;
        if (c.orders.night.mode === 'support') continue;
        const t = c.orders.night.targetPlayerId;
        if (!this.data.players[t]) continue;
        slot(p.id).handled.push(c.id);
        if (!targets.includes(t)) targets.push(t);
      }
      targets.forEach((t, i) => {
        if (i < PVP_RAID.maxTargetsPerNight) {
          const members = p.state.characters.filter(
            (c) =>
              c.status === 'active' &&
              c.orders.night.kind === 'raidPlayer' &&
              c.orders.night.targetPlayerId === t &&
              c.orders.night.mode !== 'support',
          );
          const allScout = members.every((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.mode === 'scout');
          const allSabotage = members.every((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.mode === 'sabotage');
          const mode = allScout ? 'scout' : allSabotage ? 'sabotage' : 'raid';
          raids.push({ attacker: p, targetId: t, mode });
        } else {
          slot(p.id).entries.push({
            tone: 'neutral',
            tag: 'raid',
            text: `Bir gecede yalnızca bir sığınağa gidilebilir; ${this.data.players[t]!.name} operasyonu yapılmadı.`,
          });
        }
      });
    }

    // Sabotajlar önce, casusluklar ikinci, baskınlar üçüncü sırada çözülür (her grup kendi içinde rastgele).
    for (let i = raids.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [raids[i], raids[j]] = [raids[j]!, raids[i]!];
    }
    const orderWeight = { sabotage: 0, scout: 1, raid: 2 };
    raids.sort((a, b) => orderWeight[a.mode] - orderWeight[b.mode]);

    for (const { attacker, targetId, mode } of raids) {
      const target = this.data.players[targetId]!;
      const aSlot = slot(attacker.id);
      if (target.state.gameOver) {
        aSlot.entries.push({ tone: 'neutral', tag: 'raid', text: `${target.name} sığınağında artık kimse yok; ekip eli boş döndü.` });
        continue;
      }
      const scoutOnly = mode === 'scout';
      const pact = this.pactBetween(attacker.id, target.id);
      if (pact && !scoutOnly) {
        aSlot.entries.push({ tone: 'neutral', tag: 'raid', text: `${target.name} ile aranızda anlaşma var; ekip kapıya varmadan geri döndü.` });
        continue;
      }
      const left = this.shieldTurnsLeft(target);
      if (left > 0 && !scoutOnly) {
        aSlot.entries.push({ tone: 'neutral', tag: 'raid', text: `${target.name} koruma kalkanı altında (${left} tur); ekip kapıya varmadan geri döndü.` });
        continue;
      }

      // Ortak İttifak Baskını kontrolü: aynı gece aynı hedefe saldıran müttefik varsa müttefik muhafız gücü de savunmaya veya saldırıya yansır.
      const coAllies =
        mode === 'raid'
          ? raids.filter(
              (r) =>
                r.mode === 'raid' &&
                r.targetId === targetId &&
                r.attacker.id !== attacker.id &&
                this.pactBetween(attacker.id, r.attacker.id)?.kind === 'alliance',
            )
          : [];

      const res = resolvePvpNightRaid(attacker.state, attacker.name, target.state, target.id, target.name, rng, {
        recentRaids: Math.max(0, this.recentRaidsOn(target.id) - coAllies.length),
        itemName: (id) => ITEMS[id].name,
        allyDefenders: allyDefendersMap.get(target.id) ?? [],
        turn: this.data.turn,
      });
      attacker.state = res.attacker;
      target.state = res.defender;
      if (res.intelReport) {
        attacker.intelReports ??= {};
        attacker.intelReports[target.id] = res.intelReport;
        // İttifak üyeleri istihbarat dosyalarını anında paylaşır!
        const alliance = this.allianceOf(attacker.id);
        if (alliance) {
          for (const memberId of alliance.members) {
            const ally = this.data.players[memberId];
            if (ally && ally.id !== attacker.id) {
              ally.intelReports ??= {};
              ally.intelReports[target.id] = res.intelReport;
            }
          }
        }
      }
      if (coAllies.length > 0 && res.mode === 'raid') {
        const allyNames = coAllies.map((x) => x.attacker.name).join(', ');
        aSlot.entries.push({
          tone: 'good',
          tag: 'raid',
          text: `[Ortak İttifak Operasyonu] ${allyNames} ile eşzamanlı kuşatma sayesinde hedef savunması iki cepheye bölündü.`,
        });
      }
      aSlot.entries.push(...res.attackerEntries);
      slot(target.id).entries.push(...res.defenderEntries);

      if (res.mode === 'sabotage' && res.sabotaged?.success) {
        attacker.newbieShieldBroken = true;
        this.systemRadio(
          'SABOTAJ İHBARI',
          `${target.name} sığınağında gece sabotajı yaşandı (${res.sabotaged.detail}).`,
        );
        continue;
      }
      if (res.mode !== 'raid' || !res.outcome) continue;

      attacker.lastRaidTurn = this.data.turn;
      attacker.raidsLaunchedThisSeason = (attacker.raidsLaunchedThisSeason ?? 0) + 1;
      attacker.newbieShieldBroken = true;
      const o = res.outcome;
      if (o.success) target.lastRaidedTurn = this.data.turn;
      const lootText =
        (Object.entries(res.loot) as [ItemId, number][]).map(([k, q]) => `${q} ${ITEMS[k].name}`).join(', ') || 'hiçbir şey';
      const log: RaidLogEntry = {
        id: this.nextId('raid'),
        turn: this.data.turn,
        attackerId: o.identified ? attacker.id : 'unknown',
        attackerName: o.identified ? attacker.name : 'Kimliği belirsiz yağmacılar',
        defenderId: target.id,
        defenderName: target.name,
        success: o.success,
        witnessIdentified: o.identified,
        loot: res.loot,
        summary: o.success
          ? `${o.identified ? attacker.name : 'Meçhul bir grup'}, ${target.name} sığınağının savunmasını aştı ve ${lootText} götürdü.${o.identified ? '' : ` ${trailHint(target.slot, attacker.slot)}`}`
          : `${target.name} gece baskınını püskürttü.${o.identified ? ` Saldıranın ${attacker.name} olduğu anlaşıldı.` : ` ${trailHint(target.slot, attacker.slot)}`}`,
      };
      this.data.raidLogs.unshift(log);
      if (o.success || o.breached) {
        this.systemRadio('ŞEHİR TELSİZİ', log.summary);
      }
      this.emit('raid', {
        playerId: attacker.id,
        targetId: target.id,
        success: o.success,
        identified: o.identified,
        breached: o.breached,
        winChance: Math.round(o.winChance * 100) / 100,
        attackPower: Math.round(o.attackPower * 10) / 10,
        defensePower: Math.round(o.defensePower * 10) / 10,
        stance: target.state.nightStance ?? 'none',
        loot: res.loot,
      });
      this.data.raidLogs.length = Math.min(this.data.raidLogs.length, 60);
      if (!o.success && !o.breached) {
        this.systemRadio('GECE BASKIN RAPORU', log.summary);
      }
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Anlaşmalar: ittifak, ateşkes, haraç
  // -------------------------------------------------------------------------

  private get pacts(): CityPact[] {
    this.data.pacts ??= [];
    return this.data.pacts;
  }

  /** İki sığınak arasında yürürlükteki anlaşma (ittifak önce). */
  pactBetween(a: string, b: string): CityPact | undefined {
    const both = this.pacts.filter((x) => x.status === 'active' && x.members.includes(a) && x.members.includes(b));
    return both.find((x) => x.kind === 'alliance') ?? both[0];
  }

  private allianceOf(id: string): CityPact | undefined {
    return this.pacts.find((x) => x.kind === 'alliance' && x.status === 'active' && x.members.includes(id));
  }

  private pactLabel(kind: PactKind): string {
    return kind === 'alliance' ? 'ittifak' : kind === 'truce' ? 'ateşkes' : 'haraç anlaşması';
  }

  /** Bir sığınağın başka birine anlaşma önermesi. */
  proposePact(
    p: PlayerRecord,
    body: { kind?: unknown; targetId?: unknown; turns?: unknown; item?: unknown; qty?: unknown; payer?: unknown },
  ): Result<CityPact> {
    if (!this.isLive(p)) return fail('Sezonun bitti.');
    const kind = body.kind;
    if (kind !== 'alliance' && kind !== 'truce' && kind !== 'tribute') return fail('Geçersiz anlaşma türü.');
    const target = typeof body.targetId === 'string' ? this.data.players[body.targetId] : undefined;
    if (!target || target.id === p.id || !this.isLive(target)) return fail('Hedef sığınak bulunamadı.', 404);
    if (kind === 'tribute' && this.sameNetwork(p, target)) {
      this.emit('multi_account_blocked', { action: 'tribute', playerId: p.id, otherId: target.id });
      return fail('Aynı ağ bağlantısını paylaşan sığınaklar arasında haraç anlaşması kurulamaz.', 403);
    }
    const pending = this.pacts.filter((x) => x.status === 'proposed' && x.proposerId === p.id);
    if (pending.length >= PACTS.maxPending) return fail(`En çok ${PACTS.maxPending} öneri bekletilebilir.`);
    if (pending.some((x) => x.inviteeId === target.id && x.kind === kind)) return fail('Bu öneri zaten bekliyor.');
    if (this.pacts.some((x) => x.status === 'active' && x.kind === kind && x.members.includes(p.id) && x.members.includes(target.id))) {
      return fail(`${target.name} ile zaten ${this.pactLabel(kind)} var.`);
    }
    let turns = 0;
    let tribute: CityPact['tribute'];
    if (kind === 'alliance') {
      if (this.allianceOf(target.id)) return fail(`${target.name} başka bir ittifakta.`);
      const mine = this.allianceOf(p.id);
      if (mine && mine.members.length >= PACTS.allianceMax) return fail(`İttifak en çok ${PACTS.allianceMax} sığınak olabilir.`);
    } else {
      turns = Number(body.turns);
      if (!Number.isInteger(turns) || turns < PACTS.minTurns || turns > PACTS.maxTurns) {
        return fail(`Süre ${PACTS.minTurns}–${PACTS.maxTurns} tur olmalı.`);
      }
      if (kind === 'tribute') {
        const item = body.item as ItemId;
        const qty = Number(body.qty);
        if (typeof item !== 'string' || !ITEM_IDS.includes(item)) return fail('Geçersiz haraç malı.');
        if (!Number.isInteger(qty) || qty < 1 || qty > PACTS.tributeMaxQty) return fail(`Haraç gece başına 1–${PACTS.tributeMaxQty} adet olmalı.`);
        const payer = body.payer === 'them' ? target : p;
        const receiver = payer === p ? target : p;
        tribute = { payerId: payer.id, receiverId: receiver.id, item, qty };
      }
    }
    const pact: CityPact = {
      id: this.nextId('pact'),
      kind,
      members: [p.id, target.id],
      memberNames: [p.name, target.name],
      status: 'proposed',
      proposerId: p.id,
      inviteeId: target.id,
      createdTurn: this.data.turn,
      untilTurn: null,
      turns,
      ...(tribute ? { tribute } : {}),
    };
    this.pacts.push(pact);
    this.dirty.add(target.id);
    this.changed();
    return ok(pact);
  }

  /** Önerilen sığınağın yanıtı. */
  respondPact(p: PlayerRecord, pactId: unknown, accept: boolean): Result<CityPact> {
    const pact = this.pacts.find((x) => x.id === pactId && x.status === 'proposed');
    if (!pact) return fail('Öneri bulunamadı.', 404);
    if (pact.inviteeId !== p.id) return fail('Bu öneri sana yapılmadı.', 403);
    const proposer = this.data.players[pact.proposerId];
    this.data.pacts = this.pacts.filter((x) => x !== pact);
    if (!accept || !proposer || proposer.state.gameOver) {
      if (proposer) this.dirty.add(proposer.id);
      this.changed();
      return ok(pact);
    }
    if (pact.kind === 'alliance') {
      if (this.allianceOf(p.id)) return fail('Zaten bir ittifaktasın; önce ayrıl.');
      const existing = this.allianceOf(proposer.id);
      if (existing) {
        if (existing.members.length >= PACTS.allianceMax) return fail(`İttifak dolu (${PACTS.allianceMax} sığınak).`);
        existing.members.push(p.id);
        existing.memberNames.push(p.name);
        this.systemRadio('İTTİFAK', `${p.name}, ${existing.memberNames.slice(0, -1).join(', ')} ittifakına katıldı.`);
        this.syncAll();
        this.changed();
        return ok(existing);
      }
    }
    pact.status = 'active';
    pact.untilTurn = pact.kind === 'alliance' ? null : this.data.turn + pact.turns;
    if (pact.kind === 'alliance') this.systemRadio('İTTİFAK', `${proposer.name} ve ${p.name} ittifak kurdu.`);
    else if (pact.kind === 'truce') this.systemRadio('ATEŞKES', `${proposer.name} ile ${p.name} ${pact.turns} turluk ateşkes yaptı.`);
    else {
      const t = pact.tribute!;
      const payer = this.data.players[t.payerId]!;
      const receiver = this.data.players[t.receiverId]!;
      this.systemRadio('HARAÇ', `${payer.name}, ${pact.turns} tur boyunca her gece ${receiver.name} sığınağına ${t.qty} ${ITEMS[t.item].name} verecek.`);
    }
    this.pacts.push(pact);
    this.syncAll();
    this.changed();
    return ok(pact);
  }

  /** Öneriyi geri çekme. */
  cancelPact(p: PlayerRecord, pactId: unknown): Result<CityPact> {
    const pact = this.pacts.find((x) => x.id === pactId && x.status === 'proposed');
    if (!pact) return fail('Öneri bulunamadı.', 404);
    if (pact.proposerId !== p.id) return fail('Bu öneriyi sen yapmadın.', 403);
    this.data.pacts = this.pacts.filter((x) => x !== pact);
    this.dirty.add(pact.inviteeId);
    this.changed();
    return ok(pact);
  }

  /**
   * Anlaşmayı bozma. İttifaktan ayrılan çıkar; ateşkes ve haraç bu gece de korur, ertesi tur kalkar.
   * Bozan sicil kaybeder ve şehir telsizden duyar.
   */
  breakPact(p: PlayerRecord, pactId: unknown): Result<CityPact> {
    const pact = this.pacts.find((x) => x.id === pactId && x.status === 'active');
    if (!pact || !pact.members.includes(p.id)) return fail('Anlaşma bulunamadı.', 404);
    if (pact.brokenBy) return fail('Bu anlaşma zaten bozuldu.');
    const freed = pact.kind === 'tribute' && pact.tribute?.receiverId === p.id;
    if (!freed) p.state = { ...p.state, moralRecord: p.state.moralRecord + PACTS.breakMoral };
    // Sicil cezası geri alma ile silinmesin.
    p.undo = [];
    if (pact.kind === 'alliance') {
      const i = pact.members.indexOf(p.id);
      pact.members.splice(i, 1);
      pact.memberNames.splice(i, 1);
      if (pact.members.length < 2) this.data.pacts = this.pacts.filter((x) => x !== pact);
      this.systemRadio('İTTİFAK', `${p.name} ittifaktan ayrıldı.`);
    } else {
      pact.brokenBy = p.name;
      pact.untilTurn = this.data.turn + 1;
      this.systemRadio(
        pact.kind === 'truce' ? 'ATEŞKES' : 'HARAÇ',
        freed ? `${p.name}, ${pact.memberNames.find((n) => n !== p.name)} sığınağını haraçtan azat etti.` : `${p.name} ${this.pactLabel(pact.kind)} bozdu. Yarından itibaren geçersiz.`,
      );
    }
    this.syncAll();
    this.changed();
    return ok(pact);
  }

  /**
   * İttifak yakıt ve enerji paylaşımı: ittifak üyeleri kışta birbirine yakıt (2 odun veya 1 kömür/yakıt)
   * ya da enerji (1 pil/powerbank veya doğrudan +10 Ah akü transferi) gönderebilir.
   */
  shareAllianceResource(
    p: PlayerRecord,
    body: { targetId?: unknown; kind?: unknown },
  ): Result<{ kind: 'fuel' | 'energy'; targetName: string; summary: string }> {
    const locked = this.lockedError(p);
    if (locked) return fail(locked, 409);
    if (!this.isLive(p)) return fail('Sezonun bitti.');
    const targetId = typeof body.targetId === 'string' ? body.targetId : '';
    const target = this.data.players[targetId];
    if (!target || target.id === p.id || !this.isLive(target)) {
      return fail('Hedef müttefik sığınak bulunamadı.', 404);
    }
    if (this.sameNetwork(p, target)) {
      this.emit('multi_account_blocked', { action: 'alliance_share', playerId: p.id, otherId: target.id });
      return fail('Aynı ağ bağlantısını paylaşan sığınaklar arasında kaynak aktarımı yapılamaz.', 403);
    }
    const pact = this.pactBetween(p.id, target.id);
    if (!pact || pact.kind !== 'alliance') {
      return fail(`Yakıt ve enerji paylaşımı yalnızca ittifak üyeleri arasında yapılabilir (${target.name} ile ittifak yok).`);
    }
    const kind = body.kind === 'energy' ? 'energy' : body.kind === 'fuel' ? 'fuel' : null;
    if (!kind) return fail('Paylaşım türü yakıt (fuel) veya enerji (energy) olmalı.');

    const sInv = { ...p.state.inventory };
    const rInv = { ...target.state.inventory };
    let summary = '';

    if (kind === 'fuel') {
      if (this.freeCount(p.state, 'wood') >= 2) {
        sInv.wood = (sInv.wood ?? 0) - 2;
        if (sInv.wood <= 0) delete sInv.wood;
        rInv.wood = (rInv.wood ?? 0) + 2;
        summary = '2 Odun';
      } else if (this.freeCount(p.state, 'charcoal') >= 1) {
        sInv.charcoal = (sInv.charcoal ?? 0) - 1;
        if (sInv.charcoal <= 0) delete sInv.charcoal;
        rInv.charcoal = (rInv.charcoal ?? 0) + 1;
        summary = '1 Odun Kömürü';
      } else if (this.freeCount(p.state, 'fuel') >= 1) {
        sInv.fuel = (sInv.fuel ?? 0) - 1;
        if (sInv.fuel <= 0) delete sInv.fuel;
        rInv.fuel = (rInv.fuel ?? 0) + 1;
        summary = '1 Yakıt Bidonu';
      } else {
        return fail('Paylaşacak yeterli yakıt yok (en az 2 Odun, 1 Kömür veya 1 Yakıt Bidonu gerekir).');
      }
      p.state = { ...p.state, inventory: sInv, moralRecord: p.state.moralRecord + 1, helped: p.state.helped + 1 };
      target.state = { ...target.state, inventory: rInv };
    } else {
      if (this.freeCount(p.state, 'battery') >= 1) {
        sInv.battery = (sInv.battery ?? 0) - 1;
        if (sInv.battery <= 0) delete sInv.battery;
        rInv.battery = (rInv.battery ?? 0) + 1;
        summary = '1 Pil';
        p.state = { ...p.state, inventory: sInv, moralRecord: p.state.moralRecord + 1, helped: p.state.helped + 1 };
        target.state = { ...target.state, inventory: rInv };
      } else if (this.freeCount(p.state, 'powerbank') >= 1) {
        sInv.powerbank = (sInv.powerbank ?? 0) - 1;
        if (sInv.powerbank <= 0) delete sInv.powerbank;
        rInv.powerbank = (rInv.powerbank ?? 0) + 1;
        summary = '1 Şarjlı Powerbank';
        p.state = { ...p.state, inventory: sInv, moralRecord: p.state.moralRecord + 1, helped: p.state.helped + 1 };
        target.state = { ...target.state, inventory: rInv };
      } else if (p.state.powerStorage >= 12) {
        p.state = {
          ...p.state,
          powerStorage: p.state.powerStorage - 10,
          moralRecord: p.state.moralRecord + 1,
          helped: p.state.helped + 1,
        };
        target.state = {
          ...target.state,
          powerStorage: Math.min(target.state.maxPowerStorage || 48, target.state.powerStorage + 10),
        };
        summary = '+10 Ah Akü Şarjı';
      } else {
        return fail('Paylaşacak yeterli enerji yok (en az 1 Pil, 1 Powerbank veya aküde 12 Ah enerji gerekir).');
      }
    }

    // Gönderilen mal geri alma ile göndericiye dönmesin (karşı tarafta da kalırdı).
    p.undo = [];
    target.undo = [];
    this.systemRadio('İTTİFAK İKMALİ', `${p.name}, müttefiki ${target.name} sığınağına kış desteği gönderdi (${summary}).`);
    this.dirty.add(target.id);
    this.syncAll();
    this.changed();
    return ok({ kind, targetName: target.name, summary });
  }

  /** Gece başında haraçlar ödenir; ödenemeyen haraç anlaşması biter. */
  private payTributes(out: Map<string, { handled: string[]; entries: ReportEntry[] }>): void {
    const slot = (id: string) => {
      let v = out.get(id);
      if (!v) out.set(id, (v = { handled: [], entries: [] }));
      return v;
    };
    for (const pact of [...this.pacts]) {
      if (pact.kind !== 'tribute' || pact.status !== 'active' || pact.brokenBy || !pact.tribute) continue;
      const t = pact.tribute;
      const payer = this.data.players[t.payerId];
      const receiver = this.data.players[t.receiverId];
      if (!payer || !receiver || payer.state.gameOver || receiver.state.gameOver) {
        this.data.pacts = this.pacts.filter((x) => x !== pact);
        continue;
      }
      const name = ITEMS[t.item].name;
      if (this.freeCount(payer.state, t.item) < t.qty) {
        this.data.pacts = this.pacts.filter((x) => x !== pact);
        slot(payer.id).entries.push({ tone: 'bad', tag: 'raid', text: `${receiver.name} sığınağına haraç (${t.qty} ${name}) ödenemedi; anlaşma bitti.` });
        slot(receiver.id).entries.push({ tone: 'bad', tag: 'raid', text: `${payer.name} haracı (${t.qty} ${name}) ödeyemedi; anlaşma bitti.` });
        this.systemRadio('HARAÇ', `${payer.name}, ${receiver.name} sığınağına haracını ödeyemedi. Anlaşma bitti.`);
        continue;
      }
      const pInv = { ...payer.state.inventory };
      pInv[t.item] = (pInv[t.item] ?? 0) - t.qty;
      if ((pInv[t.item] ?? 0) <= 0) delete pInv[t.item];
      payer.state = { ...payer.state, inventory: pInv };
      const rInv = { ...receiver.state.inventory };
      rInv[t.item] = (rInv[t.item] ?? 0) + t.qty;
      receiver.state = { ...receiver.state, inventory: rInv };
      slot(payer.id).entries.push({ tone: 'neutral', tag: 'raid', text: `${receiver.name} sığınağına haraç verildi: ${t.qty} ${name}.`, items: { [t.item]: t.qty }, itemKind: 'stolen' });
      slot(receiver.id).entries.push({ tone: 'good', tag: 'raid', text: `${payer.name} haracını getirdi: ${t.qty} ${name}.`, items: { [t.item]: t.qty }, itemKind: 'loot' });
    }
  }

  /** Süresi dolan ve sezonu biten tarafların anlaşmaları kalkar. */
  private expirePacts(): void {
    this.data.pacts = this.pacts.filter((x) => {
      if (x.members.some((id) => !this.data.players[id] || this.data.players[id]!.state.gameOver)) {
        if (x.kind !== 'alliance') return false;
        x.members = x.members.filter((id) => this.data.players[id] && !this.data.players[id]!.state.gameOver);
        x.memberNames = x.members.map((id) => this.data.players[id]!.name);
        return x.members.length >= 2;
      }
      if (x.status === 'proposed') return this.data.turn - x.createdTurn < 3;
      return x.untilTurn === null || this.data.turn < x.untilTurn;
    });
  }

  // -------------------------------------------------------------------------
  // Sezon
  // -------------------------------------------------------------------------

  /** Sezon puanı: yaşayanlar, ateşkes, dayanılan günler, bölge hakimiyeti ve sicil. */
  scoreOf(p: PlayerRecord): SeasonScore {
    const s = p.state;
    const survivors = activeCharacters(s).length;
    const districtsHeld = this.controlledDistrictCount(p.id);
    const outcome = s.gameOver ? (s.gameOver.reason === 'ceasefire' ? 'ceasefire' : 'dead') : null;
    const score =
      survivors * SEASON_SCORE.survivor +
      (outcome === 'ceasefire' ? SEASON_SCORE.ceasefire : 0) +
      s.day * SEASON_SCORE.day +
      s.moralRecord * SEASON_SCORE.moral +
      districtsHeld * SEASON_SCORE.district;
    const titles = this.data.hallOfFame?.[p.id];
    return {
      playerId: p.id,
      name: p.name,
      score: Math.max(0, score),
      survivors,
      day: s.day,
      moralRecord: s.moralRecord,
      districtsHeld,
      ...(s.doctrine ? { doctrine: s.doctrine } : {}),
      ...(p.lateJoin ? { lateJoin: true } : {}),
      ...(titles && titles.length > 0 ? { titles } : {}),
      outcome,
    };
  }

  scoreboard(): SeasonScore[] {
    return Object.values(this.data.players)
      .filter((p) => !p.waiting)
      .map((p) => this.scoreOf(p))
      .sort((a, b) => b.score - a.score);
  }

  /** Sezon son turu geçtiyse ya da oynayan herkesin oyunu bittiyse sezon biter. */
  private seasonOver(): boolean {
    const playing = Object.values(this.data.players).filter((p) => !p.waiting);
    if (playing.length === 0) return false;
    return this.data.turn > this.cfg.seasonTurns || playing.every((p) => p.state.gameOver);
  }

  /** Sezonu kapatır: sıralama arşivlenir, kalıcı unvanlar verilir, şehir sıfırlanır, herkes yeni sezona başlar. */
  endSeason(): SeasonResult {
    const number = this.data.season ?? 1;
    const ranking = this.scoreboard();
    this.data.hallOfFame ??= {};
    const topId = ranking[0] && ranking[0].score > 0 ? ranking[0].playerId : null;
    for (const row of ranking) {
      const p = this.data.players[row.playerId];
      if (!p) continue;
      const earned: string[] = [];
      if (row.playerId === topId) earned.push('Şehir Birincisi');
      const survivedSeason =
        row.outcome === 'ceasefire' || (!p.state.gameOver && row.survivors > 0 && this.data.turn > this.cfg.seasonTurns);
      if (survivedSeason) earned.push('Kıştan Sağ Çıkan');
      if ((p.raidsLaunchedThisSeason ?? 0) === 0 && row.survivors > 0) earned.push('Barışçıl Sığınak');
      if ((row.districtsHeld ?? 0) >= 2) earned.push('Mahalle Hakimi');
      if (earned.length > 0) {
        const merged = Array.from(new Set([...(this.data.hallOfFame[p.id] ?? []), ...earned])).slice(0, 6);
        this.data.hallOfFame[p.id] = merged;
        row.titles = merged;
      } else if (this.data.hallOfFame[p.id]?.length) {
        row.titles = this.data.hallOfFame[p.id];
      }
    }
    const result: SeasonResult = { number, endedAtTurn: this.data.turn, ranking };
    this.data.history = [result, ...(this.data.history ?? [])].slice(0, 10);
    this.emit('seasonEnd', { number, winner: result.ranking[0]?.playerId ?? null, players: result.ranking.length });
    const top = result.ranking[0];
    this.data.season = number + 1;
    this.data.turn = 1;
    this.data.offers = [];
    this.data.pacts = [];
    this.data.raidLogs = [];
    this.data.privateRadio = [];
    // Yönetici sezonu gece dışında kapatırsa açık canlı keşifler yeni sezonun ilk gecesine taşınmasın.
    this.scavengeSessions.clear();
    this.activeScavengeByPlayer.clear();
    this.data.city = undefined;
    this.ensureCity();
    this.data.nextNightAt = this.cfg.now() + this.cfg.turnSeconds * 1000;
    for (const p of Object.values(this.data.players)) {
      p.state = newGame(this.cfg.seed());
      p.joinedTurn = 1;
      p.lastOrderTurn = undefined;
      p.newbieShieldBroken = false;
      p.lastRaidedTurn = null;
      p.lastRaidTurn = null;
      p.raidsLaunchedThisSeason = 0;
      p.ready = false;
      p.undo = [];
      p.nightTactic = null;
      p.waiting = false;
      p.lateJoin = false;
      p.intelReports = {};
    }
    this.systemRadio(
      'SEZON SONU',
      `${number}. sezon bitti.${top ? ` Birinci: ${top.name} (${top.score} puan, ${top.survivors} kişi hayatta).` : ''} ${number + 1}. sezon başladı; şehir yeniden kuşatma altında.`,
    );
    this.syncAll();
    this.changed();
    return result;
  }

  /** Lobi / Maç ayarlarını günceller (şehir adı, tur süresi, sezon uzunluğu). */
  configureLobby(body: { cityName?: unknown; turnSeconds?: unknown; seasonTurns?: unknown }): Result<{ ok: true }> {
    if (typeof body.cityName === 'string' && body.cityName.trim().length >= 2) {
      this.data.cityName = body.cityName.trim().slice(0, 36);
    }
    if (typeof body.turnSeconds === 'number' && Number.isFinite(body.turnSeconds)) {
      const sec = Math.max(60, Math.min(86400, Math.round(body.turnSeconds)));
      this.setTurnSeconds(sec);
    }
    if (typeof body.seasonTurns === 'number' && Number.isFinite(body.seasonTurns)) {
      this.cfg.seasonTurns = Math.max(15, Math.min(120, Math.round(body.seasonTurns)));
    }
    this.emit('config', { cityName: this.data.cityName, turnSeconds: this.cfg.turnSeconds, seasonTurns: this.cfg.seasonTurns });
    this.syncAll();
    this.changed();
    return ok({ ok: true });
  }

  /** Yönetim: oyuncuyu şehirden çıkarır (ilanları geri döner, anlaşmaları düşer). */
  kick(playerId: unknown): Result<string> {
    const p = typeof playerId === 'string' ? this.data.players[playerId] : undefined;
    if (!p) return fail('Oyuncu bulunamadı.', 404);
    this.data.offers = this.data.offers.filter((o) => o.sellerId !== p.id);
    this.data.pacts = this.pacts.filter((x) => !x.members.includes(p.id) || (x.kind === 'alliance' && x.members.length > 2));
    for (const x of this.pacts) {
      const i = x.members.indexOf(p.id);
      if (i >= 0) {
        x.members.splice(i, 1);
        x.memberNames.splice(i, 1);
      }
    }
    delete this.data.players[p.id];
    this.emit('kick', { playerId: p.id, name: p.name });
    this.syncAll();
    this.changed();
    return ok(p.name);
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

  radio(
    p: PlayerRecord,
    rawText: unknown,
    opts?: { channel?: unknown; recipientId?: unknown },
  ): Result<RadioMessage> {
    if ((p.state.structures.radio ?? 0) === 0) return fail('Telsiz mesajı göndermek için sığınakta Telsiz İstasyonu kurulu olmalı.');
    const rawClean = typeof rawText === 'string' ? rawText.trim().replace(/\s+/g, ' ').slice(0, 220) : '';
    if (!rawClean) return fail('Mesaj boş olamaz.');
    const channel: RadioChannel =
      opts?.channel === 'alliance' ? 'alliance' : opts?.channel === 'direct' ? 'direct' : 'public';
    let recipient: PlayerRecord | undefined;
    let alliance: CityPact | undefined;
    if (channel === 'alliance') {
      alliance = this.allianceOf(p.id);
      if (!alliance) return fail('İttifak kanalını kullanmak için aktif bir ittifakta olmalısın.');
    } else if (channel === 'direct') {
      const rid = typeof opts?.recipientId === 'string' ? opts.recipientId : '';
      recipient = this.data.players[rid];
      if (!recipient || recipient.id === p.id) return fail('Özel mesaj için geçerli bir alıcı sığınak seç.');
    }
    const now = this.cfg.now();
    if (now - p.lastRadioAt < RADIO_COOLDOWN_MS) return fail('Frekans meşgul; birkaç saniye sonra tekrar dene.', 429);
    p.lastRadioAt = now;
    const text = filterProfanity(rawClean);
    const msg: RadioMessage = {
      id: this.nextId('msg'),
      senderId: p.id,
      senderName: p.name,
      frequency: channel === 'alliance' ? 'İTTİFAK ŞİFRELİ' : channel === 'direct' ? 'ÖZEL FREKANS' : '104.8 MHz',
      text,
      timestamp: timeStr(now),
      channel,
      ...(recipient ? { recipientId: recipient.id, recipientName: recipient.name } : {}),
    };
    if (channel === 'public') {
      this.data.radio.unshift(msg);
      this.data.radio.length = Math.min(this.data.radio.length, 40);
    } else {
      this.data.privateRadio ??= [];
      this.data.privateRadio.unshift(msg);
      this.data.privateRadio.length = Math.min(this.data.privateRadio.length, 80);
      if (channel === 'alliance' && alliance) {
        for (const mid of alliance.members) if (mid !== p.id) this.dirty.add(mid);
      } else if (recipient) {
        this.dirty.add(recipient.id);
      }
    }
    this.changed();
    return ok(msg);
  }

  /** Rahatsız edici davranış veya hakaret bildirimi (yönetici incelemesi için olay kaydına düşer). */
  reportPlayer(reporter: PlayerRecord, targetPlayerId: unknown, rawReason: unknown): Result<{ ok: true }> {
    const tid = typeof targetPlayerId === 'string' ? targetPlayerId : '';
    const target = this.data.players[tid];
    if (!target || target.id === reporter.id) return fail('Bildirilecek sığınak bulunamadı.', 404);
    const reason = typeof rawReason === 'string' ? rawReason.trim().replace(/\s+/g, ' ').slice(0, 200) : 'Belirtilmedi';
    this.emit('player_report', {
      playerId: reporter.id,
      reporterName: reporter.name,
      targetId: target.id,
      targetName: target.name,
      reason: reason || 'Belirtilmedi',
    });
    return ok({ ok: true });
  }

  /** Kapalı deneme için anonim tur ve denge özeti. */
  analyticsSummary() {
    const all = Object.values(this.data.players);
    const humans = all.filter((p) => !p.bot);
    const liveHumans = humans.filter((p) => this.isLive(p));
    const ordersGivenThisTurn = liveHumans.filter((p) => p.lastOrderTurn === this.data.turn).length;
    const absentPlayers = liveHumans.filter((p) => this.data.turn - (p.lastOrderTurn ?? p.joinedTurn) >= 1).length;
    const totalRaids = this.data.raidLogs.length;
    const successfulRaids = this.data.raidLogs.filter((r) => r.success).length;
    return {
      season: this.data.season ?? 1,
      turn: this.data.turn,
      totalPlayers: all.length,
      humanPlayers: humans.length,
      botPlayers: all.length - humans.length,
      livePlayers: this.livePlayers().length,
      waitingPlayers: all.filter((p) => p.waiting).length,
      lateJoinPlayers: all.filter((p) => p.lateJoin).length,
      eliminatedPlayers: all.filter((p) => Boolean(p.state.gameOver)).length,
      ordersGivenThisTurn,
      absentPlayers,
      activeOffers: this.data.offers.length,
      activePacts: this.pacts.filter((x) => x.status === 'active').length,
      totalRaidsThisSeason: totalRaids,
      successfulRaidsThisSeason: successfulRaids,
      raidWinRate: totalRaids > 0 ? Math.round((successfulRaids / totalRaids) * 1000) / 10 : 0,
    };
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
      defenseScore: s.gameOver ? 0 : Math.round(publicDefenseScore(s)),
      ...(s.doctrine ? { doctrine: s.doctrine, doctrineLevel: s.doctrineLevel ?? 1 } : {}),
      controlledDistricts: this.controlledDistrictCount(p.id),
      ...(p.bot ? { bot: true } : {}),
      moralTier: s.moralRecord >= 3 ? 'İnsancıl' : s.moralRecord <= -3 ? 'Acımasız' : 'Temkinli',
      shielded: left > 0,
      shieldTurnsLeft: left,
      hasTrapAlarm: (s.structures.trapAlarm ?? 0) > 0,
      online,
      readyForNextTurn: p.ready,
      finished: Boolean(s.gameOver),
      ...(p.waiting ? { waiting: true } : {}),
      ...(this.data.hallOfFame?.[p.id]?.length ? { titles: this.data.hallOfFame[p.id] } : {}),
    };
  }

  publicCity(isOnline: (id: string) => boolean): MultiplayerCityState {
    const city = this.ensureCity();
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
      pacts: this.pacts.filter((x) => x.status === 'active'),
      districtControl: structuredClone(city.districtControl),
      season: { number: this.data.season ?? 1, lastTurn: this.cfg.seasonTurns, joinUntilTurn: this.cfg.joinUntilTurn, lateJoinUntilTurn: this.lateJoinCutoff() },
      scoreboard: this.scoreboard(),
      history: (this.data.history ?? []).slice(0, 3),
    };
  }

  /** Oyuncunun kendisine dönen bilgiler. */
  me(p: PlayerRecord) {
    const alliance = this.allianceOf(p.id);
    const privateRadio = (this.data.privateRadio ?? [])
      .filter((m) => {
        if (m.channel === 'alliance') {
          return Boolean(alliance && alliance.members.includes(p.id) && alliance.members.includes(m.senderId));
        }
        if (m.channel === 'direct') {
          return m.senderId === p.id || m.recipientId === p.id;
        }
        return false;
      })
      .slice(0, 30);
    return {
      playerId: p.id,
      playerName: p.name,
      email: p.email ?? null,
      state: p.state,
      ready: p.ready,
      canUndo: p.undo.length > 0,
      shieldTurnsLeft: this.shieldTurnsLeft(p),
      raidedThisTurn: p.lastRaidTurn === this.data.turn,
      pacts: this.pacts.filter((x) => x.members.includes(p.id)),
      privateRadio,
      titles: this.data.hallOfFame?.[p.id] ?? [],
      waiting: Boolean(p.waiting),
      activeScavenge: this.getScavengeView(p),
    };
  }

  // -------------------------------------------------------------------------
  // Canlı Oda Oda Gece Keşfi ve Aynı Mekânda Çok Oyunculu Karşılaşma
  // -------------------------------------------------------------------------

  private scavengeParticipants(session: ScavengeSession): string[] {
    return Object.values(session.actors)
      .filter((a) => !a.bot)
      .map((a) => a.playerId);
  }

  /** Oyuncunun aktif canlı keşif görünümünü döner (süresi dolan karşılaşmaları çözer). */
  getScavengeView(p: PlayerRecord): ScavengeClientView | null {
    const key = this.activeScavengeByPlayer.get(p.id);
    if (!key) return null;
    const session = this.scavengeSessions.get(key);
    if (!session || session.turn !== this.data.turn) {
      this.activeScavengeByPlayer.delete(p.id);
      return null;
    }
    const actor = session.actors[p.id];
    if (!actor || actor.extracted) {
      this.activeScavengeByPlayer.delete(p.id);
      return null;
    }
    const now = this.cfg.now();
    const rng = new Rng(this.cfg.seed());
    if (resolveExpiredEncounters(session, rng, now)) {
      this.ensureCity().stock[session.locationId] = collectRemainingStock(session);
    }
    return projectScavengeView(session, p.id, now);
  }

  /** Süresi dolan 15 sn'lik çok oyunculu karşılaşmaları çözer; etkilenen oyuncu kimliklerini döner. */
  tickScavengeTimeouts(): string[] {
    const affected = new Set<string>();
    const now = this.cfg.now();
    const rng = new Rng(this.cfg.seed());
    for (const session of this.scavengeSessions.values()) {
      if (resolveExpiredEncounters(session, rng, now)) {
        this.ensureCity().stock[session.locationId] = collectRemainingStock(session);
        for (const id of this.scavengeParticipants(session)) affected.add(id);
      }
    }
    return [...affected];
  }

  /** Oyuncuyu seçili keşif karakteriyle ortak mekân binasına sokar. */
  startScavenge(
    p: PlayerRecord,
    charId?: string,
  ): Result<{ view: ScavengeClientView; participantIds: string[] }> {
    if (!this.isLive(p)) return fail('Sezonun bitti.');
    if (p.ready) return fail('Gece için hazırsın; önce "Emirleri değiştir" de.');

    const existing = this.getScavengeView(p);
    if (existing) {
      const sess = this.scavengeSessions.get(this.activeScavengeByPlayer.get(p.id)!)!;
      return ok({ view: existing, participantIds: this.scavengeParticipants(sess) });
    }

    const doneIds = new Set(p.state.liveScavengedIds ?? []);
    const candidates = p.state.characters.filter(
      (c) =>
        c.status === 'active' &&
        !isBroken(c) &&
        c.orders.night.kind === 'scavenge' &&
        (c.orders.night.mission ?? 'search') === 'search' &&
        !doneIds.has(c.id),
    );
    const char = charId ? candidates.find((c) => c.id === charId) : candidates[0];
    if (!char || char.orders.night.kind !== 'scavenge') {
      return fail('Canlı keşfe çıkacak uygun keşifçi yok. Önce Gece ekranından bir karakteri mekâna ata.');
    }

    const task = char.orders.night;
    const locId = task.locationId;
    if (!isLocationKnown(p.state, locId)) return fail('Bu mekân henüz sisin içinde.');
    if (!isBridgeAccessible(p.state, locId)) return fail('Köprü kapalı olduğu için bu mekâna geçilemiyor.');
    if (!routeOpenTo(p.state, locId)) return fail('Bu mekâna giden yol karla kapalı.');

    const city = this.ensureCity();
    const key = `${this.data.turn}:${locId}`;
    const now = this.cfg.now();
    const rng = new Rng(this.cfg.seed());

    let session = this.scavengeSessions.get(key);
    if (!session) {
      session = createScavengeSession(this.data.turn, locId, city.stock[locId] ?? {}, rng, now);
      this.scavengeSessions.set(key, session);
    }

    const alloc = allocateWeapons(p.state);
    const wInfo = alloc.scavengers[char.id] ?? { weapon: char.equipment.weapon, hasAmmo: false };

    joinScavengeSession(session, {
      playerId: p.id,
      playerName: p.name,
      state: p.state,
      char,
      weapon: wInfo.weapon,
      hasAmmo: wInfo.hasAmmo,
      stance: task.stance,
      bot: Boolean(p.bot),
      now,
    });
    this.activeScavengeByPlayer.set(p.id, key);

    // Aynı turda aynı mekâna giden (veya tehlikeli mekânda devriye atan) bot sığınakları da binaya girer
    const botCandidates = this.livePlayers().filter((o) => o.bot && o.id !== p.id && !session!.actors[o.id]);
    const sameLocBots = botCandidates.filter((b) =>
      b.state.characters.some((c) => c.status === 'active' && !isBroken(c) && c.orders.night.kind === 'scavenge' && c.orders.night.locationId === locId),
    );
    const chosenBots =
      sameLocBots.length > 0
        ? sameLocBots.slice(0, 2)
        : botCandidates.length > 0 && LOCATIONS[locId].hostility !== 'safe' && rng.chance(0.65)
          ? [rng.pick(botCandidates)]
          : [];

    for (const b of chosenBots) {
      const bChar =
        b.state.characters.find((c) => c.status === 'active' && !isBroken(c) && c.orders.night.kind === 'scavenge' && c.orders.night.locationId === locId) ??
        b.state.characters.find((c) => c.status === 'active' && !isBroken(c));
      if (!bChar) continue;
      const bAlloc = allocateWeapons(b.state);
      const bw = bAlloc.scavengers[bChar.id] ?? { weapon: bChar.equipment.weapon, hasAmmo: false };
      joinScavengeSession(session, {
        playerId: b.id,
        playerName: b.name,
        state: b.state,
        char: bChar,
        weapon: bw.weapon,
        hasAmmo: bw.hasAmmo,
        stance: bChar.orders.night.kind === 'scavenge' ? bChar.orders.night.stance : 'cautious',
        bot: true,
        now,
      });
    }

    city.stock[locId] = collectRemainingStock(session);
    this.syncAll();

    const view = projectScavengeView(session, p.id, now)!;
    return ok({ view, participantIds: this.scavengeParticipants(session) });
  }

  /** Canlı keşif sırasında oda geçişi, kapı dinleme, arama, çanta transferi, karşılaşma ve çıkış hamlesi. */
  scavengeAction(
    p: PlayerRecord,
    action: ScavengeAction,
  ): Result<{ view: ScavengeClientView; participantIds: string[]; extracted: boolean }> {
    const key = this.activeScavengeByPlayer.get(p.id);
    if (!key) return fail('Aktif bir gece keşfinde değilsin.', 404);
    const session = this.scavengeSessions.get(key);
    if (!session || session.turn !== this.data.turn) {
      this.activeScavengeByPlayer.delete(p.id);
      return fail('Keşif oturumu sona erdi.', 410);
    }
    const actor = session.actors[p.id];
    if (!actor) return fail('Keşif kaydı bulunamadı.', 404);

    const now = this.cfg.now();
    const rng = new Rng(this.cfg.seed());
    const res = applyScavengeAction(session, p.id, action, rng, now);
    if (!res.ok) return fail(res.error);

    const city = this.ensureCity();
    city.stock[session.locationId] = collectRemainingStock(session);

    if (res.encounterResolved && res.encounterResolved.summary) {
      if (res.encounterResolved.winnerId) {
        this.systemRadio(
          'GECE YANKISI',
          `${session.locationName} yakınlarında gece çatışma sesleri duyuldu; iki ekip karanlıkta ganimet için karşılaştı.`,
        );
      }
      // Karşılaşmanın öbür gerçek oyuncusu varsa onun durumu da güncellensin
      const otherId = res.encounterResolved.actorA === p.id ? res.encounterResolved.actorB : res.encounterResolved.actorA;
      if (this.data.players[otherId] && !this.data.players[otherId]!.bot) {
        this.dirty.add(otherId);
      }
    }

    const participants = this.scavengeParticipants(session);
    const extracted = actor.extracted;
    const view = projectScavengeView(session, p.id, now)!;

    if (extracted) {
      this.finalizeScavengeActor(p, session, actor);
      this.activeScavengeByPlayer.delete(p.id);
    }

    this.changed();
    return ok({ view, participantIds: participants, extracted });
  }

  /** Binadan çıkan keşifçinin sırt çantasını, hasarını, cephanesini ve ahlak etkisini sığınağa işler. */
  private finalizeScavengeActor(p: PlayerRecord, session: ScavengeSession, actor: ScavengeActor): void {
    const inv = { ...p.state.inventory };
    const lootSummary: string[] = [];
    for (const [item, qty] of Object.entries(actor.backpack) as [ItemId, number][]) {
      if (!qty || qty <= 0) continue;
      inv[item] = (inv[item] ?? 0) + qty;
      lootSummary.push(`${qty} ${ITEMS[item]?.name ?? item}`);
    }

    // Harcanan mermi
    if (actor.ammoSpent > 0) {
      const ammo = ammoOf(actor.weapon);
      if (ammo && (inv[ammo] ?? 0) > 0) {
        inv[ammo] = Math.max(0, (inv[ammo] ?? 0) - actor.ammoSpent);
        if (inv[ammo] === 0) delete inv[ammo];
      }
    }

    const characters = p.state.characters.map((c) => {
      if (c.id !== actor.charId) {
        // Sivil soygunu / ihanet pususu empatik ev arkadaşlarını da üzer
        if (actor.moralDelta <= -2 && c.status === 'active' && c.traits.includes('empathetic')) {
          return {
            ...c,
            morale: clamp(c.morale - 6),
            traumaNote: `${actor.charName} bu gece yaptıklarını anlatmadı ama gözlerindeki karanlık içimi ürpertti.`,
          };
        }
        return c;
      }
      const nextHealth = clamp(actor.health, 1, 100);
      const guiltNote =
        actor.killsOrAmbush && (c.traits.includes('empathetic') || actor.moralDelta <= -3)
          ? `${session.locationName} karanlığında vurduğum kişinin sesi hâlâ kulağımda…`
          : actor.fled
            ? `${session.locationName} binasında pusuya düştüm, canımı zor kurtardım.`
            : c.traumaNote;
      return {
        ...c,
        health: nextHealth,
        wound: actor.wound,
        fatigue: clamp(c.fatigue + 20),
        morale: clamp(c.morale + actor.moraleDelta),
        ...(guiltNote ? { traumaNote: guiltNote } : {}),
      };
    });

    const liveIds = [...new Set([...(p.state.liveScavengedIds ?? []), actor.charId])];
    const latest = p.state.reports[0];
    const text =
      lootSummary.length > 0
        ? `Canlı Gece Keşfi (${session.locationName}): ${actor.charName} sırt çantasında ${lootSummary.join(', ')} ile döndü.`
        : `Canlı Gece Keşfi (${session.locationName}): ${actor.charName} eli boş döndü.`;
    const tone = actor.fled ? ('bad' as const) : lootSummary.length > 0 ? ('good' as const) : ('neutral' as const);
    const reports = latest
      ? [{ ...latest, entries: [...latest.entries, { tone, text }] }, ...p.state.reports.slice(1)]
      : [{ day: p.state.day, entries: [{ tone, text }] }];

    p.state = {
      ...p.state,
      inventory: inv,
      characters,
      moralRecord: p.state.moralRecord + actor.moralDelta,
      xp: p.state.xp + (bagCount(actor.backpack) > 0 ? 6 : 2),
      liveScavengedIds: liveIds,
      reports,
    };
    // Ganimet ve "bu gece keşfe çıktı" işareti geri alma ile silinmesin (yeniden keşfe çıkılabilirdi).
    p.undo = [];
    this.syncPlayer(p);
    this.dirty.add(p.id);
  }

  private finalizeAllScavengeSessions(): void {
    const city = this.ensureCity();
    for (const session of this.scavengeSessions.values()) {
      for (const actor of Object.values(session.actors)) {
        if (actor.bot || actor.extracted) continue;
        actor.extracted = true;
        const p = this.data.players[actor.playerId];
        if (p) this.finalizeScavengeActor(p, session, actor);
      }
      city.stock[session.locationId] = collectRemainingStock(session);
    }
    this.scavengeSessions.clear();
    this.activeScavengeByPlayer.clear();
  }
}

/**
 * Raftaki malın, aynı gece aynı mekânı arayanlar arasında paylaştırılması. tickets: her arayan kişi için
 * sığınağın kimliği (iki kişiyle gelen iki bilet alır). Her birim bir bilete düşer; toplam korunur.
 */
export function allotStock(stock: Inventory, tickets: string[], rng: Rng): Map<string, Inventory> {
  const owners = new Set(tickets);
  const shares = new Map<string, Inventory>([...owners].map((id) => [id, {} as Inventory]));
  if (owners.size === 1) {
    shares.set(tickets[0]!, { ...stock });
    return shares;
  }
  for (const [item, q] of Object.entries(stock) as [ItemId, number][]) {
    for (let u = 0; u < q; u++) {
      const share = shares.get(rng.pick(tickets))!;
      share[item] = (share[item] ?? 0) + 1;
    }
  }
  return shares;
}

function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 24) : '';
  return s || 'Sığınak';
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const e = raw.trim().toLowerCase();
  if (e.length < 5 || e.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
  return e;
}

const PROFANITY_RE =
  /\b(amk|aq|sik(?:tir|ik|eyim|erim|im)?|orospu|piç|pic|yavşak|yavsak|göt(?:veren)?|gotveren|ibne|kahpe|pezevenk|fuck|shit|bitch)\b/giu;

/** Telsiz metinlerindeki ağır küfürleri maskeler. */
export function filterProfanity(text: string): string {
  return text.replace(PROFANITY_RE, '***');
}

function isQty(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_OFFER_QTY;
}

/**
 * Mülteci başlangıcı (sezona geç katılan): tek kişi, erzak ve malzemenin yarısı (aşağı yuvarlanır).
 * Kuşanılan bıçak ve levye kalır; ikinci kişi ve onunla ilişkisi çıkar.
 */
export function refugeeStart(state: GameState): GameState {
  const [first] = state.characters;
  if (!first) return state;
  const inventory: Inventory = {};
  for (const [k, q] of Object.entries(state.inventory) as [ItemId, number][]) {
    const keep = k === first.equipment.weapon || k === first.equipment.tool ? Math.max(1, Math.floor(q / 2)) : Math.floor(q / 2);
    if (keep > 0) inventory[k] = keep;
  }
  return {
    ...state,
    inventory,
    characters: [first],
    relationships: state.relationships.filter((r) => r.charA === first.id && r.charB === first.id),
  };
}

const DIRECTIONS = ['doğuya', 'güneydoğuya', 'güneye', 'güneybatıya', 'batıya', 'kuzeybatıya', 'kuzeye', 'kuzeydoğuya'] as const;

/**
 * Kimliği belirsiz baskının izi: sabah telsizde, izlerin hangi yöne gittiği söylenir (haritada kuzey
 * yukarı, -z). Kimin yaptığını söylemez ama şüpheyi daraltır; baskın tamamen bedelsiz kalmaz.
 */
export function trailHint(targetSlot: number, attackerSlot: number): string {
  const [tx, tz] = MAP_SLOTS[targetSlot % MAP_SLOTS.length]!;
  const [ax, az] = MAP_SLOTS[attackerSlot % MAP_SLOTS.length]!;
  const dx = ax - tx;
  const dz = az - tz;
  if (Math.abs(dx) + Math.abs(dz) < 0.01) return 'İzler sokakta kayboldu.';
  const angle = Math.atan2(dz, dx); // +z güney
  const idx = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return `Kapının önündeki ayak izleri ${DIRECTIONS[idx]} gidiyordu.`;
}
