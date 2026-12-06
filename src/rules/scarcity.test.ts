import { describe, expect, it } from 'vitest';
import {
  SCARCITY,
  coolerRunning,
  expectedSpoilage,
  heatNeed,
  newGame,
  resolveTurn,
  spoilChance,
  weatherOn,
  type GameState,
  type Weather,
} from './index';

/** Herkes uyur, kimse dışarı çıkmaz: gece yalnızca sığınağın kendi işleri olur. */
function quiet(s: GameState): GameState {
  return {
    ...s,
    pendingDilemma: null,
    pendingNewcomer: null,
    // Gece baskını depoyu karıştırmasın.
    raidShieldUntil: 999,
    cityEvents: [],
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' }, day: { kind: 'rest' } } })),
  };
}

function dayWith(s: GameState, w: Weather): number {
  for (let d = 2; d < s.winterStart - 3; d++) if (weatherOn(s, d) === w) return d;
  throw new Error(`${w} günü yok`);
}

describe('hava', () => {
  it('tohumdan türetilir, kışta yalnızca kar ya da ayaz olur, kıştan hemen önce ayaz bastırır', () => {
    const s = newGame(12);
    for (let d = 1; d <= s.seasonLength; d++) expect(weatherOn(s, d)).toBe(weatherOn({ ...s }, d));
    for (let d = s.winterStart; d <= s.winterEnd; d++) expect(['snow', 'frost']).toContain(weatherOn(s, d));
    expect(weatherOn(s, s.winterStart - 1)).toBe('frost');
  });

  it('kış dışında yağmur, kapalı ve kuru günler karışık gelir', () => {
    const seen = new Map<Weather, number>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed);
      for (let d = 1; d < s.winterStart - SCARCITY.weather.frostLeadDays; d++) {
        const w = weatherOn(s, d);
        seen.set(w, (seen.get(w) ?? 0) + 1);
      }
    }
    const total = [...seen.values()].reduce((a, b) => a + b, 0);
    expect((seen.get('rain') ?? 0) / total).toBeGreaterThan(0.25);
    expect((seen.get('dry') ?? 0) / total).toBeGreaterThan(0.2);
    expect((seen.get('overcast') ?? 0) / total).toBeGreaterThan(0.15);
  });
});

describe('su', () => {
  it('yağmur toplayıcı kuru gecede boş kalır, yağmurlu gecede 2–3 su toplar', () => {
    const base = newGame(3);
    const withCollector = (day: number): GameState =>
      quiet({ ...base, day, structures: { ...base.structures, rainCollector: 1, distiller: 0 }, inventory: { ...base.inventory, dirtyWater: 0 } });
    const dry = withCollector(dayWith(base, 'dry'));
    const afterDry = resolveTurn(dry);
    expect(afterDry.reports[0]!.entries.some((e) => e.text.includes('boş kaldı'))).toBe(true);

    const rain = withCollector(dayWith(base, 'rain'));
    const afterRain = resolveTurn(rain);
    const entry = afterRain.reports[0]!.entries.find((e) => e.text.startsWith('Yağmur toplayıcı'));
    expect(entry).toBeDefined();
    const n = Number(entry!.text.match(/(\d+) birim/)![1]);
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(3);
  });

  it('su kaynakları kirlenince kirli su daha sık hasta eder', () => {
    let clean = 0;
    let tainted = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const base = quiet(newGame(seed));
      const s: GameState = {
        ...base,
        inventory: { ...base.inventory, cleanWater: 0, dirtyWater: 10 },
        characters: base.characters.map((c) => ({ ...c, thirst: 60, illness: 0 })),
      };
      const sick = (st: GameState) => resolveTurn(st).reports[0]!.entries.filter((e) => e.text.includes('hastalandı')).length;
      clean += sick(s);
      tainted += sick({ ...s, cityEvents: [{ id: 't', kind: 'waterTaint', title: '', description: '', daysRemaining: 2 }] });
    }
    expect(tainted).toBeGreaterThan(clean * 1.4);
  });
});

describe('bozulma', () => {
  it('konserve bozulmaz; erzak dolabı ve kış bozulmayı yavaşlatır', () => {
    const s = newGame(5);
    expect(spoilChance('canned', s)).toBe(0);
    const warm = spoilChance('meal', s);
    const cooled = spoilChance('meal', { ...s, structures: { ...s.structures, cooler: 1 }, powerStorage: 50 });
    const winter = spoilChance('meal', { ...s, day: s.winterStart });
    expect(cooled).toBeCloseTo(warm * SCARCITY.coolerSpoilMult);
    expect(winter).toBeCloseTo(warm * SCARCITY.winterSpoilMult);
    expect(coolerRunning({ structures: { cooler: 1 }, powerStorage: 0 })).toBe(false);
  });

  it('bozulabilir yiyecekler gece azalır, konserve aynı kalır', () => {
    let lostMeals = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const base = quiet(newGame(seed));
      const s: GameState = {
        ...base,
        inventory: { ...base.inventory, meal: 10, canned: 6 },
        characters: base.characters.map((c) => ({ ...c, orders: { ...c.orders, eat: 'none' } })),
      };
      expect(expectedSpoilage(s)).toBeGreaterThan(1);
      const next = resolveTurn(s);
      expect(next.inventory.canned).toBe(6);
      lostMeals += 10 - (next.inventory.meal ?? 0);
    }
    expect(lostMeals).toBeGreaterThan(20);
  });
});

describe('ısınma', () => {
  it('odun ihtiyacı kalabalıkla artar', () => {
    expect(heatNeed(1)).toBe(2);
    expect(heatNeed(3)).toBe(2);
    expect(heatNeed(4)).toBe(3);
    expect(heatNeed(7)).toBe(4);
  });

  it('odun yarı yarıya yeterse soba yarım güçte yanar ve odunu bitirir', () => {
    const base = quiet(newGame(8));
    const s: GameState = {
      ...base,
      day: base.winterStart + 1,
      structures: { ...base.structures, heater: 1 },
      inventory: { ...base.inventory, wood: 1 },
    };
    const next = resolveTurn(s);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('yarım güçte'))).toBe(true);
    expect(next.inventory.wood ?? 0).toBe(0);
  });

  it('yeterli odunla soba kalabalığa göre yakar', () => {
    const base = quiet(newGame(8));
    const crew = base.characters.filter((c) => c.status === 'active').length;
    const s: GameState = {
      ...base,
      day: base.winterStart + 1,
      structures: { ...base.structures, heater: 1 },
      inventory: { ...base.inventory, wood: 10 },
    };
    const next = resolveTurn(s);
    expect(next.inventory.wood).toBe(10 - heatNeed(crew));
  });
});
