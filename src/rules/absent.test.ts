import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import { TRAITS } from './content';
import type { Character, GameState, TraitId } from './types';

function withTrait(seed: number, trait: TraitId, patch: Partial<Character> = {}, night?: Character['orders']['night']): GameState {
  const s = newGame(seed);
  const [a, ...rest] = s.characters;
  const c: Character = {
    ...a!,
    traits: [trait],
    ...patch,
    orders: { ...a!.orders, ...(night ? { night } : {}) },
  };
  return { ...s, pendingDilemma: null, characters: [c, ...rest.map((r) => ({ ...r, traits: [] }))] };
}

const absentEntry = (s: GameState) => s.reports[0]!.entries.find((e) => e.tag === 'absent');

describe('sen yokken', () => {
  it('her özelliğin yokluk açıklaması var', () => {
    for (const t of Object.values(TRAITS)) expect(t.absent.length).toBeGreaterThan(10);
  });

  it('oyuncu buradaysa hiçbir şey değişmez ve rapor bölümü yok', () => {
    const s = withTrait(3, 'insomniac');
    const next = resolveTurn(s);
    expect(absentEntry(next)).toBeUndefined();
    expect(next.absentDays).toBeUndefined();
  });

  it('yoklukta rapora "Sen yokken" bölümü düşer', () => {
    const next = resolveTurn({ ...withTrait(3, 'insomniac'), absentDays: 2 });
    expect(absentEntry(next)?.text).toMatch(/^Sen yokken \(2 gün\)/);
  });

  it('uykusuz, kimse nöbette değilse nöbet alır; ertesi gün emri yine uyku (düzen bozulmaz)', () => {
    let hits = 0;
    for (let i = 0; i < 30; i++) {
      const s = withTrait(100 + i, 'insomniac', {}, { kind: 'sleep' });
      const noGuard: GameState = {
        ...s,
        absentDays: 5,
        characters: s.characters.map((c, k) => (k === 0 ? c : { ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
      };
      const next = resolveTurn(noGuard);
      if (absentEntry(next)?.text.includes('nöbette')) hits++;
      expect(next.characters[0]!.orders.night.kind).toBe('sleep');
    }
    expect(hits).toBeGreaterThan(15);
  });

  it('yaralı ve cesur olmayan aramaya çıkmaz; cesur yine çıkar', () => {
    const night: Character['orders']['night'] = { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none' };
    let calmStayed = 0;
    let braveWent = 0;
    for (let i = 0; i < 30; i++) {
      const calm = resolveTurn({ ...withTrait(200 + i, 'optimist', { health: 30 }, night), absentDays: 4 });
      if (absentEntry(calm)?.text.includes('yarası yüzünden')) calmStayed++;
      const brave = resolveTurn({ ...withTrait(200 + i, 'brave', { health: 30 }, night), absentDays: 4 });
      if (absentEntry(brave)?.text.includes('yaralı haliyle yine')) braveWent++;
      // Emir kalıcı düzende kalır.
      expect(calm.characters[0]!.orders.night.kind).toBe('scavenge');
    }
    expect(calmStayed).toBeGreaterThan(15);
    expect(braveWent).toBe(30);
  });

  it('bencil kıtlıkta gizlice fazladan yer', () => {
    let hits = 0;
    for (let i = 0; i < 30; i++) {
      const s = withTrait(300 + i, 'selfish');
      const next = resolveTurn({ ...s, absentDays: 6, inventory: { ...s.inventory, canned: 1, rawFood: 0, vegetables: 0 } });
      if (absentEntry(next)?.text.includes('fazladan yedi')) hits++;
    }
    expect(hits).toBeGreaterThan(15);
  });
});
