import { describe, expect, it } from 'vitest';
import { MOOD, PEOPLE, moodOf } from './content';
import { act, newGame } from './engine';
import { guiltOf } from './odds';
import type { GameState, PersonId } from './types';

const person = (s: GameState, id: PersonId) => s.people.find((p) => p.id === id)!;

describe('vicdan', () => {
  it('savunmasızdan almak vicdanı olanları yaralar; dışarı çıkan daha ağır taşır', () => {
    const s = newGame(2, 'normal', ['doctor', 'merchant', 'veteran']);
    const g = guiltOf(s, { team: ['doctor'], target: { kind: 'loc', id: 'elderly' }, approach: 'quiet', focus: null });
    // Veteriner (vicdan 2), huzurevi (2): 2·2·3 + 3 (ekipte) = 15; esnaf ve avcının vicdanı bedel ödemez
    expect(g).toEqual([{ id: 'doctor', loss: 15 }]);
    expect(PEOPLE.merchant.conscience).toBe(0);
  });

  it('terk edilmiş yerler bedelsiz; hastane yarı; komşu sığınağı basmak tam bedel', () => {
    const s = newGame(2, 'normal', ['student', 'cook', 'athlete']);
    const plan = (target: GameState['night']['target']) => ({ team: ['athlete' as PersonId], target, approach: 'quiet' as const, focus: null });
    expect(guiltOf(s, plan({ kind: 'loc', id: 'apartment' }))).toEqual([]);
    expect(guiltOf(s, plan({ kind: 'loc', id: 'hospital' })).find((g) => g.id === 'student')!.loss).toBe(6);
    expect(guiltOf(s, plan({ kind: 'shelter', id: 'hilal' })).find((g) => g.id === 'student')!.loss).toBe(12);
  });
});

describe('gece bir kaynaktır', () => {
  it('nöbet tutan uyumaz: ertesi gün yorgundur (iş yarım)', () => {
    let s = newGame(6, 'normal', ['veteran', 'cook', 'engineer']);
    s = act(s, { type: 'setGuards', ids: ['veteran'] });
    s = act(s, { type: 'endDay' });
    expect(person(s, 'veteran').tired).toBe(true);
    expect(person(s, 'cook').tired).toBe(false);
  });
});

describe('ruh hâli', () => {
  it('moral eşikleri adlı hallere dönüşür', () => {
    expect([80, 44, 24, 9].map(moodOf)).toEqual(['steady', 'sad', 'depressed', 'broken']);
    expect(MOOD.broken.work).toBe(0);
  });

  it('teselli: en umutsuz kişinin morali yükselir ve aralarındaki bağ güçlenir', () => {
    const base = newGame(8, 'normal', ['retiree', 'athlete', 'mechanic']);
    person(base, 'athlete').morale = 15;
    const withComfort = act(act(base, { type: 'assign', person: 'retiree', job: { kind: 'comfort' } }), { type: 'endDay' });
    const without = act(act(base, { type: 'assign', person: 'retiree', job: { kind: 'chores' } }), { type: 'endDay' });
    // Emekli öğretmen (bakım 1): 6 + 4 = 10 moral
    expect(person(withComfort, 'athlete').morale - person(without, 'athlete').morale).toBe(10);
    expect(withComfort.bonds['athlete|retiree']).toBeGreaterThan(without.bonds['athlete|retiree'] ?? -9);
  });

  it('kırılmış kişi çalışmaz; dibe vuran kişinin hâli sabah raporunda anlatılır', () => {
    let s = newGame(8, 'normal', ['engineer', 'cook', 'student']);
    person(s, 'engineer').morale = 5;
    s = act(s, { type: 'assign', person: 'engineer', job: { kind: 'build', target: 'filter' } });
    const next = act(s, { type: 'endDay' });
    expect(next.buildProgress.filter ?? 0).toBe(0);
    expect(next.log.some((l) => l.day === 1 && l.kind === 'morale' && l.text.includes('hiçbir şey yapmak istemedi'))).toBe(true);

    let t = newGame(8, 'normal', ['engineer', 'cook', 'student']);
    person(t, 'cook').morale = 27;
    t.ration = 0;
    t = act(t, { type: 'endDay' });
    expect(moodOf(person(t, 'cook').morale)).toBe('depressed');
    expect(t.log.some((l) => l.kind === 'morale' && l.text.startsWith('Sevgi'))).toBe(true);
  });
});
