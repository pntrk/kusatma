import { describe, expect, it } from 'vitest';
import {
  BLUEPRINTS,
  STRUCTURE_UPGRADES,
  applyAction,
  blueprintsAt,
  kitchenChoreLimit,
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

describe('anında mutfak, beslenme ve su arıtma', () => {
  it('tıklandığında karakter anında konserve/yemek yer ve su içer', () => {
    const base = newGame(11);
    const charId = base.characters[0]!.id;
    const hungryThirsty: GameState = {
      ...base,
      inventory: { ...base.inventory, canned: 2, meal: 1, cleanWater: 2 },
      characters: base.characters.map((c, i) => (i === 0 ? { ...c, hunger: 80, thirst: 75 } : c)),
    };

    const eatRes = applyAction(hungryThirsty, { type: 'useItem', item: 'canned', charId });
    expect(eatRes.ok).toBe(true);
    if (!eatRes.ok) return;
    const afterEat = eatRes.state.characters.find((c) => c.id === charId)!;
    expect(afterEat.hunger).toBeLessThan(80);
    expect(afterEat.lastPoseAction?.pose).toBe('eat');
    expect(afterEat.lastPoseAction?.label).toMatch(/açlığımı bastırdı/);
    expect(afterEat.lastPoseAction?.label).not.toMatch(/\d/);
    expect(eatRes.state.inventory.canned).toBe(1);

    const drinkRes = applyAction(eatRes.state, { type: 'useItem', item: 'cleanWater', charId });
    expect(drinkRes.ok).toBe(true);
    if (!drinkRes.ok) return;
    const afterDrink = drinkRes.state.characters.find((c) => c.id === charId)!;
    expect(afterDrink.thirst).toBe(25);
    expect(afterDrink.lastPoseAction?.pose).toBe('drink');
    expect(afterDrink.lastPoseAction?.label).toMatch(/kuruluğu geçti|susuzluğumu bastırdı/);
    expect(afterDrink.lastPoseAction?.label).not.toMatch(/\d/);
    expect(drinkRes.state.inventory.cleanWater).toBe(1);
  });

  it('ocak atölye kuyruğuna girer, yükseltilmiş ocakta anında sıcak yemek pişer ve kirli su filtrelenir', () => {
    const base = rich(newGame(12));
    const s0: GameState = {
      ...base,
      structures: { ...base.structures, stove: 0, waterFilter: 1, workbench: 1 },
      inventory: { ...base.inventory, rawFood: 4, cleanWater: 4, dirtyWater: 4, meal: 0 },
    };

    const buildRes = applyAction(s0, { type: 'instantKitchenAction', recipeId: 'build_stove' });
    expect(buildRes.ok).toBe(true);
    if (!buildRes.ok) return;
    // İnşaat anında bitmez: emek ister, atölye kuyruğuna girer.
    expect(buildRes.state.structures.stove ?? 0).toBe(0);
    expect(buildRes.state.craftQueue.map((j) => j.recipeId)).toContain('build_stove');
    const built: GameState = { ...buildRes.state, structures: { ...buildRes.state.structures, stove: 1 }, craftQueue: [] };

    const upgRes = applyAction(built, { type: 'upgradeStructure', structure: 'stove' });
    expect(upgRes.ok).toBe(true);
    if (!upgRes.ok) return;
    expect(structureLevel(upgRes.state, 'stove')).toBe(2);

    const cookRes = applyAction(upgRes.state, { type: 'instantKitchenAction', recipeId: 'cook_meal' });
    expect(cookRes.ok).toBe(true);
    if (!cookRes.ok) return;
    // Seviye 2 ocakta cook_meal 2 + 1 = 3 porsiyon sıcak yemek verir
    expect(cookRes.state.inventory.meal).toBe(3);

    const filterRes = applyAction(cookRes.state, { type: 'instantKitchenAction', recipeId: 'filter_water' });
    expect(filterRes.ok).toBe(true);
    if (!filterRes.ok) return;
    expect(filterRes.state.inventory.dirtyWater).toBe(2);
    expect(filterRes.state.inventory.cleanWater).toBe(5);
  });

  it('mutfakta elle yapılan iş günlük el sayısıyla sınırlıdır', () => {
    const base = rich(newGame(12));
    let s: GameState = {
      ...base,
      structures: { ...base.structures, waterFilter: 1 },
      inventory: { ...base.inventory, dirtyWater: 40 },
    };
    const limit = kitchenChoreLimit(s);
    for (let i = 0; i < limit; i++) {
      const r = applyAction(s, { type: 'instantKitchenAction', recipeId: 'filter_water' });
      expect(r.ok).toBe(true);
      if (r.ok) s = r.state;
    }
    expect(applyAction(s, { type: 'instantKitchenAction', recipeId: 'filter_water' }).ok).toBe(false);
  });

  it('tok kişiye yemek, susamamış kişiye su verilmez; kirli su gündüz de hastalık riski taşır', () => {
    const base = rich(newGame(12));
    const id = base.characters[0]!.id;
    const full: GameState = {
      ...base,
      characters: base.characters.map((c) => ({ ...c, hunger: 0, thirst: 0 })),
      inventory: { ...base.inventory, canned: 2, cleanWater: 2 },
    };
    expect(applyAction(full, { type: 'useItem', item: 'canned', charId: id }).ok).toBe(false);
    expect(applyAction(full, { type: 'useItem', item: 'cleanWater', charId: id }).ok).toBe(false);

    let sick = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s: GameState = {
        ...base,
        rngState: seed * 7919,
        characters: base.characters.map((c) => ({ ...c, thirst: 60, illness: 0 })),
        inventory: { ...base.inventory, dirtyWater: 1 },
      };
      const r = applyAction(s, { type: 'useItem', item: 'dirtyWater', charId: id });
      expect(r.ok).toBe(true);
      if (r.ok && r.state.characters.find((c) => c.id === id)!.illness > 0) sick++;
    }
    expect(sick).toBeGreaterThan(5);
    expect(sick).toBeLessThan(40);
  });
});

