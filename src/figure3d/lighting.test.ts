import { describe, expect, it } from 'vitest';
import { dominantShelterLight } from './lighting';
import { SHELTER_ART, SHELTER_FIGURE_LIGHTS } from '../scene/shelterScene';
import { computePose } from './pose';

const at = (x: number, footY: number) => [x / SHELTER_ART.width, footY / SHELTER_ART.height] as const;

describe('3B figür ışığı ve vitrin duruşu', () => {
  it('sobanın yanındaki figür, ateş yanarken ateşten; sönükken lambadan ışık alır', () => {
    const f = SHELTER_FIGURE_LIGHTS.fire;
    const [fx, fy] = at(f.x + 40, f.y + 30);
    const lit = dominantShelterLight(fx, fy, { blackout: false, fireLit: true });
    expect(lit?.fire).toBe(true);
    expect(lit!.dx).toBeLessThan(0); // ateş figürün solunda
    const cold = dominantShelterLight(fx, fy, { blackout: false, fireLit: false });
    expect(cold?.fire).toBe(false);
  });

  it('elektrik kesikken ampuller ışık vermez', () => {
    const b = SHELTER_FIGURE_LIGHTS.bulbs[0]!;
    const [bx, by] = at(b.x, b.y + 110);
    const on = dominantShelterLight(bx, by, { blackout: false, fireLit: false });
    const off = dominantShelterLight(bx, by, { blackout: true, fireLit: false });
    expect(on).not.toBeNull();
    expect(on!.power).toBeGreaterThan(off?.power ?? 0);
    expect(Math.abs(on!.dx)).toBeLessThan(0.1); // ampul tam tepede
    expect(on!.dy).toBeGreaterThan(1.5); // baş hizasının üstünde
  });

  it('vitrinde dinlenme, yürüme ve tırmanma doğal ayakta bekleyişe döner (kollar yanda)', () => {
    for (const pose of ['rest', 'walk', 'climb', 'chat'] as const) {
      const j = computePose({ pose, gait: 'normal', facingLeft: false, t: 3, seed: 1.2, longGun: false, old: false, studio: true });
      expect(Math.abs(j.shL[0]), pose).toBeLessThan(0.15);
      expect(Math.abs(j.elL), pose).toBeLessThan(0.4);
      expect(j.thL[0] > -0.2 && j.thR[0] > -0.2, pose).toBe(true);
    }
    // Sahnede dinlenme kollar kavuşmuş kalır; vitrinde iş pozu korunur
    const rest = computePose({ pose: 'rest', gait: 'normal', facingLeft: false, t: 3, seed: 1.2, longGun: false, old: false });
    expect(rest.elL).toBeLessThan(-1.2);
    const craft = computePose({ pose: 'craft', gait: 'normal', facingLeft: false, t: 3, seed: 1.2, longGun: false, old: false, studio: true });
    const craftScene = computePose({ pose: 'craft', gait: 'normal', facingLeft: false, t: 3, seed: 1.2, longGun: false, old: false });
    expect(craft).toEqual(craftScene);
  });
});
