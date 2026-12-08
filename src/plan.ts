// Tek tıkla "önerilen plan": ekibe makul gündüz/gece görevleri dağıtır.
// Yalnızca oyuncunun görebildiği bilgiyi kullanır (sisli bölgelerin stoğunu bilmez).
import {
  ITEMS,
  LOCATION_IDS,
  RECIPES,
  RECIPES_BY_ID,
  STRUCTURES,
  HOME_DISTRICT,
  LOCATIONS,
  MASTERY,
  skillRank,
  activeCharacters,
  craftBlocker,
  canAssignMission,
  carryCapacity,
  combatPower,
  count,
  isBroken,
  hasIntel,
  isLocationScouted,
  planRoute,
  simulateScavenge,
  suggestSearchFocus,
  workbenchMultiplier,
  type Abundance,
  type Character,
  type DayTask,
  type GameAction,
  type GameState,
  type ItemId,
  type LocationId,
  type NightMission,
  type NightTask,
  type Recipe,
  type StructureId,
  type WeaponChoice,
} from '@kusatma/rules';

const ABUNDANCE_SCORE: Record<Abundance, number> = { rich: 3, medium: 2, scarce: 1, empty: 0 };

export function defaultWeapon(state: GameState, c: Character): WeaponChoice {
  if (c.equipment.weapon !== 'none') return c.equipment.weapon;
  return count(state.inventory, 'knife') > 0 ? 'knife' : 'none';
}

export interface TargetOption {
  id: LocationId;
  score: number;
  successPct: number;
  routeRiskPct: number;
  scouted: boolean;
}

/** Bir karakter için gidilebilecek hedefler, en iyiden kötüye. */
export function rankTargets(state: GameState, c: Character, mission: NightMission = 'search'): TargetOption[] {
  const weapon = defaultWeapon(state, c);
  const out: TargetOption[] = [];
  for (const id of LOCATION_IDS) {
    if (!canAssignMission(state, id, mission)) continue;
    const scouted = isLocationScouted(state, id);
    const loc = state.locations.find((l) => l.id === id);
    const seen = loc?.lastSeenAbundance ?? null;
    const sim = simulateScavenge(state, c, id, 'cautious', weapon, mission);
    const route = planRoute(state, id);
    const value =
      mission === 'scout'
        ? !scouted
          ? 3
          : hasIntel(loc, state.day + 1)
            ? 0.3
            : 0.6 + (seen ? ABUNDANCE_SCORE[seen] * 0.4 : 0.6)
        : mission === 'support'
          ? 2 + (LOCATIONS[id].district === HOME_DISTRICT ? 1 : 0)
          : !scouted
            ? 2.2
            : seen
              ? ABUNDANCE_SCORE[seen]
              : 1.8;
    const score = value * (sim.overallSuccessPct / 100) - route.danger * 3 - route.fatigue * 0.03;
    out.push({ id, score, successPct: sim.overallSuccessPct, routeRiskPct: sim.routeRiskPct, scouted });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Görev türü değişince hedefi koru; geçersizse o görev için en iyi hedefe geç. */
export function retargetForMission(
  state: GameState,
  c: Character,
  night: Extract<NightTask, { kind: 'scavenge' }>,
  mission: NightMission,
): Extract<NightTask, { kind: 'scavenge' }> | null {
  const locationId = canAssignMission(state, night.locationId, mission)
    ? night.locationId
    : rankTargets(state, c, mission)[0]?.id;
  if (!locationId) return null;
  return { ...night, locationId, mission, stance: mission === 'scout' ? 'cautious' : night.stance };
}

export function suggestTarget(state: GameState, c: Character, avoid: LocationId[] = []): LocationId | null {
  const ranked = rankTargets(state, c);
  return (ranked.find((t) => !avoid.includes(t.id)) ?? ranked[0])?.id ?? null;
}

function needsRest(c: Character): boolean {
  return c.health < 45 || c.fatigue >= 70 || c.wound > 0 || c.illness > 0 || isBroken(c);
}

/** Ekip için önerilen görevler. Dönen eylemler applyAction ile sırayla uygulanabilir. */
export function suggestPlan(state: GameState): GameAction[] {
  const crew = activeCharacters(state);
  const actions: GameAction[] = [];
  if (crew.length === 0) return actions;

  const hurt = crew.filter((c) => c.wound > 0 || c.illness > 0 || c.health < 60);
  const hasAmmo = count(state.inventory, 'ammo') > 0;
  const fit = crew.filter((c) => !needsRest(c));

  // Gece: en güçlü dinç kişi nöbet, en geniş çantalılar keşif
  const night = new Map<string, 'guard' | 'scavenge' | 'sleep'>();
  // Nöbet ustalığı da hesaba katılır: usta nöbetçi daha erken fark eder, daha iyi savunur.
  const guardValue = (c: Character) =>
    combatPower(c, defaultWeapon(state, c), hasAmmo, state) * (1 + MASTERY.guardPower[skillRank(c, 'guard')]);
  const byPower = [...fit].sort((a, b) => guardValue(b) - guardValue(a));
  const guard = crew.length >= 2 ? byPower[0] : undefined;
  if (guard) night.set(guard.id, 'guard');
  const scoutSlots = crew.length >= 4 ? 2 : 1;
  const scoutPool = fit
    .filter((c) => c.id !== guard?.id)
    .sort((a, b) => carryCapacity(b, state) - carryCapacity(a, state));
  for (const c of scoutPool.slice(0, scoutSlots)) night.set(c.id, 'scavenge');

  const usedTargets: LocationId[] = [];
  for (const c of crew) {
    // Gündüz
    let day: Character['orders']['day']['kind'];
    if (c.archetype === 'doctor' && hurt.some((h) => h.id !== c.id || hurt.length === 1) && !needsRest(c)) day = 'treat';
    else if (needsRest(c) || night.get(c.id) === 'scavenge') day = 'rest';
    else if (state.craftQueue.length > 0) day = 'craft';
    else if ((state.structures.garden ?? 0) > 0) day = 'garden';
    else day = 'rest';
    if (c.orders.day.kind !== day) actions.push({ type: 'setDayTask', charId: c.id, task: { kind: day } });

    // Gece
    const kind = night.get(c.id) ?? 'sleep';
    if (kind === 'scavenge') {
      const target = suggestTarget(state, c, usedTargets);
      if (target) {
        usedTargets.push(target);
        actions.push({
          type: 'setNightTask',
          charId: c.id,
          task: {
            kind: 'scavenge',
            locationId: target,
            stance: 'cautious',
            weapon: defaultWeapon(state, c),
            focus: suggestSearchFocus(state),
          },
        });
        continue;
      }
      // Aranacak yer kalmadıysa köprünün ötesini gözetle
      const scoutTarget = rankTargets(state, c, 'scout').find((t) => !usedTargets.includes(t.id))?.id;
      if (scoutTarget) {
        usedTargets.push(scoutTarget);
        actions.push({
          type: 'setNightTask',
          charId: c.id,
          task: { kind: 'scavenge', locationId: scoutTarget, stance: 'cautious', weapon: defaultWeapon(state, c), mission: 'scout' },
        });
        continue;
      }
    }
    const finalKind = kind === 'scavenge' ? 'sleep' : kind;
    if (c.orders.night.kind !== finalKind) actions.push({ type: 'setNightTask', charId: c.id, task: { kind: finalKind } });
  }
  return actions;
}

// ---------------------------------------------------------------------------
// Sığınak yuvası (yapı) bilgisi: tıklanan yuvada ne gösterileceğini hesaplar.
// ---------------------------------------------------------------------------

/** Yarın atölyede birikecek iş puanı (gündüz "Atölye" görevindekiler). */
export function expectedWork(state: GameState): number {
  const raw = activeCharacters(state)
    .filter((c) => c.orders.day.kind === 'craft' && !isBroken(c))
    .reduce(
      (sum, c) =>
        sum +
        Math.max(1, 2 + (c.archetype === 'mechanic' ? 1 : 0) - (c.fatigue >= 70 ? 1 : 0) + MASTERY.craftWork[skillRank(c, 'craft')]),
      0,
    );
  return Math.round(raw * workbenchMultiplier(state));
}

/** Bir yapıyla doğrudan ilişkili gündüz görevi (görevli atanabilir). */
export const STRUCTURE_DAY_TASK: Partial<Record<StructureId, DayTask['kind']>> = {
  workbench: 'craft',
  garden: 'garden',
  radio: 'radio',
  bed: 'rest',
  sofa: 'rest',
};

export interface SlotInput {
  item: ItemId;
  name: string;
  need: number;
  have: number;
}

export interface SlotInfo {
  id: StructureId;
  built: number;
  max: number;
  /** Kuyruktaki bu yapıya ait işler (sıra numarası ve ilerleme yüzdesi). */
  queued: { index: number; pct: number; daysLeft: number | null }[];
  recipe: Recipe | null;
  /** İnşa edilemiyorsa nedeni; yapılabiliyorsa null. */
  blocker: string | null;
  canBuildMore: boolean;
  inputs: SlotInput[];
  /** Şimdi kuyruğa eklenirse kaç günde biter (atölyede kimse yoksa null). */
  etaDays: number | null;
  linkedTask: DayTask['kind'] | null;
  /** Bu yapı kurulunca açılan tarifler. */
  unlocks: Recipe[];
}

function daysFor(work: number, perDay: number): number | null {
  if (perDay <= 0) return null;
  return Math.max(1, Math.ceil(work / perDay));
}

export function structureSlotInfo(state: GameState, id: StructureId): SlotInfo {
  const def = STRUCTURES[id];
  const built = state.structures[id] ?? 0;
  const recipe = RECIPES.find((r) => r.output.kind === 'structure' && r.output.structure === id) ?? null;
  const perDay = expectedWork(state);

  // Kuyruk sırayla ilerler: her işin bitişi, önündeki işlerin kalan emeğine bağlı.
  let workAhead = 0;
  const queued: SlotInfo['queued'] = [];
  state.craftQueue.forEach((job, index) => {
    const r = RECIPES_BY_ID[job.recipeId];
    if (!r) return;
    const left = Math.max(0, r.work - job.progress);
    workAhead += left;
    if (r.output.kind === 'structure' && r.output.structure === id) {
      queued.push({ index, pct: Math.min(100, Math.round((job.progress / r.work) * 100)), daysLeft: daysFor(workAhead, perDay) });
    }
  });

  const blocker = recipe ? craftBlocker(state, recipe.id) : 'Bu yapının tarifi yok';
  const inputs: SlotInput[] = recipe
    ? (Object.entries(recipe.inputs) as [ItemId, number][]).map(([item, need]) => ({
        item,
        name: ITEMS[item].name,
        need,
        have: count(state.inventory, item),
      }))
    : [];

  return {
    id,
    built,
    max: def.max,
    queued,
    recipe,
    blocker,
    canBuildMore: built + queued.length < def.max,
    inputs,
    etaDays: recipe ? daysFor(workAhead + recipe.work, perDay) : null,
    linkedTask: STRUCTURE_DAY_TASK[id] ?? null,
    unlocks: RECIPES.filter((r) => r.requires === id),
  };
}

export type RecipeReadiness = 'ready' | 'near' | 'far' | 'done';

/**
 * Tarifin şu anki durumu: hemen yapılabilir, tek eksik kaldı, uzak ya da artık gereksiz (azami sayıda).
 * Atölye listesini "şimdi ne yapabilirim" sorusuna göre sıralamak için.
 */
export function recipeReadiness(state: GameState, recipe: Recipe): RecipeReadiness {
  const blocker = craftBlocker(state, recipe.id);
  if (!blocker) return 'ready';
  if (blocker === 'Azami sayıya ulaşıldı') return 'done';
  const stationMissing = !!recipe.requires && (state.structures[recipe.requires] ?? 0) === 0;
  const missingInputs = (Object.entries(recipe.inputs) as [ItemId, number][]).filter(
    ([id, need]) => count(state.inventory, id) < need,
  ).length;
  return missingInputs + (stationMissing ? 1 : 0) <= 1 ? 'near' : 'far';
}
