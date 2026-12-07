// Şehir haritasının canlı katmanı: yanan binalar, duman, nehir parıltısı,
// projektörler, süren saldırılarda çatışma, el değiştiren mahallede yangın.
// Çizimdeki yangınlar görsel pikselinde (cityMap.jpg, 1280x714); mahalle
// çapaları arayüzle aynı yüzdelerdedir (stage: true).
import {
  DISTRICT_IDS,
  isContested,
  isOffensiveActive,
  weatherOn,
  type DistrictId,
  type GameState,
  type Weather,
} from '@kusatma/rules';
import { DISTRICT_ANCHORS } from '../territoryUi';
import type { BattleSpec, BeamSpec, EmberSpec, LightSpec, SceneSpec, SmokeSpec } from './engine';
import { shellingFromState, windOn } from './shelterScene';

export const CITY_ART = { width: 1280, height: 714 } as const;

const FIRE: readonly [number, number, number] = [255, 128, 46];

/** Çizimde zaten yanan binalar: [x, y, büyüklük 0..1] */
export const ART_FIRES: ReadonlyArray<readonly [number, number, number]> = [
  [285, 135, 1],
  [570, 142, 0.55],
  [690, 308, 0.9],
  [385, 345, 1],
  [325, 398, 0.7],
  [155, 545, 1],
  [452, 560, 0.6],
  [602, 560, 0.8],
  [700, 635, 0.8],
  [1066, 195, 0.9],
  [1140, 176, 0.7],
  [1225, 360, 0.8],
  [1140, 376, 0.6],
  [985, 535, 1],
  [650, 445, 0.6],
];

/** Ufuktaki duman sütunları ve fabrika bacası. */
const HORIZON_SMOKE: ReadonlyArray<readonly [number, number]> = [
  [340, 62],
  [450, 52],
  [600, 52],
  [865, 46],
  [1096, 70],
  [1190, 48],
];

export interface CitySceneInput {
  weather: Weather;
  wind: number;
  shelling: number;
  /** Süren saldırıların hedefi olan, haritada görünen mahalleler. */
  battles: DistrictId[];
  /** Dün el değiştiren mahalleler. */
  captured: DistrictId[];
  /** Hakimiyeti zayıf, görünen mahalleler. */
  contested: DistrictId[];
  /** Garnizonun tuttuğu, görünen mahalleler (projektör). */
  military: DistrictId[];
}

export function cityInput(state: GameState, previous: GameState | null): CitySceneInput {
  const visible = (id: DistrictId) => state.districts[id]?.fog !== 'hidden';
  const prev = previous && previous.day === state.day - 1 ? previous.districts : null;
  return {
    weather: weatherOn(state, state.day),
    wind: windOn(state.day),
    shelling: shellingFromState(state).intensity,
    battles: [
      ...new Set(
        (state.offensives ?? [])
          .filter((o) => isOffensiveActive(o, state.day) && visible(o.target))
          .map((o) => o.target),
      ),
    ],
    captured: prev
      ? DISTRICT_IDS.filter((id) => visible(id) && prev[id] && prev[id].controller !== state.districts[id].controller)
      : [],
    contested: DISTRICT_IDS.filter((id) => visible(id) && isContested(state.districts[id])),
    military: DISTRICT_IDS.filter((id) => visible(id) && state.districts[id].controller === 'military'),
  };
}

function anchor(id: DistrictId): { x: number; y: number; stage: true } {
  const a = DISTRICT_ANCHORS[id];
  return { x: a.xPct / 100, y: a.yPct / 100, stage: true };
}

export function citySceneSpec(input: CitySceneInput): SceneSpec {
  const lights: LightSpec[] = [];
  const embers: EmberSpec[] = [];
  const smoke: SmokeSpec[] = [];

  for (const [x, y, k] of ART_FIRES) {
    lights.push({ x, y, radius: 34 + 30 * k, color: FIRE, power: 0.35 + 0.25 * k, flicker: 1 });
    embers.push({ x, y: y - 4, rate: 0.6 + 1.2 * k, spread: 6 + 6 * k, rise: 22, life: 1.4 });
    if (k >= 0.8) smoke.push({ x, y: y - 10, rate: 0.8, size: 18, rise: 14, drift: 6, life: 7, tone: 40, alpha: 0.26 });
  }
  for (const [x, y] of HORIZON_SMOKE) {
    smoke.push({ x, y, rate: 0.9, size: 26, rise: 9, drift: 10, life: 9, tone: 34, alpha: 0.28 });
  }

  // El değiştiren mahalle: büyük yangın
  for (const id of input.captured) {
    const a = anchor(id);
    lights.push({ ...a, radius: 90, color: FIRE, power: 0.7, flicker: 1 });
    embers.push({ ...a, rate: 5, spread: 22, rise: 34, life: 1.6 });
    smoke.push({ ...a, rate: 2.2, size: 30, rise: 18, drift: 8, life: 8, tone: 30, alpha: 0.38 });
  }
  // Hakimiyeti zayıf mahalle: tüten duman
  for (const id of input.contested) {
    if (input.captured.includes(id) || input.battles.includes(id)) continue;
    smoke.push({ ...anchor(id), rate: 0.6, size: 20, rise: 12, drift: 6, life: 7, tone: 46, alpha: 0.22 });
  }

  const battles: BattleSpec[] = input.battles.map((id) => ({ ...anchor(id), radius: 46, intensity: 0.85 }));
  const beams: BeamSpec[] = input.military.flatMap((id, i) => {
    const a = anchor(id);
    return [
      {
        ...a,
        length: 230,
        spread: 0.2,
        angle: 2.3,
        sweep: 0.55,
        speed: 0.32 + i * 0.05,
        color: [228, 238, 255] as const,
        alpha: 0.36,
      },
      {
        ...a,
        length: 190,
        spread: 0.16,
        angle: 1.6,
        sweep: 0.7,
        speed: -0.24 - i * 0.04,
        color: [228, 238, 255] as const,
        alpha: 0.3,
      },
    ];
  });

  const precip =
    input.weather === 'rain'
      ? ({ kind: 'rain', intensity: 0.75 } as const)
      : input.weather === 'snow'
        ? ({ kind: 'snow', intensity: 0.75 } as const)
        : ({ kind: 'none', intensity: 0 } as const);
  const frame = { x0: 14, y0: 10, x1: 1266, y1: 704 };

  return {
    baseWidth: CITY_ART.width,
    aspect: CITY_ART.width / CITY_ART.height,
    weather: { ...precip, wind: input.wind, regions: [frame] },
    ash: 0.45,
    lights,
    smoke,
    embers,
    dust: [
      { rect: { x0: 872, y0: 92, x1: 950, y1: 170 }, count: 6, color: [196, 220, 240], size: 2.6 },
      { rect: { x0: 820, y0: 172, x1: 905, y1: 290 }, count: 7, color: [196, 220, 240], size: 2.6 },
      { rect: { x0: 760, y0: 412, x1: 880, y1: 520 }, count: 8, color: [196, 220, 240], size: 2.6 },
      { rect: { x0: 775, y0: 522, x1: 905, y1: 690 }, count: 10, color: [196, 220, 240], size: 2.6 },
    ],
    shelling: {
      intensity: input.shelling,
      near: false,
      skyline: { x0: 60, y0: 60, x1: 1220, y1: 660 },
      ceilings: [],
    },
    birds: 0.6,
    flares: 0.35,
    sky: frame,
    clouds: 1,
    cloudTone: 14,
    beams,
    battles,
  };
}

/** Haritadaki devriyeler: aynı fraksiyonun tuttuğu iki komşu mahalle arasındaki yollar. */
export function patrolEdges<E extends { a: DistrictId; b: DistrictId }>(
  state: Pick<GameState, 'districts'>,
  routes: readonly E[],
  max = 5,
): E[] {
  return routes
    .filter((e) => {
      const a = state.districts[e.a];
      const b = state.districts[e.b];
      return (
        a && b && a.fog !== 'hidden' && b.fog !== 'hidden' && a.controller !== null && a.controller === b.controller
      );
    })
    .slice(0, max);
}

/** Gece sahnesindeki harita: kuş yok, fişek ve projektör bol, bulut gölgesi koyu. */
export function nightCitySpec(input: CitySceneInput): SceneSpec {
  const spec = citySceneSpec(input);
  return {
    ...spec,
    birds: 0,
    flares: 1.4,
    cloudTone: 8,
    lights: spec.lights.map((l) => ({ ...l, power: Math.min(1, l.power * 1.35) })),
  };
}
