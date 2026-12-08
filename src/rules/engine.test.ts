import { describe, expect, it } from 'vitest';
import { Rng } from './rng';
import { planDay, playSeason, randomPlanDay } from '../sim/bot';
import {
  ITEMS,
  ITEM_IDS,
  RECIPES,
  SURVIVAL,
  normalizeGameState,
  activeCharacters,
  applyAction,
  craftBlocker,
  newGame,
  resolveTurn,
  type GameState,
} from './index';

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const v of Object.values(obj)) deepFreeze(v);
  }
  return obj;
}

function expectSaneState(s: GameState) {
  for (const [id, qty] of Object.entries(s.inventory)) {
    expect(qty, `envanter ${id}`).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(qty), `envanter ${id} sayı olmalı`).toBe(true);
  }
  for (const c of s.characters) {
    for (const key of ['hunger', 'thirst', 'fatigue', 'health', 'morale'] as const) {
      expect(c[key], `${c.name}.${key}`).toBeGreaterThanOrEqual(0);
      expect(c[key], `${c.name}.${key}`).toBeLessThanOrEqual(100);
    }
  }
  for (const d of Object.values(s.districts)) {
    expect(d.hold, `${d.id} hakimiyeti`).toBeGreaterThanOrEqual(1);
    expect(d.hold, `${d.id} hakimiyeti`).toBeLessThanOrEqual(100);
  }
  for (const loc of s.locations) {
    for (const [id, qty] of Object.entries(loc.stock)) {
      expect(qty, `${loc.id} stoğu ${id}`).toBeGreaterThanOrEqual(0);
    }
  }
  expect(s.powerStorage).toBeGreaterThanOrEqual(0);
  expect(s.powerStorage).toBeLessThanOrEqual(s.maxPowerStorage);
}

describe('newGame', () => {
  it('aynı tohumla aynı oyunu üretir', () => {
    expect(newGame(42)).toEqual(newGame(42));
  });

  it('farklı tohumlarla farklı oyunlar üretir', () => {
    const states = [1, 2, 3, 4, 5].map((s) => JSON.stringify(newGame(s).characters));
    expect(new Set(states).size).toBeGreaterThan(1);
  });

  it('iki aktif karakterle ve geçerli bir durumla başlar', () => {
    const s = newGame(7);
    expect(activeCharacters(s)).toHaveLength(2);
    expect(s.day).toBe(1);
    expect(s.gameOver).toBeNull();
    expectSaneState(s);
  });
});

describe('resolveTurn', () => {
  it('önceki durumu değiştirmez', () => {
    const s = deepFreeze(planDay(newGame(11)));
    expect(() => resolveTurn(s)).not.toThrow();
  });

  it('deterministiktir', () => {
    const s = planDay(newGame(99));
    expect(resolveTurn(s)).toEqual(resolveTurn(s));
  });

  it('günü bir artırır ve bir rapor ekler', () => {
    const s = newGame(5);
    const next = resolveTurn(s);
    expect(next.day).toBe(2);
    expect(next.reports[0]!.day).toBe(1);
    expect(next.reports.length).toBe(s.reports.length + 1);
  });

  it('bitmiş oyunu değiştirmez', () => {
    const s: GameState = { ...newGame(5), gameOver: { reason: 'ceasefire', score: 10 } };
    expect(resolveTurn(s)).toBe(s);
  });

  it('kimse ölmediyse sezon sonunda ateşkes ilan edilir', () => {
    let s: GameState = { ...newGame(3), day: 45, seasonLength: 45 };
    s = resolveTurn(s);
    if (activeCharacters(s).length > 0) {
      expect(s.gameOver?.reason).toBe('ceasefire');
    } else {
      expect(s.gameOver?.reason).toBe('allDead');
    }
  });

  it('hayatta kimse kalmayınca oyun biter', () => {
    const base = newGame(8);
    const s: GameState = {
      ...base,
      characters: base.characters.map((c) => ({ ...c, status: 'dead' as const, endedDay: 1 })),
    };
    const next = resolveTurn(s);
    expect(activeCharacters(next)).toHaveLength(0);
    expect(next.gameOver?.reason).toBe('allDead');
  });
});

describe('bütün sezon boyunca değişmezler', () => {
  const seeds = Array.from({ length: 25 }, (_, i) => 1000 + i * 37);

  it.each(seeds)('tohum %i: durum her gün geçerli kalır ve sezon biter', (seed) => {
    let s = newGame(seed);
    for (let i = 0; i < 200 && !s.gameOver; i++) {
      s = resolveTurn(planDay(s));
      expectSaneState(s);
    }
    expect(s.gameOver).not.toBeNull();
    expect(s.day).toBeLessThanOrEqual(s.seasonLength + 1);
  });

  it.each(seeds.slice(0, 10))('tohum %i: kaotik oyuncuyla da durum geçerli kalır', (seed) => {
    const rng = new Rng(seed * 7);
    let s = newGame(seed);
    for (let i = 0; i < 200 && !s.gameOver; i++) {
      s = resolveTurn(randomPlanDay(s, rng));
      expectSaneState(s);
    }
    expect(s.gameOver).not.toBeNull();
  });

  it('aynı tohumla aynı sezon sonucunu verir', () => {
    expect(playSeason(newGame(1234))).toEqual(playSeason(newGame(1234)));
  });
});

describe('applyAction', () => {
  it('bitmiş oyunda eylemi reddeder', () => {
    const s: GameState = { ...newGame(1), gameOver: { reason: 'allDead', score: 0 } };
    expect(applyAction(s, { type: 'buy', item: 'canned' }).ok).toBe(false);
  });

  it('olmayan karakter için görev vermeyi reddeder', () => {
    const r = applyAction(newGame(1), { type: 'setDayTask', charId: 'yok', task: { kind: 'rest' } });
    expect(r.ok).toBe(false);
  });

  it('bahçe kurulmadan bahçe görevini reddeder', () => {
    const s = newGame(1);
    const c = activeCharacters(s)[0]!;
    const r = applyAction(s, { type: 'setDayTask', charId: c.id, task: { kind: 'garden' } });
    expect(r.ok).toBe(false);
  });

  it('köprünün öte yakasına keşfi reddeder', () => {
    const s = newGame(1);
    const c = activeCharacters(s)[0]!;
    const r = applyAction(s, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'checkpoint', stance: 'cautious', weapon: 'none' },
    });
    expect(r.ok).toBe(false);
  });

  it('powerbank envanterden aküye bağlanır, dolu aküde ve yakıtta reddedilir', () => {
    const base = newGame(1);
    const s: GameState = { ...base, powerStorage: 10, inventory: { ...base.inventory, powerbank: 1, fuel: 1 } };
    const r = applyAction(s, { type: 'useItem', item: 'powerbank' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.inventory.powerbank ?? 0).toBe(0);
    expect(r.state.powerStorage).toBe(Math.min(s.maxPowerStorage, 10 + ITEMS.powerbank.powerCharge!));
    expect(applyAction(r.state, { type: 'useItem', item: 'powerbank' }).ok).toBe(false);
    expect(applyAction(s, { type: 'useItem', item: 'fuel' }).ok).toBe(false);
    const full: GameState = { ...s, powerStorage: s.maxPowerStorage };
    expect(applyAction(full, { type: 'useItem', item: 'powerbank' }).ok).toBe(false);
    // Akü grubu yoksa bağlanacak yer yok.
    const noBattery: GameState = { ...s, structures: { ...s.structures, batteryBank: 0 } };
    expect(applyAction(noBattery, { type: 'useItem', item: 'powerbank' }).ok).toBe(false);
  });

  it('bekleyen ikilem yokken ikilem çözmeyi reddeder', () => {
    expect(applyAction(newGame(1), { type: 'resolveDilemma', choiceId: 'x' }).ok).toBe(false);
  });

  it('kapıda kimse yokken yeni geleni kabul etmeyi reddeder', () => {
    expect(applyAction(newGame(1), { type: 'acceptNewcomer' }).ok).toBe(false);
  });

  it('hiçbir alım-satım eylemi envanteri eksiye düşürmez', () => {
    let s = newGame(21);
    for (const item of ITEM_IDS) {
      for (let i = 0; i < 20; i++) {
        for (const type of ['buy', 'sell', 'donate'] as const) {
          const r = applyAction(s, { type, item });
          if (r.ok) s = r.state;
        }
      }
    }
    expectSaneState(s);
    expect(s.tradeCredit).toBeGreaterThanOrEqual(0);
  });

  it('engeli olmayan her tarif kuyruğa eklenebilir, engelli olan eklenemez', () => {
    const s = newGame(2);
    for (const recipe of RECIPES) {
      const r = applyAction(s, { type: 'enqueueCraft', recipeId: recipe.id });
      expect(r.ok, recipe.id).toBe(craftBlocker(s, recipe.id) === null);
    }
  });

  it('girdisi olmayan tarifi reddeder', () => {
    const s: GameState = { ...newGame(2), inventory: {} };
    const r = applyAction(s, { type: 'enqueueCraft', recipeId: 'cook_meal' });
    expect(r.ok).toBe(false);
  });
});

describe('su ihtiyacı', () => {
  /** Tek karakterli, olaysız ve kontrollü bir başlangıç durumu. */
  function soloState(inventory: GameState['inventory'], thirst: number): GameState {
    const base = newGame(77);
    const [c] = base.characters;
    return {
      ...base,
      inventory,
      cityEvents: [],
      characters: [
        {
          ...c!,
          thirst,
          hunger: 0,
          health: 100,
          illness: 0,
          wound: 0,
          traits: [],
          orders: { ...c!.orders, day: { kind: 'rest' }, night: { kind: 'sleep' } },
        },
      ],
    };
  }

  it('susamış karakter önce temiz su içer', () => {
    const next = resolveTurn(soloState({ cleanWater: 2, dirtyWater: 2 }, 60));
    expect(next.inventory.cleanWater).toBe(1);
    expect(next.inventory.dirtyWater).toBe(2);
    expect(next.characters[0]!.thirst).toBe(60 - SURVIVAL.thirst.cleanWaterRelief + SURVIVAL.thirst.dailyGain);
  });

  it('temiz su yoksa kirli su içer', () => {
    const next = resolveTurn(soloState({ dirtyWater: 2 }, 60));
    expect(next.inventory.dirtyWater).toBe(1);
    expect(next.characters[0]!.thirst).toBe(60 - SURVIVAL.thirst.dirtyWaterRelief + SURVIVAL.thirst.dailyGain);
  });

  it('susamamış karakter su içmez', () => {
    const next = resolveTurn(soloState({ cleanWater: 2 }, 0));
    expect(next.inventory.cleanWater).toBe(2);
    expect(next.characters[0]!.thirst).toBe(SURVIVAL.thirst.dailyGain);
  });

  it('susuzluk sağlığı düşürür ve sonunda öldürür', () => {
    let s = soloState({}, 80);
    const firstDay = resolveTurn(s);
    expect(firstDay.characters[0]!.health).toBeLessThan(100);
    for (let i = 0; i < 30 && !s.gameOver; i++) s = resolveTurn(s);
    expect(s.characters[0]!.status).toBe('dead');
    expect(s.reports.some((r) => r.entries.some((e) => e.text.includes('susuzluğa')))).toBe(true);
  });

  it('eski kayıtlarda eksik susuzluk değeri tamamlanır', () => {
    const base = newGame(5);
    const old = {
      ...base,
      characters: base.characters.map(({ thirst: _thirst, ...rest }) => rest),
    } as unknown as GameState;
    const fixed = normalizeGameState(old);
    for (const c of fixed.characters) expect(c.thirst).toBe(20);
  });
});
