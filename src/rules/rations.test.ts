import { describe, expect, it } from 'vitest';
import { SURVIVAL, applyAction, dailyFoodUse, newGame, resolveTurn, type GameState, type RationPolicy } from './index';

function hungryGame(policy: RationPolicy | undefined, hunger: number): GameState {
  const s = newGame(11);
  return {
    ...s,
    rationPolicy: policy,
    pendingDilemma: null,
    cityEvents: [],
    characters: s.characters.map((c) => ({ ...c, hunger, orders: { ...c.orders, eat: 'auto' } })),
  };
}

const food = (s: GameState) => (s.inventory.meal ?? 0) + (s.inventory.canned ?? 0) + (s.inventory.rawFood ?? 0) + (s.inventory.vegetables ?? 0);

describe('tayın düzeni', () => {
  it('ölçülü tayında tok sayılan (açlık 25) kimse yemez; doyurucuda yer', () => {
    const measured = resolveTurn(hungryGame('measured', 25));
    const generous = resolveTurn(hungryGame('generous', 25));
    expect(food(measured)).toBeGreaterThan(food(generous));
  });

  it('ölçülü tayında açlık 40 olan yer ve ertesi sabah orta açlığa varmaz', () => {
    const s = resolveTurn(hungryGame(undefined, 40));
    for (const c of s.characters.filter((x) => x.status === 'active')) expect(c.hunger).toBeLessThan(SURVIVAL.hunger.moderate);
  });

  it('kısıntıda açlık daha yavaş artar ama moral düşer', () => {
    const base = hungryGame('measured', 0);
    const strict = resolveTurn({ ...base, rationPolicy: 'strict' });
    const measured = resolveTurn(base);
    const a = strict.characters[0];
    const b = measured.characters[0];
    expect(a.hunger).toBeLessThan(b.hunger);
    expect(a.morale).toBeLessThan(b.morale);
  });

  it('günlük tüketim tahmini düzene göre değişir', () => {
    const s = hungryGame('generous', 0);
    expect(dailyFoodUse(s)).toBe(2);
    expect(dailyFoodUse({ ...s, rationPolicy: 'measured' })).toBeLessThan(2);
    expect(dailyFoodUse({ ...s, rationPolicy: 'strict' })).toBeLessThan(dailyFoodUse({ ...s, rationPolicy: 'measured' }));
  });

  it('geçersiz düzen reddedilir', () => {
    const s = newGame(1);
    expect(applyAction(s, { type: 'setRationPolicy', policy: 'strict' }).ok).toBe(true);
    expect(applyAction(s, { type: 'setRationPolicy', policy: 'feast' as RationPolicy }).ok).toBe(false);
  });
});
