// Denge simülasyonu ve testler için basit, deterministik bir oyuncu botu.
// Bilinçli olarak "makul ama sıradan" bir oyuncu gibi davranır: amaç en iyi stratejiyi
// bulmak değil, kural değişikliklerinin dengeyi nasıl etkilediğini karşılaştırmaktır.
import { Rng } from '../rules/rng';
import {
  HOME_DISTRICT,
  ITEMS,
  LOCATIONS,
  ITEM_IDS,
  LOCATION_IDS,
  RECIPES,
  SEARCH_FOCUS_IDS,
  suggestSearchFocus,
  activeCharacters,
  applyAction,
  computeAbundance,
  count,
  heatStock,
  outdoorTemp,
  nightThreat,
  craftBlocker,
  canTargetLocation,
  isLocationScouted,
  planRoute,
  isBroken,
  maxCharacters,
  offensiveAgainst,
  upgradeBlocker,
  resolveTurn,
  RAID_GRACE_DAYS,
  WEAPONS,
  WEAPON_IDS,
  combatPower,
  previewRivalRaid,
  kitchenBlocker,
  rivalRaidBlocker,
  type Character,
  type WeaponChoice,
  type DilemmaChoice,
  type GameAction,
  type GameState,
  type ItemId,
  type LocationId,
} from '../rules';

/** Botun her gün kuyruğa eklemeyi denediği tarifler, öncelik sırasıyla. */
const CRAFT_PRIORITY = [
  'build_rainCollector',
  'build_garden',
  'build_barricade',
  'build_hiddenStash',
  'build_steelDoor',
  'build_trapAlarm',
  'build_waterFilter',
  'build_waterTank',
  'build_stove',
  'build_heater',
  'filter_water',
  'filter_water_charcoal',
  'cook_meal',
  'burn_charcoal',
  'grow_vegetables',
  'save_seeds',
  'can_food',
  'mix_gunpowder',
  'craft_ammo',
  'craft_bandage',
  'craft_meds',
  'craft_barbedWire',
  'craft_bearTrap',
  'build_sofa',
  'build_bed',
];

/** Bu tariflerin çıktısı depoda bu kadar varsa yenisi yapılmaz. */
const CRAFT_STOCK_CAP: Record<string, [ItemId, number]> = {
  craft_barbedWire: ['barbedWire', 2],
  craft_bearTrap: ['bearTrap', 2],
};

const hasGun = (state: GameState) => count(state.inventory, 'pistol') + count(state.inventory, 'rifle') > 0;

/** Zincir tarifleri yalnızca işe yaradığı anda kuyruğa girer (ham maddeyi boşa yakmasın). */
const CRAFT_WHEN: Record<string, (state: GameState) => boolean> = {
  craft_warmCoat: (s) =>
    count(s.inventory, 'warmCoat') < Math.min(2, activeCharacters(s).length) && count(s.inventory, 'cloth') >= 3,
  build_insulation: (s) => (s.structures.heater ?? 0) > 0 && count(s.inventory, 'cloth') >= 3,
  burn_charcoal: (s) =>
    (s.structures.heater ?? 0) > 0 &&
    s.winterStart - s.day <= 8 &&
    s.day <= s.winterEnd &&
    count(s.inventory, 'wood') >= 6 &&
    count(s.inventory, 'charcoal') < 6,
  filter_water: (s) => count(s.inventory, 'cleanWater') < activeCharacters(s).length * 4,
  filter_water_charcoal: (s) =>
    (s.structures.waterFilter ?? 0) === 0 && count(s.inventory, 'cleanWater') < activeCharacters(s).length * 4,
  save_seeds: (s) => (s.structures.garden ?? 0) > 0 && count(s.inventory, 'seeds') === 0 && count(s.inventory, 'vegetables') >= 4,
  can_food: (s) => count(s.inventory, 'rawFood') >= 4,
  mix_gunpowder: (s) => hasGun(s) && count(s.inventory, 'ammo') < 6 && count(s.inventory, 'gunpowder') === 0,
  craft_ammo: (s) => hasGun(s) && count(s.inventory, 'ammo') < 6,
};

const WINTER_PRIORITY = ['build_heater', 'craft_warmCoat', 'build_insulation'];

const UPGRADE_PRIORITY = ['heater', 'rainCollector', 'waterFilter', 'stove', 'workbench', 'steelDoor', 'hiddenStash'] as const;

const ABUNDANCE_RANK = { rich: 3, medium: 2, scarce: 1, empty: 0 } as const;
const FOOD_ITEMS = ['meal', 'canned', 'rawFood', 'vegetables'] as const;
const WATER_ITEMS = ['cleanWater', 'dirtyWater'] as const;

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

function waterUnits(state: GameState): number {
  return count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
}

/** En çok ihtiyaç duyulan malzemeyi (su, yiyecek) bulunduran, en riskli olmayan bölgeyi seçer. */
function bestLocation(state: GameState, crewSize: number): LocationId | null {
  const needWater = waterUnits(state) < crewSize * 2;
  const needFood = foodUnits(state) < crewSize * 3;
  // Kışa hazırlık: soba için hurda, sonra yakıt için odun.
  const winterNear = state.winterStart - state.day <= 12 && state.day <= state.winterEnd;
  const needScrap = winterNear && (state.structures.heater ?? 0) === 0 && count(state.inventory, 'scrap') < 5;
  const needWood = winterNear && (state.structures.heater ?? 0) > 0 && heatStock(state.inventory) < crewSize * 4;
  // Savunma ve bahçe için malzeme: barikat/zula/bahçe/çelik kapı eksikken odun, hurda, parça aranır.
  const defenseMissing =
    (state.structures.barricade ?? 0) === 0 ||
    (state.structures.hiddenStash ?? 0) === 0 ||
    (state.structures.garden ?? 0) === 0 ||
    (state.structures.steelDoor ?? 0) === 0;
  const needBuild = defenseMissing && count(state.inventory, 'wood') + count(state.inventory, 'scrap') + count(state.inventory, 'parts') < 14;
  let best: LocationId | null = null;
  let bestScore = -Infinity;
  for (const id of LOCATION_IDS) {
    if (!canTargetLocation(state, id)) continue;
    const loc = state.locations.find((l) => l.id === id);
    if (!loc) continue;
    const stockOf = (items: readonly string[]) =>
      items.reduce((sum, item) => sum + (loc.stock[item as keyof typeof loc.stock] ?? 0), 0);
    let score = ABUNDANCE_RANK[computeAbundance(id, loc.stock)];
    if (score === 0) continue;
    if (needWater) score += stockOf(WATER_ITEMS) * 0.6;
    if (needFood) score += stockOf(FOOD_ITEMS) * 0.4;
    if (needScrap) score += stockOf(['scrap', 'parts']) * 0.4;
    if (needWood) score += stockOf(['wood']) * 0.4;
    if (needBuild) score += stockOf(['wood', 'scrap', 'parts', 'cloth']) * 0.25;
    if (!isLocationScouted(state, id)) score += 1.5; // keşif merakı
    score -= planRoute(state, id).danger * 8;
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

/** Henüz keşfedilmemiş mahallelerdeki, gidilebilen en güvenli mekân (gözetleme için). */
function scoutTarget(state: GameState): LocationId | null {
  let best: LocationId | null = null;
  let bestDanger = Infinity;
  for (const id of LOCATION_IDS) {
    if (!canTargetLocation(state, id, 'scout') || isLocationScouted(state, id)) continue;
    const danger = planRoute(state, id).danger;
    if (danger < bestDanger) {
      bestDanger = danger;
      best = id;
    }
  }
  return best;
}

/** Ev mahallesine süren bir saldırı varsa savunmaya destek için mekân. */
function homeFrontLocation(state: GameState): LocationId | null {
  const o = offensiveAgainst(state, HOME_DISTRICT);
  if (!o || o.startDay > state.day) return null;
  return LOCATION_IDS.find((id) => LOCATIONS[id].district === HOME_DISTRICT && canTargetLocation(state, id)) ?? null;
}

/** Depodaki en güçlü (cephanesi olan) silah. */
function bestWeapon(state: GameState): WeaponChoice {
  for (const w of WEAPON_IDS) {
    if (count(state.inventory, w) === 0) continue;
    const ammo = WEAPONS[w].ammo;
    if (!ammo || count(state.inventory, ammo) > 0) return w;
  }
  return 'none';
}

/**
 * Baskın kararı: kalabalık bir grup erzak sıkıntısındaysa (ya da beş günde bir fırsat kollarken)
 * en dinç iki kişiyi kazanma şansı yüksek en iyi bot sığınağa gönderir.
 */
function raidPlan(state: GameState, crew: Character[]): { target: string; ids: string[] } | null {
  if (crew.length < 3 || state.day <= RAID_GRACE_DAYS) return null;
  const needy = foodUnits(state) < crew.length * 3 || waterUnits(state) < crew.length * 2;
  if (!needy && state.day % 5 !== 0) return null;
  const fit = crew.filter((c) => c.fatigue < 55 && c.health >= 60 && !isBroken(c));
  if (fit.length < 2) return null;
  const ids = [...fit]
    .sort((a, b) => combatPower(b, 'none', false, state) - combatPower(a, 'none', false, state))
    .slice(0, 2)
    .map((c) => c.id);
  let best: { target: string; win: number } | null = null;
  for (const r of state.rivals ?? []) {
    if (rivalRaidBlocker(r, state.day)) continue;
    // Silahlı gönderilirse şansı ne olur?
    let armed = state;
    for (const id of ids) {
      armed = act(armed, { type: 'setNightTask', charId: id, task: { kind: 'raidPlayer', targetPlayerId: r.id, weapon: bestWeapon(armed) } });
    }
    const p = previewRivalRaid(armed, r.id, ids, { molotov: 1 });
    if (p && !p.blocked && p.winPct >= 50 && (!best || p.winPct > best.win)) best = { target: r.id, win: p.winPct };
  }
  return best ? { target: best.target, ids } : null;
}

/** Tüccarla alışveriş: fazla takas mallarını satar, kritik erzak ve savunma malzemelerini alır. */
export function planTrade(input: GameState): GameState {
  let state = input;
  const crewSize = Math.max(1, activeCharacters(state).length);
  const sellSurplus: [ItemId, number][] = [
    ['alcohol', 0],
    ['cigarettes', 1],
    ['coffee', 1],
    ['electronics', (state.structures.radio ?? 0) > 0 ? 1 : 3],
    ['chemicals', 2],
  ];
  for (const [item, keep] of sellSurplus) {
    while (count(state.inventory, item) > keep) {
      const next = applyAction(state, { type: 'sell', item });
      if (!next.ok) break;
      state = next.state;
    }
  }

  const wants: [ItemId, () => boolean][] = [
    ['cleanWater', () => waterUnits(state) < crewSize],
    ['canned', () => foodUnits(state) < crewSize * 2],
    ['vegetables', () => foodUnits(state) < crewSize * 2],
    ['meds', () => activeCharacters(state).some((c) => c.illness > 0) && count(state.inventory, 'meds') + count(state.inventory, 'antibiotics') === 0],
    ['bandage', () => activeCharacters(state).some((c) => c.wound > 0) && count(state.inventory, 'bandage') === 0],
    ['seeds', () => (state.structures.garden ?? 0) === 0 && count(state.inventory, 'seeds') < 2],
    ['parts', () => (state.structures.steelDoor ?? 0) === 0 && count(state.inventory, 'parts') < 2 && state.day >= 4],
    ['scrap', () => ((state.structures.barricade ?? 0) < 2 || (state.structures.steelDoor ?? 0) === 0) && count(state.inventory, 'scrap') < 6 && state.day >= 4],
    ['wood', () => ((state.structures.barricade ?? 0) < 2 || (state.structures.hiddenStash ?? 0) === 0) && count(state.inventory, 'wood') < 4 && state.day >= 3],
    ['cloth', () => (state.structures.hiddenStash ?? 0) === 0 && count(state.inventory, 'cloth') < 2 && state.day >= 3],
  ];

  for (let step = 0; step < 6; step++) {
    let bought = false;
    for (const [item, needed] of wants) {
      if (!needed() || count(state.trader.stock, item) <= 0) continue;
      const next = applyAction(state, { type: 'buy', item });
      if (next.ok) {
        state = next.state;
        bought = true;
        break;
      }
    }
    if (!bought) break;
  }
  return state;
}

/** Bir günün emirlerini verir (turu çözmez). */
export function planDay(input: GameState): GameState {
  let state = input;

  if (state.pendingDilemma) {
    // Düşünen bir oyuncu gibi: kazanç - bedel, kıt kaynaklara daha çok değer verir.
    let best: { score: number; next: GameState } | null = null;
    for (const choice of state.pendingDilemma.choices) {
      const next = applyAction(state, { type: 'resolveDilemma', choiceId: choice.id });
      if (!next.ok) continue;
      const score = dilemmaChoiceScore(state, choice);
      if (!best || score > best.score) best = { score, next: next.state };
    }
    if (best) state = best.next;
  }

  if (state.pendingNewcomer) {
    const crewSize = activeCharacters(state).length;
    const suppliesOk = foodUnits(state) >= (crewSize + 1) * 3 && waterUnits(state) >= (crewSize + 1) * 2;
    const canTake = crewSize < maxCharacters(state.xp) && (crewSize < 2 || suppliesOk);
    state = act(state, { type: canTake ? 'acceptNewcomer' : 'rejectNewcomer' });
  }

  // Fraksiyon istekleri: istenen malın değeri ödülden düşükse ve kıt kaynağı tüketmiyorsa teslim et.
  for (const req of [...(state.factionRequests ?? [])]) {
    const items = Object.entries(req.items) as [ItemId, number][];
    if (items.some(([id, n]) => count(state.inventory, id) < n)) continue;
    const cost = items.reduce((s, [id, n]) => s + itemWorth(state, id) * n, 0);
    const gain =
      req.reward.rep * 0.8 +
      (req.reward.credit ?? 0) +
      Object.entries(req.reward.items ?? {}).reduce((s, [id, n]) => s + itemWorth(state, id as ItemId) * (n ?? 0), 0) +
      (req.reward.raidShieldDays ?? 0) * 3 +
      (req.reward.hold ?? 0) * (req.district === HOME_DISTRICT ? 0.8 : 0.2) +
      (req.reward.morale ?? 0) * activeCharacters(state).length * 0.5;
    if (gain >= cost) state = act(state, { type: 'fulfillRequest', requestId: req.id });
  }

  state = planTrade(state);

  // Kışa hazırlık: kış yaklaşınca soba, palto ve yalıtım öne geçer.
  const winterNear = state.winterStart - state.day <= 10 && state.day <= state.winterEnd;
  const base = winterNear ? [...WINTER_PRIORITY, ...CRAFT_PRIORITY] : CRAFT_PRIORITY;
  // Kalıcı yapılar (build_*) tekrarlanan işlerin önüne geçer: yoksa her gün kuyruğa yemek/su girer,
  // bahçe, barikat, çelik kapı ve zula hiç sıra bulamaz (önceki ölçüm: sezon sonunda 0).
  const priority = [...base.filter((id) => id.startsWith('build_')), ...base.filter((id) => !id.startsWith('build_'))];

  // Su azsa kapı önündeki karı erit (temiz su yapabiliyorsa kaynat).
  for (let k = 0; k < 2 && waterUnits(state) < activeCharacters(state).length * 2; k++) {
    const before = state;
    state = act(state, { type: 'meltSnow', boil: heatStock(state.inventory) >= 6 });
    if (state === before) break;
  }

  if (state.craftQueue.length < 2) {
    for (const recipeId of priority) {
      const cap = CRAFT_STOCK_CAP[recipeId];
      if (cap && count(state.inventory, cap[0]) >= cap[1]) continue;
      if (CRAFT_WHEN[recipeId] && !CRAFT_WHEN[recipeId](state)) continue;
      // Aynı yapıyı aynı anda iki kez kurmaya kalkma (ikinci yağmur toplayıcı bahçenin odununu yiyordu).
      if (recipeId.startsWith('build_') && state.craftQueue.some((q) => q.recipeId === recipeId)) continue;
      if (craftBlocker(state, recipeId) === null) {
        state = act(state, { type: 'enqueueCraft', recipeId });
        break;
      }
    }
  }

  // Yükseltmeler: önce hayatta tutan yapılar; malzeme yetiyorsa günde bir tane.
  for (const id of UPGRADE_PRIORITY) {
    if (upgradeBlocker(state, id) === null) {
      state = act(state, { type: 'upgradeStructure', structure: id });
      break;
    }
  }

  const crew = [...activeCharacters(state)].sort((a, b) => a.fatigue - b.fatigue);
  const target = bestLocation(state, crew.length);
  const lowFood = foodUnits(state) < crew.length * 3 || waterUnits(state) < crew.length * 2;
  // Erzak yetiyorsa arada bir ganimet yerine bilinmeyen bir mahalleyi gözetle.
  const scout = !lowFood && state.day % 4 === 1 ? scoutTarget(state) : null;
  const front = crew.length >= 3 ? homeFrontLocation(state) : null;
  const raid = raidPlan(state, crew);
  let guardAssigned = false;

  crew.forEach((c, i) => {
    state = act(state, { type: 'setEat', charId: c.id, eat: 'auto' });
    state = act(state, { type: 'setMedicine', charId: c.id, medicine: 'auto' });
    // Hasta varsa ve ekip kalabalıksa ayrı yatır (bulaşmasın).
    const sick = c.illness > 0 || c.specialCondition === 'infection';
    if (sick !== Boolean(c.isolated) && (!sick || crew.length >= 3)) {
      state = act(state, { type: 'setIsolation', charId: c.id, isolated: sick });
    }

    const tired = c.fatigue >= 60 || c.health < 50;
    const hasGarden = (state.structures.garden ?? 0) > 0;
    // Su azsa dinç biri gündüz çeşmeden su taşır; su yeterliyse atölyede savunma/yapı işlerini bitirir.
    const fetchWater = !tired && waterUnits(state) < Math.ceil(crew.length * 2.4) && i === (crew.length > 1 ? 1 : 0);
    const urgentBuild = state.craftQueue.some((q) => q.recipeId.startsWith('build_'));
    const gardener = hasGarden && !tired && !urgentBuild && i === crew.length - 1;
    const dayKind = fetchWater
      ? 'water'
      : tired
        ? 'rest'
        : state.craftQueue.length > 0 && (urgentBuild || i % 2 === 0)
          ? 'craft'
          : gardener
            ? 'garden'
            : state.craftQueue.length > 0
              ? 'craft'
              : hasGarden
                ? 'garden'
                : 'rest';
    // Boş kalacak biri mutfağa girer: elde pişecek ya da arıtılacak bir şey varsa.
    const kitchenWork = count(state.inventory, 'rawFood') > 0 || count(state.inventory, 'dirtyWater') >= 2;
    const kind = dayKind === 'rest' && !tired && kitchenWork && kitchenBlocker(state) === null ? 'cook' : dayKind;
    state = act(state, { type: 'setDayTask', charId: c.id, task: { kind } });

    const canScavenge = !tired && !isBroken(c) && (target !== null || scout !== null);
    const isScout = i === 0 && canScavenge && (crew.length > 1 || lowFood);
    if (raid && raid.ids.includes(c.id)) {
      state = act(state, {
        type: 'setNightTask',
        charId: c.id,
        task: { kind: 'raidPlayer', targetPlayerId: raid.target, weapon: bestWeapon(state), kit: { molotov: 1 } },
      });
    } else if (isScout) {
      state = act(state, {
        type: 'setNightTask',
        charId: c.id,
        task: scout
          ? { kind: 'scavenge', locationId: scout, stance: 'cautious', weapon: c.equipment.weapon, mission: 'scout' }
          : { kind: 'scavenge', locationId: target!, stance: 'cautious', weapon: c.equipment.weapon, focus: suggestSearchFocus(state) },
      });
    } else if (i === 1 && front && !tired && !isBroken(c)) {
      state = act(state, {
        type: 'setNightTask',
        charId: c.id,
        task: { kind: 'scavenge', locationId: front, stance: 'cautious', weapon: c.equipment.weapon, mission: 'support' },
      });
    } else if (!guardAssigned && c.fatigue < 70) {
      state = act(state, { type: 'setNightTask', charId: c.id, task: { kind: 'guard' } });
      guardAssigned = true;
    } else {
      state = act(state, { type: 'setNightTask', charId: c.id, task: { kind: 'sleep' } });
    }
  });

  // Gece sertleştikçe dışarı çıkanlara eldeki en iyi zırhı giydir (gece tehdidi 3+).
  if (nightThreat(state.day).level >= 3) {
    for (const armor of ['armorVest', 'motoJacket'] as const) {
      let free = count(state.inventory, armor) - activeCharacters(state).filter((x) => x.equipment.armor === armor).length;
      for (const c of activeCharacters(state)) {
        if (free <= 0) break;
        if (c.orders.night.kind !== 'scavenge' || (c.equipment.armor !== 'none' && c.equipment.armor !== 'warmCoat')) continue;
        if (c.equipment.armor === 'warmCoat' && outdoorTemp(state, state.day) < -4) continue;
        state = act(state, { type: 'setEquipment', charId: c.id, slot: 'armor', value: armor });
        free--;
      }
    }
  }

  // Ayazda dışarı çıkanlara palto giydir.
  if (outdoorTemp(state, state.day) < -4) {
    let coats = count(state.inventory, 'warmCoat');
    for (const c of activeCharacters(state)) {
      if (coats <= 0) break;
      if (c.orders.night.kind !== 'scavenge' || c.equipment.armor !== 'none') continue;
      state = act(state, { type: 'setEquipment', charId: c.id, slot: 'armor', value: 'warmCoat' });
      coats--;
    }
  }

  // Nöbetçiye ve dışarı çıkanlara eldeki en iyi silahı kuşandır (depoda boş durmasın).
  for (const c of activeCharacters(state)) {
    if ((c.orders.night.kind === 'guard' || c.orders.night.kind === 'scavenge') && c.equipment.weapon === 'none') {
      const w = bestWeapon(state);
      if (w !== 'none') state = act(state, { type: 'setEquipment', charId: c.id, slot: 'weapon', value: w });
    }
  }

  return state;
}

/** Bir sezonu baştan sona botla oynar. */
export function playSeason(start: GameState, maxDays = 200): GameState {
  let state = start;
  for (let i = 0; i < maxDays && !state.gameOver; i++) {
    state = resolveTurn(planDay(state));
  }
  // Nöbetçiye ve dışarı çıkanlara eldeki en iyi silahı kuşandır (depoda boş durmasın).
  for (const c of activeCharacters(state)) {
    if ((c.orders.night.kind === 'guard' || c.orders.night.kind === 'scavenge') && c.equipment.weapon === 'none') {
      const w = bestWeapon(state);
      if (w !== 'none') state = act(state, { type: 'setEquipment', charId: c.id, slot: 'weapon', value: w });
    }
  }

  return state;
}

const RANDOM_ACTIONS_PER_DAY = 12;

/**
 * Rastgele ama geçerli eylemler deneyen "kaotik" oyuncu. Kural motorunun nadir dallarını
 * (agresif keşif, ticaret, fraksiyonlar, tamir, köprü, eşya kuşanma...) testlerde çalıştırmak için.
 */
export function randomPlanDay(input: GameState, rng: Rng): GameState {
  let state = planDay(input);
  const crew = activeCharacters(state);
  if (crew.length === 0) return state;
  const factions = ['trader', 'church', 'gang', 'military'] as const;
  const kinds = ['bribe', 'aid', 'intel', 'pass'] as const;
  const weapons = ['none', ...WEAPON_IDS] as const;
  const dayKinds = ['rest', 'craft', 'treat', 'garden', 'radio', 'water'] as const;

  for (let i = 0; i < RANDOM_ACTIONS_PER_DAY; i++) {
    const c = rng.pick(crew);
    const roll = rng.int(0, 11);
    let action: GameAction;
    switch (roll) {
      case 0:
        action = rng.chance(0.25) && (state.rivals ?? []).length > 0 ? {
          type: 'setNightTask',
          charId: c.id,
          task: {
            kind: 'raidPlayer',
            targetPlayerId: rng.pick(state.rivals).id,
            weapon: rng.pick(weapons),
            kit: { molotov: rng.int(0, 2), breachCharge: rng.int(0, 1) },
            mode: rng.chance(0.3) ? 'scout' : 'raid',
          },
        } : {
          type: 'setNightTask',
          charId: c.id,
          task: {
            kind: 'scavenge',
            locationId: rng.pick(LOCATION_IDS),
            stance: rng.chance(0.5) ? 'aggressive' : 'cautious',
            weapon: rng.pick(weapons),
            mission: rng.pick(['search', 'search', 'scout', 'support'] as const),
            focus: rng.pick(SEARCH_FOCUS_IDS),
          },
        };
        break;
      case 1:
        action = { type: 'setDayTask', charId: c.id, task: { kind: rng.pick(dayKinds) } };
        break;
      case 2:
        action = { type: rng.chance(0.5) ? 'buy' : 'sell', item: rng.pick(ITEM_IDS) };
        break;
      case 3:
        action = { type: 'donate', item: rng.pick(ITEM_IDS) };
        break;
      case 4:
        action =
          (state.factionRequests ?? []).length > 0 && rng.chance(0.5)
            ? { type: 'fulfillRequest', requestId: rng.pick(state.factionRequests).id }
            : { type: 'factionAction', factionId: rng.pick(factions), actionKind: rng.pick(kinds) };
        break;
      case 5:
        action = { type: 'enqueueCraft', recipeId: rng.pick(RECIPES).id };
        break;
      case 6:
        action = { type: 'clearBridge' };
        break;
      case 7:
        action = { type: 'repairEquipment', item: rng.pick(ITEM_IDS) };
        break;
      case 8:
        action = { type: 'upgradeWeapon', weapon: rng.pick(['knife', 'pistol', 'rifle'] as const) };
        break;
      case 9:
        action = {
          type: 'setEquipment',
          charId: c.id,
          slot: rng.pick(['weapon', 'armor', 'tool', 'pack'] as const),
          value: rng.pick(['none', ...WEAPON_IDS, 'armorVest', 'riotGear', 'crowbar', 'lockpick', 'flashlight', 'shovel', 'nightScope', 'tacticalPack']),
        };
        break;
      case 10:
        action = rng.chance(0.2)
          ? { type: 'setRationPolicy', policy: rng.pick(['generous', 'measured', 'strict'] as const) }
          : { type: 'setEat', charId: c.id, eat: rng.pick(['auto', 'none', 'meal', 'canned', 'rawFood', 'vegetables'] as const) };
        break;
      default:
        action = { type: 'setNightTask', charId: c.id, task: { kind: rng.chance(0.5) ? 'guard' : 'sleep' } };
    }
    state = act(state, action);
  }
  // Nöbetçiye ve dışarı çıkanlara eldeki en iyi silahı kuşandır (depoda boş durmasın).
  for (const c of activeCharacters(state)) {
    if ((c.orders.night.kind === 'guard' || c.orders.night.kind === 'scavenge') && c.equipment.weapon === 'none') {
      const w = bestWeapon(state);
      if (w !== 'none') state = act(state, { type: 'setEquipment', charId: c.id, slot: 'weapon', value: w });
    }
  }

  return state;
}

/** Kaotik oyuncuyla bir sezon oynar. */
export function playChaosSeason(start: GameState, botSeed: number, maxDays = 200): GameState {
  const rng = new Rng(botSeed);
  let state = start;
  for (let i = 0; i < maxDays && !state.gameOver; i++) {
    state = resolveTurn(randomPlanDay(state, rng));
  }
  // Nöbetçiye ve dışarı çıkanlara eldeki en iyi silahı kuşandır (depoda boş durmasın).
  for (const c of activeCharacters(state)) {
    if ((c.orders.night.kind === 'guard' || c.orders.night.kind === 'scavenge') && c.equipment.weapon === 'none') {
      const w = bestWeapon(state);
      if (w !== 'none') state = act(state, { type: 'setEquipment', charId: c.id, slot: 'weapon', value: w });
    }
  }

  return state;
}

function itemWorth(state: GameState, item: ItemId): number {
  const base = ITEMS[item].baseValue;
  const crew = Math.max(1, activeCharacters(state).length);
  const scarce =
    (ITEMS[item].category === 'food' && foodUnits(state) < crew * 3) ||
    ((item === 'cleanWater' || item === 'dirtyWater') && waterUnits(state) < crew * 2) ||
    (item === 'wood' && count(state.inventory, 'wood') < 4);
  return scarce ? base * 3 : base;
}

function dilemmaChoiceScore(state: GameState, choice: DilemmaChoice): number {
  let v = choice.moraleDelta * 3 * Math.max(1, activeCharacters(state).length) + choice.moralDelta * 4 + (choice.healthDelta ?? 0) * 0.8;
  for (const [id, q] of Object.entries(choice.rewardItems ?? {}) as [ItemId, number][]) v += itemWorth(state, id) * q;
  for (const [id, q] of Object.entries(choice.costItems ?? {}) as [ItemId, number][]) v -= itemWorth(state, id) * q;
  for (const [id, q] of Object.entries(choice.takeItems ?? {}) as [ItemId, number][])
    v -= itemWorth(state, id) * Math.min(q, count(state.inventory, id));
  return v;
}
