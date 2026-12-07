import { describe, expect, it } from 'vitest';
import {
  BLUEPRINTS,
  STRUCTURE_UPGRADES,
  applyAction,
  blueprintsAt,
  roomClimate,
  newGame,
  resolveTurn,
  structureLevel,
  upgradeBlocker,
  weatherOn,
  workbenchMultiplier,
  type GameState,
} from './index';

function quiet(s: GameState): GameState {
  return {
    ...s,
    pendingDilemma: null,
    pendingNewcomer: null,
    // Gece baskını depoyu karıştırmasın.
    raidShieldUntil: 999,
    cityEvents: [],
    craftQueue: [],
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' }, day: { kind: 'rest' } } })),
  };
}

const rich = (s: GameState): GameState => ({
  ...s,
  inventory: { ...s.inventory, scrap: 20, parts: 20, cloth: 20, chemicals: 20, electronics: 20, wood: 20 },
});

describe('yapı yükseltmeleri', () => {
  it('kurulmamış yapı, tezgâhsız sığınak ve eksik şema yükseltmeyi engeller', () => {
    const base = rich(newGame(1));
    const noHeater: GameState = { ...base, structures: { ...base.structures, heater: 0, workbench: 1 } };
    expect(upgradeBlocker(noHeater, 'heater')).toMatch(/kurulmalı/);
    const noBench: GameState = { ...base, structures: { ...base.structures, heater: 1, workbench: 0 } };
    expect(upgradeBlocker(noBench, 'heater')).toMatch(/Tezgah/);
    const ready: GameState = { ...base, structures: { ...base.structures, heater: 1, workbench: 1 } };
    expect(upgradeBlocker(ready, 'heater')).toBeNull();
    const level2: GameState = { ...ready, structureLevels: { heater: 2 } };
    expect(upgradeBlocker(level2, 'heater')).toMatch(/şema|çizimi/i);
    expect(upgradeBlocker({ ...level2, blueprints: ['bp_castStove'] }, 'heater')).toBeNull();
    expect(upgradeBlocker({ ...level2, structureLevels: { heater: 3 } }, 'heater')).toMatch(/en üst/);
  });

  it('yükseltme malzemeyi harcar ve seviyeyi artırır', () => {
    const base = rich(newGame(2));
    const s: GameState = { ...base, structures: { ...base.structures, workbench: 1 } };
    const r = applyAction(s, { type: 'upgradeStructure', structure: 'workbench' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(structureLevel(r.state, 'workbench')).toBe(2);
    const cost = STRUCTURE_UPGRADES.workbench![0]!.cost;
    for (const [item, n] of Object.entries(cost)) {
      expect(r.state.inventory[item as keyof typeof cost] ?? 0).toBe((s.inventory[item as keyof typeof cost] ?? 0) - (n ?? 0));
    }
    expect(workbenchMultiplier(r.state)).toBeCloseTo(1.25);
  });

  it('yükseltilmiş soba her yakıttan daha çok ısı alır', () => {
    const base = quiet(newGame(8));
    const s: GameState = {
      ...base,
      day: base.winterStart + 1,
      heaterMode: 'warm',
      structures: { ...base.structures, heater: 1 },
      inventory: { ...base.inventory, wood: 10 },
    };
    const lvl1 = roomClimate(s);
    const lvl3 = roomClimate({ ...s, structureLevels: { heater: 3 } });
    expect(lvl3.perFuel).toBeGreaterThan(lvl1.perFuel);
    expect(lvl3.need).toBeLessThanOrEqual(lvl1.need);
    const next = resolveTurn({ ...s, structureLevels: { heater: 3 } });
    expect(next.inventory.wood).toBe(10 - lvl3.burn);
  });

  it('2. seviye filtre geceleri kendiliğinden su arıtır', () => {
    const base = quiet(newGame(4));
    const s: GameState = {
      ...base,
      structures: { ...base.structures, waterFilter: 1, rainCollector: 0, distiller: 0 },
      structureLevels: { waterFilter: 2 },
      inventory: { ...base.inventory, dirtyWater: 5 },
    };
    const next = resolveTurn(s);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('filtresi gece boyunca 1'))).toBe(true);
  });

  it('çiy tuzağı kuru gecede de su toplar', () => {
    const base = quiet(newGame(6));
    let day = 2;
    while (weatherOn(base, day) !== 'dry') day++;
    const s: GameState = {
      ...base,
      day,
      structures: { ...base.structures, rainCollector: 1 },
      structureLevels: { rainCollector: 3 },
    };
    const next = resolveTurn(s);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('Çiy tuzağı'))).toBe(true);
  });

  it('2. seviye ocakta sıcak yemek 1 porsiyon fazla çıkar', () => {
    const base = newGame(9);
    const s: GameState = {
      ...base,
      pendingDilemma: null,
      pendingNewcomer: null,
      structures: { ...base.structures, stove: 1 },
      structureLevels: { stove: 2 },
      inventory: { ...base.inventory, meal: 0 },
      craftQueue: [{ recipeId: 'cook_meal', progress: 0 }],
      characters: base.characters.map((c, i) => ({
        ...c,
        fatigue: 0,
        orders: { ...c.orders, eat: 'none', day: { kind: i === 0 ? 'craft' : 'rest' }, night: { kind: 'sleep' } },
      })),
    };
    const next = resolveTurn(s);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('3 adet Sıcak') || e.text.includes('3 adet'))).toBe(true);
  });
});

describe('şemalar', () => {
  it('her şema bir yükseltmenin 3. seviyesini açar ve bulunabileceği yer bellidir', () => {
    for (const bp of Object.values(BLUEPRINTS)) {
      const l3 = STRUCTURE_UPGRADES[bp.unlocks]?.find((u) => u.level === 3);
      expect(l3?.blueprint).toBe(bp.id);
      expect(bp.foundAt.length).toBeGreaterThan(0);
    }
  });

  it('gözcüler şemaları bulur; bulunan şema tekrar çıkmaz', () => {
    let found = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const base = quiet(newGame(seed));
      const s: GameState = {
        ...base,
        blueprints: ['bp_dewTrap'],
        characters: base.characters.map((c, i) =>
          i === 0
            ? { ...c, orders: { ...c.orders, night: { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none', mission: 'scout' } } }
            : c,
        ),
      };
      const next = resolveTurn(s);
      expect(next.blueprints.filter((b) => b === 'bp_dewTrap')).toHaveLength(1);
      if (next.blueprints.includes('bp_waterWorks')) found++;
    }
    expect(found).toBeGreaterThan(4);
    expect(blueprintsAt({ blueprints: ['bp_waterWorks', 'bp_dewTrap'] }, 'school')).toEqual([]);
  });
});
