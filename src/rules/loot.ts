/**
 * Bulunabilirlik: aramada hangi eşyanın eline geçeceği ve mekânların kendini nasıl yenilediği.
 * Ağırlık = mekândaki adet × nadirlik × arama önceliği. Gözcü notları nadirlik cezasını kaldırır.
 */
import { ITEMS, ITEM_IDS, ITEM_RARITY, LOOT, SEARCH_FOCUS } from './content';
import type { Rng } from './rng';
import { heatStock } from './scarcity';
import type { GameState, Inventory, ItemId, SearchFocus } from './types';

export function focusMatches(item: ItemId, focus: SearchFocus): boolean {
  if (focus === 'any') return true;
  const def = SEARCH_FOCUS[focus];
  return def.categories.includes(ITEMS[item].category) || (def.extra?.includes(item) ?? false);
}

/** Bir birimin seçilme ağırlığı (adetle çarpılmadan). */
export function lootUnitWeight(item: ItemId, focus: SearchFocus = 'any', intel = false): number {
  const rarity = intel && LOOT.intelKnowsRare ? 1 : LOOT.weight[ITEM_RARITY[item]];
  const focusMult = focus === 'any' ? 1 : focusMatches(item, focus) ? LOOT.focus.match : LOOT.focus.other;
  return rarity * focusMult;
}

export interface LootOdd {
  item: ItemId;
  /** Tek bir seçimde bu eşyanın gelme olasılığı (0–1). */
  share: number;
  stock: number;
}

/** Mekânın şu anki stoğundan tek bir seçimde her eşyanın gelme payı, büyükten küçüğe. */
export function lootOdds(stock: Inventory, focus: SearchFocus = 'any', intel = false): LootOdd[] {
  const rows: LootOdd[] = [];
  let total = 0;
  for (const [item, qty] of Object.entries(stock) as [ItemId, number][]) {
    if (!qty || qty <= 0) continue;
    const w = qty * lootUnitWeight(item, focus, intel);
    total += w;
    rows.push({ item, share: w, stock: qty });
  }
  if (total <= 0) return [];
  return rows.map((r) => ({ ...r, share: r.share / total })).sort((a, b) => b.share - a.share);
}

/** Stoktan ağırlıklı bir eşya çeker (stoktan düşmez). Boşsa null. */
export function pickLoot(rng: Rng, stock: Inventory, focus: SearchFocus = 'any', intel = false): ItemId | null {
  let total = 0;
  const pool: [ItemId, number][] = [];
  for (const [item, qty] of Object.entries(stock) as [ItemId, number][]) {
    if (!qty || qty <= 0) continue;
    const w = qty * lootUnitWeight(item, focus, intel);
    total += w;
    pool.push([item, w]);
  }
  if (pool.length === 0) return null;
  let roll = rng.next() * total;
  for (const [item, w] of pool) {
    roll -= w;
    if (roll < 0) return item;
  }
  return pool[pool.length - 1]![0];
}

/** Mekânın o eşyadan tuttuğu en çok adede göre bir gecede 1 birim yenilenme olasılığı. */
export function restockChance(item: ItemId, maxQty: number): number {
  const { per, min, max } = LOOT.restockScale;
  const scale = Math.min(max, Math.max(min, maxQty / per));
  return LOOT.restock[ITEM_RARITY[item]] * scale;
}

function units(inv: Inventory, ids: readonly ItemId[]): number {
  return ids.reduce((n, id) => n + (inv[id] ?? 0), 0);
}

/**
 * Önerilen arama önceliği: önce yiyecek ve su, sonra hasta ya da yaralı varken ilaç,
 * kış yaklaşırken soba ve yakıt için malzeme. Plan önerisi ve denge botu bunu kullanır.
 */
export function suggestSearchFocus(state: GameState): SearchFocus {
  const crew = state.characters.filter((c) => c.status === 'active');
  const n = Math.max(1, crew.length);
  const food = units(state.inventory, ['meal', 'canned', 'rawFood', 'vegetables']);
  const water = units(state.inventory, ['cleanWater', 'dirtyWater']);
  if (food < n * 3 || water < n * 2) return 'food';
  const medical = units(state.inventory, ITEM_IDS.filter((id) => ITEMS[id].category === 'medical'));
  if (crew.some((c) => c.illness > 0 || c.wound > 0) && medical < 2) return 'medical';
  const winterNear = state.winterStart - state.day <= 12 && state.day <= state.winterEnd;
  if (winterNear && ((state.structures.heater ?? 0) === 0 || heatStock(state.inventory) < n * 4)) return 'materials';
  return 'any';
}
