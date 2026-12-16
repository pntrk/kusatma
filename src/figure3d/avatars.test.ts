import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ARCHETYPES } from '@kusatma/rules';
import { AVATAR_OF, clipForPose, fistAxes, wearShader } from './avatars';
import { Vector3 } from 'three';
import { buildProps } from './props';
import { ShaderLib } from 'three';
import { climbYaw } from './pose';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';
import type { ActorGait, ActorPose } from '../components/LivingActors';

const POSES: ActorPose[] = [
  'walk', 'climb', 'chat', 'guard', 'craft', 'garden', 'radio', 'treat', 'warm', 'rest',
  'scavenge', 'cook', 'eat', 'drink', 'water', 'clearPanels',
  'run', 'sneak', 'crouch', 'search', 'searchLow', 'listen', 'forceDoor', 'knock',
];

/** GLB'nin JSON bölümündeki animasyon adları (her iki iskelette de bulunanlar). */
function clipNamesIn(file: string): Set<string> {
  const b = readFileSync(file);
  const len = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as { animations?: { name: string }[] };
  return new Set((json.animations ?? []).map((a) => a.name));
}
const FEMALE = clipNamesIn('public/avatars/anims/rocketbox-anims-female.glb');
const MALE = clipNamesIn('public/avatars/anims/rocketbox-anims-male.glb');
const KNOWN = new Set([...FEMALE].filter((n) => MALE.has(n)));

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
    expect(clipForPose('walk', 'limp', 0, 0).name).toBe('limp');
    expect(clipForPose('walk', 'slouch', 0, 0).name).toBe('stroll');
    expect(clipForPose('run', 'normal', 0, 0).name).toBe('run');
    expect(clipForPose('run', 'limp', 0, 0).name).toBe('run_injured');
    expect(clipForPose('sneak', 'normal', 0, 0).name).toBe('sneak_walk');
    expect(clipForPose('searchLow', 'normal', 0, 0).name).toBe('crouch_search');
    expect(clipForPose('listen', 'normal', 0, 0).name).toBe('listen_door');
    expect(clipForPose('craft', 'normal', 0, 0).name).toBe('idle_breathe'); // çekiç vuruşu kodla
    expect(clipForPose('cook', 'normal', 0, 0).name).toBe('work_table');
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

  it('eşyalar fiziğe uygun tutulur: kap dik, sap yumrukta ön kola dik, süpürge yere basar', () => {
    const mode = (p: Parameters<typeof buildProps>[0], gun = false) => {
      const set = buildProps(p, gun, false);
      const r = { right: set.rightMode.kind, left: set.leftMode.kind, rm: set.rightMode, lm: set.leftMode };
      set.dispose();
      return r;
    };
    // Sıvı dolu kaplar dik durur (içerken ağza doğru eğilir)
    expect(mode('drink').rm).toEqual({ kind: 'upright', tilt: 'mouth' });
    expect(mode('warm').rm).toEqual({ kind: 'upright', tilt: 'mouth' });
    expect(mode('eat').left).toBe('upright');
    expect(mode('water').right).toBe('upright');
    expect(mode('garden').right).toBe('upright');
    expect(mode('treat').left).toBe('upright');
    // Aletler yumrukta
    for (const p of ['craft', 'cook', 'scavenge', 'radio'] as const) expect(mode(p).right).toBe('fist');
    expect(mode('guard', true).right).toBe('fist');
    expect(mode('clearPanels').right).toBe('broom');
    // Tencere elde taşınmaz (ocakta durur)
    expect(mode('cook').left).toBe('hand');
    expect(buildProps('cook', false, false).left).toBeNull();
  });

  it('gece keşfi: hareket ederken el feneri, kapı zorlarken levye, aramada eller boş', () => {
    const has = (p: Parameters<typeof buildProps>[0], cane = false) => {
      const set = buildProps(p, false, cane);
      const r = { right: !!set.right, mode: set.rightMode.kind };
      set.dispose();
      return r;
    };
    for (const p of ['run', 'sneak', 'crouch', 'forceDoor'] as const) expect(has(p)).toEqual({ right: true, mode: 'fist' });
    for (const p of ['search', 'searchLow', 'listen'] as const) expect(has(p, true).right).toBe(false);
  });

  it('çekiç: kol sarkarken sap öne, vuruşta sap yatay ve baş dik (vuruş yüzü aşağı)', () => {
    const side = new Vector3(1, 0, 0);
    const fwd = new Vector3(0, 0, 1);
    const hang = fistAxes(new Vector3(0, -1, 0), side, fwd, 0);
    expect(hang.Z.z).toBeCloseTo(1, 5);
    expect(hang.Y.y).toBeCloseTo(1, 5);
    // Vuruş: ön kol öne-aşağı, bilek öne kırık
    const hit = fistAxes(new Vector3(0, -0.5, 0.866), side, fwd, 1.0);
    expect(Math.abs(hit.Z.y)).toBeLessThan(0.15); // sap ~yatay
    expect(hit.Z.z).toBeGreaterThan(0.95);
    expect(hit.Y.y).toBeGreaterThan(0.95); // çekiç başı dik
    // Kaldırırken bilek geri: sap omuzun gerisine
    const up = fistAxes(new Vector3(0, 0.95, 0.3).normalize(), side, fwd, -0.6);
    expect(up.Z.z).toBeLessThan(0);
  });
});
