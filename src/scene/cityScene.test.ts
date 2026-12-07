import { DISTRICT_IDS, ROUTES, newGame, type DistrictId, type GameState } from '@kusatma/rules';
import { describe, expect, it } from 'vitest';
import { SceneSim, mulberry32, resolveSpec } from './engine';
import { ART_FIRES, cityInput, citySceneSpec, patrolEdges, type CitySceneInput } from './cityScene';

const BASE: CitySceneInput = {
  weather: 'dry',
  wind: 0.3,
  shelling: 0.3,
  battles: [],
  captured: [],
  contested: [],
  military: [],
};

function reveal(s: GameState): GameState {
  for (const id of DISTRICT_IDS) s.districts[id].fog = 'scouted';
  return s;
}

describe('canlı şehir haritası', () => {
  it('çizimdeki her yangın titrer ve kıvılcım saçar', () => {
    const spec = citySceneSpec(BASE);
    expect(spec.lights.length).toBe(ART_FIRES.length);
    expect(spec.embers.length).toBe(ART_FIRES.length);
    expect(spec.battles).toHaveLength(0);
    expect(spec.beams).toHaveLength(0);
  });

  it('süren saldırı çatışma, garnizon projektör, el değiştiren mahalle yangın getirir', () => {
    const spec = citySceneSpec({
      ...BASE,
      battles: ['marketSq'],
      military: ['northFront'],
      captured: ['industrial'],
      contested: ['marketSq', 'deadEnd'],
    });
    expect(spec.battles).toHaveLength(1);
    expect(spec.battles![0]!.stage).toBe(true);
    expect(spec.beams).toHaveLength(2);
    expect(spec.lights.length).toBe(ART_FIRES.length + 1);
    const base = citySceneSpec(BASE).smoke.length;
    // yangın dumanı + çekişmeli deadEnd (marketSq'da zaten çatışma var)
    expect(spec.smoke.length).toBe(base + 2);
  });

  it('sahne oranlı çapalar görüntü boyutuna göre görsel pikseline çevrilir', () => {
    const spec = citySceneSpec({ ...BASE, battles: ['oldQuarter'] });
    const same = resolveSpec(spec, 1280, 714).battles![0]!;
    expect(same.x).toBeCloseTo(0.31 * 1280);
    expect(same.y).toBeCloseTo(0.53 * 714);
    // Geniş kutu: görsel üstten ve alttan kırpılır, çapa yine kutudaki yerine oturur
    const wide = resolveSpec(spec, 1228, 540).battles![0]!;
    const scale = 1228 / 1280;
    const offY = (540 - 714 * scale) / 2;
    expect(wide.x * scale).toBeCloseTo(0.31 * 1228);
    expect(wide.y * scale + offY).toBeCloseTo(0.53 * 540);
  });

  it('çatışmada patlama ve iz mermisi çıkar', () => {
    const sim = new SceneSim(citySceneSpec({ ...BASE, battles: ['centralBlvd'] }), 'full', mulberry32(2));
    let tracers = 0;
    let flashes = 0;
    for (let i = 0; i < 30 * 10; i++) {
      sim.step(1 / 30);
      tracers = Math.max(tracers, sim.tracers.length);
      flashes = Math.max(flashes, sim.flashes.length);
    }
    expect(tracers).toBeGreaterThan(0);
    expect(flashes).toBeGreaterThan(0);
  });

  it('oyun durumundan girdi: görünmeyen mahalledeki saldırı çizilmez', () => {
    const s = newGame(3);
    const target: DistrictId = 'marketSq';
    s.offensives = [{ id: 'x', attacker: 'gang', target, startDay: s.day, endDay: s.day + 2 }];
    s.districts[target].fog = 'hidden';
    expect(cityInput(s, null).battles).toEqual([]);
    s.districts[target].fog = 'scouted';
    expect(cityInput(s, null).battles).toEqual([target]);
  });

  it('dün el değiştiren mahalle yanar', () => {
    const prev = reveal(newGame(4));
    const cur: GameState = JSON.parse(JSON.stringify(prev));
    cur.day = prev.day + 1;
    const id = DISTRICT_IDS.find((d) => prev.districts[d].controller !== 'gang')!;
    cur.districts[id].controller = 'gang';
    expect(cityInput(cur, prev).captured).toEqual([id]);
    expect(cityInput(cur, null).captured).toEqual([]);
  });

  it('devriyeler yalnızca aynı fraksiyonun görünen mahalleleri arasında', () => {
    const s = reveal(newGame(5));
    for (const id of DISTRICT_IDS) s.districts[id].controller = null;
    const edge = ROUTES[0]!;
    expect(patrolEdges(s, ROUTES)).toHaveLength(0);
    s.districts[edge.a].controller = 'military';
    s.districts[edge.b].controller = 'military';
    expect(patrolEdges(s, ROUTES)).toEqual([edge]);
    s.districts[edge.b].fog = 'hidden';
    expect(patrolEdges(s, ROUTES)).toHaveLength(0);
  });
});

describe('gece sahnesi', () => {
  it('gece haritasında kuş yok, fişek bol, yangınlar daha parlak', async () => {
    const { nightCitySpec } = await import('./cityScene');
    const day = citySceneSpec(BASE);
    const night = nightCitySpec(BASE);
    expect(night.birds).toBe(0);
    expect(night.flares).toBeGreaterThan(day.flares);
    expect(night.lights[0]!.power).toBeGreaterThan(day.lights[0]!.power);
  });

  it('gece yolu sığınaktan başlar, hedefte biter', async () => {
    const { scoutPath } = await import('../mapGeometry');
    const { HOME_DOOR, LOCATION_DOORS } = await import('../streets');
    const s = reveal(newGame(6));
    const near = scoutPath(s, 'apartment');
    expect(near.pts[0]).toEqual(HOME_DOOR);
    expect(near.pts[near.pts.length - 1]).toEqual(LOCATION_DOORS.apartment);
    const far = scoutPath(s, 'factory');
    expect(far.hops).toBeGreaterThan(0);
    expect(far.pts.length).toBeGreaterThan(near.pts.length);
  });
});
