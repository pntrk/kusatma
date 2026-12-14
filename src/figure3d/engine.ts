// 3B figür çizim motoru: tek paylaşılan WebGL bağlamı, her figür kendi 2B tuvaline kopyalanır.
// Böylece figürler DOM'daki yerlerini, katman (z-index) sıralarını, tıklama alanlarını ve
// oda ışığı süzgeçlerini korur; telefonda tek GPU bağlamı ve düşük kare hızı yeter.
import * as THREE from 'three';
import type { Character } from '@kusatma/rules';
import type { ActorGait, ActorPose } from '../components/LivingActors';
import { FIGURE_LOOKS } from '../components/SurvivorFigure';
import { buildRig, type Rig } from './rig';
import { buildProps, type PropSet } from './props';
import { blendJoints, computePose, groundDrop, type Joints, type V3 } from './pose';
import { getMotion } from '../scene/motion';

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
  rigKey: string;
  rig: Rig | null;
  props: PropSet | null;
  propKey: string;
  joints: Joints | null;
  seed: number;
  visible: boolean;
  facingLeft: boolean;
  lit: LitMode;
  w: number;
  h: number;
  lastProbe: number;
  dirty: boolean;
}

/** Çizim alanı: SVG figürüyle aynı en-boy (68×112); ayak tabanı yüksekliğin 103/112'sinde. */
const ASPECT = 68 / 112;
const FOOT_FRAC = 103 / 112;
const VIEW_H = 2.06; // m: 1.75 m'lik insan çizimin ~%85'ini kaplar
const FOV = 16;
// Geliştirme için büyük önizleme: window.__figMaxW (varsayılan 200 piksel genişlik)
const MAX_W = ((globalThis as { __figMaxW?: number }).__figMaxW ?? 200) | 0;
const MAX_H = Math.round(MAX_W / ASPECT);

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

function rigKeyOf(p: FigureParams): string {
  const c = p.character;
  const look = FIGURE_LOOKS[c.archetype];
  const pack =
    !p.indoorCalm &&
    (look.extras.includes('backpack') ||
      c.equipment.pack === 'tacticalPack' ||
      c.orders.night.kind === 'scavenge' ||
      p.pose === 'scavenge');
  const armor = c.equipment.armor === 'armorVest' || c.equipment.armor === 'riotGear' || c.equipment.armor === 'motoJacket';
  const winter = p.winter || c.equipment.armor === 'warmCoat';
  return [c.archetype, winter ? 1 : 0, pack ? 1 : 0, isLongGun(c) ? 1 : 0, armor ? 1 : 0, Math.min(2, c.wound), c.illness > 0 ? 1 : 0].join('|');
}

const set3 = (o: THREE.Object3D, v: V3) => o.rotation.set(v[0], v[1], v[2]);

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
  camera: THREE.PerspectiveCamera;
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.PointLight;
  rim: THREE.DirectionalLight;
  entries = new Set<Entry>();
  io: IntersectionObserver | null;
  raf = 0;
  last = 0;
  lastFrame = 0;
  lost = false;
  onLost: (() => void) | null = null;
  phone: boolean;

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
    this.renderer.setSize(MAX_W, MAX_H, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.onLost?.();
    });

    const dist = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    this.camera = new THREE.PerspectiveCamera(FOV, ASPECT, 0.5, 30);
    const centerY = VIEW_H * (0.5 - (1 - FOOT_FRAC));
    // Hafif yukarıdan bakış: kesit çizimindeki göz hizası
    const tilt = THREE.MathUtils.degToRad(5);
    this.camera.position.set(0, centerY + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    this.camera.lookAt(0, centerY, 0);

    this.hemi = new THREE.HemisphereLight(0xd8c6a8, 0x2a2119, 1.1);
    this.key = new THREE.DirectionalLight(0xffd8a6, 2.4);
    this.key.position.set(-2.2, 3.2, 2.6);
    this.fill = new THREE.PointLight(0xff9a4a, 0, 6, 1.4);
    this.fill.position.set(1.6, 0.9, 1.2);
    this.rim = new THREE.DirectionalLight(0xbfd3ff, 0.7);
    this.rim.position.set(2.5, 2.2, -2.5);
    this.scene.add(this.hemi, this.key, this.fill, this.rim);

    this.phone =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 760);

    this.io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((list) => {
            for (const it of list) {
              for (const e of this.entries) if (e.canvas === it.target) e.visible = it.isIntersecting;
            }
          })
        : null;
  }

  setLight(mode: LitMode) {
    const { hemi, key, fill, rim } = this;
    switch (mode) {
      case 'warm':
        hemi.color.set(0xe0c09a);
        hemi.groundColor.set(0x3a2617);
        hemi.intensity = 1.05;
        key.color.set(0xffc58a);
        key.intensity = 2.3;
        fill.intensity = 2.2;
        rim.intensity = 0.45;
        break;
      case 'fire':
        hemi.color.set(0x6d5444);
        hemi.groundColor.set(0x1a120d);
        hemi.intensity = 0.55;
        key.color.set(0xff9c55);
        key.intensity = 1.5;
        fill.intensity = 3.4;
        rim.intensity = 0.25;
        break;
      case 'cold':
        hemi.color.set(0xb8c4d0);
        hemi.groundColor.set(0x23252a);
        hemi.intensity = 1.15;
        key.color.set(0xe8eef6);
        key.intensity = 2.0;
        fill.intensity = 0;
        rim.intensity = 0.8;
        break;
      case 'dark':
        hemi.color.set(0x66708a);
        hemi.groundColor.set(0x16161a);
        hemi.intensity = 0.95;
        key.color.set(0xc4cee4);
        key.intensity = 1.5;
        fill.intensity = 0;
        rim.intensity = 0.9;
        break;
      default:
        hemi.color.set(0xcfbfa4);
        hemi.groundColor.set(0x211912);
        hemi.intensity = 0.8;
        key.color.set(0xffd6a0);
        key.intensity = 3.0;
        fill.intensity = 0.5;
        rim.intensity = 0.7;
    }
  }

  add(canvas: HTMLCanvasElement, params: FigureParams): Entry | null {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const e: Entry = {
      canvas,
      ctx,
      params,
      rigKey: '',
      rig: null,
      props: null,
      propKey: '',
      joints: null,
      seed: hashSeed(params.character.id),
      visible: true,
      facingLeft: false,
      lit: 'ambient',
      w: 0,
      h: 0,
      lastProbe: -1e9,
      dirty: true,
    };
    this.entries.add(e);
    this.io?.observe(canvas);
    this.start();
    return e;
  }

  remove(e: Entry) {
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

  /** DOM'dan yön, ışık ve görünen boyut okunur (yarım saniyede bir). */
  probe(e: Entry, now: number) {
    if (now - e.lastProbe < 500 && !e.dirty) return;
    e.lastProbe = now;
    const c = e.canvas;
    e.facingLeft = !!c.closest('.facing-left');
    const litEl = c.closest('[class*="lit-"]');
    const cls = litEl?.className ?? '';
    const nightish = !!c.closest('.nsh-stage, .night-shelter-stage, .is-night');
    e.lit = /lit-fire-night/.test(cls)
      ? 'fire'
      : /lit-dark/.test(cls) || nightish
        ? 'dark'
        : /lit-warm/.test(cls)
          ? 'warm'
          : /lit-cold/.test(cls)
            ? 'cold'
            : 'ambient';
    const rect = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, this.phone ? 2 : 2.5);
    let w = Math.round(rect.width * dpr);
    let h = Math.round(rect.height * dpr);
    if (w > MAX_W) {
      h = Math.round((h * MAX_W) / w);
      w = MAX_W;
    }
    if (h > MAX_H) {
      w = Math.round((w * MAX_H) / h);
      h = MAX_H;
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
    if (e.props.right) rig.propR.add(e.props.right);
    if (e.props.left) rig.propL.add(e.props.left);
    if (rig.backGun) rig.backGun.visible = !(e.params.pose === 'guard' && longGun);
    e.propKey = key;
  }

  frame(now: number) {
    if (this.lost) return;
    const motion = getMotion();
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (hidden) return;
    // Telefonda ve azaltılmış harekette 30 kare yeter; hareket kapalıysa yalnız değişince çiz.
    const minGap = motion === 'off' ? 250 : this.phone || motion === 'reduced' ? 1000 / 30 - 2 : 0;
    if (now - this.lastFrame < minGap) return;
    const dt = Math.min(0.1, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    const t = motion === 'off' ? 0 : now / 1000;
    const k = motion === 'off' ? 1 : 1 - Math.exp(-dt * 7);

    const r = this.renderer;
    const H = MAX_H;
    r.setScissorTest(true);
    for (const e of this.entries) {
      if (!e.visible || !e.canvas.isConnected) continue;
      this.probe(e, now);
      const rig = this.ensureRig(e);
      this.ensureProps(e, rig);
      const c = e.params.character;
      const target = computePose({
        pose: e.params.pose,
        gait: e.params.gait,
        facingLeft: e.facingLeft,
        t: t + e.seed,
        seed: e.seed,
        longGun: isLongGun(c),
        old: !!FIGURE_LOOKS[c.archetype].old,
        cane: e.propKey.endsWith('|1'),
      });
      e.joints = e.joints ? blendJoints(e.joints, target, k) : target;
      applyJoints(rig, e.joints);
      rig.group.visible = true;
      this.setLight(e.lit);
      // Sobadan gelen sıcak dolgu ışığı figürün bakmadığı yanda kalsın
      this.fill.position.x = e.facingLeft ? -1.6 : 1.6;

      const w = e.w;
      const h = e.h;
      r.setViewport(0, 0, w, h);
      r.setScissor(0, 0, w, h);
      r.clear();
      r.render(this.scene, this.camera);
      rig.group.visible = false;

      const g = e.ctx;
      g.clearRect(0, 0, w, h);
      // Zemin temas gölgesi
      const fy = h * FOOT_FRAC;
      const grad = g.createRadialGradient(w / 2, fy, 0, w / 2, fy, w * 0.3);
      grad.addColorStop(0, 'rgba(4,3,2,0.62)');
      grad.addColorStop(0.55, 'rgba(4,3,2,0.28)');
      grad.addColorStop(1, 'rgba(4,3,2,0)');
      g.save();
      g.translate(w / 2, fy);
      g.scale(1, 0.22);
      g.translate(-w / 2, -fy);
      g.fillStyle = grad;
      g.fillRect(0, fy - w * 0.3, w, w * 0.6);
      g.restore();
      g.drawImage(r.domElement, 0, H - h, w, h, 0, 0, w, h);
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
  dispose: () => void;
}

export function mountFigure(canvas: HTMLCanvasElement, params: FigureParams, onLost: () => void): FigureHandle | null {
  const eng = figureEngine(onLost);
  if (!eng) return null;
  const e = eng.add(canvas, params);
  if (!e) return null;
  return {
    update: (p) => {
      e.params = p;
      e.dirty = true;
    },
    dispose: () => eng.remove(e),
  };
}
