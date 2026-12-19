// Mantık açıklarına karşı testler: bahçe, takas, hediye, baskın olasılığı, gün içi sağlık, destek.
import { describe, expect, it } from 'vitest';
import { act, newGame, tradeQuote } from './engine';
import { EVENTS, EVENTS_BY_ID } from './events';
import { raidOdds } from './odds';
import type { GameState, Resource } from './types';

const base = () => newGame(5, 'normal', ['doctor', 'veteran', 'athlete']);

describe('bahçe', () => {
  it('ev işi yapan olmasa da her gün kendiliğinden bir yiyecek verir', () => {
    const s = base();
    s.structures.garden = 1;
    s.gardenDay = s.day - 3;
    s.ration = 0;
    s.stock.water = 30;
    const before = s.stock.food;
    const t = act(s, { type: 'endDay' });
    expect(t.stock.food).toBeGreaterThanOrEqual(before + 1);
  });
});

describe('takas', () => {
  it('yiyecek ↔ parça gidip gelerek mal çoğaltılamaz, en dost komşuda ve esnafla bile', () => {
    for (const crew of [['merchant', 'doctor', 'veteran'], ['doctor', 'veteran', 'athlete']] as const) {
      const s = newGame(5, 'normal', [...crew]);
      s.neighbors[0]!.attitude = 3;
      const id = s.neighbors[0]!.id;
      for (const [a, b] of [['food', 'parts'], ['parts', 'food']] as [Resource, Resource][]) {
        for (let x = 1; x <= 40; x++) {
          const y = tradeQuote(s, id, a, x, b);
          const z = y > 0 ? tradeQuote(s, id, b, y, a) : 0;
          expect(z).toBeLessThanOrEqual(x);
        }
      }
    }
  });
});

describe('hediye', () => {
  it('bir bidon su düşman bir komşuyu dost yapmaz', () => {
    let s = base();
    s.neighbors[0]!.attitude = -3;
    s.stock.water = 10;
    for (let i = 0; i < 6; i++) s = act(s, { type: 'gift', neighbor: s.neighbors[0]!.id, res: 'water', n: 1 });
    expect(s.neighbors[0]!.attitude).toBe(-3);
    s = act(s, { type: 'gift', neighbor: s.neighbors[0]!.id, res: 'food', n: 2 });
    expect(s.neighbors[0]!.attitude).toBe(-2);
  });
});

describe('eve baskın', () => {
  it('düşman komşu olsa da gerçek baskın oranı gösterilen olasılığı aşmaz', () => {
    let raids = 0;
    let shown = 0;
    const N = 3000;
    for (let i = 0; i < N; i++) {
      const s: GameState = base();
      s.seed = i;
      s.rngState = 1000 + i * 7919;
      s.neighbors[0]!.attitude = -3;
      s.neighbors[0]!.food = 0;
      s.stock = { food: 30, water: 30, fuel: 30, meds: 0, parts: 0 };
      shown += raidOdds(s).chance;
      const t = act(s, { type: 'endDay' });
      if (t.stats.raidsLost + t.stats.raidsRepelled > 0) raids++;
    }
    expect(raids / N).toBeLessThan(shown / N + 0.03);
    expect(raids / N).toBeGreaterThan(shown / N - 0.03);
  });
});

describe('sağlık', () => {
  it('gün içinde sıfırın altına düşen biri dinlenmeyle dirilmez', () => {
    const s = base();
    const p = s.people[0]!;
    p.health = 5;
    p.job = { kind: 'rest' };
    s.stock.water = 0; // susuzluk −16, dinlenme +7 → net −4
    s.stock.food = 30;
    const t = act(s, { type: 'endDay' });
    expect(t.people[0]!.status).toBe('dead');
    expect(t.people[0]!.cause).toBe('thirst');
  });
});

describe('olaylar', () => {
  it('yeni destek eskisini zayıflatmaz', () => {
    let s = base();
    s.fortify = { nights: 4, bonus: 3 };
    s.pendingEvent = { id: 'strayDog' };
    s.stock.food = 5;
    s = act(s, { type: 'chooseEvent', choice: 0 });
    expect(s.fortify).toEqual({ nights: 6, bonus: 3 });
  });

  it('her anı olayı tanımlı, her olay en az bir seçimle açılabilir', () => {
    for (const e of EVENTS)
      for (const c of e.choices) {
        const eff = c.effect ? [c.effect] : [c.gamble!.win, c.gamble!.lose];
        for (const x of eff) if (x.memory) expect(EVENTS_BY_ID[x.memory.eventId], `${e.id} → ${x.memory.eventId}`).toBeTruthy();
      }
    for (const e of EVENTS) expect(e.choices.some((c) => !c.requires), e.id).toBe(true);
  });

  it('kardeşini aramaya giden "aile için gitti" diye anılır', () => {
    let s = base();
    s.pendingEvent = { id: 'familyRumor', person: 'athlete' };
    s = act(s, { type: 'chooseEvent', choice: 0 });
    const p = s.people.find((x) => x.id === 'athlete')!;
    expect(p.status).toBe('gone');
    expect(p.leftFor).toBe('family');
  });
});
