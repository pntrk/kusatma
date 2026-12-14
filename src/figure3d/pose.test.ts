import { describe, expect, it } from 'vitest';
import { JOINT_KEYS, blendJoints, computePose, groundDrop, neutral, type Joints } from './pose';
import { parseFigureMode } from './settings';
import type { ActorGait, ActorPose } from '../components/LivingActors';

const POSES: ActorPose[] = [
  'walk', 'climb', 'chat', 'guard', 'craft', 'garden', 'radio', 'treat', 'warm', 'rest',
  'scavenge', 'cook', 'eat', 'drink', 'water', 'clearPanels',
];
const GAITS: ActorGait[] = ['normal', 'limp', 'slouch', 'shiver'];
const LEGS = { thigh: 0.43, shin: 0.41, ankle: 0.08 };

function values(j: Joints): number[] {
  return JOINT_KEYS.flatMap((k) => (Array.isArray(j[k]) ? (j[k] as number[]) : [j[k] as number]));
}

describe('3B figür hareketleri', () => {
  it('her poz ve yürüyüş biçimi sonlu eklem açıları üretir, diz geriye bükülmez', () => {
    for (const pose of POSES) {
      for (const gait of GAITS) {
        for (let t = 0; t < 6; t += 0.37) {
          const j = computePose({ pose, gait, facingLeft: t > 3, t, seed: 1.3, longGun: t > 2, old: t > 4 });
          for (const v of values(j)) expect(Number.isFinite(v)).toBe(true);
          expect(j.knL).toBeGreaterThan(-0.05);
          expect(j.knR).toBeGreaterThan(-0.05);
          // Dirsek ileri kırılır (eksi), geriye kırılmaz
          expect(j.elL).toBeLessThan(0.05);
          expect(j.elR).toBeLessThan(0.05);
        }
      }
    }
  });

  it('yürüyüşte bacaklar sırayla öne çıkar ve kollar karşı bacakla salınır', () => {
    let leftFront = 0;
    let rightFront = 0;
    for (let t = 0; t < 2; t += 0.05) {
      const j = computePose({ pose: 'walk', gait: 'normal', facingLeft: false, t, seed: 0, longGun: false, old: false });
      if (j.thL[0] < j.thR[0]) {
        leftFront++;
        // Sol bacak öndeyse sağ kol önde
        expect(j.shR[0]).toBeLessThanOrEqual(j.shL[0] + 1e-9);
      } else rightFront++;
    }
    expect(leftFront).toBeGreaterThan(10);
    expect(rightFront).toBeGreaterThan(10);
  });

  it('yöne göre figür sağa ya da sola döner', () => {
    const r = computePose({ pose: 'rest', gait: 'normal', facingLeft: false, t: 1, seed: 0, longGun: false, old: false });
    const l = computePose({ pose: 'rest', gait: 'normal', facingLeft: true, t: 1, seed: 0, longGun: false, old: false });
    expect(r.yaw).toBeGreaterThan(0);
    expect(l.yaw).toBeLessThan(0);
  });

  it('zemin çözücü: ayakta düşüş yok, çömelme ve diz çökmede kalça iner', () => {
    expect(groundDrop(neutral(), LEGS)).toBeLessThan(0.01);
    const crouch = computePose({ pose: 'scavenge', gait: 'normal', facingLeft: false, t: 0, seed: 0, longGun: false, old: false });
    const kneel = computePose({ pose: 'garden', gait: 'normal', facingLeft: false, t: 0, seed: 0, longGun: false, old: false });
    expect(groundDrop(crouch, LEGS)).toBeGreaterThan(0.2);
    expect(groundDrop(kneel, LEGS)).toBeGreaterThan(0.2);
  });

  it('pozlar arası geçiş yumuşak: yarım karışım iki uç arasında kalır, açı en kısa yoldan döner', () => {
    const a = computePose({ pose: 'walk', gait: 'normal', facingLeft: false, t: 0, seed: 0, longGun: false, old: false });
    const b = computePose({ pose: 'craft', gait: 'normal', facingLeft: true, t: 0, seed: 0, longGun: false, old: false });
    const m = blendJoints(a, b, 0.5);
    expect(m.elR).toBeCloseTo((a.elR + b.elR) / 2);
    const wrap = blendJoints({ ...a, yaw: 3.0 }, { ...a, yaw: -3.0 }, 0.5);
    expect(Math.abs(wrap.yaw)).toBeGreaterThan(3.0);
  });

  it('figür ayarı: varsayılan 3B, yalnız açıkça 2b seçilirse SVG', () => {
    expect(parseFigureMode(null)).toBe('3d');
    expect(parseFigureMode('garbage')).toBe('3d');
    expect(parseFigureMode('2d')).toBe('2d');
  });
});
