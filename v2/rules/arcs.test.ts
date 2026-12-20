import { describe, expect, it } from 'vitest';
import { ARCS, ARC_EVENTS, vowNightsLeft } from './arcs';
import { LOCATIONS, PERSON_IDS } from './content';
import { act, newGame } from './engine';
import { EVENTS_BY_ID } from './events';
import type { GameState } from './types';

/** Olayı elle sıraya koyar (sabah destesinin yerine). */
const withEvent = (s: GameState, id: string, person?: GameState['people'][number]['id']): GameState => ({ ...s, pendingEvent: { id, person } });

describe('kişisel sözler', () => {
  it('her karakterin bir derdi, mekânı ve üç olayı var', () => {
    for (const id of PERSON_IDS) {
      const a = ARCS[id];
      expect(LOCATIONS[a.location]).toBeTruthy();
      expect(EVENTS_BY_ID[`arc_${id}`]).toBeTruthy();
      expect(EVENTS_BY_ID[`arc_${id}_done`]).toBeTruthy();
      expect(EVENTS_BY_ID[`arc_${id}_fail`]).toBeTruthy();
    }
    expect(ARC_EVENTS).toHaveLength(PERSON_IDS.length * 3);
  });

  it('söz verilince kişinin sözü süresiyle kaydedilir; aynı anda ikinci dert açılmaz', () => {
    let s = newGame(3, 'normal', ['doctor', 'cook', 'retiree']);
    s.day = 5;
    s = act(withEvent(s, 'arc_doctor', 'doctor'), { type: 'chooseEvent', choice: 0 });
    expect(s.vows).toEqual([{ person: 'doctor', location: 'hospital', dueDay: 10 }]);
    expect(vowNightsLeft(s, s.vows![0]!)).toBe(6);
    expect(EVENTS_BY_ID['arc_cook']!.condition!(s)).toBe(false);
  });

  it('geri çevrilen dert kişinin moralini düşürür, söz kaydı açılmaz', () => {
    let s = newGame(3, 'normal', ['doctor', 'cook', 'retiree']);
    const before = s.people.find((p) => p.id === 'cook')!.morale;
    s = act(withEvent(s, 'arc_cook', 'cook'), { type: 'chooseEvent', choice: 1 });
    expect(s.vows ?? []).toEqual([]);
    expect(s.people.find((p) => p.id === 'cook')!.morale).toBe(before - 10);
  });

  it('kişi mekâna gidip sağ dönerse söz tutulur ve ertesi sabah ödülü gelir', () => {
    let found = 0;
    for (let seed = 1; seed <= 30 && !found; seed++) {
      let s = newGame(seed, 'easy', ['journalist', 'athlete', 'cook']);
      s.day = 4;
      s.vows = [{ person: 'journalist', location: 'apartment', dueDay: 8 }];
      s = act(s, { type: 'planNight', plan: { team: ['journalist', 'athlete'], target: { kind: 'loc', id: 'apartment' }, approach: 'quiet', focus: null } });
      const ok0 = s.stats.tripsOk + s.stats.tripsWounded;
      const after = act(s, { type: 'endDay' });
      if (after.stats.tripsOk + after.stats.tripsWounded === ok0) continue;
      found++;
      expect(after.vows).toEqual([]);
      const due = after.pendingEvent?.id === 'arc_journalist_done' || after.memories.some((m) => m.eventId === 'arc_journalist_done');
      expect(due).toBe(true);
      expect(after.log.some((l) => l.kind === 'night' && l.text.includes('defterlerini'))).toBe(true);
    }
    expect(found).toBe(1);
  });

  it('defterler bulununca bütün mekânların stoku öğrenilir', () => {
    let s = newGame(3, 'normal', ['journalist', 'cook', 'retiree']);
    s = act(withEvent(s, 'arc_journalist_done', 'journalist'), { type: 'chooseEvent', choice: 0 });
    for (const ls of Object.values(s.locations)) expect(ls.knownDay).toBe(s.day);
  });

  it('süresi dolan söz ertesi sabah bedelini getirir; kişi öldüyse sessizce düşer', () => {
    let s = newGame(4, 'normal', ['veteran', 'mechanic', 'student']);
    s.day = 6;
    s.vows = [{ person: 'veteran', location: 'checkpoint', dueDay: 6 }];
    const next = act(s, { type: 'endDay' });
    expect(next.vows).toEqual([]);
    const fail = next.pendingEvent?.id === 'arc_veteran_fail' || next.memories.some((m) => m.eventId === 'arc_veteran_fail');
    expect(fail).toBe(true);

    let t = newGame(4, 'normal', ['veteran', 'mechanic', 'student']);
    t.day = 6;
    t.vows = [{ person: 'veteran', location: 'checkpoint', dueDay: 9 }];
    t.people.find((p) => p.id === 'veteran')!.status = 'dead';
    t = act(t, { type: 'endDay' });
    expect(t.vows).toEqual([]);
    expect(t.memories.some((m) => m.eventId.startsWith('arc_veteran'))).toBe(false);
  });
});
