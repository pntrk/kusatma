import { HEAT_FUEL, ITEMS, POWER, SCARCITY } from './content';
import { hashString } from './dilemmas';
import type { GameState, Inventory, ItemId } from './types';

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

/** Depodaki yakıtın toplam ısı değeri (odun birimi): odun 1, kömür 2. */
export function heatStock(inv: Inventory): number {
  return HEAT_FUEL.reduce((sum, f) => sum + (inv[f.item] ?? 0) * f.heat, 0);
}

/**
 * Sobaya `need` odun değerinde yakıt atar: önce kömür (boşa ısı gitmeyecek kadar), sonra odun,
 * ihtiyaç tek kaldıysa ve odun yoksa son kömür. Yetmezse eldekinin hepsi yanar.
 * Dönen: yakılan ısı ve eşyaya göre harcanan adetler.
 */
export function burnHeat(inv: Inventory, need: number): { heat: number; used: Partial<Record<ItemId, number>> } {
  const used: Partial<Record<ItemId, number>> = {};
  let left = need;
  const take = (item: ItemId, n: number, heat: number) => {
    if (n <= 0) return;
    const next = (inv[item] ?? 0) - n;
    if (next <= 0) delete inv[item];
    else inv[item] = next;
    used[item] = (used[item] ?? 0) + n;
    left -= n * heat;
  };
  const coal = HEAT_FUEL.find((f) => f.item === 'charcoal')!;
  const wood = HEAT_FUEL.find((f) => f.item === 'wood')!;
  take('charcoal', Math.min(inv.charcoal ?? 0, Math.floor(left / coal.heat)), coal.heat);
  take('wood', Math.min(inv.wood ?? 0, Math.max(0, left)), wood.heat);
  if (left > 0) take('charcoal', Math.min(inv.charcoal ?? 0, Math.ceil(left / coal.heat)), coal.heat);
  return { heat: need - Math.max(0, left), used };
}

/** "3 odun ve 1 kömür" gibi kısa yakıt dökümü. */
export function fuelText(used: Partial<Record<ItemId, number>>): string {
  const parts: string[] = [];
  if (used.wood) parts.push(`${used.wood} odun`);
  if (used.charcoal) parts.push(`${used.charcoal} kömür`);
  return parts.join(' ve ') || 'yakıt';
}

/**
 * Erzak dolabı çalışıyor mu? Tur çözümü güç dağıtımının sonucunu `coolerOn` ile verir;
 * verilmezse kaba tahmin: kurulu, şalteri açık ve aküde bir gecelik pay var.
 * (Kesin sonuç için helpers.isDeviceOnline(state, 'cooler').)
 */
export function coolerRunning(
  state: Pick<GameState, 'structures' | 'powerStorage' | 'powerSwitches'> & { coolerOn?: boolean },
): boolean {
  if (state.coolerOn !== undefined) return state.coolerOn;
  return (state.structures.cooler ?? 0) > 0 && (state.powerSwitches?.cooler ?? true) && state.powerStorage >= POWER.costs.cooler * (state.structures.cooler ?? 0);
}

/** Bir birimin bu gece bozulma olasılığı. */
export function spoilChance(
  item: ItemId,
  state: Pick<GameState, 'structures' | 'powerStorage' | 'powerSwitches' | 'day' | 'winterStart' | 'winterEnd'> & { coolerOn?: boolean },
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
