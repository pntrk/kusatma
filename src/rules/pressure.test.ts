import { describe, expect, it } from 'vitest';
import { SCARCITY, buyPrice, exposureReasons, newGame, raidChance, resolveTurn, warInflation, type GameState } from './index';
import { heardText, rollCityEvent } from './turn/world';
import { Rng } from './rng';

describe('savaş enflasyonu', () => {
  it('kara borsa fiyatı kuşatma uzadıkça artar, tavanı aşmaz', () => {
    expect(warInflation(1)).toBe(1);
    expect(warInflation(20)).toBeGreaterThan(1);
    expect(warInflation(200)).toBe(SCARCITY.inflation.maxMult);
    const s = newGame(3);
    expect(buyPrice({ ...s, day: 30 }, 'canned')).toBeGreaterThan(buyPrice(s, 'canned'));
  });
});

describe('bakılmayan yara', () => {
  function woundedGame(bandages: number, seed: number): GameState {
    const s = newGame(seed);
    return {
      ...s,
      pendingDilemma: null,
      inventory: { ...s.inventory, bandage: bandages, sterileKit: 0 },
      characters: s.characters.map((c, i) =>
        i === 0
          ? { ...c, wound: 2, specialCondition: 'none', orders: { ...c.orders, day: { kind: 'rest' }, medicine: 'auto' } }
          : { ...c, orders: { ...c.orders, day: { kind: 'craft' } } },
      ),
    };
  }
  const infected = (bandages: number) =>
    Array.from({ length: 60 }, (_, i) => resolveTurn(woundedGame(bandages, 100 + i))).filter(
      (s) => s.characters[0].specialCondition === 'infection',
    ).length;

  it('sarılmayan yara zamanla mikrop kapar, sarılan kapmaz', () => {
    expect(infected(0)).toBeGreaterThan(5);
    expect(infected(3)).toBe(0);
  });
});

describe('göze batan sığınak', () => {
  it('sıcak soba dumanı, sızan ışık ve dolu kiler baskın olasılığını artırır', () => {
    const base: GameState = { ...newGame(9), day: 15, raidShieldUntil: 0, structures: { ...newGame(9).structures, heater: 1 } };
    const quiet = { ...base, heaterMode: 'save' as const, powerSwitches: { nightLights: false }, inventory: { ...base.inventory, canned: 0 } };
    const loud = { ...base, heaterMode: 'warm' as const, powerSwitches: { nightLights: true }, powerStorage: 20, inventory: { ...base.inventory, canned: 40 } };
    expect(exposureReasons(quiet)).toHaveLength(0);
    expect(exposureReasons(loud)).toHaveLength(3);
    expect(raidChance(loud, false)).toBeGreaterThan(raidChance(quiet, false));
  });
});

describe('topçu bombardımanı', () => {
  it('olay havuzunda var ve telsiz haberi var', () => {
    const rng = new Rng(1);
    const kinds = new Set(Array.from({ length: 200 }, () => rollCityEvent(rng, 10).kind));
    expect(kinds.has('shelling')).toBe(true);
    expect(heardText(rollCityEvent(new Rng(1), 10), 2)).toMatch(/^Telsiz:/);
  });
});
