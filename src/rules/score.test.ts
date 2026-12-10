import { describe, expect, it } from 'vitest';
import { applyAction, newGame } from './index';
import { attackScore, defenseBreakdown, defenseScore, raidOdds } from './score';
import type { GameAction, GameState } from './types';

const act = (s: GameState, a: GameAction) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe('saldırı ve savunma puanı', () => {
  it('nöbetçi, barikat ve tuzak savunma puanını artırır; evden çıkan düşürür', () => {
    const s = newGame(3);
    const [a, b] = s.characters;
    const asleep = act(act(s, { type: 'setNightTask', charId: a!.id, task: { kind: 'sleep' } }), { type: 'setNightTask', charId: b!.id, task: { kind: 'sleep' } });
    const guarded = act(asleep, { type: 'setNightTask', charId: a!.id, task: { kind: 'guard' } });
    expect(defenseScore(guarded)).toBeGreaterThanOrEqual(defenseScore(asleep));
    const barricade: GameState = { ...asleep, structures: { ...asleep.structures, barricade: 1 }, inventory: { ...asleep.inventory, bearTrap: 1 } };
    expect(defenseScore(barricade)).toBeGreaterThan(defenseScore(asleep));
    const out = act(asleep, { type: 'setNightTask', charId: a!.id, task: { kind: 'scavenge', locationId: 'elderly', stance: 'cautious', weapon: 'knife' } });
    expect(defenseBreakdown(out).home).toBe(1);
    expect(defenseScore(out)).toBeLessThan(defenseScore(asleep));
  });

  it('silah saldırı puanını artırır; eşit puanda kazanma yazı tura, ev avantajı savunanı öne geçirir', () => {
    const s = newGame(3);
    const c = s.characters[0]!;
    expect(attackScore(s, c, 'knife')).toBeGreaterThan(attackScore(s, c, 'none'));
    expect(raidOdds(10, 10)).toBe(50);
    expect(raidOdds(10, 10, 1.3)).toBeLessThan(50);
  });
});
