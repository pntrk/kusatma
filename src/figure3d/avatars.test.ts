import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ARCHETYPES } from '@kusatma/rules';
import { AVATAR_OF, clipForPose, wearShader } from './avatars';
import { ShaderLib } from 'three';
import { climbYaw } from './pose';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';
import type { ActorGait, ActorPose } from '../components/LivingActors';

const POSES: ActorPose[] = [
  'walk', 'climb', 'chat', 'guard', 'craft', 'garden', 'radio', 'treat', 'warm', 'rest',
  'scavenge', 'cook', 'eat', 'drink', 'water', 'clearPanels',
];
const KNOWN = new Set(['idle', 'idle_breathe', 'idle_look_around', 'walk', 'stroll', 'talk', 'listen', 'drink', 'phone_talk', 'work_table', 'knock_door']);

describe('gerçek insan modelleri (Rocketbox)', () => {
  it('her arketipin cinsiyeti uyan bir modeli ve iki ayrıntı dosyası var', () => {
    for (const id of Object.keys(ARCHETYPES) as (keyof typeof AVATAR_OF)[]) {
      const def = AVATAR_OF[id];
      expect(def, id).toBeTruthy();
      expect(def.skeleton, id).toBe(FIGURE_LOOKS[id].sex === 'f' ? 'female' : 'male');
      expect(def.file.startsWith(def.skeleton === 'female' ? 'Female' : 'Male') || def.file.includes(def.skeleton === 'female' ? '_Female_' : '_Male_'), id).toBe(true);
      for (const lod of ['low', 'mid']) expect(existsSync(`public/avatars/${def.file}.${lod}.glb`), `${def.file}.${lod}`).toBe(true);
    }
    for (const s of ['female', 'male']) expect(existsSync(`public/avatars/anims/rocketbox-anims-${s}.glb`)).toBe(true);
    expect(existsSync('public/avatars/LICENSE-ROCKETBOX.md')).toBe(true);
  });

  it('her poz bilinen bir hareket kaydına eşlenir; yürüyüş yürür, iş masada çalışır', () => {
    const gaits: ActorGait[] = ['normal', 'limp', 'slouch', 'shiver'];
    for (const pose of POSES) {
      for (const gait of gaits) {
        for (const t of [0, 7, 20, 40]) {
          const c = clipForPose(pose, gait, t, 1.3);
          expect(KNOWN.has(c.name), `${pose}/${gait}`).toBe(true);
          expect(c.speed).toBeGreaterThan(0.5);
          expect(c.speed).toBeLessThan(1.5);
        }
      }
    }
    expect(clipForPose('walk', 'normal', 0, 0).name).toBe('walk');
    expect(clipForPose('walk', 'limp', 0, 0).name).toBe('stroll');
    expect(clipForPose('craft', 'normal', 0, 0).name).toBe('work_table');
    expect(clipForPose('drink', 'normal', 0, 0).name).toBe('drink');
    // Dinlenirken bekleyiş türü zamanla değişir
    const idles = new Set([0, 13, 26, 39].map((t) => clipForPose('rest', 'normal', t, 0).name));
    expect(idles.size).toBeGreaterThan(1);
  });

  it('kat geçişi: el merdiveninde durgun kayıt üstüne tırmanış, merdivende yavaş yürüyüş, yön', () => {
    for (const k of ['ladderUp', 'ladderDown'] as const) {
      const c = clipForPose('climb', 'normal', 0, 1, k);
      expect(KNOWN.has(c.name)).toBe(true);
      expect(c.name.startsWith('idle')).toBe(true);
      expect(Math.abs(climbYaw(k))).toBeGreaterThan(2.5); // sırtı kameraya, yüzü basamaklara
    }
    expect(clipForPose('climb', 'normal', 0, 1, 'stairsUp').name).toBe('walk');
    expect(clipForPose('climb', 'normal', 0, 1, 'stairsDown').speed).toBeLessThan(1);
    expect(Math.abs(climbYaw('stairsDown'))).toBeLessThan(0.6); // inerken yüzü bize
    expect(Math.abs(climbYaw('stairsUp'))).toBeGreaterThan(2.5);
  });

  it('giysi yıpranması gölgelendiriciye eklenir (çamur, toz, soluk renk)', () => {
    const shader = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    wearShader(shader, 1, 'body');
    expect(shader.vertexShader).toContain('vWearPos = (modelMatrix');
    expect(shader.fragmentShader).toContain('float mud');
    expect(shader.fragmentShader).toContain('diffuseColor.rgb = c;');
  });
});
