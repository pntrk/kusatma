import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './rules';
import { goalContention, goalNextStep } from './goalsUi';

describe('hedef adımları ve ortak malzeme', () => {
  it('başlangıçta hurda birden çok hedefe yetmez', () => {
    const s = newGame(1);
    const scrap = goalContention(s).find((c) => c.item === 'scrap');
    expect(scrap).toBeTruthy();
    expect(scrap!.goals.length).toBeGreaterThan(1);
    expect(scrap!.need).toBeGreaterThan(scrap!.have);
  });

  it('malzeme yoksa eksik ve nereden bulunacağı yazar', () => {
    const s: GameState = { ...newGame(1), inventory: {} };
    const step = goalNextStep(s, 'door')!;
    expect(step.shortages.length).toBeGreaterThan(0);
    expect(step.shortages.every((x) => x.missing > 0)).toBe(true);
    expect(step.shortages.some((x) => x.source)).toBe(true);
    expect(step.screen).toBe('city');
  });

  it('tamamlanan hedefin adımı yok, kuyruktaki yapı ikinci kez istenmez', () => {
    const base = newGame(1);
    expect(goalNextStep({ ...base, goalsDone: { water: 2 } }, 'water')).toBeNull();
    const queued: GameState = { ...base, craftQueue: [{ recipeId: 'build_steelDoor', progress: 0 }] as GameState['craftQueue'] };
    expect(goalNextStep(queued, 'door')!.queued).toBe(true);
  });
});
