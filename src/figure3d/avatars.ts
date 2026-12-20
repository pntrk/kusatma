// Gerçek insan modelleri: Microsoft Rocketbox kütüphanesinden (MIT lisans) seçilmiş, iskeletli ve
// dokulu avatarlar + gerçek hareket kayıtları (bekleme, yürüme, masada çalışma, içme, konuşma).
// Dosyalar public/avatars altında (glTF, meshopt sıkıştırmalı, webp doku). Lisans: public/avatars/LICENSE-ROCKETBOX.md.
// Her arketipe giysisi ve yaşı uygun bir kişi seçildi; sahnede düşük ayrıntı (512 px doku), vitrinde orta (1024 px).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ArchetypeId } from '@kusatma/rules';
import type { ActorGait, ActorPose } from '../components/LivingActors';
import type { ClimbKind } from '../scene/walkers';
import type { PropMode, PropSet } from './props';
import {
  CHARACTER_LIKENESS,
  buildCollarLikenessGroup,
  buildGradeGlsl,
  buildHeadLikenessGroup,
  extractFaceFrame,
  type MaterialGrade,
} from './likeness';

export type ClipSkeleton = 'female' | 'male';
export type AvatarLod = 'low' | 'mid';

export interface AvatarDef {
  /** Rocketbox dosya adı (uzantısız). */
  file: string;
  skeleton: ClipSkeleton;
}

/** Arketip → gerçek kişi modeli (cinsiyet portre ve kurallarla aynı). */
export const AVATAR_OF: Record<ArchetypeId, AvatarDef> = {
  // Savaşta pratik giysi: ambulans tulumu (eskiden beyaz önlük ve ince ayakkabı)
  doctor: { file: 'Medical_Female_03', skeleton: 'female' },
  mechanic: { file: 'Delivery_Male_01', skeleton: 'male' },
  // Deri ceket, kot ve bot (eskiden elbise ve topuklu çizme)
  cook: { file: 'Female_Adult_07', skeleton: 'female' },
  veteran: { file: 'Male_Adult_05', skeleton: 'male' },
  engineer: { file: 'Female_Adult_14', skeleton: 'female' },
  merchant: { file: 'Male_Adult_03', skeleton: 'male' },
  athlete: { file: 'Male_Adult_17', skeleton: 'male' },
  journalist: { file: 'Female_Adult_04', skeleton: 'female' },
  student: { file: 'Female_Adult_08', skeleton: 'female' },
  retiree: { file: 'Male_Adult_14', skeleton: 'male' },
};

/** Kayıtlı hareketlerin adları (rocketbox-anims-*.glb içinde). */
export type ClipName =
  | 'idle'
  | 'idle_breathe'
  | 'idle_look_around'
  | 'walk'
  | 'stroll'
  | 'talk'
  | 'listen'
  | 'drink'
  | 'phone_talk'
  | 'work_table'
  | 'knock_door'
  // Gece görevleri için eklenen kayıtlar (Rocketbox, pipeline/clips.json)
  | 'run'
  | 'run_injured'
  | 'limp'
  | 'sneak_walk'
  | 'crouch_in'
  | 'crouch_idle'
  | 'crouch_out'
  | 'crouch_search'
  | 'search_mid'
  | 'listen_door'
  | 'try_door'
  | 'idle_nervous';

export interface ClipChoice {
  name: ClipName;
  /** Oynatma hızı (yorgun, topal yürüyüş daha yavaş). */
  speed: number;
}

/**
 * Bir pozun hangi gerçek hareket kaydıyla oynatılacağı (saf, test edilir).
 * Dinlenme ve nöbette bekleyiş türleri zamanla değişir; böylece figür canlı kalır.
 */
export function clipForPose(
  pose: ActorPose,
  gait: ActorGait,
  t: number,
  seed: number,
  climb: ClimbKind | null = null,
): ClipChoice {
  const slow = gait === 'limp' || gait === 'slouch' ? 0.82 : 1;
  const phase = Math.floor((t + seed * 7) / 13);
  switch (pose) {
    case 'walk':
      if (gait === 'limp') return { name: 'limp', speed: 1 };
      return gait === 'normal' ? { name: 'walk', speed: 1 } : { name: 'stroll', speed: slow };
    case 'run':
      return gait === 'limp' ? { name: 'run_injured', speed: 1 } : { name: 'run', speed: 1 };
    case 'sneak':
      return { name: 'sneak_walk', speed: 0.9 };
    case 'crouch':
      return { name: 'crouch_idle', speed: 1 };
    case 'searchLow':
      return { name: 'crouch_search', speed: 1.1 };
    case 'search':
      return { name: 'search_mid', speed: 1.15 };
    case 'listen':
      return { name: 'listen_door', speed: 1 };
    case 'forceDoor':
      return { name: 'try_door', speed: 1 };
    case 'knock':
      return { name: 'knock_door', speed: 1 };
    case 'climb':
      // El merdiveni: kayıtlı tırmanma yok; durgun bekleyişin üstüne el-ayak sırası kodla işlenir (applyClimb).
      // Merdiven: basamakta yürüyüş kaydı biraz yavaş, dizler ayrıca kaldırılır.
      if (climb === 'ladderUp' || climb === 'ladderDown') return { name: 'idle_breathe', speed: 0.5 };
      return { name: gait === 'normal' ? 'walk' : 'stroll', speed: 0.78 * slow };
    case 'chat':
      return { name: phase % 3 === 2 ? 'listen' : 'talk', speed: 1 };
    case 'eat':
    case 'drink':
    case 'warm':
      return { name: 'drink', speed: pose === 'warm' ? 0.8 : 1 };
    case 'radio':
      return { name: 'phone_talk', speed: 1 };
    case 'guard':
      return { name: 'idle_look_around', speed: 0.9 };
    case 'craft':
    case 'water':
    case 'clearPanels':
    case 'garden':
      // Bu görevlerin kol/gövde fiziği durgun nefes kaydı üstüne gerçekçi biyomekanikle işlenir (applyWork)
      return { name: 'idle_breathe', speed: 0.76 * slow };
    case 'scavenge':
      return { name: 'search_mid', speed: 1.05 * slow };
    case 'cook':
    case 'treat':
      return { name: 'work_table', speed: slow };
    case 'rest':
    default: {
      const idles: ClipName[] = ['idle_breathe', 'idle', 'idle_look_around'];
      return { name: idles[phase % idles.length]!, speed: gait === 'shiver' ? 1.25 : slow };
    }
  }
}

function baseUrl(): string {
  const b = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${b.endsWith('/') ? b : `${b}/`}avatars/`;
}

let loader: GLTFLoader | null = null;
function gltfLoader(): GLTFLoader {
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

const PELVIS = 'Bip01_Pelvis';
const TOE = 'Bip01_L_Toe0';

interface AvatarSource {
  scene: THREE.Object3D;
  /** Dinlenme duruşunda kalça kemiğinin ayak parmağından yüksekliği (m). */
  hipHeight: number;
}

interface ClipSet {
  clips: Map<string, THREE.AnimationClip>;
  hipHeight: number;
}

function findByName(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!hit && o.name === name) hit = o;
  });
  return hit;
}

/** Kalça ve ayak parmağı kemiklerinin dünya konumundan kalça yüksekliği. */
function measureHip(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const pelvis = findByName(root, PELVIS);
  const toe = findByName(root, TOE);
  if (!pelvis || !toe) return 0;
  const p = pelvis.getWorldPosition(new THREE.Vector3());
  const q = toe.getWorldPosition(new THREE.Vector3());
  return p.y - q.y;
}

/**
 * Kuşatma altında yaşayan insanın giysisi: renkler soluk ve tozlu, paçalar ve ayakkabılar çamurlu,
 * dizlerde ve dirseklerde lekeler. Doku değişmez; gölgelendiriciye dünya yüksekliğine bağlı kir eklenir
 * (ayak 0 m, baş ~1,75 m). strength: sahnede 1, vitrinde daha az.
 */
export function wearShader(
  shader: { vertexShader: string; fragmentShader: string },
  strength: number,
  part: 'body' | 'head',
  grade?: MaterialGrade,
): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWearPos;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWearPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  const k = strength.toFixed(3);
  const body = part === 'body' ? '1.0' : '0.0';
  const gradeGlsl = buildGradeGlsl(part, grade);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
varying vec3 vWearPos;
float wearHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float wearNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(wearHash(i), wearHash(i + vec3(1,0,0)), f.x), mix(wearHash(i + vec3(0,1,0)), wearHash(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(wearHash(i + vec3(0,0,1)), wearHash(i + vec3(1,0,1)), f.x), mix(wearHash(i + vec3(0,1,1)), wearHash(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}`,
    )
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
{
  float k = ${k};
  float isBody = ${body};
  vec3 c = diffuseColor.rgb;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));${gradeGlsl}
  luma = dot(c, vec3(0.299, 0.587, 0.114));
  // Soluk, yıkanmamış kumaş: doygunluk düşer, renk sıcak toza kayar
  c = mix(vec3(luma), c, 1.0 - 0.34 * k);
  c *= mix(vec3(1.0), vec3(0.95, 0.91, 0.84), k);
  float n = wearNoise(vWearPos * 9.0) * 0.6 + wearNoise(vWearPos * 23.0) * 0.4;
  // Paçada ve ayakkabıda çamur (yerden ~45 cm), dizde leke
  float mud = (1.0 - smoothstep(0.02, 0.48, vWearPos.y)) * (0.55 + 0.45 * n);
  float knee = exp(-pow((vWearPos.y - 0.5) / 0.07, 2.0)) * smoothstep(0.55, 0.8, n) * 0.6;
  float dust = 0.1 + 0.16 * smoothstep(0.45, 0.85, n);
  float dirt = clamp((mud * 0.75 + knee) * isBody + dust, 0.0, 0.8) * k;
  c = mix(c, c * vec3(0.52, 0.44, 0.35) + vec3(0.035, 0.028, 0.02), dirt);
  diffuseColor.rgb = c;
}`,
    );
}

/** Saç, kirpik ve gözlük gibi yarı saydam kartlar: arkadakini kesmesin, gövdeden sonra çizilsin. */
function prepareMaterials(root: THREE.Object3D, wear = 1, grade?: MaterialGrade, gradeKey = 'base'): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.frustumCulled = false;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm.transparent) {
        m.renderOrder = 1;
        sm.alphaTest = 0.02;
        sm.depthWrite = false;
        m.castShadow = false;
        if (grade?.hairOpacityTint && /_opacity$/i.test(sm.name)) {
          sm.color.set(grade.hairOpacityTint);
        }
      }
      // Kaynak dokular parlaklık haritasından üretildi: deri ve kumaş fazla parlamasın
      if ('roughness' in sm) sm.roughness = Math.max(sm.roughness, 0.7);
      if (!sm.transparent && wear > 0 && sm.map) {
        const part = /_head$/i.test(sm.name) ? 'head' : 'body';
        const strength = part === 'head' ? wear * 0.45 : wear;
        sm.onBeforeCompile = (shader) => wearShader(shader, strength, part, grade);
        sm.customProgramCacheKey = () => `wear-${part}-${strength.toFixed(2)}-${gradeKey}`;
      }
      if (sm.map) sm.map.anisotropy = 4;
      sm.needsUpdate = true;
    }
  });
}

const sources = new Map<string, Promise<AvatarSource | null>>();
export function loadAvatarSource(def: AvatarDef, lod: AvatarLod, archetype?: ArchetypeId): Promise<AvatarSource | null> {
  const url = `${baseUrl()}${def.file}.${lod}.glb`;
  const cacheKey = `${url}|${archetype ?? ''}`;
  let p = sources.get(cacheKey);
  if (!p) {
    const grade = archetype ? CHARACTER_LIKENESS[archetype]?.grade : undefined;
    p = gltfLoader()
      .loadAsync(url)
      .then((gltf) => {
        const k = (globalThis as { __wear?: number }).__wear ?? 1;
        prepareMaterials(gltf.scene, (lod === 'low' ? 1 : 0.6) * k, grade, archetype ?? 'base');
        return { scene: gltf.scene, hipHeight: measureHip(gltf.scene) };
      })
      .catch(() => null);
    sources.set(cacheKey, p);
  }
  return p;
}

/**
 * Yürüyüş kayıtlarında kalça ileri doğru yol alır; figür yerinde yürüsün diye kalça konumunun
 * yatay kısmı ilk karede tutulur (dikey inip kalkma korunur).
 */
function holdHorizontal(track: THREE.KeyframeTrack, up: THREE.Vector3): void {
  const v = track.values;
  const first = new THREE.Vector3(v[0], v[1], v[2]);
  const firstH = first.clone().sub(up.clone().multiplyScalar(first.dot(up)));
  const cur = new THREE.Vector3();
  for (let i = 0; i + 2 < v.length; i += 3) {
    cur.set(v[i]!, v[i + 1]!, v[i + 2]!);
    const vert = up.clone().multiplyScalar(cur.dot(up));
    const out = firstH.clone().add(vert);
    v[i] = out.x;
    v[i + 1] = out.y;
    v[i + 2] = out.z;
  }
}

const clipSets = new Map<ClipSkeleton, Promise<ClipSet | null>>();
export function loadClipSet(skeleton: ClipSkeleton): Promise<ClipSet | null> {
  let p = clipSets.get(skeleton);
  if (!p) {
    p = gltfLoader()
      .loadAsync(`${baseUrl()}anims/rocketbox-anims-${skeleton}.glb`)
      .then((gltf) => {
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const pelvis = findByName(scene, PELVIS);
        // Kalçanın üst düğümünün uzayında "yukarı" yönü
        const up = new THREE.Vector3(0, 1, 0);
        if (pelvis?.parent) {
          const pq = pelvis.parent.getWorldQuaternion(new THREE.Quaternion());
          up.applyQuaternion(pq.invert()).normalize();
        }
        const clips = new Map<string, THREE.AnimationClip>();
        for (const clip of gltf.animations) {
          // Kalçadan başka kemiklerin konum izleri atılır (yalnız dönüş): her bedene oturur
          clip.tracks = clip.tracks.filter((tr) => {
            const [node, prop] = splitTrack(tr.name);
            return prop !== 'position' || node === PELVIS;
          });
          for (const tr of clip.tracks) {
            const [node, prop] = splitTrack(tr.name);
            if (node === PELVIS && prop === 'position') holdHorizontal(tr, up);
          }
          clips.set(clip.name, clip);
        }
        return { clips, hipHeight: measureHip(scene) };
      })
      .catch(() => null);
    clipSets.set(skeleton, p);
  }
  return p;
}

function splitTrack(name: string): [string, string] {
  const dot = name.lastIndexOf('.');
  return [name.slice(0, dot), name.slice(dot + 1)];
}

/** Kalça konum izini bedenin kalça yüksekliğine ölçekler (ayaklar zemine tam basar). */
function scaleClip(clip: THREE.AnimationClip, scale: number): THREE.AnimationClip {
  if (Math.abs(scale - 1) < 0.004) return clip;
  const tracks = clip.tracks.map((tr) => {
    const [node, prop] = splitTrack(tr.name);
    if (node !== PELVIS || prop !== 'position') return tr;
    const T = tr.constructor as new (n: string, t: ArrayLike<number>, v: ArrayLike<number>) => THREE.KeyframeTrack;
    return new T(tr.name, tr.times, Array.from(tr.values, (x) => x * scale));
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/**
 * Gerçekçi çekiç vuruş fiziği (0..1 döngü, saf ve sürekli):
 * 1) 0.00..0.54: Yerçekimine karşı kontrollü kaldırma (bilek hafif geriden gelir - kamçı gecikmesi)
 * 2) 0.54..0.62: Tepe noktasında kısa duraksama (hız sıfırlanır)
 * 3) 0.62..0.74: Yerçekimi + kas kuvvetiyle ivmelenen hızlı iniş (vuruş anında maksimum hız!)
 * 4) 0.74..0.88: Örsten/ahşaptan doğal elastik sekme (restitüsyon)
 * 5) 0.88..1.00: Kısa oturma ve yeni vuruşa hazırlık
 */
export function hammerProfile(u0: number): { raise: number; wrist: number; impact: number } {
  const u = u0 - Math.floor(u0);
  const smooth01 = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  if (u < 0.54) {
    const p = u / 0.54;
    const raise = smooth01(p);
    const whip = Math.pow(p, 1.35);
    return { raise, wrist: 0.95 - 1.5 * whip, impact: 0 };
  }
  if (u < 0.62) {
    const p = (u - 0.54) / 0.08;
    return { raise: 1 - 0.03 * p * p, wrist: -0.55 - 0.05 * Math.sin(p * Math.PI), impact: 0 };
  }
  if (u < 0.74) {
    const p = (u - 0.62) / 0.12;
    const accel = Math.pow(p, 2.25);
    return { raise: 0.97 * (1 - accel), wrist: -0.55 + 1.55 * Math.pow(p, 1.7), impact: p > 0.88 ? (p - 0.88) / 0.12 : 0 };
  }
  if (u < 0.88) {
    const p = (u - 0.74) / 0.14;
    const bounce = 4 * p * (1 - p);
    return { raise: 0.13 * bounce, wrist: 1.0 - 0.22 * bounce, impact: 1 - p };
  }
  const p = (u - 0.88) / 0.12;
  return { raise: 0, wrist: 1.0 - 0.05 * p, impact: 0 };
}

/**
 * Yumrukta kavranan sapın eksenleri (saf, test edilir). f: ön kol yönü (dirsekten bileğe), side: figürün
 * sağ-sol ekseni, fwd: baktığı yön, wrist: bileğin öne kırılması. Sap (Z) ön kola dik ve başparmak
 * yönünde başlar, bilek kırıldıkça ön kol doğrultusuna döner; Y (çekiç başı) sapa dik, yukarı yanda.
 */
export function fistAxes(
  f: THREE.Vector3,
  side: THREE.Vector3,
  fwd: THREE.Vector3,
  wrist: number,
): { X: THREE.Vector3; Y: THREE.Vector3; Z: THREE.Vector3 } {
  const u = f.clone().cross(side);
  if (u.lengthSq() < 1e-4) u.copy(fwd);
  u.normalize();
  const Z = u.multiplyScalar(Math.cos(wrist)).addScaledVector(f, Math.sin(wrist)).normalize();
  const Y = Z.clone().cross(side).normalize();
  const X = Y.clone().cross(Z).normalize();
  return { X, Y, Z };
}

const TMP_QA = new THREE.Quaternion();
const TMP_QB = new THREE.Quaternion();
const TMP_QC = new THREE.Quaternion();
const TMP_QD = new THREE.Quaternion();
const TMP_VA = new THREE.Vector3();
const TMP_VB = new THREE.Vector3();
const TMP_VC = new THREE.Vector3();
const TMP_VD = new THREE.Vector3();
const TMP_VF = new THREE.Vector3();
const TMP_VG = new THREE.Vector3();
const TMP_VH = new THREE.Vector3();
const TMP_VI = new THREE.Vector3();
const TMP_VJ = new THREE.Vector3();
const TMP_VK = new THREE.Vector3();
const TMP_QE = new THREE.Quaternion();
const TMP_QF = new THREE.Quaternion();
const TMP_QG = new THREE.Quaternion();
const MOUTH_TMP = new THREE.Vector3();
const MOUTH_DIR = new THREE.Vector3();
const MOUTH_AXIS = new THREE.Vector3();
const TMP_M = new THREE.Matrix4();

const HOLD_R = [Math.PI / 2, 0, Math.PI / 2];
const HOLD_L = [Math.PI / 2, 0, -Math.PI / 2];

/** Sahnedeki bir figür: kopya model, kendi karıştırıcısı ve kemikleri. */
export class AvatarInstance {
  readonly root = new THREE.Group();
  readonly model: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly handR: THREE.Object3D | null;
  readonly handL: THREE.Object3D | null;
  private readonly clips: ClipSet;
  private readonly scale: number;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  currentName = '';

  constructor(src: AvatarSource, clips: ClipSet) {
    this.model = cloneSkinned(src.scene);
    this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = clips;
    this.scale = clips.hipHeight > 0 && src.hipHeight > 0 ? src.hipHeight / clips.hipHeight : 1;
    this.handR = findByName(this.model, 'Bip01_R_Hand');
    this.handL = findByName(this.model, 'Bip01_L_Hand');
    // Eşya yuvaları: props.ts çerçevesi (parmaklar -Y, sap Z) Biped el kemiğine (parmaklar +X) çevrilir
    const g = globalThis as { __propR?: number[]; __propL?: number[]; __propOff?: number };
    const er = g.__propR ?? HOLD_R;
    const el = g.__propL ?? HOLD_L;
    const off = g.__propOff ?? 0.075;
    this.propR.rotation.set(er[0]!, er[1]!, er[2]!);
    this.propR.position.set(off, 0, 0);
    this.propL.rotation.set(el[0]!, el[1]!, el[2]!);
    this.propL.position.set(off, 0, 0);
    this.handR?.add(this.propR);
    this.handL?.add(this.propL);
  }

  readonly propR = new THREE.Group();
  readonly propL = new THREE.Group();
  private pack: THREE.Group | null = null;
  private gearNodes: THREE.Group[] = [];
  private gearKey = '';
  /**
   * Karıştırıcının (AnimationMixer) her karede güncellemediği (sabit değerli) kemik izlerinde
   * prosedürel dönüşlerin üst üste binip 360° fırıldak gibi dönmesini önleyen temiz kare yedeği.
   */
  private readonly savedQuats = new Map<THREE.Object3D, THREE.Quaternion>();

  /** Bir önceki karede kodla döndürülmüş kemikleri karıştırıcının saf duruşuna geri yükler. */
  restoreProcedural(): void {
    for (const [bone, quat] of this.savedQuats) {
      bone.quaternion.copy(quat);
    }
    this.savedQuats.clear();
    this.model.position.y = 0;
    this.wrist = null;
  }

  /**
   * Sırt çantası: yağmaya çıkan kişinin sırtında. Modelin dinlenme duruşunda gövde boyuna göre ölçülür
   * ve göğüs kemiğine bağlanır; böylece eğilip koşarken gövdeyle birlikte hareket eder.
   */
  setPack(on: boolean): void {
    if (!on) {
      if (this.pack) this.pack.visible = false;
      return;
    }
    if (!this.pack) this.pack = this.buildPack();
    if (this.pack) this.pack.visible = true;
  }

  private buildPack(): THREE.Group | null {
    this.restoreProcedural();
    const spine = this.bone('Bip01_Spine2') ?? this.bone('Bip01_Spine1') ?? this.bone('Bip01_Spine');
    const neck = this.bone('Bip01_Neck');
    const pelvis = this.bone('Bip01_Pelvis');
    const foot = this.bone('Bip01_L_Foot');
    const toe = this.bone('Bip01_L_Toe0');
    if (!spine || !neck || !pelvis) return null;
    // Ölçüm dinlenme duruşunda: o anki hareket karesi geçici olarak durdurulur
    const yaw = this.root.rotation.y;
    this.root.rotation.y = 0;
    this.mixer.stopAllAction();
    const skinned: THREE.SkinnedMesh[] = [];
    this.model.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    });
    skinned[0]?.skeleton.pose();
    this.root.updateMatrixWorld(true);
    const pS = spine.getWorldPosition(new THREE.Vector3());
    const pN = neck.getWorldPosition(new THREE.Vector3());
    const pP = pelvis.getWorldPosition(new THREE.Vector3());
    const torso = pN.distanceTo(pP);
    // Yüz yönü: ayak ucu topuğun önündedir
    const fwd = new THREE.Vector3(0, 0, 1);
    if (foot && toe) {
      const d = toe.getWorldPosition(new THREE.Vector3()).sub(foot.getWorldPosition(new THREE.Vector3()));
      d.y = 0;
      if (d.lengthSq() > 1e-8) fwd.copy(d.normalize());
    }
    const g = new THREE.Group();
    const canvas = new THREE.MeshStandardMaterial({ color: '#4a4232', roughness: 0.95 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2f2a21', roughness: 0.95 });
    const w = torso * 0.62;
    const h = torso * 0.82;
    const d = torso * 0.32;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 2, 2, 2), canvas);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, h * 0.32, d * 0.4), dark);
    pocket.position.set(0, -h * 0.22, -d * 0.62);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 0.18, d * 1.04), dark);
    flap.position.set(0, h * 0.42, 0);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.34, d * 0.34, w * 1.05, 10), dark);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, h * 0.58, 0);
    g.add(body, pocket, flap, roll);
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.11, h * 0.95, d * 0.12), dark);
      strap.position.set(sx * w * 0.3, h * 0.05, d * 0.5 + torso * 0.36);
      g.add(strap);
    }
    // Arkaya: göğüs kemiğinin arkasında, kürek kemikleri hizasında
    const back = fwd.clone().multiplyScalar(-(torso * 0.3 + d * 0.5));
    g.position.copy(pS).add(back);
    g.position.y = pP.y + torso * 0.55;
    g.lookAt(g.position.clone().add(fwd));
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    this.root.add(g);
    spine.attach(g);
    // Hareket kaldığı yerden sürer
    this.current?.play();
    this.root.rotation.y = yaw;
    return g;
  }

  private clearSimGear(): void {
    const mats = new Set<THREE.Material>();
    for (const g of this.gearNodes) {
      g.removeFromParent();
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mats.add(mm));
          else if (m.material) mats.add(m.material);
        }
      });
    }
    mats.forEach((mm) => mm.dispose());
    this.gearNodes = [];
  }

  /**
   * Sim karakter tiplemesi ve canlı durum donanımı:
   * - 10 portreye birebir uyan yüz/saç/sakal/gözlük/kasket/yaka tiplemesi (likeness.ts)
   * - 10 arketipin her birine özgü mesleki aksesuarlar (stetoskop/kol bandı, kafa feneri/telsiz,
   *   önlük, alet kemeri, hücum cepleri/apolet, basın kartı, dağcı ipi, takas çantası)
   * - Kuşanılmış zırh plakası, sırta asılı uzun silah ve yaralanma durumunda saha sargıları.
   * Yalnızca durum anahtarı değiştiğinde dinlenme duruşunda kemiklere bağlanır.
   */
  setSimGear(opts: { archetype: ArchetypeId; armor: boolean; backGun: boolean; wound: number }): void {
    const key = `${opts.archetype}|${opts.armor ? 1 : 0}|${opts.backGun ? 1 : 0}|${Math.min(2, Math.max(0, opts.wound))}`;
    if (key === this.gearKey) return;
    this.gearKey = key;
    this.clearSimGear();

    this.restoreProcedural();
    const spine2 = this.bone('Bip01_Spine2') ?? this.bone('Bip01_Spine1') ?? this.bone('Bip01_Spine');
    const spine1 = this.bone('Bip01_Spine1') ?? spine2;
    const neck = this.bone('Bip01_Neck') ?? spine2;
    const head = this.bone('Bip01_Head');
    const pelvis = this.bone('Bip01_Pelvis');
    const armL = this.bone('Bip01_L_UpperArm');
    const armR = this.bone('Bip01_R_UpperArm');
    const foreL = this.bone('Bip01_L_Forearm');
    const foot = this.bone('Bip01_L_Foot');
    const toe = this.bone('Bip01_L_Toe0');
    if (!spine2 || !pelvis) return;

    const yaw = this.root.rotation.y;
    this.root.rotation.y = 0;
    this.mixer.stopAllAction();
    const skinned: THREE.SkinnedMesh[] = [];
    this.model.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    });
    skinned[0]?.skeleton.pose();
    this.root.updateMatrixWorld(true);

    const pS2 = spine2.getWorldPosition(new THREE.Vector3());
    const pS1 = (spine1 ?? spine2).getWorldPosition(new THREE.Vector3());
    const pN = (neck ?? spine2).getWorldPosition(new THREE.Vector3());
    const pP = pelvis.getWorldPosition(new THREE.Vector3());
    const torso = Math.max(0.38, pN.distanceTo(pP));

    const fwd = new THREE.Vector3(0, 0, 1);
    if (foot && toe) {
      const d = toe.getWorldPosition(new THREE.Vector3()).sub(foot.getWorldPosition(new THREE.Vector3()));
      d.y = 0;
      if (d.lengthSq() > 1e-8) fwd.copy(d.normalize());
    }
    const leftDir = new THREE.Vector3(0, 1, 0).cross(fwd).normalize(); // +X (karakterin solu)

    const mat = (color: string, rough = 0.85, metal = 0, emissive?: string) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      if (emissive) {
        m.emissive = new THREE.Color(emissive);
        m.emissiveIntensity = 1.4;
      }
      return m;
    };

    const mountTo = (bone: THREE.Object3D, worldOrigin: THREE.Vector3, build: (g: THREE.Group) => void) => {
      const g = new THREE.Group();
      g.position.copy(worldOrigin);
      g.lookAt(worldOrigin.clone().add(fwd));
      build(g);
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      this.root.add(g);
      bone.attach(g);
      this.gearNodes.push(g);
    };

    // 0) Portre-uyumlu yüz, sakal, bıyık, gözlük, saç, kasket/kafa feneri ve yaka tiplemesi
    const likenessSpec = CHARACTER_LIKENESS[opts.archetype];
    if (head && likenessSpec) {
      const pH = head.getWorldPosition(new THREE.Vector3());
      const frame = extractFaceFrame(pH, fwd, leftDir, likenessSpec.sex, (n) => this.bone(n));
      const headLike = buildHeadLikenessGroup(opts.archetype, frame);
      if (headLike.children.length > 0) {
        mountTo(head, pH, (g) => {
          g.add(headLike);
        });
      }
    }
    if (likenessSpec) {
      const collarLike = buildCollarLikenessGroup(opts.archetype, torso);
      if (collarLike) {
        mountTo(neck ?? spine2, pN.clone(), (g) => {
          g.add(collarLike);
        });
      }
    }

    // 1) Arketip meslek imzası
    switch (opts.archetype) {
      case 'doctor': {
        // Göğüste stetoskop halkası + sol kolda kızılhaç saha kol bandı
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.24), (g) => {
          const tube = new THREE.Mesh(
            new THREE.TorusGeometry(torso * 0.16, 0.008, 6, 16, Math.PI * 1.15),
            mat('#24272b', 0.55),
          );
          tube.rotation.z = Math.PI * 0.92;
          tube.position.set(0, torso * 0.12, 0.014);
          const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 10).rotateX(Math.PI / 2), mat('#adb4bc', 0.35, 0.65));
          bell.position.set(torso * 0.07, -torso * 0.04, 0.02);
          g.add(tube, bell);
        });
        if (armL) {
          const pA = armL.getWorldPosition(new THREE.Vector3());
          mountTo(armL, pA.clone().add(new THREE.Vector3(0, -0.09, 0)), (g) => {
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.062, 12), mat('#dfd9ce', 0.85));
            const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.012), mat('#9e2a22', 0.7));
            c1.position.set(0.052, 0, 0);
            const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.036), mat('#9e2a22', 0.7));
            c2.position.set(0.052, 0, 0);
            g.add(band, c1, c2);
          });
        }
        break;
      }
      case 'engineer': {
        // Portredeki gibi sol göğüs cebinde antenli el telsizi (gözlük, kafa feneri ve parka kapüşonu likeness'tan)
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.24), (g) => {
          const radio = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.076, 0.028), mat('#26292c', 0.55, 0.2));
          radio.position.set(0.078, 0.015, 0.012);
          const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), mat('#4b4f54', 0.45, 0.4));
          knob.position.set(0.09, 0.058, 0.012);
          const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.004, 0.125, 6), mat('#181a1b', 0.45, 0.35));
          ant.position.set(0.066, 0.112, 0.012);
          g.add(radio, knob, ant);
        });
        break;
      }
      case 'cook': {
        // Gövdeye oturan kavisli keten mutfak önlüğü + omuz askıları + dikişli ön cep
        mountTo(spine1 ?? spine2, pS1.clone().addScaledVector(fwd, torso * 0.23), (g) => {
          const apronMat = mat('#988c7a', 0.93);
          apronMat.side = THREE.DoubleSide;
          const apron = new THREE.Mesh(
            new THREE.CylinderGeometry(torso * 0.36, torso * 0.41, torso * 0.72, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
            apronMat,
          );
          apron.position.set(0, -torso * 0.14, -torso * 0.34);
          const pocket = new THREE.Mesh(new THREE.BoxGeometry(torso * 0.27, torso * 0.16, 0.016), mat('#807566', 0.94));
          pocket.position.set(0, -torso * 0.22, 0.02);
          g.add(apron, pocket);
          for (const sx of [-1, 1]) {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.024, torso * 0.32, 0.01), mat('#807566', 0.94));
            strap.position.set(sx * 0.088, torso * 0.22, -0.018);
            strap.rotation.x = 0.22;
            g.add(strap);
          }
        });
        break;
      }
      case 'veteran': {
        // Haki taktik hücum cepleri + portredeki düğmeli omuz apoletleri
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.25), (g) => {
          for (const sx of [-1, 1]) {
            const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.034), mat('#464e3d', 0.88));
            pouch.position.set(sx * 0.075, -0.05, 0);
            g.add(pouch);
          }
        });
        mountTo(spine2, pS2.clone().add(new THREE.Vector3(0, torso * 0.26, 0)), (g) => {
          for (const sx of [-1, 1]) {
            const ep = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.012, 0.042), mat('#3e4636', 0.9));
            ep.position.set(sx * 0.145, 0.02, 0);
            ep.rotation.z = sx * -0.18;
            const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8), mat('#8e7f5a', 0.4, 0.65));
            btn.position.set(sx * 0.118, 0.032, 0);
            g.add(ep, btn);
          }
        });
        break;
      }
      case 'mechanic': {
        // Belde deri alet kemeri, metal İngiliz anahtarı ve yağ bezi
        mountTo(pelvis, pP.clone(), (g) => {
          const belt = new THREE.Mesh(new THREE.CylinderGeometry(torso * 0.34, torso * 0.34, 0.042, 14), mat('#3d2c1e', 0.82));
          belt.position.set(0, 0.03, 0);
          const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.024), mat('#85898e', 0.38, 0.72));
          wrench.position.set(-torso * 0.34, -0.03, 0.02);
          const rag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.11, 0.045), mat('#8c352b', 0.92));
          rag.position.set(torso * 0.33, -0.03, 0.03);
          rag.rotation.z = 0.18;
          g.add(belt, wrench, rag);
        });
        break;
      }
      case 'journalist': {
        // Göğüste mavi PRESS basın kartı, not defteri ve tokalı çapraz muhabir çantası askısı
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.25), (g) => {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.028, torso * 0.74, 0.016), mat('#3b2e24', 0.85));
          strap.rotation.z = 0.56;
          const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.02), mat('#8b8d90', 0.38, 0.68));
          clasp.position.set(-0.045, 0.075, 0.004);
          clasp.rotation.z = 0.56;
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.01), mat('#d3cab8', 0.82));
          pad.position.set(0.074, 0.035, 0.01);
          const badge = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.008), mat('#2d5a88', 0.55));
          badge.position.set(0.074, 0.052, 0.016);
          g.add(strap, clasp, pad, badge);
        });
        break;
      }
      case 'merchant': {
        // Portredeki çapraz tokalı deri çanta kayışı + kalçada deri takas çantası (kasket, sakal ve atkı likeness'tan)
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.25), (g) => {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.034, torso * 0.78, 0.016), mat('#3f2c1f', 0.82));
          strap.rotation.z = -0.58;
          const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.022), mat('#8d7c60', 0.38, 0.68));
          buckle.position.set(0.035, -0.025, 0.006);
          buckle.rotation.z = -0.58;
          g.add(strap, buckle);
        });
        mountTo(pelvis, pP.clone().addScaledVector(leftDir, torso * 0.34), (g) => {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.17, 0.19), mat('#4b3626', 0.82));
          bag.position.set(0, -0.04, 0);
          g.add(bag);
        });
        break;
      }
      case 'athlete': {
        // Kalçada sarılı dağcı ipi + portredeki çift spor kol şeritleri
        mountTo(pelvis, pP.clone().addScaledVector(leftDir, -torso * 0.34), (g) => {
          const rope = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 7, 14), mat('#b8743b', 0.88));
          rope.rotation.y = Math.PI / 2;
          rope.position.set(0, -0.03, -0.02);
          g.add(rope);
        });
        for (const [arm, sx] of [
          [armL, 1],
          [armR, -1],
        ] as const) {
          if (!arm) continue;
          const pA = arm.getWorldPosition(new THREE.Vector3());
          mountTo(arm, pA.clone().add(new THREE.Vector3(0, -0.1, 0)), (g) => {
            for (const dz of [-0.014, 0.014]) {
              const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.01), mat('#9e9c94', 0.88));
              stripe.position.set(sx * 0.056, 0, dz);
              g.add(stripe);
            }
          });
        }
        break;
      }
      case 'student': {
        // Çapraz kanvas defter/numune çantası askısı + portredeki sol kol yaması
        mountTo(spine2, pS2.clone().addScaledVector(fwd, torso * 0.24), (g) => {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.026, torso * 0.7, 0.016), mat('#565246', 0.9));
          strap.rotation.z = -0.54;
          g.add(strap);
        });
        if (armL) {
          const pA = armL.getWorldPosition(new THREE.Vector3());
          mountTo(armL, pA.clone().add(new THREE.Vector3(0, -0.1, 0)), (g) => {
            const patch = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.054, 0.048), mat('#6e6250', 0.94));
            patch.position.set(0.048, 0, 0);
            g.add(patch);
          });
        }
        break;
      }
      case 'retiree': {
        // Hasan'ın ak sakalı, gümüş saçı, kalın örgü şal yakası ve ekose atkısı likeness katmanından kurulur
        break;
      }
    }

    // 2) Kuşanılmış zırh yeleği (armorVest / riotGear)
    if (opts.armor) {
      mountTo(spine2, pS2.clone(), (g) => {
        const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(torso * 0.5, torso * 0.44, 0.035), mat('#24272b', 0.65, 0.2));
        frontPlate.position.set(0, 0, torso * 0.23);
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(torso * 0.48, torso * 0.42, 0.03), mat('#24272b', 0.65, 0.2));
        backPlate.position.set(0, 0, -torso * 0.21);
        g.add(frontPlate, backPlate);
      });
    }

    // 3) Sırtta çapraz uzun silah (elde taşınmadığı anlarda)
    if (opts.backGun) {
      mountTo(spine2, pS2.clone().addScaledVector(fwd, -torso * 0.26), (g) => {
        const rifle = new THREE.Group();
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.26, 0.052), mat('#4b3524', 0.72));
        stock.position.set(0, -0.2, 0);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.048), mat('#2b2a28', 0.5, 0.45));
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.44, 8), mat('#222120', 0.4, 0.6));
        barrel.position.set(0, 0.3, 0);
        rifle.add(stock, body, barrel);
        rifle.rotation.z = 0.46;
        rifle.position.set(0.04, 0.05, -0.03);
        g.add(rifle);
      });
    }

    // 4) Canlı yaralanma sargıları (sığınakta ve sinematikte yaralı sim hemen seçilir)
    if (opts.wound >= 1 && foreL) {
      const pF = foreL.getWorldPosition(new THREE.Vector3());
      mountTo(foreL, pF.clone().add(new THREE.Vector3(0, -0.09, 0)), (g) => {
        const gauze = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.041, 0.085, 12), mat('#ded6c6', 0.92));
        const stain = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.014), mat('#7d2620', 0.88));
        stain.position.set(0.038, 0, 0.01);
        g.add(gauze, stain);
      });
    }
    if (opts.wound >= 2 && head) {
      const pH = head.getWorldPosition(new THREE.Vector3());
      mountTo(head, pH.clone().add(new THREE.Vector3(0, 0.115, 0)), (g) => {
        const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.105, 0.038, 16), mat('#dfd7c8', 0.92));
        wrap.rotation.z = 0.08;
        const spot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.01), mat('#822720', 0.88));
        spot.position.set(-0.045, 0, 0.103);
        g.add(wrap, spot);
      });
    }

    this.current?.play();
    this.root.rotation.y = yaw;
  }

  /** Hareketi yumuşak geçişle değiştirir; aynı hareketse yalnız hızını ayarlar. */
  play(choice: ClipChoice, fade = 0.45, phase = 0): void {
    let action = this.actions.get(choice.name);
    if (!action) {
      const clip = this.clips.clips.get(choice.name) ?? this.clips.clips.get('idle');
      if (!clip) return;
      action = this.mixer.clipAction(scaleClip(clip, this.scale));
      action.setLoop(THREE.LoopRepeat, Infinity);
      this.actions.set(choice.name, action);
    }
    action.timeScale = choice.speed;
    if (action === this.current) return;
    action.reset();
    action.time = phase % Math.max(0.01, action.getClip().duration);
    action.enabled = true;
    action.setEffectiveWeight(1);
    if (this.current && fade > 0) action.crossFadeFrom(this.current, fade, true);
    else this.current?.stop();
    action.play();
    this.current = action;
    this.currentName = choice.name;
  }

  update(dt: number): void {
    this.restoreProcedural();
    this.mixer.update(dt);
  }

  private bones: Record<string, THREE.Object3D | null> | null = null;
  private bone(name: string): THREE.Object3D | null {
    this.bones ??= {};
    if (!(name in this.bones)) this.bones[name] = findByName(this.model, name);
    return this.bones[name]!;
  }

  /** Kemiği dünya ekseni etrafında döndürür (önce saf karıştırıcı kuaterniyonunu yedekler, birikim yapmaz). */
  private turn(name: string, axis: THREE.Vector3, angle: number): void {
    const b = this.bone(name);
    if (!b?.parent) return;
    if (!this.savedQuats.has(b)) {
      this.savedQuats.set(b, b.quaternion.clone());
    }
    if (Math.abs(angle) < 1e-4) return;
    const qw = b.getWorldQuaternion(TMP_QA);
    const qp = b.parent.getWorldQuaternion(TMP_QB);
    TMP_QC.setFromAxisAngle(axis, angle).multiply(qw);
    b.quaternion.copy(qp.invert().multiply(TMP_QC));
  }

  /** Bacak öne mi (+) arkada mı (−): uyluktan baldıra yönün figürün baktığı yöne izdüşümü. */
  private legForward(side: 'L' | 'R', fwd: THREE.Vector3): number {
    const th = this.bone(`Bip01_${side}_Thigh`);
    const ca = this.bone(`Bip01_${side}_Calf`);
    if (!th || !ca) return 0;
    const a = th.getWorldPosition(TMP_VA);
    const b = ca.getWorldPosition(TMP_VB);
    return b.sub(a).normalize().dot(fwd);
  }

  /**
   * Görev ve yorgunluk/soğuk biyomekaniği (anatomik eklem sınırları içinde, birikimsiz):
   * - craft: yerçekimi ivmeli çekiç vuruşu ve elastik örs sekmesi; dirsek fizyolojik sınırı aşmaz.
   * - clearPanels: iki elle koordineli süpürme ve gövde rotasyonu.
   * - water: sağ elde 20L ağır su bidonu taşırken gövdenin sola denge yatışı ve sol kol açıklığı.
   * - garden: hafif diz kırıp öne eğilerek sulama kabını yatırma.
   * - gait (slouch / shiver / limp): üşüme titremesi, yorgun kamburluk ve yaralı bacak yük aktarma.
   */
  applyWork(pose: ActorPose, t: number, gait: ActorGait = 'normal', archetype?: ArchetypeId): void {
    this.wrist = null;
    this.root.updateMatrixWorld(true);
    const rq = this.root.getWorldQuaternion(TMP_QD);
    const side = TMP_VC.set(1, 0, 0).applyQuaternion(rq).normalize();
    const fwd = TMP_VD.set(0, 0, 1).applyQuaternion(rq).normalize();
    const up = TMP_VI.set(0, 1, 0);

    if (pose === 'craft') {
      const { raise, wrist, impact } = hammerProfile(t * 0.96);
      this.turn('Bip01_Spine', side, 0.17 + 0.05 * (1 - raise) + 0.03 * impact);
      this.turn('Bip01_Head', side, 0.32 + 0.04 * (1 - raise));
      // Sağ kol: omuz en çok ~52° kalkar, dirsek ~80° bükülür (başın arkasına veya 360° dönmez)
      this.turn('Bip01_R_UpperArm', side, -(0.24 + 0.66 * raise));
      this.turn('Bip01_R_Forearm', side, -(0.46 + 0.54 * raise));
      // Sol el: tezgâhtaki iş parçasını sabitler
      this.turn('Bip01_L_UpperArm', side, -0.44);
      this.turn('Bip01_L_UpperArm', fwd, -0.16);
      this.turn('Bip01_L_Forearm', side, -0.74 - 0.04 * impact);
      this.wrist = wrist;
    } else if (pose === 'clearPanels') {
      const s = Math.sin(t * 2.4);
      this.turn('Bip01_Spine', side, 0.24);
      this.turn('Bip01_Spine1', up, 0.19 * s);
      this.turn('Bip01_Head', side, 0.28);
      this.turn('Bip01_Head', up, 0.1 * s);
      this.turn('Bip01_R_UpperArm', side, -0.56 + 0.22 * s);
      this.turn('Bip01_R_Forearm', side, -0.52);
      this.turn('Bip01_L_UpperArm', side, -0.78 + 0.24 * s);
      this.turn('Bip01_L_UpperArm', fwd, -0.34);
      this.turn('Bip01_L_Forearm', side, -0.48);
    } else if (pose === 'water') {
      // Sağ elde ~20 kg su bidonu: gövde sola (-fwd açısı +X'e yatırır) dengelenir, sol kol açılır
      const heave = Math.sin(t * 1.7);
      this.turn('Bip01_Spine', fwd, -0.09);
      this.turn('Bip01_Spine', side, 0.05);
      this.turn('Bip01_Head', fwd, 0.05);
      this.turn('Bip01_R_UpperArm', fwd, -0.1);
      this.turn('Bip01_R_UpperArm', side, -0.06 + 0.03 * heave);
      this.turn('Bip01_R_Forearm', side, -0.14);
      this.turn('Bip01_L_UpperArm', fwd, 0.26 + 0.03 * heave);
      this.turn('Bip01_L_Forearm', side, -0.22);
    } else if (pose === 'garden') {
      const pour = Math.max(0, Math.sin(t * 0.9));
      const tip = pour * pour;
      this.turn('Bip01_L_Thigh', side, -0.2);
      this.turn('Bip01_L_Calf', side, 0.38);
      this.turn('Bip01_R_Thigh', side, -0.24);
      this.turn('Bip01_R_Calf', side, 0.44);
      this.model.position.y = -0.038;
      this.turn('Bip01_Spine', side, 0.25 + 0.05 * tip);
      this.turn('Bip01_Head', side, 0.28);
      this.turn('Bip01_R_UpperArm', side, -0.62 - 0.08 * tip);
      this.turn('Bip01_R_Forearm', side, -0.44 + 0.1 * tip);
      this.turn('Bip01_L_UpperArm', side, -0.22);
      this.turn('Bip01_L_Forearm', side, -0.45);
    } else if (
      pose === 'chat' ||
      pose === 'warm' ||
      pose === 'rest' ||
      pose === 'guard' ||
      pose === 'radio' ||
      pose === 'cook'
    ) {
      // Doğal mikro bakış ve dikkat salınımı: sinematiklerde ve sığınakta figürler mekanik döngü yerine canlı görünür
      const tempo = archetype === 'retiree' ? 0.72 : archetype === 'veteran' || archetype === 'athlete' ? 1.12 : 1;
      const amp = pose === 'guard' || archetype === 'veteran' || archetype === 'journalist' ? 0.115 : 0.075;
      const gazeYaw = amp * Math.sin(t * 0.67 * tempo) + 0.035 * Math.sin(t * 1.53 * tempo + 0.8);
      const gazePitch = 0.035 * Math.sin(t * 0.51 * tempo + 1.4);
      this.turn('Bip01_Neck', up, gazeYaw * 0.4);
      this.turn('Bip01_Head', up, gazeYaw * 0.6);
      this.turn('Bip01_Head', side, gazePitch);
    }

    // Arketip beden dili ve mizaç postürü (tırmanma dışında tüm duruşlara ince karakteristik duruş katar)
    if (pose !== 'climb') {
      if (archetype === 'veteran') {
        // Askerî dik duruş ve açık göğüs
        this.turn('Bip01_Spine1', side, -0.045);
      } else if (archetype === 'retiree') {
        // Yaşa uygun hafif omurga eğimi
        this.turn('Bip01_Spine', side, 0.08);
        this.turn('Bip01_Head', side, 0.035);
      } else if (archetype === 'student') {
        // Genç, temkinli hafif içe çekik duruş
        this.turn('Bip01_Spine1', side, 0.035);
        this.turn('Bip01_Head', side, 0.03);
      } else if (archetype === 'doctor' || archetype === 'engineer') {
        // Odaklı, gözlemci hafif baş eğimi
        this.turn('Bip01_Head', fwd, 0.032);
      }
    }

    // Yorgunluk, soğuk titremesi ve yaralı duruş katmanı
    if (pose !== 'climb' && pose !== 'walk' && pose !== 'run') {
      if (gait === 'slouch') {
        this.turn('Bip01_Spine', side, 0.11);
        this.turn('Bip01_Head', side, 0.08);
      } else if (gait === 'limp') {
        this.turn('Bip01_Spine', fwd, -0.05);
      }
    }
    if (gait === 'shiver' && pose !== 'climb') {
      const burst = Math.pow(Math.max(0, Math.sin(t * 1.15)), 4);
      const tr = burst * (Math.sin(t * 43) * 0.016 + Math.sin(t * 31) * 0.01);
      this.turn('Bip01_Spine', side, 0.06);
      if (Math.abs(tr) > 1e-4) {
        this.turn('Bip01_Spine1', up, tr);
        this.turn('Bip01_Head', up, tr * 0.65);
      }
    }
  }

  /** Bu karede çekicin bilek açısı (applyWork verir). */
  private wrist: number | null = null;

  private holdBase(g: THREE.Group, er: number[], off: number): void {
    g.rotation.set(er[0]!, er[1]!, er[2]!);
    g.position.set(off, 0, 0);
    g.scale.setScalar(1);
  }

  /**
   * Eşyaları dünyada gerçekçi tutar (el kemiğinin kayıttaki dönüşünden bağımsız):
   * bardak ve şişe dik (ağza gelince eğilir), sap yumrukta ön kola dik, süpürge yere basar.
   */
  orientProps(props: PropSet | null, t: number, pose?: ActorPose): void {
    const hands: [THREE.Group, THREE.Object3D | null, PropMode, 'R' | 'L'][] = props
      ? [
          [this.propR, this.handR, props.rightMode, 'R'],
          [this.propL, this.handL, props.leftMode, 'L'],
        ]
      : [];
    const g = globalThis as { __propR?: number[]; __propL?: number[]; __propOff?: number };
    if (!props) return;
    this.root.updateMatrixWorld(true);
    const rq = this.root.getWorldQuaternion(TMP_QD);
    const yawQ = TMP_QE.copy(rq);
    const side = TMP_VC.set(1, 0, 0).applyQuaternion(rq).normalize();
    const fwd = TMP_VD.set(0, 0, 1).applyQuaternion(rq).normalize();
    for (const [grp, hand, mode, s] of hands) {
      if (!hand) continue;
      if (mode.kind === 'hand') {
        this.holdBase(grp, s === 'R' ? (g.__propR ?? HOLD_R) : (g.__propL ?? HOLD_L), g.__propOff ?? 0.075);
        continue;
      }
      const fore = this.bone(`Bip01_${s}_Forearm`);
      const H = hand.getWorldPosition(TMP_VA);
      const F = fore ? fore.getWorldPosition(TMP_VB) : TMP_VB.copy(H).add(TMP_VF.set(0, 0.25, 0));
      const f = TMP_VF.copy(H).sub(F).normalize();
      // Avuç ortası: bilekten ~7 cm parmaklara doğru
      const P = TMP_VG.copy(H).addScaledVector(f, 0.07);
      const Q = TMP_QF;
      let len = 0;
      if (mode.kind === 'upright') {
        Q.copy(yawQ);
        // Sağ el figürün -X yanında: dışa doğru kaydır
        if (mode.out) P.addScaledVector(side, s === 'R' ? -mode.out : mode.out);
        let tilt = 0;
        if (mode.tilt === 'mouth') {
          const head = this.bone('Bip01_Head');
          if (head) {
            const hd = head.getWorldPosition(TMP_VH);
            const k = THREE.MathUtils.smoothstep(P.y, hd.y - 0.34, hd.y - 0.1);
            if (k > 0) {
              // Ağzı, kabın o anki yerinden ağza doğru eğ. Eskiden hep figürün yan ekseni etrafında
              // dönüyordu: el ağza yandan gelince bardak ağza değil öne-yana devrilip yamuk duruyordu.
              const mouth = MOUTH_TMP.copy(hd).addScaledVector(fwd, 0.1);
              mouth.y -= 0.06;
              const toMouth = MOUTH_DIR.copy(mouth).sub(P);
              toMouth.y = 0;
              if (toMouth.lengthSq() < 1e-6) toMouth.copy(fwd);
              toMouth.normalize();
              const axis = MOUTH_AXIS.set(0, 1, 0).cross(toMouth).normalize();
              Q.premultiply(TMP_QG.setFromAxisAngle(axis, 1.2 * k));
            }
          }
        } else if (mode.tilt === 'pour') {
          const w = Math.max(0, Math.sin(t * 0.9));
          tilt = 0.6 * w * w;
        }
        if (tilt) Q.premultiply(TMP_QG.setFromAxisAngle(side, tilt));
      } else if (mode.kind === 'fist') {
        const { X, Y, Z } = fistAxes(f, side, fwd, this.wrist ?? mode.wrist);
        Q.setFromRotationMatrix(TMP_M.makeBasis(X, Y, Z));
      } else {
        // Süpürge: elden figürün ~60 cm önündeki yere (panel temizlerken fırça yatayda kar süpürür)
        const sweep = pose === 'clearPanels' ? 0.24 * Math.sin(t * 2.4) : 0;
        const root = this.root.getWorldPosition(TMP_VH);
        const G = root.addScaledVector(fwd, 0.62).addScaledVector(side, (s === 'R' ? 0.08 : -0.08) + sweep);
        G.y = 0.035;
        const d = G.sub(P);
        len = d.length();
        const Z = d.normalize();
        const Y = TMP_VI.copy(Z).cross(side).normalize();
        const X = TMP_VJ.copy(Y).cross(Z).normalize();
        Q.setFromRotationMatrix(TMP_M.makeBasis(X, Y, Z));
      }
      // Dünya konum/yönünü elin yerel uzayına çevir
      hand.updateWorldMatrix(true, false);
      const hq = hand.getWorldQuaternion(TMP_QB);
      const hs = hand.getWorldScale(TMP_VK);
      grp.position.copy(hand.worldToLocal(P.clone()));
      grp.quaternion.copy(hq.invert().multiply(Q));
      grp.scale.set(1 / (hs.x || 1), 1 / (hs.y || 1), 1 / (hs.z || 1));
      if (mode.kind === 'broom') {
        const item = s === 'R' ? props.right : props.left;
        const handle = item?.getObjectByName('broomHandle');
        const headObj = item?.getObjectByName('broomHead');
        if (handle) {
          handle.scale.set(1, 1, len + 0.28);
          handle.position.set(0, 0, (len - 0.28) / 2);
        }
        if (headObj) {
          headObj.position.set(0, 0, len);
          // Fırça yere yatay: dünyada yalnız figürün yönü
          headObj.quaternion.copy(TMP_QC.copy(Q).invert().multiply(yawQ));
        }
      }
    }
  }

  /**
   * Kat geçişi hareketi (saf kemik dönüşleri, her karede kayıt duruşunun üstüne):
   * - El merdiveni: yüzü basamaklara dönük; sol kol sağ bacakla, sağ kol sol bacakla birlikte uzanır
   *   (gerçek tırmanıştaki çapraz sıra), eller basamağı kavrar, baş yukarı bakar, gövde hafif öne.
   * - Merdiven: çıkarken öndeki diz yüksek kalkar ve gövde öne eğilir; inerken arkadaki destek
   *   dizi bükülür, gövde dik kalır.
   */
  applyClimb(kind: ClimbKind | null, t: number): void {
    this.model.position.y = 0;
    if (!kind) return;
    this.root.updateMatrixWorld(true);
    const rq = this.root.getWorldQuaternion(TMP_QD);
    const side = TMP_VC.set(1, 0, 0).applyQuaternion(rq).normalize();
    const fwd = TMP_VD.set(0, 0, 1).applyQuaternion(rq).normalize();
    if (kind === 'ladderUp' || kind === 'ladderDown') {
      const dir = kind === 'ladderUp' ? 1 : -1;
      // Bir tam döngü (iki el, iki ayak) ~1,9 sn; iniş biraz daha yavaş
      const p = (t * dir) / (kind === 'ladderUp' ? 1.9 : 2.2);
      this.turn('Bip01_Spine', side, 0.1);
      this.turn('Bip01_Head', side, -0.32);
      for (const s of ['L', 'R'] as const) {
        const ph = Math.PI * 2 * (p + (s === 'L' ? 0 : 0.5));
        const leg = 0.5 + 0.5 * Math.sin(ph);
        // Çapraz: karşı kol bacakla aynı anda yukarı uzanır
        const arm = 0.5 + 0.5 * Math.sin(ph + Math.PI);
        this.turn(`Bip01_${s}_UpperArm`, side, -(2.3 + 0.55 * arm));
        this.turn(`Bip01_${s}_Forearm`, side, -(0.95 - 0.6 * arm));
        this.turn(`Bip01_${s}_Hand`, side, 0.35);
        this.turn(`Bip01_${s}_Thigh`, side, -(0.35 + 1.05 * leg));
        this.turn(`Bip01_${s}_Calf`, side, 0.45 + 1.35 * leg);
        this.turn(`Bip01_${s}_Foot`, side, -0.25 * leg);
      }
      // Her basamakta gövde bir kalkar bir oturur
      this.model.position.y = 0.035 * Math.sin(Math.PI * 4 * p);
      return;
    }
    const upStairs = kind === 'stairsUp';
    this.turn('Bip01_Spine', side, upStairs ? 0.16 : -0.03);
    this.turn('Bip01_Head', side, upStairs ? -0.06 : 0.22);
    for (const s of ['L', 'R'] as const) {
      const f = this.legForward(s, fwd);
      if (upStairs) {
        const lift = THREE.MathUtils.clamp(f * 3.2, 0, 1);
        this.turn(`Bip01_${s}_Thigh`, side, -0.62 * lift);
        this.turn(`Bip01_${s}_Calf`, side, 0.85 * lift);
        this.turn(`Bip01_${s}_Foot`, side, -0.2 * lift);
      } else {
        const back = THREE.MathUtils.clamp(-f * 3.2, 0, 1);
        const lead = THREE.MathUtils.clamp(f * 3.2, 0, 1);
        this.turn(`Bip01_${s}_Thigh`, side, -0.22 * back);
        this.turn(`Bip01_${s}_Calf`, side, 0.62 * back);
        this.turn(`Bip01_${s}_Foot`, side, 0.18 * lead);
      }
    }
  }

  dispose(): void {
    this.clearSimGear();
    this.pack?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.root.removeFromParent();
  }
}

/** Arketip için örnek kurar (model ve hareketler yüklenince). */
export async function createAvatar(archetype: ArchetypeId, lod: AvatarLod): Promise<AvatarInstance | null> {
  const def = AVATAR_OF[archetype];
  if (!def) return null;
  const [src, clips] = await Promise.all([loadAvatarSource(def, lod, archetype), loadClipSet(def.skeleton)]);
  if (!src || !clips) return null;
  return new AvatarInstance(src, clips);
}
