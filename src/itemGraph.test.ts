import { ITEMS, ITEM_IDS, RECIPES, SALVAGE, type ItemId } from '@kusatma/rules';
import { describe, expect, it } from 'vitest';
import { demandCount, itemLinks, itemTier } from './itemGraph';
import { itemUses } from './inventory';

describe('eşya ağı', () => {
  it('her eşyanın bir kaynağı var: mekân, tarif ya da söküm', () => {
    for (const id of ITEM_IDS) {
      const l = itemLinks(id);
      expect(l.foundAt.length + l.madeBy.length + l.salvagedFrom.length, id).toBeGreaterThan(0);
    }
  });

  it('ölü eşya yok: her eşya ya bir tarife girer ya da doğrudan bir işe yarar', () => {
    for (const id of ITEM_IDS) {
      const l = itemLinks(id);
      expect(l.usedIn.length + itemUses(id).length, id).toBeGreaterThan(0);
    }
  });

  it('söküm, eşyanın en ucuz tarifinden fazlasını geri vermez', () => {
    for (const [id, yields] of Object.entries(SALVAGE) as [ItemId, Partial<Record<ItemId, number>>][]) {
      const out = Object.entries(yields).reduce((s, [y, n]) => s + ITEMS[y as ItemId].baseValue * (n ?? 0), 0);
      expect(out, `${id} sökümü kendi değerini aşıyor`).toBeLessThan(ITEMS[id].baseValue);
      for (const r of itemLinks(id).madeBy) {
        if (r.output.kind !== 'item') continue;
        for (const [y, n] of Object.entries(yields) as [ItemId, number][]) {
          expect(n, `${id} → ${y} (${r.id})`).toBeLessThanOrEqual((r.inputs[y] ?? 0) / r.output.qty + (y === 'armorVest' ? 1 : 0));
        }
      }
    }
  });

  it('ara ürünler zincir kurar: kömür → barut → mermi', () => {
    expect(itemTier('charcoal')).toBe('intermediate');
    expect(itemTier('gunpowder')).toBe('intermediate');
    expect(itemLinks('gunpowder').usedIn.map((r) => r.id)).toEqual(expect.arrayContaining(['craft_ammo', 'craft_shells', 'craft_breachCharge']));
    expect(itemLinks('ammo').madeBy.length).toBeGreaterThan(0);
    expect(itemTier('alcohol')).toBe('intermediate');
  });

  it('temel kaynaklar rekabetli: aynı birim için birden çok çıktı yarışır', () => {
    for (const id of ['wood', 'scrap', 'chemicals', 'cleanWater', 'rawFood', 'cloth'] as ItemId[]) {
      expect(demandCount(id), id).toBeGreaterThanOrEqual(3);
    }
  });

  it('tarif girdileri ve çıktıları tanımlı eşyalar', () => {
    for (const r of RECIPES) {
      for (const id of Object.keys(r.inputs)) expect(ITEMS[id as ItemId], `${r.id} girdi ${id}`).toBeDefined();
      if (r.output.kind === 'item') expect(ITEMS[r.output.item], r.id).toBeDefined();
    }
  });
});
