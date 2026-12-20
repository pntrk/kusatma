// 3B figür çizim motoru: tek paylaşılan WebGL bağlamı, her figür kendi 2B tuvaline kopyalanır.
// Böylece figürler DOM'daki yerlerini, katman (z-index) sıralarını, tıklama alanlarını ve
// oda ışığı süzgeçlerini korur; telefonda tek GPU bağlamı ve düşük kare hızı yeter.
// Sığınakta her figür, kesitteki en yakın lambadan (ya da sobadan) ışık alır ve zemine gerçek
// gölge düşürür; vitrin (stüdyo) kipinde karakter büyük, döndürülebilir ve üç nokta ışıklıdır.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Character } from '@kusatma/rules';
import type { ActorGait, ActorPose } from '../components/LivingActors';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';
import { buildRig, type Rig } from './rig';
import { buildProps, type PropSet } from './props';
import { blendJoints, computePose, groundDrop, type Joints, type V3 } from './pose';
import { getMotion } from '../scene/motion';
import { dominantShelterLight, type LampLight } from './lighting';
import { AVATAR_OF, clipForPose, createAvatar, hammerProfile, type AvatarInstance } from './avatars';
import type { ClimbKind } from '../scene/walkers';

export interface FigureParams {
  character: Character;
  pose: ActorPose;
  gait: ActorGait;
  winter: boolean;
  indoorCalm: boolean;
}

type LitMode = 'ambient' | 'warm' | 'fire' | 'cold' | 'dark';

interface Entry {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  params: FigureParams;
  studio: boolean;
  rigKey: string;
  rig: Rig | null;
  props: PropSet | null;
  propKey: string;
  joints: Joints | null;
  seed: number;
  visible: boolean;
  facingLeft: boolean;
  cinematic: boolean;
  lit: LitMode;
  lamp: LampLight | null;
  w: number;
  h: number;
  lastProbe: number;
  dirty: boolean;
  /** Vitrin: kullanıcının sürükleyerek verdiği dönüş ve son dokunuş zamanı. */
  spin: number;
  lastTouch: number;
  /** Gerçek insan modeli (Rocketbox): yüklenene dek boş, yüklenemezse kodla kurulan model. */
  avatar: AvatarInstance | null;
  avatarKey: string;
  avatarState: 'none' | 'loading' | 'ready' | 'failed';
  avatarSince: number;
  removed: boolean;
}

/** Sahne figürü: SVG ile aynı en-boy (68×112); ayak tabanı yüksekliğin 103/112'sinde. */
const SCENE_ASPECT = 68 / 112;
export const SCENE_FOOT = 103 / 112;
const SCENE_VIEW_H = 2.06; // m: 1.75 m'lik insan çizimin ~%85'ini kaplar
const STUDIO_FOOT = 0.94;
const STUDIO_VIEW_H = 1.98;
const FOV = 16;
// Geliştirme için büyük önizleme: window.__figMaxW
const SCENE_MAX_W = ((globalThis as { __figMaxW?: number }).__figMaxW ?? 260) | 0;
const CINEMATIC_MAX_W = 420;
const STUDIO_MAX_W = 720;

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 97;
}

function isLongGun(c: Character): boolean {
  const w = c.equipment.weapon;
  return w === 'rifle' || w === 'shotgun' || w === 'crossbow';
}

/** Dışarıda, yağmadayken alınan duruşlar: sırtta çanta olur. */
const OUTSIDE_POSES = new Set<string>(['run', 'sneak', 'crouch', 'search', 'searchLow', 'listen', 'forceDoor']);

/** Sırtta çanta: dışarıdaki duruşlarda, yağma emri ya da taktik çantayla (evin içinde değil). */
function wantsPack(p: FigureParams): boolean {
  const c = p.character;
  return (
    !p.indoorCalm &&
    (FIGURE_LOOKS[c.archetype].extras.includes('backpack') ||
      c.equipment.pack === 'tacticalPack' ||
      c.orders.night.kind === 'scavenge' ||
      p.pose === 'scavenge' ||
      OUTSIDE_POSES.has(p.pose))
  );
}

function rigKeyOf(p: FigureParams): string {
  const c = p.character;
  const pack = wantsPack(p);
  const armor = c.equipment.armor === 'armorVest' || c.equipment.armor === 'riotGear' || c.equipment.armor === 'motoJacket';
  const winter = p.winter || c.equipment.armor === 'warmCoat';
  return [c.archetype, winter ? 1 : 0, pack ? 1 : 0, isLongGun(c) ? 1 : 0, armor ? 1 : 0, Math.min(2, c.wound), c.illness > 0 ? 1 : 0].join('|');
}

const set3 = (o: THREE.Object3D, v: V3) => o.rotation.set(v[0], v[1], v[2]);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function applyJoints(r: Rig, j: Joints) {
  r.yaw.rotation.y = j.yaw;
  set3(r.hips, j.hips);
  set3(r.spine, j.spine);
  set3(r.chest, j.chest);
  set3(r.neck, j.neck);
  set3(r.head, j.head);
  set3(r.armL.root, j.shL);
  r.armL.mid.rotation.set(j.elL, 0, 0);
  set3(r.armL.end, j.wrL);
  set3(r.armR.root, j.shR);
  r.armR.mid.rotation.set(j.elR, 0, 0);
  set3(r.armR.end, j.wrR);
  set3(r.legL.root, j.thL);
  r.legL.mid.rotation.set(j.knL, 0, 0);
  r.legL.end.rotation.set(j.anL, 0, 0);
  set3(r.legR.root, j.thR);
  r.legR.mid.rotation.set(j.knR, 0, 0);
  r.legR.end.rotation.set(j.anR, 0, 0);
  r.breath.scale.set(1 + (j.breath - 1) * 0.6, 1, j.breath);
  const drop = groundDrop(j, { thigh: r.thighLen, shin: r.shinLen, ankle: r.ankleY });
  r.hips.position.y = r.hipY - drop + j.lift;
  // Etek yarıları kendi uyluklarını yarı oranda izler (kumaş geride kalır)
  if (r.skirtL) r.skirtL.rotation.set(j.thL[0] * 0.62, 0, j.thL[2] * 0.5);
  if (r.skirtR) r.skirtR.rotation.set(j.thR[0] * 0.62, 0, j.thR[2] * 0.5);
}

class FigureEngine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, SCENE_ASPECT, 0.5, 30);
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.PointLight;
  rim: THREE.DirectionalLight;
  ground: THREE.Mesh;
  entries = new Set<Entry>();
  io: IntersectionObserver | null;
  raf = 0;
  lastFrame = 0;
  lost = false;
  onLost: (() => void) | null = null;
  phone: boolean;
  envTex: THREE.Texture | null = null;
  tmpQ = new THREE.Quaternion();
  tmpQ2 = new THREE.Quaternion();
  tmpV = new THREE.Vector3();
  rw = 0;
  rh = 0;

  constructor() {
    const canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(1);
    this.ensureSize(SCENE_MAX_W, Math.round(SCENE_MAX_W / SCENE_ASPECT));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.onLost?.();
    });

    this.phone =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 760);

    this.hemi = new THREE.HemisphereLight(0xd8c6a8, 0x2a2119, 1.1);
    this.key = new THREE.DirectionalLight(0xffd8a6, 2.4);
    this.key.position.set(-2.2, 3.2, 2.6);
    this.key.target.position.set(0, 0.9, 0);
    this.key.castShadow = true;
    const sh = this.key.shadow;
    sh.mapSize.set(this.phone ? 512 : 1024, this.phone ? 512 : 1024);
    const sc = sh.camera as THREE.OrthographicCamera;
    sc.left = -1.3;
    sc.right = 1.3;
    sc.top = 1.3;
    sc.bottom = -1.3;
    sc.near = 0.5;
    sc.far = 14;
    sh.bias = -0.0008;
    sh.normalBias = 0.02;
    sh.radius = this.phone ? 2 : 3;
    this.fill = new THREE.PointLight(0xff9a4a, 0, 6, 1.4);
    this.fill.position.set(1.6, 0.9, 1.2);
    this.rim = new THREE.DirectionalLight(0xbfd3ff, 0.7);
    this.rim.position.set(2.5, 2.2, -2.5);
    // Yalnız gölgeyi gösteren görünmez zemin
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.42 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.hemi, this.key, this.key.target, this.fill, this.rim, this.ground);
    // Görüntü tabanlı ortam ışığı (oda yansıması): kumaş, ten ve deri malzemeleri gerçek yüzey gibi
    // yumuşak dolgu ve kenar parlaması alır. Bir kez üretilir (birkaç ms).
    try {
      const pm = new THREE.PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      this.envTex = pm.fromScene(room, 0.04).texture;
      room.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      pm.dispose();
      this.scene.environment = this.envTex;
    } catch {
      this.envTex = null;
    }

    this.io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((list) => {
            for (const it of list) {
              for (const e of this.entries) if (e.canvas === it.target) e.visible = it.isIntersecting;
            }
          })
        : null;
  }

  ensureSize(w: number, h: number) {
    if (w <= this.rw && h <= this.rh) return;
    this.rw = Math.max(this.rw, w);
    this.rh = Math.max(this.rh, h);
    this.renderer.setSize(this.rw, this.rh, false);
  }

  setCamera(aspect: number, viewH: number, footFrac: number, tiltDeg: number) {
    const cam = this.camera;
    const dist = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const centerY = viewH * (0.5 - (1 - footFrac));
    const tilt = THREE.MathUtils.degToRad(tiltDeg);
    cam.aspect = aspect;
    cam.position.set(0, centerY + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    cam.lookAt(0, centerY, 0);
    cam.updateProjectionMatrix();
  }

  setLight(mode: LitMode, t = 0) {
    const { hemi, key, fill, rim } = this;
    key.position.set(-2.2, 3.2, 2.6);
    rim.position.set(2.5, 2.2, -2.5);
    // Doğal alev/soba titremesi: sıcak ve yangın sahnelerinde ışık canlı nefes alır
    const flicker = 1 + 0.09 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.7 + 1.1);
    const softPulse = 1 + 0.04 * Math.sin(t * 3.1);
    let env = 0.14;
    let exposure = 1.18;
    switch (mode) {
      case 'warm':
        env = 0.15;
        exposure = 1.2;
        hemi.color.set(0xe0c09a);
        hemi.groundColor.set(0x3a2617);
        hemi.intensity = 0.8;
        key.color.set(0xffc58a);
        key.intensity = 2.55 * softPulse;
        fill.color.set(0xff9a4a);
        fill.intensity = 2.35 * flicker;
        rim.color.set(0xffc9a0);
        rim.intensity = 0.68;
        break;
      case 'fire':
        env = 0.08;
        exposure = 1.1;
        hemi.color.set(0x6d5444);
        hemi.groundColor.set(0x1a120d);
        hemi.intensity = 0.48;
        key.color.set(0xff9c55);
        key.intensity = 1.7 * flicker;
        fill.color.set(0xff6b35);
        fill.intensity = 3.6 * flicker;
        rim.color.set(0xff9c55);
        rim.intensity = 0.58 * softPulse;
        break;
      case 'cold':
        env = 0.2;
        exposure = 1.16;
        hemi.color.set(0xb8c8d8);
        hemi.groundColor.set(0x232830);
        hemi.intensity = 0.88;
        key.color.set(0xe8f0fa);
        key.intensity = 2.28;
        fill.color.set(0x8fb4e6);
        fill.intensity = 0.55;
        rim.color.set(0xc6dcff);
        rim.intensity = 1.05;
        break;
      case 'dark':
        env = 0.08;
        exposure = 1.12;
        hemi.color.set(0x667490);
        hemi.groundColor.set(0x16181d);
        hemi.intensity = 0.82;
        key.color.set(0xc4d0e8);
        key.intensity = 1.55;
        fill.color.set(0x526b94);
        fill.intensity = 0.35;
        rim.color.set(0xbfd6ff);
        rim.intensity = 1.08;
        break;
      default:
        env = 0.14;
        exposure = 1.18;
        hemi.color.set(0xcfbfa4);
        hemi.groundColor.set(0x211912);
        hemi.intensity = 0.64;
        key.color.set(0xffd6a0);
        key.intensity = 3.0;
        fill.color.set(0xffc288);
        fill.intensity = 0.55;
        rim.color.set(0xd8c8ff);
        rim.intensity = 0.72;
    }
    this.renderer.toneMappingExposure = exposure;
    this.scene.environmentIntensity = env;
  }

  /** Kesitteki lambaya göre anahtar ışık: yön, renk ve güç. Gölge kadraj içinde kalsın diye yön sınırlanır. */
  applyLamp(l: LampLight) {
    const { key, rim } = this;
    const up = Math.max(0.8, l.dy);
    const side = THREE.MathUtils.clamp(l.dx, -2.4, 2.4);
    key.position.set(side, up + 0.9, 2.1);
    key.intensity *= THREE.MathUtils.clamp(0.55 + l.power * 0.9, 0.6, 1.5);
    if (l.fire) key.color.set(0xff9248);
    // Lambanın karşı yanından sıcak kenar ışığı: figür arka plandan ayrılır
    rim.position.set(-side * 0.8 || 2, 2.4, -2.4);
  }

  setStudioLight() {
    const { hemi, key, fill, rim } = this;
    this.scene.environmentIntensity = 0.22;
    hemi.color.set(0xd6cab8);
    hemi.groundColor.set(0x241c15);
    hemi.intensity = 0.5;
    key.color.set(0xffe2bc);
    key.intensity = 3.6;
    key.position.set(-1.8, 3.6, 2.8);
    fill.color.set(0x9fb6d8);
    fill.intensity = 1.2;
    fill.position.set(2.2, 1.2, 2.0);
    rim.color.set(0xc9dcff);
    rim.intensity = 2.2;
    rim.position.set(1.8, 2.6, -2.6);
  }

  add(canvas: HTMLCanvasElement, params: FigureParams, studio: boolean): Entry | null {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const e: Entry = {
      canvas,
      ctx,
      params,
      studio,
      rigKey: '',
      rig: null,
      props: null,
      propKey: '',
      joints: null,
      seed: hashSeed(params.character.id),
      visible: true,
      facingLeft: false,
      cinematic: false,
      lit: 'ambient',
      lamp: null,
      w: 0,
      h: 0,
      lastProbe: -1e9,
      dirty: true,
      spin: 0,
      lastTouch: -1e9,
      avatar: null,
      avatarKey: '',
      avatarState: 'none',
      avatarSince: 0,
      removed: false,
    };
    this.entries.add(e);
    this.io?.observe(canvas);
    this.start();
    return e;
  }

  remove(e: Entry) {
    e.removed = true;
    if (e.avatar) {
      e.avatar.dispose();
      e.avatar = null;
    }
    this.entries.delete(e);
    this.io?.unobserve(e.canvas);
    if (e.rig) {
      this.scene.remove(e.rig.group);
      e.rig.dispose();
    }
    e.props?.dispose();
    if (this.entries.size === 0) this.stop();
  }

  start() {
    if (this.raf) return;
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** DOM'dan yön, oda ışığı, kesitteki konum ve görünen boyut okunur (yarım saniyede bir). */
  probe(e: Entry, now: number) {
    if (now - e.lastProbe < 500 && !e.dirty) return;
    e.lastProbe = now;
    const c = e.canvas;
    const rect = c.getBoundingClientRect();
    if (!e.studio) {
      e.facingLeft = !!c.closest('.facing-left, .nsh-flip.left');
      e.cinematic = !!c.closest('.cinematic-overlay, .nf, .prologue, .ending-stage');
      const litEl = c.closest('[class*="lit-"]');
      const cls = litEl?.className ?? '';
      const cinOverlay = c.closest('.cinematic-overlay')?.className ?? '';
      const nightish = !!c.closest('.nsh-stage, .night-mode, .nf-stage');
      e.lit = /lit-fire-night/.test(cls) || /grade-raidRed/.test(cinOverlay)
        ? 'fire'
        : /lit-dark/.test(cls) || /grade-memorialMono/.test(cinOverlay) || nightish
          ? 'dark'
          : /lit-warm/.test(cls) || /grade-warmAmber/.test(cinOverlay)
            ? 'warm'
            : /lit-cold/.test(cls) || /grade-coldBlue/.test(cinOverlay)
              ? 'cold'
              : 'ambient';
      const cover = c.closest('.shelter-2d-cover, .cinematic-scene-cover:not(.is-outdoor-scene)');
      e.lamp = null;
      if (cover && e.lit !== 'cold') {
        const cr = cover.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) {
          e.lamp = dominantShelterLight(
            (rect.left + rect.width / 2 - cr.left) / cr.width,
            (rect.top + rect.height * SCENE_FOOT - cr.top) / cr.height,
            { blackout: !!c.closest('.power-blackout'), fireLit: e.lit === 'warm' || e.lit === 'fire' },
          );
        }
      }
    }
    // Masaüstünde 1x ekranda da 1,5 kat çözünürlükte çizilir (küçük figürde yüz ve el seçilsin)
    const dpr = this.phone ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(Math.max(1.5, window.devicePixelRatio || 1), 2.5);
    const maxW = e.studio ? STUDIO_MAX_W : e.cinematic && !this.phone ? CINEMATIC_MAX_W : SCENE_MAX_W;
    let w = Math.round(rect.width * dpr);
    let h = Math.round(rect.height * dpr);
    if (w > maxW) {
      h = Math.round((h * maxW) / w);
      w = maxW;
    }
    const maxH = Math.round(maxW * 1.8);
    if (h > maxH) {
      w = Math.round((w * maxH) / h);
      h = maxH;
    }
    w = Math.max(16, w);
    h = Math.max(26, h);
    if (w !== e.w || h !== e.h) {
      e.w = w;
      e.h = h;
      c.width = w;
      c.height = h;
    }
    e.dirty = false;
  }

  /**
   * Gerçek insan modeli: arketipin avatarı (sahnede düşük, masaüstü vitrinde orta ayrıntı) arka planda
   * yüklenir. Yüklenirken figür kısa süre boş kalır (çizgi film görünümü yanıp sönmesin); 6 sn içinde
   * gelmezse ya da yüklenemezse kodla kurulan model çizilir.
   */
  ensureAvatar(e: Entry, now: number): AvatarInstance | 'wait' | null {
    const arch = e.params.character.archetype;
    if (!AVATAR_OF[arch]) return null;
    const lod = e.studio && !this.phone ? 'mid' : 'low';
    const key = `${arch}|${lod}`;
    if (e.avatarKey !== key) {
      e.avatar?.dispose();
      e.avatar = null;
      e.avatarKey = key;
      e.avatarState = 'loading';
      e.avatarSince = now;
      void createAvatar(arch, lod).then((inst) => {
        if (e.removed || e.avatarKey !== key) {
          inst?.dispose();
          return;
        }
        if (!inst) {
          e.avatarState = 'failed';
          return;
        }
        inst.root.visible = false;
        this.scene.add(inst.root);
        e.avatar = inst;
        e.avatarState = 'ready';
        e.dirty = true;
      });
    }
    if (e.avatarState === 'ready' && e.avatar) {
      if (e.rig) {
        // Kodla kurulan geçici model artık gerekmez
        this.scene.remove(e.rig.group);
        e.rig.dispose();
        e.rig = null;
        e.props?.dispose();
        e.props = null;
        e.rigKey = '';
        e.propKey = '';
      }
      return e.avatar;
    }
    if (e.avatarState === 'loading' && now - e.avatarSince < 6000) return 'wait';
    return null;
  }

  ensureRig(e: Entry) {
    const key = rigKeyOf(e.params);
    if (e.rig && e.rigKey === key) return e.rig;
    if (e.rig) {
      this.scene.remove(e.rig.group);
      e.rig.dispose();
    }
    const c = e.params.character;
    const look = FIGURE_LOOKS[c.archetype];
    const parts = key.split('|');
    e.rig = buildRig({
      look,
      winter: parts[1] === '1',
      pack: parts[2] === '1',
      longGun: parts[3] === '1',
      armor: parts[4] === '1',
      wound: c.wound,
      ill: c.illness > 0,
    });
    e.rig.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    e.rigKey = key;
    e.propKey = '';
    e.rig.group.visible = false;
    this.scene.add(e.rig.group);
    return e.rig;
  }

  ensureProps(e: Entry, rig: Rig) {
    const c = e.params.character;
    const look = FIGURE_LOOKS[c.archetype];
    const longGun = isLongGun(c);
    const hold = !['walk', 'climb', 'chat', 'rest'].includes(e.params.pose);
    const cane = look.extras.includes('cane') && !hold && e.params.pose !== 'climb';
    const key = `${e.params.pose}|${longGun ? 1 : 0}|${cane ? 1 : 0}`;
    if (key === e.propKey) return;
    e.props?.dispose();
    rig.propR.clear();
    rig.propL.clear();
    e.props = buildProps(e.params.pose, longGun, cane);
    for (const p of [e.props.right, e.props.left]) {
      p?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true;
      });
    }
    if (e.props.right) rig.propR.add(e.props.right);
    if (e.props.left) rig.propL.add(e.props.left);
    if (rig.backGun) rig.backGun.visible = !(e.params.pose === 'guard' && longGun);
    e.propKey = key;
  }

  /** Gerçek modelin ellerindeki eşyalar (kodla kurulan modelle aynı eşya seti). */
  ensureAvatarProps(e: Entry, av: AvatarInstance) {
    const c = e.params.character;
    const look = FIGURE_LOOKS[c.archetype];
    const longGun = isLongGun(c);
    const hold = !['walk', 'climb', 'chat', 'rest'].includes(e.params.pose);
    const cane = look.extras.includes('cane') && !hold && e.params.pose !== 'climb';
    const key = `${e.params.pose}|${longGun ? 1 : 0}|${cane ? 1 : 0}`;
    if (key === e.propKey) return;
    e.props?.dispose();
    av.propR.clear();
    av.propL.clear();
    e.props = buildProps(e.params.pose, longGun, cane);
    for (const p of [e.props.right, e.props.left]) {
      p?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true;
      });
    }
    if (e.props.right) av.propR.add(e.props.right);
    if (e.props.left) av.propL.add(e.props.left);
    e.propKey = key;
  }

  frame(now: number) {
    if (this.lost) return;
    const motion = getMotion();
    if (typeof document !== 'undefined' && document.hidden) return;
    // Telefonda ve azaltılmış harekette 30 kare yeter; hareket kapalıysa seyrek çiz.
    const minGap = motion === 'off' ? 250 : this.phone || motion === 'reduced' ? 1000 / 30 - 2 : 0;
    if (now - this.lastFrame < minGap) return;
    const dt = Math.min(0.1, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    const t = motion === 'off' ? 0 : now / 1000;
    const k = motion === 'off' ? 1 : 1 - Math.exp(-dt * 7);

    const r = this.renderer;
    for (const e of this.entries) {
      if (!e.visible || !e.canvas.isConnected) continue;
      this.probe(e, now);
      this.ensureSize(e.w, e.h);
    }
    r.setScissorTest(true);
    for (const e of this.entries) {
      if (!e.visible || !e.canvas.isConnected || e.w === 0) continue;
      const av = this.ensureAvatar(e, now);
      if (av === 'wait') {
        e.ctx.clearRect(0, 0, e.w, e.h);
        continue;
      }
      const rig = av ? null : this.ensureRig(e);
      if (rig) this.ensureProps(e, rig);
      else if (av) this.ensureAvatarProps(e, av);
      const c = e.params.character;
      // Kat geçişi türü sahnedeki düğmenin data-climb özniteliğinden (test için __forceClimb ile zorlanabilir)
      const forced = (globalThis as { __forceClimb?: ClimbKind }).__forceClimb;
      const pose = forced && !e.studio ? 'climb' : e.params.pose;
      const climb: ClimbKind | null =
        pose !== 'climb' || e.studio
          ? null
          : (forced ?? ((e.canvas.closest('[data-climb]') as HTMLElement | null)?.dataset.climb as ClimbKind | undefined) ?? null);
      const onLadder = climb === 'ladderUp' || climb === 'ladderDown';
      const target = computePose({
        pose,
        climb,
        gait: e.params.gait,
        facingLeft: e.facingLeft,
        t: t + e.seed,
        seed: e.seed,
        longGun: isLongGun(c),
        old: !!FIGURE_LOOKS[c.archetype].old,
        cane: e.propKey.endsWith('|1'),
        studio: e.studio,
      });
      if (e.studio) {
        // Vitrin: kullanıcı dokunmadıkça önden 3/4 açıyla yavaşça sağa sola salınır; sürüklenince serbest döner
        const idle = now - e.lastTouch > 6000;
        if (idle) e.spin *= 1 - Math.min(1, dt * 0.6);
        const sway = motion === 'off' ? 0 : Math.sin(now / 1000 * 0.32 + e.seed) * 0.55;
        target.yaw = 0.3 + e.spin + (idle ? sway : 0);
      }
      e.joints = e.joints ? blendJoints(e.joints, target, k) : target;
      if (e.studio) e.joints.yaw = target.yaw;
      let shown: THREE.Object3D;
      if (av) {
        // Gerçek hareket kaydı: poza uygun klip, yumuşak geçiş; hareket kapalıysa ilk karede durur
        const choice = clipForPose(pose, e.params.gait, t, e.seed, climb);
        const heavyArmor = c.equipment.armor === 'armorVest' || c.equipment.armor === 'riotGear';
        const showBackGun = !e.params.indoorCalm && isLongGun(c) && !(pose === 'guard' && isLongGun(c));
        av.setPack(wantsPack(e.params));
        av.setSimGear({
          archetype: c.archetype,
          armor: !e.params.indoorCalm && heavyArmor,
          backGun: showBackGun,
          wound: c.wound,
        });
        av.play(choice, motion === 'off' ? 0 : 0.45, e.seed * 3.1);
        av.update(motion === 'off' ? 0 : dt);
        av.root.rotation.y = e.joints.yaw;
        av.applyClimb(climb, t + e.seed);
        av.applyWork(pose, t + e.seed, e.params.gait, c.archetype);
        av.orientProps(e.props, t + e.seed, pose);
        const cane = e.propKey.endsWith('|1') ? e.props?.right : null;
        if (cane?.parent) {
          // Baston dünyada dik durur ve ucu yere değer (el hangi açıda olursa olsun)
          av.root.updateMatrixWorld(true);
          const pq = cane.parent.getWorldQuaternion(this.tmpQ);
          cane.quaternion.copy(pq.invert()).multiply(this.tmpQ2.setFromAxisAngle(Y_AXIS, e.joints.yaw));
          const hy = cane.parent.getWorldPosition(this.tmpV).y;
          cane.scale.setScalar(1);
          cane.scale.y = THREE.MathUtils.clamp(hy / 0.88, 0.5, 1.2);
        }
        shown = av.root;
      } else {
        applyJoints(rig!, e.joints);
        shown = rig!.group;
      }
      shown.visible = true;

      if (e.studio) {
        this.setCamera(e.w / e.h, STUDIO_VIEW_H, STUDIO_FOOT, 8);
        this.setStudioLight();
        this.renderer.toneMappingExposure = 1.2;
        this.key.shadow.radius = 4;
        (this.ground.material as THREE.ShadowMaterial).opacity = 0.5;
      } else {
        this.setCamera(SCENE_ASPECT, SCENE_VIEW_H, SCENE_FOOT, e.cinematic ? 4.2 : 5);
        this.setLight(e.lit, t + e.seed);
        this.fill.position.set(e.facingLeft ? -1.6 : 1.6, 0.9, 1.2);
        if (e.lamp) this.applyLamp(e.lamp);
        this.key.shadow.radius = e.cinematic && !this.phone ? 4 : this.phone ? 2 : 3;
        // El merdiveninde ayak zemine basmaz: yer gölgesi yok
        (this.ground.material as THREE.ShadowMaterial).opacity = onLadder ? 0 : e.lit === 'dark' ? 0.28 : 0.42;
      }

      const w = e.w;
      const h = e.h;
      r.setViewport(0, 0, w, h);
      r.setScissor(0, 0, w, h);
      r.clear();
      r.render(this.scene, this.camera);
      shown.visible = false;

      const g = e.ctx;
      g.clearRect(0, 0, w, h);
      if (!e.studio && !onLadder) {
        // Ayak altında yumuşak temas gölgesi (ortam kapanması)
        const fy = h * SCENE_FOOT;
        const grad = g.createRadialGradient(w / 2, fy, 0, w / 2, fy, w * 0.26);
        grad.addColorStop(0, 'rgba(4,3,2,0.5)');
        grad.addColorStop(0.6, 'rgba(4,3,2,0.18)');
        grad.addColorStop(1, 'rgba(4,3,2,0)');
        g.save();
        g.translate(w / 2, fy);
        g.scale(1, 0.2);
        g.translate(-w / 2, -fy);
        g.fillStyle = grad;
        g.fillRect(0, fy - w * 0.3, w, w * 0.6);
        g.restore();
      }
      g.drawImage(r.domElement, 0, this.rh - h, w, h, 0, 0, w, h);

      // Kış ve dondurucu soğukta 3B figürün yüz hizasından yumuşak nefes buğusu
      if (!e.studio && !onLadder && e.params.winter && motion !== 'off') {
        const cycle = ((t + e.seed * 1.7) % 3.4) / 3.4;
        if (cycle < 0.42) {
          const p = cycle / 0.42;
          const alpha = Math.sin(p * Math.PI) * (e.cinematic ? 0.24 : 0.16);
          const dir = e.facingLeft ? -1 : 1;
          const bx = w * 0.5 + dir * (w * 0.045 + p * w * 0.11);
          const by = h * 0.22 - p * h * 0.045;
          const br = w * (0.032 + p * 0.075);
          const puff = g.createRadialGradient(bx, by, 0, bx, by, br);
          puff.addColorStop(0, `rgba(226, 238, 250, ${alpha})`);
          puff.addColorStop(0.55, `rgba(205, 224, 244, ${alpha * 0.42})`);
          puff.addColorStop(1, 'rgba(205, 224, 244, 0)');
          g.fillStyle = puff;
          g.beginPath();
          g.arc(bx, by, br, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 3B çekiç darbesi anında örs kıvılcımları ve sıcak içecek/ocak buharı
      if (!e.studio && !onLadder && motion !== 'off') {
        const dir = e.facingLeft ? -1 : 1;
        if (pose === 'craft') {
          const { impact } = hammerProfile((t + e.seed) * 0.96);
          if (impact > 0.08) {
            const sx = w * 0.5 + dir * w * 0.22;
            const sy = h * 0.52;
            const glow = g.createRadialGradient(sx, sy, 0, sx, sy, w * 0.12 * impact);
            glow.addColorStop(0, `rgba(255, 232, 168, ${0.55 * impact})`);
            glow.addColorStop(0.5, `rgba(255, 148, 52, ${0.28 * impact})`);
            glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
            g.fillStyle = glow;
            g.beginPath();
            g.arc(sx, sy, w * 0.12 * impact, 0, Math.PI * 2);
            g.fill();
            g.save();
            g.strokeStyle = `rgba(255, 216, 124, ${0.82 * impact})`;
            g.lineWidth = Math.max(1, w * 0.011);
            g.lineCap = 'round';
            for (let si = 0; si < 4; si++) {
              const ang = -0.35 - si * 0.52 + (dir < 0 ? Math.PI * 0.55 : 0);
              const d0 = w * 0.018 * (1 - impact * 0.4);
              const d1 = d0 + w * (0.045 + (si % 2) * 0.025) * (1.15 - impact * 0.35);
              g.beginPath();
              g.moveTo(sx + Math.cos(ang) * d0, sy + Math.sin(ang) * d0);
              g.lineTo(sx + Math.cos(ang) * d1, sy + Math.sin(ang) * d1 + (1 - impact) * h * 0.018);
              g.stroke();
            }
            g.restore();
          }
        } else if (pose === 'warm' || pose === 'cook') {
          const wx = w * 0.5 + dir * w * (pose === 'cook' ? 0.2 : 0.13);
          const wy = h * (pose === 'cook' ? 0.5 : 0.42);
          for (let wi = 0; wi < 2; wi++) {
            const ph = ((t * 0.55 + e.seed + wi * 0.5) % 1);
            const a = Math.sin(ph * Math.PI) * 0.18;
            const px = wx + Math.sin(t * 2.1 + wi * 2.2) * w * 0.025;
            const py = wy - ph * h * 0.11;
            const pr = w * (0.026 + ph * 0.05);
            const st = g.createRadialGradient(px, py, 0, px, py, pr);
            st.addColorStop(0, `rgba(242, 236, 226, ${a})`);
            st.addColorStop(1, 'rgba(242, 236, 226, 0)');
            g.fillStyle = st;
            g.beginPath();
            g.arc(px, py, pr, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }
    r.setScissorTest(false);
  }
}

let engine: FigureEngine | null = null;
let failed = false;

export function figureEngine(onLost: () => void): FigureEngine | null {
  if (failed) return null;
  if (engine) return engine;
  try {
    engine = new FigureEngine();
    engine.onLost = () => {
      failed = true;
      onLost();
    };
    return engine;
  } catch {
    failed = true;
    return null;
  }
}

export interface FigureHandle {
  update: (p: FigureParams) => void;
  /** Vitrin: sürükleme ile döndür (radyan). */
  rotate: (delta: number) => void;
  dispose: () => void;
}

export function mountFigure(
  canvas: HTMLCanvasElement,
  params: FigureParams,
  onLost: () => void,
  opts: { studio?: boolean } = {},
): FigureHandle | null {
  const eng = figureEngine(onLost);
  if (!eng) return null;
  const e = eng.add(canvas, params, !!opts.studio);
  if (!e) return null;
  return {
    update: (p) => {
      e.params = p;
      e.dirty = true;
    },
    rotate: (delta) => {
      e.spin += delta;
      e.lastTouch = performance.now();
    },
    dispose: () => eng.remove(e),
  };
}
