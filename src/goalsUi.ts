// Sezon hedefinin bir sonraki somut adımı: hangi yapı, hangi malzeme eksik, nereden bulunur.
// Hedef kartı bu adımları gösterir; böylece hedef → yağma → üretim zinciri tek bakışta okunur.
import {
  BRIDGE_COST,
  GOALS_BY_ID,
  ITEMS,
  RECIPES,
  RECIPES_BY_ID,
  STRUCTURES,
  WINTER_FUEL,
  count,
  heatStock,
  type GameState,
  type GoalId,
  type ItemId,
  type Recipe,
} from '@kusatma/rules';
import type { Screen } from './alerts';
import { itemLinks } from './itemGraph';

export interface GoalShortage {
  item: ItemId;
  missing: number;
  /** Nereden bulunur (mekân adları) ya da nasıl üretilir. */
  source: string | null;
}

export interface GoalStep {
  /** Kısa yönerge: "Soba kur", "Yakıt biriktir". */
  text: string;
  shortages: GoalShortage[];
  /** Bu adım için gidilecek ekran. */
  screen: Screen;
  /** Malzeme tamam, kuyruğa eklenebilir tarif. */
  readyRecipe?: string;
  /** Tarif zaten kuyrukta. */
  queued?: boolean;
}

function sourceOf(item: ItemId): string | null {
  const l = itemLinks(item);
  if (l.foundAt.length > 0) return l.foundAt.slice(0, 2).map((x) => x.name).join(', ');
  if (l.madeBy.length > 0) return `atölyede üretilir`;
  if (l.salvagedFrom.length > 0) return `${ITEMS[l.salvagedFrom[0]!].name} sökülerek`;
  return null;
}

function shortagesOf(state: GameState, inputs: Partial<Record<ItemId, number>>): GoalShortage[] {
  return (Object.entries(inputs) as [ItemId, number][])
    .map(([item, need]) => ({ item, missing: Math.max(0, need - count(state.inventory, item)), source: sourceOf(item) }))
    .filter((x) => x.missing > 0);
}

/** Yapıyı kuran tarifler arasında en az eksiği olan. */
function bestRecipe(state: GameState, structures: string[]): { recipe: Recipe; missing: GoalShortage[] } | null {
  let best: { recipe: Recipe; missing: GoalShortage[]; score: number } | null = null;
  for (const r of RECIPES) {
    if (r.output.kind !== 'structure' || !structures.includes(r.output.structure)) continue;
    const missing = shortagesOf(state, r.inputs);
    const station = r.requires && (state.structures[r.requires] ?? 0) === 0 ? 10 : 0;
    const score = missing.reduce((s, m) => s + m.missing, 0) + station;
    if (!best || score < best.score) best = { recipe: r, missing, score };
  }
  return best;
}

export function goalNextStep(state: GameState, id: GoalId): GoalStep | null {
  const goal = GOALS_BY_ID[id];
  if (state.goalsDone?.[id] != null) return null;
  if (id === 'crew') {
    return {
      text: state.pendingNewcomer
        ? `Kapıda ${state.pendingNewcomer.name} bekliyor: kabul edersen ekip büyür.`
        : 'Kapıya gelenleri kabul et; yağmada kimseyi kaybetme.',
      shortages: [],
      screen: state.pendingNewcomer ? 'command' : 'shelter',
    };
  }
  if (id === 'bridge') {
    const shortages = shortagesOf(state, BRIDGE_COST);
    return {
      text: shortages.length === 0 ? 'Malzeme hazır: haritadaki köprüye dokunup onar.' : 'Köprü iskelesi için malzeme topla.',
      shortages,
      screen: 'city',
    };
  }
  const steps: GoalStep[] = [];
  if (goal.structures && !goal.structures.some((s) => (state.structures[s] ?? 0) > 0)) {
    const best = bestRecipe(state, goal.structures);
    if (best) {
      const out = best.recipe.output;
      const name = out.kind === 'structure' ? STRUCTURES[out.structure].name : best.recipe.name;
      const queued = state.craftQueue.some((j) => j.recipeId === best.recipe.id);
      const stationMissing = best.recipe.requires && (state.structures[best.recipe.requires] ?? 0) === 0;
      steps.push({
        text: queued
          ? `${name} kuyrukta: gündüz birini Atölye'ye ver.`
          : stationMissing
            ? `${name} için önce ${STRUCTURES[best.recipe.requires!].name} gerekli.`
            : best.missing.length === 0
              ? `${name} için malzeme hazır: kuyruğa ekle.`
              : `${name} kur.`,
        shortages: queued ? [] : best.missing,
        screen: best.missing.length > 0 && !queued ? 'city' : 'shelter',
        readyRecipe: !queued && !stationMissing && best.missing.length === 0 ? best.recipe.id : undefined,
        queued,
      });
    }
  }
  if (id === 'winter') {
    const fuel = heatStock(state.inventory);
    if (fuel < WINTER_FUEL) {
      steps.push({
        text: `Yakıt biriktir: ${fuel}/${WINTER_FUEL}.`,
        shortages: [{ item: 'wood', missing: WINTER_FUEL - fuel, source: sourceOf('wood') }],
        screen: 'city',
      });
    }
  }
  return steps[0] ?? null;
}

export function recipeName(id: string): string {
  return RECIPES_BY_ID[id]?.name ?? id;
}

export interface GoalContention {
  item: ItemId;
  have: number;
  need: number;
  /** Bu malzemeyi isteyen hedefler. */
  goals: string[];
}

/**
 * Açık hedeflerin bir sonraki adımlarının toplam malzeme ihtiyacı elde olanı aşıyor mu?
 * Aynı hurda hem sobaya hem kapıya hem köprüye gerekir: hepsine yetmiyorsa oyuncu sıra seçmeli.
 */
export function goalContention(state: GameState): GoalContention[] {
  const demand = new Map<ItemId, { need: number; goals: string[] }>();
  const add = (item: ItemId, qty: number, goal: string) => {
    const d = demand.get(item) ?? { need: 0, goals: [] };
    d.need += qty;
    if (!d.goals.includes(goal)) d.goals.push(goal);
    demand.set(item, d);
  };
  for (const id of Object.keys(GOALS_BY_ID) as GoalId[]) {
    const goal = GOALS_BY_ID[id];
    if (state.goalsDone?.[id] != null || state.day > goal.deadline(state)) continue;
    if (id === 'bridge' && !state.bridgeRepaired) {
      for (const [item, q] of Object.entries(BRIDGE_COST) as [ItemId, number][]) add(item, q, goal.title);
    }
    if (goal.structures && !goal.structures.some((s) => (state.structures[s] ?? 0) > 0)) {
      const queued = state.craftQueue.some((j) => {
        const r = RECIPES_BY_ID[j.recipeId];
        return r?.output.kind === 'structure' && goal.structures!.includes(r.output.structure);
      });
      const best = queued ? null : bestRecipe(state, goal.structures);
      if (best) for (const [item, q] of Object.entries(best.recipe.inputs) as [ItemId, number][]) add(item, q, goal.title);
    }
    if (id === 'winter') {
      // Kömür gibi öbür yakıtların karşılamadığı kış yakıtı odundan gelir (odun 1 birim ısı):
      // aynı odun hem yanacak hem tariflere girecek
      const otherFuel = heatStock(state.inventory) - count(state.inventory, 'wood');
      const woodForFuel = Math.max(0, WINTER_FUEL - otherFuel);
      if (woodForFuel > 0) add('wood', woodForFuel, goal.title);
    }
  }
  return [...demand.entries()]
    .map(([item, d]) => ({ item, have: count(state.inventory, item), need: d.need, goals: d.goals }))
    .filter((c) => c.goals.length > 1 && c.need > c.have);
}
