import { LOCATIONS } from './content';
import type { DifficultyMode, GameState, Inventory, ItemId, LocationId } from './types';

export interface DifficultyProfile {
  id: DifficultyMode;
  label: string;
  shortLabel: string;
  summary: string;
  winterStart: number;
  winterEnd: number;
  raidGraceDays: number;
  startingStockMult: number;
  hungerMult: number;
  thirstMult: number;
  strictRationPenaltyMult: number;
  coldTempOffset: number;
  deepWinterExtraCold: number;
  snowfallMult: number;
  depletionDecayMult: number;
  innerDepleteDay: number;
  innerDepleteChance: number;
  raidChanceMult: number;
  lateRaidBoost: number;
  raiderPowerMult: number;
  infectionChanceMult: number;
  illnessWorsenChance: number;
  inflationPerDayMult: number;
  inflationMaxMult: number;
  dilemmaDoorChance: number;
}

export const DIFFICULTY_PROFILES: Record<DifficultyMode, DifficultyProfile> = {
  standard: {
    id: 'standard',
    label: 'Standart',
    shortLabel: 'Standart',
    summary: 'Dengeli başlangıç; 20. günden sonra şehir kurur, derin kış ve baskınlar sertleşir.',
    winterStart: 18,
    winterEnd: 32,
    raidGraceDays: 5,
    startingStockMult: 1,
    hungerMult: 1,
    thirstMult: 1,
    strictRationPenaltyMult: 1.35,
    coldTempOffset: -1,
    deepWinterExtraCold: -2,
    snowfallMult: 1.1,
    depletionDecayMult: 1.25,
    innerDepleteDay: 18,
    innerDepleteChance: 0.22,
    raidChanceMult: 1.12,
    lateRaidBoost: 0.12,
    raiderPowerMult: 1.14,
    infectionChanceMult: 1.2,
    illnessWorsenChance: 0.14,
    inflationPerDayMult: 1.15,
    inflationMaxMult: 1.8,
    dilemmaDoorChance: 0.14,
  },
  hardcore: {
    id: 'hardcore',
    label: 'Zorlu Kuşatma',
    shortLabel: 'Zorlu',
    summary: 'Az başlangıç stoğu, erken ve uzun derin kış, hızla boşalan mahalleler ve acımasız baskınlar.',
    winterStart: 16,
    winterEnd: 35,
    raidGraceDays: 4,
    startingStockMult: 0.8,
    hungerMult: 1.1,
    thirstMult: 1.08,
    strictRationPenaltyMult: 1.55,
    coldTempOffset: -2,
    deepWinterExtraCold: -3,
    snowfallMult: 1.25,
    depletionDecayMult: 1.55,
    innerDepleteDay: 14,
    innerDepleteChance: 0.34,
    raidChanceMult: 1.28,
    lateRaidBoost: 0.18,
    raiderPowerMult: 1.22,
    infectionChanceMult: 1.4,
    illnessWorsenChance: 0.22,
    inflationPerDayMult: 1.35,
    inflationMaxMult: 2.35,
    dilemmaDoorChance: 0.2,
  },
};

export function difficultyOf(state?: Pick<GameState, 'difficulty'> | null): DifficultyMode {
  return state?.difficulty === 'hardcore' ? 'hardcore' : 'standard';
}

export function difficultyProfile(mode?: DifficultyMode | Pick<GameState, 'difficulty'> | null): DifficultyProfile {
  const id: DifficultyMode =
    typeof mode === 'string'
      ? mode === 'hardcore'
        ? 'hardcore'
        : 'standard'
      : difficultyOf(mode);
  return DIFFICULTY_PROFILES[id];
}

/** Başlangıç envanterini zorluk profiline göre ölçekler (ekipman/alet 1 adetin altına inmez). */
export function scaleStartingInventory(base: Inventory, mode: DifficultyMode): Inventory {
  const mult = DIFFICULTY_PROFILES[mode].startingStockMult;
  if (mult >= 1) return { ...base };
  const keepMinimumOne = new Set<ItemId>(['knife', 'crowbar', 'flashlight', 'bandage', 'antibiotics', 'insulin', 'battery']);
  const out: Inventory = {};
  for (const [id, qty] of Object.entries(base) as [ItemId, number][]) {
    if (!qty || qty <= 0) continue;
    if (keepMinimumOne.has(id)) {
      out[id] = Math.max(1, Math.floor(qty * mult));
    } else {
      const scaled = Math.max(1, Math.round(qty * mult));
      out[id] = scaled;
    }
  }
  return out;
}

/** Konumun şehir merkezine yakın (hızla tükenen iç bölge) olup olmadığı. */
export function isInnerCityLocation(locationId: LocationId): boolean {
  const def = LOCATIONS[locationId];
  return !def.acrossBridge && def.risk <= 0.28;
}

export type DepletionTier = 'full' | 'fading' | 'scarce' | 'stripped';

export interface LocationDepletionInfo {
  ratio: number;
  tier: DepletionTier;
  label: string;
  isInner: boolean;
}

export const DEPLETION_LABELS: Record<DepletionTier, string> = {
  full: 'Dolu',
  fading: 'Azalıyor',
  scarce: 'Tükenmek Üzere',
  stripped: 'Yağmalanmış',
};

/** Bir konumun başlangıç stoğuna göre kalan doluluk ve tükenme durumu. */
export function locationDepletionStatus(
  state: Pick<GameState, 'locations'>,
  locationId: LocationId,
): LocationDepletionInfo {
  const def = LOCATIONS[locationId];
  const loc = state.locations.find((l) => l.id === locationId);
  let maxSum = 0;
  let curSum = 0;
  for (const [id, maxQty] of Object.entries(def.stock) as [ItemId, number][]) {
    maxSum += maxQty;
    curSum += loc?.stock[id] ?? 0;
  }
  const ratio = maxSum > 0 ? Math.max(0, Math.min(1, curSum / maxSum)) : 0;
  let tier: DepletionTier = 'full';
  if (ratio <= 0.08) tier = 'stripped';
  else if (ratio < 0.32) tier = 'scarce';
  else if (ratio < 0.68) tier = 'fading';
  return {
    ratio,
    tier,
    label: DEPLETION_LABELS[tier],
    isInner: isInnerCityLocation(locationId),
  };
}

/** 20–45. günler arası geç kuşatma baskı faktörü (0..1). */
export function lateSiegeFactor(day: number, seasonLength = 45): number {
  if (day <= 18) return 0;
  return Math.max(0, Math.min(1, (day - 18) / Math.max(1, seasonLength - 18)));
}
