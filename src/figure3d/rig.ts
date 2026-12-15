// 3B figür iskeleti: kodla üretilen, eklemli, gerçek oranlı insan modeli.
// Birimler metre; Y yukarı, figür +Z'ye (kameraya) bakar. Her eklem bir Object3D'dir:
// kalça → omurga → göğüs → boyun → baş, omuz → dirsek → bilek, kalça eklemi → diz → ayak bileği.
// Ölçüler yetişkin antropometrisine dayanır (omuz ~%82, kalça eklemi ~%53 boy; giysi payı dahil).
// Giysi, saç ve aksesuarlar arketipin FigureLook'undan (portreyle aynı kişi) kurulur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FigureLook } from '../components/SurvivorFigure';

export interface RigOptions {
  look: FigureLook;
  winter: boolean;
  pack: boolean;
  /** Uzun namlulu silah (tüfek, av tüfeği, arbalet) sırtta. */
  longGun: boolean;
  armor: boolean;
  wound: number;
  ill: boolean;
}

export interface Limb {
  root: THREE.Object3D;
  mid: THREE.Object3D;
  end: THREE.Object3D;
}

export interface Rig {
  group: THREE.Group;
  /** Zeminde duran kök: yön (yaw) burada. */
  yaw: THREE.Object3D;
  hips: THREE.Object3D;
  spine: THREE.Object3D;
  chest: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  handL: THREE.Object3D;
  handR: THREE.Object3D;
  /** Göğüs ölçeği (nefes). */
  breath: THREE.Object3D;
  /** Ceket/önlük eteğinin sol ve sağ yarısı: her biri kendi uyluğunu izler. */
  skirtL: THREE.Object3D | null;
  skirtR: THREE.Object3D | null;
  /** Sırttaki uzun silah (nöbette ele alınınca gizlenir). */
  backGun: THREE.Object3D | null;
  /** Ellerdeki eşya yuvaları (poz değişince içi değişir). */
  propR: THREE.Group;
  propL: THREE.Group;
  /** Boy (m) ve kalça yüksekliği: animasyon bunları kullanır. */
  height: number;
  hipY: number;
  thighLen: number;
  shinLen: number;
  ankleY: number;
  dispose: () => void;
}

function shade(hex: string, k: number): THREE.Color {
  const c = new THREE.Color(hex);
  if (k < 0) c.multiplyScalar(1 + k);
  else c.lerp(new THREE.Color(1, 1, 1), k);
  return c;
}

/** Kumaş için ince, tekrar eden doku (dokuma + hafif leke). Tüm figürler paylaşır. */
let fabricTex: THREE.Texture | null = null;
function fabricTexture(): THREE.Texture | null {
  if (fabricTex) return fabricTex;
  if (typeof document === 'undefined') return null;
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  const g = cv.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(s, s);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const weave = (x + y) % 4 < 2 ? 5 : -5;
      const v = 236 + weave + (rnd() - 0.5) * 14;
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v));
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  fabricTex = t;
  return t;
}

/**
 * Kumaş kabartısı: dökümlü giysinin dikey kıvrımları + hafif çapraz buruşukluk.
 * Lathe (dönel) yüzeylerde u çevre, v boy yönüdür: kıvrımlar u'ya göre değişir, böylece
 * kumaş yerçekimiyle aşağı doğru dökülür (yatay "kat kat" bantlar oluşmaz).
 */
let fabricNormal: THREE.Texture | null = null;
function fabricNormalMap(): THREE.Texture | null {
  if (fabricNormal) return fabricNormal;
  if (typeof document === 'undefined') return null;
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  const g = cv.getContext('2d');
  if (!g) return null;
  const hgt = new Float32Array(s * s);
  const TAU = Math.PI * 2;
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const grain = Float32Array.from({ length: s * s }, () => rnd() - 0.5);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s;
      const v = y / s;
      // Dikey döküm kıvrımları (yavaşça kıvrılarak aşağı iner)
      const drape =
        Math.sin(TAU * (u * 5 + 0.18 * Math.sin(TAU * v))) * 0.55 +
        Math.sin(TAU * (u * 9 - v) + 1.7) * 0.3 +
        Math.sin(TAU * (u * 14 + v * 2) + 0.6) * 0.12;
      // Eklem ve bel çevresindeki ince çapraz buruşukluk
      const crease = Math.sin(TAU * (u * 3 + v * 4) + 2.2) * 0.1 + Math.sin(TAU * (u * -4 + v * 6) + 0.9) * 0.06;
      hgt[y * s + x] = Math.sign(drape) * Math.pow(Math.abs(drape), 1.35) + crease + grain[y * s + x]! * 0.05;
    }
  }
  const img = g.createImageData(s, s);
  const at = (x: number, y: number) => hgt[((y + s) % s) * s + ((x + s) % s)]!;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const n = new THREE.Vector3(-dx, -dy, 1).normalize();
      const i = (y * s + x) * 4;
      img.data[i] = Math.round((n.x * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((n.y * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  fabricNormal = t;
  return t;
}

/** Saç telleri: boyuna ince oluklar (ışık saçın akış yönünde kırılır). */
let hairNormal: THREE.Texture | null = null;
function hairNormalMap(): THREE.Texture | null {
  if (hairNormal) return hairNormal;
  if (typeof document === 'undefined') return null;
  const w = 128;
  const h = 32;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(w, h);
  let seed = 99;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const col = Array.from({ length: w }, () => rnd());
  for (let x = 0; x < w; x++) {
    const dx = (col[(x + 1) % w]! - col[(x + w - 1) % w]!) * 1.6;
    const n = new THREE.Vector3(-dx, 0, 1).normalize();
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      img.data[i] = Math.round((n.x * 0.5 + 0.5) * 255);
      img.data[i + 1] = 128;
      img.data[i + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  hairNormal = t;
  return t;
}

/** Kesit profilinden (uzunluk boyunca yarıçap) organik uzuv. -Y yönüne uzanır, uçları yuvarlak. */
function limbGeo(len: number, radii: number[], depth = 1, seg = 14): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const n = radii.length - 1;
  const r0 = radii[0]!;
  const rn = radii[n]!;
  for (let a = 0; a < 3; a++) {
    const th = (a / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(th) * r0, Math.cos(th) * r0 * 0.6));
  }
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(radii[i]!, -(i / n) * len));
  for (let a = 1; a <= 3; a++) {
    const th = (a / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(th) * rn, -len - Math.sin(th) * rn * 0.6));
  }
  const g = new THREE.LatheGeometry(pts, seg);
  if (depth !== 1) g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}

/** Yukarı doğru uzanan profil (gövde, etek). phi aralığı verilirse yarım kabuk. */
function trunkGeo(h: number, radii: number[], depth: number, seg = 20, phiStart = 0, phiLen = Math.PI * 2, capped = true) {
  const pts: THREE.Vector2[] = [];
  const n = radii.length - 1;
  if (capped) pts.push(new THREE.Vector2(0, 0));
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(radii[i]!, (i / n) * h));
  if (capped) pts.push(new THREE.Vector2(0, h));
  const g = new THREE.LatheGeometry(pts, seg, phiStart, phiLen);
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  if (phiLen < Math.PI * 2) {
    // Kısmi kabukta doku ölçeği tam çevreyle aynı kalsın (kıvrımlar sıkışmasın)
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (phiLen / (Math.PI * 2)));
  }
  return g;
}

/** Kafatası biçimi (birim küre üzerinde): çene daralır, ense dolgun, alın ve elmacık belirgin. */
function headDeform(v: THREE.Vector3, f: boolean): void {
  let { x, y, z } = v;
  if (y < 0) {
    const d = Math.min(1, -y);
    x *= 1 - d * d * (f ? 0.42 : 0.34);
    z *= 1 - d * 0.1;
  }
  if (z < -0.15 && y > -0.35) z *= 1.06;
  if (z > 0.5 && y < 0.1 && y > -0.45) z += 0.04 * Math.max(0, 1 - Math.abs(x) * 2);
  if (z > 0.6 && y > -0.02 && y < 0.2 && Math.abs(x) > 0.15 && Math.abs(x) < 0.6) z -= 0.05;
  if (y < -0.75 && z > 0.2) y -= 0.03;
  v.set(x, y, z);
}

/** Yuvarlak burunlu ayakkabı/bot gövdesi: tabanı düz, burnu hafif kalkık, üstü buruna doğru alçalır. */
function shoeGeo(len: number, w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.CapsuleGeometry(w / 2, Math.max(0.001, len - w), 6, 16);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position!;
  const flat = -h * 0.36;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i) * (h / w);
    const z = p.getZ(i);
    const t = z / (len / 2); // -1 topuk … +1 burun
    if (y > 0) y *= 1 - Math.max(0, t) * 0.5;
    if (y < flat) y = flat + (y - flat) * 0.08;
    if (t > 0.62) y += (t - 0.62) * h * 0.22;
    x *= 1 - Math.max(0, -t - 0.25) * 0.22;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Ayak izi biçiminde kalın taban (topuk dar, tabanın önü geniş). Üst yüzü y = h, alt yüzü y = 0. */
function soleGeo(len: number, w: number, h: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const zz = Math.cos(a) * (len / 2);
    const tt = zz / (len / 2);
    const half = (w / 2) * (tt > 0 ? 1 - Math.pow(tt, 6) * 0.1 : 0.84 + 0.16 * (1 + tt));
    const xx = Math.sin(a) * half;
    if (i === 0) sh.moveTo(xx, zz);
    else sh.lineTo(xx, zz);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(Math.PI / 2);
  g.translate(0, h, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * Tek parça, deri ağırlıklı (skinned) kabuk: uyluk-baldır, üst kol-ön kol ve bel-göğüs eklem yerlerinde
 * kırılmadan yumuşakça bükülür (parçalı mankenin eklem halkaları kaybolur).
 * profile: [yarıçap, y] noktaları; joints: kemikler arası sınırların y değerleri (profil sırasıyla).
 */
function skinnedLathe(
  profile: [number, number][],
  joints: number[],
  blend: number,
  depth: number,
  offset: THREE.Vector3,
  seg = 18,
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, profile[0]![1]),
    ...profile.map(([r, y]) => new THREE.Vector2(r, y)),
    new THREE.Vector2(0, profile[profile.length - 1]![1]),
  ];
  const g = new THREE.LatheGeometry(pts, seg);
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  const y0 = profile[0]![1];
  const dir = Math.sign(profile[profile.length - 1]![1] - y0) || 1;
  const sj = joints.map((jy) => (jy - y0) * dir);
  const pos = g.attributes.position!;
  const idx = new Uint16Array(pos.count * 4);
  const wts = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const sv = (pos.getY(i) - y0) * dir;
    let bone = sj.filter((j) => j < sv).length;
    let w = 1;
    let other = bone;
    for (let k = 0; k < sj.length; k++) {
      const d = (sv - sj[k]!) / blend;
      if (Math.abs(d) < 1) {
        const tt = d * 0.5 + 0.5;
        const sm = tt * tt * (3 - 2 * tt);
        bone = k;
        other = k + 1;
        w = 1 - sm;
        break;
      }
    }
    idx[i * 4] = bone;
    idx[i * 4 + 1] = other;
    wts[i * 4] = w;
    wts[i * 4 + 1] = 1 - w;
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
  g.translate(offset.x, offset.y, offset.z);
  return g;
}

/** Her düğümün doğrudan mesh çocuklarını malzemeye göre birleştirir; kalan geometrileri döndürür. */
function mergeStatic(root: THREE.Object3D): THREE.BufferGeometry[] {
  const nodes: THREE.Object3D[] = [];
  root.traverse((o) => nodes.push(o));
  const out: THREE.BufferGeometry[] = [];
  for (const n of nodes) {
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of n.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.children.length > 0 || Array.isArray(m.material)) continue;
      const list = byMat.get(m.material) ?? [];
      list.push(m);
      byMat.set(m.material, list);
    }
    for (const [material, list] of byMat) {
      if (list.length < 2) {
        out.push(list[0]!.geometry);
        continue;
      }
      const parts = list.map((m) => {
        m.updateMatrix();
        return m.geometry.clone().applyMatrix4(m.matrix);
      });
      const mergedGeo = mergeGeometries(parts, false);
      if (!mergedGeo) {
        parts.forEach((g) => g.dispose());
        list.forEach((m) => out.push(m.geometry));
        continue;
      }
      parts.forEach((g) => g.dispose());
      for (const m of list) {
        n.remove(m);
        m.geometry.dispose();
      }
      n.add(new THREE.Mesh(mergedGeo, material));
      out.push(mergedGeo);
    }
  }
  return out;
}

export function buildRig(opts: RigOptions): Rig {
  const { look } = opts;
  const f = look.sex === 'f';
  const H = (f ? 1.63 : 1.75) * (look.old ? 0.97 : 1);
  const bw = look.build;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tex = fabricTexture();
  const nrm = fabricNormalMap();

  const white = new THREE.Color(1, 1, 1);
  /**
   * Kumaş: fiziksel malzeme + "sheen" (kadife/yün tüyünün sıyırma açısındaki parlaması) ve döküm kıvrımları.
   * Diğerleri (deri, metal, plastik) standart PBR.
   */
  const mat = (color: THREE.ColorRepresentation, rough = 0.92, fabric = true): THREE.MeshStandardMaterial => {
    const m = fabric
      ? new THREE.MeshPhysicalMaterial({
          color,
          roughness: rough,
          metalness: 0,
          map: tex,
          normalMap: nrm,
          sheen: 0.35,
          sheenRoughness: 0.8,
          sheenColor: new THREE.Color(color).lerp(white, 0.12),
          specularIntensity: 0.22,
        })
      : new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
    if (fabric && nrm) m.normalScale.set(0.42, 0.42);
    mats.push(m);
    return m;
  };
  /** Ten: hafif kırmızımsı sheen, ışığın derinin altından saçılmasını (SSS) taklit eder. */
  const skinMat = (color: THREE.ColorRepresentation, vertexColors = false): THREE.MeshPhysicalMaterial => {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.58,
      metalness: 0,
      vertexColors,
      sheen: 0.22,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#b8583f'),
      specularIntensity: 0.4,
    });
    mats.push(m);
    return m;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D): THREE.Mesh => {
    geos.push(g);
    const me = new THREE.Mesh(g, m);
    parent.add(me);
    return me;
  };
  const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const bone = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Bone => {
    const o = new THREE.Bone();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const skins: { mesh: THREE.SkinnedMesh; bones: THREE.Bone[] }[] = [];
  const skinMesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, bones: THREE.Bone[]) => {
    geos.push(g);
    const me = new THREE.SkinnedMesh(g, m);
    me.frustumCulled = false;
    parent.add(me);
    skins.push({ mesh: me, bones });
    return me;
  };

  // ---- Malzemeler: loş sığınakta solgunlaşmış ten, mat yün/kanvas/kot ----
  const warmCoat = opts.winter && (look.top === 'labcoat' || look.top === 'cardigan' || look.top === 'hoodie');
  const topHex = warmCoat ? '#45403a' : look.topColor;
  const skinHex = opts.ill ? `#${new THREE.Color(look.skin).lerp(new THREE.Color('#b9b6a2'), 0.3).getHexString()}` : look.skin;
  const skinM = skinMat(skinHex);
  const faceM = skinMat(0xffffff, true);
  const skinDark = skinMat(shade(skinHex, -0.18));
  const topM = mat(topHex, look.top === 'puffer' ? 0.6 : 0.93);
  topM.side = THREE.DoubleSide;
  const topDark = mat(shade(topHex, -0.32), 0.95);
  const pocketM = mat(shade(topHex, -0.06), 0.95);
  const underM = mat(look.under);
  const pantsM = mat(look.pants, 0.95);
  const shoeM = mat(look.shoes, 0.72, false);
  const soleM = mat('#16120f', 0.8, false);
  const hairM = mat(look.hair, 0.7, false);
  hairM.normalMap = hairNormalMap();
  hairM.normalScale.set(0.9, 0.9);
  hairM.side = THREE.DoubleSide;
  const eyeM = mat('#120e0c', 0.25, false);
  const browM = mat(shade(look.hair, look.hair === '#cbc5bb' ? -0.3 : -0.12), 0.9, false);
  const gloveM = opts.winter ? mat('#2c2925', 0.9) : skinM;

  const group = new THREE.Group();
  const yaw = node(group);

  // ---- Oranlar ----
  const ankleY = 0.045 * H;
  const shinLen = 0.236 * H;
  const thighLen = 0.245 * H;
  const hipY = ankleY + shinLen + thighLen; // ~0.526H
  const sb = Math.sqrt(bw);
  const hipHalf = (f ? 0.088 : 0.086) * bw;
  const shoulderHalf = (f ? 0.17 : 0.195) * bw;
  const upperArm = 0.172 * H;
  const foreArm = 0.146 * H;
  const bulky = look.top === 'puffer' || look.top === 'parka' || opts.winter;

  const hips = bone(yaw, 0, hipY, 0);
  const pelvisR = (f ? 0.172 : 0.162) * bw;
  const waist0 = (f ? 0.135 : 0.15) * bw * (look.top === 'puffer' || look.top === 'parka' || opts.winter ? 1.08 : 1);
  mesh(trunkGeo(0.115 * H, [pelvisR * 0.86, pelvisR, pelvisR * 0.97, waist0 * 0.9], 0.7), pantsM, hips).position.y = -0.07 * H;

  // ---- Bacaklar ----
  const tR = (f ? 0.083 : 0.085) * sb;
  const kR = 0.056 * sb;
  const makeLeg = (side: 1 | -1, wounded: boolean): Limb => {
    const root = bone(hips, side * hipHalf, 0, 0);
    const mid = bone(root, 0, -thighLen, 0);
    // Uyluk + baldır tek parça pantolon paçası: dizde yumuşak bükülür
    const T = thighLen;
    const S = shinLen;
    skinMesh(
      skinnedLathe(
        [
          [tR, 0.02],
          [tR, 0],
          [tR * 0.96, -0.22 * T],
          [tR * 0.89, -0.45 * T],
          [tR * 0.8, -0.68 * T],
          [kR * 1.06, -0.88 * T],
          [kR * 1.02, -T + 0.03],
          [kR * 1.0, -T],
          [kR * 1.0, -T - 0.03],
          [kR * 1.05, -T - 0.18 * S],
          [kR * 1.07, -T - 0.34 * S],
          [kR * 0.97, -T - 0.55 * S],
          [kR * 0.84, -T - 0.78 * S],
          [kR * 0.77, -T - S],
        ],
        [-T],
        0.075,
        0.97,
        new THREE.Vector3(side * hipHalf, 0, 0),
      ),
      pantsM,
      hips,
      [root, mid],
    );
    const bootTop = opts.winter || look.top === 'fieldJacket' || look.top === 'workJacket' ? 0.4 : 0.22;
    const bR = kR * 0.86;
    const cuff = mesh(limbGeo(shinLen * bootTop, [bR, bR * 0.98, bR * 0.97], 1.04, 12), shoeM, mid);
    cuff.position.y = -shinLen * (1 - bootTop);
    if (wounded) {
      const band = mesh(new THREE.CylinderGeometry(kR * 1.12, kR * 1.12, 0.06, 12), mat('#c6bba8', 0.95, false), mid);
      band.position.y = -shinLen * 0.32;
    }
    const end = bone(mid, 0, -shinLen, 0);
    const footLen = 0.146 * H;
    const fw = bR * 1.62;
    const soleH = 0.012 * H;
    const shoeH = 0.056 * H;
    const foot = mesh(shoeGeo(footLen, fw, shoeH), shoeM, end);
    foot.position.set(0, -ankleY + soleH + shoeH * 0.36, footLen * 0.27);
    const sole = mesh(soleGeo(footLen * 1.01, fw * 1.02, soleH), soleM, end);
    sole.position.set(0, -ankleY, footLen * 0.27);
    return { root, mid, end };
  };
  const legLeft = makeLeg(-1, false);
  const legRight = makeLeg(1, opts.wound > 0);

  // ---- Gövde ----
  const spine = bone(hips, 0, 0.05 * H, 0);
  const waist = (f ? 0.135 : 0.158) * bw * (bulky ? 1.08 : 1);
  const chestR = (f ? 0.168 : 0.19) * bw * (bulky ? 1.06 : 1);
  const torsoH = 0.25 * H;
  const torsoDepth = f ? 0.7 : 0.68;
  const chest = bone(spine, 0, 0.11 * H, 0);
  const breath = bone(chest);
  const torsoProfile = f
    ? [waist * 1.0, chestR * 0.93, chestR * 1.0, chestR * 0.99, chestR * 0.9, chestR * 0.62, 0.07]
    : [waist * 1.02, chestR * 0.95, chestR * 1.0, chestR * 1.02, chestR * 0.96, chestR * 0.66, 0.075];
  {
    // Bel + göğüs tek parça giysi: kalça, omurga ve göğüs kemiklerine ağırlıklı, belde kırılmadan eğilir
    const chestY = 0.16 * H;
    const t0 = chestY - 0.015 * H;
    const th = torsoH * 0.64;
    const prof: [number, number][] = [
      [pelvisR * 0.95, 0.02 * H],
      [waist * 1.02, 0.055 * H],
      [waist, 0.09 * H],
      [waist * 1.01, 0.12 * H],
      ...torsoProfile.map((r, i): [number, number] => [r, t0 + (i / (torsoProfile.length - 1)) * th]),
    ];
    skinMesh(
      skinnedLathe(prof, [0.05 * H + 0.015, chestY], 0.05, torsoDepth, new THREE.Vector3(0, 0, 0), 24),
      topM,
      hips,
      [hips as THREE.Bone, spine, breath],
    );
  }
  const shR0 = (f ? 0.056 : 0.064) * sb * (bulky ? 1.12 : 1);
  {
    // Omuzlar boyun dibinden omuz eklemine doğru eğimli iner (trapez kası + giysi omuz dikişi)
    const neckBase = new THREE.Vector3(0, torsoH * 0.565, -0.006);
    for (const sx of [-1, 1]) {
      const tip = new THREE.Vector3(sx * shoulderHalf * 0.92, torsoH * 0.5, -0.004);
      const from = neckBase.clone().lerp(tip, 0.12);
      const len = from.distanceTo(tip);
      const cg = new THREE.CapsuleGeometry(shR0, len, 6, 14);
      cg.scale(0.8, 1, 1.22);
      const sh = mesh(cg, topM, breath);
      sh.position.copy(from).add(tip).multiplyScalar(0.5);
      sh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(from).normalize());
    }
  }
  const front = (y: number) => chestR * torsoDepth * (y < 0.4 ? 1 : 0.9);

  if (look.open) {
    const shirt = mesh(new THREE.PlaneGeometry(0.05 * bw, torsoH * 0.42), underM, breath);
    shirt.position.set(0, torsoH * 0.22, front(0.2) + 0.002);
  } else {
    const placket = mesh(new THREE.BoxGeometry(0.007, torsoH * 0.46, 0.004), topDark, breath);
    placket.position.set(0.004, torsoH * 0.23, front(0.2) + 0.002);
  }
  if (look.top === 'puffer') {
    for (let i = 0; i < 4; i++) {
      const r = THREE.MathUtils.lerp(waist, chestR, i / 3) * 1.005;
      const ring = mesh(new THREE.TorusGeometry(1, 0.05, 6, 28), topDark, breath);
      ring.scale.set(r, r * torsoDepth, 0.4);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = torsoH * (0.02 + i * 0.12);
    }
  } else if (look.top === 'fieldJacket' || look.top === 'workJacket') {
    // Göğüs cebi kapakları (kumaşla aynı tonda, yalnız hafif kabartı)
    for (const sx of [-1, 1]) {
      const pocket = mesh(new THREE.BoxGeometry(0.055, 0.045, 0.004), pocketM, breath);
      pocket.position.set(sx * chestR * 0.42, torsoH * 0.33, front(0.33) * 0.93);
      pocket.rotation.y = sx * 0.4;
    }
  }
  if (opts.armor) {
    mesh(trunkGeo(torsoH * 0.52, [waist * 1.12, chestR * 1.06, chestR * 1.08, chestR * 0.95], torsoDepth * 1.05), mat('#2d2e2a', 0.8), breath);
  }
  const neckR = (f ? 0.046 : 0.054) * sb;
  {
    // Dik yaka: boynu saran, yukarı doğru daralan kısa kumaş bant (simit yerine gerçek yaka)
    const cg = trunkGeo(0.034, [neckR + 0.024, neckR + 0.017, neckR + 0.011], 0.95, 20, 0, Math.PI * 2, false);
    const collar = mesh(cg, look.top === 'hoodie' ? topM : topDark, breath);
    collar.position.set(0, torsoH * 0.575, 0.004);
    collar.rotation.x = -0.12;
  }
  if (look.top === 'hoodie' || look.top === 'parka') {
    const hood = new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    hood.scale(1.05, 0.6, 0.8);
    const h = mesh(hood, look.top === 'parka' ? topDark : topM, breath);
    h.position.set(0, torsoH * 0.55, -chestR * torsoDepth * 0.82);
    h.rotation.x = -1.0;
    if (look.top === 'parka') {
      const fur = mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 18), mat('#8a7d6b', 1), breath);
      fur.rotation.x = Math.PI / 2 - 0.45;
      fur.position.set(0, torsoH * 0.6, -0.02);
    }
  }

  // ---- Etek: iki yarı ayrı uylukları izler ----
  let skirtL: THREE.Object3D | null = null;
  let skirtR: THREE.Object3D | null = null;
  const hemDrop = THREE.MathUtils.clamp((look.hem - 58) / 24, 0, 1) * 0.22 * H;
  if (hemDrop > 0.015) {
    const flare = look.top === 'labcoat' || look.top === 'overcoat' ? 1.16 : 1.06;
    const top = pelvisR * 1.04;
    const bottom = pelvisR * 1.06 * flare;
    const h = hemDrop + 0.075 * H;
    const made = ([
      [Math.PI, Math.PI],
      [0, Math.PI],
    ] as const).map(([ps, pl]) => {
      const pivot = node(hips, 0, 0, 0);
      const g = trunkGeo(h, [bottom, (bottom + top) / 2, top, waist0 * 1.06], 0.74, 12, ps, pl, false);
      g.translate(0, -hemDrop - 0.03 * H, 0);
      mesh(g, topM, pivot);
      return pivot;
    });
    skirtL = made[0]!;
    skirtR = made[1]!;
  }
  if (look.extras.includes('apron')) {
    // Önlük: vücudu saran, öne dökülen kumaş (iki yarı uylukları izler) + göğüslük ve bel bağı
    const am = mat('#7f776a', 0.96);
    am.side = THREE.DoubleSide;
    if (!skirtL || !skirtR) {
      skirtL = node(hips);
      skirtR = node(hips);
    }
    const apronTop = 0.035 * H;
    const apronLen = 0.31 * H;
    const arc = 0.86;
    for (const [pivot, ps] of [
      [skirtL, Math.PI * 2 - arc],
      [skirtR, 0],
    ] as const) {
      const g = trunkGeo(apronLen, [pelvisR * 1.21, pelvisR * 1.18, pelvisR * 1.14, pelvisR * 1.1], 0.8, 8, ps, arc, false);
      g.translate(0, apronTop - apronLen, 0);
      mesh(g, am, pivot);
    }
    const bibG = trunkGeo(0.13 * H, [waist * 1.13, chestR * 1.07, chestR * 1.09], torsoDepth * 1.06, 10, -0.5, 1.0, false);
    bibG.translate(0, -0.035 * H, 0);
    mesh(bibG, am, breath);
    // Bel bağı: önlüğün üst kenarı boyunca, yanlara doğru
    const tieG = new THREE.TorusGeometry(1, 0.045, 4, 24, 2.3);
    tieG.rotateZ(Math.PI / 2 - 1.15);
    const tie = mesh(tieG, mat(shade('#7f776a', -0.2), 0.95), hips);
    tie.scale.set(pelvisR * 1.1, pelvisR * 1.1 * 0.8, 0.2);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = apronTop - 0.006;
  }
  if (look.extras.includes('pressBadge')) {
    const badge = mesh(new THREE.BoxGeometry(0.045, 0.055, 0.004), mat('#d4cbb8', 0.6, false), breath);
    badge.position.set(-chestR * 0.36, torsoH * 0.38, front(0.38) * 0.97);
  }
  if (look.extras.includes('radio')) {
    const radio = mesh(new THREE.BoxGeometry(0.04, 0.08, 0.028), mat('#3a3a38', 0.5, false), breath);
    radio.position.set(chestR * 0.45, torsoH * 0.4, front(0.4) * 0.95);
  }
  if (look.extras.includes('stethoscope')) {
    const st = mesh(new THREE.TorusGeometry(0.085, 0.006, 6, 24, Math.PI * 1.25), mat('#26262a', 0.35, false), breath);
    st.position.set(0, torsoH * 0.46, front(0.46) * 0.8);
    st.rotation.set(0.45, 0, Math.PI * 1.37);
  }
  if (look.extras.includes('epaulette')) {
    for (const sx of [-1, 1]) {
      const ep = mesh(new THREE.BoxGeometry(0.07, 0.008, 0.04), topDark, breath);
      ep.position.set(sx * shoulderHalf * 0.7, torsoH * 0.5 + shR0 * 0.85, 0);
    }
  }
  if (opts.pack) {
    const pk = new THREE.BoxGeometry(0.29 * bw, 0.38, 0.15, 3, 3, 3);
    const pp = pk.attributes.position!;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i);
      const y = pp.getY(i);
      const z = pp.getZ(i);
      pp.setZ(i, z * (1 - Math.pow(Math.abs(y) / 0.19, 2) * 0.35));
      pp.setX(i, x * (1 - Math.pow(Math.abs(y) / 0.19, 2) * 0.12));
    }
    pk.computeVertexNormals();
    const packM = mat('#3e392f', 0.9);
    const bz = -chestR * torsoDepth - 0.07;
    mesh(pk, packM, breath).position.set(0, torsoH * 0.28, bz);
    const pocket = mesh(new THREE.BoxGeometry(0.19 * bw, 0.13, 0.05), mat('#322d25', 0.9), breath);
    pocket.position.set(0, torsoH * 0.16, bz - 0.08);
    if (opts.winter) {
      const roll = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3 * bw, 12), mat('#5d554b', 0.95), breath);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, torsoH * 0.28 + 0.22, bz);
    }
    for (const sx of [-1, 1]) {
      const strap = mesh(new THREE.BoxGeometry(0.035, torsoH * 0.6, 0.01), packM, breath);
      strap.position.set(sx * chestR * 0.48, torsoH * 0.3, front(0.3) * 0.96);
    }
  }
  if (look.extras.includes('satchel')) {
    const strap = mesh(new THREE.BoxGeometry(0.028, torsoH * 0.95, 0.008), mat('#3b2a1e', 0.7, false), breath);
    strap.position.set(0, torsoH * 0.26, front(0.26) + 0.004);
    strap.rotation.z = 0.6;
    const bag = mesh(new THREE.BoxGeometry(0.06, 0.16, 0.2), mat('#4a3424', 0.7, false), hips);
    bag.position.set(-pelvisR - 0.04, -0.03, 0.02);
  }
  let backGun: THREE.Object3D | null = null;
  if (opts.longGun) {
    const gun = new THREE.Group();
    backGun = gun;
    mesh(new THREE.BoxGeometry(0.035, 0.26, 0.05), mat('#4b3524', 0.6, false), gun).position.y = -0.2;
    mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.62, 6), mat('#232220', 0.4, false), gun).position.y = 0.22;
    gun.position.set(0.02, torsoH * 0.3, -chestR * torsoDepth - (opts.pack ? 0.16 : 0.03));
    gun.rotation.z = -0.5;
    breath.add(gun);
  }

  // ---- Boyun ve baş ----
  const neck = node(chest, 0, torsoH * 0.585, 0.004);
  mesh(limbGeo(0.066 * H, [neckR, neckR * 0.96, neckR * 1.08], 0.98).translate(0, 0.066 * H, 0), skinM, neck);
  if (look.extras.includes('scarf') || look.extras.includes('plaidScarf') || opts.winter) {
    const scarfColor = look.extras.includes('plaidScarf') ? '#6b3e32' : look.extras.includes('scarf') ? '#5b5249' : '#4f4840';
    const sm = mat(scarfColor, 1);
    // Boyna iki tur sarılmış atkı: dolgun ama yassı, alt turu öne sarkar
    const wrap = trunkGeo(0.05, [neckR + 0.03, neckR + 0.036, neckR + 0.032, neckR + 0.022], 1, 20, 0, Math.PI * 2, true);
    const sc = mesh(wrap, sm, neck);
    sc.position.y = -0.004;
    sc.rotation.x = -0.1;
    const loop = mesh(new THREE.TorusGeometry(neckR + 0.03, 0.016, 8, 22), sm, neck);
    loop.rotation.x = Math.PI / 2 - 0.4;
    loop.position.set(0, 0.004, 0.012);
    loop.scale.set(1.05, 1.1, 1);
    const tail = mesh(new THREE.BoxGeometry(0.055, 0.17, 0.018), sm, neck);
    tail.position.set(0.035, -0.05, neckR + 0.04);
    tail.rotation.set(0.15, 0, 0.12);
  }

  const head = node(neck, 0, 0.034 * H, 0.012);
  const headH = 0.128 * H;
  const headW = (f ? 0.073 : 0.079) * Math.min(1.05, Math.max(0.95, bw));
  const headD = headW * 1.24;
  const headCenterY = headH * 0.5;
  const hS = new THREE.Vector3(headW, headH * 0.5, headD);
  const v = new THREE.Vector3();
  /** Baş yüzeyinde normalleştirilmiş (x, y) noktası: yüz ögeleri buraya oturur. */
  const surf = (xn: number, yn: number, out = 0): THREE.Vector3 => {
    const zn = Math.sqrt(Math.max(0, 1 - xn * xn - yn * yn));
    v.set(xn, yn, zn);
    headDeform(v, f);
    return new THREE.Vector3(v.x * hS.x, headCenterY + v.y * hS.y, v.z * hS.z + out);
  };
  const shell = (grow: number, thetaStart: number, thetaLen: number, phiStart = 0, phiLen = Math.PI * 2, wSeg = 28, hSeg = 18) => {
    const g = new THREE.SphereGeometry(1, wSeg, hSeg, phiStart, phiLen, thetaStart, thetaLen);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      headDeform(v, f);
      p.setXYZ(i, v.x * hS.x * grow, v.y * hS.y * grow, v.z * hS.z * grow);
    }
    g.computeVertexNormals();
    return g;
  };

  // Kafatası + yüz: göz çukuru, yanak, dudak, sakal gölgesi ve çene altı köşe rengiyle
  const skull = shell(1, 0, Math.PI, 0, Math.PI * 2, 32, 24);
  {
    const p = skull.attributes.position!;
    const cols = new Float32Array(p.count * 3);
    const base = new THREE.Color(skinHex);
    const socket = shade(skinHex, -0.36);
    const cheek = new THREE.Color(skinHex).lerp(new THREE.Color('#b0675a'), 0.22);
    const lip = new THREE.Color(skinHex).lerp(new THREE.Color('#7d4038'), 0.5);
    const under = shade(skinHex, -0.3);
    const stub = look.beard === 'stubble' ? new THREE.Color(look.beardColor ?? look.hair) : null;
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / hS.x;
      const y = p.getY(i) / hS.y;
      const z = p.getZ(i) / hS.z;
      c.copy(base);
      const ax = Math.abs(x);
      if (z > 0.45) {
        c.lerp(socket, Math.exp(-(((ax - 0.36) / 0.17) ** 2) - ((y - 0.06) / 0.1) ** 2) * 0.75);
        c.lerp(cheek, Math.exp(-(((ax - 0.45) / 0.18) ** 2) - ((y + 0.25) / 0.15) ** 2) * 0.7);
        c.lerp(lip, Math.exp(-((x / 0.17) ** 2) - ((y + 0.5) / 0.045) ** 2));
        if (look.faceMark === 'wrinkles' || look.old) {
          c.lerp(socket, Math.exp(-(((ax - 0.26) / 0.04) ** 2) - ((y + 0.35) / 0.12) ** 2) * 0.4);
        }
        if (look.faceMark === 'soot' || look.faceMark === 'grease') {
          c.lerp(new THREE.Color('#3a332c'), Math.exp(-(((x - 0.45) / 0.15) ** 2) - ((y + 0.2) / 0.12) ** 2) * 0.45);
        }
      }
      if (stub && y < -0.25 && z > -0.1) c.lerp(stub, Math.min(1, (-0.25 - y) * 3) * 0.42);
      if (y < -0.6) c.lerp(under, Math.min(1, (-0.6 - y) * 2.5) * 0.5);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    skull.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  skull.translate(0, headCenterY, 0);
  mesh(skull, faceM, head);
  {
    // Burun: köprüden uca kama + burun kanatları
    const tip = surf(0, -0.22, 0.024);
    const bridge = surf(0, 0.06, 0);
    const len = tip.distanceTo(bridge);
    const ng = new THREE.ConeGeometry(0.013, len, 4);
    ng.rotateY(Math.PI / 4);
    ng.scale(1, 1, 0.8);
    const n = mesh(ng, skinM, head);
    n.position.copy(tip).add(bridge).multiplyScalar(0.5);
    n.position.z -= 0.008;
    n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bridge.clone().sub(tip).normalize().multiplyScalar(-1));
    const nostril = mesh(new THREE.SphereGeometry(0.0115, 10, 8), skinM, head);
    nostril.scale.set(1.3, 0.7, 0.8);
    nostril.position.copy(surf(0, -0.25, -0.001));
  }
  const scleraM = mat('#cfc6ba', 0.3, false);
  const lidM = mat(shade(skinHex, -0.22), 0.7, false);
  for (const sx of [-1, 1]) {
    // Göz akı, koyu iris ve üst göz kapağı gölgesi
    const sc = mesh(new THREE.SphereGeometry(0.0105, 12, 8), scleraM, head);
    sc.scale.set(1.25, 0.62, 0.5);
    sc.position.copy(surf(sx * 0.36, 0.05, -0.004));
    const e = mesh(new THREE.SphereGeometry(0.0058, 10, 8), eyeM, head);
    e.scale.set(1, 1, 0.5);
    e.position.copy(surf(sx * 0.35, 0.05, 0.0005));
    const lid = mesh(new THREE.SphereGeometry(0.0118, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), lidM, head);
    lid.scale.set(1.25, 0.7, 0.62);
    lid.position.copy(surf(sx * 0.36, 0.06, -0.003));
    const brow = mesh(new THREE.CapsuleGeometry(0.0045, 0.026, 3, 6).rotateZ(Math.PI / 2), browM, head);
    brow.position.copy(surf(sx * 0.37, 0.2, 0.003));
    brow.rotation.z = sx * -0.15;
    const ear = mesh(new THREE.SphereGeometry(0.018, 10, 8), skinDark, head);
    ear.scale.set(0.4, 1.3, 0.85);
    ear.position.set(sx * headW * 0.97, headCenterY - 0.005, -0.006);
  }
  if (look.faceMark === 'browScar') {
    mesh(new THREE.BoxGeometry(0.004, 0.032, 0.006), mat('#8a5c4f', 0.8, false), head).position.copy(surf(-0.36, 0.2, 0.004));
  }
  if (look.extras.includes('glasses')) {
    const gm = mat('#1c1a18', 0.3, false);
    for (const sx of [-1, 1]) {
      const lens = mesh(new THREE.TorusGeometry(0.017, 0.0028, 5, 16), gm, head);
      lens.scale.set(1.2, 0.95, 1);
      lens.position.copy(surf(sx * 0.37, 0.05, 0.012));
    }
    mesh(new THREE.BoxGeometry(0.02, 0.003, 0.003), gm, head).position.copy(surf(0, 0.08, 0.014));
  }
  if (look.beard === 'full') {
    const bm = mat(look.beardColor ?? look.hair, 1, false);
    bm.side = THREE.DoubleSide;
    const bg = shell(1.06, Math.PI * 0.56, Math.PI * 0.44, Math.PI * 0.08, Math.PI * 0.84, 20, 10);
    bg.translate(0, headCenterY, 0);
    mesh(bg, bm, head);
    const must = mesh(new THREE.CapsuleGeometry(0.008, 0.03, 3, 6).rotateZ(Math.PI / 2), bm, head);
    must.position.copy(surf(0, -0.4, 0.008));
  }

  // ---- Saç ----
  /**
   * Saç kabuğu: kafatasını saran, saç çizgisi (alın, şakak, ense) yüksekliği yöne göre değişen kabuk.
   * Saç çizgisinin altındaki köşeler kafatasının içine çekilir; kenar yumuşak incelir (gerçek saç çizgisi).
   * front/side/back: normalleştirilmiş baş koordinatında saçın bittiği yükseklik (göz ~0.05, kaş ~0.2).
   */
  const hairShell = (grow: number, front: number, side: number, back: number, crown = 2, m: THREE.Material = hairM) => {
    const g = new THREE.SphereGeometry(1, 36, 26);
    const p = g.attributes.position!;
    const ss = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      const a = Math.abs(Math.atan2(v.x, v.z)) / Math.PI; // 0 ön, 0.5 yan, 1 ense
      const level = a < 0.5 ? front + (side - front) * ss(0.1, 0.5, a) : side + (back - side) * ss(0.5, 0.92, a);
      const cover = ss(level - 0.05, level + 0.05, v.y) * (1 - ss(crown - 0.05, crown + 0.05, v.y));
      // Tepede biraz daha hacim; saç çizgisinde kafatasına iner
      const r = THREE.MathUtils.lerp(0.97, grow + Math.max(0, v.y) * 0.03, cover);
      headDeform(v, f);
      p.setXYZ(i, v.x * hS.x * r, headCenterY + v.y * hS.y * r, v.z * hS.z * r);
    }
    g.computeVertexNormals();
    return mesh(g, m, head);
  };
  const backOf = (y: number) => new THREE.Vector3(0, headCenterY + y * hS.y, -headD * 1.05);
  switch (look.hairStyle) {
    case 'bunLow':
    case 'bunGrey':
    case 'tiedBack': {
      hairShell(1.05, 0.4, 0.05, -0.55);
      if (look.hairStyle !== 'tiedBack') {
        const bun = mesh(new THREE.SphereGeometry(0.036, 14, 12), hairM, head);
        bun.position.copy(backOf(look.hairStyle === 'bunLow' ? -0.25 : 0.35));
      } else {
        const tail = mesh(limbGeo(0.13, [0.022, 0.02, 0.014, 0.005]), hairM, head);
        tail.position.copy(backOf(0.05));
        tail.rotation.x = 0.3;
      }
      break;
    }
    case 'wavyShoulder': {
      hairShell(1.08, 0.34, -0.35, -0.75);
      const back = mesh(trunkGeo(0.17, [0.07, 0.088, 0.092, 0.08], 0.72, 18, Math.PI * 0.55, Math.PI * 0.9, false), hairM, head);
      back.position.set(0, headCenterY - 0.17, -0.01);
      break;
    }
    case 'bobMessy':
      hairShell(1.1, 0.27, -0.42, -0.62);
      break;
    case 'whiteReceding':
      hairShell(1.05, 0.95, -0.02, -0.5, 0.68);
      break;
    case 'flatcap': {
      hairShell(1.04, 0.5, 0.0, -0.45);
      const capM = mat('#3d3833', 0.95);
      const cap = mesh(new THREE.CylinderGeometry(headW * 1.16, headW * 1.12, 0.04, 22), capM, head);
      cap.scale.z = headD / headW;
      cap.position.set(0, headCenterY + hS.y * 0.72, -0.008);
      cap.rotation.x = 0.14;
      const brim = mesh(new THREE.CylinderGeometry(headW * 0.9, headW * 0.9, 0.008, 16, 1, false, -Math.PI / 2, Math.PI), capM, head);
      brim.scale.z = 0.7;
      brim.position.set(0, headCenterY + hS.y * 0.6, headD * 0.6);
      brim.rotation.x = 0.22;
      break;
    }
    case 'crew':
      hairShell(1.03, 0.5, 0.12, -0.35);
      break;
    case 'short':
    default:
      hairShell(1.05, 0.42, 0.02, -0.45);
  }
  if (opts.winter && look.hairStyle !== 'flatcap' && !look.extras.includes('headlamp')) {
    const bm = mat(look.sex === 'f' ? '#5a4a44' : '#3e423f', 1);
    bm.side = THREE.DoubleSide;
    hairShell(1.14, 0.42, 0.16, -0.12, 2, bm);
    const rim = mesh(new THREE.TorusGeometry(1, 0.1, 8, 28), bm, head);
    rim.scale.set(headW * 1.12, headD * 1.12, headH * 0.12);
    rim.rotation.x = Math.PI / 2 - 0.2;
    rim.position.set(0, headCenterY + hS.y * 0.4, -0.004);
  }
  if (look.extras.includes('headlamp')) {
    const band = mesh(new THREE.TorusGeometry(1, 0.07, 6, 28), mat('#2a2826', 0.8, false), head);
    band.scale.set(headW * 1.1, headD * 1.08, headH * 0.13);
    band.rotation.x = Math.PI / 2 - 0.15;
    band.position.set(0, headCenterY + hS.y * 0.45, 0);
    mesh(new THREE.BoxGeometry(0.032, 0.024, 0.022), mat('#55534e', 0.5, false), head).position.copy(surf(0, 0.52, 0.016));
  }
  if (opts.wound >= 2) {
    const bandage = mesh(new THREE.TorusGeometry(1, 0.09, 6, 28), mat('#d9d2c4', 0.95, false), head);
    bandage.scale.set(headW * 1.1, headD * 1.08, headH * 0.14);
    bandage.rotation.x = Math.PI / 2 - 0.12;
    bandage.position.set(0, headCenterY + hS.y * 0.3, 0);
  }

  // ---- Kollar: kesintisiz yarıçap (omuz → dirsek → bilek) ----
  const aK = (f ? 0.86 : 1) * sb * (bulky ? 1.14 : 1);
  const a0 = 0.058 * aK;
  const aE = 0.044 * aK;
  const aW = 0.034 * aK;
  const makeArm = (side: 1 | -1): { limb: Limb; hand: THREE.Object3D } => {
    const root = bone(breath, side * shoulderHalf, torsoH * 0.5, -0.004);
    mesh(new THREE.SphereGeometry(a0 * 1.02, 14, 10), topM, root);
    const mid = bone(root, 0, -upperArm, 0);
    // Kol yeni tek parça: dirsekte yumuşak bükülür
    const U = upperArm;
    const F = foreArm;
    skinMesh(
      skinnedLathe(
        [
          [a0, 0.01],
          [a0, 0],
          [a0 * 0.97, -0.25 * U],
          [a0 * 0.92, -0.5 * U],
          [a0 * 0.86, -0.75 * U],
          [aE * 1.02, -U + 0.025],
          [aE, -U],
          [aE * 0.99, -U - 0.025],
          [aE * 0.97, -U - 0.25 * F],
          [aE * 0.9, -U - 0.5 * F],
          [aW * 1.1, -U - 0.78 * F],
          [aW, -U - F],
        ],
        [-U],
        0.05,
        0.92,
        new THREE.Vector3(side * shoulderHalf, torsoH * 0.5, -0.004),
        16,
      ),
      topM,
      breath,
      [root, mid],
    );
    const cuff = mesh(new THREE.CylinderGeometry(aW * 1.02, aW * 1.06, 0.018, 12), topDark, mid);
    cuff.position.y = -foreArm + 0.008;
    const end = bone(mid, 0, -foreArm, 0);
    const hand = node(end, 0, 0, 0);
    const palm = new THREE.SphereGeometry(1, 12, 10);
    palm.scale(0.021 * (f ? 0.9 : 1), 0.042, 0.03);
    mesh(palm, gloveM, hand).position.y = -0.042;
    // Dört parmak: hafif kıvrık, uzunlukları doğal sırada (orta parmak en uzun)
    const fs = f ? 0.9 : 1;
    [0.9, 1, 0.95, 0.78].forEach((len, i) => {
      const fz = (i - 1.5) * 0.0105 * fs;
      const fg = mesh(new THREE.CapsuleGeometry(0.0062 * fs, 0.03 * len * fs, 3, 6), gloveM, hand);
      fg.position.set(0, -0.082 - 0.004 * len, fz + 0.004);
      fg.rotation.x = 0.42;
    });
    const thumb = mesh(new THREE.CapsuleGeometry(0.0075, 0.024, 3, 6), gloveM, hand);
    thumb.position.set(side * -0.004, -0.038, 0.026);
    thumb.rotation.x = 0.8;
    return { limb: { root, mid, end }, hand };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const propR = new THREE.Group();
  propR.position.set(0, -0.06, 0.0);
  rightArm.hand.add(propR);
  const propL = new THREE.Group();
  propL.position.set(0, -0.06, 0.0);
  leftArm.hand.add(propL);

  if (look.extras.includes('sleevePatch')) {
    const p = mesh(new THREE.BoxGeometry(0.004, 0.038, 0.038), mat('#7b6a4c', 0.9), leftArm.limb.root);
    p.position.set(-a0 * 0.98, -upperArm * 0.3, 0);
  }
  if (look.extras.includes('sportStripes')) {
    for (const a of [leftArm, rightArm]) {
      const s = mesh(limbGeo(upperArm * 0.95, [a0 * 1.02, a0 * 0.95, aE * 1.06]), mat('#9a9890', 0.9), a.limb.root);
      s.scale.set(0.22, 1, 1.03);
    }
  }

  // Deri ağırlıklı kabuklar dinlenme duruşunda iskelete bağlanır
  group.updateMatrixWorld(true);
  for (const sk of skins) sk.mesh.bind(new THREE.Skeleton(sk.bones));

  // Aynı eklemdeki aynı malzemeli parçalar tek çizim çağrısında birleşir (telefon için ~60 → ~30).
  const merged = mergeStatic(group);
  geos.length = 0;
  geos.push(...merged, ...skins.map((sk) => sk.mesh.geometry));

  return {
    group,
    yaw,
    hips,
    spine,
    chest,
    neck,
    head,
    armL: leftArm.limb,
    armR: rightArm.limb,
    legL: legLeft,
    legR: legRight,
    handL: leftArm.hand,
    handR: rightArm.hand,
    breath,
    skirtL,
    skirtR,
    backGun,
    propR,
    propL,
    height: H,
    hipY,
    thighLen,
    shinLen,
    ankleY,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
