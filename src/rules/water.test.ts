import { describe, expect, it } from 'vitest';
import { LOCATIONS, LOCATION_IDS, applyAction, craftBlocker, newGame, resolveTurn, waterCapacity, type GameState } from './index';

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

describe('su deposu', () => {
  it('bidonlara sığmayan su dökülür, su deposu kapasiteyi artırır', () => {
    const base = thirstyGame(12, { dirtyWater: 40, cleanWater: 0 });
    const noTank = resolveTurn(base);
    const total = (s: GameState) => (s.inventory.cleanWater ?? 0) + (s.inventory.dirtyWater ?? 0);
    expect(total(noTank)).toBeLessThanOrEqual(waterCapacity(noTank.structures));
    expect(noTank.reports[0].entries.some((e) => /döküldü/.test(e.text))).toBe(true);
    const withTank = resolveTurn({ ...base, structures: { ...base.structures, waterTank: 1 } });
    expect(total(withTank)).toBeGreaterThan(total(noTank));
  });

  it('plastik depo bulunur ve atölyede su deposuna dönüşür', () => {
    const s = newGame(3);
    expect(craftBlocker(s, 'build_waterTank')).not.toBeNull();
    const withItem = { ...s, inventory: { ...s.inventory, plasticTank: 1, parts: 2 } };
    expect(craftBlocker(withItem, 'build_waterTank')).toBeNull();
    expect(LOCATION_IDS.some((id) => (LOCATIONS[id].stock.plasticTank ?? 0) > 0)).toBe(true);
  });
});
