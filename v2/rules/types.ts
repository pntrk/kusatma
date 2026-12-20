// Kuşatma v2: oyun durumu ve eylem türleri. Saf veri; davranış engine.ts'te.

export type Resource = 'food' | 'water' | 'fuel' | 'meds' | 'parts';
export const RESOURCES: readonly Resource[] = ['food', 'water', 'fuel', 'meds', 'parts'];
export type Stock = Record<Resource, number>;

export type Skill = 'scav' | 'fight' | 'craft' | 'care';
export const SKILLS: readonly Skill[] = ['scav', 'fight', 'craft', 'care'];

export type PersonId =
  | 'doctor'
  | 'mechanic'
  | 'cook'
  | 'veteran'
  | 'engineer'
  | 'merchant'
  | 'athlete'
  | 'journalist'
  | 'student'
  | 'retiree';

export type Faction = 'military' | 'gang' | 'neighbors';
export const FACTIONS: readonly Faction[] = ['military', 'gang', 'neighbors'];

export type StructureId = 'stove' | 'filter' | 'door' | 'garden' | 'workshop' | 'radio';
export type CraftId = 'meds' | 'weapon' | 'tool' | 'trap';

export type DeathCause = 'hunger' | 'thirst' | 'cold' | 'wound' | 'sickness' | 'violence';

export type Job =
  | { kind: 'rest' }
  | { kind: 'chores' }
  | { kind: 'care' }
  | { kind: 'comfort' }
  | { kind: 'build'; target: StructureId }
  | { kind: 'craft'; target: CraftId }
  | { kind: 'scout'; target: LocationId };

export interface Person {
  id: PersonId;
  name: string;
  health: number; // 0..100
  morale: number; // 0..100
  /** 0 yok, 1 hafif, 2 ağır (çalışamaz). */
  injury: 0 | 1 | 2;
  sick: boolean;
  /** Dün gece dışarıdaydı: bugünkü iş yarım verim. */
  tired: boolean;
  status: 'ok' | 'dead' | 'gone';
  cause?: DeathCause;
  skills: Record<Skill, number>; // 0..3
  xp: Record<Skill, number>;
  job: Job;
}

export type LocationId =
  | 'apartment'
  | 'school'
  | 'elderly'
  | 'bakery'
  | 'pharmacy'
  | 'hardware'
  | 'supermarket'
  | 'gasStation'
  | 'hospital'
  | 'factory'
  | 'railyard'
  | 'checkpoint';

export type DistrictId = 'oldQuarter' | 'marketSq' | 'centralBlvd' | 'riverbank' | 'industrial';

export interface LocationState {
  pool: Stock;
  /** Son keşif/ziyaret günü ve o gün görülen stok (oyuncunun bildiği). */
  knownDay: number;
  knownPool: Stock;
}

export interface NeighborShelter {
  id: 'hilal' | 'nalbant' | 'kuyu';
  name: string;
  district: DistrictId;
  people: number;
  food: number;
  parts: number;
  /** Oyuncuya tutumu: -3 düşman .. +3 dost. */
  attitude: number;
  alive: boolean;
}

export type NightTarget = { kind: 'loc'; id: LocationId } | { kind: 'shelter'; id: NeighborShelter['id'] };

export interface NightPlan {
  team: PersonId[];
  target: NightTarget | null;
  approach: 'quiet' | 'fast';
  focus: Resource | null;
}

export type LawSlot = 'share' | 'door' | 'night' | 'arms';
export type LawId =
  | 'equalShare'
  | 'workersFirst'
  | 'closedDoor'
  | 'openDoor'
  | 'volunteersOnly'
  | 'everyoneTakesTurns'
  | 'armsAtHome'
  | 'armedTrips';

export interface EventChoiceView {
  label: string;
}

export interface PendingEvent {
  id: string;
  /** Olayın bağlamı (ör. hangi komşu, hangi kişi). */
  subject?: string;
  /** Olayın konusu olan ekip üyesi. */
  person?: PersonId;
}

export interface LogEntry {
  day: number;
  kind: 'night' | 'raid' | 'death' | 'event' | 'build' | 'morale' | 'info' | 'law' | 'radio';
  text: string;
}

export interface Memory {
  /** Geri dönecek olayın kimliği. */
  eventId: string;
  dueDay: number;
  subject?: string;
  person?: PersonId;
}

export interface GameState {
  seed: number;
  rngState: number;
  day: number; // 1..SEASON_DAYS
  difficulty: 'easy' | 'normal' | 'hard';
  over: null | 'ceasefire' | 'wiped';
  stock: Stock;
  /** traps: kurulu kapı tuzakları (eski kayıtlarda yok). */
  gear: { weapons: number; tools: number; traps?: number };
  people: Person[];
  /** Çift anahtarı "a|b" (alfabetik) → -2..+2. */
  bonds: Record<string, number>;
  structures: Record<StructureId, number>; // 0 yok, 1 var
  buildProgress: Partial<Record<StructureId, number>>;
  craftProgress: Partial<Record<CraftId, number>>;
  /** Bahçenin kurulduğu gün (3 gün sonra verim). */
  gardenDay: number | null;
  /** Son taarruz gibi olaylardan gelen geçici kapı desteği. */
  fortify: { nights: number; bonus: number } | null;
  ration: 0 | 1 | 2; // yok, yarım, tam
  rep: Record<Faction, number>; // -3..+3
  noise: Record<DistrictId, number>; // 0..10
  locations: Record<LocationId, LocationState>;
  neighbors: NeighborShelter[];
  night: NightPlan;
  guards: PersonId[];
  laws: Partial<Record<LawSlot, LawId>>;
  pendingLaw: LawSlot | null;
  pendingEvent: PendingEvent | null;
  usedEvents: string[];
  memories: Memory[];
  /** Telsizin duyurduğu yaklaşan büyük olaylar (gün → id). */
  forecast: { day: number; id: string }[];
  log: LogEntry[];
  /** Seyyar tüccarın bugünkü malı (geldiği gün kurulur). */
  market?: { day: number; stock: Record<'food' | 'water' | 'fuel' | 'meds' | 'parts' | 'weapon' | 'tool', number> } | null;
  /** Son gece seferinin getirdiği (gece sahnesindeki dönüş için); sefer yoksa null. */
  lastLoot?: Stock | null;
  stats: { tripsOk: number; tripsWounded: number; tripsCaught: number; raidsRepelled: number; raidsLost: number };
}

export type Action =
  | { type: 'assign'; person: PersonId; job: Job }
  | { type: 'setRation'; level: 0 | 1 | 2 }
  | { type: 'planNight'; plan: NightPlan }
  | { type: 'setGuards'; ids: PersonId[] }
  | { type: 'chooseEvent'; choice: number }
  | { type: 'chooseLaw'; law: LawId }
  | { type: 'trade'; neighbor: NeighborShelter['id']; give: Resource; giveN: number; get: Resource }
  | { type: 'gift'; neighbor: NeighborShelter['id']; res: Resource; n: number }
  | { type: 'useMeds'; person: PersonId }
  | { type: 'market'; give: Resource; giveN: number; get: Resource | 'weapon' | 'tool' }
  | { type: 'endDay' };
