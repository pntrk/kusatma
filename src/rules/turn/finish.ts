import { isBroken, maxCharacters, powerCapacity } from '../helpers';
import { createNewcomer, computeSeasonScore } from '../internal';
import { DILEMMA_TEMPLATES, ECHO_SCENES, fillChar } from '../dilemmas';
import { firstName } from '../turkish';
import { PERSONAL_SCENES, type PersonalScene } from '../personalStories';
import { ARCHETYPES } from '../content';
import type { Character, GameState, PendingDilemma } from '../types';
import type { TurnContext } from './context';

/** 8. Yeni gelen, ateşkes / oyun sonu ve yeni durumun kurulması. */
export function finishPhase(ctx: TurnContext): GameState {
  const { rng, day, prevState, entries, inv, durability, structures, characters, locations, districts, factions, active } = ctx;
  const { xp, moralRecord, helped, powerStorage, craftQueue, relationships, nextEvents, nextDay, trader, memories } = ctx;
  let { triggeredDilemma } = ctx;

  // GERİ DÖNEN SONUÇLAR ve KAPIDAKİ SAHNELER
  // Gece başka bir ikilem çıkmadıysa: vadesi gelen bir geçmiş karar kapıya döner;
  // o da yoksa küçük bir ihtimalle sığınağın kapısında yeni bir sahne yaşanır.
  if (!triggeredDilemma && active().length > 0) {
    const due = memories
      .filter((m) => m.echoScene && m.dueDay !== undefined && m.dueDay <= nextDay && m.returnedDay === undefined)
      .sort((a, b) => (a.dueDay ?? 0) - (b.dueDay ?? 0))[0];
    const scene = due?.echoScene ? ECHO_SCENES[due.echoScene] : undefined;
    let personal: ReturnType<typeof pickPersonalScene> = null;
    if (due && scene) {
      due.returnedDay = nextDay;
      // Kararı veren artık aramızda değilse kapıyı başkası açar; geçmiş yine de geri gelir.
      const crew = active();
      const decider = crew.find((c) => c.name === due.charName);
      const opener = decider ?? crew.find((c) => c.orders.night.kind === 'guard') ?? crew[0]!;
      const absence = decider
        ? ''
        : `${firstName(due.charName)} artık aramızda değil; kapıyı ${firstName(opener.name)} açtı. `;
      triggeredDilemma = {
        id: `echo_${due.id}`,
        day: nextDay,
        charName: opener.name,
        locationId: 'home',
        templateId: due.echoScene,
        title: scene.title,
        description: absence + fillChar(scene.description, opener.name),
        choices: scene.choices,
        recall: due.text,
      } satisfies PendingDilemma;
    } else if ((personal = pickPersonalScene(ctx))) {
      const { scene: t, person } = personal;
      triggeredDilemma = {
        id: `personal_${nextDay}_${t.id}`,
        day: nextDay,
        charName: person.name,
        locationId: 'home',
        templateId: t.id,
        title: t.title,
        description: fillChar(t.description, person.name),
        choices: t.choices,
      };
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

  // Gece ikilemini yaşayan aynı gece öldüyse ya da gittiyse sahne sabaha taşınmaz.
  if (triggeredDilemma && triggeredDilemma !== prevState.pendingDilemma && !active().some((c) => c.name === triggeredDilemma!.charName)) {
    triggeredDilemma = null;
  }
  // Sezon bittiyse (ateşkes ya da kimse kalmadı) kapanamayacak bir ikilem açılmaz.
  if (nextDay > prevState.seasonLength || active().length === 0) triggeredDilemma = null;

  // 8. YENİ GELEN KONTROLÜ & ATEŞKES / OYUN SONU
  const survivors = active();
  let pendingNewcomer = prevState.pendingNewcomer;
  if (!pendingNewcomer && survivors.length > 0 && nextDay <= prevState.seasonLength) {
    const roomAvailable = survivors.length < maxCharacters(xp);
    if ((roomAvailable && rng.chance(0.32)) || (nextDay % 5 === 0 && rng.chance(0.65))) {
      pendingNewcomer = createNewcomer(rng, { ...prevState, day: nextDay, characters });
      if (pendingNewcomer) {
        entries.push({
          tone: 'event',
          text: `Sabah karanlığında sığınak kapısı çalındı: ${pendingNewcomer.name} içeri girmek istiyor.`,
        });
      }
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
    kitchenChoresToday: 0,
    raidShieldUntil: ctx.raidShieldUntil,
    powerStorage,
    maxPowerStorage: powerCapacity({ structures: ctx.structures }),
    inventory: inv,
    durability,
    structures,
    craftQueue,
    characters,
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

  return nextState;
}

/**
 * Bu sabah kapıya gelen kişisel hikâye (varsa). Sahnenin sahibi sığınakta ve ayakta olmalı;
 * her sahne bir kez çıkar ve sezona yayılarak gelir.
 */
function pickPersonalScene(ctx: TurnContext): { scene: PersonalScene; person: Character } | null {
  const { nextDay, prevState, rng } = ctx;
  const seen = prevState.seenDilemmas ?? [];
  const crew = ctx.active().filter((c) => !isBroken(c));
  const eligible = PERSONAL_SCENES.flatMap((scene) => {
    if (seen.includes(scene.id) || (scene.minDay ?? 0) > nextDay) return [];
    if (scene.needsBridge && !prevState.bridgeRepaired) return [];
    const person = crew.find((c) => c.name === ARCHETYPES[scene.person].canonicalName);
    return person ? [{ scene, person }] : [];
  });
  if (eligible.length === 0 || !rng.chance(0.16)) return null;
  return rng.pick(eligible);
}
