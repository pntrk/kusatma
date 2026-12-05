import { ITEMS, SCARCITY } from './content';
import { hashString } from './dilemmas';
import type { GameState, ItemId } from './types';

/** Çok katmanlı kıtlık: hava ve su, bozulan yiyecek, ısınma. Saf fonksiyonlar. */

export type Weather = 'rain' | 'overcast' | 'dry' | 'frost' | 'snow';

export const WEATHER_LABELS: Record<Weather, string> = {
  rain: 'Yağmurlu',
  overcast: 'Kapalı',
  dry: 'Kuru',
  frost: 'Ayaz',
  snow: 'Karlı',
};

export const WEATHER_ICONS: Record<Weather, string> = {
  rain: '🌧',
  overcast: '☁',
  dry: '☀',
  frost: '❄',
  snow: '🌨',
};

export const PERISHABLES = (Object.keys(SCARCITY.spoil) as ItemId[]).filter((id) => (SCARCITY.spoil[id] ?? 0) > 0);

type WeatherState = Pick<GameState, 'seed' | 'winterStart' | 'winterEnd'>;

const unit = (state: WeatherState, salt: string) => (hashString(`${state.seed}:${salt}`) % 10000) / 10000;

/**
 * Günün havası tohumdan türetilir: rastgele sayı akışını tüketmez, bu yüzden arayüz
 * yarının havasını önceden gösterebilir.
 */
export function weatherOn(state: WeatherState, day: number): Weather {
  const W = SCARCITY.weather;
  if (day >= state.winterStart && day <= state.winterEnd) return unit(state, `w${day}`) < W.snowChance ? 'snow' : 'frost';
  if (day >= state.winterStart - W.frostLeadDays && day < state.winterStart) return 'frost';
  if (unit(state, `b${Math.floor(day / 3)}`) < W.droughtChance) return 'dry';
  const r = unit(state, `d${day}`);
  return r < W.rain ? 'rain' : r < W.rain + W.overcast ? 'overcast' : 'dry';
}

/** Gecelik odun ihtiyacı (kış ve sobayla). saving: soba yükseltmesinin indirimi. */
export function heatNeed(crewCount: number, saving = 0): number {
  return Math.max(1, SCARCITY.heat.base + Math.ceil(Math.max(1, crewCount) / SCARCITY.heat.perPeople) - saving);
}

export function coolerRunning(state: Pick<GameState, 'structures' | 'powerStorage'>): boolean {
  return (state.structures.cooler ?? 0) > 0 && state.powerStorage >= 4;
}

/** Bir birimin bu gece bozulma olasılığı. */
export function spoilChance(
  item: ItemId,
  state: Pick<GameState, 'structures' | 'powerStorage' | 'day' | 'winterStart' | 'winterEnd'>,
): number {
  let p = SCARCITY.spoil[item] ?? 0;
  if (p === 0) return 0;
  if (coolerRunning(state)) p *= SCARCITY.coolerSpoilMult;
  if (state.day >= state.winterStart && state.day <= state.winterEnd) p *= SCARCITY.winterSpoilMult;
  return p;
}

/** Bu gece beklenen bozulma (birim). */
export function expectedSpoilage(state: GameState): number {
  return PERISHABLES.reduce((s, id) => s + (state.inventory[id] ?? 0) * spoilChance(id, state), 0);
}

/** Yağmur toplayıcıların bu gece getireceği kirli su aralığı. */
export function rainYieldRange(state: GameState, heaterLit: boolean): [number, number] {
  const n = state.structures.rainCollector ?? 0;
  if (n === 0) return [0, 0];
  const level = state.structureLevels?.rainCollector ?? 1;
  const w = weatherOn(state, state.day);
  const extra = level >= 2 ? 1 : 0;
  if (w === 'rain') return [n * (SCARCITY.rainYield.rain[0] + extra), n * (SCARCITY.rainYield.rain[1] + extra)];
  if (w === 'overcast') return [0, n];
  if (w === 'snow' && heaterLit) return [n * SCARCITY.rainYield.snowmelt, n * SCARCITY.rainYield.snowmelt];
  if (w === 'dry' && level >= 3) return [n, n];
  return [0, 0];
}

export function waterTainted(state: Pick<GameState, 'cityEvents'>): boolean {
  return (state.cityEvents ?? []).some((e) => e.kind === 'waterTaint');
}

export function perishableNames(): string {
  return PERISHABLES.map((id) => ITEMS[id].name).join(', ');
}
