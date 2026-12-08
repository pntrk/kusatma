import { maxCharacters } from '../helpers';
import { createNewcomer, computeSeasonScore, releaseMissingEquipment } from '../internal';
import { DILEMMA_TEMPLATES, ECHO_SCENES, fillChar } from '../dilemmas';
import type { GameState, PendingDilemma } from '../types';
import type { TurnContext } from './context';

/** 8. Yeni gelen, ateşkes / oyun sonu ve yeni durumun kurulması. */
export function finishPhase(ctx: TurnContext): GameState {
  const { rng, day, prevState, entries, inv, durability, structures, characters, locations, districts, factions, active } = ctx;
  const { xp, moralRecord, helped, powerStorage, craftQueue, relationships, nextEvents, nextDay, trader, memories } = ctx;
  let { triggeredDilemma } = ctx;

  // Gece ikilemi, o gece ölen ya da ayrılan birine düştüyse sabah kimse o kararı veremez.
  const isActiveName = (name: string) => active().some((c) => c.name === name);
  if (triggeredDilemma && !isActiveName(triggeredDilemma.charName)) triggeredDilemma = null;

  // GERİ DÖNEN SONUÇLAR ve KAPIDAKİ SAHNELER
  // Gece başka bir ikilem çıkmadıysa: vadesi gelen bir geçmiş karar kapıya döner;
  // o da yoksa küçük bir ihtimalle sığınağın kapısında yeni bir sahne yaşanır.
  if (!triggeredDilemma && active().length > 0) {
    const dueList = memories
      .filter((m) => m.echoScene && m.dueDay !== undefined && m.dueDay <= nextDay && m.returnedDay === undefined)
      .sort((a, b) => (a.dueDay ?? 0) - (b.dueDay ?? 0));
    // Kararı veren artık aramızda değilse o hikâye kapıya dönmez: sonuç onunla birlikte kapanır.
    for (const m of dueList) if (!isActiveName(m.charName)) m.returnedDay = nextDay;
    const due = dueList.find((m) => m.returnedDay === undefined);
    const scene = due?.echoScene ? ECHO_SCENES[due.echoScene] : undefined;
    if (due && scene) {
      due.returnedDay = nextDay;
      triggeredDilemma = {
        id: `echo_${due.id}`,
        day: nextDay,
        charName: due.charName,
        locationId: 'home',
        templateId: due.echoScene,
        title: scene.title,
        description: fillChar(scene.description, due.charName),
        choices: scene.choices,
        recall: due.text,
      } satisfies PendingDilemma;
    } else if (day >= 3 && rng.chance(0.08)) {
      const seen = prevState.seenDilemmas ?? [];
      const doors = DILEMMA_TEMPLATES.filter(
        (d) => d.locationId === 'home' && (d.minDay ?? 0) <= nextDay && !seen.includes(d.id),
      );
      if (doors.length > 0) {
        const t = rng.pick(doors);
        const crew = active();
        const witness = crew.find((c) => c.orders.night.kind === 'guard') ?? rng.pick(crew);
        triggeredDilemma = {
          id: `door_${nextDay}_${t.id}`,
          day: nextDay,
          charName: witness.name,
          locationId: 'home',
          templateId: t.id,
          title: t.title,
          description: fillChar(t.description, witness.name),
          choices: t.choices,
        };
      }
    }
  }

  // 8. YENİ GELEN KONTROLÜ & ATEŞKES / OYUN SONU
  const survivors = active();
  let pendingNewcomer = prevState.pendingNewcomer;
  if (!pendingNewcomer && survivors.length > 0 && nextDay <= prevState.seasonLength) {
    const roomAvailable = survivors.length < maxCharacters(xp);
    // Yer yoksa kapıya kimse gelmez: içeri alınamayacak biri kapıda bekleyip yenilerini de tıkamasın.
    if (roomAvailable && (rng.chance(0.32) || (nextDay % 5 === 0 && rng.chance(0.65)))) {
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
    snowMeltedToday: 0,
    powerStorage,
    inventory: inv,
    durability,
    structures,
    craftQueue,
    characters: releaseMissingEquipment(characters, inv),
    relationships,
    pendingNewcomer,
    pendingDilemma: triggeredDilemma,
    memories,
    cityEvents: nextEvents,
    locations,
    districts,
    factions,
    offensives: ctx.offensives,
    blueprints: ctx.blueprints,
    rivals: ctx.rivals,
    nightLog: ctx.nightLog,
    factionRequests: ctx.factionRequests,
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
  // Oyun bittiyse açıkta karar kalmaz: son ekranın arkasında ikilem açılıp sonu değiştiremez.
  if (nextState.gameOver) {
    nextState.pendingDilemma = null;
    nextState.pendingNewcomer = null;
  }

  return nextState;
}
