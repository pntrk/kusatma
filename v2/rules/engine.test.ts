import { describe, expect, it } from 'vitest';
import { LAW_SCHEDULE, LOCATION_IDS, MAX_TEAM } from './content';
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
        const mem = c.effect?.memory ?? c.gamble?.win.memory;
        if (mem) expect(EVENTS_BY_ID[mem.eventId]).toBeDefined();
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

describe('mantık düzeltmeleri', () => {
  const skipEvent = (s: GameState) =>
    s.pendingEvent ? act(s, { type: 'chooseEvent', choice: EVENTS_BY_ID[s.pendingEvent.id]!.choices.findIndex((c) => !c.requires) }) : s;

  it('aynı kaynak kendisiyle takas edilemez, kesirli takas yok', () => {
    const s = newGame(1, 'normal', ['merchant', 'cook', 'student']);
    expect(tryAct(s, { type: 'trade', neighbor: 'hilal', give: 'food', giveN: 1, get: 'food' }).ok).toBe(false);
    expect(tryAct(s, { type: 'trade', neighbor: 'hilal', give: 'parts', giveN: 1.5, get: 'food' }).ok).toBe(false);
    expect(tryAct(s, { type: 'gift', neighbor: 'hilal', res: 'food', n: 0.1 }).ok).toBe(false);
  });

  it('bahçe ev işi yapan olmadan da verir, kışın vermez', () => {
    const base = newGame(4, 'normal', ['doctor', 'cook', 'student']);
    const withGarden = (day: number): GameState => ({
      ...base,
      day,
      structures: { ...base.structures, garden: 1 },
      gardenDay: 1,
      noise: { ...base.noise },
      pendingEvent: null,
      pendingLaw: null,
      ration: 0,
    });
    const autumn = withGarden(5);
    const winter = withGarden(14);
    const fa = act(autumn, { type: 'endDay' });
    const fw = act(winter, { type: 'endDay' });
    // Tayın sıfır: yiyecek yalnız bahçeden artabilir (olaylar sabah, seçilmeden önce sayılmaz).
    expect(fa.stock.food).toBeGreaterThanOrEqual(autumn.stock.food + 1);
    expect(fw.stock.food).toBeLessThanOrEqual(winter.stock.food);
  });

  it('eve baskında dışarıdaki gece ekibi yaralanmaz', () => {
    for (let seed = 0; seed < 40; seed++) {
      let s = skipEvent(newGame(seed, 'normal', ['athlete', 'student', 'retiree']));
      s = { ...s, noise: { ...s.noise, oldQuarter: 10 }, rep: { ...s.rep, gang: -3 }, day: 27 };
      s = act(s, { type: 'planNight', plan: { team: ['athlete', 'student'], target: { kind: 'loc', id: 'school' }, approach: 'quiet', focus: null } });
      const next = act(s, { type: 'endDay' });
      const raid = next.log.filter((l) => l.day === 27 && l.kind === 'raid');
      for (const l of raid) {
        expect(l.text).not.toContain('Burak');
        expect(l.text).not.toContain('İrem');
      }
    }
  });

  it('kişiye bağlı anı, o kişi gittiyse gelmez', () => {
    let s = newGame(5, 'normal', ['doctor', 'cook', 'student']);
    s = { ...s, pendingEvent: null, pendingLaw: null, memories: [{ eventId: 'letterReply', dueDay: 2, person: 'cook' }] };
    s.people.find((p) => p.id === 'cook')!.status = 'gone';
    const next = act(s, { type: 'endDay' });
    expect(next.pendingEvent?.id).not.toBe('letterReply');
    expect(next.memories).toHaveLength(0);
  });

  it('ailesini aramaya giden için ayrı sonsöz', async () => {
    const { personEpilogue } = await import('../ui/epilogue');
    const s = newGame(5);
    const who = alive(s)[0]!;
    s.pendingEvent = { id: 'familyRumor', person: who.id };
    const after = act(s, { type: 'chooseEvent', choice: 0 });
    const p = after.people.find((x) => x.id === who.id)!;
    expect(p.leftFor).toBe('family');
    expect(personEpilogue(after, p)).toContain('kız kardeşini');
  });
});
