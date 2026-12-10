import { describe, expect, it } from 'vitest';
import { ITEM_ROLES, characterPowerBreakdown, defenderFromCharacter, newGame, resolveTurn, trailChance, type GameState } from './index';

describe('az kullanılan eşyaların görevi', () => {
  it('maymuncuk keşifte iz bırakmayı azaltır', () => {
    const c = newGame(1).characters[0];
    const bare = trailChance({ ...c, equipment: { ...c.equipment, tool: 'none' } }, 'aggressive', 'search', 4);
    const pick = trailChance({ ...c, equipment: { ...c.equipment, tool: 'lockpick' } }, 'aggressive', 'search', 4);
    expect(pick).toBeCloseTo(bare * ITEM_ROLES.lockpickTrailMult);
  });

  it('kahve varken nöbetçi baskını daha kolay fark eder', () => {
    const s = newGame(2);
    const c = { ...s.characters[0], orders: { ...s.characters[0].orders, night: { kind: 'guard' as const } } };
    const without = defenderFromCharacter(c, 'none', false, true, { ...s, inventory: { ...s.inventory, coffee: 0 } });
    const withCoffee = defenderFromCharacter(c, 'none', false, true, { ...s, inventory: { ...s.inventory, coffee: 2 } });
    expect((withCoffee.vigilance ?? 0) - (without.vigilance ?? 0)).toBeCloseTo(ITEM_ROLES.coffeeGuard.detect);
  });

  it('ağrı kesici yaralının dışarıda güç cezasını yarıya indirir', () => {
    const s = newGame(3);
    const base = s.characters[0];
    const c = { ...base, wound: 2 as const, orders: { ...base.orders, night: { kind: 'scavenge' as const, locationId: 'market' } } } as unknown as GameState['characters'][0];
    const none = characterPowerBreakdown(c, 'none', false, { ...s, inventory: { ...s.inventory, painkillers: 0 } });
    const pk = characterPowerBreakdown(c, 'none', false, { ...s, inventory: { ...s.inventory, painkillers: 1 } });
    expect(pk.equippedPower10).toBeGreaterThan(none.equippedPower10);
  });

  it('bandaj yoksa yara alkolle temizlenir, mikrop kapan azalır', () => {
    const run = (alcohol: number) =>
      Array.from({ length: 80 }, (_, i) => {
        const s = newGame(500 + i);
        const st: GameState = {
          ...s,
          pendingDilemma: null,
          cityEvents: [],
          inventory: { ...s.inventory, bandage: 0, sterileKit: 0, alcohol },
          characters: s.characters.map((c, j) => (j === 0 ? { ...c, wound: 2 as const, specialCondition: 'none' as const } : c)),
        };
        return resolveTurn(st).characters[0].specialCondition === 'infection';
      }).filter(Boolean).length;
    expect(run(3)).toBeLessThan(run(0));
  });
});
