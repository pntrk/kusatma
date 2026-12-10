import { describe, expect, it } from 'vitest';
import { CHORES, applyAction, chorePlan, newGame, resolveTurn, type GameState } from './index';

function home(seed: number, patch: Partial<GameState> = {}): GameState {
  const s = newGame(seed);
  return {
    ...s,
    pendingDilemma: null,
    cityEvents: [],
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, day: { kind: 'craft' as const } } })),
    ...patch,
  };
}

describe('ev işleri sırası', () => {
  it('emek yetmezse sırada geride kalan iş yapılmaz; sıra değişince öteki yapılır', () => {
    const s = home(11, { grime: 1, inventory: { ...newGame(11).inventory, dirtyWater: 4, wood: 5 } });
    // Bir kişi ev işlerinde: 4 emek. Su kaynat (2) + temizlik (2) sığar, kiler sığmaz.
    const one: GameState = {
      ...s,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, fatigue: 0, orders: { ...c.orders, day: { kind: 'chores' } } } : c)),
      choreOrder: ['boil', 'clean', 'pantry'],
    };
    const plan = chorePlan(one);
    expect(plan.labor).toBe(CHORES.labor.worker);
    expect(plan.rows.find((r) => r.id === 'boil')?.done).toBe(true);
    expect(plan.rows.find((r) => r.id === 'clean')?.done).toBe(true);
    const pantry = plan.rows.find((r) => r.id === 'pantry')!;
    if (pantry.needed) expect(pantry.done).toBe(false);

    const reordered = applyAction(one, { type: 'setChoreOrder', order: ['pantry', 'clean', 'boil'] });
    expect(reordered.ok).toBe(true);
    if (reordered.ok && pantry.needed) {
      const p2 = chorePlan(reordered.state);
      expect(p2.rows.find((r) => r.id === 'pantry')?.done).toBe(true);
      expect(p2.rows.find((r) => r.id === 'boil')?.done).toBe(false);
    }
  });

  it('su kaynatma ham suyu içme suyuna çevirir, temizlik kiri sıfırlar', () => {
    const s = home(12, { grime: 2, inventory: { ...newGame(12).inventory, dirtyWater: 4, cleanWater: 0, wood: 5 } });
    const one: GameState = {
      ...s,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, fatigue: 0, orders: { ...c.orders, day: { kind: 'chores' } } } : { ...c, thirst: 0 })),
      choreOrder: ['boil', 'clean'],
    };
    const next = resolveTurn(one);
    expect(next.choresDone).toEqual(expect.arrayContaining(['boil', 'clean']));
    expect(next.grime).toBe(0);
    expect(next.reports[0].entries.some((e) => /kaynatılıp saklandı/.test(e.text))).toBe(true);
  });

  it('kimse temizlemezse kir birikir, oda pislenince moral düşer', () => {
    let s = home(13, { choreOrder: [] });
    for (let i = 0; i < CHORES.grime.dirtyFrom; i++) {
      s = resolveTurn({ ...s, pendingDilemma: null, characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, day: { kind: 'craft' } } })) });
    }
    expect(s.grime).toBeGreaterThanOrEqual(CHORES.grime.dirtyFrom);
    expect(s.reports[0].entries.some((e) => /temizlenmedi/.test(e.text))).toBe(true);
  });

  it('geçersiz ve tekrarlı iş sırası temizlenir', () => {
    const s = home(14);
    const res = applyAction(s, { type: 'setChoreOrder', order: ['clean', 'clean', 'nope' as never, 'mend'] });
    expect(res.ok && res.state.choreOrder).toEqual(['clean', 'mend']);
  });
});
