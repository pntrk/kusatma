import { ITEMS, SURVIVAL } from './content';
import { count, isBroken, isWeak } from './helpers';
import { PERISHABLES, heatStock, waterTainted } from './scarcity';
import type { Character, ChoreId, GameState, ItemId } from './types';

/**
 * Ev işleri: gündüz evde kalanların emeği sınırlı. İşler oyuncunun belirlediği sırayla yapılır;
 * emek bitince sıradaki işler yetişmez. Kimse temizlik yapmazsa kir birikir, hastalık yayılır.
 */
export const CHORES = {
  /** "Ev işleri" görevindeki biri bu kadar emek verir; dinlenen biri ise ara ara el uzatır. */
  labor: { worker: 4, resting: 1, workerFatigue: 7 },
  /** En çok kaç bidon ham su bir kerede kaynatılıp saklanır. */
  boilBatch: 6,
  nurse: { health: 3, morale: 1, infectionMult: 0.6 },
  clean: { contagionMult: 0.5 },
  pantry: { spoilMult: 0.7 },
  mend: { amount: 20 },
  /** Kir: bu kadar gün temizlik yapılmazsa oda pis sayılır. */
  grime: { dirtyFrom: 2, max: 6, minCrew: 2, morale: -3, illnessChance: 0.06, contagionMult: 1.5 },
} as const;

export const CHORE_IDS: ChoreId[] = ['boil', 'nurse', 'clean', 'pantry', 'mend'];
export const DEFAULT_CHORE_ORDER: ChoreId[] = [...CHORE_IDS];

export const CHORE_INFO: Record<ChoreId, { name: string; cost: number; desc: string }> = {
  boil: {
    name: 'Su kaynat',
    cost: 2,
    desc: `Ham suyu bir tencerede kaynatıp içme suyu olarak saklar (en çok ${CHORES.boilBatch} bidon, bir tencere yakıt). Yakıt bitse de içme suyu kalır.`,
  },
  nurse: {
    name: 'Hasta başında bekle',
    cost: 2,
    desc: 'Yaralı ve hastaların yarasını temizler, suyunu verir: sağlık +3, moral +1, yara mikrop kapma olasılığı %40 azalır.',
  },
  clean: {
    name: 'Temizlik ve çamaşır',
    cost: 2,
    desc: `Kiri sıfırlar ve bugün hastalık bulaşmasını yarıya indirir. ${CHORES.grime.dirtyFrom} gün temizlik yapılmazsa oda pislenir: moral düşer, hastalık çıkar.`,
  },
  pantry: {
    name: 'Kiler düzeni',
    cost: 1,
    desc: 'Taze yiyecekleri ayıklar, havalandırır: bu gece bozulma olasılığı %30 azalır.',
  },
  mend: {
    name: 'Söküm-dikiş, tamir',
    cost: 2,
    desc: `En yıpranmış ekipmanı onarır (dayanıklılık +${CHORES.mend.amount}).`,
  },
};

export function choreOrder(state: Pick<GameState, 'choreOrder'>): ChoreId[] {
  return state.choreOrder ?? DEFAULT_CHORE_ORDER;
}

/** Bir karakterin bugün ev işlerine vereceği emek. */
export function choreLabor(c: Character): number {
  if (c.status !== 'active' || isBroken(c)) return 0;
  if (c.orders.day.kind === 'chores') {
    return Math.max(1, CHORES.labor.worker - (isWeak(c) ? 1 : 0) - (c.fatigue >= 70 ? 1 : 0));
  }
  if (c.orders.day.kind === 'rest' && c.health >= 40) return CHORES.labor.resting;
  return 0;
}

export function boilFuelNeed(state: Pick<GameState, 'structures'>): number {
  const hasCooker = (state.structures.stove ?? 0) > 0 || (state.structures.heater ?? 0) > 0;
  return hasCooker ? SURVIVAL.thirst.boilFuel : SURVIVAL.thirst.boilFuelOpenFire;
}

/** En yıpranmış, elde olan ekipman (yoksa null). */
export function mostWorn(state: Pick<GameState, 'durability' | 'inventory'>): ItemId | null {
  let best: ItemId | null = null;
  let low = 90;
  for (const [id, d] of Object.entries(state.durability) as [ItemId, number][]) {
    if (d < low && count(state.inventory, id) > 0 && ITEMS[id]) {
      low = d;
      best = id;
    }
  }
  return best;
}

/** İşe gerek var mı? Gereksiz iş emek harcamaz. Gerekçesi arayüzde gösterilir. */
export function choreNeed(state: GameState, id: ChoreId): { needed: boolean; why: string } {
  const crew = state.characters.filter((c) => c.status === 'active');
  switch (id) {
    case 'boil': {
      if (count(state.inventory, 'dirtyWater') === 0) return { needed: false, why: 'Ham su yok' };
      if (waterTainted(state)) return { needed: false, why: 'Su kirli, saklanmaz' };
      if (heatStock(state.inventory) < boilFuelNeed(state)) return { needed: false, why: 'Yakıt yok' };
      return { needed: true, why: `${Math.min(CHORES.boilBatch, count(state.inventory, 'dirtyWater'))} bidon` };
    }
    case 'nurse': {
      const n = crew.filter((c) => c.wound > 0 || c.illness > 0 || c.specialCondition === 'infection').length;
      return n > 0 ? { needed: true, why: `${n} kişi` } : { needed: false, why: 'Hasta yok' };
    }
    case 'clean': {
      const g = state.grime ?? 0;
      return crew.length < CHORES.grime.minCrew && g === 0
        ? { needed: false, why: 'Tek kişi' }
        : { needed: true, why: g >= CHORES.grime.dirtyFrom ? 'Oda pis' : g > 0 ? `${g} gündür yapılmadı` : 'Temiz' };
    }
    case 'pantry': {
      const fresh = PERISHABLES.reduce((s, it) => s + count(state.inventory, it), 0);
      return fresh > 0 ? { needed: true, why: `${fresh} taze` } : { needed: false, why: 'Taze yiyecek yok' };
    }
    case 'mend': {
      const it = mostWorn(state);
      return it ? { needed: true, why: `${ITEMS[it].name} %${state.durability[it]}` } : { needed: false, why: 'Hepsi sağlam' };
    }
  }
}

export interface ChorePlanRow {
  id: ChoreId;
  name: string;
  cost: number;
  on: boolean;
  needed: boolean;
  why: string;
  /** Emek yeterse bugün yapılacak. */
  done: boolean;
}

/** Bugünkü ev işleri planı: sıradaki işler emek bitene kadar yapılır. Kapalı işler en sonda. */
export function chorePlan(state: GameState): { labor: number; used: number; rows: ChorePlanRow[] } {
  const order = choreOrder(state);
  const labor = state.characters.reduce((s, c) => s + choreLabor(c), 0);
  let left = labor;
  const rows: ChorePlanRow[] = [];
  for (const id of order) {
    const info = CHORE_INFO[id];
    const need = choreNeed(state, id);
    const done = need.needed && left >= info.cost;
    if (done) left -= info.cost;
    rows.push({ id, name: info.name, cost: info.cost, on: true, needed: need.needed, why: need.why, done });
  }
  for (const id of CHORE_IDS) {
    if (order.includes(id)) continue;
    const need = choreNeed(state, id);
    rows.push({ id, name: CHORE_INFO[id].name, cost: CHORE_INFO[id].cost, on: false, needed: need.needed, why: need.why, done: false });
  }
  return { labor, used: labor - left, rows };
}

export function isDirty(state: Pick<GameState, 'grime'>): boolean {
  return (state.grime ?? 0) >= CHORES.grime.dirtyFrom;
}

