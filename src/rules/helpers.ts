import { MASTERY, skillRank } from './mastery';
import { gearReadiness, threatModifiers } from './nightThreat';
import { difficultyOf, difficultyProfile, lateSiegeFactor } from './difficulty';
import { formatTemp, roomClimate, routeOpenTo } from './climate';
import { homeRaidModifier, initialDistricts, planRoute, territoryRiskFactor, type RoutePlan } from './territory';
import { initialRivals } from './rivals';
import { WEATHER_LABELS, heatStock, weatherOn } from './scarcity';
import { defensePower, homeSnapshot, previewRaid, raidStealCapacity, typicalRaiders } from './raid';
import { ARCHETYPES, ARMORS, CREW_MAX, DOCTRINES, ITEMS, ITEM_ROLES, NIGHT_SCOPE_RISK, POWER, SALVAGE, LEVEL_XP, MARKET, NIGHT_STANCE, PVP_RAID, SCARCITY, WEAPONS, WEAPON_IDS, LOCATIONS, LOCATION_IDS, NIGHT_MISSIONS, RAID, RECIPES_BY_ID, STRUCTURES, SURVIVAL, TRAITS } from './content';
import type {
  Abundance,
  ArchetypeId,
  Character,
  DoctrineLevel,
  GameState,
  Inventory,
  ItemId,
  LocationId,
  NightMission,
  PowerSwitchId,
  ShelterDoctrineId,
  Stance,
  StructureId,
  WeaponAllocation,
  WeaponChoice,
} from './types';

export interface DoctrineBonuses {
  doctrine?: ShelterDoctrineId;
  level: DoctrineLevel;
  combatMult: number;
  defenseMult: number;
  carryBonus: number;
  tradeDiscount: number;
  craftMult: number;
  powerMult: number;
  stealthBonus: number;
  breachBonus: number;
  dividendBonus: number;
}

export function doctrineBonus(
  state?: Pick<GameState, 'doctrine' | 'doctrineLevel'> | null,
): DoctrineBonuses {
  const doc = state?.doctrine ? DOCTRINES[state.doctrine] : undefined;
  const level: DoctrineLevel = (state?.doctrineLevel ?? 1) as DoctrineLevel;
  const idx = Math.max(0, Math.min(2, level - 1));
  if (!doc) {
    return {
      level: 1,
      combatMult: 1,
      defenseMult: 1,
      carryBonus: 0,
      tradeDiscount: 0,
      craftMult: 1,
      powerMult: 1,
      stealthBonus: 0,
      breachBonus: 0,
      dividendBonus: 0,
    };
  }
  return {
    doctrine: doc.id,
    level,
    combatMult: doc.combatMult[idx]!,
    defenseMult: doc.defenseMult[idx]!,
    carryBonus: doc.carryBonus[idx]!,
    tradeDiscount: doc.tradeDiscount[idx]!,
    craftMult: doc.craftMult[idx]!,
    powerMult: doc.powerMult[idx]!,
    stealthBonus: doc.stealthBonus[idx]!,
    breachBonus: doc.id === 'military' && level >= 3 ? 1.0 : 0,
    dividendBonus: doc.id === 'trade' ? (level === 3 ? 2 : level === 2 ? 1 : 0) : 0,
  };
}

export function count(inv: Inventory, item: ItemId): number {
  return inv[item] ?? 0;
}

export function totalUnits(inv: Inventory): number {
  return Object.values(inv).reduce((sum, n) => sum + (n ?? 0), 0);
}

export function activeCharacters(state: GameState): Character[] {
  return state.characters.filter((c) => c.status === 'active');
}

export function isBroken(c: Character): boolean {
  return c.morale <= 12;
}

export function hasActiveArchetype(state: GameState, archetype: ArchetypeId): boolean {
  return state.characters.some((c) => c.status === 'active' && c.archetype === archetype);
}

export function levelForXp(xp: number): number {
  let lvl = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]!) {
      lvl = i + 1;
    }
  }
  return lvl;
}

export function nextLevelXp(xp: number): number | null {
  const lvl = levelForXp(xp);
  return LEVEL_XP[lvl] ?? null;
}

export function maxCharacters(xp: number): number {
  return Math.min(CREW_MAX, 1 + levelForXp(xp));
}

export function isWinter(state: GameState): boolean {
  return state.day >= state.winterStart && state.day <= state.winterEnd;
}

export function hungerLabel(v: number): string {
  if (v < 25) return 'Tok';
  if (v < 50) return 'Aç';
  if (v < 75) return 'Çok aç';
  return 'Açlıktan bitkin';
}

export function thirstLabel(v: number): string {
  if (v < 25) return 'Susuz değil';
  if (v < 50) return 'Susamış';
  if (v < 75) return 'Çok susamış';
  return 'Susuzluktan bitkin';
}

export function fatigueLabel(v: number): string {
  if (v < 30) return 'Dinç';
  if (v < 65) return 'Yorgun';
  return 'Bitkin';
}

export function healthLabel(v: number): string {
  if (v >= 75) return 'İyi';
  if (v >= 45) return 'Zayıf';
  if (v >= 20) return 'Kötü';
  return 'Kritik';
}

export function moraleLabel(v: number): string {
  if (v >= 65) return 'İyi';
  if (v >= 40) return 'Üzgün';
  if (v >= 15) return 'Depresif';
  return 'Çökmüş';
}

export function riskLabel(risk: number): string {
  if (risk < 0.2) return 'Düşük';
  if (risk < 0.36) return 'Orta';
  if (risk < 0.5) return 'Yüksek';
  return 'Çok yüksek';
}

export function itemDurability(state: GameState, item: ItemId): number {
  return state.durability?.[item] ?? 100;
}

/** Akülerin tutabileceği en çok enerji: akü grubu yoksa elektrik birikmez. */
export function powerCapacity(state: Pick<GameState, 'structures'>): number {
  return (state.structures.batteryBank ?? 0) * POWER.batteryCapacity;
}

/** Bugünün havasında bir güneş panelinin verimi (0..1). Kar temizlendiyse yarıya (%50) kadar geri gelir. */
export function solarFactor(state: GameState): number {
  const base = POWER.solarWeather[weatherOn(state, state.day)] ?? 1;
  const cleared =
    Boolean(state.panelsClearedToday) ||
    state.characters.some((c) => c.status === 'active' && c.orders.day.kind === 'clearPanels');
  if (cleared && base < 0.5) return 0.5;
  return base;
}

/** Elektrik şebekesindeki cihazın şalteri açık mı (varsayılan: açık / true)? */
export function isPowerSwitchOn(state: Pick<GameState, 'powerSwitches'>, device: PowerSwitchId): boolean {
  return state.powerSwitches?.[device] ?? true;
}

/** Cihaz kurulu mu (gece aydınlatması sığınak tesisatında hazır), şalteri açık mı ve aküde yeterli enerji var mı? */
export function isDeviceOnline(
  state: Pick<GameState, 'structures' | 'powerStorage' | 'powerSwitches'>,
  device: PowerSwitchId,
): boolean {
  if (!isPowerSwitchOn(state, device)) return false;
  switch (device) {
    case 'nightLights':
      return state.powerStorage >= POWER.costs.nightLights;
    case 'trapAlarm':
      return (state.structures.trapAlarm ?? 0) > 0 && state.powerStorage >= POWER.costs.trapAlarm;
    case 'floodlight':
      return (state.structures.floodlight ?? 0) > 0 && state.powerStorage >= POWER.costs.floodlight;
    case 'airPurifier':
      return (state.structures.airPurifier ?? 0) > 0 && state.powerStorage >= POWER.costs.airPurifier;
    case 'cooler':
      return (state.structures.cooler ?? 0) > 0 && state.powerStorage >= POWER.costs.cooler;
    case 'radio':
      return (state.structures.radio ?? 0) > 0 && state.powerStorage >= POWER.costs.radio;
  }
}

export interface PowerDeviceStatus {
  id: PowerSwitchId;
  name: string;
  builtCount: number;
  maxCount: number;
  switchOn: boolean;
  costPerUnit: number;
  activeDrain: number;
  potentialDrain: number;
  online: boolean;
  effectSummary: string;
  offlineWarning: string;
}

export interface PowerBalanceBreakdown {
  produced: number;
  consumed: number;
  net: number;
  solar: number;
  generator: boolean;
  generatorOut: number;
  dynamoOut: number;
  engineerBonusActive: boolean;
  devices: Record<PowerSwitchId, PowerDeviceStatus>;
}

/**
 * Yakıt varsa ve akülerde jeneratörün ürettiğinin en az yarısına yer varsa jeneratör çalışır:
 * dolu aküye bidon yakılmaz.
 */
export function generatorRuns(state: GameState): boolean {
  if ((state.structures.generator ?? 0) === 0 || count(state.inventory, 'fuel') === 0) return false;
  const withoutGen = dailyPowerBalance(state, false).net;
  return state.powerStorage + withoutGen <= powerCapacity(state) - POWER.generator / 2;
}

export function dailyPowerBalance(
  state: GameState,
  withGenerator: boolean | 'auto' = 'auto',
): PowerBalanceBreakdown {
  const engineerBonusActive = hasActiveArchetype(state, 'engineer');
  const docPowerMult = doctrineBonus(state).powerMult;
  const engineerBonus = (engineerBonusActive ? 1.25 : 1) * docPowerMult;
  const rawSolar = (state.structures.solarPanel ?? 0) * POWER.solarPerPanel * solarFactor(state);
  const genActive = withGenerator === 'auto' ? generatorRuns(state) : withGenerator;
  const rawGen = genActive ? POWER.generator : 0;
  const rawDynamo = (state.structures.dynamo ?? 0) * POWER.dynamo;
  const produced = Math.round((rawSolar + rawGen + rawDynamo) * engineerBonus);
  const solar = Math.round(rawSolar * engineerBonus);
  const generatorOut = Math.round(rawGen * engineerBonus);
  const dynamoOut = Math.round(rawDynamo * engineerBonus);

  const makeDevice = (
    id: PowerSwitchId,
    name: string,
    builtCount: number,
    maxCount: number,
    costPerUnit: number,
    effectSummary: string,
    offlineWarning: string,
  ): PowerDeviceStatus => {
    const switchOn = isPowerSwitchOn(state, id);
    const potentialDrain = builtCount * costPerUnit;
    const activeDrain = builtCount > 0 && switchOn ? potentialDrain : 0;
    const online = builtCount > 0 && isDeviceOnline(state, id);
    return {
      id,
      name,
      builtCount,
      maxCount,
      switchOn,
      costPerUnit,
      activeDrain,
      potentialDrain,
      online,
      effectSummary,
      offlineWarning,
    };
  };

  const devices: Record<PowerSwitchId, PowerDeviceStatus> = {
    nightLights: makeDevice(
      'nightLights',
      'Gece İç Aydınlatması',
      1,
      1,
      POWER.costs.nightLights,
      'Bodrum tavan lambalarını besler; gece karanlık stresini ve moral düşüşünü önler. Ama pencerelerden sızan ışık sığınağı belli eder (baskın olasılığı +%4).',
      'Karanlıkta kalan ekibin gece morali düşer (−4 moral); karartılmış sığınak dışarıdan daha zor fark edilir.',
    ),
    trapAlarm: makeDevice(
      'trapAlarm',
      'Tuzak, Alarm ve Kamera Sistemi',
      state.structures.trapAlarm ?? 0,
      STRUCTURES.trapAlarm.max,
      POWER.costs.trapAlarm,
      'Gece görüş kamerası ve sensörlerle erken tespit sağlar, savunmaya +3.5 güç ekler ve saldırganı teşhis eder.',
      'Kamera ve sensörler kapanır; baskın tespit şansı ve savunma bonusu devre dışı kalır.',
    ),
    floodlight: makeDevice(
      'floodlight',
      'Çevre Projektörü & Siren',
      state.structures.floodlight ?? 0,
      STRUCTURES.floodlight.max,
      POWER.costs.floodlight,
      'Dış cepheyi aydınlatarak gece baskın riskini %-25 düşürür ve nöbetçilere +3.0 savunma verir.',
      'Dış cephe karanlıkta kalır; baskın caydırıcılığı ve projektör savunma bonusu kaybolur.',
    ),
    airPurifier: makeDevice(
      'airPurifier',
      'Hava Filtresi & Buhar Apareyi',
      state.structures.airPurifier ?? 0,
      STRUCTURES.airPurifier.max,
      POWER.costs.airPurifier,
      'Soba dumanı ve astım krizlerini önler, soğuk odada hastalık riskini yarıya indirir ve revir iyileşmesini hızlandırır.',
      'Filtre durur; duman, nem ve solunum hastalığı riski yükselir.',
    ),
    cooler: makeDevice(
      'cooler',
      'Yalıtımlı Erzak Dolabı',
      state.structures.cooler ?? 0,
      STRUCTURES.cooler.max,
      POWER.costs.cooler,
      'Taze yiyeceklerin gece bozulma riskini %75 azaltır ve yemeklerin doyuruculuğunu +%25 artırır.',
      'Soğutucu durur; yemekler rutubette hızla bozulur ve taze besin bonusu kaybolur.',
    ),
    radio: makeDevice(
      'radio',
      'Telsiz İstasyonu',
      state.structures.radio ?? 0,
      STRUCTURES.radio.max,
      POWER.costs.radio,
      'Şehir frekanslarını tarar, sisli mahalleleri ve erzak yoğunluğunu haritaya işler, fraksiyon istihbaratı açar.',
      'Telsiz sessizleşir; gündüz frekans taraması ve istihbarat yayını yapılamaz.',
    ),
  };

  const consumed = Object.values(devices).reduce((sum, d) => sum + d.activeDrain, 0);

  return {
    produced,
    consumed,
    net: produced - consumed,
    solar,
    generator: genActive,
    generatorOut,
    dynamoOut,
    engineerBonusActive,
    devices,
  };
}

export function isBridgeAccessible(state: GameState, locationId: LocationId): boolean {
  const def = LOCATIONS[locationId];
  if (!def.acrossBridge) return true;
  if (state.bridgeRepaired) return true;
  if (state.factions?.military?.reputation >= 25 || state.factions?.gang?.reputation >= 25) return true;
  if (count(state.inventory, 'shovel') > 0 && count(state.inventory, 'crowbar') > 0) return true;
  return false;
}

/** Bölge haritada mı (sis tamamen kalkmasa da yeri biliniyor mu)? */
export function isLocationKnown(state: GameState, locationId: LocationId): boolean {
  const fog = state.districts?.[LOCATIONS[locationId].district]?.fog;
  return fog === undefined || fog !== 'hidden';
}

export function isLocationScouted(state: GameState, locationId: LocationId): boolean {
  const fog = state.districts?.[LOCATIONS[locationId].district]?.fog;
  return fog === undefined || fog === 'scouted';
}

/**
 * Bu gece keşfe gönderilebilir mi: haritada biliniyor ve köprü engeli yok.
 * Gözcü yük taşımadığı için yıkık köprünün molozları üzerinden tek başına geçebilir.
 */
export function canTargetLocation(state: GameState, locationId: LocationId, mission: NightMission = 'search'): boolean {
  return (
    isLocationKnown(state, locationId) &&
    (mission === 'scout' || isBridgeAccessible(state, locationId)) &&
    routeOpenTo(state, locationId)
  );
}

export interface BackpackSlotBreakdown {
  baseSlots: number;
  traitBonus: number;
  packBonus: number;
  toolBonus: number;
  /** Keşif ustalığından gelen ek yer. */
  masteryBonus: number;
  penaltySlots: number;
  totalSlots: number;
  maxPotentialSlots: number;
}

/** Açlıktan bitkin mi (üst üste günlerce orta açlıkta kalmış)? */
export function isWeak(c: Pick<Character, 'weakDays'>): boolean {
  return (c.weakDays ?? 0) >= SURVIVAL.weakness.days;
}

export function backpackSlotBreakdown(c: Character, state?: GameState): BackpackSlotBreakdown {
  const arch = ARCHETYPES[c.archetype];
  const baseSlots = arch.baseBackpackSlots - SURVIVAL.carryTrim;
  const traitBonus = c.traits.includes('strongBack') ? 2 : 0;
  const hasPack =
    c.equipment?.pack === 'tacticalPack' && (!state || count(state.inventory, 'tacticalPack') > 0);
  const packBonus = hasPack ? 3 : 0;

  let toolBonus = 0;
  if (c.equipment?.tool === 'shovel' || c.equipment?.tool === 'crowbar') toolBonus += 1;
  if (c.equipment?.tool === 'flashlight') toolBonus += 1;
  if (state && c.equipment?.tool && c.equipment.tool !== 'none') {
    if (itemDurability(state, c.equipment.tool) <= 15) toolBonus = Math.max(0, toolBonus - 1);
  }

  let penaltySlots = 0;
  if (c.fatigue >= 70) penaltySlots += 1;
  if (c.hunger >= 75) penaltySlots += 1;
  if (c.thirst >= 75) penaltySlots += 1;
  if (c.wound >= 2) penaltySlots += 2;
  else if (c.wound === 1) penaltySlots += 1;
  if (isWeak(c)) penaltySlots += SURVIVAL.weakness.slots;

  const masteryBonus = MASTERY.scoutSlots[skillRank(c, 'scout')] ?? 0;
  const docCarry = doctrineBonus(state).carryBonus;
  const maxPotentialSlots = baseSlots + traitBonus + packBonus + toolBonus + masteryBonus + docCarry;
  const totalSlots = Math.max(4, maxPotentialSlots - penaltySlots);

  return {
    baseSlots,
    traitBonus,
    packBonus,
    toolBonus,
    masteryBonus,
    penaltySlots,
    totalSlots,
    maxPotentialSlots,
  };
}

export function carryCapacity(c: Character, state?: GameState): number {
  return backpackSlotBreakdown(c, state).totalSlots;
}

export interface CharacterPowerBreakdown {
  basePower10: number;
  equippedPower10: number;
  weaponBonus: number;
  armorBonus: number;
  traitBonus: number;
  penalty: number;
  combatScore: number;
}

export function characterPowerBreakdown(
  c: Character,
  weapon: WeaponChoice,
  hasAmmo: boolean,
  state?: GameState,
): CharacterPowerBreakdown {
  const arch = ARCHETYPES[c.archetype];
  const basePower10 = arch.basePower;

  let traitBonus = 0;
  if (c.traits.includes('brave')) traitBonus += 1.0;
  if (c.traits.includes('strongBack')) traitBonus += 0.5;
  if (c.traits.includes('coward')) traitBonus -= 0.8;

  const weaponBonus = weaponPower(weapon, hasAmmo, state);
  const armor = c.equipment?.armor;
  const armorBonus = armor && armor !== 'none' ? (ARMORS[armor]?.power ?? 0) : 0;

  let penalty = 0;
  // Gece dışarı çıkan yaralı, depoda ağrı kesici varsa onu alır: yara cezası yarıya iner.
  const outside = c.orders?.night.kind === 'scavenge' || c.orders?.night.kind === 'raidPlayer';
  const numbed = c.wound > 0 && outside && (state?.inventory.painkillers ?? 0) > 0 ? ITEM_ROLES.painkillerWoundMult : 1;
  if (c.wound === 1) penalty += 0.7 * numbed;
  if (c.wound >= 2) penalty += 1.6 * numbed;
  if (c.fatigue >= 75) penalty += 0.7;
  if (c.hunger >= 75) penalty += 0.6;
  if (c.thirst >= 75) penalty += 0.8;
  if (isWeak(c)) penalty += SURVIVAL.weakness.power;

  const docCombatMult = doctrineBonus(state).combatMult;
  const equippedPower10 = Math.max(1.0, Number(((basePower10 + traitBonus + weaponBonus + armorBonus - penalty) * docCombatMult).toFixed(1)));
  const combatScore = Math.max(
    0.8,
    Number(((1.5 + arch.combatBonus + traitBonus * 0.8 + weaponBonus + armorBonus - penalty * 0.8) * docCombatMult).toFixed(1)),
  );

  return {
    basePower10,
    equippedPower10,
    weaponBonus: Number(weaponBonus.toFixed(1)),
    armorBonus: Number(armorBonus.toFixed(1)),
    traitBonus: Number(traitBonus.toFixed(1)),
    penalty: Number(penalty.toFixed(1)),
    combatScore,
  };
}

export function combatPower(c: Character, weapon: WeaponChoice, hasAmmo: boolean, state?: GameState): number {
  return characterPowerBreakdown(c, weapon, hasAmmo, state).combatScore;
}

/** Silahın savaş gücüne katkısı (cephane ve atölye modifikasyonu dahil). */
export function weaponPower(weapon: WeaponChoice, hasAmmo: boolean, state?: Pick<GameState, 'weaponUpgrades'>): number {
  if (weapon === 'none') return 0;
  const w = WEAPONS[weapon];
  const loaded = !w.ammo || hasAmmo;
  let p = loaded ? w.power : w.dryPower;
  const upgraded = state?.weaponUpgrades?.[weapon as 'knife' | 'pistol' | 'rifle'];
  if (loaded && upgraded && w.upgrade) p += w.upgrade;
  return p;
}

/** Giyilen zırhın hasar çarpanı (zırh yoksa 1). */
export function armorMitigationOf(c: Pick<Character, 'equipment'>): number {
  const a = c.equipment?.armor;
  return a && a !== 'none' ? (ARMORS[a]?.mitigation ?? 1) : 1;
}

/** Silahın cephanesi (yoksa undefined). */
export function ammoOf(weapon: WeaponChoice): ItemId | undefined {
  return weapon === 'none' ? undefined : WEAPONS[weapon].ammo;
}

/**
 * Gece silah dağıtımı: önce dışarı çıkanlar istedikleri silahı (yoksa bir alt kademesini) alır,
 * kalan silahlar evdekilere en güçlüden başlayarak (önce nöbetçilere) dağıtılır.
 */
export function allocateWeapons(state: GameState): WeaponAllocation {
  const left: Partial<Record<ItemId, number>> = {};
  for (const w of WEAPON_IDS) left[w] = count(state.inventory, w);
  for (const a of ['ammo', 'bolts', 'shells'] as const) left[a] = count(state.inventory, a);
  const take = (id: ItemId): boolean => {
    if ((left[id] ?? 0) <= 0) return false;
    left[id] = (left[id] ?? 0) - 1;
    return true;
  };

  const scavengers: WeaponAllocation['scavengers'] = {};
  const defenders: WeaponAllocation['defenders'] = {};

  const active = activeCharacters(state);

  for (const c of active) {
    if ((c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer') && !isBroken(c)) {
      const wanted = c.orders.night.weapon;
      let chosen: WeaponChoice = 'none';
      let usedAmmo = false;
      if (wanted !== 'none') {
        // İstenen silah yoksa sırayla daha zayıf olanlara düşülür.
        const fallbacks = WEAPON_IDS.filter((w) => WEAPONS[w].rank <= (WEAPONS[wanted]?.rank ?? 0));
        for (const w of fallbacks) {
          if (take(w)) {
            chosen = w;
            const ammo = WEAPONS[w].ammo;
            if (ammo) usedAmmo = take(ammo);
            break;
          }
        }
      }
      scavengers[c.id] = { weapon: chosen, hasAmmo: usedAmmo };
    }
  }

  const homeChars = active
    .filter((c) => !(c.id in scavengers))
    .sort((a, b) => {
      const aGuard = a.orders.night.kind === 'guard' ? 0 : 1;
      const bGuard = b.orders.night.kind === 'guard' ? 0 : 1;
      return aGuard - bGuard;
    });

  for (const c of homeChars) {
    // Evde: cephanesi olan en güçlü silah; yoksa cephanesiz kullanılabilenlerin en iyisi.
    let best: { w: WeaponChoice; ammo: boolean; p: number } = { w: 'none', ammo: false, p: 0 };
    for (const w of WEAPON_IDS) {
      if ((left[w] ?? 0) <= 0) continue;
      const ammo = WEAPONS[w].ammo;
      const hasAmmo = !ammo || (left[ammo] ?? 0) > 0;
      const p = weaponPower(w, hasAmmo, state) * WEAPONS[w].homeMult;
      if (p > best.p) best = { w, ammo: Boolean(ammo) && hasAmmo, p };
    }
    if (best.w !== 'none') {
      take(best.w);
      const ammo = WEAPONS[best.w].ammo;
      if (best.ammo && ammo) take(ammo);
    }
    defenders[c.id] = { weapon: best.w, hasAmmo: best.ammo };
  }

  return {
    scavengers,
    defenders,
    remainingKnives: left.knife ?? 0,
    remainingPistols: left.pistol ?? 0,
    remainingRifles: left.rifle ?? 0,
    remainingAmmo: left.ammo ?? 0,
  };
}

/**
 * Evdeki savunma: nöbetçiler, uyuyanlar ve sabit savunma. total, baskın fark edildiğinde
 * (herkes uyanıkken) karşı koyabilecek güçtür; ayrıntı src/rules/raid.ts.
 */
export function homeDefense(
  state: GameState,
  alloc: WeaponAllocation,
): { total: number; guards: Character[]; sleepers: Character[] } {
  const active = activeCharacters(state);
  const guards = active.filter((c) => !(c.id in alloc.scavengers) && c.orders.night.kind === 'guard' && !isBroken(c));
  const sleepers = active.filter((c) => !(c.id in alloc.scavengers) && !guards.some((g) => g.id === c.id));
  const snap = homeSnapshot(state, alloc);
  const total = defensePower(snap, true) + Math.min(snap.molotov, snap.defenders.length) * RAID.molotov.defense;
  return { total, guards, sleepers };
}

/**
 * Sığınağı göze batıran şeylerin baskın olasılığına katkısı: sıcak yanan sobanın dumanı ve
 * dolu kiler söylentisi. Ayrıntı: exposureReasons.
 */
export function exposureRaidBonus(state: GameState): number {
  return exposureReasons(state).reduce((sum, r) => sum + r.add, 0);
}

export function exposureReasons(state: GameState): { label: string; add: number }[] {
  const E = SCARCITY.exposure;
  const out: { label: string; add: number }[] = [];
  if ((state.heaterMode ?? 'save') === 'warm' && (state.structures.heater ?? 0) > 0) {
    out.push({ label: 'Bacadan duman görünüyor (soba sıcakta)', add: E.smoke });
  }
  if (isPowerSwitchOn(state, 'nightLights') && state.powerStorage > 0) {
    out.push({ label: 'Pencerelerden ışık sızıyor (iç aydınlatma açık)', add: E.lights });
  }
  const crew = Math.max(1, activeCharacters(state).length);
  const goods = (['meal', 'canned', 'rawFood', 'vegetables', 'bandage', 'meds', 'antibiotics', 'sterileKit'] as const).reduce(
    (sum, id) => sum + count(state.inventory, id),
    0,
  );
  if (goods > crew * E.hoardPerPerson) out.push({ label: 'Kilerin dolu olduğu söyleniyor', add: E.hoard });
  return out;
}

export function raidChance(state: GameState, nobodyHome: boolean): number {
  const profile = difficultyProfile(state);
  if (state.day <= profile.raidGraceDays) return 0;
  if ((state.raidShieldUntil ?? 0) >= state.day) return 0;
  const late = lateSiegeFactor(state.day, state.seasonLength ?? 45);
  let base =
    (0.16 + Math.min(0.32, (state.day - profile.raidGraceDays) * 0.0095) + late * profile.lateRaidBoost) *
    profile.raidChanceMult;
  const barricades = state.structures.barricade ?? 0;
  const alarmUnits = state.structures.trapAlarm ?? 0;
  const alarmOnline = isDeviceOnline(state, 'trapAlarm');
  const effectiveAlarms = alarmUnits * (alarmOnline ? 1 : 0.35);
  const floodlightActive = isDeviceOnline(state, 'floodlight');
  base -= barricades * 0.03 + effectiveAlarms * 0.04;
  if (floodlightActive) base *= 0.78;
  if (state.factions?.gang?.reputation >= 20) base -= 0.06;
  base += homeRaidModifier(state) + exposureRaidBonus(state);
  if (nobodyHome) base += 0.25;
  return Math.max(0.05, Math.min(0.78, base));
}

export interface ScavengeSimulationResult {
  backpackSlots: number;
  toolBonusSlots: number;
  effectiveSlots: number;
  expectedLootMin: number;
  expectedLootMax: number;
  charPower10: number;
  combatScore: number;
  enemyThreatScore: number;
  encounterRiskPct: number;
  stealthSuccessPct: number;
  combatWinPct: number;
  injuryRiskPct: number;
  overallSuccessPct: number;
  hasRecommendedTool: boolean;
  routeRiskPct: number;
  route: RoutePlan;
  mission: NightMission;
  /** Gözcü notları geçerli mi (yalnızca arama için). */
  intel: boolean;
  /** Aynı mekâna aynı görevle giden ekip arkadaşı sayısı. */
  partners: number;
  /** Gece tehdidi (1–5) ve önerilen donanıma uygunluk. */
  threatLevel: number;
  weaponOk: boolean;
  armorOk: boolean;
  needWeapon: string | null;
  needArmor: string | null;
}

export function simulateScavenge(
  state: GameState,
  c: Character,
  locationId: LocationId,
  stanceIn: Stance,
  weapon: WeaponChoice,
  mission: NightMission = 'search',
): ScavengeSimulationResult {
  const locDef = LOCATIONS[locationId];
  const stance: Stance = mission === 'scout' ? 'cautious' : stanceIn;
  const hasAmmo = count(state.inventory, 'ammo') > 0;
  const slots = backpackSlotBreakdown(c, state);
  const hasRecommendedTool = Boolean(locDef.recommendedTool && c.equipment.tool === locDef.recommendedTool);
  const loc = state.locations.find((l) => l.id === locationId);
  const intel = mission === 'search' && (loc?.intelUntil ?? -1) >= state.day;
  const toolBonusSlots = hasRecommendedTool ? 2 : 0;
  const effectiveSlots = slots.totalSlots + toolBonusSlots + (intel ? NIGHT_MISSIONS.intel.capBonus : 0);
  const partners = state.characters.filter(
    (o) =>
      o.id !== c.id &&
      o.status === 'active' &&
      o.orders.night.kind === 'scavenge' &&
      o.orders.night.locationId === locationId &&
      (o.orders.night.mission ?? 'search') === mission,
  ).length;

  const looting = mission === 'search';
  const expectedLootMin = !looting ? 0 : stance === 'aggressive' ? Math.min(effectiveSlots, 5) : Math.min(effectiveSlots, 3);
  // Tehlikeyle karşılaşmazsa çanta dolu döner.
  const expectedLootMax = !looting ? 0 : effectiveSlots;

  const pwr = characterPowerBreakdown(c, weapon, hasAmmo, state);
  const frontRisk = Math.max(locDef.risk, NIGHT_MISSIONS.support.minRisk);
  const tm = threatModifiers(state.day, c, weapon);
  const readiness = gearReadiness(state.day, c, weapon);
  const enemyThreatScore = Number(((mission === 'support' ? 2.7 + frontRisk * 5 : 2.2 + locDef.risk * 5) + tm.enemy).toFixed(1));

  let encounterRisk = mission === 'support' ? frontRisk * NIGHT_MISSIONS.support.riskMult : locDef.risk;
  if (c.traits.includes('silentStep') || c.archetype === 'student') encounterRisk *= 0.7;
  if (c.equipment.tool === 'flashlight') encounterRisk *= 0.85;
  if (c.equipment.tool === 'nightScope') encounterRisk *= NIGHT_SCOPE_RISK;
  if (c.archetype === 'journalist') encounterRisk *= 1.15;
  encounterRisk *= MASTERY.scoutRisk[skillRank(c, 'scout')] ?? 1;
  if (state.cityEvents?.some((e) => e.kind === 'sniperCurfew')) encounterRisk *= 1.25;
  if (state.cityEvents?.some((e) => e.kind === 'shelling')) encounterRisk *= SCARCITY.shelling.encounterMult;
  if (stance === 'aggressive') encounterRisk *= 1.35;
  if (stance === 'cautious') encounterRisk *= 0.75;
  if (mission === 'scout') encounterRisk *= NIGHT_MISSIONS.scout.riskMult;
  if (intel) encounterRisk *= NIGHT_MISSIONS.intel.riskMult;
  if (partners > 0) encounterRisk *= NIGHT_MISSIONS.pair.riskMult;
  encounterRisk *= territoryRiskFactor(state, locationId);
  encounterRisk *= tm.risk;
  encounterRisk = Math.max(0.04, Math.min(0.92, encounterRisk));
  const route = planRoute(state, locationId);

  const encounterRiskPct = Math.round(encounterRisk * 100);
  const stealthSuccessPct = 100 - encounterRiskPct;

  const partnerPower = Math.min(NIGHT_MISSIONS.pair.maxPowerBonus, partners * NIGHT_MISSIONS.pair.powerPerPartner);
  const powerDiff = pwr.combatScore + partnerPower + 0.7 - enemyThreatScore;
  const rawWin = 0.55 + powerDiff * 0.14;
  const combatWinPct = Math.round(Math.max(0.12, Math.min(0.96, rawWin)) * 100);

  const escapeChance =
    (c.archetype === 'athlete' ? 0.85 : 0.68) + (partners > 0 ? NIGHT_MISSIONS.pair.escapeBonus : 0) - tm.escape;
  const injuryGivenEncounter =
    mission === 'support'
      ? 1 - (combatWinPct / 100) * 0.75
      : locDef.hostility === 'safe' || locDef.hostility === 'vulnerable'
        ? 0.45
        : stance === 'cautious'
          ? 1 - escapeChance
          : 1 - (combatWinPct / 100) * 0.75;
  const injuryRiskPct = Math.round(Math.max(4, Math.min(88, encounterRisk * injuryGivenEncounter * 100)));
  const routeRiskPct = Math.round(
    route.danger * (mission === 'scout' ? NIGHT_MISSIONS.scout.routeDangerMult : 1) * (weapon === 'none' ? NIGHT_MISSIONS.unarmed.roadMult : 1) * 100,
  );
  const overallSuccessPct = Math.round(Math.max(15, Math.min(98, 100 - injuryRiskPct * 0.85 - routeRiskPct * 0.5)));

  return {
    backpackSlots: slots.totalSlots,
    toolBonusSlots,
    effectiveSlots,
    expectedLootMin,
    expectedLootMax,
    charPower10: pwr.equippedPower10,
    combatScore: pwr.combatScore,
    enemyThreatScore,
    encounterRiskPct,
    stealthSuccessPct,
    combatWinPct,
    injuryRiskPct,
    overallSuccessPct,
    hasRecommendedTool,
    routeRiskPct,
    route,
    mission,
    intel,
    partners,
    threatLevel: readiness.threat.level,
    weaponOk: readiness.weaponOk,
    armorOk: readiness.armorOk,
    needWeapon: readiness.needWeapon,
    needArmor: readiness.needArmor,
  };
}

export interface NightDefenseSimulation {
  defenseScore: number;
  threatMin: number;
  threatMax: number;
  raidChancePct: number;
  repelSuccessPct: number;
  guardCount: number;
  sleeperCount: number;
  floodlightOnline: boolean;
  alarmOnline: boolean;
  /** Kapı + barikat dayanıklılığı. */
  entry: number;
  /** Ortalama yağmacının kapıyı kırma gücü. */
  raiderBreach: number;
  /** Ortalama yağmacının fark edilme olasılığı. */
  detectPct: number;
  /** Zulada saklanan pay (%). */
  hiddenPct: number;
  /** Yağmacıların savunmasız bir sığınaktan taşıyabileceği ham eşya kapasitesi. */
  raiderMaxCarry: number;
  /** Mevcut savunma puanı ile olası bir baskında çalınabilecek azami eşya adedi (tam savunmada 0). */
  expectedMaxStolen: number;
  /** Savunma puanı sayesinde yağmacıların taşıyamadığı/kurtarılan eşya adedi. */
  savedByDefense: number;
  /** Savunma puanının soygun kaybını azaltma yüzdesi (%0..%100). */
  stealReductionPct: number;
}

export function simulateNightDefense(state: GameState): NightDefenseSimulation {
  const alloc = allocateWeapons(state);
  const def = homeDefense(state, alloc);
  const nobodyHome = def.guards.length + def.sleepers.length === 0;
  const rChancePct = Math.round(raidChance(state, nobodyHome) * 100);
  const profile = difficultyProfile(state);
  const snap = homeSnapshot(state, alloc);
  const raiders = typicalRaiders(state.day, profile.id);
  const preview = previewRaid(raiders, snap);
  const attack = raiders.fighters.reduce((s, f) => s + f.power, 0);
  const repelSuccessPct = state.day <= profile.raidGraceDays ? 100 : Math.max(2, Math.min(98, 100 - preview.winPct));
  const stealInfo = raidStealCapacity(preview.capacity, def.total, preview.entry);

  return {
    defenseScore: Number(def.total.toFixed(1)),
    threatMin: Number((attack * 0.7).toFixed(1)),
    threatMax: Number((attack * 1.35).toFixed(1)),
    raidChancePct: rChancePct,
    repelSuccessPct,
    guardCount: def.guards.length,
    sleeperCount: def.sleepers.length,
    floodlightOnline: snap.floodlight,
    alarmOnline: snap.alarmOnline,
    entry: preview.entry,
    raiderBreach: preview.breach,
    detectPct: preview.detectPct,
    hiddenPct: Math.round(RAID.hiddenShare[snap.hiddenStash]! * 100),
    raiderMaxCarry: preview.capacity,
    expectedMaxStolen: preview.blocked ? 0 : stealInfo.capacity,
    savedByDefense: preview.blocked ? preview.capacity : stealInfo.savedByDefense,
    stealReductionPct: preview.blocked ? 100 : stealInfo.reductionPct,
  };
}

export interface StrategicResourceRates {
  totalFood: number;
  foodDailyUse: number;
  foodDaysRemaining: number;
  cleanWater: number;
  waterDailyNet: number;
  wood: number;
  woodNightlyUse: number;
  powerStorage: number;
  powerDailyNet: number;
  tempCelsius: number;
  weatherSummary: string;
  daysUntilWinter: number;
}

/**
 * Grubun günlük ortalama yiyecek tüketimi (porsiyon): doyurucu tayında her gün birer porsiyon,
 * ölçülü ve kısıntıda açlık artışının ortalama porsiyona (konserve) oranı kadar.
 */
export function dailyFoodUse(state: GameState): number {
  const policy = state.rationPolicy ?? 'measured';
  const R = SURVIVAL.rations[policy];
  const H = SURVIVAL.hunger;
  const portion = ITEMS.canned.nutrition ?? 35;
  let use = 0;
  for (const c of activeCharacters(state)) {
    if (c.orders.eat === 'none') continue;
    const gain = c.archetype === 'athlete' ? H.athleteGain : c.archetype === 'retiree' ? H.retireeGain : H.dailyGain;
    if (c.orders.eat !== 'auto') use += 1;
    else if (policy === 'generous') use += 1;
    else use += Math.min(1, (gain * R.hungerGainMult) / portion);
  }
  return Math.round(use * 10) / 10;
}

export function strategicResourceRates(state: GameState): StrategicResourceRates {
  const active = activeCharacters(state);
  const totalFood =
    count(state.inventory, 'meal') +
    count(state.inventory, 'canned') +
    count(state.inventory, 'vegetables') +
    count(state.inventory, 'rawFood');
  const foodDailyUse = dailyFoodUse(state);
  const foodDaysRemaining = foodDailyUse > 0 ? Math.floor(totalFood / foodDailyUse) : 99;

  const cleanWater = count(state.inventory, 'cleanWater');
  const distillerPassive = (state.structures.distiller ?? 0) * 2;
  const waterPerPerson = SURVIVAL.thirst.dailyGain / SURVIVAL.thirst.cleanWaterRelief;
  const waterDailyNet = distillerPassive - Math.max(1, Math.ceil(active.length * waterPerPerson));

  const wood = heatStock(state.inventory);
  const room = roomClimate(state);
  const woodNightlyUse = room.need;

  const pBal = dailyPowerBalance(state);
  const daysUntilWinter = Math.max(0, state.winterStart - state.day);

  const tempCelsius = room.outdoor;
  const weatherSummary = `${WEATHER_LABELS[weatherOn(state, state.day)]} · dışarısı ${formatTemp(room.outdoor)}, bodrum ${formatTemp(room.temp)}`;

  return {
    totalFood,
    foodDailyUse,
    foodDaysRemaining,
    cleanWater,
    waterDailyNet,
    wood,
    woodNightlyUse,
    powerStorage: state.powerStorage,
    powerDailyNet: pBal.net,
    tempCelsius,
    weatherSummary,
    daysUntilWinter,
  };
}

export function normalizeCharacterIdentity(c: Character): Character {
  const arch = ARCHETYPES[c.archetype];
  if (!arch) return c;
  return {
    ...c,
    name: arch.canonicalName,
    age: arch.canonicalAge,
    backstory: arch.canonicalBackstory,
    equipment: {
      weapon: c.equipment?.weapon ?? 'none',
      armor: c.equipment?.armor ?? 'none',
      tool: c.equipment?.tool ?? 'none',
      pack: c.equipment?.pack ?? 'none',
      upgradedWeapon: c.equipment?.upgradedWeapon,
    },
  };
}

export function normalizeGameState(state: GameState): GameState {
  const seenArchetypes = new Set<ArchetypeId>();
  const allArchs = Object.keys(ARCHETYPES) as ArchetypeId[];

  const characters = state.characters.map((c) => {
    let arch = c.archetype;
    if (seenArchetypes.has(arch)) {
      const replacement = allArchs.find((a) => !seenArchetypes.has(a));
      if (replacement) arch = replacement;
    }
    seenArchetypes.add(arch);
    return normalizeCharacterIdentity({ ...c, archetype: arch, thirst: c.thirst ?? 20 });
  });

  let pendingNewcomer = state.pendingNewcomer;
  if (pendingNewcomer) {
    let nArch = pendingNewcomer.archetype;
    if (seenArchetypes.has(nArch)) {
      const unused = allArchs.find((a) => !seenArchetypes.has(a));
      if (unused) nArch = unused;
    }
    const archDef = ARCHETYPES[nArch];
    pendingNewcomer = {
      ...pendingNewcomer,
      archetype: nArch,
      name: archDef.canonicalName,
      age: archDef.canonicalAge,
      backstory: archDef.canonicalBackstory,
    };
  }

  // Uyku yerlerinden önceki kayıtlar: bodrumun baştan beri olan çekyatı ve masası eklenir.
  let structures =
    state.structures.sofa === undefined && state.structures.tableChairs === undefined
      ? { ...state.structures, sofa: 1, tableChairs: 1 }
      : state.structures;
  // Akü grubundan önceki kayıtlar: eski 100'lük depo iki akü grubuna denk gelir.
  if (structures.batteryBank === undefined) structures = { ...structures, batteryBank: 2 };
  const maxPowerStorage = powerCapacity({ structures });
  // Yeni mekânlar eski kayıtlara dolu stokla eklenir.
  const missing = LOCATION_IDS.filter((id) => !state.locations.some((l) => l.id === id));
  const locations =
    missing.length === 0
      ? state.locations
      : [
          ...state.locations,
          ...missing.map((id) => ({
            id,
            stock: { ...LOCATIONS[id].stock },
            lastSeenAbundance: null,
            lastVisitDay: null,
            bridgeCleared: !LOCATIONS[id].acrossBridge,
          })),
        ];

  return {
    ...state,
    difficulty: difficultyOf(state),
    locations,
    characters,
    pendingNewcomer,
    structures,
    maxPowerStorage,
    powerStorage: Math.min(state.powerStorage, maxPowerStorage),
    districts: state.districts ?? initialDistricts(),
    memories: state.memories ?? [],
    seenDilemmas: state.seenDilemmas ?? [],
    offensives: state.offensives ?? [],
    factionRequests: state.factionRequests ?? [],
    raidShieldUntil: state.raidShieldUntil ?? 0,
    structureLevels: state.structureLevels ?? {},
    blueprints: state.blueprints ?? [],
    rivals: state.rivals ?? initialRivals(),
  };
}

export function sellPrice(state: GameState, item: ItemId): number {
  let price = ITEMS[item].baseValue;
  if (hasActiveArchetype(state, 'engineer') && (item === 'electronics' || item === 'battery' || item === 'powerbank')) {
    price *= 2;
  }
  if (hasActiveArchetype(state, 'merchant')) {
    price = Math.ceil(price * 1.25);
  }
  const traderRep = state.factions?.trader?.reputation ?? 0;
  if (traderRep >= 25) {
    price = Math.ceil(price * 1.15);
  }
  const docTrade = doctrineBonus(state).tradeDiscount;
  if (docTrade > 0) {
    price = Math.ceil(price * (1 + docTrade * 0.6));
  }
  if (state.sharedCity) {
    // Ortak şehirde satış fiyatı da piyasayla oynar; tüccar sattığının en çok sellMargin katını öder.
    price = Math.ceil(price * marketMult(state, item));
    return Math.max(1, Math.min(price, Math.floor(buyPrice(state, item) * MARKET.sellMargin)));
  }
  // Tüccar hiçbir eşyayı sattığından pahalıya almaz (al-sat döngüsüyle sonsuz kredi olmasın).
  return Math.max(1, Math.min(price, buyPrice(state, item) - 1));
}

/** Kuşatma uzadıkça kara borsa fiyatlarının çarpanı (1 = savaş başı). */
/** Saklanabilen en çok su (içme + ham): bidon/tencereler + su depoları. */
export function waterCapacity(structures: Partial<Record<StructureId, number>>): number {
  const W = SURVIVAL.waterStorage;
  return W.base + (structures.waterTank ?? 0) * W.perTank;
}

export function warInflation(day: number, difficulty: 'standard' | 'hardcore' = 'standard'): number {
  const I = SCARCITY.inflation;
  const profile = difficultyProfile(difficulty);
  return Math.min(profile.inflationMaxMult, 1 + Math.max(0, day - I.fromDay) * I.perDay * profile.inflationPerDayMult);
}

/** Ortak şehirde eşyanın piyasa katı (talep baskısı × kıtlık); tek oyunculuda 1. */
export function marketMult(state: GameState, item: ItemId): number {
  const sc = state.sharedCity;
  if (!sc) return 1;
  const M = MARKET;
  const base = Math.max(M.minMult, Math.min(M.maxMult, 1 + (sc.pressure?.[item] ?? 0)));
  const cat = ITEMS[item].category;
  const ratio = cat === 'food' ? sc.supply?.food : cat === 'medical' ? sc.supply?.medical : undefined;
  const scarcity = ratio === undefined ? 1 : 1 + M.scarcityWeight * Math.max(0, 1 - Math.min(1, ratio));
  return Math.min(M.maxMult, base * scarcity);
}

export function buyPrice(state: GameState, item: ItemId): number {
  let price = Math.ceil(
    ITEMS[item].baseValue * 1.6 * warInflation(state.day ?? 1, difficultyOf(state)) * marketMult(state, item),
  );
  if (hasActiveArchetype(state, 'merchant')) {
    price = Math.max(2, Math.floor(price * 0.8));
  }
  const traderRep = state.factions?.trader?.reputation ?? 0;
  if (traderRep >= 25) {
    price = Math.max(2, Math.floor(price * 0.85));
  }
  const docTrade = doctrineBonus(state).tradeDiscount;
  if (docTrade > 0) {
    price = Math.max(2, Math.floor(price * (1 - docTrade)));
  }
  return price;
}

/** Bu eşyanın kaç tanesi şu an ekipte takılı (söküm ve satışta ayrılır). */
export function equippedCount(state: GameState, item: ItemId): number {
  const slot = ITEMS[item]?.equippable;
  if (!slot) return 0;
  return activeCharacters(state).filter((c) => (c.equipment[slot] ?? 'none') === item).length;
}

/** Söküm yapılamıyorsa nedeni; yapılabiliyorsa null. */
export function salvageBlocker(state: GameState, item: ItemId): string | null {
  if (!SALVAGE[item]) return 'Bu eşya sökülemez';
  const have = count(state.inventory, item);
  if (have <= 0) return 'Stokta yok';
  if (have - equippedCount(state, item) <= 0) return 'Hepsi kullanımda';
  return null;
}

export function craftBlocker(state: GameState, recipeId: string): string | null {
  const recipe = RECIPES_BY_ID[recipeId];
  if (!recipe) return 'Tarif bulunamadı';

  if (recipe.requires && (state.structures[recipe.requires] ?? 0) === 0) {
    return `${STRUCTURES[recipe.requires].name} gerekli`;
  }

  if (recipe.output.kind === 'structure') {
    const sid: StructureId = recipe.output.structure;
    const built = state.structures[sid] ?? 0;
    const queued = state.craftQueue.filter(
      (q) =>
        RECIPES_BY_ID[q.recipeId]?.output.kind === 'structure' &&
        (RECIPES_BY_ID[q.recipeId]!.output as { kind: 'structure'; structure: StructureId }).structure === sid,
    ).length;
    if (built + queued >= STRUCTURES[sid].max) {
      return 'Azami sayıya ulaşıldı';
    }
  }

  for (const [id, need] of Object.entries(recipe.inputs) as [ItemId, number][]) {
    if (count(state.inventory, id) < need) {
      return `Eksik: ${ITEMS[id].name}`;
    }
  }

  return null;
}

export function computeAbundance(locationId: LocationId, stock: Partial<Record<ItemId, number>>): Abundance {
  const maxStock = LOCATIONS[locationId].stock;
  let curSum = 0;
  let maxSum = 0;
  for (const [k, v] of Object.entries(maxStock) as [ItemId, number][]) {
    maxSum += v;
    curSum += stock[k] ?? 0;
  }
  if (curSum <= 0 || maxSum <= 0) return 'empty';
  const ratio = curSum / maxSum;
  if (ratio >= 0.65) return 'rich';
  if (ratio >= 0.3) return 'medium';
  return 'scarce';
}

export function traitNameList(c: Character): string {
  return c.traits.map((t) => TRAITS[t].name).join(', ');
}

/** Baskın hedefinin adı: bot sığınak ya da (çevrimiçi şehirde) başka bir oyuncunun sığınağı. */
export function raidTargetName(state: GameState, targetId: string): string | undefined {
  return (
    (state.rivals ?? []).find((r) => r.id === targetId)?.name ??
    (state.sharedCity?.targets ?? []).find((t) => t.id === targetId)?.name
  );
}

/** Gece savunma duruşunun katları (olağan gecede hepsi 1). */
export function nightStanceMods(state: Pick<GameState, 'nightStance'>): {
  defenseMult: number;
  lootMult: number;
  homeFatigue: number;
  workMult: number;
} {
  const st = state.nightStance;
  if (!st || st === 'none') return { defenseMult: 1, lootMult: 1, homeFatigue: 0, workMult: 1 };
  const m = NIGHT_STANCE[st];
  return { defenseMult: m.defenseMult, lootMult: m.lootMult, homeFatigue: m.homeFatigue, workMult: m.workMult };
}

/**
 * Oyuncular arası baskın ganimet tavanı: çalınan toplam parça, deponun PVP_RAID.lootCapShare payını
 * (en az lootCapMin) geçemez. En çok alınan kalemden başlayarak birer birer geri bırakılır. Yerinde değiştirir.
 */
export function capLoot(loot: Inventory, depot: Inventory): void {
  const total = (Object.values(depot) as number[]).reduce((a, q) => a + Math.max(0, q ?? 0), 0);
  const cap = Math.max(PVP_RAID.lootCapMin, Math.floor(total * PVP_RAID.lootCapShare));
  let taken = (Object.values(loot) as number[]).reduce((a, q) => a + (q ?? 0), 0);
  while (taken > cap) {
    const [id] = (Object.entries(loot) as [ItemId, number][]).sort((a, b) => b[1] - a[1])[0]!;
    loot[id] = (loot[id] ?? 0) - 1;
    if ((loot[id] ?? 0) <= 0) delete loot[id];
    taken--;
  }
}
