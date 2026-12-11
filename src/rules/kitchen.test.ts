import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn, CREW_MAX, maxCharacters } from './index';
import { runKitchen } from './kitchen';
import type { GameState } from './types';

function withOrders(s: GameState, day: Record<string, GameState['characters'][number]['orders']['day']['kind']>): GameState {
  let next = s;
  for (const [charId, kind] of Object.entries(day)) {
    const r = applyAction(next, { type: 'setDayTask', charId, task: { kind } });
    if (!r.ok) throw new Error(r.error);
    next = r.state;
  }
  return next;
}

describe('mutfak iş bölümü', () => {
  it('ocakta ham yiyecekten sıcak yemek pişirir, ocak yoksa açık ateşte fazladan odun yakar', () => {
    const inv = { rawFood: 2, cleanWater: 6, wood: 6 };
    const stove = runKitchen({ ...inv }, { structures: { stove: 1 }, structureLevels: {} }, 2, 2, 0);
    expect(stove.made.meal).toBe(4);
    const open = { ...inv };
    const fire = runKitchen(open, { structures: {}, structureLevels: {} }, 2, 2, 0);
    expect(fire.made.meal).toBe(4);
    expect(open.wood).toBe(2);
  });

  it('içme suyu azsa önce su arıtır; yemek yeterliyse fazlasını pişirmez', () => {
    const inv = { rawFood: 5, cleanWater: 0, dirtyWater: 6, wood: 6, meal: 0 };
    const r = runKitchen(inv, { structures: { stove: 1, waterFilter: 1 }, structureLevels: {} }, 2, 3, 0);
    expect(r.done[0]).toBe('filter_water');
    const full = runKitchen({ rawFood: 5, cleanWater: 9, wood: 6, meal: 6 }, { structures: { stove: 1 }, structureLevels: {} }, 2, 3, 0);
    expect(full.made.meal ?? 0).toBe(0);
  });

  it('gündüz mutfağa verilen kişi gece raporunda yemek çıkarır', () => {
    const s = newGame(7);
    const c = s.characters[0]!;
    const next = resolveTurn(withOrders(s, { [c.id]: 'cook' }));
    const text = next.reports[0]!.entries.map((e) => e.text).join('\n');
    expect(text).toContain('Mutfakta');
  });

  it('sığınakta en çok 3 kişi kalır', () => {
    expect(CREW_MAX).toBe(3);
    expect(maxCharacters(1_000_000)).toBe(3);
  });
});
