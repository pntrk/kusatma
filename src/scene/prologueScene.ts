// Önsöz ve karakter hikâyesi sahnelerinin canlı katmanları (yağmur, duman, projektör, bombardıman).
// Önsöz çizimleri 1600x900 SVG; konumlar o piksel uzayındadır.
import type { PrologueSceneId, StoryMood } from '../stories';
import type { Rect, Rgb, SceneSpec, SmokeSpec } from './engine';

export const PROLOGUE_ART = { width: 1600, height: 900 } as const;

const FULL: Rect = { x0: 0, y0: 0, x1: 1600, y1: 900 };
const SKY: Rect = { x0: 0, y0: 0, x1: 1600, y1: 360 };
const FIRE: Rgb = [255, 132, 52];
const LAMP: Rgb = [255, 200, 130];
const COLD: Rgb = [200, 220, 255];

function smoke(x: number, y: number, size = 34, alpha = 0.22, tone = 60): SmokeSpec {
  return { x, y, rate: 1.2, size, rise: 16, drift: 9, life: 9, tone, alpha };
}

function base(): SceneSpec {
  return {
    baseWidth: PROLOGUE_ART.width,
    aspect: PROLOGUE_ART.width / PROLOGUE_ART.height,
    weather: { kind: 'none', intensity: 0, wind: 0, regions: [FULL] },
    ash: 0,
    lights: [],
    smoke: [],
    embers: [],
    dust: [],
    shelling: null,
    birds: 0,
    flares: 0,
    sky: SKY,
    clouds: 0,
  };
}

export function prologueSceneSpec(id: PrologueSceneId): SceneSpec {
  const s = base();
  switch (id) {
    case 'before':
      return {
        ...s,
        birds: 1,
        clouds: 0.5,
        cloudTone: 225,
        dust: [{ rect: { x0: 0, y0: 640, x1: 1600, y1: 900 }, count: 26, color: [255, 214, 160], size: 2.4 }],
        lights: [
          { x: 330, y: 560, radius: 60, color: LAMP, power: 0.45, flicker: 0.1 },
          { x: 1270, y: 560, radius: 60, color: LAMP, power: 0.45, flicker: 0.1 },
        ],
      };
    case 'firstNight':
      return {
        ...s,
        ash: 0.8,
        flares: 0.9,
        clouds: 0.8,
        cloudTone: 60,
        smoke: [smoke(420, 380, 42, 0.3), smoke(800, 560, 48, 0.34), smoke(1180, 360, 40, 0.3)],
        embers: [
          { x: 420, y: 400, rate: 3, spread: 30, rise: 40, life: 1.6 },
          { x: 800, y: 580, rate: 4, spread: 40, rise: 46, life: 1.8 },
          { x: 1180, y: 380, rate: 3, spread: 30, rise: 40, life: 1.6 },
        ],
        lights: [
          { x: 420, y: 400, radius: 150, color: FIRE, power: 0.7, flicker: 0.9 },
          { x: 800, y: 590, radius: 190, color: FIRE, power: 0.8, flicker: 1 },
          { x: 1180, y: 380, radius: 140, color: FIRE, power: 0.65, flicker: 0.9 },
        ],
        shelling: {
          intensity: 0.95,
          near: true,
          skyline: { x0: 60, y0: 220, x1: 1540, y1: 360 },
          ceilings: [],
        },
      };
    case 'soldiers':
      return {
        ...s,
        weather: { kind: 'rain', intensity: 0.55, wind: -0.3, regions: [FULL] },
        clouds: 0.9,
        cloudTone: 90,
        smoke: [smoke(1330, 520, 30, 0.2), smoke(250, 300, 36, 0.18)],
        embers: [{ x: 1330, y: 560, rate: 1.4, spread: 18, rise: 30, life: 1.2 }],
        lights: [
          { x: 1330, y: 580, radius: 110, color: FIRE, power: 0.55, flicker: 1 },
          { x: 800, y: 560, radius: 90, color: LAMP, power: 0.35, flicker: 0.4 },
        ],
        beams: [
          { x: 330, y: 210, length: 900, spread: 0.14, angle: 0.55, sweep: 0.5, speed: 0.32, color: COLD, alpha: 0.2 },
          { x: 1290, y: 190, length: 900, spread: 0.12, angle: 2.55, sweep: 0.45, speed: 0.27, color: COLD, alpha: 0.18 },
        ],
        shelling: {
          intensity: 0.3,
          near: false,
          skyline: { x0: 500, y0: 260, x1: 1100, y1: 330 },
          ceilings: [],
        },
      };
    case 'scarcity':
      return {
        ...s,
        weather: { kind: 'snow', intensity: 0.7, wind: 0.35, regions: [FULL] },
        clouds: 1,
        cloudTone: 170,
        ash: 0.3,
        smoke: [smoke(1295, 600, 16, 0.24, 110), smoke(240, 260, 34, 0.18)],
        embers: [{ x: 1295, y: 640, rate: 2.4, spread: 14, rise: 30, life: 1.1 }],
        lights: [{ x: 1295, y: 650, radius: 120, color: FIRE, power: 0.7, flicker: 1 }],
      };
    case 'shelter':
      // Sığınak kesit görseli kendi tarifini kullanır (shelterSceneSpec); burada yalnızca yedek.
      return { ...s, ash: 0.4 };
    case 'radio':
      return {
        ...s,
        lights: [
          { x: 1010, y: 560, radius: 260, color: [255, 176, 92], power: 0.75, flicker: 0.8 },
          { x: 640, y: 520, radius: 120, color: [255, 190, 110], power: 0.4, flicker: 0.15 },
        ],
        smoke: [{ x: 1010, y: 470, rate: 1.2, size: 6, rise: 20, drift: 4, life: 3, tone: 150, alpha: 0.16 }],
        dust: [{ rect: { x0: 500, y0: 260, x1: 1300, y1: 700 }, count: 22 }],
        shelling: {
          intensity: 0.45,
          near: false,
          skyline: { x0: 190, y0: 170, x1: 560, y1: 330 },
          ceilings: [{ x0: 0, y0: 0, x1: 1600, y1: 20 }],
        },
      };
  }
}

/** Karakter hikâyesi arka planı (konum görseli 16:9 ölçeğinde, 1600 genişlik kabulüyle). */
export function storySceneSpec(mood: StoryMood): SceneSpec {
  const s = base();
  const common = { ...s, clouds: 0.6, cloudTone: 120, smoke: [smoke(300, 300, 40, 0.2), smoke(1300, 260, 36, 0.18)] };
  switch (mood) {
    case 'rain':
      return { ...common, weather: { kind: 'rain', intensity: 0.7, wind: -0.2, regions: [FULL] } };
    case 'snow':
      return { ...common, weather: { kind: 'snow', intensity: 0.75, wind: 0.3, regions: [FULL] }, ash: 0.2 };
    case 'ash':
      return { ...common, ash: 1, birds: 0.5 };
    case 'fire':
      return {
        ...common,
        ash: 0.7,
        embers: [{ x: 800, y: 760, rate: 3, spread: 300, rise: 50, life: 2 }],
        lights: [{ x: 800, y: 820, radius: 400, color: FIRE, power: 0.4, flicker: 0.8 }],
      };
    case 'night':
      return {
        ...common,
        ash: 0.5,
        flares: 0.8,
        shelling: { intensity: 0.5, near: false, skyline: { x0: 0, y0: 120, x1: 1600, y1: 300 }, ceilings: [] },
      };
  }
}
