import { describe, expect, it } from 'vitest';
import { backpackSlotBreakdown, isWeak, newGame, resolveTurn, type GameState } from './index';

function base(seed: number): GameState {
  const s = newGame(seed);
  return { ...s, pendingDilemma: null, cityEvents: [] };
}

describe('bitkinlik: uzun açlık güç ve çanta kaybettirir', () => {
  it('günlerce aç kalan bitkin düşer, çantası küçülür', () => {
    const s = base(41);
    const c = s.characters[0];
    const fresh = backpackSlotBreakdown(c, s).totalSlots;
    const weak = { ...c, weakDays: 3 };
    expect(isWeak(weak)).toBe(true);
    expect(backpackSlotBreakdown(weak, s).totalSlots).toBeLessThan(fresh);
  });

  it('aç geçen gece sayacı artırır, doyunca azalır', () => {
    const s = base(42);
    const hungry: GameState = {
      ...s,
      inventory: { ...s.inventory, meal: 0, canned: 0, rawFood: 0, vegetables: 0 },
      characters: s.characters.map((c) => ({ ...c, hunger: 70 })),
    };
    const next = resolveTurn(hungry);
    expect(next.characters.some((c) => (c.weakDays ?? 0) > 0)).toBe(true);
    const fed: GameState = {
      ...s,
      characters: s.characters.map((c) => ({ ...c, hunger: 0, weakDays: 2 })),
    };
    const after = resolveTurn(fed);
    expect(after.characters.every((c) => c.status !== 'active' || (c.weakDays ?? 0) < 2)).toBe(true);
  });
});

describe('kilerden gizlice yemek', () => {
  function tempted(seed: number, guard: boolean): GameState {
    const s = base(seed);
    return {
      ...s,
      characters: s.characters.map((c, i) => ({
        ...c,
        morale: i === 0 ? 10 : 70,
        orders: { ...c.orders, night: guard && i === 1 ? { kind: 'guard' } : { kind: 'rest' } },
      })) as GameState['characters'],
    };
  }
  const stolen = (st: GameState) => st.reports[0].entries.some((e) => /gizlice yemiş/.test(e.text));

  it('morali çökmüş biri nöbetçi yokken ara sıra kilerden yer', () => {
    const n = Array.from({ length: 60 }, (_, i) => stolen(resolveTurn(tempted(300 + i, false)))).filter(Boolean).length;
    expect(n).toBeGreaterThan(5);
  });

  it('nöbetçi varken çoğu zaman engellenir', () => {
    const free = Array.from({ length: 60 }, (_, i) => stolen(resolveTurn(tempted(300 + i, false)))).filter(Boolean).length;
    const guarded = Array.from({ length: 60 }, (_, i) => stolen(resolveTurn(tempted(300 + i, true)))).filter(Boolean).length;
    expect(guarded).toBeLessThan(free);
  });
});
