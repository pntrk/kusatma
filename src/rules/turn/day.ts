import { DISTRICTS, DISTRICT_IDS, DOCTRINES, GARDEN, ITEMS, KITCHEN, POWER, RECIPES_BY_ID, SLEEP, STRUCTURES, SURVIVAL } from '../content';
import { weatherOn } from '../scarcity';
import { computeAbundance, isBroken, isWeak, nightStanceMods } from '../helpers';
import { clamp, addItem } from '../internal';
import { recipeBonus, workbenchMultiplier } from '../upgrades';
import { MASTERY, skillRank } from '../mastery';
import { assignSpots, dayRestRecovery } from '../sleep';
import type { TurnContext } from './context';
import type { Character } from '../types';
import { kitchenRuns, kitchenSummary, runKitchen } from '../kitchen';

/** 1a. Gündüz işleri: üretim, tedavi, bahçe, telsiz, dinlenme. */
export function dayTasksPhase(ctx: TurnContext): void {
  const { rng, entries, inv, structures, locations, districts, active, xpGain } = ctx;
  const { powerStorage } = ctx;

  // 1. GÜNDÜZ İŞLERİ (Üretim, Tedavi, Bahçe, Telsiz, Dinlenme)
  let workPoints = 0;
  let doctorsTreating = 0;
  let gardenersWorking = 0;
  let radioOperators = 0;
  let gardenMastery = 0;
  let waterCarried = 0;
  const waterCarriers: string[] = [];
  const cooks: Character[] = [];

  const panelCleaners: string[] = [];

  // Gündüz dinlenenler boş yatak ve çekyatlara uzanır.
  const restSpots = assignSpots(
    active().filter((c) => !isBroken(c) && !['craft', 'cook', 'treat', 'garden', 'radio', 'water', 'clearPanels'].includes(c.orders.day.kind)),
    ctx.structures,
  );
  for (const c of active()) {
    if (isBroken(c)) {
      // Morali çökmüş biri iş tutmaz ama bütün gün yatar: yorgunluğu yine de biraz geçer.
      c.fatigue = clamp(c.fatigue - SLEEP.dayRest.floor.fatigue);
      continue;
    }
    if (c.orders.day.kind === 'craft') {
      const pts =
        2 +
        (c.archetype === 'mechanic' ? 1 : 0) -
        (c.fatigue >= 70 ? 1 : 0) -
        (isWeak(c) ? SURVIVAL.weakness.work : 0) +
        MASTERY.craftWork[skillRank(c, 'craft')];
      workPoints += Math.max(1, pts);
      c.fatigue = clamp(c.fatigue + 10);
    } else if (c.orders.day.kind === 'cook') {
      cooks.push(c);
      c.fatigue = clamp(c.fatigue + KITCHEN.fatigue);
    } else if (c.orders.day.kind === 'treat') {
      doctorsTreating += (c.archetype === 'doctor' ? 2 : 1) + MASTERY.treatPower[skillRank(c, 'treat')];
      c.fatigue = clamp(c.fatigue + 6);
    } else if (c.orders.day.kind === 'garden') {
      gardenersWorking += c.archetype === 'retiree' || c.archetype === 'cook' ? 2 : 1;
      gardenMastery = Math.max(gardenMastery, MASTERY.gardenYield[skillRank(c, 'garden')]);
      c.fatigue = clamp(c.fatigue + 8);
    } else if (c.orders.day.kind === 'water') {
      // Mahalle çeşmesinden ya da cami şadırvanından bidonlarla su taşır (kaynatılarak içilir).
      const W = SURVIVAL.thirst.waterRun;
      const danger = (ctx.prevState.cityEvents ?? []).some((e) => e.kind === 'sniperCurfew' || e.kind === 'shelling');
      const qty = rng.int(W.min, W.max);
      addItem(inv, 'dirtyWater', qty);
      c.fatigue = clamp(c.fatigue + W.fatigue);
      waterCarried += qty;
      waterCarriers.push(c.name);
      if (rng.chance(danger ? W.dangerWoundChance : W.woundChance)) {
        c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
        entries.push({
          tone: 'bad',
          text: danger
            ? `${c.name} çeşme kuyruğunda ateş altında kaldı ve yaralandı.`
            : `${c.name} su bidonlarını taşırken enkazda düşüp yaralandı.`,
        });
      }
    } else if (c.orders.day.kind === 'radio') {
      radioOperators += c.archetype === 'journalist' || c.archetype === 'engineer' ? 2 : 1;
      c.fatigue = clamp(c.fatigue + 5);
    } else if (c.orders.day.kind === 'clearPanels') {
      panelCleaners.push(c.name);
      c.fatigue = clamp(c.fatigue + 8);
    } else {
      const r = dayRestRecovery(restSpots[c.id] ?? 'floor');
      c.fatigue = clamp(c.fatigue - r.fatigue);
      c.health = clamp(c.health + r.health);
    }
  }

  if (panelCleaners.length > 0 && (structures.solarPanel ?? 0) > 0) {
    entries.push({
      tone: 'good',
      text: `${panelCleaners.join(' ve ')} çatıdaki güneş panellerinin üzerindeki karı ve buz tabakasını temizledi; panel verimi yarıya kadar geri geldi.`,
    });
    xpGain(3);
  }

  if (cooks.length > 0) {
    // Su taşıyanların getirdiği bidonlar da aynı gün mutfağa girer.
    const runs = cooks.reduce((n, c) => n + kitchenRuns(c), 0);
    const bonus = cooks.some((c) => c.archetype === 'cook') ? KITCHEN.cookBonus : 0;
    const res = runKitchen(inv, { structures, structureLevels: ctx.prevState.structureLevels }, active().length, runs, bonus);
    const names = cooks.map((c) => c.name).join(' ve ');
    entries.push(
      res.done.length > 0
        ? { tone: 'good', text: `Mutfakta ${names}: ${kitchenSummary(res.made)} hazırlandı.` }
        : { tone: 'neutral', text: `${names} mutfakta bekledi: pişirecek ya da arıtacak malzeme yoktu.` },
    );
    if (res.done.length > 0) {
      for (const c of cooks) c.lastPoseAction = { pose: 'cook', label: 'Ocak başındayım; yemek de su da hazır.' };
      xpGain(2 * res.done.length);
    }
  }

  if (waterCarried > 0) {
    entries.push({
      tone: 'good',
      text: `${waterCarriers.join(' ve ')} mahalle çeşmesinden ${waterCarried} bidon su taşıdı; kaynatılınca içilebilir.`,
    });
  }

  if (gardenersWorking > 0 && (structures.garden ?? 0) > 0) {
    const base = Math.min(GARDEN.maxDaily, gardenersWorking + (structures.garden ?? 1)) + gardenMastery;
    // Avlu bahçesi açıkta: ayazda ve karda naylonun altında bile az büyür.
    const weather = weatherOn(ctx.prevState, ctx.day);
    const cold = weather === 'frost' || weather === 'snow';
    const harvest = cold ? Math.floor(base * GARDEN.coldYield) : base;
    if (harvest > 0) addItem(inv, 'vegetables', harvest);
    entries.push(
      harvest > 0
        ? { tone: 'good', text: `Avlu bahçesinde yapılan bakımla ${harvest} adet taze sebze toplandı${cold ? ' (soğuk vurdu, verim yarıya düştü)' : ''}.` }
        : { tone: 'neutral', text: 'Avlu bahçesi ayazda dondu; bugün toplanacak sebze çıkmadı.' },
    );
    xpGain(4);
  }

  const radioOnline =
    (structures.radio ?? 0) > 0 &&
    (ctx.prevState.powerSwitches?.radio ?? true) &&
    powerStorage >= POWER.costs.radio;
  ctx.radioListened = radioOperators > 0 && radioOnline;
  if (radioOperators > 0 && radioOnline) {
    for (const loc of locations) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
    entries.push({
      tone: 'event',
      text: 'Telsiz nöbetinde şehir frekansları tarandı; tüm bölgelerin güncel stok yoğunluğu haritaya işlendi.',
    });
    const hidden = DISTRICT_IDS.filter((id) => districts[id].fog === 'hidden');
    if (hidden.length > 0) {
      const heard = rng.pick(hidden);
      districts[heard].fog = 'rumored';
      entries.push({
        tone: 'event',
        text: `Telsizde ${DISTRICTS[heard].name} bölgesinden konuşmalar yakalandı; yeri haritaya işlendi.`,
      });
    }
    xpGain(4);
  }

  // Yükseltilmiş tezgâh ve mühendislik/ticaret doktrini işi hızlandırır
  // Kısıntıda aç karnına atölyede iş yavaşlar.
  const rationWork = SURVIVAL.rations[ctx.prevState.rationPolicy ?? 'measured'].workMult;
  const docCraftMult = ctx.prevState.doctrine ? (DOCTRINES[ctx.prevState.doctrine]?.craftMult[(ctx.prevState.doctrineLevel ?? 1) - 1] ?? 1) : 1;
  // Mallar saklanmışsa (gece duruşu "sakla") atölyede aranan malzemeye ulaşmak zaman alır.
  const stanceWork = nightStanceMods(ctx.prevState).workMult;
  ctx.workPoints = Math.round(
    workPoints * rationWork * docCraftMult * stanceWork * workbenchMultiplier({ structures, structureLevels: ctx.prevState.structureLevels }),
  );
  ctx.doctorsTreating = doctorsTreating;
  ctx.gardenersWorking = gardenersWorking;
  ctx.radioOperators = radioOperators;
}

/** 1b. Üretim kuyruğunun ilerlemesi. */
export function craftingPhase(ctx: TurnContext): void {
  const { entries, inv, durability, structures, xpGain } = ctx;
  const { workPoints } = ctx;
  let { craftQueue } = ctx;

  // Üretim kuyruğu ilerlemesi
  if (workPoints > 0 && craftQueue.length > 0) {
    let remainingWork = workPoints;
    const nextQueue = [];
    for (const job of craftQueue) {
      const recipe = RECIPES_BY_ID[job.recipeId];
      if (!recipe) continue;
      if (remainingWork <= 0) {
        nextQueue.push(job);
        continue;
      }
      const needed = recipe.work - job.progress;
      if (remainingWork >= needed) {
        remainingWork -= needed;
        if (recipe.output.kind === 'structure') {
          const sid = recipe.output.structure;
          structures[sid] = Math.min(STRUCTURES[sid].max, (structures[sid] ?? 0) + 1);
          entries.push({ tone: 'good', text: `Atölyede "${STRUCTURES[sid].name}" tamamlandı.` });
          xpGain(8);
        } else {
          const qty = recipe.output.qty + recipeBonus({ structures, structureLevels: ctx.prevState.structureLevels }, recipe.id);
          addItem(inv, recipe.output.item, qty);
          if (ITEMS[recipe.output.item].equippable) {
            durability[recipe.output.item] = 100;
          }
          entries.push({
            tone: 'good',
            text: `Atölyede ${qty} adet ${ITEMS[recipe.output.item].name} üretildi.`,
          });
          xpGain(4);
        }
      } else {
        job.progress += remainingWork;
        remainingWork = 0;
        nextQueue.push(job);
      }
    }
    craftQueue = nextQueue;
  }

  ctx.craftQueue = craftQueue;
}
