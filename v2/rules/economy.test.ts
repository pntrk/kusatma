import { describe, expect, it } from 'vitest';
import { ALLY_DEFENSE, TRAP_DEFENSE } from './content';
import { act, marketIn, marketOpen, marketPrice, marketQuote, newGame } from './engine';
import { homeDefense, raidAttackBase, raidOdds, RAID_SPREAD } from './odds';
import type { GameState } from './types';

/** Sabahı yeniden kurmak için bir gün ilerletir (tüccar sabah gelir). */
function toDay(s: GameState, day: number): GameState {
  let t = s;
  while (t.day < day) {
    t = { ...t, pendingEvent: null, pendingLaw: null };
    t = act(t, { type: 'endDay' });
  }
  return { ...t, pendingEvent: null, pendingLaw: null };
}

describe('seyyar tüccar', () => {
  it('dört günde bir gelir; çete size kin tutuyorsa uğramaz', () => {
    const s = newGame(11);
    expect(marketOpen({ ...s, day: 4 })).toBe(true);
    expect(marketOpen({ ...s, day: 5 })).toBe(false);
    expect(marketIn({ ...s, day: 5 })).toBe(3);
    expect(marketOpen({ ...s, day: 8, rep: { ...s.rep, gang: -2 } })).toBe(false);
  });

  it('yakıt sonbaharda ucuz, kışın pahalı; son baskıda ilaç pahalı', () => {
    const s = newGame(11);
    const fuel = (day: number) => marketPrice({ ...s, day }, 'fuel');
    expect(fuel(14)).toBeGreaterThan(fuel(6) * 1.8);
    expect(marketPrice({ ...s, day: 26 }, 'meds')).toBeGreaterThan(marketPrice({ ...s, day: 6 }, 'meds'));
  });

  it('takas: verilen gider, alınan gelir, tüccarın malı azalır; stoktan fazlası alınamaz', () => {
    let s = toDay(newGame(12, 'easy'), 4);
    expect(s.market?.day).toBe(4);
    s.stock.water = 20;
    const got = marketQuote(s, 'water', 8, 'fuel');
    expect(got).toBeGreaterThan(0);
    const before = { water: s.stock.water, fuel: s.stock.fuel, left: s.market!.stock.fuel };
    s = act(s, { type: 'market', give: 'water', giveN: 8, get: 'fuel' });
    expect(s.stock.water).toBe(before.water - 8);
    expect(s.stock.fuel).toBeCloseTo(before.fuel + got, 5);
    expect(s.market!.stock.fuel).toBe(before.left - got);
    // Ertesi gün tüccar gider
    expect(() => act(toDay(s, 5), { type: 'market', give: 'water', giveN: 2, get: 'food' })).toThrow();
  });
});

describe('savunma', () => {
  it('püskürtme şansı motorun zarıyla aynı: savunma ≥ saldırı olan zar yüzlerinin oranı', () => {
    const s = newGame(13);
    s.day = 15;
    s.structures.door = 1;
    const r = raidOdds(s);
    const base = raidAttackBase(1);
    expect(r.repel).toBe(RAID_SPREAD.filter((k) => r.defense >= base + k).length / 5);
  });

  it('kapı tuzağı ve dost komşu savunmaya eklenir; tuzak baskında harcanır', () => {
    const s = newGame(13);
    const d0 = homeDefense(s);
    s.gear.traps = 2;
    s.neighbors[0]!.attitude = 2;
    expect(homeDefense(s)).toBeCloseTo(d0 + 2 * TRAP_DEFENSE + ALLY_DEFENSE, 5);
    expect(raidOdds(s).defenseParts.map((p) => p.label).join(' ')).toMatch(/tuzağı.*yardıma gelir/);

    // Baskını zorla: her gece baskın olsun diye çete kin tutsun, mahallede iz olsun
    let t = { ...s, rep: { ...s.rep, gang: -3 }, noise: { ...s.noise, oldQuarter: 10 } } as GameState;
    let raided = false;
    for (let i = 0; i < 12 && !raided; i++) {
      const before = t.gear.traps ?? 0;
      const raids = t.stats.raidsRepelled + t.stats.raidsLost;
      t = act({ ...t, pendingEvent: null, pendingLaw: null }, { type: 'endDay' });
      if (t.stats.raidsRepelled + t.stats.raidsLost > raids) {
        raided = true;
        expect(t.gear.traps).toBe(before - 1);
        expect(t.log.some((l) => l.kind === 'raid' && /tuzak/.test(l.text) && /yardıma koştu/.test(l.text))).toBe(true);
      }
    }
    expect(raided).toBe(true);
  });
});
