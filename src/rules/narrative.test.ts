import { describe, expect, it } from 'vitest';
import {
  ARCHETYPES,
  ARCHETYPE_TEMPERAMENTS,
  describeSimMood,
  newGame,
  pickPairDialogue,
  pickShelterBubble,
  type ArchetypeId,
} from './index';

describe('sim karakter tiplemeleri, mizaç ve diyalog motoru', () => {
  it('10 arketipin her biri özgün mizaç etiketine ve mesleki iç sese sahiptir', () => {
    const state = newGame(42);
    const baseChar = state.characters[0]!;
    const seen = new Set<string>();
    for (const arch of Object.keys(ARCHETYPES) as ArchetypeId[]) {
      expect(ARCHETYPE_TEMPERAMENTS[arch]).toBeTruthy();
      const c = {
        ...baseChar,
        id: `c_${arch}`,
        archetype: arch,
        hunger: 10,
        thirst: 10,
        fatigue: 15,
        morale: 78,
        wound: 0 as const,
        illness: 0 as const,
        traits: [],
        orders: { ...baseChar.orders, day: { kind: 'rest' as const }, night: { kind: 'sleep' as const } },
      };
      const mood = describeSimMood(c, state, 0);
      expect(mood.tone).toBe('good');
      expect(mood.temperament).toBe(ARCHETYPE_TEMPERAMENTS[arch]);
      expect(mood.thought.length).toBeGreaterThan(18);
      seen.add(mood.thought);
    }
    // Farklı arketipler birbirinden farklı mesleki iç sesler üretir
    expect(seen.size).toBeGreaterThanOrEqual(8);
  });

  it('bağımlılık yoksunluğu ve ağır yara sim ruh haline ve iç sese doğrudan yansır', () => {
    const state = {
      ...newGame(7),
      inventory: {},
    };
    const smoker = {
      ...state.characters[0]!,
      hunger: 15,
      thirst: 15,
      fatigue: 20,
      morale: 65,
      wound: 0 as const,
      illness: 0 as const,
      traits: ['smoker' as const],
    };
    const smokerMood = describeSimMood(smoker, state, 0);
    expect(smokerMood.label).toBe('Nikotin Yoksunluğu');
    expect(smokerMood.tone).toBe('warn');
    expect(pickShelterBubble(smoker, state, 0)).toMatch(/sigara/i);

    const wounded = { ...smoker, wound: 2 as const, health: 32 };
    const woundMood = describeSimMood(wounded, state, 0);
    expect(woundMood.tone).toBe('bad');
    expect(woundMood.label).toContain('Ağır Yaralı');
  });

  it('arketip çiftleri arasında karakteristik karşılıklı diyalog üretir', () => {
    const state = newGame(11);
    const a = { ...state.characters[0]!, id: 'a', name: 'Mert Ustaoğlu', archetype: 'mechanic' as const, wound: 0 as const };
    const b = { ...state.characters[1]!, id: 'b', name: 'Defne Yalçın', archetype: 'engineer' as const, wound: 0 as const };
    const lines = Array.from({ length: 6 }, (_, t) => pickPairDialogue(a, b, state, t));
    expect(lines.some((p) => /dişli|regülatör|akü/i.test(p.lineA + ' ' + p.lineB))).toBe(true);
  });
});
