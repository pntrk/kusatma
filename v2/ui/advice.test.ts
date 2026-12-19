import { describe, expect, it } from 'vitest';
import { newGame } from '../rules/engine';
import { advise } from './advice';

describe('bodrum danışmanı', () => {
  it('biten suyu en üstte, kritik olarak söyler', () => {
    const s = newGame(3);
    s.stock.water = 0.5;
    const a = advise(s);
    expect(a[0]!.level).toBe('crit');
    expect(a[0]!.text).toMatch(/^Su bu gece bitiyor/);
  });
  it('kış yaklaşırken soba yoksa uyarır, en fazla üç uyarı verir', () => {
    const s = newGame(3);
    s.day = 8;
    s.stock.water = 1;
    s.stock.food = 1;
    s.stock.fuel = 0.2;
    const a = advise(s);
    expect(a.length).toBeLessThanOrEqual(3);
    const all = advise({ ...s, stock: { ...s.stock, water: 50, food: 50, fuel: 50 } });
    expect(all.some((x) => x.text.includes('soba yok'))).toBe(true);
  });
});
