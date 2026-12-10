import { describe, expect, it } from 'vitest';
import {
  LOCATIONS,
  LOCATION_IDS,
  carryCapacity,
  newGame,
  resolveTurn,
  simulateScavenge,
  type GameState,
  type LocationId,
} from './index';
import { LOCATION_DOORS, streetPath, HOME_DOOR } from '../streets';

function send(seed: number, locationId: LocationId, weapon: 'none' | 'knife' = 'none'): GameState {
  const s = newGame(seed);
  return {
    ...s,
    pendingDilemma: null,
    cityEvents: [],
    characters: s.characters.map((c, i) => ({
      ...c,
      equipment: { ...c.equipment, weapon, tool: 'none' as const },
      orders: { ...c.orders, night: i === 0 ? { kind: 'scavenge' as const, locationId, stance: 'cautious' as const, weapon } : { kind: 'sleep' as const } },
    })),
  };
}

describe('gece yağması', () => {
  it('tehlikeyle karşılaşmayan çantası dolu döner', () => {
    let quiet = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = send(seed, 'apartment');
      const c = s.characters[0];
      const next = resolveTurn(s);
      const met = next.nightLog?.encounters.some((e) => e.charId === c.id);
      if (met) continue;
      const loot = next.nightLog?.scoutLoot?.find((l) => l.charId === c.id);
      const n = Object.values(loot?.items ?? {}).reduce((a, b) => a + (b ?? 0), 0);
      // Dönüş yolunda takip edilip yük bırakmadıysa çanta tam dolu
      if (next.reports[0].entries.some((e) => /yükün bir kısmını bıraktı/.test(e.text))) continue;
      expect(n).toBeGreaterThanOrEqual(carryCapacity(c, s));
      quiet++;
    }
    expect(quiet).toBeGreaterThan(10);
  });

  it('yolda silahsız gidenin dönüş riski daha yüksek görünür', () => {
    const s = send(3, 'supermarket');
    const c = s.characters[0];
    const bare = simulateScavenge(s, c, 'supermarket', 'cautious', 'none');
    const armed = simulateScavenge(s, c, 'supermarket', 'cautious', 'knife');
    expect(bare.routeRiskPct).toBeGreaterThan(armed.routeRiskPct);
  });

  it('yeni mekânlar haritada sokağa bağlı ve kendi eşyalarını taşır', () => {
    for (const id of ['hardware', 'bakery', 'pharmacy', 'gasStation', 'railyard', 'policeStation'] as LocationId[]) {
      expect(LOCATION_IDS).toContain(id);
      expect(streetPath(HOME_DOOR, LOCATION_DOORS[id]).length).toBeGreaterThan(1);
      expect(Object.keys(LOCATIONS[id].stock).length).toBeGreaterThan(4);
    }
    // Tehlikeli mekânlar gerçekten tehlikeli
    expect(LOCATIONS.policeStation.risk).toBeGreaterThan(0.5);
    expect(LOCATIONS.railyard.hostility).toBe('hostile');
  });
});
