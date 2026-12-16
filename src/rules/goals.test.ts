import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import { GOALS_BY_ID, WINTER_FUEL, goalScore, goalViews, recordGoals } from './goals';
import { computeSeasonScore } from './internal';
import type { GameState } from './types';

const view = (s: GameState, id: keyof typeof GOALS_BY_ID) => goalViews(s).find((v) => v.goal.id === id)!;

describe('sezon hedefleri', () => {
  it('yeni oyunda hepsi açık, son günleri sıralı', () => {
    const s = newGame(3);
    const vs = goalViews(s);
    expect(vs.every((v) => v.status === 'active')).toBe(true);
    expect(view(s, 'winter').deadline).toBe(s.winterStart - 1);
  });

  it('son günden önce sağlanan hedef kaydedilir ve puana girer', () => {
    const s: GameState = { ...newGame(3), structures: { ...newGame(3).structures, waterFilter: 1 } };
    const done = recordGoals(s, 5);
    expect(done?.water).toBe(5);
    const withDone = { ...s, goalsDone: done };
    expect(goalScore(withDone)).toBe(GOALS_BY_ID.water.reward);
    expect(computeSeasonScore(withDone) - computeSeasonScore(s)).toBe(GOALS_BY_ID.water.reward);
  });

  it('son gün geçince artık kaydedilmez ve kaçırıldı sayılır', () => {
    const base = newGame(3);
    const s: GameState = { ...base, day: 13, structures: { ...base.structures, waterFilter: 1 } };
    expect(recordGoals(s, 13)?.water).toBeUndefined();
    expect(view({ ...base, day: 13 }, 'water').status).toBe('failed');
  });

  it('kayıtlı başarı sonradan kaybedilse de kalır (ekip küçülse bile)', () => {
    const base = newGame(3);
    const s: GameState = { ...base, goalsDone: { crew: 9 } };
    expect(view(s, 'crew').status).toBe('done');
    expect(recordGoals(s, 10)).toBe(s.goalsDone);
  });

  it('kış hedefi soba ve yakıt ister; ilerleme ikisini birden gösterir', () => {
    const base = newGame(3);
    const heater = { ...base, structures: { ...base.structures, heater: 1 }, inventory: { ...base.inventory, wood: 0, charcoal: 0 } };
    expect(GOALS_BY_ID.winter.met(heater)).toBe(false);
    expect(GOALS_BY_ID.winter.progress(heater)).toBeGreaterThanOrEqual(0.5);
    const ready = { ...heater, inventory: { ...heater.inventory, wood: WINTER_FUEL } };
    expect(GOALS_BY_ID.winter.met(ready)).toBe(true);
  });

  it('gece sonunda kaydedilir ve raporda yazar', () => {
    const base = newGame(3);
    const s: GameState = { ...base, structures: { ...base.structures, rainCollector: 1 } };
    const next = resolveTurn(s);
    expect(next.goalsDone?.water).toBe(base.day);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('Sezon hedefi tamamlandı: Temiz su'))).toBe(true);
  });
});
