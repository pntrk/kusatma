import { describe, expect, it } from 'vitest';
import { playChaosSeason } from '../sim/bot';
import {
  NIGHT_MISSIONS,
  ROAD_EVENTS,
  applyAction,
  canTargetLocation,
  newGame,
  partnersAt,
  resolveTurn,
  rollRoadEvent,
  simulateScavenge,
  trailChance,
  type Character,
  type GameState,
  type LocationId,
  type NightMission,
  type RoadContext,
} from './index';
import { planRoute } from './territory';
import { Rng } from './rng';

/** İlk karakteri verilen göreve, diğerlerini uykuya gönderir. */
function sendFirst(s: GameState, locationId: LocationId, mission: NightMission, stance: 'cautious' | 'aggressive' = 'cautious'): GameState {
  return {
    ...s,
    pendingDilemma: null,
    characters: s.characters.map((c, i) => ({
      ...c,
      orders: {
        ...c.orders,
        night:
          i === 0
            ? { kind: 'scavenge', locationId, stance, weapon: c.equipment.weapon, mission }
            : { kind: 'sleep' },
      },
    })),
  };
}

const total = (s: GameState) => Object.values(s.inventory).reduce((a, b) => a + (b ?? 0), 0);

describe('gece görev türleri', () => {
  it('gözetleme ganimet getirmez ama istihbarat bırakır', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = sendFirst(newGame(seed), 'school', 'scout');
      const next = resolveTurn(s);
      const loc = next.locations.find((l) => l.id === 'school')!;
      expect(loc.intelUntil).toBe(s.day + NIGHT_MISSIONS.scout.intelDays);
      expect(loc.lastVisitDay).toBe(s.day);
      expect(next.reports[0]!.entries.some((e) => e.tag === 'scout')).toBe(true);
      expect(next.reports[0]!.entries.some((e) => e.text.includes('keşfinden şunlarla döndü'))).toBe(false);
    }
  });

  it('gözetleme riski ve rota tehlikesi aramadan düşüktür; notlar sonraki aramayı kolaylaştırır', () => {
    const s = newGame(3);
    const c = s.characters[0]!;
    const search = simulateScavenge(s, c, 'supermarket', 'cautious', 'none', 'search');
    const scout = simulateScavenge(s, c, 'supermarket', 'cautious', 'none', 'scout');
    expect(scout.encounterRiskPct).toBeLessThan(search.encounterRiskPct);
    expect(scout.expectedLootMax).toBe(0);

    const withIntel: GameState = {
      ...s,
      locations: s.locations.map((l) => (l.id === 'supermarket' ? { ...l, intelUntil: s.day + 2 } : l)),
    };
    const informed = simulateScavenge(withIntel, c, 'supermarket', 'cautious', 'none', 'search');
    expect(informed.intel).toBe(true);
    expect(informed.encounterRiskPct).toBeLessThan(search.encounterRiskPct);
    expect(informed.effectiveSlots).toBe(search.effectiveSlots + NIGHT_MISSIONS.intel.capBonus);
  });

  it('gözcü yıkık köprüyü yüksüz geçebilir, arama ekibi geçemez', () => {
    const base = newGame(5);
    const s: GameState = {
      ...base,
      districts: { ...base.districts, riverbank: { ...base.districts.riverbank, fog: 'rumored' } },
    };
    expect(canTargetLocation(s, 'hospital')).toBe(false);
    expect(canTargetLocation(s, 'hospital', 'scout')).toBe(true);
    const c = s.characters[0]!;
    const search = applyAction(s, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'hospital', stance: 'cautious', weapon: 'none' },
    });
    expect(search.ok).toBe(false);
    const scout = applyAction(s, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'hospital', stance: 'cautious', weapon: 'none', mission: 'scout' },
    });
    expect(scout.ok).toBe(true);
  });

  it('cepheye destek yalnızca saldırı altındaki mahalleye gönderilir', () => {
    const s = newGame(9);
    const c = s.characters[0]!;
    const task = { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none', mission: 'support' } as const;
    expect(applyAction(s, { type: 'setNightTask', charId: c.id, task }).ok).toBe(false);
    const attacked: GameState = {
      ...s,
      offensives: [{ id: 'off_t', attacker: 'gang', target: 'oldQuarter', startDay: s.day, endDay: s.day + 2 }],
    };
    expect(applyAction(attacked, { type: 'setNightTask', charId: c.id, task }).ok).toBe(true);
  });

  it('destek hakimiyeti artırır, saldırganı kızdırır ve ganimet getirmez', () => {
    let checked = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const base = newGame(seed);
      const s0: GameState = {
        ...base,
        offensives: [{ id: 'off_t', attacker: 'gang', target: 'deadEnd', startDay: base.day + 5, endDay: base.day + 7 }],
        districts: { ...base.districts, deadEnd: { ...base.districts.deadEnd, fog: 'scouted', hold: 40 } },
      };
      const s = sendFirst(s0, 'elderly', 'support');
      const next = resolveTurn(s);
      const entry = next.reports[0]!.entries.find((e) => e.tag === 'support' && e.text.includes('hakimiyet +'));
      expect(entry).toBeDefined();
      // Saldırı henüz başlamadığı için hakimiyet yalnızca destek ve olağan artışla değişir.
      expect(next.districts.deadEnd.hold).toBeGreaterThan(40 + NIGHT_MISSIONS.support.hold / 2 - 1);
      expect(next.factions.gang.reputation).toBeLessThan(s.factions.gang.reputation);
      expect(next.factions.church.reputation).toBeGreaterThan(s.factions.church.reputation);
      expect(next.reports[0]!.entries.some((e) => e.text.includes('keşfinden şunlarla döndü'))).toBe(false);
      checked++;
    }
    expect(checked).toBe(15);
  });

  it('cephe susunca destek emri gözetlemeye döner', () => {
    const s = sendFirst(newGame(11), 'school', 'support');
    const next = resolveTurn(s);
    expect(next.reports[0]!.entries.some((e) => e.tag === 'scout')).toBe(true);
    expect(next.locations.find((l) => l.id === 'school')!.intelUntil).toBeGreaterThan(s.day);
  });
});

describe('ikili çıkış ve iz', () => {
  it('aynı mekâna aynı görevle gidenler birbirinin ortağıdır', () => {
    const base = newGame(2);
    const s: GameState = {
      ...base,
      characters: base.characters.map((c) => ({
        ...c,
        orders: { ...c.orders, night: { kind: 'scavenge', locationId: 'supermarket', stance: 'cautious', weapon: 'none' } },
      })),
    };
    const [a] = s.characters as [Character];
    expect(partnersAt(s.characters, a, 'supermarket').length).toBe(s.characters.length - 1);
    const solo = simulateScavenge(base, a, 'supermarket', 'cautious', 'none');
    const pair = simulateScavenge(s, a, 'supermarket', 'cautious', 'none');
    expect(pair.partners).toBeGreaterThan(0);
    expect(pair.encounterRiskPct).toBeLessThan(solo.encounterRiskPct);
  });

  it('saldırgan ve ağır yüklü dönüş daha çok iz bırakır; gözcü en azını', () => {
    const c = { traits: [], archetype: 'teacher' } as unknown as Character;
    const cautious = trailChance(c, 'cautious', 'search', 2);
    const aggressive = trailChance(c, 'aggressive', 'search', 2);
    const heavy = trailChance(c, 'aggressive', 'search', 6);
    const scout = trailChance(c, 'cautious', 'scout', 0);
    expect(aggressive).toBeGreaterThan(cautious);
    expect(heavy).toBeGreaterThan(aggressive);
    expect(scout).toBeLessThan(cautious);
  });
});

describe('yol olayları', () => {
  it('her olay bir rapor satırı üretir ve koşulu tutmayan olay seçilmez', () => {
    const s = newGame(4);
    const route = planRoute(s, 'mall');
    for (const ev of ROAD_EVENTS) {
      for (let i = 0; i < 5; i++) {
        const c = structuredClone(s.characters[0]!);
        const r: RoadContext = {
          rng: new Rng(100 + i),
          day: 10,
          c,
          crew: [c],
          inv: { ...s.inventory },
          districts: structuredClone(s.districts),
          factions: structuredClone(s.factions),
          route,
          passed: route.districts.slice(1),
        };
        if (ev.when && !ev.when(r)) continue;
        const out = ev.run(r);
        expect(out.entry.tag).toBe('road');
        expect(out.entry.text.length).toBeGreaterThan(10);
        expect(c.health).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('uzun yollarda yol olayı daha sık', () => {
    const s = newGame(4);
    const rate = (loc: LocationId) => {
      let n = 0;
      for (let i = 0; i < 400; i++) {
        const c = structuredClone(s.characters[0]!);
        const route = planRoute(s, loc);
        const r: RoadContext = {
          rng: new Rng(i),
          day: 10,
          c,
          crew: [c],
          inv: { ...s.inventory },
          districts: structuredClone(s.districts),
          factions: structuredClone(s.factions),
          route,
          passed: route.districts.slice(1),
        };
        if (rollRoadEvent(r)) n++;
      }
      return n / 400;
    };
    expect(rate('mall')).toBeGreaterThan(rate('school'));
  });

  it('kaotik oyuncu tüm görev türleriyle sezonu çökmeden oynar', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const end = playChaosSeason(newGame(seed), seed * 31, 60);
      expect(total(end)).toBeGreaterThanOrEqual(0);
      for (const c of end.characters) {
        expect(Number.isFinite(c.health)).toBe(true);
      }
    }
  });
});
