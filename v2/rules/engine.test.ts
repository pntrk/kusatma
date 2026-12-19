import { describe, expect, it } from 'vitest';
import { LAW_SCHEDULE, LOCATION_IDS, MAX_TEAM, RES_VALUE } from './content';
import { act, alive, newGame, tradeQuote, tryAct } from './engine';
import { CALENDAR_EVENTS, EVENTS, EVENTS_BY_ID } from './events';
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

describe('mantık hataları (düzeltilenler)', () => {
  it('komşuyla takasta yiyecek ↔ parça döngüsü kaynak üretmez', () => {
    for (const att of [-1, 0, 1, 2, 3])
      for (const crew of [['doctor', 'cook', 'student'], ['merchant', 'cook', 'student']] as const) {
        const s = newGame(1, 'normal', [...crew]);
        s.neighbors = s.neighbors.map((n) => ({ ...n, attitude: att, food: 99, parts: 99 }));
        for (let x = 1; x <= 30; x++) {
          const food = tradeQuote(s, 'hilal', 'parts', x, 'food');
          expect(food * RES_VALUE.food).toBeLessThanOrEqual(x * RES_VALUE.parts);
          const parts = tradeQuote(s, 'hilal', 'food', x, 'parts');
          expect(parts * RES_VALUE.parts).toBeLessThanOrEqual(x * RES_VALUE.food);
        }
      }
  });

  it('tek bir öğün hediye komşunun tutumunu değiştirmez, iki öğün değiştirir', () => {
    const s = newGame(1, 'normal', ['doctor', 'cook', 'student']);
    expect(tryAct(s, { type: 'gift', neighbor: 'kuyu', res: 'food', n: 1 }).ok).toBe(false);
    const after = act(s, { type: 'gift', neighbor: 'kuyu', res: 'food', n: 2 });
    expect(after.neighbors.find((n) => n.id === 'kuyu')!.attitude).toBe(s.neighbors.find((n) => n.id === 'kuyu')!.attitude + 1);
  });

  it('bahçe kimse ilgilenmese de ürün verir, kışın yalnız ilgilenilirse', () => {
    const s = newGame(2, 'normal', ['doctor', 'cook', 'student']);
    s.structures.garden = 1;
    s.gardenDay = 1;
    s.day = 8;
    s.ration = 0;
    const out = act(s, { type: 'endDay' });
    expect(out.stock.food).toBeCloseTo(s.stock.food + 1, 5);
    const w = { ...structuredClone(s), day: 14 };
    expect(act(w, { type: 'endDay' }).stock.food).toBeCloseTo(s.stock.food, 5);
  });

  it('"Silah evde kalır" kuralında silahlar komşu baskınına katılmaz', () => {
    const s = newGame(3, 'normal', ['veteran', 'athlete', 'student']);
    s.gear.weapons = 2;
    s.neighbors = s.neighbors.map((n) => (n.id === 'kuyu' ? { ...n, people: 8 } : n));
    const plan: NightPlan = { team: ['veteran', 'athlete'], target: { kind: 'shelter', id: 'kuyu' }, approach: 'fast', focus: 'food' };
    const armed = tripOdds(s, plan)!;
    const home = tripOdds({ ...s, laws: { arms: 'armsAtHome' } }, plan)!;
    expect(home.ok).toBeLessThan(armed.ok);
  });

  it('"Dışarı silahlı çıkılır" kuralında ekibin götürdüğü silah evi korumaz', () => {
    const s = newGame(3, 'normal', ['veteran', 'athlete', 'student']);
    s.gear.weapons = 1;
    s.laws.arms = 'armedTrips';
    s.guards = ['student'];
    const stay = raidOdds(s).defense;
    s.night = { team: ['veteran', 'athlete'], target: { kind: 'loc', id: 'bakery' }, approach: 'quiet', focus: null };
    expect(raidOdds(s).defense).toBeLessThan(stay);
  });

  it('son taarruzun güçlendirmesi ateşkes gecesine kadar sürer', () => {
    const fa = EVENTS_BY_ID.finalAssault!;
    const day = CALENDAR_EVENTS.find((c) => c.id === 'finalAssault')!.day;
    for (const c of fa.choices) expect(day + c.effect!.fortify!.nights - 1).toBeGreaterThanOrEqual(30);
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
        for (const eff of [c.effect, c.gamble?.win, c.gamble?.lose]) {
          if (eff?.memory) expect(EVENTS_BY_ID[eff.memory.eventId], `${e.id} → ${eff.memory.eventId}`).toBeDefined();
        }
      }
      // Desteden gelen her olayda koşulsuz bir seçenek olmalı ki oyun kilitlenmesin.
      if (e.deck) expect(e.choices.some((c) => !c.requires)).toBe(true);
    }
    for (const c of CALENDAR_EVENTS) expect(EVENTS_BY_ID[c.id]).toBeDefined();
  });

  it('{ad} yalnız kişiye özel olaylarda geçer', () => {
    for (const e of EVENTS) {
      if (JSON.stringify(e).includes('{ad}') && e.deck) expect(e.needsPerson, e.id).toBeDefined();
    }
  });

  it('kişiye özel olay adı doldurur ve "gitmesine izin ver" kişiyi ekipten çıkarır', () => {
    const s = newGame(5);
    const who = alive(s)[0]!;
    s.pendingLaw = null;
    s.pendingEvent = { id: 'familyRumor', person: who.id };
    const after = act(s, { type: 'chooseEvent', choice: 0 });
    expect(after.people.find((p) => p.id === who.id)!.status).toBe('gone');
    expect(after.people.find((p) => p.id === who.id)!.left).toBe('family');
    expect(after.memories.some((m) => m.eventId === 'letterFromAcross')).toBe(true);
    const line = after.log[after.log.length - 1]!.text;
    expect(line).not.toContain('{ad}');
    expect(line).toContain(who.name.split(' ')[0]!);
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
