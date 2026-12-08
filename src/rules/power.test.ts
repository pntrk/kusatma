import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import { dailyPowerBalance, generatorRuns, powerCapacity } from './helpers';
import { POWER } from './content';
import type { GameState } from './types';

describe('elektrik ve aküler', () => {
  it('depolama akü grubu sayısıyla gelir; aküsüz elektrik birikmez', () => {
    const s = newGame(4);
    expect(powerCapacity(s)).toBe(2 * POWER.batteryCapacity);
    const none: GameState = { ...s, structures: { ...s.structures, batteryBank: 0 }, powerStorage: 0 };
    const next = resolveTurn(none);
    expect(next.powerStorage).toBe(0);
    expect(next.maxPowerStorage).toBe(0);
  });

  it('güneş paneli havaya bağlı: kar örtünce açık havadan az üretir', () => {
    expect(POWER.solarWeather.snow).toBeLessThan(POWER.solarWeather.rain);
    expect(POWER.solarWeather.rain).toBeLessThan(POWER.solarWeather.overcast);
    expect(POWER.solarWeather.overcast).toBeLessThan(POWER.solarWeather.dry);
    const s = newGame(4);
    expect(dailyPowerBalance(s).solar).toBeGreaterThan(0);
  });

  it('jeneratör dolu aküye yakıt yakmaz, boşalan aküde çalışır', () => {
    const base = newGame(4);
    const s: GameState = { ...base, structures: { ...base.structures, generator: 1 }, inventory: { ...base.inventory, fuel: 3 } };
    expect(generatorRuns({ ...s, powerStorage: powerCapacity(s) })).toBe(false);
    expect(generatorRuns({ ...s, powerStorage: 0 })).toBe(true);
    const full = resolveTurn({ ...s, powerStorage: powerCapacity(s) });
    expect(full.inventory.fuel).toBe(3);
  });
});
