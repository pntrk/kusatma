import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS, LOCATIONS, LOCATION_IDS, RECIPES, SEARCH_FOCUS_IDS } from './content';
import { newGame } from './engine';
import { focusMatches, lootOdds, pickLoot, restockChance, suggestSearchFocus } from './loot';
import { Rng } from './rng';
import type { Inventory, ItemId } from './types';

const shareOf = (stock: Inventory, item: ItemId, ...args: Parameters<typeof lootOdds> extends [Inventory, ...infer R] ? R : never) =>
  lootOdds(stock, ...args).find((o) => o.item === item)?.share ?? 0;

describe('bulunabilirlik', () => {
  it('bol olan daha sık, nadir olan daha seyrek çıkar', () => {
    const stock: Inventory = { wood: 10, rifle: 1 };
    const wood = shareOf(stock, 'wood');
    expect(wood).toBeGreaterThan(0.9);
    // Adet eşit olsa bile nadir eşya yaygından seyrek gelir
    expect(shareOf({ wood: 1, rifle: 1 }, 'rifle')).toBeLessThan(0.5);
  });

  it('arama önceliği seçilen türü belirgin biçimde artırır', () => {
    const stock = LOCATIONS.apartment.stock;
    const plain = shareOf(stock, 'canned');
    const food = shareOf(stock, 'canned', 'food');
    expect(food).toBeGreaterThan(plain * 2);
    expect(shareOf(stock, 'wood', 'food')).toBeLessThan(shareOf(stock, 'wood'));
  });

  it('gözcü notları nadir eşyanın yerini bildirir', () => {
    const stock = LOCATIONS.checkpoint.stock;
    expect(shareOf(stock, 'rifle', 'any', true)).toBeGreaterThan(shareOf(stock, 'rifle'));
  });

  it('su, yiyecek önceliğine; barut teçhizata dahildir', () => {
    expect(focusMatches('dirtyWater', 'food')).toBe(true);
    expect(focusMatches('gunpowder', 'gear')).toBe(true);
    expect(focusMatches('wood', 'medical')).toBe(false);
    for (const f of SEARCH_FOCUS_IDS) expect(focusMatches('canned', f)).toBe(f === 'any' || f === 'food');
  });

  it('ağırlıklı çekiliş stoktaki eşyalardan birini verir, boşsa null', () => {
    const rng = new Rng(7);
    const seen = new Set<ItemId>();
    for (let i = 0; i < 200; i++) seen.add(pickLoot(rng, { wood: 5, cloth: 2 })!);
    expect([...seen].sort()).toEqual(['cloth', 'wood']);
    expect(pickLoot(rng, { wood: 0 })).toBeNull();
  });

  it('nadir eşya yaygından yavaş yenilenir; çok tutulan eşya daha hızlı', () => {
    expect(restockChance('rifle', 2)).toBeLessThan(restockChance('wood', 2) / 3);
    expect(restockChance('wood', 14)).toBeGreaterThan(restockChance('wood', 3));
  });

  it('kuşanılan ya da kış için gereken temel teçhizat şehirde de bulunabilir', () => {
    const findable = (id: ItemId) => LOCATION_IDS.some((l) => (LOCATIONS[l].stock[id] ?? 0) > 0);
    for (const id of ['warmCoat', 'knife', 'flashlight', 'crowbar', 'shovel', 'tacticalPack'] as ItemId[]) {
      expect(findable(id), id).toBe(true);
    }
    // Mekânların önerdiği aletler bir yerde bulunur ya da atölyede yapılır
    const craftable = (id: ItemId) => RECIPES.some((r) => r.output.kind === 'item' && r.output.item === id);
    for (const l of LOCATION_IDS) {
      const tool = LOCATIONS[l].recommendedTool;
      if (tool && tool !== 'none') expect(findable(tool) || craftable(tool), `${l}: ${tool}`).toBe(true);
    }
  });

  it('gündelik hayatta bulunmayan eşyalar mekânlarda çıkmaz, yalnızca yapılır', () => {
    // Gerçekçilik: tatar yayı, cıvata ok, maymuncuk ve molotof şehirde hazır durmaz.
    for (const id of ['crossbow', 'bolts', 'lockpick', 'molotov', 'shockTrapMod', 'bearTrap'] as ItemId[]) {
      for (const l of LOCATION_IDS) expect(LOCATIONS[l].stock[id] ?? 0, `${l}: ${id}`).toBe(0);
    }
    // Hastanede bitkisel ilaç değil, tıbbi malzeme bulunur
    expect(LOCATIONS.hospital.stock.meds ?? 0).toBe(0);
  });

  it('her mekân en az bir eşyanın en büyük kaynağıdır ve stoklar geçerli eşyalardan oluşur', () => {
    for (const l of LOCATION_IDS) {
      const items = Object.keys(LOCATIONS[l].stock) as ItemId[];
      for (const id of items) expect(ITEM_IDS).toContain(id);
      const mainSource = items.filter((id) =>
        LOCATION_IDS.every((o) => (LOCATIONS[o].stock[id] ?? 0) <= (LOCATIONS[l].stock[id] ?? 0)),
      );
      expect(mainSource.length, l).toBeGreaterThan(0);
    }
  });

  it('riskli mekânda bir buluntunun ortalama değeri güvenli mekândan yüksektir', () => {
    const avg = (l: (typeof LOCATION_IDS)[number]) =>
      lootOdds(LOCATIONS[l].stock).reduce((s, o) => s + o.share * ITEMS[o.item].baseValue, 0);
    expect(avg('checkpoint')).toBeGreaterThan(avg('apartment') * 2);
    expect(avg('hospital')).toBeGreaterThan(avg('school'));
  });

  it('erzak azken önerilen öncelik yiyecek ve sudur', () => {
    const s = newGame(3);
    s.inventory = {};
    expect(suggestSearchFocus(s)).toBe('food');
  });
});
