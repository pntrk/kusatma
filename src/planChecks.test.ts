import { describe, expect, it } from 'vitest';
import { newGame, type Character, type GameState } from './rules';
import { planChecks } from './planChecks';

const ids = (s: GameState) => planChecks(s).map((c) => c.id);

const withOrders = (s: GameState, f: (c: Character, i: number) => Partial<Character['orders']>): GameState => ({
  ...s,
  characters: s.characters.map((c, i) => ({ ...c, orders: { ...c.orders, ...f(c, i) } })),
});

const scav = { kind: 'scavenge' as const, locationId: 'apartment' as const, stance: 'cautious' as const, weapon: 'none' as const };

describe('planChecks', () => {
  it('herkes dışarıdaysa boş sığınak uyarısı verir', () => {
    expect(ids(withOrders(newGame(1), () => ({ night: scav })))).toContain('empty-home');
  });

  it('aynı yere giden iki kişiyi bildirir', () => {
    const s = withOrders(newGame(1), (_c, i) => (i < 2 ? { night: scav } : {}));
    expect(ids(s)).toContain('same-loc-apartment');
  });

  it('kuyruk boşken atölyedekileri uyarır, kuyruk doluyken uyarmaz', () => {
    const base = withOrders(newGame(1), (_c, i) => (i === 0 ? { day: { kind: 'craft' } } : { day: { kind: 'rest' } }));
    expect(ids({ ...base, craftQueue: [] })).toContain('idle-craft');
    expect(ids({ ...base, craftQueue: [{ recipeId: 'cook_meal', progress: 0 }] as GameState['craftQueue'] })).not.toContain(
      'idle-craft',
    );
  });

  it('yaralı dışarı çıkınca uyarır', () => {
    const base = newGame(1);
    const s: GameState = {
      ...base,
      characters: base.characters.map((c, i) => (i === 0 ? { ...c, wound: 1 as const, orders: { ...c.orders, night: scav } } : c)),
    };
    expect(planChecks(s).find((c) => c.id === 'unfit-out')?.tone).toBe('warn');
  });

  it('su azken kimse su taşımıyorsa uyarır', () => {
    const s = withOrders({ ...newGame(1), inventory: {} }, () => ({ day: { kind: 'rest' } }));
    expect(ids(s)).toContain('no-water');
  });

  it('uyarılar bilgilerden önce gelir', () => {
    const s = withOrders({ ...newGame(1), inventory: {} }, () => ({ night: scav, day: { kind: 'craft' } }));
    const tones = planChecks(s).map((c) => c.tone);
    expect(tones).toEqual([...tones].sort((a, b) => (a === b ? 0 : a === 'warn' ? -1 : 1)));
  });

  it('bitmiş oyunda boş döner', () => {
    expect(planChecks({ ...newGame(1), gameOver: { reason: 'allDead', score: 0 } })).toEqual([]);
  });
});
