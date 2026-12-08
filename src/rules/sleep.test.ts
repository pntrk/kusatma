import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import { assignSleepSpots, sleepCapacity, sleepRecovery } from './sleep';
import { SLEEP } from './content';
import { createCharacter } from './internal';
import { Rng } from './rng';
import type { Character, GameState } from './types';

function crew(n: number): GameState {
  const s = newGame(11);
  const rng = new Rng(5);
  const used = new Set(s.characters.map((c) => c.archetype));
  while (s.characters.length < n) {
    const c = createCharacter(rng, `t${s.characters.length}`, 1, undefined, used);
    used.add(c.archetype);
    s.characters.push(c);
  }
  for (const c of s.characters) {
    c.orders.night = { kind: 'sleep' };
    c.orders.day = { kind: 'rest' };
    c.traits = [];
    c.wound = 0;
    c.illness = 0;
    c.health = 80;
    c.fatigue = 50;
  }
  return s;
}

describe('uyku yerleri', () => {
  it('yeni oyunda bir yatak, bir çekyat ve iki kişilik masa var', () => {
    const s = newGame(3);
    expect(sleepCapacity(s.structures)).toMatchObject({ bed: 1, sofa: 1, table: SLEEP.tableSeats });
  });

  it('yatak > çekyat > masa > yer sırasıyla dağıtır, yaralıya önce yatak', () => {
    const s = crew(5);
    const hurt = s.characters[4]!;
    hurt.wound = 2;
    hurt.health = 40;
    const spots = assignSleepSpots(s.characters, s.structures);
    expect(spots[hurt.id]).toBe('bed');
    const counts = Object.values(spots).reduce<Record<string, number>>((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {});
    expect(counts).toEqual({ bed: 1, sofa: 1, table: 2, floor: 1 });
  });

  it('nöbetçi ve dışarı çıkan yer tutmaz', () => {
    const s = crew(3);
    s.characters[0]!.orders.night = { kind: 'guard' };
    const spots = assignSleepSpots(s.characters, s.structures);
    expect(s.characters[0]!.id in spots).toBe(false);
    expect(Object.values(spots).sort()).toEqual(['bed', 'sofa']);
  });

  it('yatak en çok, yer en az dinlendirir; soğuk yerde daha da az', () => {
    const c = crew(1).characters[0] as Character;
    const r = (spot: 'bed' | 'sofa' | 'table' | 'floor', cold = false) => sleepRecovery(c, spot, cold).fatigue;
    expect(r('bed')).toBeGreaterThan(r('sofa'));
    expect(r('sofa')).toBeGreaterThan(r('table'));
    expect(r('table')).toBeGreaterThan(r('floor'));
    expect(r('floor', true)).toBeLessThan(r('floor'));
    expect(sleepRecovery(c, 'bed', false).health).toBeGreaterThan(sleepRecovery(c, 'floor', false).health);
  });

  it('gece: yataktaki yerdekinden daha dinç uyanır ve sabah raporu yatak eksiğini söyler', () => {
    const s = crew(6);
    const next = resolveTurn(s);
    const spots = assignSleepSpots(s.characters, s.structures);
    const after = (spot: string) => {
      const id = Object.keys(spots).find((k) => spots[k] === spot)!;
      return next.characters.find((c) => c.id === id)!;
    };
    // Herkes aynı yorgunluktan başladı; gündüz dinlenme de yere göre değişir.
    expect(after('bed').fatigue).toBeLessThan(after('floor').fatigue);
    expect(next.reports[0]?.entries.some((e) => e.text.startsWith('Yatak yetmedi'))).toBe(true);
  });
});
