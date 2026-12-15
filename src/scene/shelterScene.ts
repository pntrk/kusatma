// Sığınak kesitinin canlı katmanı: oyun durumundan sahne tarifine.
// Konumlar public/art/scenes/shelterCutaway.jpg (1280x714) üzerindeki piksellerdir.
import { HOME_DISTRICT, activeCharacters, generatorRuns, roomClimate, isWinter, neighbors, weatherOn, type GameState, type Weather } from '@kusatma/rules';
import type { BeamSpec, DripSpec, EmberSpec, LightShaftSpec, LightSpec, RadioWaveSpec, Rect, SceneSpec, SmokeSpec } from './engine';

export const SHELTER_ART = { width: 1280, height: 714 } as const;

const SKY: Rect = { x0: 0, y0: 0, x1: 1280, y1: 248 };
/** Merdiven boşluğundaki yarık: yağmur ve kar içeri süzülür. */
const STAIR_GAP: Rect = { x0: 766, y0: 248, x1: 818, y1: 330 };

const LANTERN: readonly [number, number, number] = [255, 186, 104];
const BULB: readonly [number, number, number] = [255, 214, 160];
const FIRE: readonly [number, number, number] = [255, 132, 52];

const LANTERNS: Omit<LightSpec, 'power'>[] = [
  { x: 250, y: 370, radius: 120, color: LANTERN, flicker: 0.55, swing: true },
  { x: 474, y: 368, radius: 135, color: LANTERN, flicker: 0.5, swing: true },
  { x: 641, y: 368, radius: 135, color: LANTERN, flicker: 0.6, swing: true },
  { x: 1046, y: 384, radius: 110, color: LANTERN, flicker: 0.55, swing: true },
];
const BULBS: Omit<LightSpec, 'power'>[] = [
  { x: 887, y: 316, radius: 70, color: BULB, flicker: 0.25 },
  { x: 848, y: 443, radius: 60, color: BULB, flicker: 0.3 },
];

/** 3B figür ışığı için kesitteki ışık kaynakları (çizim pikseli). Gaz lambaları elektrik kesintisinde de yanar. */
export const SHELTER_FIGURE_LIGHTS = {
  lanterns: LANTERNS.map(({ x, y, radius }) => ({ x, y, radius })),
  bulbs: BULBS.map(({ x, y, radius }) => ({ x, y, radius })),
  fire: { x: 546, y: 512, radius: 115 },
} as const;

export interface ShelterSceneInput {
  weather: Weather;
  winter: boolean;
  /** Soba yanıyor (odun var). */
  heaterLit: boolean;
  /** Ocak kurulu. */
  stoveBuilt: boolean;
  generatorRunning: boolean;
  blackout: boolean;
  night: boolean;
  /** 0..1 */
  shelling: number;
  shellingNear: boolean;
  /** -1..1 */
  wind: number;
  /** Çalışan makineler (isteğe bağlı, geriye dönük uyumlu) */
  waterActive?: boolean;
  distillerActive?: boolean;
  radioActive?: boolean;
  floodlightActive?: boolean;
  craftingActive?: boolean;
}

/** Cephenin sığınağa uzaklığına ve kuşatmanın ilerleyişine göre bombardıman yoğunluğu. */
export function shellingFromState(state: Pick<GameState, 'offensives' | 'day' | 'seasonLength'>): {
  intensity: number;
  near: boolean;
} {
  const active = (state.offensives ?? []).filter((o) => o.startDay <= state.day && o.endDay >= state.day);
  const around = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
  const near = active.some((o) => o.target === HOME_DISTRICT);
  const adjacent = active.some((o) => around.has(o.target));
  const progress = state.seasonLength > 0 ? Math.min(1, state.day / state.seasonLength) : 0;
  const intensity = 0.22 + Math.min(0.3, active.length * 0.15) + (near ? 0.35 : adjacent ? 0.2 : 0) + progress * 0.15;
  return { intensity: Math.min(1, intensity), near };
}

/** Güne göre değişen ama sabit rüzgâr (aynı gün hep aynı yöne eser). */
export function windOn(day: number): number {
  return (((day * 37) % 9) - 4) / 6;
}

export function shelterInput(state: GameState, night: boolean): ShelterSceneInput {
  const s = shellingFromState(state);
  const lightsSwitchOn = state.powerSwitches?.nightLights ?? true;
  const blackout = state.powerStorage <= 0 || !lightsSwitchOn;
  const active = activeCharacters(state);
  return {
    weather: weatherOn(state, state.day),
    winter: isWinter(state),
    heaterLit: roomClimate(state).burn > 0,
    stoveBuilt: (state.structures.stove ?? 0) > 0,
    generatorRunning: generatorRuns(state),
    blackout,
    night,
    shelling: s.intensity,
    shellingNear: s.near,
    wind: windOn(state.day),
    waterActive: (state.structures.waterFilter ?? 0) > 0 || (state.structures.rainCollector ?? 0) > 0,
    distillerActive: (state.structures.distiller ?? 0) > 0,
    radioActive:
      (state.structures.radio ?? 0) > 0 &&
      (state.powerSwitches?.radio ?? true) &&
      state.powerStorage >= 4,
    floodlightActive:
      (state.structures.floodlight ?? 0) > 0 &&
      (state.powerSwitches?.floodlight ?? true) &&
      state.powerStorage >= 5,
    craftingActive: active.some((c) => c.orders.day.kind === 'craft') && state.craftQueue.length > 0,
  };
}

export function shelterSceneSpec(input: ShelterSceneInput): SceneSpec {
  const lightBoost = input.night ? 1.35 : 1;
  const lights: LightSpec[] = [
    ...LANTERNS.map((l) => ({
      ...l,
      power: 0.5 * lightBoost * (input.blackout ? 0.75 : 1),
    })),
    ...BULBS.map((l) => ({
      ...l,
      power: input.blackout ? 0 : 0.4 * lightBoost,
    })),
  ];
  // Soba ateşi yalnız soba yanarken; tüp ocak kendi küçük alevini verir.
  const fireLit = input.heaterLit;
  if (fireLit) {
    lights.push({ x: 546, y: 512, radius: 115, color: FIRE, power: 0.75, flicker: 1 });
  }
  if (input.stoveBuilt) {
    lights.push({ x: 616, y: 506, radius: 40, color: [140, 170, 255], power: 0.35, flicker: 0.5 });
  }

  const smoke: SmokeSpec[] = [
    // Yıkıntılardan yükselen duman sütunları
    {
      x: 150,
      y: 205,
      rate: 1.1,
      size: 34,
      rise: 15,
      drift: 8,
      life: 9,
      tone: 64,
      alpha: 0.2,
    },
    {
      x: 965,
      y: 218,
      rate: 1.3,
      size: 38,
      rise: 17,
      drift: 9,
      life: 9,
      tone: 58,
      alpha: 0.22,
    },
    {
      x: 1215,
      y: 150,
      rate: 0.7,
      size: 28,
      rise: 13,
      drift: 7,
      life: 8,
      tone: 72,
      alpha: 0.16,
    },
  ];
  if (input.heaterLit) {
    smoke.push({
      x: 553,
      y: 392,
      rate: 2.4,
      size: 10,
      rise: 24,
      drift: 11,
      life: 3.2,
      tone: 118,
      alpha: 0.26,
    });
  }
  if (input.generatorRunning) {
    // Egzoz hortumu yüzeye çıkar: duman dışarıda.
    smoke.push({
      x: 184,
      y: 234,
      rate: 1.6,
      size: 8,
      rise: 12,
      drift: -6,
      life: 2.6,
      tone: 96,
      alpha: 0.18,
    });
  }

  if (input.distillerActive) {
    smoke.push({
      x: 926,
      y: 380,
      rate: 1.5,
      size: 12,
      rise: 16,
      drift: 4,
      life: 3.2,
      tone: 196,
      alpha: 0.24,
    });
  }

  const embers: EmberSpec[] = fireLit
    ? [
        {
          x: 546,
          y: 508,
          rate: 2.2,
          spread: 9,
          rise: 26,
          life: 1.1,
        },
      ]
    : [];

  if (input.craftingActive) {
    embers.push({
      x: 1052,
      y: 552,
      rate: 2.8,
      spread: 14,
      rise: 22,
      life: 0.65,
    });
  }

  const drips: DripSpec[] = [];
  if (input.waterActive) {
    drips.push({ x: 884, y: 410, fall: 12, rate: 1.4 });
  }
  if (input.distillerActive) {
    drips.push({ x: 950, y: 405, fall: 10, rate: 1.8 });
  }

  const radioWaves: RadioWaveSpec[] = input.radioActive
    ? [{ x: 1190, y: 140, radius: 52, color: [130, 212, 168] }]
    : [];

  const beams: BeamSpec[] = input.floodlightActive
    ? [
        {
          x: 90,
          y: 194,
          length: 230,
          spread: 0.34,
          angle: 2.75,
          sweep: 0.26,
          speed: 0.55,
          color: [255, 228, 178],
          alpha: input.night ? 0.36 : 0.18,
        },
      ]
    : [];

  const precip =
    input.weather === 'rain'
      ? ({ kind: 'rain', intensity: 0.85 } as const)
      : input.weather === 'snow'
        ? ({ kind: 'snow', intensity: 0.85 } as const)
        : ({ kind: 'none', intensity: 0 } as const);

  const shaftColor = input.night || input.winter ? ([162, 198, 238] as const) : ([246, 224, 184] as const);
  const shafts: LightShaftSpec[] = [
    {
      x: 786,
      y: 238,
      widthTop: 42,
      widthBottom: 118,
      length: 210,
      angle: Math.PI * 0.56,
      color: shaftColor,
      alpha: input.night ? 0.14 : input.weather === 'rain' ? 0.08 : 0.17,
    },
    {
      x: 214,
      y: 120,
      widthTop: 74,
      widthBottom: 168,
      length: 145,
      angle: Math.PI * 0.44,
      color: shaftColor,
      alpha: input.night ? 0.1 : 0.12,
    },
  ];

  const mist: Rect[] =
    input.winter && !input.heaterLit
      ? [
          { x0: 185, y0: 545, x1: 730, y1: 608 },
          { x0: 800, y0: 535, x1: 1160, y1: 602 },
        ]
      : [];

  return {
    baseWidth: SHELTER_ART.width,
    aspect: SHELTER_ART.width / SHELTER_ART.height,
    weather: { ...precip, wind: input.wind, regions: [SKY, STAIR_GAP] },
    ash: input.weather === 'rain' || input.weather === 'snow' ? 0.25 : 0.7,
    lights,
    smoke,
    embers,
    drips,
    radioWaves,
    beams,
    shafts,
    mist,
    dust: [
      { rect: { x0: 205, y0: 385, x1: 300, y1: 540 }, count: 9 },
      { rect: { x0: 420, y0: 385, x1: 530, y1: 540 }, count: 10 },
      { rect: { x0: 590, y0: 385, x1: 700, y1: 540 }, count: 10 },
      { rect: { x0: 1000, y0: 400, x1: 1095, y1: 540 }, count: 8 },
    ],
    shelling: {
      intensity: input.shelling,
      near: input.shellingNear,
      skyline: { x0: 20, y0: 130, x1: 1260, y1: 225 },
      ceilings: [
        { x0: 130, y0: 282, x1: 320, y1: 292 },
        { x0: 370, y0: 284, x1: 735, y1: 294 },
        { x0: 855, y0: 282, x1: 1175, y1: 292 },
        { x0: 785, y0: 440, x1: 1150, y1: 448 },
      ],
    },
    birds: input.night ? 0 : 0.8,
    flares: input.night ? 0.9 : 0.2,
    sky: { x0: 0, y0: 0, x1: 1280, y1: 200 },
    clouds: input.weather === 'dry' ? 0.6 : 1,
  };
}
