// Mantık denetimi düzeltmelerinin testleri: takas, armağan, baskın ve silah tutarlılığı, anılar, sonsöz.
import { describe, expect, it } from 'vitest';
import { act, newGame, tradeQuote, tryAct } from './engine';
import { CALENDAR_EVENTS, EVENTS, EVENTS_BY_ID } from './events';
import { awayAtRaid, homeDefense, raidOdds, tripOdds, weaponsAtHome } from './odds';
import { personEpilogue, seasonSummary } from '../ui/epilogue';

const crew = () => newGame(5, 'normal', ['merchant', 'veteran', 'athlete']);

describe('takas ve armağan', () => {
  it('aynı kaynak kendisiyle takas edilemez (esnafla bedava parça yoktu)', () => {
    const s = crew();
    expect(tradeQuote(s, 'hilal', 'parts', 1, 'parts')).toBe(0);
    expect(tryAct(s, { type: 'trade', neighbor: 'hilal', give: 'parts', giveN: 1, get: 'parts' }).ok).toBe(false);
  });
  it('tek birimlik takas yukarı yuvarlanıp kâr getirmez', () => {
    const s = crew();
    // 1 yakıt (değer 2) karşılığında 1 yiyecek (değer 3) eskiden alınabiliyordu, üstüne esnaf +1.
    expect(tradeQuote(s, 'hilal', 'fuel', 1, 'food')).toBe(0);
  });
  it('bir yudum su ile komşunun gönlü alınmaz', () => {
    const s = crew();
    expect(tryAct(s, { type: 'gift', neighbor: 'kuyu', res: 'water', n: 1 }).ok).toBe(false);
    const after = act(s, { type: 'gift', neighbor: 'kuyu', res: 'food', n: 2 });
    expect(after.neighbors.find((n) => n.id === 'kuyu')!.attitude).toBe(1);
  });
});

describe('gece ve baskın tutarlılığı', () => {
  const planned = (approach: 'quiet' | 'fast') => {
    let s = crew();
    s.gear.weapons = 1;
    s.laws.arms = 'armedTrips';
    s = act(s, { type: 'planNight', plan: { team: ['athlete'], target: { kind: 'loc', id: 'bakery' }, approach, focus: null } });
    return act(s, { type: 'setGuards', ids: ['veteran'] });
  };
  it('silahlı çıkışta sessiz giden ekibin tabancası evde sayılmaz', () => {
    const s = planned('quiet');
    expect(awayAtRaid(s).map((p) => p.id)).toEqual(['athlete']);
    expect(weaponsAtHome(s)).toBe(0);
    const home = { ...s, laws: { ...s.laws, arms: 'armsAtHome' as const } };
    expect(weaponsAtHome(home)).toBe(1);
    expect(homeDefense(home)).toBeGreaterThan(homeDefense(s));
  });
  it('hızlı giren ekip baskın saatinde evdedir', () => {
    const s = planned('fast');
    expect(awayAtRaid(s)).toHaveLength(0);
    expect(weaponsAtHome(s)).toBe(1);
  });
  it('"silah evde kalır" kuralında komşu baskınına silah götürülmez', () => {
    let s = crew();
    s.gear.weapons = 2;
    s = act(s, { type: 'planNight', plan: { team: ['veteran', 'athlete'], target: { kind: 'shelter', id: 'kuyu' }, approach: 'quiet', focus: null } });
    const armed = tripOdds(s, s.night)!;
    const unarmed = tripOdds({ ...s, laws: { arms: 'armsAtHome' } }, s.night)!;
    expect(unarmed.ok).toBeLessThan(armed.ok);
  });
  it('düşman komşunun baskın olasılığı ekranda görünen sayının içinde', () => {
    const s = crew();
    const n = s.neighbors.find((x) => x.id === 'kuyu')!;
    const base = raidOdds(s).chance;
    n.attitude = -3;
    n.food = 0;
    const r = raidOdds(s);
    expect(r.factors.some((f) => f.label.includes('komşu'))).toBe(true);
    expect(r.chance).toBeGreaterThanOrEqual(base + 0.19);
  });
  it('dışarıdaki ekip evdeki baskında yaralanmaz', () => {
    // Çok sayıda tohumla: baskın kaybedilen her gecede yaralanan, dışarıda olmayan biri olmalı.
    for (let seed = 1; seed < 400; seed++) {
      let s = newGame(seed, 'hard', ['student', 'retiree', 'athlete']);
      s.noise.oldQuarter = 10;
      s.rep.gang = -3;
      s = act(s, { type: 'planNight', plan: { team: ['athlete'], target: { kind: 'loc', id: 'apartment' }, approach: 'quiet', focus: null } });
      const before = s.people.find((p) => p.id === 'athlete')!.injury;
      const after = act(s, { type: 'endDay' });
      const raid = after.log.find((l) => l.kind === 'raid' && l.day === 1);
      const tripHurt = after.log.some((l) => l.kind === 'night' && l.day === 1 && /yaral|ağır/.test(l.text));
      if (raid && !tripHurt) expect(after.people.find((p) => p.id === 'athlete')!.injury).toBe(before);
    }
  });
});

describe('olay destesi ve anılar', () => {
  it('her anı olayı tanımlı ve desteye girmiyor', () => {
    for (const e of EVENTS)
      for (const c of e.choices)
        for (const eff of [c.effect, c.gamble?.win, c.gamble?.lose])
          if (eff?.memory) {
            expect(EVENTS_BY_ID[eff.memory.eventId], `${e.id} → ${eff.memory.eventId}`).toBeDefined();
            expect(EVENTS_BY_ID[eff.memory.eventId]!.deck).toBeFalsy();
          }
    for (const c of CALENDAR_EVENTS) expect(EVENTS_BY_ID[c.id]).toBeDefined();
  });
  it('olay kimlikleri tekil', () => {
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
  });
  it('köpek kalaslardan sonra gelse de kalasların desteğini silmez', () => {
    let s = crew();
    s.fortify = { nights: 5, bonus: 3 };
    s.pendingEvent = { id: 'strayDog' };
    s = act(s, { type: 'chooseEvent', choice: 0 });
    expect(s.fortify).toEqual({ nights: 6, bonus: 3 });
  });
  it('konusu olan komşu öldüyse onun anısı gelmez', () => {
    let s = crew();
    s.neighbors.find((n) => n.id === 'nalbant')!.alive = false;
    s.memories.push({ eventId: 'neighborRepays', dueDay: 2, subject: 'nalbant' });
    s = act(s, { type: 'endDay' });
    expect(s.pendingEvent?.id).not.toBe('neighborRepays');
    expect(s.memories).toHaveLength(0);
  });
});

describe('sonsöz', () => {
  it('evde ölenle dışarıda ölen, kardeşini arayanla umudunu yitiren ayrı anlatılır', () => {
    const s = crew();
    const [a, b, c] = s.people;
    a!.status = 'dead';
    a!.cause = 'violence';
    b!.status = 'dead';
    b!.cause = 'violence';
    b!.diedOutside = true;
    expect(personEpilogue(s, a!)).toMatch(/bodrumda/);
    expect(personEpilogue(s, b!)).toMatch(/dışarı çıktı/);
    c!.status = 'gone';
    c!.leftFor = 'family';
    expect(personEpilogue(s, c!)).toMatch(/kardeşini/);
    c!.leftFor = 'despair';
    expect(personEpilogue(s, c!)).not.toMatch(/kardeşini/);
    s.stats.neighborsRaided = 1;
    expect(seasonSummary(s).join(' ')).toMatch(/komşu sığınağın kapısını/);
  });
});
