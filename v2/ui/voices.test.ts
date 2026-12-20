import { describe, expect, it } from 'vitest';
import { bondKey, LOCATION_IDS, PERSON_IDS } from '../rules/content';
import { newGame } from '../rules/engine';
import type { GameState } from '../rules/types';
import { departSay, fallenTonight, locationMood, mournSay, quietScene, raidSay, returnSay, VOICES } from './voices';

const crew = (s: GameState) => s.people.map((p) => p.id);

describe('karakterlerin sesi', () => {
  it('her karakterin her an için en az bir repliği var; her mekânın bir görüntüsü var', () => {
    for (const id of PERSON_IDS) {
      for (const [slot, lines] of Object.entries(VOICES[id])) expect(lines.length, `${id}.${slot}`).toBeGreaterThan(0);
    }
    for (const id of LOCATION_IDS) expect(locationMood(id, 3).length).toBeGreaterThan(10);
  });

  it('akşam: çıkan konuşur, nöbetçi uğurlar; aynı gece aynı replik (belirlenimci)', () => {
    const s = newGame(5, 'normal', ['veteran', 'doctor', 'student']);
    s.night.team = ['veteran'];
    s.guards = ['student'];
    const say = departSay(s);
    expect(say.map((l) => l.who)).toEqual(['veteran', 'student']);
    expect(VOICES.veteran.depart).toContain(say[0]!.text);
    expect(VOICES.student.farewell).toContain(say[1]!.text);
    expect(departSay(s)).toEqual(say);
  });

  it('dönüş: yaralanan acısını söyler, evde kalan karşılar', () => {
    const prev = newGame(5, 'normal', ['athlete', 'cook', 'retiree']);
    prev.night.team = ['athlete'];
    const s = structuredClone(prev);
    s.people.find((p) => p.id === 'athlete')!.injury = 1;
    const say = returnSay(prev, s, true);
    expect(say[0]!.who).toBe('athlete');
    expect(VOICES.athlete.hurt).toContain(say[0]!.text);
    expect(VOICES[say[1]!.who].welcome).toContain(say[1]!.text);
  });

  it('dönmeyen için yas tutulur; baskında savunucu haykırır', () => {
    const prev = newGame(5, 'normal', ['mechanic', 'journalist', 'merchant']);
    const s = structuredClone(prev);
    s.people[0]!.status = 'dead';
    expect(fallenTonight(prev, s).map((p) => p.id)).toEqual([s.people[0]!.id]);
    const m = mournSay(prev, s);
    expect(m).toHaveLength(1);
    expect(m[0]!.who).not.toBe(s.people[0]!.id);
    expect(raidSay(prev, prev.people.slice(1), true).map((l) => l.who)).toEqual(crew(prev).slice(1));
  });

  it('sessiz gece: iki kişi konuşur; araları bozuksa biri sırtını döner; ölen anılır', () => {
    let found = { talk: false, cold: false, candle: false };
    for (let day = 1; day <= 30; day++) {
      const s = newGame(9, 'normal', ['doctor', 'retiree', 'veteran']);
      s.day = day;
      const q = quietScene(s);
      expect(q.lines.length).toBeGreaterThan(0);
      if (q.say.length === 2) found.talk = true;
      s.bonds[bondKey('doctor', 'retiree')] = -2;
      s.bonds[bondKey('doctor', 'veteran')] = -2;
      s.bonds[bondKey('retiree', 'veteran')] = -2;
      if (quietScene(s).lines.some((l) => l.includes('sırtını dönüp'))) found.cold = true;
      s.people[2]!.status = 'dead';
      if (quietScene(s).lines.some((l) => l.includes('mum'))) found.candle = true;
    }
    expect(found).toEqual({ talk: true, cold: true, candle: true });
  });
});
