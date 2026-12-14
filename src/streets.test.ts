import { describe, expect, it } from 'vitest';
import { ARCHETYPES, DISTRICT_IDS, LOCATION_IDS, type ArchetypeId } from '@kusatma/rules';
import { DISTRICT_DOORS, HOME_DOOR, LOCATION_DOORS, MAP_ENTRIES, MAP_SCALE, STREETS, nearestNode, pathLength, pointAt, streetPath } from './streets';
import { FIGURE_LOOKS } from './components/SurvivorFigure';

const bridge = STREETS.find((s) => s.bridge)!;
const RIVER_X = 640; // köprünün ortası; nehir bunun iki yanında
const onBridge = (p: readonly number[]) => bridge.pts.some((b) => b[0] === p[0] && b[1] === p[1]);

describe('şehir sokak ağı', () => {
  it('her mekân kapısı ve mahalle merkezi ağın bir düğümü', () => {
    for (const id of LOCATION_IDS) expect(nearestNode(LOCATION_DOORS[id])).toEqual(LOCATION_DOORS[id]);
    for (const id of DISTRICT_IDS) expect(nearestNode(DISTRICT_DOORS[id])).toEqual(DISTRICT_DOORS[id]);
    expect(nearestNode(HOME_DOOR)).toEqual(HOME_DOOR);
  });

  it('sığınaktan her mekâna sokaklardan bir yol var', () => {
    for (const id of LOCATION_IDS) {
      const p = streetPath(HOME_DOOR, LOCATION_DOORS[id]);
      expect(p[0]).toEqual(HOME_DOOR);
      expect(p[p.length - 1]).toEqual(LOCATION_DOORS[id]);
      // her adım ağın gerçek bir kesimi: kesimler kısa, yol bina üstünden kestirme yapmıyor
      for (let i = 1; i < p.length; i++) {
        expect(Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])).toBeLessThan(90);
      }
    }
  });

  it('nehri yalnızca köprüden geçer', () => {
    for (const entry of MAP_ENTRIES) {
      for (const id of LOCATION_IDS) {
        const p = streetPath(entry, LOCATION_DOORS[id]);
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1]!;
          const b = p[i]!;
          const crosses = (a[0] - RIVER_X) * (b[0] - RIVER_X) < 0;
          if (crosses) expect(onBridge(a) && onBridge(b)).toBe(true);
        }
      }
    }
  });

  it('yol üzerindeki konum uçlarda doğru', () => {
    const p = streetPath(HOME_DOOR, LOCATION_DOORS.factory);
    expect(pointAt(p, 0)).toMatchObject({ x: HOME_DOOR[0], y: HOME_DOOR[1] });
    const end = pointAt(p, 1);
    expect([end.x, end.y]).toEqual([...LOCATION_DOORS.factory]);
    expect(pathLength(p)).toBeGreaterThan(400);
  });

  it('ölçek gerçekçi: kamyon insandan 2,5–3,5 kat uzun, yürüme hızı ≈1,4 m/sn', () => {
    const ratio = MAP_SCALE.truckLength / MAP_SCALE.personHeight;
    expect(ratio).toBeGreaterThan(2.5);
    expect(ratio).toBeLessThan(3.5);
    const mps = MAP_SCALE.walkSpeed / MAP_SCALE.unitsPerMeter;
    expect(mps).toBeGreaterThan(1.1);
    expect(mps).toBeLessThan(1.8);
  });
});

describe('sığınak figürleri', () => {
  it('her figürün cinsiyeti portredeki karakterle aynı', () => {
    for (const id of Object.keys(ARCHETYPES) as ArchetypeId[]) {
      const sex = ARCHETYPES[id].gender === 'Kadın' ? 'f' : 'm';
      expect(FIGURE_LOOKS[id].sex, id).toBe(sex);
    }
  });

  it('kadın figürlerde sakal yok, en yaşlı karakter yaşlı duruşlu', () => {
    for (const look of Object.values(FIGURE_LOOKS)) if (look.sex === 'f') expect(look.beard).toBeUndefined();
    const oldest = (Object.keys(ARCHETYPES) as ArchetypeId[]).sort((a, b) => ARCHETYPES[b].canonicalAge - ARCHETYPES[a].canonicalAge)[0]!;
    expect(FIGURE_LOOKS[oldest].old).toBe(true);
  });

  it('tüm figürler gerçekçi, doygunluğu düşük savaş-hayatta kalma renk paletini kullanır', () => {
    const channelSpread = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return Math.max(r, g, b) - Math.min(r, g, b);
    };
    for (const [id, look] of Object.entries(FIGURE_LOOKS)) {
      expect(channelSpread(look.skin), `${id} skin`).toBeLessThanOrEqual(65);
      expect(channelSpread(look.topColor), `${id} topColor`).toBeLessThanOrEqual(45);
      expect(channelSpread(look.pants), `${id} pants`).toBeLessThanOrEqual(35);
    }
  });
});
