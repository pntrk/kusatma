import { describe, expect, it } from 'vitest';
import { LAW_SCHEDULE, LOCATION_IDS, MAX_TEAM } from './content';
import { act, alive, giftGain, newGame, tradeQuote, tryAct } from './engine';
import { CALENDAR_EVENTS, EVENTS, EVENTS_BY_ID, type Effect } from './events';
import { raidOdds, takeLoot, tripOdds } from './odds';
import { botDay } from '../sim/bot';
import { simulate } from '../sim/run';
import type { GameState, NightPlan } from './types';

const playOut = (seed: number) => {
  let s = newGame(seed);
  while (!s.over) s = botDay(s);
  return s;
};

describe('yeni oyun', () => {
  it('üç kişiyle birinci günden başlar', () => {
    const s = newGame(42);
    expect(s.day).toBe(1);
    expect(alive(s)).toHaveLength(3);
    expect(new Set(s.people.map((p) => p.id)).size).toBe(3);
    expect(s.over).toBeNull();
  });

  it('aynı tohum ve aynı eylemler aynı sonucu verir', () => {
    expect(playOut(7)).toEqual(playOut(7));
    expect(playOut(7)).not.toEqual(playOut(8));
  });
});

describe('eylemler', () => {
  it('gece en fazla iki kişi çıkar', () => {
    const s = newGame(1, 'normal', ['doctor', 'veteran', 'athlete']);
    const plan: NightPlan = { team: ['doctor', 'veteran', 'athlete'], target: { kind: 'loc', id: 'bakery' }, approach: 'quiet', focus: null };
    expect(MAX_TEAM).toBe(2);
    expect(tryAct(s, { type: 'planNight', plan }).ok).toBe(false);
  });

  it('nöbetçi gece ekibinden çıkarılır', () => {
    let s = newGame(1, 'normal', ['doctor', 'veteran', 'athlete']);
    s = act(s, { type: 'planNight', plan: { team: ['veteran', 'athlete'], target: { kind: 'loc', id: 'bakery' }, approach: 'quiet', focus: null } });
    s = act(s, { type: 'setGuards', ids: ['veteran'] });
    expect(s.night.team).toEqual(['athlete']);
  });

  it('bekleyen kural seçilmeden gün bitmez', () => {
    let s = newGame(3);
    while (s.day < LAW_SCHEDULE[0]!.day) {
      if (s.pendingEvent) s = act(s, { type: 'chooseEvent', choice: EVENTS_BY_ID[s.pendingEvent.id]!.choices.length - 1 });
      s = act(s, { type: 'endDay' });
    }
    expect(s.pendingLaw).toBe('share');
    expect(tryAct(s, { type: 'endDay' }).ok).toBe(false);
    const liked = act(s, { type: 'chooseLaw', law: 'equalShare' });
    expect(liked.laws.share).toBe('equalShare');
    expect(liked.pendingLaw).toBeNull();
  });

  it('atölye olmadan bir şey yapılamaz', () => {
    const s = newGame(1, 'normal', ['mechanic', 'cook', 'student']);
    expect(tryAct(s, { type: 'assign', person: 'mechanic', job: { kind: 'craft', target: 'meds' } }).ok).toBe(false);
  });

  it('yapı yeterli iş ve parçayla kurulur', () => {
    let s = newGame(5, 'normal', ['mechanic', 'engineer', 'student']);
    s = act(s, { type: 'assign', person: 'mechanic', job: { kind: 'build', target: 'stove' } });
    s = act(s, { type: 'assign', person: 'engineer', job: { kind: 'build', target: 'stove' } });
    if (s.pendingEvent) s = act(s, { type: 'chooseEvent', choice: EVENTS_BY_ID[s.pendingEvent.id]!.choices.length - 1 });
    s = act(s, { type: 'endDay' });
    expect(s.structures.stove).toBe(1);
  });

  it('komşu tutumu takas oranını değiştirir', () => {
    const s = newGame(1, 'normal', ['doctor', 'cook', 'student']);
    const friendly: GameState = { ...s, neighbors: s.neighbors.map((n) => ({ ...n, attitude: 3 })) };
    const cold: GameState = { ...s, neighbors: s.neighbors.map((n) => ({ ...n, attitude: -1 })) };
    expect(tradeQuote(friendly, 'hilal', 'parts', 6, 'food')).toBeGreaterThan(tradeQuote(cold, 'hilal', 'parts', 6, 'food'));
  });
});

describe('görünür risk', () => {
  const base = newGame(9, 'normal', ['athlete', 'student', 'retiree']);
  const plan = (p: Partial<NightPlan>): NightPlan => ({ team: ['athlete', 'student'], target: { kind: 'loc', id: 'supermarket' }, approach: 'quiet', focus: null, ...p });

  it('olasılıklar toplamı 1', () => {
    for (const id of LOCATION_IDS) {
      const o = tripOdds(base, plan({ target: { kind: 'loc', id } }))!;
      expect(o.ok + o.wounded + o.caught).toBeCloseTo(1, 5);
      expect(o.ok).toBeGreaterThan(0);
    }
  });

  it('sessiz giriş daha güvenli, hızlı giriş daha çok taşır', () => {
    const q = tripOdds(base, plan({ team: ['student'], approach: 'quiet' }))!;
    const f = tripOdds(base, plan({ team: ['student'], approach: 'fast' }))!;
    expect(q.ok).toBeGreaterThan(f.ok);
    expect(f.carry).toBeGreaterThan(q.carry);
  });

  it('güvenen ikili daha az risk alır', () => {
    const trust = { ...base, bonds: { ...base.bonds, 'athlete|student': 2 } };
    const tense = { ...base, bonds: { ...base.bonds, 'athlete|student': -2 } };
    expect(tripOdds(trust, plan({}))!.ok).toBeGreaterThan(tripOdds(tense, plan({}))!.ok);
  });

  it('bölgedeki iz riski artırır', () => {
    const loud = { ...base, noise: { ...base.noise, centralBlvd: 9 } };
    expect(tripOdds(loud, plan({}))!.caught).toBeGreaterThan(tripOdds(base, plan({}))!.caught);
  });

  it('ganimet önce odak kaynağından alınır', () => {
    const l = takeLoot({ food: 10, water: 10, fuel: 0, meds: 2, parts: 0 }, 4, 'meds');
    expect(l.meds).toBe(2);
    expect(l.food + l.water + l.meds).toBeCloseTo(4, 5);
  });

  it('sağlam kapı ev savunmasını artırır', () => {
    const withDoor = { ...base, structures: { ...base.structures, door: 1 } };
    expect(raidOdds(withDoor).defense).toBe(raidOdds(base).defense + 4);
  });
});

describe('olay destesi', () => {
  it('her seçeneğin bir sonucu var, anılar ve takvim olayları tanımlı', () => {
    for (const e of EVENTS) {
      expect(e.choices.length).toBeGreaterThan(0);
      for (const c of e.choices) {
        expect(!!c.effect !== !!c.gamble).toBe(true);
        for (const eff of [c.effect, c.gamble?.win, c.gamble?.lose].filter((x): x is Effect => !!x)) {
          if (eff.memory) expect(EVENTS_BY_ID[eff.memory.eventId]).toBeDefined();
        }
      }
      // Desteden gelen her olayda koşulsuz bir seçenek olmalı ki oyun kilitlenmesin.
      if (e.deck) expect(e.choices.some((c) => !c.requires)).toBe(true);
    }
    for (const c of CALENDAR_EVENTS) expect(EVENTS_BY_ID[c.id]).toBeDefined();
  });
});

describe('mantık düzeltmeleri', () => {
  const skip = (s: GameState) => {
    let t = s;
    if (t.pendingLaw) t = act(t, { type: 'chooseLaw', law: LAW_SCHEDULE.find((l) => l.slot === t.pendingLaw)!.options[0] });
    if (t.pendingEvent) t = act(t, { type: 'chooseEvent', choice: EVENTS_BY_ID[t.pendingEvent.id]!.choices.findIndex((c) => !c.requires) });
    return act(t, { type: 'endDay' });
  };

  it('bahçe ev işi olmadan da her gün bir yiyecek verir, kışın vermez', () => {
    const base = newGame(11, 'normal', ['doctor', 'cook', 'student']);
    const autumn: GameState = { ...base, day: 6, structures: { ...base.structures, garden: 1 }, gardenDay: 1, stock: { ...base.stock, food: 0 }, ration: 0 };
    const noGarden: GameState = { ...autumn, structures: { ...autumn.structures, garden: 0 } };
    expect(act(autumn, { type: 'endDay' }).stock.food).toBeCloseTo(act(noGarden, { type: 'endDay' }).stock.food + 1, 5);
    const winter: GameState = { ...autumn, day: 14 };
    expect(act(winter, { type: 'endDay' }).stock.food).toBeCloseTo(act({ ...winter, structures: noGarden.structures }, { type: 'endDay' }).stock.food, 5);
  });

  it('bir sığınakla günde yalnız bir takas yapılır ve küçük takas yuvarlamayla kâr getirmez', () => {
    const s = newGame(1, 'normal', ['doctor', 'cook', 'student']);
    const t = act(s, { type: 'trade', neighbor: 'hilal', give: 'parts', giveN: 4, get: 'food' });
    expect(tryAct(t, { type: 'trade', neighbor: 'hilal', give: 'parts', giveN: 2, get: 'food' }).ok).toBe(false);
    expect(tryAct(t, { type: 'trade', neighbor: 'nalbant', give: 'parts', giveN: 2, get: 'food' }).ok).toBe(true);
    const friendly: GameState = { ...s, neighbors: s.neighbors.map((n) => ({ ...n, attitude: 3 })) };
    expect(tradeQuote(friendly, 'hilal', 'parts', 1, 'food')).toBe(0);
  });

  it('bir şişe suyla komşunun gönlü alınmaz', () => {
    const s = newGame(1, 'normal', ['doctor', 'cook', 'student']);
    expect(giftGain('water', 1)).toBe(0);
    expect(tryAct(s, { type: 'gift', neighbor: 'kuyu', res: 'water', n: 1 }).ok).toBe(false);
    expect(act(s, { type: 'gift', neighbor: 'kuyu', res: 'food', n: 2 }).neighbors.find((n) => n.id === 'kuyu')!.attitude).toBe(0);
  });

  it('ağır yaralı dinlenerek zamanla iyileşebilir', () => {
    let healed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = newGame(seed, 'easy', ['doctor', 'cook', 'student']);
      s = { ...s, people: s.people.map((p) => (p.id === 'student' ? { ...p, injury: 2 as const, health: 100 } : p)), stock: { ...s.stock, food: 50, water: 50 } };
      for (let d = 0; d < 6 && !s.over; d++) s = skip(s);
      if (s.people.find((p) => p.id === 'student')!.injury < 2) healed++;
    }
    expect(healed).toBeGreaterThan(10);
  });

  it('silahlı seferde ekibin yanındaki silah ev savunmasından düşer', () => {
    let s = newGame(2, 'normal', ['veteran', 'athlete', 'student']);
    s = { ...s, gear: { ...s.gear, weapons: 2 }, laws: { arms: 'armedTrips' } };
    const before = raidOdds(s).defense;
    s = act(s, { type: 'planNight', plan: { team: ['athlete', 'student'], target: { kind: 'loc', id: 'bakery' }, approach: 'quiet', focus: null } });
    expect(raidOdds(s).defense).toBeLessThan(before);
  });

  it('aç ve düşman komşu görünen baskın olasılığına dahil', () => {
    const s = newGame(2, 'normal', ['veteran', 'athlete', 'student']);
    const angry: GameState = { ...s, neighbors: s.neighbors.map((n) => (n.id === 'kuyu' ? { ...n, attitude: -3, food: 0 } : n)) };
    expect(raidOdds(angry).chance).toBeGreaterThan(raidOdds(s).chance);
    expect(raidOdds(angry).neighborShare).toBeGreaterThan(0);
    expect(raidOdds(s).neighborShare).toBe(0);
  });

  it('sezon silinirse gün sayacı son günde kalır; sefer günlüğünde Türkçe ek hatası yok', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = playOut(seed);
      expect(s.day).toBeLessThanOrEqual(30);
      for (const l of s.log) expect(l.text).not.toMatch(/'(da|dan|de|den)\b/);
    }
  });
});

describe('denge', () => {
  it('normal zorlukta sezonların %40–65\'i ateşkese ulaşır ve tek bir ölüm nedeni baskın değil', () => {
    const r = simulate(150, 'normal', 5000);
    const rate = r.ceasefire / r.seasons;
    expect(rate).toBeGreaterThan(0.4);
    expect(rate).toBeLessThan(0.65);
    const total = Object.values(r.deaths).reduce((a, b) => a + b, 0);
    for (const v of Object.values(r.deaths)) expect(v / total).toBeLessThan(0.42);
  });

  it('zorluk sırası korunur', () => {
    const e = simulate(80, 'easy', 7000).ceasefire;
    const n = simulate(80, 'normal', 7000).ceasefire;
    const h = simulate(80, 'hard', 7000).ceasefire;
    expect(e).toBeGreaterThan(n);
    expect(n).toBeGreaterThan(h);
  });
});
