/**
 * Etkileşimli Oda Oda Gece Keşfi ve Aynı Mekânda Çok Oyunculu Karşılaşma Motoru.
 *
 * - Her mekânın (Hastane, Eczane, Apartman, Süpermarket vb.) 5 bağlantılı mimari odası vardır.
 * - Sunucu (ve yerel botlu şehirdeki World örneği), aynı turda aynı mekâna giden tüm oyuncular
 *   (ve botlar) için TEK bir paylaşılan bina oturumu (ScavengeSession) açar.
 * - Odalardaki dolaplar doğrudan ortak şehir stoğundan (city.stock[locationId]) beslenir:
 *   bir oyuncunun çantasına attığı ilaç diğer oyuncunun gözünün önünde raftan eksilir.
 * - Kapalı odaların arkasında tehdit veya başka bir oyuncu varsa ses halkaları (soundRipples)
 *   belirir; "Kapıyı Dinle" ile içeride kimin olduğu sezilir.
 * - İki sığınağın keşifçisi aynı odaya girdiğinde 15 saniyelik canlı karşılaşma (ScavengeEncounter)
 *   başlar: Saldır/Pusu, Silah Doğrult (Tehdit), Gölgelere Çekil (Kaç), Silah İndir (Paylaş).
 *   Çatışmayı kazanan rakibin sırt çantasından doğrudan ganimet alır.
 */
import { ITEMS, LOCATIONS, WEAPONS } from './content';
import { armorMitigationOf, carryCapacity, combatPower } from './helpers';
import { Rng } from './rng';
import type {
  Character,
  GameState,
  Inventory,
  ItemId,
  LocationId,
  Stance,
  ToolChoice,
  WeaponChoice,
} from './types';

export type ObstacleKind = 'none' | 'locked' | 'rubble';
export type EncounterTactic = 'attack' | 'holdup' | 'retreat' | 'share';
export type ScavengePosture = 'idle' | 'walk' | 'run' | 'crouch' | 'climb' | 'hidden' | 'loot' | 'attack';

export interface RoomTemplate {
  id: string;
  name: string;
  floor: 0 | 1;
  /** Bina kesitindeki konum (0–100 yüzde) */
  x: number;
  y: number;
  w: number;
  h: number;
  links: string[];
  containerName: string;
  obstacle: ObstacleKind;
  isExit?: boolean;
  /** Oda içi eşya öncelik ağırlığı */
  lootWeight: number;
}

export interface ScavengeRoom {
  id: string;
  name: string;
  floor: 0 | 1;
  x: number;
  y: number;
  w: number;
  h: number;
  links: string[];
  containerName: string;
  obstacle: ObstacleKind;
  obstacleCleared: boolean;
  isExit?: boolean;
  /** Odanın paylaşılan gerçek stoğu (sunucu city.stock dilimi) */
  stock: Partial<Record<ItemId, number>>;
  /** Odadaki yerel NPC varlığı (sivil veya silahlı yağmacı) */
  npc: null | {
    kind: 'civilian' | 'bandit';
    name: string;
    power: number;
    hostile: boolean;
    hp?: number;
    maxHp?: number;
    defeated?: boolean;
  };
  /** Son ses/gürültü damgası (yakın odalarda ses halkası gösterir) */
  lastNoiseAt: number;
  lastNoiseLabel: string;
  lastNoiseBy?: string;
}

export interface ScavengeActor {
  playerId: string;
  playerName: string;
  charId: string;
  charName: string;
  archetype: Character['archetype'];
  bot: boolean;
  stance: Stance;
  weapon: WeaponChoice;
  hasAmmo: boolean;
  tool: ToolChoice;
  armor: Character['equipment']['armor'];
  power: number;
  stealth: number;
  health: number;
  wound: 0 | 1 | 2;
  roomId: string;
  /** Canlı 2D yan kesit koordinatı ve duruşu (1280×620 sahne pikseli) */
  posX?: number;
  posY?: number;
  facingLeft?: boolean;
  posture?: ScavengePosture;
  hidden?: boolean;
  lastMoveAt?: number;
  visitedRooms: string[];
  listenedRooms: string[];
  searchedRooms: string[];
  backpack: Partial<Record<ItemId, number>>;
  maxSlots: number;
  /** 21:00 = 0 dk, 05:00 = 480 dk */
  minutesElapsed: number;
  noiseLevel: number;
  extracted: boolean;
  fled: boolean;
  moralDelta: number;
  moraleDelta: number;
  ammoSpent: number;
  killsOrAmbush: boolean;
  log: { at: number; tone: 'neutral' | 'good' | 'bad' | 'warn'; text: string }[];
}

export interface ScavengeEncounter {
  id: string;
  roomId: string;
  roomName: string;
  actorA: string; // playerId
  actorB: string; // playerId
  createdAt: number;
  deadlineAt: number;
  choices: Partial<Record<string, EncounterTactic>>;
  resolved: boolean;
  summary?: string;
  lootTransferred?: { fromId: string; toId: string; items: Partial<Record<ItemId, number>> };
  winnerId?: string | null;
}

export interface ScavengeSession {
  id: string;
  turn: number;
  locationId: LocationId;
  locationName: string;
  rooms: Record<string, ScavengeRoom>;
  actors: Record<string, ScavengeActor>; // keyed by playerId
  encounters: ScavengeEncounter[];
  /** Başlangıçtaki toplam stok referansı (fark hesabı için) */
  createdAt: number;
}

export type ScavengeAction =
  | { type: 'move'; roomId: string }
  | {
      type: 'syncPose';
      roomId: string;
      posX: number;
      posY: number;
      facingLeft: boolean;
      posture: ScavengePosture;
      hidden?: boolean;
      noise?: 'none' | 'soft' | 'loud';
    }
  | { type: 'strikeNpc'; roomId: string; ambush?: boolean }
  | { type: 'npcHitPlayer'; roomId: string; damage: number }
  | { type: 'listen'; roomId: string }
  | { type: 'unlock'; roomId: string; method: 'tool' | 'hands' }
  | { type: 'search'; roomId: string }
  | { type: 'take'; roomId: string; item: ItemId; qty?: number }
  | { type: 'drop'; roomId: string; item: ItemId; qty?: number }
  | { type: 'encounterChoice'; encounterId: string; tactic: EncounterTactic }
  | { type: 'extract' };

/** Aynı binadaki diğer canlı oyuncuların / botların sisli görünümü. */
export interface ScavengeOtherActorView {
  playerId: string;
  playerName: string;
  charName: string;
  archetype: Character['archetype'];
  weapon: WeaponChoice;
  roomId: string;
  posX?: number;
  posY?: number;
  facingLeft?: boolean;
  posture?: ScavengePosture;
  hidden?: boolean;
  visible: boolean;
  loudNoise: boolean;
  bot: boolean;
}

/** İstemciye giden sisli (fog-of-war) görünüm: yalnızca kendi bilgisi + komşu ses halkaları. */
export interface ScavengeRoomView {
  id: string;
  name: string;
  floor: 0 | 1;
  x: number;
  y: number;
  w: number;
  h: number;
  links: string[];
  containerName: string;
  obstacle: ObstacleKind;
  obstacleCleared: boolean;
  isExit?: boolean;
  visited: boolean;
  listened: boolean;
  searched: boolean;
  /** Yalnızca arandıysa görünür */
  stock: Partial<Record<ItemId, number>> | null;
  /** Ses halkası: komşu odada hareket/gürültü/NPC/rakip oyuncu varsa görünür */
  soundRipple: null | { intensity: 'soft' | 'loud'; hint: string };
  /** Odadaki yerel NPC canlı bilgisi (aynı odada veya dinlendiyse görünür) */
  npc?: null | {
    kind: 'civilian' | 'bandit';
    name: string;
    hostile: boolean;
    hp: number;
    maxHp: number;
    defeated: boolean;
  };
  /** Aynı odada veya dinlendiyse görünen varlık özeti */
  occupants: { label: string; kind: 'player' | 'bandit' | 'civilian'; weapon?: WeaponChoice }[];
}

export interface ScavengeClientView {
  sessionId: string;
  turn: number;
  locationId: LocationId;
  locationName: string;
  now: number;
  me: ScavengeActor;
  rooms: ScavengeRoomView[];
  otherActors: ScavengeOtherActorView[];
  activeEncounter: null | {
    id: string;
    roomId: string;
    roomName: string;
    deadlineAt: number;
    myChoice: EncounterTactic | null;
    rival: {
      playerId: string;
      playerName: string;
      charName: string;
      archetype: Character['archetype'];
      weapon: WeaponChoice;
      bagCount: number;
      bagMax: number;
      bot: boolean;
    };
  };
  lastEncounterResult: null | {
    id: string;
    summary: string;
    won: boolean;
    lost: boolean;
    lootTransferred?: { fromId: string; toId: string; items: Partial<Record<ItemId, number>> };
  };
  /** Şehirdeki bu mekânda başka aktif keşifçi var mı (sayı gizli, gerilim hissi için genel sezgi) */
  othersPresent: boolean;
}

export const SCAVENGE_MAX_MINUTES = 480; // 21:00 -> 05:00
const ENCOUNTER_TACTICS: readonly EncounterTactic[] = ['attack', 'holdup', 'retreat', 'share'];

/** İstemciden gelen eşya kimliği gerçek bir eşya mı (prototip anahtarları dahil reddedilir). */
function isItemId(item: unknown): item is ItemId {
  return typeof item === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, item);
}

/** İstemciden gelen adet: en az 1 tam sayı (NaN/kesirli/negatif değerler eşya çoğaltamaz). */
function wholeQty(qty: unknown): number {
  const n = typeof qty === 'number' && Number.isFinite(qty) ? Math.floor(qty) : 1;
  return Math.max(1, n);
}
export const ENCOUNTER_TIMEOUT_MS = 15_000;

/** Her mekân türüne özel 5 odalı mimari bina kesitleri. */
function templatesFor(locationId: LocationId): RoomTemplate[] {
  const custom: Partial<Record<LocationId, [string, string, string, string, string]>> = {
    hospital: ['Acil Girişi', 'Bekleme Salonu', 'Ecza Deposu', 'Kilitli Ameliyathane', 'Üst Kat Koğuşu'],
    pharmacy: ['Ön Tezgâh', 'İlaç Rafları', 'Soğuk Dolap Odası', 'Kilitli Arka Depo', 'Bodrum Kileri'],
    supermarket: ['Kasa Önü', 'Gıda Reyonları', 'Soğuk Hava Deposu', 'Kilitli Müdür Odası', 'Yükleme Rampası'],
    apartment: ['Merdiven Boşluğu', 'Oturma Odası', 'Mutfak Kileri', 'Kilitli Yatak Odası', 'Çatı Arası'],
    school: ['Giriş Koridoru', 'Sınıflar', 'Yemekhane', 'Kilitli Öğretmenler Odası', 'Kazan Dairesi'],
    factory: ['Avlu Kapısı', 'Üretim Bandı', 'Takımhane', 'Kilitli Malzeme Kasası', 'Üst Kontrol Odası'],
    mall: ['Ana Kapı', 'Vitrin Katı', 'Eczane & Market Köşesi', 'Kilitli Güvenlik Odası', 'Servis Koridoru'],
    hardware: ['Dükkân Önü', 'Alet Rafları', 'Kereste Deposu', 'Kilitli Demir Dolap', 'Arka Atölye'],
    bakery: ['Tezgâh Önü', 'Fırın Ocağı', 'Un Kileri', 'Kilitli Arka Oda', 'Kömürlük'],
    gasStation: ['Pompa Önü', 'Market Kasası', 'Tamir Garajı', 'Kilitli Yakıt Deposu', 'Arka Sundurma'],
    policeStation: ['Nöbetçi Girişi', 'Kayıt Bürosu', 'Soyunma Odası', 'Kilitli Silahlık', 'Gözaltı Koridoru'],
    checkpoint: ['Barikat Girişi', 'Nöbet Kulübesi', 'İkmal Çadırı', 'Kilitli Mühimmat Sandığı', 'Kum Torbası Mevzi'],
    elderly: ['Apartman Girişi', 'Salondaki Dolap', 'Küçük Mutfak', 'Kilitli Sandık Odası', 'Kiler'],
    railyard: ['Peron Girişi', 'Yük Vagonu', 'Makas Kulübesi', 'Kilitli Posta Vagonu', 'Bakım Hangarı'],
  };
  const names = custom[locationId] ?? ['Giriş Holü', 'Ana Salon', 'Depo', 'Kilitli Arka Oda', 'Üst Kat'];
  const containers = [
    'Giriş Kutusu',
    'Açık Raflar ve Çekmeceler',
    'Stok Dolabı',
    'Çelik Kilitli Dolap',
    'Enkaz Altı Sandık',
  ];

  return [
    {
      id: 'entry',
      name: names[0],
      floor: 0,
      x: 4,
      y: 54,
      w: 27,
      h: 38,
      links: ['hall', 'upper'],
      containerName: containers[0]!,
      obstacle: 'none',
      isExit: true,
      lootWeight: 1,
    },
    {
      id: 'hall',
      name: names[1],
      floor: 0,
      x: 35,
      y: 54,
      w: 29,
      h: 38,
      links: ['entry', 'storage', 'upper'],
      containerName: containers[1]!,
      obstacle: 'none',
      lootWeight: 2,
    },
    {
      id: 'storage',
      name: names[2],
      floor: 0,
      x: 68,
      y: 54,
      w: 28,
      h: 38,
      links: ['hall', 'locked'],
      containerName: containers[2]!,
      obstacle: 'rubble',
      lootWeight: 3,
    },
    {
      id: 'upper',
      name: names[4],
      floor: 1,
      x: 18,
      y: 10,
      w: 33,
      h: 36,
      links: ['entry', 'hall', 'locked'],
      containerName: containers[4]!,
      obstacle: 'none',
      lootWeight: 2,
    },
    {
      id: 'locked',
      name: names[3],
      floor: 1,
      x: 56,
      y: 10,
      w: 36,
      h: 36,
      links: ['upper', 'storage'],
      containerName: containers[3]!,
      obstacle: 'locked',
      lootWeight: 4,
    },
  ];
}

export function bagCount(bag: Partial<Record<ItemId, number>>): number {
  let sum = 0;
  for (const qty of Object.values(bag)) sum += qty ?? 0;
  return sum;
}

export function formatNightClock(minutesElapsed: number): string {
  const clamped = Math.max(0, Math.min(SCAVENGE_MAX_MINUTES, minutesElapsed));
  const totalMins = 21 * 60 + clamped;
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Mekânın gerçek paylaşılan stoğunu 5 odaya ağırlıklı biçimde dağıtır. */
export function createScavengeSession(
  turn: number,
  locationId: LocationId,
  locationStock: Inventory,
  rng: Rng,
  now = Date.now(),
): ScavengeSession {
  const locDef = LOCATIONS[locationId];
  const tpls = templatesFor(locationId);
  const rooms: Record<string, ScavengeRoom> = {};

  for (const t of tpls) {
    rooms[t.id] = {
      id: t.id,
      name: t.name,
      floor: t.floor,
      x: t.x,
      y: t.y,
      w: t.w,
      h: t.h,
      links: [...t.links],
      containerName: t.containerName,
      obstacle: t.obstacle,
      obstacleCleared: t.obstacle === 'none',
      isExit: t.isExit,
      stock: {},
      npc: null,
      lastNoiseAt: 0,
      lastNoiseLabel: '',
    };
  }

  // Gerçek mekân stoğunu odalara paylaştır (nadir/değerli eşyalar kilitli odaya ağırlıklı)
  const roomIds = tpls.map((t) => t.id);
  const weights = tpls.map((t) => t.lootWeight);
  const totalW = weights.reduce((a, b) => a + b, 0);

  for (const [item, qty] of Object.entries(locationStock) as [ItemId, number][]) {
    if (!qty || qty <= 0) continue;
    const val = ITEMS[item]?.baseValue ?? 10;
    for (let i = 0; i < qty; i++) {
      let chosen = 'hall';
      if (val >= 28 && rng.chance(0.55)) {
        chosen = rng.chance(0.7) ? 'locked' : 'storage';
      } else {
        let roll = rng.int(1, totalW);
        for (let r = 0; r < roomIds.length; r++) {
          roll -= weights[r]!;
          if (roll <= 0) {
            chosen = roomIds[r]!;
            break;
          }
        }
      }
      const room = rooms[chosen]!;
      room.stock[item] = (room.stock[item] ?? 0) + 1;
    }
  }

  // Mekân düşmanlık seviyesine göre içeride yerel NPC (sivil veya yağmacı) yerleştir
  if (locDef.hostility === 'hostile' || locDef.hostility === 'cautious') {
    const npcRoomId = rng.chance(0.55) ? 'upper' : 'storage';
    const isBandit = locDef.hostility === 'hostile' || rng.chance(0.6);
    rooms[npcRoomId]!.npc = isBandit
      ? {
          kind: 'bandit',
          name: 'Silahlı Yağmacı',
          power: Math.round(14 + locDef.risk * 32),
          hostile: true,
          hp: 60 + Math.round(locDef.risk * 40),
          maxHp: 60 + Math.round(locDef.risk * 40),
        }
      : {
          kind: 'civilian',
          name: 'Korkmuş Sivil',
          power: 8,
          hostile: false,
          hp: 45,
          maxHp: 45,
        };
    rooms[npcRoomId]!.lastNoiseAt = now;
    rooms[npcRoomId]!.lastNoiseLabel = isBandit ? 'Boğuk fısıltı ve metal tıkırtısı' : 'Yavaş ayak sesleri ve öksürük';
  } else if (locDef.hostility === 'vulnerable' && rng.chance(0.65)) {
    rooms.hall!.npc = {
      kind: 'civilian',
      name: 'Evde Kalan Yaşlı Sakin',
      power: 5,
      hostile: false,
      hp: 40,
      maxHp: 40,
    };
    rooms.hall!.lastNoiseAt = now;
    rooms.hall!.lastNoiseLabel = 'İçeride baston tıkırtısı ve hafif öksürük';
  }

  return {
    id: `scav_${turn}_${locationId}`,
    turn,
    locationId,
    locationName: locDef.name,
    rooms,
    actors: {},
    encounters: [],
    createdAt: now,
  };
}

/** Bir oyuncunun (veya botun) keşif karakterini oturuma ekler. */
export function joinScavengeSession(
  session: ScavengeSession,
  params: {
    playerId: string;
    playerName: string;
    state: GameState;
    char: Character;
    weapon: WeaponChoice;
    hasAmmo: boolean;
    stance: Stance;
    bot: boolean;
    now?: number;
  },
): ScavengeActor {
  const existing = session.actors[params.playerId];
  if (existing) return existing;

  const now = params.now ?? Date.now();
  const c = params.char;
  const locDef = LOCATIONS[session.locationId];
  const toolMatchBonus = locDef.recommendedTool && c.equipment.tool === locDef.recommendedTool ? 2 : 0;
  const maxSlots = Math.max(4, carryCapacity(c, params.state) + toolMatchBonus);

  // Savaş gücü: gerçek karakter + silah + zırh + cephaneli atış
  const basePow = combatPower(c, params.weapon, params.hasAmmo, params.state);
  let stealth = 10;
  if (c.traits.includes('silentStep') || c.archetype === 'student') stealth += 6;
  if (c.equipment.tool === 'nightScope') stealth += 5;
  if (c.equipment.tool === 'flashlight') stealth += 2;
  if (params.stance === 'cautious') stealth += 3;

  // Botlar binanın iç odalarından birinde (giriş hariç) başlamış gibi konumlanır ki oyuncunun
  // önüne hemen kapıda değil, keşif sırasında ses halkalarıyla çıksın.
  const startRoom = params.bot ? (Object.keys(session.actors).length % 2 === 0 ? 'upper' : 'hall') : 'entry';

  const actor: ScavengeActor = {
    playerId: params.playerId,
    playerName: params.playerName,
    charId: c.id,
    charName: c.name,
    archetype: c.archetype,
    bot: params.bot,
    stance: params.stance,
    weapon: params.weapon,
    hasAmmo: params.hasAmmo,
    tool: c.equipment.tool,
    armor: c.equipment.armor,
    power: basePow,
    stealth,
    health: c.health,
    wound: c.wound,
    roomId: startRoom,
    visitedRooms: [startRoom],
    listenedRooms: [],
    searchedRooms: [],
    backpack: {},
    maxSlots,
    minutesElapsed: 0,
    noiseLevel: 0,
    extracted: false,
    fled: false,
    moralDelta: 0,
    moraleDelta: 0,
    ammoSpent: 0,
    killsOrAmbush: false,
    log: [
      {
        at: now,
        tone: 'neutral',
        text: `${c.name}, ${session.locationName} binasına sızdı. Çanta kapasitesi: ${maxSlots} slot.`,
      },
    ],
  };

  session.actors[params.playerId] = actor;
  const room = session.rooms[startRoom];
  if (room) {
    room.lastNoiseAt = now;
    room.lastNoiseLabel = params.bot ? 'İçeride hafif ayak sesleri' : 'Kapı gıcırtısı';
    room.lastNoiseBy = params.playerId;
  }

  // Bot başlarken girdiği odadan 1–2 eşya toplamış olsun ki çatışmada değerli ganimet taşıyabilsin
  if (params.bot && room) {
    let picked = 0;
    for (const [item, qty] of Object.entries(room.stock) as [ItemId, number][]) {
      if (picked >= 2 || !qty || qty <= 0) continue;
      room.stock[item] = qty - 1;
      if ((room.stock[item] ?? 0) <= 0) delete room.stock[item];
      actor.backpack[item] = (actor.backpack[item] ?? 0) + 1;
      picked++;
    }
    actor.searchedRooms.push(startRoom);
  }

  return actor;
}

function activeEncounterOf(session: ScavengeSession, playerId: string): ScavengeEncounter | undefined {
  return session.encounters.find((e) => !e.resolved && (e.actorA === playerId || e.actorB === playerId));
}

function addLog(actor: ScavengeActor, now: number, tone: 'neutral' | 'good' | 'bad' | 'warn', text: string) {
  actor.log.unshift({ at: now, tone, text });
  if (actor.log.length > 24) actor.log.length = 24;
}

/** Aynı odada iki aktif keşifçi (insan-insan veya insan-bot) varsa canlı karşılaşma başlatır. */
function maybeTriggerEncounter(session: ScavengeSession, mover: ScavengeActor, now: number): ScavengeEncounter | null {
  if (mover.extracted || mover.hidden) return null;
  if (activeEncounterOf(session, mover.playerId)) return null;

  const rival = Object.values(session.actors).find(
    (other) =>
      other.playerId !== mover.playerId &&
      !other.extracted &&
      !other.hidden &&
      other.roomId === mover.roomId &&
      !activeEncounterOf(session, other.playerId) &&
      // Aynı iki oyuncu bu odada az önce çözülen karşılaşmayı tekrar tetiklemesin
      !session.encounters.some(
        (e) =>
          e.resolved &&
          e.roomId === mover.roomId &&
          ((e.actorA === mover.playerId && e.actorB === other.playerId) ||
            (e.actorA === other.playerId && e.actorB === mover.playerId)),
      ),
  );
  if (!rival) return null;

  const room = session.rooms[mover.roomId]!;
  const enc: ScavengeEncounter = {
    id: `enc_${session.encounters.length + 1}_${now}`,
    roomId: room.id,
    roomName: room.name,
    actorA: mover.playerId,
    actorB: rival.playerId,
    createdAt: now,
    deadlineAt: now + ENCOUNTER_TIMEOUT_MS,
    choices: {},
    resolved: false,
  };
  session.encounters.push(enc);

  addLog(mover, now, 'warn', `${room.name} odasında ${rival.playerName} ekibinden ${rival.charName} ile burun buruna geldin!`);
  addLog(rival, now, 'warn', `${room.name} odasında ${mover.playerName} ekibinden ${mover.charName} karşında belirdi!`);

  // Bot ise anında kendi taktiğini seçer (insan karar verdiğinde hemen çözülür)
  if (rival.bot) enc.choices[rival.playerId] = pickBotEncounterTactic(rival, mover);
  if (mover.bot) enc.choices[mover.playerId] = pickBotEncounterTactic(mover, rival);

  return enc;
}

function pickBotEncounterTactic(bot: ScavengeActor, foe: ScavengeActor): EncounterTactic {
  const ratio = bot.power / Math.max(1, foe.power);
  if (bot.stance === 'aggressive') {
    if (ratio >= 1.15) return 'attack';
    if (ratio >= 0.85) return 'holdup';
    return 'retreat';
  }
  if (ratio >= 1.35 && bagCount(foe.backpack) >= 2) return 'holdup';
  if (ratio < 0.85) return 'retreat';
  return 'share';
}

/** Kaybedenin çantasından en değerli N kalemi kazanana (yer kalmazsa oda stoğuna) aktarır. */
function transferLoot(
  from: ScavengeActor,
  to: ScavengeActor,
  room: ScavengeRoom,
  maxItems: number,
): Partial<Record<ItemId, number>> {
  const moved: Partial<Record<ItemId, number>> = {};
  const sorted = (Object.entries(from.backpack) as [ItemId, number][])
    .filter(([, q]) => q > 0)
    .sort((a, b) => (ITEMS[b[0]]?.baseValue ?? 0) - (ITEMS[a[0]]?.baseValue ?? 0));

  let taken = 0;
  for (const [item, qty] of sorted) {
    for (let i = 0; i < qty && taken < maxItems; i++) {
      from.backpack[item] = (from.backpack[item] ?? 1) - 1;
      if ((from.backpack[item] ?? 0) <= 0) delete from.backpack[item];
      if (bagCount(to.backpack) < to.maxSlots) {
        to.backpack[item] = (to.backpack[item] ?? 0) + 1;
      } else {
        room.stock[item] = (room.stock[item] ?? 0) + 1;
      }
      moved[item] = (moved[item] ?? 0) + 1;
      taken++;
    }
  }
  return moved;
}

function formatLootList(items: Partial<Record<ItemId, number>>): string {
  const parts = (Object.entries(items) as [ItemId, number][])
    .filter(([, q]) => q > 0)
    .map(([k, q]) => `${q} ${ITEMS[k]?.name ?? k}`);
  return parts.length > 0 ? parts.join(', ') : 'hiçbir eşya';
}

function retreatRoomFor(session: ScavengeSession, actor: ScavengeActor, currentRoom: ScavengeRoom): string {
  if (currentRoom.links.includes('entry')) return 'entry';
  const visitedLink = currentRoom.links.find((id) => actor.visitedRooms.includes(id));
  return visitedLink ?? currentRoom.links[0] ?? 'entry';
}

/** İki oyuncunun (veya insan+botun) karşılaşmasını otoriter biçimde çözer (idempotent). */
export function resolveEncounter(session: ScavengeSession, enc: ScavengeEncounter, rng: Rng, now: number): void {
  if (enc.resolved) return;
  const a = session.actors[enc.actorA];
  const b = session.actors[enc.actorB];
  const room = session.rooms[enc.roomId];
  if (!a || !b || !room) {
    enc.resolved = true;
    return;
  }

  const ta: EncounterTactic = enc.choices[a.playerId] ?? (a.stance === 'aggressive' ? 'attack' : 'retreat');
  const tb: EncounterTactic = enc.choices[b.playerId] ?? (b.stance === 'aggressive' ? 'attack' : 'retreat');
  enc.choices[a.playerId] = ta;
  enc.choices[b.playerId] = tb;

  a.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, a.minutesElapsed + 20);
  b.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, b.minutesElapsed + 20);
  room.lastNoiseAt = now;

  // 1) İki taraf da barışçıl paylaştı
  if (ta === 'share' && tb === 'share') {
    enc.resolved = true;
    enc.winnerId = null;
    enc.summary = `${a.playerName} (${a.charName}) ve ${b.playerName} (${b.charName}) karanlıkta silah indirdi; ${room.name} sessizce paylaşıldı.`;
    a.moraleDelta += 5;
    b.moraleDelta += 5;
    a.moralDelta += 1;
    b.moralDelta += 1;
    room.lastNoiseLabel = 'Alçak sesli fısıltılar';
    addLog(a, now, 'good', enc.summary);
    addLog(b, now, 'good', enc.summary);
    return;
  }

  // 2) İki taraf da geri çekildi
  if (ta === 'retreat' && tb === 'retreat') {
    enc.resolved = true;
    enc.winnerId = null;
    a.roomId = retreatRoomFor(session, a, room);
    b.roomId = retreatRoomFor(session, b, room);
    enc.summary = `İki taraf da gölgelere çekildi; ${room.name} odasında kan dökülmedi.`;
    addLog(a, now, 'neutral', enc.summary);
    addLog(b, now, 'neutral', enc.summary);
    return;
  }

  // 2b) Bir taraf silah indirdi, diğeri gölgelere çekildi: kimse saldırmadı, çatışma yok
  if ((ta === 'retreat' && tb === 'share') || (ta === 'share' && tb === 'retreat')) {
    const fleer = ta === 'retreat' ? a : b;
    enc.resolved = true;
    enc.winnerId = null;
    fleer.roomId = retreatRoomFor(session, fleer, room);
    enc.summary = `${fleer.charName} (${fleer.playerName}) gölgelere çekildi; ${room.name} odasında kan dökülmedi.`;
    addLog(a, now, 'neutral', enc.summary);
    addLog(b, now, 'neutral', enc.summary);
    return;
  }

  // 3) Bir taraf kaçıyor, diğeri saldırıyor veya tehdit ediyor
  const handleFleeVsAggro = (fleer: ScavengeActor, aggro: ScavengeActor, aggroTactic: EncounterTactic) => {
    const escapeChance = Math.min(0.82, Math.max(0.28, 0.45 + (fleer.stealth - aggro.stealth) * 0.04));
    if (rng.chance(escapeChance)) {
      fleer.roomId = retreatRoomFor(session, fleer, room);
      enc.resolved = true;
      enc.winnerId = null;
      enc.summary = `${fleer.charName} (${fleer.playerName}), ${aggro.playerName} ekibinin baskısından karanlığa sıyrılıp kaçtı!`;
      addLog(fleer, now, 'good', enc.summary);
      addLog(aggro, now, 'neutral', enc.summary);
      return true;
    }
    if (aggroTactic === 'holdup') {
      const moved = transferLoot(fleer, aggro, room, 2);
      fleer.roomId = retreatRoomFor(session, fleer, room);
      aggro.moralDelta -= 1;
      enc.resolved = true;
      enc.winnerId = aggro.playerId;
      enc.lootTransferred = { fromId: fleer.playerId, toId: aggro.playerId, items: moved };
      enc.summary = `${aggro.charName} (${aggro.playerName}) kaçan ${fleer.charName}'i köşeye sıkıştırdı ve çantasından ${formatLootList(moved)} aldı.`;
      addLog(aggro, now, 'good', enc.summary);
      addLog(fleer, now, 'bad', enc.summary);
      return true;
    }
    return false;
  };

  if (ta === 'retreat' && (tb === 'attack' || tb === 'holdup')) {
    if (handleFleeVsAggro(a, b, tb)) return;
  } else if (tb === 'retreat' && (ta === 'attack' || ta === 'holdup')) {
    if (handleFleeVsAggro(b, a, ta)) return;
  }

  // 4) Tehdit vs Paylaş (kansız soygun)
  if (ta === 'holdup' && tb === 'share' && a.power >= b.power * 0.85) {
    const moved = transferLoot(b, a, room, 2);
    b.roomId = retreatRoomFor(session, b, room);
    a.moralDelta -= 2;
    b.moraleDelta -= 6;
    enc.resolved = true;
    enc.winnerId = a.playerId;
    enc.lootTransferred = { fromId: b.playerId, toId: a.playerId, items: moved };
    enc.summary = `${a.charName} (${a.playerName}) silah doğrulttu; ${b.charName} (${b.playerName}) kan dökülmesin diye ${formatLootList(moved)} bırakıp çekildi.`;
    addLog(a, now, 'good', enc.summary);
    addLog(b, now, 'bad', enc.summary);
    return;
  }
  if (tb === 'holdup' && ta === 'share' && b.power >= a.power * 0.85) {
    const moved = transferLoot(a, b, room, 2);
    a.roomId = retreatRoomFor(session, a, room);
    b.moralDelta -= 2;
    a.moraleDelta -= 6;
    enc.resolved = true;
    enc.winnerId = b.playerId;
    enc.lootTransferred = { fromId: a.playerId, toId: b.playerId, items: moved };
    enc.summary = `${b.charName} (${b.playerName}) silah doğrulttu; ${a.charName} (${a.playerName}) kan dökülmesin diye ${formatLootList(moved)} bırakıp çekildi.`;
    addLog(b, now, 'good', enc.summary);
    addLog(a, now, 'bad', enc.summary);
    return;
  }

  // 5) Gerçek Çatışma / Pusu (Saldır veya İhanet Pususu)
  const aBetrayed = ta === 'attack' && tb === 'share';
  const bBetrayed = tb === 'attack' && ta === 'share';
  const aScore = a.power * (aBetrayed ? 1.35 : 1) * (0.85 + rng.next() * 0.3);
  const bScore = b.power * (bBetrayed ? 1.35 : 1) * (0.85 + rng.next() * 0.3);

  const winner = aScore >= bScore ? a : b;
  const loser = winner === a ? b : a;
  const betrayal = winner === a ? aBetrayed : bBetrayed;

  // Mermi tüketimi
  if (a.hasAmmo && Boolean(WEAPONS[a.weapon as keyof typeof WEAPONS]?.ammo)) a.ammoSpent += 1;
  if (b.hasAmmo && Boolean(WEAPONS[b.weapon as keyof typeof WEAPONS]?.ammo)) b.ammoSpent += 1;

  // Hasar ve yara
  const loserArmor = armorMitigationOf({ equipment: { armor: loser.armor } } as Character);
  const winnerArmor = armorMitigationOf({ equipment: { armor: winner.armor } } as Character);
  const loserDmg = Math.max(10, Math.round(rng.int(16, 28) * loserArmor));
  const winnerDmg = betrayal ? Math.round(rng.int(3, 8) * winnerArmor) : Math.max(4, Math.round(rng.int(7, 15) * winnerArmor));

  loser.health = Math.max(10, loser.health - loserDmg);
  loser.wound = Math.min(2, Math.max(loser.wound, loserDmg >= 18 ? 2 : 1)) as 0 | 1 | 2;
  winner.health = Math.max(15, winner.health - winnerDmg);
  if (winnerDmg >= 12) winner.wound = Math.max(winner.wound, 1) as 0 | 1 | 2;

  // Kazanan, kaybedenin sırt çantasından en değerli 3 kaleme el koyar!
  const stolen = transferLoot(loser, winner, room, 3);
  loser.roomId = retreatRoomFor(session, loser, room);
  loser.fled = true;

  // Ahlaki ağırlık ve travma
  winner.killsOrAmbush = true;
  winner.moralDelta -= betrayal ? 4 : 2;
  winner.moraleDelta -= betrayal ? 10 : 4;
  loser.moraleDelta -= 10;

  room.lastNoiseAt = now;
  room.lastNoiseLabel = 'Yakın mesafeden silah sesleri ve boğuşma!';
  a.noiseLevel += 4;
  b.noiseLevel += 4;

  enc.resolved = true;
  enc.winnerId = winner.playerId;
  enc.lootTransferred = { fromId: loser.playerId, toId: winner.playerId, items: stolen };
  enc.summary = betrayal
    ? `${winner.charName} (${winner.playerName}) ateşkes işaretine ihanet edip ${loser.charName}'i pusuya düşürdü! Çantadan ${formatLootList(stolen)} ele geçirildi.`
    : `${room.name} odasında çatışma çıktı! ${winner.charName} (${winner.playerName}) üstün geldi ve ${loser.charName}'in çantasından ${formatLootList(stolen)} aldı.`;

  addLog(winner, now, 'good', enc.summary);
  addLog(loser, now, 'bad', enc.summary);
}

/** Süresi dolan karşılaşmaları otomatik çözer (kimse oyunu kilitleyemez). */
export function resolveExpiredEncounters(session: ScavengeSession, rng: Rng, now: number): boolean {
  let changed = false;
  for (const enc of session.encounters) {
    if (!enc.resolved && now >= enc.deadlineAt) {
      resolveEncounter(session, enc, rng, now);
      changed = true;
    }
  }
  return changed;
}

/** Oyuncunun her hamlesinden sonra aynı binadaki bot keşifçileri de bir adım hareket ettirir. */
export function tickBotScavengers(session: ScavengeSession, rng: Rng, now: number): void {
  for (const bot of Object.values(session.actors)) {
    if (!bot.bot || bot.extracted) continue;
    if (activeEncounterOf(session, bot.playerId)) continue;
    if (bot.minutesElapsed >= SCAVENGE_MAX_MINUTES - 45 || bagCount(bot.backpack) >= bot.maxSlots) {
      bot.extracted = true;
      continue;
    }

    const room = session.rooms[bot.roomId];
    if (!room) continue;

    // Bulunduğu odada stok varsa 1–2 parça alır
    const roomItems = (Object.entries(room.stock) as [ItemId, number][]).filter(([, q]) => q > 0);
    if (roomItems.length > 0 && rng.chance(0.65)) {
      const [item, qty] = rng.pick(roomItems);
      room.stock[item] = qty - 1;
      if ((room.stock[item] ?? 0) <= 0) delete room.stock[item];
      bot.backpack[item] = (bot.backpack[item] ?? 0) + 1;
      bot.minutesElapsed += 20;
      room.lastNoiseAt = now;
      room.lastNoiseLabel = 'Çekmece ve eşya karıştırma sesi';
      room.lastNoiseBy = bot.playerId;
      continue;
    }

    // Komşu odaya geç (kilitsiz veya kilidi kırarak)
    const targetId = rng.pick(room.links);
    const nextRoom = session.rooms[targetId];
    if (!nextRoom) continue;
    if (!nextRoom.obstacleCleared) {
      nextRoom.obstacleCleared = true;
      nextRoom.lastNoiseAt = now;
      nextRoom.lastNoiseLabel = 'Sert levye darbesi ve kırılan kilit sesi!';
      nextRoom.lastNoiseBy = bot.playerId;
    } else {
      nextRoom.lastNoiseAt = now;
      nextRoom.lastNoiseLabel = 'Karanlıkta yavaş ayak sesleri';
      nextRoom.lastNoiseBy = bot.playerId;
    }
    bot.roomId = targetId;
    if (!bot.visitedRooms.includes(targetId)) bot.visitedRooms.push(targetId);
    bot.minutesElapsed += 15;

    maybeTriggerEncounter(session, bot, now);
  }
}

export function applyScavengeAction(
  session: ScavengeSession,
  playerId: string,
  action: ScavengeAction,
  rng: Rng,
  now = Date.now(),
): { ok: true; encounterResolved?: ScavengeEncounter } | { ok: false; error: string } {
  const actor = session.actors[playerId];
  if (!actor) return { ok: false, error: 'Bu keşif oturumunda yer almıyorsun.' };
  if (actor.extracted) return { ok: false, error: 'Keşifçin zaten binadan çıktı.' };

  resolveExpiredEncounters(session, rng, now);

  const pendingEnc = activeEncounterOf(session, playerId);
  if (action.type === 'encounterChoice') {
    if (!pendingEnc || pendingEnc.id !== action.encounterId) {
      return { ok: false, error: 'Aktif karşılaşma bulunamadı.' };
    }
    if (!ENCOUNTER_TACTICS.includes(action.tactic)) {
      return { ok: false, error: 'Geçersiz karşılaşma taktiği.' };
    }
    pendingEnc.choices[playerId] = action.tactic;
    const bothReady = Boolean(pendingEnc.choices[pendingEnc.actorA] && pendingEnc.choices[pendingEnc.actorB]);
    if (bothReady) {
      resolveEncounter(session, pendingEnc, rng, now);
      return { ok: true, encounterResolved: pendingEnc };
    }
    return { ok: true };
  }

  if (pendingEnc) {
    return { ok: false, error: 'Önce önündeki karşılaşmaya karar vermelisin.' };
  }

  const currentRoom = session.rooms[actor.roomId];
  if (!currentRoom) return { ok: false, error: 'Oda bulunamadı.' };

  if (action.type === 'extract') {
    actor.extracted = true;
    addLog(actor, now, 'good', `${actor.charName} sırt çantasında ${bagCount(actor.backpack)} eşyayla şafaktan önce çıkışa ulaştı.`);
    return { ok: true };
  }

  if (actor.minutesElapsed >= SCAVENGE_MAX_MINUTES) {
    actor.extracted = true;
    addLog(actor, now, 'warn', 'Şafak söktü (05:00)! Keşifçi aceleyle binadan çıkmak zorunda kaldı.');
    return { ok: true };
  }

  switch (action.type) {
    case 'listen': {
      if (!currentRoom.links.includes(action.roomId)) {
        return { ok: false, error: 'Yalnızca bitişik odanın kapısını dinleyebilirsin.' };
      }
      const target = session.rooms[action.roomId]!;
      actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 10);
      if (!actor.listenedRooms.includes(target.id)) actor.listenedRooms.push(target.id);

      const others = Object.values(session.actors).filter((o) => o.playerId !== playerId && !o.extracted && o.roomId === target.id);
      if (others.length > 0) {
        addLog(actor, now, 'warn', `${target.name} kapısını dinledin: içeride başka bir sığınaktan ayak sesleri ve nefes duyuluyor!`);
      } else if (target.npc && !target.npc.defeated) {
        addLog(
          actor,
          now,
          target.npc.hostile ? 'warn' : 'neutral',
          `${target.name} kapısını dinledin: içeride ${target.npc.hostile ? 'silahlı biri' : 'yalnız bir sivil'} var.`,
        );
      } else {
        addLog(actor, now, 'neutral', `${target.name} kapısını dinledin: içerisi sessiz görünüyor.`);
      }
      tickBotScavengers(session, rng, now);
      return { ok: true };
    }

    case 'unlock': {
      if (!currentRoom.links.includes(action.roomId) && action.roomId !== currentRoom.id) {
        return { ok: false, error: 'Bu engele ulaşmak için bitişik odada olmalısın.' };
      }
      const target = session.rooms[action.roomId]!;
      if (target.obstacleCleared) return { ok: true };

      const hasLockpick = actor.tool === 'lockpick';
      const hasCrowbar = actor.tool === 'crowbar';
      const hasShovel = actor.tool === 'shovel';

      if (target.obstacle === 'locked') {
        if (action.method === 'tool' && hasLockpick) {
          target.obstacleCleared = true;
          actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 20);
          addLog(actor, now, 'good', `Maymuncukla ${target.name} kilidini çıt çıkarmadan açtın.`);
        } else if (action.method === 'tool' && hasCrowbar) {
          target.obstacleCleared = true;
          actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 20);
          actor.noiseLevel += 3;
          target.lastNoiseAt = now;
          target.lastNoiseLabel = 'Gürültülü levye ve kırılan kilit sesi!';
          target.lastNoiseBy = playerId;
          addLog(actor, now, 'warn', `Levyeyle ${target.name} kilidini kırdın; yankı bütün katta duyuldu!`);
        } else {
          target.obstacleCleared = true;
          actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 45);
          actor.noiseLevel += 4;
          target.lastNoiseAt = now;
          target.lastNoiseLabel = 'Kapı zorlama ve tahta kırılma sesi!';
          target.lastNoiseBy = playerId;
          addLog(actor, now, 'warn', `Aletsiz uğraşıp ${target.name} kapısını zorla açtın (45 dk sürdü, yüksek gürültü).`);
        }
      } else if (target.obstacle === 'rubble') {
        if (action.method === 'tool' && (hasShovel || hasCrowbar)) {
          target.obstacleCleared = true;
          actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 25);
          actor.noiseLevel += 2;
          target.lastNoiseAt = now;
          target.lastNoiseLabel = 'Kürek ve moloz temizleme sesi';
          target.lastNoiseBy = playerId;
          addLog(actor, now, 'good', `${hasShovel ? 'Kürek' : 'Levye'} ile ${target.name} molozunu hızla açtın.`);
        } else {
          target.obstacleCleared = true;
          actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 50);
          actor.noiseLevel += 3;
          target.lastNoiseAt = now;
          target.lastNoiseLabel = 'Dökülen tuğla ve enkaz sesi';
          target.lastNoiseBy = playerId;
          addLog(actor, now, 'warn', `Çıplak elle ${target.name} molozunu kaldırdın (50 dk sürdü).`);
        }
      }
      tickBotScavengers(session, rng, now);
      return { ok: true };
    }

    case 'move': {
      if (!currentRoom.links.includes(action.roomId)) {
        return { ok: false, error: 'Bu odaya doğrudan geçiş yok.' };
      }
      const target = session.rooms[action.roomId]!;
      if (!target.obstacleCleared) {
        return { ok: false, error: `${target.name} ${target.obstacle === 'locked' ? 'kilitli' : 'molozla kapalı'}; önce açmalısın.` };
      }
      actor.roomId = target.id;
      actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 15);
      if (!actor.visitedRooms.includes(target.id)) actor.visitedRooms.push(target.id);
      target.lastNoiseAt = now;
      target.lastNoiseLabel = actor.stance === 'cautious' ? 'Yavaş adım sesleri' : 'Aceleci ayak sesleri';
      target.lastNoiseBy = playerId;

      // 1) Odada yerel düşman NPC varsa anlık etkileşim
      if (target.npc && !target.npc.defeated) {
        if (target.npc.hostile) {
          const win = actor.power * (0.85 + rng.next() * 0.3) >= target.npc.power;
          if (actor.hasAmmo && Boolean(WEAPONS[actor.weapon as keyof typeof WEAPONS]?.ammo)) actor.ammoSpent += 1;
          if (win) {
            target.npc.defeated = true;
            const dmg = Math.max(4, Math.round(rng.int(5, 13) * armorMitigationOf({ equipment: { armor: actor.armor } } as Character)));
            actor.health = Math.max(15, actor.health - dmg);
            actor.noiseLevel += 3;
            addLog(actor, now, 'good', `${target.name} içindeki ${target.npc.name} etkisiz hâle getirildi (${dmg} hasar).`);
          } else {
            const dmg = Math.max(10, Math.round(rng.int(14, 24) * armorMitigationOf({ equipment: { armor: actor.armor } } as Character)));
            actor.health = Math.max(12, actor.health - dmg);
            actor.wound = Math.min(2, Math.max(actor.wound, 1)) as 0 | 1 | 2;
            actor.roomId = currentRoom.id;
            addLog(actor, now, 'bad', `${target.npc.name} ateş açtı! ${dmg} hasar alıp ${currentRoom.name} odasına geri çekildin.`);
            return { ok: true };
          }
        } else {
          addLog(actor, now, 'neutral', `${target.name} köşesinde ${target.npc.name} korkuyla seni izliyor; buradan eşya almak ekibi üzebilir.`);
        }
      } else {
        addLog(actor, now, 'neutral', `${target.name} odasına girdin.`);
      }

      // 2) Aynı odada başka bir oyuncu / bot var mı?
      const enc = maybeTriggerEncounter(session, actor, now);
      if (!enc) tickBotScavengers(session, rng, now);
      return { ok: true };
    }

    case 'search': {
      if (action.roomId !== actor.roomId) {
        return { ok: false, error: 'Yalnızca bulunduğun odayı arayabilirsin.' };
      }
      actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 20);
      if (!actor.searchedRooms.includes(currentRoom.id)) actor.searchedRooms.push(currentRoom.id);
      currentRoom.lastNoiseAt = now;
      currentRoom.lastNoiseLabel = 'Dolap ve çekmece karıştırma sesi';
      currentRoom.lastNoiseBy = playerId;

      const totalFound = bagCount(currentRoom.stock);
      addLog(
        actor,
        now,
        totalFound > 0 ? 'good' : 'neutral',
        totalFound > 0
          ? `${currentRoom.containerName} arandı: ${totalFound} parça eşya bulundu.`
          : `${currentRoom.containerName} tamamen boşaltılmış.`,
      );
      tickBotScavengers(session, rng, now);
      return { ok: true };
    }

    case 'take': {
      if (action.roomId !== actor.roomId) return { ok: false, error: 'Önce odaya girmelisin.' };
      if (!isItemId(action.item)) return { ok: false, error: 'Geçersiz eşya.' };
      if (!actor.searchedRooms.includes(currentRoom.id)) return { ok: false, error: 'Önce dolabı aramalısın.' };
      const avail = currentRoom.stock[action.item] ?? 0;
      if (avail <= 0) return { ok: false, error: 'Bu eşya rafta kalmadı (başka biri almış olabilir).' };
      const free = actor.maxSlots - bagCount(actor.backpack);
      if (free <= 0) return { ok: false, error: `Sırt çantası dolu (${actor.maxSlots}/${actor.maxSlots}). Önce bir eşya bırak.` };

      const takeQty = Math.min(avail, free, wholeQty(action.qty));
      currentRoom.stock[action.item] = avail - takeQty;
      if ((currentRoom.stock[action.item] ?? 0) <= 0) delete currentRoom.stock[action.item];
      actor.backpack[action.item] = (actor.backpack[action.item] ?? 0) + takeQty;

      // Sivilin yaşadığı odadan eşya çalmak ahlaki vicdan azabı yaratır
      if (currentRoom.npc && currentRoom.npc.kind === 'civilian' && !currentRoom.npc.defeated) {
        actor.moralDelta = Math.min(actor.moralDelta, Math.max(-4, actor.moralDelta - 1));
        actor.moraleDelta = Math.min(actor.moraleDelta, Math.max(-14, actor.moraleDelta - 3));
      }
      return { ok: true };
    }

    case 'syncPose': {
      const target = session.rooms[action.roomId];
      if (!target) return { ok: false, error: 'Geçersiz oda.' };
      if (action.roomId !== actor.roomId) {
        if (!target.obstacleCleared) {
          return { ok: false, error: `${target.name} kapalı; önce açmalısın.` };
        }
        actor.roomId = target.id;
        actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 6);
        if (!actor.visitedRooms.includes(target.id)) actor.visitedRooms.push(target.id);
      }
      if (Number.isFinite(action.posX)) actor.posX = Math.max(0, Math.min(1280, Math.round(action.posX)));
      if (Number.isFinite(action.posY)) actor.posY = Math.max(0, Math.min(720, Math.round(action.posY)));
      actor.facingLeft = Boolean(action.facingLeft);
      actor.posture = action.posture;
      actor.hidden = Boolean(action.hidden);
      actor.lastMoveAt = now;

      if (action.noise === 'loud') {
        actor.noiseLevel += 1;
        target.lastNoiseAt = now;
        target.lastNoiseLabel = 'Hızlı koşu ve ağır ayak sesleri!';
        target.lastNoiseBy = playerId;
      } else if (action.noise === 'soft') {
        target.lastNoiseAt = now;
        target.lastNoiseLabel = 'Yavaş adım sesleri';
        target.lastNoiseBy = playerId;
      }

      if (!actor.hidden) {
        const enc = maybeTriggerEncounter(session, actor, now);
        if (!enc && rng.chance(0.25)) tickBotScavengers(session, rng, now);
      }
      return { ok: true };
    }

    case 'strikeNpc': {
      const room = session.rooms[action.roomId];
      if (!room || room.id !== actor.roomId) return { ok: false, error: 'Aynı odada olmalısın.' };
      const npc = room.npc;
      if (!npc || npc.defeated) return { ok: false, error: 'Odada hedef yok.' };

      const maxHp = npc.maxHp ?? 70;
      const curHp = npc.hp ?? maxHp;
      const ambushMult = action.ambush ? 1.8 : 1;
      const dmg = Math.max(12, Math.round((actor.power * 1.45 + rng.int(4, 11)) * ambushMult));
      if (actor.hasAmmo && Boolean(WEAPONS[actor.weapon as keyof typeof WEAPONS]?.ammo)) {
        actor.ammoSpent += 1;
        actor.noiseLevel += 3;
        room.lastNoiseAt = now;
        room.lastNoiseLabel = 'Yakın mesafeden silah sesleri!';
        room.lastNoiseBy = playerId;
      } else {
        actor.noiseLevel += action.ambush ? 1 : 2;
        room.lastNoiseAt = now;
        room.lastNoiseLabel = 'Boğuşma ve darbe sesi';
        room.lastNoiseBy = playerId;
      }

      npc.hp = Math.max(0, curHp - dmg);
      actor.hidden = false;
      actor.posture = 'attack';
      actor.minutesElapsed = Math.min(SCAVENGE_MAX_MINUTES, actor.minutesElapsed + 5);

      if (npc.hp <= 0) {
        npc.defeated = true;
        actor.killsOrAmbush = true;
        if (!npc.hostile) {
          actor.moralDelta = Math.min(actor.moralDelta, Math.max(-5, actor.moralDelta - 3));
          actor.moraleDelta = Math.min(actor.moraleDelta, Math.max(-20, actor.moraleDelta - 14));
        } else {
          actor.moraleDelta = Math.min(actor.moraleDelta, Math.max(-14, actor.moraleDelta - 2));
        }
        addLog(
          actor,
          now,
          'good',
          action.ambush
            ? `Gölgeden pusu kurdun! ${npc.name} tek hamlede etkisiz hâle getirildi (${dmg} hasar).`
            : `${npc.name} etkisiz hâle getirildi (${dmg} hasar).`,
        );
      } else {
        // Karşı darbe (pusudan vurulmadıysa)
        if (!action.ambush && npc.hostile) {
          const armor = armorMitigationOf({ equipment: { armor: actor.armor } } as Character);
          const ret = Math.max(4, Math.round(rng.int(6, 13) * armor));
          actor.health = Math.max(10, actor.health - ret);
          if (ret >= 11) actor.wound = Math.min(2, Math.max(actor.wound, 1)) as 0 | 1 | 2;
          addLog(actor, now, 'warn', `${npc.name} vuruldu (−${dmg}), karşılık verdi (−${ret} can).`);
        } else {
          addLog(actor, now, 'good', `${npc.name} ağır darbe aldı (−${dmg} can).`);
        }
      }
      return { ok: true };
    }

    case 'npcHitPlayer': {
      const room = session.rooms[action.roomId];
      if (!room || room.id !== actor.roomId || !room.npc || room.npc.defeated || !room.npc.hostile) {
        return { ok: true };
      }
      if (actor.hidden) return { ok: true };
      const armor = armorMitigationOf({ equipment: { armor: actor.armor } } as Character);
      const rawDmg = Number.isFinite(action.damage) ? action.damage : 4;
      const dmg = Math.max(4, Math.min(22, Math.round(rawDmg * armor)));
      actor.health = Math.max(10, actor.health - dmg);
      if (dmg >= 14) actor.wound = Math.min(2, Math.max(actor.wound, 1)) as 0 | 1 | 2;
      addLog(actor, now, 'bad', `${room.npc.name} seni fark edip saldırdı (−${dmg} can)!`);
      return { ok: true };
    }

    case 'drop': {
      if (action.roomId !== actor.roomId) return { ok: false, error: 'Bulunduğun odaya bırakabilirsin.' };
      if (!isItemId(action.item)) return { ok: false, error: 'Geçersiz eşya.' };
      const have = actor.backpack[action.item] ?? 0;
      if (have <= 0) return { ok: false, error: 'Bu eşya çantanda yok.' };
      const dropQty = Math.min(have, wholeQty(action.qty));
      actor.backpack[action.item] = have - dropQty;
      if ((actor.backpack[action.item] ?? 0) <= 0) delete actor.backpack[action.item];
      currentRoom.stock[action.item] = (currentRoom.stock[action.item] ?? 0) + dropQty;
      return { ok: true };
    }
  }
}

/** Oturumdan bir oyuncunun sadece kendi duyabileceği/görebileceği sisli görünümü üretir. */
export function projectScavengeView(session: ScavengeSession, playerId: string, now = Date.now()): ScavengeClientView | null {
  const me = session.actors[playerId];
  if (!me) return null;

  const curRoom = session.rooms[me.roomId];
  const adjacent = new Set(curRoom?.links ?? []);

  const rooms: ScavengeRoomView[] = Object.values(session.rooms).map((r) => {
    const visited = me.visitedRooms.includes(r.id);
    const listened = me.listenedRooms.includes(r.id);
    const searched = me.searchedRooms.includes(r.id);
    const isHere = me.roomId === r.id;
    const isAdj = adjacent.has(r.id);

    const othersHere = Object.values(session.actors).filter(
      (o) => o.playerId !== playerId && !o.extracted && o.roomId === r.id,
    );

    let soundRipple: ScavengeRoomView['soundRipple'] = null;
    if (!isHere && isAdj) {
      const recentOtherNoise = r.lastNoiseAt > 0 && now - r.lastNoiseAt < 45_000 && r.lastNoiseBy !== playerId;
      if (othersHere.length > 0 || recentOtherNoise) {
        const loud = /levye|silah|kırılan|boğuşma/i.test(r.lastNoiseLabel);
        soundRipple = {
          intensity: loud ? 'loud' : 'soft',
          hint: r.lastNoiseLabel || 'Kapı arkasında hareket var',
        };
      } else if (r.npc && !r.npc.defeated) {
        soundRipple = {
          intensity: r.npc.hostile ? 'loud' : 'soft',
          hint: r.lastNoiseLabel || 'İçeride nefes sesi duyuluyor',
        };
      }
    }

    const occupants: ScavengeRoomView['occupants'] = [];
    if (isHere || listened) {
      for (const o of othersHere) {
        occupants.push({
          label: `${o.playerName} (${o.charName})`,
          kind: 'player',
          weapon: o.weapon,
        });
      }
      if (r.npc && !r.npc.defeated) {
        occupants.push({ label: r.npc.name, kind: r.npc.kind });
      }
    }

    return {
      id: r.id,
      name: r.name,
      floor: r.floor,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      links: r.links,
      containerName: r.containerName,
      obstacle: r.obstacle,
      obstacleCleared: r.obstacleCleared,
      isExit: r.isExit,
      visited,
      listened,
      searched,
      stock: searched ? { ...r.stock } : null,
      soundRipple,
      npc:
        r.npc && (isHere || listened || visited)
          ? {
              kind: r.npc.kind,
              name: r.npc.name,
              hostile: r.npc.hostile,
              hp: r.npc.hp ?? r.npc.maxHp ?? 70,
              maxHp: r.npc.maxHp ?? 70,
              defeated: Boolean(r.npc.defeated),
            }
          : null,
      occupants,
    };
  });

  const otherActors: ScavengeOtherActorView[] = Object.values(session.actors)
    .filter((o) => o.playerId !== playerId && !o.extracted)
    .map((o) => {
      const sameRoom = o.roomId === me.roomId;
      const listened = me.listenedRooms.includes(o.roomId);
      const room = session.rooms[o.roomId];
      const loudNoise =
        o.posture === 'run' ||
        o.posture === 'attack' ||
        Boolean(room && room.lastNoiseAt > 0 && now - room.lastNoiseAt < 18_000 && room.lastNoiseBy === o.playerId);
      const visible = (sameRoom || listened) && !o.hidden;
      return {
        playerId: o.playerId,
        playerName: o.playerName,
        charName: o.charName,
        archetype: o.archetype,
        weapon: o.weapon,
        roomId: o.roomId,
        posX: visible || loudNoise ? o.posX : undefined,
        posY: visible || loudNoise ? o.posY : undefined,
        facingLeft: o.facingLeft,
        posture: o.posture,
        hidden: o.hidden,
        visible,
        loudNoise,
        bot: o.bot,
      };
    });

  const activeEnc = activeEncounterOf(session, playerId);
  let activeEncounter: ScavengeClientView['activeEncounter'] = null;
  if (activeEnc) {
    const rivalId = activeEnc.actorA === playerId ? activeEnc.actorB : activeEnc.actorA;
    const rival = session.actors[rivalId];
    if (rival) {
      activeEncounter = {
        id: activeEnc.id,
        roomId: activeEnc.roomId,
        roomName: activeEnc.roomName,
        deadlineAt: activeEnc.deadlineAt,
        myChoice: activeEnc.choices[playerId] ?? null,
        rival: {
          playerId: rival.playerId,
          playerName: rival.playerName,
          charName: rival.charName,
          archetype: rival.archetype,
          weapon: rival.weapon,
          bagCount: bagCount(rival.backpack),
          bagMax: rival.maxSlots,
          bot: rival.bot,
        },
      };
    }
  }

  const lastResolved = [...session.encounters]
    .reverse()
    .find((e) => e.resolved && (e.actorA === playerId || e.actorB === playerId));

  const othersPresent = Object.values(session.actors).some((o) => o.playerId !== playerId && !o.extracted);

  return {
    sessionId: session.id,
    turn: session.turn,
    locationId: session.locationId,
    locationName: session.locationName,
    now,
    me: { ...me, backpack: { ...me.backpack }, log: [...me.log] },
    rooms,
    otherActors,
    activeEncounter,
    lastEncounterResult: lastResolved
      ? {
          id: lastResolved.id,
          summary: lastResolved.summary ?? '',
          won: lastResolved.winnerId === playerId,
          lost: lastResolved.winnerId != null && lastResolved.winnerId !== playerId,
          lootTransferred: lastResolved.lootTransferred,
        }
      : null,
    othersPresent,
  };
}

/** Oturumdaki odalarda kalan tüm stoğu tekrar ortak şehir mekân stoğuna toplar. */
export function collectRemainingStock(session: ScavengeSession): Inventory {
  const out: Inventory = {};
  for (const room of Object.values(session.rooms)) {
    for (const [item, qty] of Object.entries(room.stock) as [ItemId, number][]) {
      if (qty > 0) out[item] = (out[item] ?? 0) + qty;
    }
  }
  return out;
}

export function itemLabel(item: ItemId): string {
  return ITEMS[item]?.name ?? item;
}
