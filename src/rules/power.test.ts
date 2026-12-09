import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn } from './engine';
import { allocateWeapons, dailyPowerBalance, generatorRuns, isDeviceOnline, powerCapacity } from './helpers';
import { POWER } from './content';
import { homeSnapshot } from './raid';
import { coolerRunning } from './scarcity';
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

  it('cihaz şalterleri kapatıldığında güç tüketimi düşer ve ilgili sistemler devre dışı kalır', () => {
    const base = newGame(4);
    const fullGrid: GameState = {
      ...base,
      powerStorage: 40,
      structures: {
        ...base.structures,
        radio: 1,
        trapAlarm: 1,
        floodlight: 1,
        airPurifier: 1,
        cooler: 1,
      },
    };
    const allOn = dailyPowerBalance(fullGrid);
    expect(allOn.consumed).toBe(
      POWER.costs.nightLights +
        POWER.costs.radio +
        POWER.costs.trapAlarm +
        POWER.costs.floodlight +
        POWER.costs.airPurifier +
        POWER.costs.cooler,
    );
    expect(isDeviceOnline(fullGrid, 'trapAlarm')).toBe(true);
    expect(isDeviceOnline(fullGrid, 'floodlight')).toBe(true);
    expect(coolerRunning(fullGrid)).toBe(true);

    // Alarm/kamera, projektör ve soğutucu şalterlerini kapat
    let switched = fullGrid;
    for (const dev of ['trapAlarm', 'floodlight', 'cooler'] as const) {
      const res = applyAction(switched, { type: 'setPowerSwitch', device: dev, enabled: false });
      expect(res.ok).toBe(true);
      if (res.ok) switched = res.state;
    }

    const afterBal = dailyPowerBalance(switched);
    expect(afterBal.consumed).toBe(
      allOn.consumed - POWER.costs.trapAlarm - POWER.costs.floodlight - POWER.costs.cooler,
    );
    expect(isDeviceOnline(switched, 'trapAlarm')).toBe(false);
    expect(isDeviceOnline(switched, 'floodlight')).toBe(false);
    expect(coolerRunning(switched)).toBe(false);

    const snap = homeSnapshot(switched, allocateWeapons(switched));
    expect(snap.alarmOnline).toBe(false);
    expect(snap.floodlight).toBe(false);
  });

  it('akü tamamen boşaldığında veya gece aydınlatma şalteri kapatıldığında karanlıkta moral düşer ve cihazlar devre dışı kalır', () => {
    const base = newGame(4);
    const blackoutState: GameState = {
      ...base,
      powerStorage: 0,
      structures: {
        ...base.structures,
        solarPanel: 0,
        generator: 0,
        dynamo: 0,
        trapAlarm: 1,
        floodlight: 1,
        airPurifier: 1,
      },
      inventory: {
        ...base.inventory,
        powerbank: 0,
      },
    };

    const next = resolveTurn(blackoutState);
    expect(next.powerStorage).toBe(0);
    const reportTexts = next.reports[0]!.entries.map((e) => e.text).join(' ');
    expect(reportTexts).toContain('Akü tamamen boşaldı');
    expect(reportTexts).toContain('alarm ve kamera sistemi');
    expect(next.characters[0]!.morale).toBeLessThan(blackoutState.characters[0]!.morale);

    // Akü dolu olsa bile gece iç aydınlatma şalteri kapatılırsa karanlık raporu düşer
    const lightsOffRes = applyAction({ ...base, powerStorage: 40 }, { type: 'setPowerSwitch', device: 'nightLights', enabled: false });
    expect(lightsOffRes.ok).toBe(true);
    if (lightsOffRes.ok) {
      const darkTurn = resolveTurn(lightsOffRes.state);
      const darkReport = darkTurn.reports[0]!.entries.map((e) => e.text).join(' ');
      expect(darkReport).toContain('Gece iç aydınlatma şalteri kapalıydı');
    }
  });
});
