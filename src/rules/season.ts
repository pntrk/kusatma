import { outdoorTemp } from './climate';
import { POWER } from './content';
import { hasActiveArchetype, isDeviceOnline } from './helpers';
import { weatherOn, type Weather } from './scarcity';
import type { GameState, ItemId } from './types';

/**
 * Kış × Isı × Enerji Stratejik Omurgası (season.ts)
 *
 * Bu dosya arayüzün kış takvimini (evre adları, tahmin şeridi, öneriler) üretir.
 * Kışın gerçeği kurallardadır: `winterStart`/`winterEnd` (zorluk profili) ve
 * `climate.ts` içindeki tohumlu sıcaklıklar. Evreler bu sınırlara bağlanır ki
 * ekranda "Erken Kış" yazdığı gün kurallarda da kış başlamış olsun:
 * - Sonbahar: 1 .. winterStart−1
 * - Erken Kış: winterStart .. winterStart+2 (climate.ts derin kış zirvesinden önceki günler)
 * - Derin Kış: winterStart+3 .. winterEnd
 * - Çözülme: winterEnd+1 .. sezon sonu
 * - Sertlik, kışın gerçek gece sıcaklıklarının ortalamasından okunur.
 * - Tipi ve soğuk dalgaları, tohumun gerçek hava durumundan (art arda karlı / ayazlı geceler) çıkarılır.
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
  /** Kışın en soğuk gecesi (°C, kuralların gerçek sıcaklığı). */
  baseFloorTemp: number;
  /** Sonbaharın son günü (kurallardaki kış başlangıcının bir gün öncesi). */
  autumnEnd: number;
  /** Erken kışın son günü. */
  earlyWinterEnd: number;
  /** Derin kışın son günü (kurallardaki kış bitişi). */
  deepWinterEnd: number;
  /** Kış içindeki 2-4 günlük tipi ve soğuk dalgaları (gerçek hava durumundan). */
  waves: WinterWaveEvent[];
}

type SeedState = Pick<GameState, 'seed' | 'winterStart' | 'winterEnd' | 'seasonLength'> & Partial<Pick<GameState, 'difficulty'>>;

const profileCache = new Map<string, WinterProfile>();

/**
 * Kuralların kış sınırlarından ve tohumlu hava/sıcaklıktan kış profilini deterministik olarak üretir.
 * Çok oyunculuda tüm şehir aynı tohumu paylaştığı için kış profili herkes için ortaktır.
 */
export function getWinterProfile(state: SeedState): WinterProfile {
  const key = `${state.seed}:${state.winterStart}:${state.winterEnd}:${state.seasonLength}:${state.difficulty ?? 'standard'}`;
  const cached = profileCache.get(key);
  if (cached) return cached;

  const winterStart = Math.max(2, state.winterStart);
  const winterEnd = Math.max(winterStart + 3, state.winterEnd);
  const autumnEnd = winterStart - 1;
  const earlyWinterEnd = Math.min(winterEnd - 1, winterStart + 2);
  const deepWinterEnd = winterEnd;

  const climateState = { seed: state.seed, winterStart, winterEnd, difficulty: state.difficulty };
  let sum = 0;
  let floor = Infinity;
  for (let d = winterStart; d <= winterEnd; d++) {
    const t = outdoorTemp(climateState, d);
    sum += t;
    floor = Math.min(floor, t);
  }
  const mean = sum / (winterEnd - winterStart + 1);
  const severity: WinterSeverity = mean > -12.5 ? 'mild' : mean > -14.5 ? 'normal' : 'harsh';
  const severityName = severity === 'mild' ? 'Ilıman Kış' : severity === 'normal' ? 'Normal Kış' : 'Sert Kış';
  const severityLabel = `${severityName} (en soğuk gece ${floor}°C)`;

  // Dalgalar: kış içinde art arda en az 3 karlı (tipi) ya da ayazlı (soğuk dalgası) gece.
  // Kurallar bu geceleri zaten soğuk/karlı çözer; profil yalnızca onlara ad verir.
  const waves: WinterWaveEvent[] = [];
  let d = winterStart;
  while (d <= winterEnd) {
    const w = weatherOn(state, d);
    if (w !== 'snow' && w !== 'frost') {
      d++;
      continue;
    }
    let end = d;
    while (end + 1 <= winterEnd && end - d + 1 < 4 && weatherOn(state, end + 1) === w) end++;
    if (end - d + 1 >= 3) {
      const isBlizzard = w === 'snow';
      waves.push({
        id: `wave_${waves.length + 1}`,
        kind: isBlizzard ? 'blizzard' : 'coldSnap',
        title: isBlizzard ? 'Tipi ve Kar Fırtınası' : 'Sibirya Soğuk Dalgası',
        startDay: d,
        endDay: end,
        tempDelta: 0,
        solarMult: isBlizzard ? 0.4 : 0.85,
        riskMult: isBlizzard ? 1.25 : 1.15,
      });
    }
    d = end + 1;
  }

  const profile: WinterProfile = {
    severity,
    severityLabel,
    baseFloorTemp: floor === Infinity ? 0 : floor,
    autumnEnd,
    earlyWinterEnd,
    deepWinterEnd,
    waves,
  };
  if (profileCache.size > 64) profileCache.clear();
  profileCache.set(key, profile);
  return profile;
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
 * Güneş panellerinin karla kaplı olup olmadığı. Kurallar (`helpers.solarFactor`) paneli
 * o günün havasına göre çalıştırır: karlı günde verim %20'dir ve bir karakter paneli
 * temizlerse %50'ye çıkar. Arayüz aynı kuralı gösterir.
 */
export function isSolarSnowCovered(state: Pick<GameState, 'seed' | 'day' | 'winterStart' | 'winterEnd'>): boolean {
  return weatherOn(state, state.day) === 'snow';
}

export function isSolarClearedToday(state: Pick<GameState, 'panelsClearedToday' | 'characters'>): boolean {
  if (state.panelsClearedToday) return true;
  return (state.characters ?? []).some((c) => c.status === 'active' && c.orders.day.kind === 'clearPanels');
}

/** Güneş paneli verim çarpanı (0..1); kurallardaki `solarFactor` ile aynı hesap, ileri günler için de. */
export function seasonSolarYield(
  state: Pick<GameState, 'seed' | 'day' | 'winterStart' | 'winterEnd' | 'panelsClearedToday' | 'characters'>,
  day = state.day,
): number {
  const base = POWER.solarWeather[weatherOn(state, day)] ?? 1;
  if (day === state.day && base < 0.5 && isSolarClearedToday(state)) return 0.5;
  return base;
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
