import { powerCapacity } from '../helpers';
import { maxCharacters } from '../helpers';
import { difficultyProfile } from '../difficulty';
import { createNewcomer, computeSeasonScore, reconcileEquipment, removeItem } from '../internal';
import { count, waterCapacity } from '../helpers';
import { DILEMMA_TEMPLATES, ECHO_SCENES, fillChar } from '../dilemmas';
import type { GameState, PendingDilemma } from '../types';
import type { TurnContext } from './context';

/** 8. Yeni gelen, ateşkes / oyun sonu ve yeni durumun kurulması. */
export function finishPhase(ctx: TurnContext): GameState {
  const { rng, day, prevState, entries, inv, durability, structures, characters, locations, districts, factions, active } = ctx;
  const { xp, moralRecord, helped, powerStorage, craftQueue, relationships, nextEvents, nextDay, trader, memories } = ctx;
  let { triggeredDilemma } = ctx;

  // Gece bir ikilemle karşılaşan kişi aynı turda öldüyse ya da sığınağı terk ettiyse o sahne onunla gider:
  // ölü birinin adına karar verilmez.
  if (triggeredDilemma) {
    const name = triggeredDilemma.charName;
    if (!active().some((c) => c.name === name)) triggeredDilemma = null;
  }

  // GERİ DÖNEN SONUÇLAR ve KAPIDAKİ SAHNELER
  // Gece başka bir ikilem çıkmadıysa: vadesi gelen bir geçmiş karar kapıya döner;
  // o da yoksa küçük bir ihtimalle sığınağın kapısında yeni bir sahne yaşanır.
  if (!triggeredDilemma && active().length > 0) {
    const due = memories
      .filter((m) => m.echoScene && m.dueDay !== undefined && m.dueDay <= nextDay && m.returnedDay === undefined)
      .sort((a, b) => (a.dueDay ?? 0) - (b.dueDay ?? 0))[0];
    const scene = due?.echoScene ? ECHO_SCENES[due.echoScene] : undefined;
    if (due && scene) {
      due.returnedDay = nextDay;
      // Kararı veren artık aramızda değilse geçmiş kapıya yine döner; karşılayan, sığınakta kalan biri olur.
      const crew = active();
      const host =
        crew.find((c) => c.name === due.charName) ?? crew.find((c) => c.orders.night.kind === 'guard') ?? crew[0]!;
      triggeredDilemma = {
        id: `echo_${due.id}`,
        day: nextDay,
        charName: host.name,
        locationId: 'home',
        templateId: due.echoScene,
        title: scene.title,
        description: fillChar(scene.description, host.name),
        choices: scene.choices,
        recall: due.text,
      } satisfies PendingDilemma;
    } else if (day >= 3 && rng.chance(difficultyProfile(prevState).dilemmaDoorChance + (day >= 18 ? 0.06 : 0))) {
      const seen = prevState.seenDilemmas ?? [];
      const crewNow = active();
      const doors = DILEMMA_TEMPLATES.filter(
        (d) =>
          d.locationId === 'home' &&
          (d.minDay ?? 0) <= nextDay &&
          !seen.includes(d.id) &&
          (!d.archetype || crewNow.some((c) => c.archetype === d.archetype)),
      );
      if (doors.length > 0) {
        // Kış ve geç kuşatmada yüksek gün eşikli kritik ikilemlere öncelik ver
        const lateDoors = doors.filter((d) => (d.minDay ?? 0) >= 16);
        const pool = lateDoors.length > 0 && rng.chance(0.75) ? lateDoors : doors;
        const t = rng.pick(pool);
        const crew = active();
        const witness =
          (t.archetype ? crew.find((c) => c.archetype === t.archetype) : undefined) ??
          crew.find((c) => c.orders.night.kind === 'guard') ??
          rng.pick(crew);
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
    // Sığınak doluysa (en çok CREW_MAX kişi) kapıya kimse gelmez.
    if (roomAvailable && (rng.chance(0.32) || (nextDay % 5 === 0 && rng.chance(0.65)))) {
      pendingNewcomer = createNewcomer(rng, { ...prevState, day: nextDay, characters });
      entries.push({
        tone: 'event',
        text: `Sabah karanlığında sığınak kapısı çalındı: ${pendingNewcomer.name} içeri girmek istiyor.`,
      });
    }
  }

  // Su saklama: bidon ve depolara sığmayan su dökülür (önce ham su).
  const waterCap = waterCapacity(structures);
  const overflow = count(inv, 'cleanWater') + count(inv, 'dirtyWater') - waterCap;
  if (overflow > 0) {
    const dirtyLoss = Math.min(overflow, count(inv, 'dirtyWater'));
    if (dirtyLoss > 0) removeItem(inv, 'dirtyWater', dirtyLoss);
    if (overflow - dirtyLoss > 0) removeItem(inv, 'cleanWater', overflow - dirtyLoss);
    entries.push({
      tone: 'bad',
      text: `Bidonlar doldu: ${overflow} birim su koyacak kap olmadığı için döküldü (${waterCap} birim saklanabiliyor). Su deposu kurmak gerek.`,
    });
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
    panelsClearedToday: undefined,
    consoledToday: undefined,
    liveScavengedIds: undefined,
    powerStorage,
    maxPowerStorage: powerCapacity({ structures: ctx.structures }),
    inventory: inv,
    durability,
    structures,
    craftQueue,
    // Bahçe gece yıkıldıysa (topçu) bahçıvan ertesi gün boşta kalır, hayalet bahçeye gitmez.
    // Oyuncu yokken yalnız bu gece değişen emirler (turn/absent.ts) kurduğu düzene geri döner.
    characters: reconcileEquipment(
      characters
        .map((c) => {
          const orig = ctx.orderRestore.get(c.id);
          return orig && c.status === 'active' ? { ...c, orders: { ...c.orders, day: orig.day, night: orig.night } } : c;
        })
        .map((c) =>
          (structures.garden ?? 0) > 0 || c.orders.day.kind !== 'garden' ? c : { ...c, orders: { ...c.orders, day: { kind: 'rest' as const } } },
        ),
      inv,
    ),
    relationships,
    pendingNewcomer,
    pendingDilemma: triggeredDilemma,
    memories,
    cityEvents: nextEvents,
    upcomingEvents: ctx.upcomingEvents,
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
