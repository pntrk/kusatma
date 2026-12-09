import { ITEM_IDS, activeCharacters, applyAction, newGame, type GameState } from '@kusatma/rules';
import { describe, expect, it } from 'vitest';
import { INVENTORY_FILTERS, filterItems, isUsable, itemActions, itemUses, salvageInfo } from './inventory';

function stocked(): GameState {
  const s = newGame(7);
  return {
    ...s,
    inventory: Object.fromEntries(ITEM_IDS.map((id) => [id, 2])),
    // Aç ve susamış ekip: "hemen yedir / su içir" eylemleri açık olsun.
    characters: s.characters.map((c) => ({ ...c, hunger: 50, thirst: 50 })),
  };
}

describe('envanter menüsü', () => {
  it('her eşya için "ne işe yarar" en az bir madde verir', () => {
    for (const id of ITEM_IDS) expect(itemUses(id).length, id).toBeGreaterThan(0);
  });

  it('kullanılabilir her eşyanın eylemi kurallarca kabul edilir', () => {
    const s = stocked();
    for (const id of ITEM_IDS.filter(isUsable)) {
      const acts = itemActions(s, id);
      expect(acts.kind, id).not.toBe('none');
      const all = [...acts.people.map((p) => p.action), acts.direct?.action].filter((a) => a != null);
      expect(all.length, id).toBeGreaterThan(0);
      for (const a of all) {
        const r = applyAction({ ...s, powerStorage: 0 }, a);
        expect(r.ok, `${id} ${a.type} ${r.ok ? '' : r.error}`).toBe(true);
      }
    }
  });

  it('son silah takılınca başkasına verilemez, takan çıkarabilir', () => {
    const base = stocked();
    const [a] = activeCharacters(base);
    let s: GameState = { ...base, inventory: { ...base.inventory, machete: 1 } };
    const give = itemActions(s, 'machete').people.find((p) => p.charId === a!.id)!;
    const r = applyAction(s, give.action!);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    s = r.state;
    const after = itemActions(s, 'machete').people;
    expect(after.find((p) => p.charId === a!.id)!.label).toBe('Çıkar');
    for (const p of after.filter((p) => p.charId !== a!.id)) expect(p.disabledReason).toBe('Hepsi kullanımda');
  });

  it('filtreler yalnızca stoktaki eşyaları gösterir ve "Tümü" hepsini kapsar', () => {
    const s = newGame(7);
    const all = filterItems(s, 'all');
    for (const f of INVENTORY_FILTERS.filter((x) => x.id !== 'catalog')) {
      for (const id of filterItems(s, f.id)) expect(all).toContain(id);
    }
    for (const id of all) expect((s.inventory[id] ?? 0) > 0).toBe(true);
    // Katalog stokta olmayanlar dahil her eşyayı gösterir (zinciri keşfetmek için).
    expect(filterItems(s, 'catalog')).toEqual(ITEM_IDS);
  });

  it('keyif eşyası bir kişiye verilir, sökülebilen eşya parçalarına ayrılır', () => {
    const s = stocked();
    const [a] = activeCharacters(s);
    const give = itemActions(s, 'coffee').people.find((p) => p.charId === a!.id)!;
    const r = applyAction({ ...s, characters: s.characters.map((c) => (c.id === a!.id ? { ...c, fatigue: 60 } : c)) }, give.action!);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.characters.find((c) => c.id === a!.id)!.fatigue).toBe(40);
    expect(r.state.inventory.coffee).toBe(1);

    const info = salvageInfo(s, 'rifle')!;
    expect(info.disabledReason).toBeUndefined();
    const r2 = applyAction(s, info.action);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.inventory.rifle).toBe(1);
    expect(r2.state.inventory.weaponParts).toBe(4);
    expect(salvageInfo(s, 'wood')).toBeNull();
  });
});
