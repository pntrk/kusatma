import { HOME_DISTRICT, newGame, neighbors } from '@kusatma/rules';
import { describe, expect, it } from 'vitest';
import { SceneSim, coverTransform, flickerValue, mulberry32, type SceneSpec } from './engine';
import { nextMotion, parseMotion } from './motion';
import { shellingFromState, shelterInput, shelterSceneSpec, type ShelterSceneInput } from './shelterScene';

const BASE: ShelterSceneInput = {
  weather: 'dry',
  winter: false,
  heaterLit: false,
  stoveBuilt: false,
  generatorRunning: false,
  blackout: false,
  night: false,
  shelling: 0.3,
  shellingNear: false,
  wind: 0.2,
};

function spec(over: Partial<ShelterSceneInput> = {}): SceneSpec {
  return shelterSceneSpec({ ...BASE, ...over });
}

function run(sim: SceneSim, seconds: number, dt = 1 / 30): void {
  for (let t = 0; t < seconds; t += dt) sim.step(dt);
}

describe('sahne eşlemesi', () => {
  it('aynı en-boy oranında kaydırma yok', () => {
    const m = coverTransform(1280, 714, 1280, 1280 / 714);
    expect(m.scale).toBeCloseTo(1);
    expect(m.offX).toBeCloseTo(0);
    expect(m.offY).toBeCloseTo(0);
  });

  it('dar ekranda görsel yanlardan kırpılır (object-fit: cover gibi)', () => {
    const m = coverTransform(390, 410, 1280, 1280 / 714);
    expect(m.scale).toBeCloseTo(410 / 714);
    expect(m.offX).toBeLessThan(0);
    expect(m.offY).toBeCloseTo(0);
  });
});

describe('canlı sahne benzetimi', () => {
  it('yağmur damlaları açık alanların dışına taşmaz', () => {
    const sim = new SceneSim(spec({ weather: 'rain' }), 'full', mulberry32(3));
    expect(sim.drops.length).toBeGreaterThan(100);
    run(sim, 6);
    const regions = sim.spec.weather.regions;
    for (const d of sim.drops) {
      const r = regions[d.region]!;
      expect(d.x).toBeGreaterThanOrEqual(r.x0 - 30);
      expect(d.x).toBeLessThanOrEqual(r.x1 + 30);
      expect(d.y - d.len).toBeLessThanOrEqual(r.y1);
    }
  });

  it('hava değişince yağış türü değişir, benzetim baştan kurulmaz', () => {
    const sim = new SceneSim(spec({ weather: 'rain' }), 'full', mulberry32(4));
    run(sim, 1);
    const t = sim.time;
    sim.setSpec(spec({ weather: 'snow' }));
    expect(sim.drops.length).toBe(0);
    expect(sim.flakes.length).toBeGreaterThan(50);
    expect(sim.time).toBe(t);
    sim.setSpec(spec({ weather: 'dry' }));
    expect(sim.flakes.length).toBe(0);
  });

  it('azaltılmış harekette daha az parçacık var', () => {
    const full = new SceneSim(spec({ weather: 'rain' }), 'full', mulberry32(5));
    const reduced = new SceneSim(spec({ weather: 'rain' }), 'reduced', mulberry32(5));
    expect(reduced.drops.length).toBeLessThan(full.drops.length * 0.6);
    expect(reduced.motes.length).toBeLessThan(full.motes.length);
  });

  it('uzun süre çalışınca parçacık sayısı sınırlı kalır', () => {
    const sim = new SceneSim(
      spec({ weather: 'rain', heaterLit: true, stoveBuilt: true, generatorRunning: true, shelling: 1 }),
      'full',
      mulberry32(6),
    );
    let maxPuffs = 0;
    let maxSparks = 0;
    for (let i = 0; i < 30 * 120; i++) {
      sim.step(1 / 30);
      maxPuffs = Math.max(maxPuffs, sim.puffs.length);
      maxSparks = Math.max(maxSparks, sim.sparks.length);
    }
    expect(maxPuffs).toBeLessThan(160);
    expect(maxSparks).toBeLessThan(400);
  });

  it('yoğun bombardımanda sarsıntı olur, lambalar sallanır, tavandan toz dökülür', () => {
    const sim = new SceneSim(spec({ shelling: 1, shellingNear: true }), 'full', mulberry32(7));
    const shakes: number[] = [];
    sim.onShake = (s) => shakes.push(s);
    let maxSwing = 0;
    let grit = 0;
    for (let i = 0; i < 30 * 60; i++) {
      sim.step(1 / 30);
      maxSwing = Math.max(maxSwing, sim.swing);
      grit = Math.max(grit, sim.sparks.filter((s) => s.kind === 'grit').length);
    }
    expect(shakes.length).toBeGreaterThan(1);
    expect(shakes.every((s) => s === 1)).toBe(true);
    expect(maxSwing).toBeGreaterThan(0.5);
    expect(grit).toBeGreaterThan(10);
  });

  it('azaltılmış harekette ekran sarsılmaz ve moloz dökülmez', () => {
    const sim = new SceneSim(spec({ shelling: 1, shellingNear: true }), 'reduced', mulberry32(8));
    let shakes = 0;
    sim.onShake = () => shakes++;
    let grit = 0;
    for (let i = 0; i < 30 * 60; i++) {
      sim.step(1 / 30);
      grit += sim.sparks.filter((s) => s.kind === 'grit').length;
    }
    expect(shakes).toBe(0);
    expect(grit).toBe(0);
  });

  it('lamba titremesi makul aralıkta kalır', () => {
    const sim = new SceneSim(spec(), 'full', mulberry32(9));
    const light = sim.spec.lights[0]!;
    for (let t = 0; t < 20; t += 0.05) {
      const v = flickerValue(light, sim.lightStates[0]!, t);
      expect(v).toBeGreaterThan(0.45);
      expect(v).toBeLessThan(1.2);
    }
  });

  it('büyük adımlar (sekme geri gelince) tek karede sıçratmaz', () => {
    const sim = new SceneSim(spec({ weather: 'snow' }), 'full', mulberry32(10));
    sim.step(5);
    expect(sim.time).toBeCloseTo(0.05);
  });
});

describe('sığınak sahnesi', () => {
  it('hava durumu yağışa dönüşür', () => {
    expect(spec({ weather: 'rain' }).weather.kind).toBe('rain');
    expect(spec({ weather: 'snow' }).weather.kind).toBe('snow');
    expect(spec({ weather: 'dry' }).weather.kind).toBe('none');
    expect(spec({ weather: 'overcast' }).weather.kind).toBe('none');
    expect(spec({ weather: 'frost' }).weather.kind).toBe('none');
  });

  it('elektrik kesilince ampuller söner, gaz lambaları yanar', () => {
    const on = spec();
    const off = spec({ blackout: true });
    const bulbs = (s: SceneSpec) => s.lights.filter((l) => l.color[2] === 160);
    expect(bulbs(on).every((l) => l.power > 0)).toBe(true);
    expect(bulbs(off).every((l) => l.power === 0)).toBe(true);
    expect(off.lights.filter((l) => l.swing).every((l) => l.power > 0)).toBe(true);
  });

  it('soba yanınca baca tüter, ateş ışığı ve kıvılcım çıkar', () => {
    const cold = spec();
    const lit = spec({ heaterLit: true });
    expect(cold.embers).toHaveLength(0);
    expect(lit.embers).toHaveLength(1);
    expect(lit.smoke.length).toBe(cold.smoke.length + 1);
    expect(lit.lights.length).toBe(cold.lights.length + 1);
  });

  it('jeneratör çalışırken egzoz dumanı var', () => {
    expect(spec({ generatorRunning: true }).smoke.length).toBe(spec().smoke.length + 1);
  });

  it('gece ışıklar daha parlak, kargalar yok', () => {
    const day = spec();
    const night = spec({ night: true });
    expect(night.lights[0]!.power).toBeGreaterThan(day.lights[0]!.power);
    expect(night.birds).toBe(0);
    expect(day.birds).toBeGreaterThan(0);
  });

  it('cephe sığınağa yaklaşınca bombardıman sıklaşır', () => {
    const calm = shellingFromState({ offensives: [], day: 1, seasonLength: 45 });
    const nearby = shellingFromState({
      offensives: [{ id: 'o', attacker: 'gang', target: neighbors(HOME_DISTRICT)[0]!, startDay: 1, endDay: 3 }],
      day: 2,
      seasonLength: 45,
    });
    const home = shellingFromState({
      offensives: [{ id: 'o', attacker: 'gang', target: HOME_DISTRICT, startDay: 1, endDay: 3 }],
      day: 2,
      seasonLength: 45,
    });
    const preparing = shellingFromState({
      offensives: [{ id: 'o', attacker: 'gang', target: HOME_DISTRICT, startDay: 5, endDay: 7 }],
      day: 2,
      seasonLength: 45,
    });
    expect(calm.near).toBe(false);
    expect(nearby.intensity).toBeGreaterThan(calm.intensity);
    expect(home.intensity).toBeGreaterThan(nearby.intensity);
    expect(home.near).toBe(true);
    expect(preparing.near).toBe(false);
    expect(home.intensity).toBeLessThanOrEqual(1);
  });

  it('gerçek oyun durumundan sahne girdisi üretilir', () => {
    const s = newGame(2);
    const input = shelterInput(s, false);
    expect(input.wind).toBeGreaterThanOrEqual(-1);
    expect(input.wind).toBeLessThanOrEqual(1);
    expect(input.shelling).toBeGreaterThan(0);
    expect(() => shelterSceneSpec(input)).not.toThrow();
  });

  it('merdiven boşluğundan ışık huzmesi süzülür; sobasız kışta tabanda soğuk buğu oluşur', () => {
    const coldWinter = spec({ winter: true, heaterLit: false });
    const warmWinter = spec({ winter: true, heaterLit: true });
    expect(coldWinter.shafts?.length).toBeGreaterThan(0);
    expect(coldWinter.mist?.length).toBeGreaterThan(0);
    expect(warmWinter.mist).toHaveLength(0);
  });
});

describe('hareket ayarı', () => {
  it('kayıtlı değer yoksa sistem tercihine uyar', () => {
    expect(parseMotion(null, false)).toBe('full');
    expect(parseMotion(null, true)).toBe('reduced');
    expect(parseMotion('off', false)).toBe('off');
    expect(parseMotion('çılgın', false)).toBe('full');
  });

  it('düğme sırayla döner', () => {
    expect(nextMotion('full')).toBe('reduced');
    expect(nextMotion('reduced')).toBe('off');
    expect(nextMotion('off')).toBe('full');
  });
});
