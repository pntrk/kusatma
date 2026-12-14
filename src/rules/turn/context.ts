import { allocateWeapons } from '../helpers';
import { nightThreat } from '../nightThreat';
import { cloneDistricts, initialDistricts } from '../territory';
import { Rng } from '../rng';
import { cloneRival, initialRivals } from '../rivals';
import type {
  BlueprintId,
  Character,
  CharacterRelationship,
  CityEvent,
  UpcomingEvent,
  CraftJob,
  DistrictId,
  DistrictState,
  FactionId,
  FactionStanding,
  EquipmentDurability,
  FactionOffensive,
  FactionRequest,
  GameState,
  NightLog,
  Inventory,
  LocationState,
  Memory,
  PendingDilemma,
  ReportEntry,
  RivalShelter,
  StructureId,
  TraderState,
  WeaponAllocation,
} from '../types';

/**
 * Bir turun çözümü sırasında aşamalar arasında paylaşılan değişebilir durum.
 * resolveTurn bunu önceki durumun kopyalarıyla kurar; prevState hiçbir zaman değiştirilmez.
 */
export interface TurnContext {
  readonly prevState: GameState;
  readonly rng: Rng;
  readonly day: number;
  readonly entries: ReportEntry[];
  readonly inv: Inventory;
  readonly durability: EquipmentDurability;
  readonly structures: Partial<Record<StructureId, number>>;
  readonly characters: Character[];
  readonly locations: LocationState[];
  readonly districts: Record<DistrictId, DistrictState>;
  readonly factions: Record<FactionId, FactionStanding>;
  /** Şu an aktif (ölmemiş, ayrılmamış) karakterler. */
  readonly active: () => Character[];
  /** XP ekler; grupta öğrenci varsa %25 bonus uygular. */
  readonly xpGain: (base: number) => void;

  xp: number;
  moralRecord: number;
  helped: number;
  moralDeltaToday: number;
  powerStorage: number;
  craftQueue: CraftJob[];

  // Gündüz aşamasında hesaplanıp sonraki aşamalarda kullanılanlar
  workPoints: number;
  doctorsTreating: number;
  gardenersWorking: number;
  radioOperators: number;
  /** Bugün telsiz başında biri vardı ve telsiz çalıştı (yaklaşan olaylar duyulur). */
  radioListened: boolean;
  upcomingEvents: UpcomingEvent[];

  // Gece aşaması
  alloc: WeaponAllocation;
  triggeredDilemma: PendingDilemma | null;
  activeEvents: CityEvent[];
  hasSniperEvent: boolean;
  hasEpidemicEvent: boolean;
  /** Bu gece sığınağa taşınan iz sayısı (baskın olasılığını artırır). */
  trail: number;
  /** Bulunan şemalar (gece keşfinde eklenir). */
  blueprints: BlueprintId[];
  /** Şehirdeki diğer sığınaklar (baskın hedefleri ve misilleme kaynakları). */
  rivals: RivalShelter[];
  /** Gecenin animasyon özeti. */
  nightLog: NightLog;

  /** Kararların izleri (geri dönen sonuçlar burada işaretlenir). */
  memories: Memory[];

  /** Fraksiyon saldırıları ve istekleri (bölge aşamasında güncellenir). */
  offensives: FactionOffensive[];
  factionRequests: FactionRequest[];

  // İhtiyaçlar ve dünya aşamaları
  relationships: CharacterRelationship[];
  nextEvents: CityEvent[];
  nextDay: number;
  trader: TraderState;
  /** Yalnız bu gece değişen emirler (oyuncu yokken): finishPhase özgün emirleri geri koyar. */
  orderRestore: Map<string, Character['orders']>;
  /** Yalnız bu gece geçerli soba kipi geçersiz kılması (otomatik idare yakıt koruma koşulu). */
  heaterModeOverride?: GameState['heaterMode'];
}

export function createTurnContext(prevState: GameState): TurnContext {
  const characters: Character[] = prevState.characters.map(({ lastPoseAction: _pose, ...c }) => ({
    ...c,
    traits: [...c.traits],
    equipment: { ...c.equipment },
    ...(c.skills ? { skills: { ...c.skills } } : {}),
    orders: {
      ...c.orders,
      day: { ...c.orders.day },
      night: { ...c.orders.night },
    },
  }));

  const activeEvents = prevState.cityEvents ?? [];

  const ctx: TurnContext = {
    prevState,
    rng: new Rng(prevState.rngState),
    day: prevState.day,
    entries: [...(prevState.sharedCity?.pvpEntries ?? [])],
    inv: { ...prevState.inventory },
    durability: { ...prevState.durability },
    structures: { ...prevState.structures },
    characters,
    locations: prevState.locations.map((l) => ({ ...l, stock: { ...l.stock } })),
    districts: cloneDistricts(prevState.districts ?? initialDistricts()),
    factions: Object.fromEntries(
      Object.entries(prevState.factions).map(([k, v]) => [k, { ...v }]),
    ) as Record<FactionId, FactionStanding>,
    active: () => characters.filter((c) => c.status === 'active'),
    xpGain: (base: number) => {
      const hasStudent = ctx.active().some((c) => c.archetype === 'student');
      ctx.xp += hasStudent ? Math.ceil(base * 1.25) : base;
    },

    xp: prevState.xp,
    moralRecord: prevState.moralRecord,
    helped: prevState.helped,
    moralDeltaToday: 0,
    powerStorage: prevState.powerStorage,
    craftQueue: prevState.craftQueue.map((j) => ({ ...j })),

    workPoints: 0,
    doctorsTreating: 0,
    gardenersWorking: 0,
    radioOperators: 0,
    radioListened: false,
    upcomingEvents: prevState.upcomingEvents ?? [],

    alloc: allocateWeapons(prevState),
    triggeredDilemma: prevState.pendingDilemma,
    memories: (prevState.memories ?? []).map((m) => ({ ...m })),
    offensives: (prevState.offensives ?? []).map((o) => ({ ...o })),
    factionRequests: (prevState.factionRequests ?? []).map((r) => ({ ...r })),
    activeEvents,
    hasSniperEvent: activeEvents.some((e) => e.kind === 'sniperCurfew'),
    hasEpidemicEvent: activeEvents.some((e) => e.kind === 'epidemic'),
    trail: 0,
    blueprints: [...(prevState.blueprints ?? [])],
    rivals: (prevState.rivals ?? initialRivals()).map(cloneRival),
    orderRestore: new Map(),
    nightLog: { day: prevState.day, threat: nightThreat(prevState.day).level, encounters: [], homeRaid: null, rivalRaids: [], scoutLoot: [] },

    relationships: prevState.relationships ?? [],
    nextEvents: [],
    nextDay: prevState.day + 1,
    trader: prevState.trader,
  };
  return ctx;
}
