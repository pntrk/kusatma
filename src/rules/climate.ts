import { CLIMATE, LOCATIONS, ROUTES, HOME_DISTRICT } from './content';
import { difficultyProfile } from './difficulty';
import { hashString } from './dilemmas';
import { heatStock, weatherOn } from './scarcity';
import type { Character, GameState, HeaterMode, LocationId, RouteDef } from './types';

/**
 * Sıcaklık ve kar. Hepsi saf fonksiyon ve tohumdan türetilir: rastgele sayı akışını
 * tüketmez, bu yüzden arayüz bu gecenin ve yarının sıcaklığını, kar kalınlığını ve
 * kapanacak yolları önceden gösterebilir.
 */

type ClimateState = Pick<GameState, 'seed' | 'winterStart' | 'winterEnd' | 'difficulty'>;

const unit = (state: ClimateState, salt: string) => (hashString(`${state.seed}:${salt}`) % 10000) / 10000;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const inRange = (r: readonly [number, number], t: number) => lerp(r[0], r[1], t);

/** Gecenin dış sıcaklığı (°C, tam sayı). */
export function outdoorTemp(state: ClimateState, day: number): number {
  const O = CLIMATE.outdoor;
  const profile = difficultyProfile(state);
  const w = weatherOn(state, day);
  const t = unit(state, `t${day}`);
  let temp: number;
  if (day >= state.winterStart && day <= state.winterEnd) {
    temp = inRange(w === 'snow' ? O.winterSnow : O.winterFrost, t) + profile.coldTempOffset;
    // Derin kış zirvesi: kışın orta haftasında ek donma dalgası
    const deepStart = state.winterStart + 3;
    const deepEnd = state.winterEnd - 2;
    if (day >= deepStart && day <= deepEnd) {
      temp += profile.deepWinterExtraCold;
    }
  } else if (day < state.winterStart && w === 'frost') {
    temp = inRange(O.frostLead, t) + (profile.id === 'hardcore' ? -1 : 0);
  } else if (day > state.winterEnd) {
    temp = inRange(O.thaw, t) + (profile.id === 'hardcore' ? -1 : 0);
  } else {
    const k = Math.min(1, Math.max(0, (day - 1) / Math.max(1, state.winterStart - 1)));
    temp = lerp(inRange(O.autumnStart, t), inRange(O.autumnEnd, t), k);
  }
  if (w === 'rain') temp += O.rainDelta;
  if (w === 'dry') temp += O.dryDelta;
  return Math.round(temp);
}

/** Bu gece yağan kar (cm); karlı olmayan gece 0. */
export function snowfallOn(state: ClimateState, day: number): number {
  if (weatherOn(state, day) !== 'snow') return 0;
  const [a, b] = CLIMATE.snow.fall;
  const mult = difficultyProfile(state).snowfallMult;
  return Math.round((a + (b - a) * unit(state, `s${day}`)) * mult);
}

/** Gece sonunda yerdeki kar (cm). Kış öncesinden o geceye kadar birikir, oturur ve erir. */
export function snowDepth(state: ClimateState, day: number): number {
  const S = CLIMATE.snow;
  let depth = 0;
  const from = state.winterStart;
  for (let d = from; d <= day; d++) {
    depth = depth * S.settle + snowfallOn(state, d);
    if (d > state.winterEnd) depth -= weatherOn(state, d) === 'rain' ? S.thawRainMelt : S.thawMelt;
    if (depth < 0) depth = 0;
  }
  return Math.round(depth);
}

/** Bir yolun karla kapandığı derinlik. */
export function roadSnowLimit(edge: RouteDef): number {
  const L = CLIMATE.roadLimit;
  if (edge.bridge) return L.bridge;
  if (edge.boulevard) return L.boulevard;
  if (edge.danger <= 0.03) return L.alley;
  return L.normal;
}

export type RoadState = 'open' | 'deep' | 'closed';

export function roadState(edge: RouteDef, depth: number): RoadState {
  const limit = roadSnowLimit(edge);
  if (depth >= limit) return 'closed';
  if (depth >= limit / 2) return 'deep';
  return 'open';
}

/** Bu gecenin yol durumu (yerdeki kar bu gecenin yağışını da içerir). */
export function roadStates(state: ClimateState & Pick<GameState, 'day'>, day = state.day): Map<RouteDef, RoadState> {
  const depth = snowDepth(state, day);
  return new Map(ROUTES.map((e) => [e, roadState(e, depth)]));
}

export function closedRoads(state: ClimateState & Pick<GameState, 'day'>, day = state.day): RouteDef[] {
  return [...roadStates(state, day)].filter(([, s]) => s === 'closed').map(([e]) => e);
}

// ---------------------------------------------------------------------------
// Oda sıcaklığı
// ---------------------------------------------------------------------------

export type TempBand = 'warm' | 'cool' | 'cold' | 'veryCold' | 'freezing';

export const TEMP_BAND_LABELS: Record<TempBand, string> = {
  warm: 'Sıcak',
  cool: 'Serin',
  cold: 'Soğuk',
  veryCold: 'Çok soğuk',
  freezing: 'Donuyor',
};

export const TEMP_BAND_HINTS: Record<TempBand, string> = {
  warm: 'Moral ve sağlık biraz toparlanır, donma ve hipotermi geçer.',
  cool: 'Rahatsız ama zararsız.',
  cold: 'Moral düşer, bazıları soğuk algınlığına yakalanır.',
  veryCold: 'Moral ve sağlık düşer, soğuk algınlığı yaygınlaşır.',
  freezing: 'Herkes hastalanabilir; ağır hastalık hipotermiye döner.',
};

export const HEATER_MODE_LABELS: Record<HeaterMode, string> = {
  off: 'Kapalı',
  save: 'İdareli',
  warm: 'Sıcak',
};

export const HEATER_MODE_HINTS: Record<HeaterMode, string> = {
  off: 'Yakıt harcamaz; oda dış havaya ve kalabalığa kalır.',
  save: `Odayı ${CLIMATE.targets.save}°C'ye çıkaracak kadar yakar: zarar yok, yakıt idareli.`,
  warm: `Odayı ${CLIMATE.targets.warm}°C'ye çıkarır: moral ve iyileşme artar, donma geçer; daha çok yakıt. Bacadan çıkan duman uzaktan görünür: baskın olasılığı artar.`,
};

export function tempBand(temp: number): TempBand {
  const B = CLIMATE.bands;
  if (temp >= B.warm) return 'warm';
  if (temp >= B.cool) return 'cool';
  if (temp >= B.cold) return 'cold';
  if (temp >= B.veryCold) return 'veryCold';
  return 'freezing';
}

export interface RoomClimate {
  outdoor: number;
  /** Soba yanmadan oda sıcaklığı. */
  unheated: number;
  /** Bir odun değerinin kattığı derece. */
  perFuel: number;
  mode: HeaterMode;
  hasHeater: boolean;
  /** Hedefe ulaşmak için gereken (kapasiteyle sınırlı) yakıt. */
  need: number;
  /** Depodaki yakıtla gerçekten yanacak olan. */
  burn: number;
  /** Bu gece beklenen oda sıcaklığı. */
  temp: number;
  band: TempBand;
  /** Yakıt yetmediği için hedefe ulaşılamıyor. */
  short: boolean;
}

type RoomState = ClimateState &
  Pick<GameState, 'day' | 'structures' | 'structureLevels' | 'inventory' | 'heaterMode' | 'characters'>;

/** Oda bu gece kaç kişiyle ısınır (gece dışarı çıkanlar sayılmaz). */
export function sleepersTonight(characters: Character[]): number {
  return characters.filter(
    (c) => c.status === 'active' && c.orders.night.kind !== 'scavenge' && c.orders.night.kind !== 'raidPlayer',
  ).length;
}

/**
 * Bodrumun bu gecelik sıcaklığı: dış hava, toprak, kalabalık, yalıtım ve soba.
 * fuel: elde olan yakıt (odun değeri); verilmezse depodan okunur.
 */
export function roomClimate(state: RoomState, opts: { day?: number; people?: number; fuel?: number } = {}): RoomClimate {
  const R = CLIMATE.room;
  const day = opts.day ?? state.day;
  const people = opts.people ?? sleepersTonight(state.characters);
  const insulation = state.structures.insulation ?? 0;
  const outdoor = outdoorTemp(state, day);
  const unheated =
    R.base + outdoor * R.outdoorShare + Math.min(R.maxCrowd, people) * R.perPerson + insulation * R.insulationWarmth;
  const hasHeater = (state.structures.heater ?? 0) > 0;
  const level = hasHeater ? (state.structureLevels?.heater ?? 1) : 1;
  const perFuel = R.heatPerFuel + (level - 1) * R.heatPerFuelPerLevel + insulation * R.insulationPerFuel;
  const mode: HeaterMode = state.heaterMode ?? 'save';
  const target = CLIMATE.targets[mode];
  const capacity = R.capacity + (level - 1);
  const need = hasHeater && unheated < target ? Math.min(capacity, Math.ceil((target - unheated) / perFuel)) : 0;
  const fuel = opts.fuel ?? heatStock(state.inventory);
  const burn = Math.min(need, fuel);
  const temp = Math.round(unheated + burn * perFuel);
  return {
    outdoor,
    unheated: Math.round(unheated),
    perFuel,
    mode,
    hasHeater,
    need,
    burn,
    temp,
    band: tempBand(temp),
    short: burn < need,
  };
}

/** "−7°C" gibi yazım. */
export function formatTemp(t: number): string {
  return `${t < 0 ? '−' : ''}${Math.abs(t)}°C`;
}

export function isVulnerableToCold(c: Pick<Character, 'traits' | 'archetype'>): boolean {
  return c.traits.includes('asthma') || c.archetype === 'retiree';
}

// ---------------------------------------------------------------------------
// Gece dışarıda olmak ve kar izleri
// ---------------------------------------------------------------------------

/** Gece görevine çıkanın donma olasılığı (palto azaltır). */
export function exposureChance(outdoor: number, c: Pick<Character, 'equipment'>): number {
  const E = CLIMATE.exposure;
  if (outdoor >= E.below) return 0;
  const p = Math.min(E.max, (E.below - outdoor) * E.perDegree);
  if (c.equipment.armor === 'warmCoat') return p * E.coatMult;
  if (c.equipment.armor === 'motoJacket') return p * E.jacketMult;
  return p;
}

/** Kar izleri: yerde kar varken yağmayan gecede ayak izi kalır, yağan kar izleri örter. */
export function snowTrailDelta(state: ClimateState, day: number): number {
  const depth = snowDepth(state, day);
  if (depth <= 0) return 0;
  return weatherOn(state, day) === 'snow' ? CLIMATE.snow.freshSnowTrail : CLIMATE.snow.oldSnowTrail;
}

// ---------------------------------------------------------------------------
// Kar eritme
// ---------------------------------------------------------------------------

export function meltSnowCost(boil: boolean): number {
  return CLIMATE.melt.fuel + (boil ? CLIMATE.melt.boilFuel : 0);
}

/** Kar eritmenin önündeki engel (yoksa null). */
export function meltSnowBlocker(
  state: ClimateState & Pick<GameState, 'day' | 'structures' | 'inventory' | 'snowMeltedToday'>,
  boil: boolean,
): string | null {
  const M = CLIMATE.melt;
  if ((state.structures.heater ?? 0) === 0 && (state.structures.stove ?? 0) === 0) return 'Kar eritmek için soba ya da ocak gerekir.';
  if (snowDepth(state, state.day - 1) < M.minSnow) return 'Kapının önünde eritecek kadar kar yok.';
  if ((state.snowMeltedToday ?? 0) >= M.perDay) return `Bugün zaten ${M.perDay} kez kar eritildi.`;
  if (heatStock(state.inventory) < meltSnowCost(boil)) return `${meltSnowCost(boil)} odun değerinde yakıt gerekir.`;
  return null;
}

/** Bu mekâna sığınaktan karla kapanmamış bir yol var mı? */
export function routeOpenTo(state: ClimateState & Pick<GameState, 'day'>, locationId: LocationId): boolean {
  const target = LOCATIONS[locationId].district;
  if (target === HOME_DISTRICT) return true;
  const closed = new Set(closedRoads(state));
  if (closed.size === 0) return true;
  const seen = new Set([HOME_DISTRICT]);
  const queue = [HOME_DISTRICT];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === target) return true;
    for (const e of ROUTES) {
      if (closed.has(e)) continue;
      const next = e.a === cur ? e.b : e.b === cur ? e.a : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

