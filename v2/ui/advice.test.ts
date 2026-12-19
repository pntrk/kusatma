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

describe('ilk günler yol haritası', () => {
  it('önce filtre, sonra soba, sonra kış deposunu gösterir', async () => {
    const { firstDays } = await import('./advice');
    const s = newGame(5);
    expect(firstDays(s)[0]!.text).toMatch(/su filtresi/);
    s.structures.filter = 1;
    expect(firstDays(s)[0]!.text).toMatch(/soba/);
    s.structures.stove = 1;
    s.stock.fuel = 6;
    expect(firstDays(s)[0]!.text).toMatch(/6\/15/);
    s.stock.fuel = 20;
    expect(firstDays(s)).toEqual([]);
    s.day = 12;
    s.stock.fuel = 0;
    expect(firstDays(s)).toEqual([]);
  });
});

describe('sağlam kapı ısıyı tutar', () => {
  it('kışın günlük yakıt ihtiyacını 0,25 azaltır, sonbaharda değiştirmez', async () => {
    const { fuelNeed } = await import('../rules/content');
    expect(fuelNeed(12, true)).toBeCloseTo(fuelNeed(12) - 0.25);
    expect(fuelNeed(7, true)).toBe(fuelNeed(7));
  });
});
