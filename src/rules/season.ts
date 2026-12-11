import { hashString } from './dilemmas';
import { hasActiveArchetype, isDeviceOnline } from './helpers';
import { weatherOn, type Weather } from './scarcity';
import type { GameState, ItemId } from './types';

/**
 * Kış × Isı × Enerji Stratejik Omurgası (season.ts)
 *
 * Şehir tohumu her sezon rastgele bir kış profili seçer:
 * - Evre süreleri ±%30 kayar (kış erken gelebilir, çözülme gecikebilir).
 * - Sertlik 3 kademeden biridir: ılıman (-5°C taban), normal (-15°C), sert (-22°C, uzun derin kış).
 * - Soğuk dalgaları ve kar fırtınaları 2–4 gün süren rastgele olaylardır.
 * - Oyuncu normalde 3 günlük tahmini görür; çalışan telsiz veya gazeteci tahmini 7 güne uzatır.
 */

export type SeasonPhaseId = 'autumn' | 'earlyWinter' | 'deepWinter' | 'thaw';
export type WinterSeverity = 'mild' | 'normal' | 'harsh';

export interface SeasonPhaseDef {
  id: SeasonPhaseId;
  name: string;
  shortName: string;
  tempRange: readonly [number, number];
  /** Tablodaki temel güneş paneli verimi (0..1). */
  solarYield: number;
  /** Gece keşfi karşılaşma riski çarpanı. */
  scavengeRiskMult: number;
  /** Gece keşfi ganimet çarpanı. */
  scavengeLootMult: number;
  /** Kış evresine göre karaborsa yakıt ve erzak fiyat çarpanı. */
  marketFuelFoodMult: number;
  description: string;
}

export const SEASON_PHASE_TABLE: Record<SeasonPhaseId, SeasonPhaseDef> = {
  autumn: {
    id: 'autumn',
    name: 'Sonbahar',
    shortName: 'Sonbahar',
    tempRange: [5, 10],
    solarYield: 1.0,
    scavengeRiskMult: 1.0,
    scavengeLootMult: 1.0,
    marketFuelFoodMult: 1.0,
    description: 'Hava serin, güneş panelleri tam verimde. Kış bastırmadan yakıt ve erzak stoklama zamanı.',
  },
  earlyWinter: {
    id: 'earlyWinter',
    name: 'Erken Kış',
    shortName: 'Erken Kış',
    tempRange: [-5, 0],
    solarYield: 0.6,
    scavengeRiskMult: 1.2,
    scavengeLootMult: 0.8,
    marketFuelFoodMult: 1.3,
    description: 'İlk don ve kar yağışı. Güneş verimi %60’a düşer; gece keşiflerinde risk +%20 artar, ganimet -%20 azalır.',
  },
  deepWinter: {
    id: 'deepWinter',
    name: 'Derin Kış',
    shortName: 'Derin Kış',
    tempRange: [-15, -5],
    solarYield: 0.25,
    scavengeRiskMult: 1.5,
    scavengeLootMult: 0.6,
    marketFuelFoodMult: 1.75,
    description: 'Kar örtüsü panelleri kapatır (%25 verim; temizlenirse %50). Gece riski +%50, ganimet -%40, bazı yollar kapalı.',
  },
  thaw: {
    id: 'thaw',
    name: 'Çözülme',
    shortName: 'Çözülme',
    tempRange: [-2, 5],
    solarYield: 0.7,
    scavengeRiskMult: 1.0,
    scavengeLootMult: 0.75,
    marketFuelFoodMult: 1.2,
    description: 'Buzlar çözülür, güneş verimi %70’e toparlanır. Sokaklarda risk normale döner ama bölgeler tükenmiştir.',
  },
};

export interface WinterWaveEvent {
  id: string;
  kind: 'coldSnap' | 'blizzard';
  title: string;
  startDay: number;
  endDay: number;
  tempDelta: number;
  solarMult: number;
  riskMult: number;
}

export interface WinterProfile {
  severity: WinterSeverity;
  severityLabel: string;
  baseFloorTemp: number;
  /** Sonbaharın son günü (varsayılan ~12, ±%30 kayar). */
  autumnEnd: number;
  /** Erken kışın son günü (varsayılan ~25, ±%30 kayar). */
  earlyWinterEnd: number;
  /** Derin kışın son günü (varsayılan ~42, ±%30 kayar). */
  deepWinterEnd: number;
  /** Sezon içi 2-4 günlük soğuk dalgaları ve kar fırtınaları. */
  waves: WinterWaveEvent[];
}

type SeedState = Pick<GameState, 'seed' | 'winterStart' | 'winterEnd' | 'seasonLength'>;

const unit = (seed: number, salt: string): number => (hashString(`${seed}:${salt}`) % 10000) / 10000;

/**
 * Şehir tohumundan sezonun kış profilini deterministik olarak üretir.
 * Çok oyunculuda tüm şehir aynı tohumu paylaştığı için kış profili herkes için ortaktır.
 */
export function getWinterProfile(state: SeedState): WinterProfile {
  const s = state.seed;
  const sevRoll = unit(s, 'winter-severity');
  const severity: WinterSeverity = sevRoll < 0.28 ? 'mild' : sevRoll < 0.72 ? 'normal' : 'harsh';
  const severityLabel =
    severity === 'mild' ? 'Ilıman Kış (−5°C taban)' : severity === 'normal' ? 'Normal Kış (−15°C taban)' : 'Sert Kış (−22°C taban)';
  const baseFloorTemp = severity === 'mild' ? -5 : severity === 'normal' ? -15 : -22;

  // ±%30 kayma: Sonbahar (1..12 ± 3), Erken Kış (13..25 ± 4), Derin Kış (26..42 ± 5)
  const shift1 = Math.round((unit(s, 'phase-shift-1') * 2 - 1) * 3); // -3..+3
  const shift2 = Math.round((unit(s, 'phase-shift-2') * 2 - 1) * 4); // -4..+4
  const shift3 = Math.round((unit(s, 'phase-shift-3') * 2 - 1) * 4) + (severity === 'harsh' ? 3 : severity === 'mild' ? -2 : 0);

  const autumnEnd = Math.max(8, Math.min(15, 12 + shift1));
  const earlyWinterEnd = Math.max(autumnEnd + 6, Math.min(28, 24 + shift2));
  const deepWinterEnd = Math.max(earlyWinterEnd + 8, Math.min((state.seasonLength || 45) - 3, 38 + shift3));

  // 2-4 gün süren rastgele soğuk dalgaları ve kar fırtınaları
  const waves: WinterWaveEvent[] = [];
  let cursor = autumnEnd + 2;
  let waveIdx = 1;
  while (cursor < deepWinterEnd - 2) {
    const gap = 3 + Math.floor(unit(s, `wave-gap-${waveIdx}`) * 5);
    const startDay = cursor + gap;
    if (startDay >= deepWinterEnd - 1) break;
    const duration = 2 + Math.floor(unit(s, `wave-dur-${waveIdx}`) * 3); // 2..4 gün
    const endDay = Math.min(deepWinterEnd, startDay + duration - 1);
    const isBlizzard = unit(s, `wave-kind-${waveIdx}`) < 0.52;
    waves.push({
      id: `wave_${waveIdx}`,
      kind: isBlizzard ? 'blizzard' : 'coldSnap',
      title: isBlizzard ? 'Tipi ve Kar Fırtınası' : 'Sibirya Soğuk Dalgası',
      startDay,
      endDay,
      tempDelta: isBlizzard ? -4 : severity === 'harsh' ? -7 : -5,
      solarMult: isBlizzard ? 0.4 : 0.85,
      riskMult: isBlizzard ? 1.25 : 1.15,
    });
    cursor = endDay + 2;
    waveIdx++;
  }

  return {
    severity,
    severityLabel,
    baseFloorTemp,
    autumnEnd,
    earlyWinterEnd,
    deepWinterEnd,
    waves,
  };
}

/** Verilen günde hangi sezon evresinde olunduğunu döndürür. */
export function getSeasonPhase(state: SeedState, day: number): SeasonPhaseDef {
  const prof = getWinterProfile(state);
  if (day <= prof.autumnEnd) return SEASON_PHASE_TABLE.autumn;
  if (day <= prof.earlyWinterEnd) return SEASON_PHASE_TABLE.earlyWinter;
  if (day <= prof.deepWinterEnd) return SEASON_PHASE_TABLE.deepWinter;
  return SEASON_PHASE_TABLE.thaw;
}

/** Verilen günde aktif bir soğuk dalgası veya kar fırtınası varsa döndürür. */
export function activeWinterWave(state: SeedState, day: number): WinterWaveEvent | null {
  const prof = getWinterProfile(state);
  return prof.waves.find((w) => day >= w.startDay && day <= w.endDay) ?? null;
}

/**
 * Güneş panellerinin karla kaplı olup olmadığını ve temizlenince ne kadar verim kazanacağını hesaplar.
 * Derin kışta (veya karlı günde) panellerin üstü kar tutar (%25 taban verim).
 * Gündüz bir karakter panel temizlerse (`clearPanels` veya `panelsClearedToday`) verim %50'ye (yarıya kadar) geri çıkar.
 */
export function isSolarSnowCovered(state: Pick<GameState, 'seed' | 'day' | 'winterStart' | 'winterEnd' | 'seasonLength'>): boolean {
  const phase = getSeasonPhase(state, state.day);
  const w = weatherOn(state, state.day);
  return phase.id === 'deepWinter' || w === 'snow';
}

export function isSolarClearedToday(state: Pick<GameState, 'panelsClearedToday' | 'characters'>): boolean {
  if (state.panelsClearedToday) return true;
  return (state.characters ?? []).some((c) => c.status === 'active' && c.orders.day.kind === 'clearPanels');
}

/** Sezon evresi ve panel kar durumuna göre güneş paneli verim çarpanı (0..1). */
export function seasonSolarYield(
  state: Pick<GameState, 'seed' | 'day' | 'winterStart' | 'winterEnd' | 'seasonLength' | 'panelsClearedToday' | 'characters'>,
  day = state.day,
): number {
  const phase = getSeasonPhase(state, day);
  const wave = activeWinterWave(state, day);
  let base = phase.solarYield;
  if (day === state.day && isSolarSnowCovered(state) && isSolarClearedToday(state)) {
    // Gündüz bir karakter kar temizlerse güneş verimi yarıya (%50) kadar geri gelir
    base = Math.max(base, 0.5);
  }
  if (wave) base *= wave.solarMult;
  return Math.max(0.15, Math.min(1, Math.round(base * 100) / 100));
}

/**
 * Oyuncunun hava ve kış tahmini ufku:
 * Normalde 3 gün; çalışan telsiz veya aktif gazeteci varsa 7 gün.
 */
export function forecastHorizon(
  state: Pick<GameState, 'structures' | 'powerStorage' | 'powerSwitches' | 'characters'>,
): { days: 3 | 7; extendedBy: 'radio' | 'journalist' | null } {
  if (hasActiveArchetype(state as GameState, 'journalist')) {
    return { days: 7, extendedBy: 'journalist' };
  }
  if (isDeviceOnline(state, 'radio')) {
    return { days: 7, extendedBy: 'radio' };
  }
  return { days: 3, extendedBy: null };
}

export interface DayForecastEntry {
  day: number;
  phase: SeasonPhaseDef;
  weather: Weather;
  temp: number;
  solarPct: number;
  wave: WinterWaveEvent | null;
}

/**
 * Kış evresi kurallarına göre karaborsa/tüccar fiyat çarpanı:
 * Kış evresine göre yakıt ve yiyecek fiyatı artar.
 */
export function seasonMarketMultiplier(state: SeedState & Pick<GameState, 'day'>, item: ItemId): number {
  const phase = getSeasonPhase(state, state.day);
  const isFuelOrFood =
    item === 'wood' ||
    item === 'charcoal' ||
    item === 'fuel' ||
    item === 'meal' ||
    item === 'canned' ||
    item === 'rawFood' ||
    item === 'vegetables' ||
    item === 'cleanWater';
  return isFuelOrFood ? phase.marketFuelFoodMult : 1.0;
}
