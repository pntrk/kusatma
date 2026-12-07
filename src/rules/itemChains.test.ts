import { describe, expect, it } from 'vitest';
import { applyAction, newGame } from './engine';
import { activeCharacters } from './helpers';
import { burnHeat, heatStock } from './scarcity';
import type { GameState, Inventory } from './types';

describe('eşya zincirleri: kural tarafı', () => {
  it('kömür iki odun değerinde ısı verir ve önce o yanar', () => {
    const inv: Inventory = { wood: 3, charcoal: 2 };
    expect(heatStock(inv)).toBe(7);
    const { heat, used } = burnHeat(inv, 5);
    expect(heat).toBe(5);
    expect(used).toEqual({ charcoal: 2, wood: 1 });
    expect(inv).toEqual({ wood: 2 });
  });

  it('tek kalan ihtiyacı odun yoksa kömür karşılar; yakıt yetmezse eldeki yanar', () => {
    const a: Inventory = { charcoal: 2 };
    expect(burnHeat(a, 3)).toEqual({ heat: 3, used: { charcoal: 2 } });
    const b: Inventory = { wood: 1, charcoal: 1 };
    expect(burnHeat(b, 6).heat).toBe(3);
    expect(b).toEqual({});
  });

  it('takılı son eşya sökülemez; fazlası parçalarına ayrılır', () => {
    const s = newGame(3);
    const [a] = activeCharacters(s);
    const armed: GameState = {
      ...s,
      inventory: { ...s.inventory, pistol: 1 },
      characters: s.characters.map((c) => (c.id === a!.id ? { ...c, equipment: { ...c.equipment, weapon: 'pistol' } } : c)),
    };
    const blocked = applyAction(armed, { type: 'salvageItem', item: 'pistol' });
    expect(blocked.ok).toBe(false);
    const spare = applyAction({ ...armed, inventory: { ...armed.inventory, pistol: 2 } }, { type: 'salvageItem', item: 'pistol' });
    expect(spare.ok).toBe(true);
    if (!spare.ok) return;
    expect(spare.state.inventory.pistol).toBe(1);
    expect(spare.state.inventory.weaponParts ?? 0).toBe((armed.inventory.weaponParts ?? 0) + 1);
    expect(applyAction(s, { type: 'salvageItem', item: 'wood' }).ok).toBe(false);
  });

  it('keyif eşyası kişisiz kullanılamaz, kişiye verilince etkisi işler', () => {
    const s0 = newGame(5);
    const [a] = activeCharacters(s0);
    const s: GameState = {
      ...s0,
      inventory: { ...s0.inventory, alcohol: 1 },
      characters: s0.characters.map((c) => (c.id === a!.id ? { ...c, morale: 40 } : c)),
    };
    expect(applyAction(s, { type: 'useItem', item: 'alcohol' }).ok).toBe(false);
    const r = applyAction(s, { type: 'useItem', item: 'alcohol', charId: a!.id });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.characters.find((c) => c.id === a!.id)!.morale).toBe(50);
    expect(r.state.inventory.alcohol ?? 0).toBe(0);
  });
});
