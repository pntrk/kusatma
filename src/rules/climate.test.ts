import { describe, expect, it } from 'vitest';
import {
  CLIMATE,
  LOCATIONS,
  LOCATION_IDS,
  HOME_DISTRICT,
  applyAction,
  closedRoads,
  exposureChance,
  newGame,
  outdoorTemp,
  planRoute,
  resolveTurn,
  roomClimate,
  routeOpenTo,
  snowDepth,
  snowTrailDelta,
  tempBand,
  weatherOn,
  type GameState,
} from './index';

/** Herkes uyur, kimse dışarı çıkmaz: gece yalnızca sığınağın kendi işleri olur. */
function quiet(s: GameState): GameState {
  return {
    ...s,
    pendingDilemma: null,
    pendingNewcomer: null,
    raidShieldUntil: 999,
    cityEvents: [],
    craftQueue: [],
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' }, day: { kind: 'rest' } } })),
  };
}

const winterDay = (s: GameState) => s.winterStart + 1;

/** Karla en az bir yolun kapandığı (tohum, gün). */
function snowedIn(): GameState {
  for (let seed = 1; seed < 200; seed++) {
    const s = newGame(seed);
    for (let d = s.winterStart; d <= s.winterEnd; d++) {
      if (closedRoads({ ...s, day: d }).length > 0) return { ...s, day: d };
    }
  }
  throw new Error('kar yolu kapatmadı');
}

describe('dış sıcaklık ve kar', () => {
  it('tohumdan gelir, kış sonbahardan soğuktur', () => {
    const s = newGame(5);
    expect(outdoorTemp(s, 20)).toBe(outdoorTemp(newGame(5), 20));
    const avg = (from: number, to: number) => {
      let sum = 0;
      for (let d = from; d <= to; d++) sum += outdoorTemp(s, d);
      return sum / (to - from + 1);
    };
    expect(avg(s.winterStart, s.winterEnd)).toBeLessThan(avg(1, 8) - 10);
    for (let d = s.winterStart; d <= s.winterEnd; d++) expect(outdoorTemp(s, d)).toBeLessThan(0);
  });

  it('kar kışın birikir, sonra erir; kıştan önce yerde kar yoktur', () => {
    const s = newGame(3);
    expect(snowDepth(s, s.winterStart - 1)).toBe(0);
    const snowDays = Array.from({ length: s.winterEnd - s.winterStart + 1 }, (_, i) => s.winterStart + i).filter(
      (d) => weatherOn(s, d) === 'snow',
    );
    expect(snowDays.length).toBeGreaterThan(0);
    for (const d of snowDays) expect(snowDepth(s, d)).toBeGreaterThan(snowDepth(s, d - 1) * CLIMATE.snow.settle - 1);
    expect(snowDepth(s, s.winterEnd + 10)).toBe(0);
  });

  it('kar izi: yağan kar izleri örter, yağmayan gecede yerdeki kar iz bırakır', () => {
    const s = newGame(3);
    for (let d = s.winterStart; d <= s.winterEnd; d++) {
      const delta = snowTrailDelta(s, d);
      if (weatherOn(s, d) === 'snow') expect(delta).toBeLessThan(0);
      else if (snowDepth(s, d) > 0) expect(delta).toBeGreaterThan(0);
    }
    expect(snowTrailDelta(s, 3)).toBe(0);
  });
});

describe('oda sıcaklığı', () => {
  it('kalabalık ve yalıtım odayı ısıtır', () => {
    const s = { ...newGame(8), day: 20 };
    const one = roomClimate(s, { people: 1 });
    const five = roomClimate(s, { people: 5 });
    expect(five.temp).toBeGreaterThan(one.temp);
    const insulated = roomClimate({ ...s, structures: { ...s.structures, insulation: 2 } }, { people: 1 });
    expect(insulated.unheated).toBeGreaterThan(one.unheated);
  });

  it('soba ayarı yakıtı ve sıcaklığı belirler', () => {
    const base = { ...newGame(8), day: 20 };
    const s: GameState = { ...base, structures: { ...base.structures, heater: 1 }, inventory: { wood: 20 } };
    const off = roomClimate({ ...s, heaterMode: 'off' });
    const save = roomClimate({ ...s, heaterMode: 'save' });
    const warm = roomClimate({ ...s, heaterMode: 'warm' });
    expect(off.burn).toBe(0);
    expect(save.temp).toBeGreaterThanOrEqual(CLIMATE.targets.save);
    expect(warm.burn).toBeGreaterThan(save.burn);
    expect(warm.temp).toBeGreaterThan(save.temp);
  });

  it('gece soba hesaplanan yakıtı yakar ve rapora sıcaklığı yazar', () => {
    const base = quiet(newGame(8));
    const s: GameState = {
      ...base,
      day: winterDay(base),
      structures: { ...base.structures, heater: 1 },
      inventory: { ...base.inventory, wood: 10, charcoal: 0 },
    };
    const room = roomClimate(s);
    expect(room.burn).toBeGreaterThan(0);
    const next = resolveTurn(s);
    expect(next.inventory.wood ?? 0).toBe(10 - room.burn);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('bodrum') && e.text.includes('°C'))).toBe(true);
  });

  it('yakıt yetmezse soba elde kalanı yakar ve oda hedefin altında kalır', () => {
    const base = quiet(newGame(8));
    const s: GameState = {
      ...base,
      day: winterDay(base),
      heaterMode: 'warm',
      structures: { ...base.structures, heater: 1 },
      inventory: { ...base.inventory, wood: 1, charcoal: 0 },
    };
    const room = roomClimate(s);
    expect(room.short).toBe(true);
    const next = resolveTurn(s);
    expect(next.inventory.wood ?? 0).toBe(0);
    expect(next.reports[0]!.entries.some((e) => e.text.includes('Yakıt yetmedi'))).toBe(true);
  });

  it('soğuk oda sıcak odadan daha çok yıpratır ve acıktırır', () => {
    const base = quiet(newGame(8));
    const day = winterDay(base);
    const cold: GameState = { ...base, day, structures: { ...base.structures, heater: 0 }, inventory: {} };
    const warm: GameState = { ...base, day, heaterMode: 'warm', structures: { ...base.structures, heater: 1 }, inventory: { wood: 20 } };
    expect(roomClimate(cold).band).not.toBe('warm');
    expect(roomClimate(warm).band).toBe('warm');
    const total = (s: GameState, k: 'health' | 'morale' | 'hunger') =>
      resolveTurn(s).characters.reduce((sum, c) => sum + c[k], 0);
    expect(total(cold, 'health')).toBeLessThan(total(warm, 'health'));
    expect(total(cold, 'morale')).toBeLessThan(total(warm, 'morale'));
    expect(total(cold, 'hunger')).toBeGreaterThan(total(warm, 'hunger'));
  });

  it('sıcak oda hipotermiyi geçirir', () => {
    const base = quiet(newGame(8));
    const s: GameState = {
      ...base,
      day: winterDay(base),
      heaterMode: 'warm',
      structures: { ...base.structures, heater: 1 },
      inventory: { wood: 20 },
      characters: base.characters.map((c, i) => (i === 0 ? { ...c, specialCondition: 'hypothermia' } : c)),
    };
    expect(resolveTurn(s).characters[0]!.specialCondition).toBe('none');
  });

  it('sıcaklık eşikleri', () => {
    expect(tempBand(20)).toBe('warm');
    expect(tempBand(CLIMATE.bands.cool)).toBe('cool');
    expect(tempBand(CLIMATE.bands.cold)).toBe('cold');
    expect(tempBand(CLIMATE.bands.veryCold)).toBe('veryCold');
    expect(tempBand(CLIMATE.bands.veryCold - 1)).toBe('freezing');
  });

  it('soba ayarı eylemle değişir', () => {
    const s = newGame(2);
    const r = applyAction(s, { type: 'setHeaterMode', mode: 'warm' });
    expect(r.ok && r.state.heaterMode).toBe('warm');
  });
});

describe('karla kapanan yollar', () => {
  it('kapalı yolun ötesine görev verilemez, ev mahallesine her zaman gidilir', () => {
    const s = snowedIn();
    const blocked = LOCATION_IDS.filter((id) => !routeOpenTo(s, id));
    expect(blocked.length).toBeGreaterThan(0);
    for (const id of LOCATION_IDS.filter((l) => LOCATIONS[l].district === HOME_DISTRICT)) expect(routeOpenTo(s, id)).toBe(true);
    const id = blocked[0]!;
    expect(planRoute(s, id).closed).toBe(true);
    const visible: GameState = {
      ...s,
      districts: Object.fromEntries(Object.entries(s.districts).map(([k, d]) => [k, { ...d, fog: 'scouted' }])) as GameState['districts'],
      bridgeRepaired: true,
    };
    const c = visible.characters[0]!;
    const r = applyAction(visible, { type: 'setNightTask', charId: c.id, task: { kind: 'scavenge', locationId: id, stance: 'cautious', weapon: 'none' } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('karla');
  });

  it('önceden verilmiş emir kapanan yolda geri döner', () => {
    const s = snowedIn();
    const id = LOCATION_IDS.find((l) => !routeOpenTo(s, l))!;
    const base = quiet(s);
    const st: GameState = {
      ...base,
      characters: base.characters.map((c, i) =>
        i === 0 ? { ...c, orders: { ...c.orders, night: { kind: 'scavenge', locationId: id, stance: 'cautious', weapon: 'none' } } } : c,
      ),
    };
    const next = resolveTurn(st);
    expect(next.reports[0]!.entries.some((e) => e.tag === 'snow')).toBe(true);
  });
});

describe('dışarıda ayaz', () => {
  it('donma olasılığı soğukla artar, palto azaltır', () => {
    const bare = { equipment: { weapon: 'none', armor: 'none', tool: 'none', pack: 'none' } } as const;
    const coat = { equipment: { ...bare.equipment, armor: 'warmCoat' } } as const;
    expect(exposureChance(0, bare)).toBe(0);
    expect(exposureChance(-15, bare)).toBeGreaterThan(exposureChance(-8, bare));
    expect(exposureChance(-15, coat)).toBeLessThan(exposureChance(-15, bare));
  });
});

describe('kar eritme', () => {
  function snowy(): GameState {
    const s = snowedIn();
    return { ...s, day: s.day + 1, structures: { ...s.structures, heater: 1 }, inventory: { wood: 5 }, snowMeltedToday: 0 };
  }

  it('kar yoksa eritilemez', () => {
    const s = { ...newGame(2), structures: { heater: 1 }, inventory: { wood: 5 } };
    expect(applyAction(s, { type: 'meltSnow', boil: false }).ok).toBe(false);
  });

  it('bir yakıt kirli su, kaynatmak bir yakıt daha ile temiz su verir; günde sınırlı', () => {
    const s = snowy();
    const a = applyAction(s, { type: 'meltSnow', boil: false });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.state.inventory.wood).toBe(5 - CLIMATE.melt.fuel);
    expect(a.state.inventory.dirtyWater).toBe(CLIMATE.melt.water);
    const b = applyAction(a.state, { type: 'meltSnow', boil: true });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(b.state.inventory.cleanWater).toBe(CLIMATE.melt.water);
    expect(b.state.inventory.wood).toBe(5 - 2 * CLIMATE.melt.fuel - CLIMATE.melt.boilFuel);
    expect(applyAction(b.state, { type: 'meltSnow', boil: false }).ok).toBe(false);
  });

  it('soba ya da ocak olmadan kar eritilemez', () => {
    const s = { ...snowy(), structures: {} };
    expect(applyAction(s, { type: 'meltSnow', boil: false }).ok).toBe(false);
  });
});
