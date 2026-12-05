// Denge simülasyonu ve testler için basit, deterministik bir oyuncu botu.
// Bilinçli olarak "makul ama sıradan" bir oyuncu gibi davranır: amaç en iyi stratejiyi
// bulmak değil, kural değişikliklerinin dengeyi nasıl etkilediğini karşılaştırmaktır.
import {
  LOCATION_IDS,
  activeCharacters,
  applyAction,
  computeAbundance,
  count,
  craftBlocker,
  isBridgeAccessible,
  isBroken,
  maxCharacters,
  resolveTurn,
  type GameAction,
  type GameState,
  type LocationId,
} from '../rules';

/** Botun her gün kuyruğa eklemeyi denediği tarifler, öncelik sırasıyla. */
const CRAFT_PRIORITY = [
  'build_stove',
  'build_waterFilter',
  'build_rainCollector',
  'cook_meal',
  'filter_water',
  'build_heater',
  'build_bed',
  'build_garden',
  'build_barricade',
  'craft_bandage',
  'craft_meds',
];

const ABUNDANCE_RANK = { rich: 3, medium: 2, scarce: 1, empty: 0 } as const;

function act(state: GameState, action: GameAction): GameState {
  const res = applyAction(state, action);
  return res.ok ? res.state : state;
}

function foodUnits(state: GameState): number {
  return (
    count(state.inventory, 'meal') +
    count(state.inventory, 'canned') +
    count(state.inventory, 'rawFood') +
    count(state.inventory, 'vegetables')
  );
}

function bestLocation(state: GameState): LocationId | null {
  let best: LocationId | null = null;
  let bestScore = -Infinity;
  for (const id of LOCATION_IDS) {
    if (!isBridgeAccessible(state, id)) continue;
    const loc = state.locations.find((l) => l.id === id);
    if (!loc) continue;
    const score = ABUNDANCE_RANK[computeAbundance(id, loc.stock)];
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return bestScore > 0 ? best : null;
}

/** Bir günün emirlerini verir (turu çözmez). */
export function planDay(input: GameState): GameState {
  let state = input;

  if (state.pendingDilemma) {
    for (const choice of state.pendingDilemma.choices) {
      const next = applyAction(state, { type: 'resolveDilemma', choiceId: choice.id });
      if (next.ok) {
        state = next.state;
        break;
      }
    }
  }

  if (state.pendingNewcomer) {
    const canTake = activeCharacters(state).length < maxCharacters(state.xp);
    state = act(state, { type: canTake ? 'acceptNewcomer' : 'rejectNewcomer' });
  }

  if (state.craftQueue.length < 2) {
    for (const recipeId of CRAFT_PRIORITY) {
      if (craftBlocker(state, recipeId) === null) {
        state = act(state, { type: 'enqueueCraft', recipeId });
        break;
      }
    }
  }

  const crew = [...activeCharacters(state)].sort((a, b) => a.fatigue - b.fatigue);
  const target = bestLocation(state);
  const lowFood = foodUnits(state) < crew.length * 3;
  let guardAssigned = false;

  crew.forEach((c, i) => {
    state = act(state, { type: 'setEat', charId: c.id, eat: 'auto' });
    state = act(state, { type: 'setMedicine', charId: c.id, medicine: 'auto' });

    const tired = c.fatigue >= 60 || c.health < 50;
    const dayKind = tired || state.craftQueue.length === 0 ? 'rest' : 'craft';
    state = act(state, { type: 'setDayTask', charId: c.id, task: { kind: dayKind } });

    const canScavenge = !tired && !isBroken(c) && target !== null;
    const isScout = i === 0 && canScavenge && (crew.length > 1 || lowFood);
    if (isScout) {
      state = act(state, {
        type: 'setNightTask',
        charId: c.id,
        task: { kind: 'scavenge', locationId: target!, stance: 'cautious', weapon: c.equipment.weapon },
      });
    } else if (!guardAssigned && c.fatigue < 70) {
      state = act(state, { type: 'setNightTask', charId: c.id, task: { kind: 'guard' } });
      guardAssigned = true;
    } else {
      state = act(state, { type: 'setNightTask', charId: c.id, task: { kind: 'sleep' } });
    }
  });

  return state;
}

/** Bir sezonu baştan sona botla oynar. */
export function playSeason(start: GameState, maxDays = 200): GameState {
  let state = start;
  for (let i = 0; i < maxDays && !state.gameOver; i++) {
    state = resolveTurn(planDay(state));
  }
  return state;
}
