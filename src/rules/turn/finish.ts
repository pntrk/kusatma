import { maxCharacters } from '../helpers';
import { createNewcomer, computeSeasonScore } from '../internal';
import type { GameState } from '../types';
import type { TurnContext } from './context';

/** 8. Yeni gelen, ateşkes / oyun sonu ve yeni durumun kurulması. */
export function finishPhase(ctx: TurnContext): GameState {
  const { rng, day, prevState, entries, inv, durability, structures, characters, locations, districts, factions, active } = ctx;
  const { xp, moralRecord, helped, powerStorage, craftQueue, triggeredDilemma, relationships, nextEvents, nextDay, trader } = ctx;

  // 8. YENİ GELEN KONTROLÜ & ATEŞKES / OYUN SONU
  const survivors = active();
  let pendingNewcomer = prevState.pendingNewcomer;
  if (!pendingNewcomer && survivors.length > 0 && nextDay <= prevState.seasonLength) {
    const roomAvailable = survivors.length < maxCharacters(xp);
    if ((roomAvailable && rng.chance(0.32)) || (nextDay % 5 === 0 && rng.chance(0.65))) {
      pendingNewcomer = createNewcomer(rng, { ...prevState, day: nextDay, characters });
      entries.push({
        tone: 'event',
        text: `Sabah karanlığında sığınak kapısı çalındı: ${pendingNewcomer.name} içeri girmek istiyor.`,
      });
    }
  }

  const nextState: GameState = {
    ...prevState,
    rngState: rng.currentState,
    day: nextDay,
    xp,
    moralRecord,
    helped,
    donatedToday: false,
    powerStorage,
    inventory: inv,
    durability,
    structures,
    craftQueue,
    characters,
    relationships,
    pendingNewcomer,
    pendingDilemma: triggeredDilemma,
    cityEvents: nextEvents,
    locations,
    districts,
    factions,
    trader,
    reports: [{ day, entries }, ...prevState.reports],
    gameOver: null,
  };

  if (survivors.length === 0) {
    nextState.gameOver = {
      reason: 'allDead',
      score: computeSeasonScore(nextState),
    };
  } else if (nextDay > prevState.seasonLength) {
    nextState.gameOver = {
      reason: 'ceasefire',
      score: computeSeasonScore(nextState),
    };
  }

  return nextState;
}
