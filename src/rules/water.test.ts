import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn, type GameState } from './index';

function thirstyGame(seed: number, inv: Partial<GameState['inventory']>): GameState {
  const s = newGame(seed);
  return {
    ...s,
    pendingDilemma: null,
    cityEvents: [],
    inventory: { ...s.inventory, cleanWater: 0, dirtyWater: 0, ...inv },
    characters: s.characters.map((c) => ({ ...c, thirst: 60, illness: 0 as const })),
  };
}

describe('su: kaynatılan ham su içme suyu sayılır', () => {
  it('yakıt varken ham su kaynatılır, kimse sudan hastalanmaz', () => {
    for (let i = 0; i < 40; i++) {
      const next = resolveTurn(thirstyGame(900 + i, { dirtyWater: 6, wood: 6 }));
      expect(next.reports[0].entries.some((e) => /çiğ su içti/.test(e.text))).toBe(false);
    }
  });

  it('yakıt yoksa çiğ içilir ve hastalık yapabilir', () => {
    const sick = Array.from({ length: 40 }, (_, i) =>
      resolveTurn(thirstyGame(900 + i, { dirtyWater: 6, wood: 0, charcoal: 0 })).reports[0].entries.some((e) =>
        /çiğ su içti/.test(e.text),
      ),
    ).filter(Boolean).length;
    expect(sick).toBeGreaterThan(0);
  });

  it('hemen içirmede ham su kaynatılır: yakıt harcar, yakıt yoksa reddedilir', () => {
    const s = thirstyGame(5, { dirtyWater: 2, wood: 3 });
    const c = s.characters[0];
    const res = applyAction(s, { type: 'useItem', item: 'dirtyWater', charId: c.id });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.inventory.wood ?? 0).toBeLessThan(3);
      expect(res.state.characters[0].thirst).toBe(10);
    }
    const dry = thirstyGame(5, { dirtyWater: 2, wood: 0, charcoal: 0 });
    expect(applyAction(dry, { type: 'useItem', item: 'dirtyWater', charId: c.id }).ok).toBe(false);
  });

  it('gündüz çeşmeden su taşıyan depoya su getirir', () => {
    const s = thirstyGame(8, {});
    const planned: GameState = {
      ...s,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, thirst: 0, orders: { ...c.orders, day: { kind: 'water' } } } : c)),
    };
    const next = resolveTurn(planned);
    expect(next.reports[0].entries.some((e) => /çeşmesinden \d+ bidon/.test(e.text))).toBe(true);
  });
});
