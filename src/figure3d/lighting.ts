// Sığınak kesitinde figürü aydınlatan baskın kaynak (saf hesap, test edilebilir).
import { SHELTER_ART, SHELTER_FIGURE_LIGHTS } from '../scene/shelterScene';

/** Figürün ayağına göre metre cinsinden ışık konumu ve göreli gücü. */
export interface LampLight {
  dx: number;
  dy: number;
  power: number;
  fire: boolean;
}

/** Kesitte 99 çizim pikseli ≈ 1.75 m. */
export const M_PER_ART_PX = 1.75 / 99;

/**
 * Figürün kesitteki yerine (0..1 kesir) göre en baskın ışık: gaz lambaları her zaman, ampuller
 * elektrik varken, soba ateşi yanarken. Uzaklık, kaynağın etki yarıçapına göre yumuşakça söner.
 */
export function dominantShelterLight(
  fracX: number,
  fracFootY: number,
  opts: { blackout: boolean; fireLit: boolean },
): LampLight | null {
  const footX = fracX * SHELTER_ART.width;
  const footY = fracFootY * SHELTER_ART.height;
  const headY = footY - 80;
  let best: LampLight | null = null;
  let bestScore = 0;
  const consider = (x: number, y: number, radius: number, power: number, fire: boolean) => {
    if (power <= 0) return;
    const d = Math.hypot(x - footX, y - headY);
    const score = power / (1 + (d / (radius * 1.7)) ** 2);
    if (score > bestScore) {
      bestScore = score;
      best = { dx: (x - footX) * M_PER_ART_PX, dy: (footY - y) * M_PER_ART_PX, power: score, fire };
    }
  };
  for (const l of SHELTER_FIGURE_LIGHTS.lanterns) consider(l.x, l.y, l.radius, 1, false);
  for (const l of SHELTER_FIGURE_LIGHTS.bulbs) consider(l.x, l.y, l.radius, opts.blackout ? 0 : 0.85, false);
  const f = SHELTER_FIGURE_LIGHTS.fire;
  consider(f.x, f.y, f.radius, opts.fireLit ? 1.5 : 0, true);
  return best;
}
