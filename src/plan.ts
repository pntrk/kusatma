// Tek tıkla "önerilen plan": ekibe makul gündüz/gece görevleri dağıtır.
// Yalnızca oyuncunun görebildiği bilgiyi kullanır (sisli bölgelerin stoğunu bilmez).
import {
  LOCATION_IDS,
  activeCharacters,
  canTargetLocation,
  carryCapacity,
  combatPower,
  count,
  isBroken,
  isLocationScouted,
  planRoute,
  simulateScavenge,
  type Abundance,
  type Character,
  type GameAction,
  type GameState,
  type LocationId,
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
export function rankTargets(state: GameState, c: Character): TargetOption[] {
  const weapon = defaultWeapon(state, c);
  const out: TargetOption[] = [];
  for (const id of LOCATION_IDS) {
    if (!canTargetLocation(state, id)) continue;
    const scouted = isLocationScouted(state, id);
    const seen = state.locations.find((l) => l.id === id)?.lastSeenAbundance ?? null;
    const sim = simulateScavenge(state, c, id, 'cautious', weapon);
    const route = planRoute(state, id);
    const value = !scouted ? 2.2 : seen ? ABUNDANCE_SCORE[seen] : 1.8;
    const score = value * (sim.overallSuccessPct / 100) - route.danger * 3 - route.fatigue * 0.03;
    out.push({ id, score, successPct: sim.overallSuccessPct, routeRiskPct: sim.routeRiskPct, scouted });
  }
  return out.sort((a, b) => b.score - a.score);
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
  const byPower = [...fit].sort(
    (a, b) => combatPower(b, defaultWeapon(state, b), hasAmmo, state) - combatPower(a, defaultWeapon(state, a), hasAmmo, state),
  );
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
          task: { kind: 'scavenge', locationId: target, stance: 'cautious', weapon: defaultWeapon(state, c) },
        });
        continue;
      }
    }
    const finalKind = kind === 'scavenge' ? 'sleep' : kind;
    if (c.orders.night.kind !== finalKind) actions.push({ type: 'setNightTask', charId: c.id, task: { kind: finalKind } });
  }
  return actions;
}
