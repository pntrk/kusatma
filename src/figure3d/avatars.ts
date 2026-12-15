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

export type ClipSkeleton = 'female' | 'male';
export type AvatarLod = 'low' | 'mid';

export interface AvatarDef {
  /** Rocketbox dosya adı (uzantısız). */
  file: string;
  skeleton: ClipSkeleton;
}

/** Arketip → gerçek kişi modeli (cinsiyet portre ve kurallarla aynı). */
export const AVATAR_OF: Record<ArchetypeId, AvatarDef> = {
  doctor: { file: 'Medical_Female_02', skeleton: 'female' },
  mechanic: { file: 'Delivery_Male_01', skeleton: 'male' },
  cook: { file: 'Female_Adult_11', skeleton: 'female' },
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
  | 'knock_door';

export interface ClipChoice {
  name: ClipName;
  /** Oynatma hızı (yorgun, topal yürüyüş daha yavaş). */
  speed: number;
}

/**
 * Bir pozun hangi gerçek hareket kaydıyla oynatılacağı (saf, test edilir).
 * Dinlenme ve nöbette bekleyiş türleri zamanla değişir; böylece figür canlı kalır.
 */
export function clipForPose(pose: ActorPose, gait: ActorGait, t: number, seed: number): ClipChoice {
  const slow = gait === 'limp' || gait === 'slouch' ? 0.82 : 1;
  const phase = Math.floor((t + seed * 7) / 13);
  switch (pose) {
    case 'walk':
      return gait === 'normal' ? { name: 'walk', speed: 1 } : { name: 'stroll', speed: slow };
    case 'climb':
      return { name: 'walk', speed: 0.85 };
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
    case 'cook':
    case 'treat':
    case 'garden':
    case 'water':
    case 'clearPanels':
    case 'scavenge':
      return { name: 'work_table', speed: pose === 'scavenge' ? 1.15 : 1 };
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

/** Saç, kirpik ve gözlük gibi yarı saydam kartlar: arkadakini kesmesin, gövdeden sonra çizilsin. */
function prepareMaterials(root: THREE.Object3D): void {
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
      }
      // Kaynak dokular parlaklık haritasından üretildi: deri ve kumaş fazla parlamasın
      if ('roughness' in sm) sm.roughness = Math.max(sm.roughness, 0.62);
      if (sm.map) sm.map.anisotropy = 4;
      sm.needsUpdate = true;
    }
  });
}

const sources = new Map<string, Promise<AvatarSource | null>>();
export function loadAvatarSource(def: AvatarDef, lod: AvatarLod): Promise<AvatarSource | null> {
  const url = `${baseUrl()}${def.file}.${lod}.glb`;
  let p = sources.get(url);
  if (!p) {
    p = gltfLoader()
      .loadAsync(url)
      .then((gltf) => {
        prepareMaterials(gltf.scene);
        return { scene: gltf.scene, hipHeight: measureHip(gltf.scene) };
      })
      .catch(() => null);
    sources.set(url, p);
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
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.root.removeFromParent();
  }
}

/** Arketip için örnek kurar (model ve hareketler yüklenince). */
export async function createAvatar(archetype: ArchetypeId, lod: AvatarLod): Promise<AvatarInstance | null> {
  const def = AVATAR_OF[archetype];
  if (!def) return null;
  const [src, clips] = await Promise.all([loadAvatarSource(def, lod), loadClipSet(def.skeleton)]);
  if (!src || !clips) return null;
  return new AvatarInstance(src, clips);
}
