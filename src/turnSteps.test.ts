import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './rules';
import { turnSteps } from './turnSteps';

const step = (s: GameState, id: string) => turnSteps(s).find((x) => x.id === id)!;

describe('tur akışı', () => {
  it('dört adım, her biri bir ekrana gider', () => {
    const steps = turnSteps(newGame(1));
    expect(steps.map((s) => s.id)).toEqual(['plan', 'craft', 'night', 'goal']);
  });

  it('kuyruk var ama atölyede kimse yoksa üretim uyarır', () => {
    const base = newGame(1);
    const s: GameState = {
      ...base,
      craftQueue: [{ recipeId: 'build_steelDoor', progress: 0 }] as GameState['craftQueue'],
      characters: base.characters.map((c) => ({ ...c, orders: { ...c.orders, day: { kind: 'rest' as const } } })),
    };
    expect(step(s, 'craft').tone).toBe('warn');
  });

  it('kimse dışarı çıkmıyorsa gece yapılacak görünür', () => {
    const base = newGame(1);
    const s: GameState = {
      ...base,
      characters: base.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' as const } } })),
    };
    expect(step(s, 'night').tone).toBe('todo');
  });

  it('bitmiş oyunda da hesaplanır (bileşen gizler)', () => {
    expect(turnSteps({ ...newGame(1), gameOver: { reason: 'allDead', score: 0 } }).length).toBe(4);
  });
});
