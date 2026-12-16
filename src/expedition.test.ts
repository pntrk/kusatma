import { describe, expect, it } from 'vitest';
import { LOCATIONS, LOCATION_IDS, newGame, type GameState } from './rules';
import { expectedLoot, knownStock, targetIntel, typicalLoot } from './expedition';

describe('expectedLoot', () => {
  it('karşılaşma yoksa çantayı doldurur, raf stoğu üst sınırdır', () => {
    expect(expectedLoot(10, 0, 'cautious', 50)).toEqual({ min: 2, exp: 10, max: 10 });
    expect(expectedLoot(10, 0, 'cautious', 4)).toEqual({ min: 2, exp: 4, max: 4 });
  });

  it('karşılaşma riski beklenen ganimeti düşürür', () => {
    expect(expectedLoot(10, 50, 'cautious', 50).exp).toBeLessThan(10);
    expect(expectedLoot(10, 100, 'cautious', 50).exp).toBe(5);
  });

  it('boş rafta ganimet yok', () => {
    expect(expectedLoot(10, 0, 'aggressive', 0)).toEqual({ min: 0, exp: 0, max: 0 });
  });
});

describe('targetIntel', () => {
  it('tek bir önerilen hedef seçer ve sisli bölgeleri kilitler', () => {
    const s = newGame(1);
    const intel = targetIntel(s, s.characters[0]!);
    expect(Object.values(intel).filter((t) => t.best)).toHaveLength(1);
    for (const id of LOCATION_IDS) {
      if (s.districts[LOCATIONS[id].district].fog === 'hidden') expect(intel[id].blocker).toBe('Bölge bilinmiyor');
    }
    const best = Object.values(intel).find((t) => t.best)!;
    expect(best.blocker).toBeNull();
  });

  it('raflar boşalmış görülen mekânda beklenen ganimet düşer', () => {
    const s = newGame(1);
    const c = s.characters[0]!;
    const id = Object.values(targetIntel(s, c)).find((t) => !t.blocker)!.id;
    const emptied: GameState = {
      ...s,
      locations: s.locations.map((l) => (l.id === id ? { ...l, lastSeenAbundance: 'scarce' as const } : l)),
    };
    expect(knownStock(emptied, id)).toBeLessThan(knownStock(s, id));
    expect(targetIntel(emptied, c)[id].lootExp).toBeLessThanOrEqual(targetIntel(s, c)[id].lootExp);
  });
});

describe('typicalLoot', () => {
  it('her mekân için en az bir eşya listeler', () => {
    for (const id of LOCATION_IDS) expect(typicalLoot(id).length).toBeGreaterThan(0);
  });
});
