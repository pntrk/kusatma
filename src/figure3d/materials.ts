/**
 * İleri düzey prosedürel PBR doku, normal haritası, pürüzlülük haritası ve
 * arketip bazlı yüksek çözünürlüklü yüz dokusu (CanvasTexture) kütüphanesi.
 *
 * Sıfır harici dosya bağımlılığı: tüm kumaş dokumaları, deri gözenekleri,
 * fırçalanmış çelik, ceviz ahşap ve gerçekçi insan yüz haritaları kodda üretilir.
 * Node/Vitest ortamında (`document` yokken) güvenle null doku döndürür.
 */
import * as THREE from 'three';
import type { FigureLook } from '../components/SurvivorFigure';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export type SurfaceKind = 'wool' | 'denim' | 'puffer' | 'leather' | 'metal' | 'wood' | 'skin';

const surfaceCache = new Map<SurfaceKind, PbrTextureSet>();
const faceCache = new Map<string, THREE.CanvasTexture>();

let maxAnisotropy = 4;

/** Motor kurulduğunda GPU'nun desteklediği anizotropi değerini uygular. */
export function setTextureAnisotropy(aniso: number): void {
  maxAnisotropy = Math.max(1, Math.min(8, Math.floor(aniso)));
  for (const set of surfaceCache.values()) {
    set.map.anisotropy = maxAnisotropy;
    set.normalMap.anisotropy = maxAnisotropy;
    set.roughnessMap.anisotropy = maxAnisotropy;
  }
  for (const tex of faceCache.values()) {
    tex.anisotropy = maxAnisotropy;
  }
}

function makeRng(seed0: number) {
  let s = seed0 >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Yükseklik dizisinden (0..1) Sobel türevli tanjant uzayı normal haritası üretir. */
function heightToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(size, size);
  const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)]!;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

function finalizeTexture(cv: HTMLCanvasElement, repeat: number, isColor: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAnisotropy;
  t.needsUpdate = true;
  return t;
}

/**
 * Yüzey türüne göre önbellekli Albedo + Normal + Roughness PBR doku seti üretir.
 */
export function getSurfaceTextures(kind: SurfaceKind): PbrTextureSet | null {
  if (typeof document === 'undefined') return null;
  const cached = surfaceCache.get(kind);
  if (cached) return cached;

  const size = 128;
  const albedoCv = document.createElement('canvas');
  const roughCv = document.createElement('canvas');
  albedoCv.width = roughCv.width = size;
  albedoCv.height = roughCv.height = size;
  const ag = albedoCv.getContext('2d');
  const rg = roughCv.getContext('2d');
  if (!ag || !rg) return null;

  const aImg = ag.createImageData(size, size);
  const rImg = rg.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rnd = makeRng(
    kind === 'wool'
      ? 101
      : kind === 'denim'
        ? 202
        : kind === 'puffer'
          ? 303
          : kind === 'leather'
            ? 404
            : kind === 'metal'
              ? 505
              : kind === 'wood'
                ? 606
                : 707,
  );

  // Per-pixel deterministik yumuşak gürültü tablosu
  const grid = 16;
  const coarse = new Float32Array(grid * grid);
  for (let i = 0; i < coarse.length; i++) coarse[i] = rnd();
  const sampleCoarse = (x: number, y: number, freq: number) => {
    const fx = ((x / size) * freq) % grid;
    const fy = ((y / size) * freq) % grid;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = (x0 + 1) % grid;
    const y1 = (y0 + 1) % grid;
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = coarse[y0 * grid + x0]!;
    const b = coarse[y0 * grid + x1]!;
    const c = coarse[y1 * grid + x0]!;
    const d = coarse[y1 * grid + x1]!;
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };

  let normalStrength = 1.6;
  let repeat = 4;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n1 = sampleCoarse(x, y, 8);
      const n2 = sampleCoarse(x, y, 16);
      const grain = rnd();
      let h = 0.5;
      let lum = 236;
      let rough = 225;

      switch (kind) {
        case 'wool': {
          // Kalın yün / kanvas çapraz dokuma + hafif yıpranma lekesi
          const warp = Math.sin((x / size) * Math.PI * 64);
          const weft = Math.sin((y / size) * Math.PI * 64);
          const weave = (x + y) % 4 < 2 ? 0.5 + warp * 0.25 : 0.5 + weft * 0.25;
          h = weave * 0.65 + n2 * 0.25 + grain * 0.1;
          lum = 224 + (h - 0.5) * 34 - (1 - n1) * 18;
          rough = 222 + (1 - h) * 26;
          normalStrength = 2.0;
          repeat = 5;
          break;
        }
        case 'denim': {
          // Diyagonal kot / kargo fitili
          const twill = Math.sin(((x * 1.4 + y * 0.9) / size) * Math.PI * 56) * 0.5 + 0.5;
          const fine = Math.sin((y / size) * Math.PI * 64) * 0.25 + 0.5;
          h = twill * 0.6 + fine * 0.25 + grain * 0.15;
          lum = 222 + (twill - 0.5) * 28 + (n1 - 0.5) * 24;
          rough = 218 + (1 - twill) * 30;
          normalStrength = 1.9;
          repeat = 5;
          break;
        }
        case 'puffer': {
          // İnce ripstop naylon ızgara
          const rx = x % 8 === 0 ? 0.85 : 0.45;
          const ry = y % 8 === 0 ? 0.85 : 0.45;
          h = Math.max(rx, ry) * 0.55 + n2 * 0.35 + grain * 0.1;
          lum = 234 + (h - 0.5) * 18 + (n1 - 0.5) * 10;
          rough = 138 + (1 - n1) * 36;
          normalStrength = 1.1;
          repeat = 6;
          break;
        }
        case 'leather': {
          // Organik deri gözenekleri + sürtünme izleri
          const pebble = Math.sin(x * 0.55 + n1 * 5) * Math.cos(y * 0.55 + n2 * 5) * 0.5 + 0.5;
          h = pebble * 0.55 + n2 * 0.35 + grain * 0.1;
          lum = 226 + (h - 0.5) * 32 - (1 - n1) * 22;
          rough = 108 + (1 - h) * 58 + (n1 - 0.5) * 24;
          normalStrength = 2.1;
          repeat = 3;
          break;
        }
        case 'metal': {
          // Fırçalanmış silah çeliği (yatay çizikler + hafif oksit)
          const streak = sampleCoarse(x * 0.25, y * 2.5, 16);
          h = streak * 0.65 + n1 * 0.2 + grain * 0.15;
          lum = 228 + (streak - 0.5) * 30 - (1 - n1) * 18;
          rough = 68 + (1 - streak) * 52 + (1 - n1) * 24;
          normalStrength = 1.25;
          repeat = 2;
          break;
        }
        case 'wood': {
          // Ceviz / meşe dipçik ve alet sapı damarı
          const rings = Math.sin((x * 0.18 + n1 * 3.8) * Math.PI) * 0.5 + 0.5;
          const fiber = sampleCoarse(x * 2, y * 0.3, 16);
          h = rings * 0.55 + fiber * 0.35 + grain * 0.1;
          lum = 216 + (rings - 0.5) * 44 + (fiber - 0.5) * 18;
          rough = 165 + (1 - rings) * 48;
          normalStrength = 1.7;
          repeat = 2;
          break;
        }
        case 'skin': {
          // İnce organik cilt gözenek dokusu
          h = 0.5 + (n2 - 0.5) * 0.35 + (grain - 0.5) * 0.35;
          lum = 248 + (n1 - 0.5) * 10;
          rough = 148 + (1 - h) * 34;
          normalStrength = 0.55;
          repeat = 4;
          break;
        }
      }

      heights[idx] = Math.max(0, Math.min(1, h));
      const p = idx * 4;
      const lv = Math.max(0, Math.min(255, Math.round(lum)));
      const rv = Math.max(0, Math.min(255, Math.round(rough)));
      aImg.data[p] = lv;
      aImg.data[p + 1] = lv;
      aImg.data[p + 2] = lv;
      aImg.data[p + 3] = 255;

      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;
    }
  }

  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  const normalCv = heightToNormalCanvas(heights, size, normalStrength);

  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCv, repeat, true),
    normalMap: finalizeTexture(normalCv, repeat, false),
    roughnessMap: finalizeTexture(roughCv, repeat, false),
  };
  surfaceCache.set(kind, set);
  return set;
}

/**
 * 256×256 yüksek çözünürlüklü gerçekçi insan yüz dokusu üretir (SphereGeometry equirectangular UV).
 *
 * SphereGeometry'de +Z yüz merkezi: u = 0.25 (cx = W * 0.25), v = 0.50 (cy = H * 0.50).
 * Göz çukuru, göz akı/iris/parıltı, göz kapağı çizgisi, kaş kılları, burun gölgesi,
 * elmacık kırmızılığı, dudaklar, kirli sakal/tam sakal kökleri, kırışıklık ve savaş isi içerir.
 */
export function getFaceTexture(look: FigureLook, skinHex: string, ill: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${skinHex}|${look.sex}|${look.hair}|${look.beard ?? ''}|${look.beardColor ?? ''}|${look.faceMark ?? ''}|${look.old ? 1 : 0}|${ill ? 1 : 0}`;
  const cached = faceCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) return null;

  const base = new THREE.Color(skinHex);
  const toRgba = (c: THREE.Color, a = 1) =>
    `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${a})`;
  const shadeColor = (c: THREE.Color, k: number) => {
    const out = c.clone();
    if (k < 0) out.multiplyScalar(1 + k);
    else out.lerp(new THREE.Color(1, 1, 1), k);
    return out;
  };

  // Temel ten dolgusu + dikey anatomik gölgeleme (alın açık, çene altı koyu)
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, toRgba(shadeColor(base, 0.05)));
  bg.addColorStop(0.45, toRgba(base));
  bg.addColorStop(0.75, toRgba(shadeColor(base, -0.09)));
  bg.addColorStop(1, toRgba(shadeColor(base, -0.34)));
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // İnce organik cilt tonu dalgalanması (plastik görünümü kırar)
  const rnd = makeRng(key.length * 919 + 41);
  for (let i = 0; i < 420; i++) {
    const rx = rnd() * W;
    const ry = rnd() * H;
    const rr = 1.2 + rnd() * 3.8;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255, 232, 214, 0.035)' : 'rgba(65, 36, 24, 0.045)';
    g.beginPath();
    g.arc(rx, ry, rr, 0, Math.PI * 2);
    g.fill();
  }

  // Yüz merkezi: +Z (phi = pi/2 -> u = 0.25)
  const cx = W * 0.25;
  const cy = H * 0.5;
  const f = look.sex === 'f';

  // Göz çukuru ve şakak hacim gölgesi
  const socketCol = shadeColor(base, -0.4);
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 14.5;
    const ey = cy - 4.5;
    const grad = g.createRadialGradient(ex, ey, 1.5, ex, ey, 11.5);
    grad.addColorStop(0, toRgba(socketCol, 0.62));
    grad.addColorStop(0.65, toRgba(socketCol, 0.22));
    grad.addColorStop(1, toRgba(socketCol, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(ex, ey, 11.5, 7.5, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Elmacık kırmızılığı / soğuk yorgunluğu
  const cheekCol = ill
    ? base.clone().lerp(new THREE.Color('#7a877d'), 0.32)
    : base.clone().lerp(new THREE.Color('#a6594c'), f ? 0.28 : 0.2);
  for (const sx of [-1, 1]) {
    const chx = cx + sx * 18;
    const chy = cy + 16;
    const grad = g.createRadialGradient(chx, chy, 1, chx, chy, 13);
    grad.addColorStop(0, toRgba(cheekCol, 0.42));
    grad.addColorStop(1, toRgba(cheekCol, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(chx, chy, 13, 9, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Burun köprüsü ışığı + kanat gölgesi
  const noseHi = shadeColor(base, 0.16);
  const noseGrad = g.createLinearGradient(cx, cy - 6, cx, cy + 16);
  noseGrad.addColorStop(0, toRgba(noseHi, 0.42));
  noseGrad.addColorStop(1, toRgba(noseHi, 0.12));
  g.fillStyle = noseGrad;
  g.beginPath();
  g.ellipse(cx, cy + 5, 3.2, 11, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = toRgba(shadeColor(base, -0.48), 0.55);
  g.beginPath();
  g.ellipse(cx - 4.2, cy + 16.5, 2.2, 1.3, -0.2, 0, Math.PI * 2);
  g.ellipse(cx + 4.2, cy + 16.5, 2.2, 1.3, 0.2, 0, Math.PI * 2);
  g.fill();

  // Gerçekçi gözler (sklera, iris, göz bebeği, kornea parıltısı, üst kirpik çizgisi)
  const irisColor = f ? '#3d2c21' : '#332820';
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 14.2;
    const ey = cy - 4.5;

    // Sklera (hafif loş fildişi — yapay bembeyaz değil)
    g.fillStyle = '#ddd4c8';
    g.beginPath();
    g.ellipse(ex, ey, 5.2, 2.7, 0, 0, Math.PI * 2);
    g.fill();

    // İris
    g.fillStyle = irisColor;
    g.beginPath();
    g.arc(ex, ey, 2.45, 0, Math.PI * 2);
    g.fill();

    // Göz bebeği
    g.fillStyle = '#110d0b';
    g.beginPath();
    g.arc(ex, ey, 1.25, 0, Math.PI * 2);
    g.fill();

    // Doğal kornea parıltısı
    g.fillStyle = 'rgba(255, 246, 232, 0.88)';
    g.beginPath();
    g.arc(ex + 0.85, ey - 0.75, 0.65, 0, Math.PI * 2);
    g.fill();

    // Üst göz kapağı ve kirpik çizgisi
    g.strokeStyle = '#1a1410';
    g.lineWidth = f ? 1.55 : 1.35;
    g.beginPath();
    g.moveTo(ex - 5.4, ey + 0.2);
    g.quadraticCurveTo(ex, ey - 3.6, ex + 5.4, ey + 0.3);
    g.stroke();

    // Göz kapağı katlanma çizgisi ve alt göz torbası (yorgunluk hissi)
    g.strokeStyle = toRgba(shadeColor(base, -0.45), 0.6);
    g.lineWidth = 0.85;
    g.beginPath();
    g.moveTo(ex - 5.2, ey - 2.6);
    g.quadraticCurveTo(ex, ey - 5.4, ex + 5.2, ey - 2.5);
    g.stroke();

    g.strokeStyle = toRgba(shadeColor(base, -0.35), 0.48);
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(ex - 4.4, ey + 3.4);
    g.quadraticCurveTo(ex, ey + 5.2, ex + 4.4, ey + 3.3);
    g.stroke();

    // Kaş kılları
    const browHex = new THREE.Color(look.hair);
    if (look.hair === '#cbc5bb') browHex.multiplyScalar(0.76);
    g.strokeStyle = toRgba(browHex, 0.85);
    g.lineWidth = f ? 1.8 : 2.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - sx * 5.8, ey - 6.8);
    g.quadraticCurveTo(ex, ey - 9.1, ex + sx * 6.0, ey - 6.2);
    g.stroke();
  }

  // Filtrum ve gerçekçi gölgeli dudaklar
  const lipUpper = base.clone().lerp(new THREE.Color('#6e3830'), f ? 0.56 : 0.42);
  const lipLower = base.clone().lerp(new THREE.Color('#8a4b41'), f ? 0.45 : 0.32);
  g.fillStyle = toRgba(lipUpper, 0.88);
  g.beginPath();
  g.moveTo(cx - 9.5, cy + 31.5);
  g.quadraticCurveTo(cx - 3.5, cy + 28.4, cx, cy + 29.8);
  g.quadraticCurveTo(cx + 3.5, cy + 28.4, cx + 9.5, cy + 31.5);
  g.quadraticCurveTo(cx, cy + 32.8, cx - 9.5, cy + 31.5);
  g.fill();

  g.fillStyle = toRgba(lipLower, 0.8);
  g.beginPath();
  g.moveTo(cx - 8.5, cy + 31.8);
  g.quadraticCurveTo(cx, cy + 36.2, cx + 8.5, cy + 31.8);
  g.closePath();
  g.fill();

  // Dudak birleşim çizgisi ve alt dudak gölgesi
  g.strokeStyle = toRgba(shadeColor(base, -0.55), 0.72);
  g.lineWidth = 1.05;
  g.beginPath();
  g.moveTo(cx - 9.4, cy + 31.6);
  g.quadraticCurveTo(cx, cy + 32.3, cx + 9.4, cy + 31.6);
  g.stroke();

  g.fillStyle = toRgba(shadeColor(base, -0.34), 0.42);
  g.beginPath();
  g.ellipse(cx, cy + 38.2, 6.2, 2.0, 0, 0, Math.PI * 2);
  g.fill();

  // Kirli sakal veya tam sakal cilt kök dokusu
  if (look.beard === 'stubble' || look.beard === 'full') {
    const bc = new THREE.Color(look.beardColor ?? look.hair);
    const alpha = look.beard === 'full' ? 0.62 : 0.32;
    const bGrad = g.createRadialGradient(cx, cy + 40, 8, cx, cy + 36, 36);
    bGrad.addColorStop(0, toRgba(bc, alpha));
    bGrad.addColorStop(0.75, toRgba(bc, alpha * 0.65));
    bGrad.addColorStop(1, toRgba(bc, 0));
    g.fillStyle = bGrad;
    g.beginPath();
    g.ellipse(cx, cy + 39, 32, 26, 0, 0, Math.PI * 2);
    g.fill();

    // Tane tane sakal kökleri
    g.fillStyle = toRgba(bc, look.beard === 'full' ? 0.55 : 0.36);
    for (let i = 0; i < 240; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd());
      const bx = cx + Math.cos(ang) * 28 * rad;
      const by = cy + 36 + Math.sin(ang) * 20 * rad;
      if (by < cy + 24 && Math.abs(bx - cx) < 11) continue;
      if (Math.abs(bx - cx) < 9.5 && Math.abs(by - (cy + 32)) < 4) continue;
      g.fillRect(bx, by, 1.1, 1.4);
    }
  }

  // Kırışıklık, is/yağ lekesi ve yara izi
  if (look.old || look.faceMark === 'wrinkles') {
    g.strokeStyle = toRgba(shadeColor(base, -0.42), 0.52);
    g.lineWidth = 1.0;
    // Alın çizgileri
    for (const fy of [cy - 22, cy - 17]) {
      g.beginPath();
      g.moveTo(cx - 14, fy);
      g.quadraticCurveTo(cx, fy - 1.8, cx + 14, fy);
      g.stroke();
    }
    // Nazolabial çizgiler
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + sx * 8, cy + 16);
      g.quadraticCurveTo(cx + sx * 13, cy + 25, cx + sx * 11, cy + 35);
      g.stroke();
    }
  }
  if (look.faceMark === 'soot' || look.faceMark === 'grease') {
    const sm = g.createRadialGradient(cx + 16, cy + 13, 1, cx + 16, cy + 13, 11);
    sm.addColorStop(0, look.faceMark === 'grease' ? 'rgba(28, 24, 20, 0.45)' : 'rgba(48, 42, 36, 0.36)');
    sm.addColorStop(1, 'rgba(40, 34, 28, 0)');
    g.fillStyle = sm;
    g.beginPath();
    g.ellipse(cx + 16, cy + 13, 12, 7, 0.3, 0, Math.PI * 2);
    g.fill();
  }
  if (look.faceMark === 'browScar') {
    g.strokeStyle = 'rgba(130, 72, 58, 0.72)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx - 16, cy - 15);
    g.lineTo(cx - 12, cy - 2);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  faceCache.set(key, tex);
  return tex;
}

/**
 * Yüzey türüne göre fiziksel olarak inandırıcı MeshPhysicalMaterial üretir.
 * Kumaşlarda yumuşak yün parıltısı (sheen), deride hafif cilalı burun (clearcoat),
 * ciltte sıcak alt-yüzey yansıması, metallerde gerçek metalness/roughness haritası.
 */
export function createPbrMaterial(
  color: THREE.ColorRepresentation,
  surface: SurfaceKind,
  opts?: {
    roughness?: number;
    metalness?: number;
    side?: THREE.Side;
    normalScale?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
  },
): THREE.MeshPhysicalMaterial {
  const tex = getSurfaceTextures(surface);
  const c = new THREE.Color(color);
  const mat = new THREE.MeshPhysicalMaterial({
    color: c,
    map: tex?.map ?? null,
    normalMap: tex?.normalMap ?? null,
    normalScale: new THREE.Vector2(
      opts?.normalScale ?? (surface === 'skin' ? 0.22 : surface === 'metal' ? 0.35 : 0.65),
      opts?.normalScale ?? (surface === 'skin' ? 0.22 : surface === 'metal' ? 0.35 : 0.65),
    ),
    roughnessMap: tex?.roughnessMap ?? null,
    roughness:
      opts?.roughness ??
      (surface === 'wool'
        ? 0.94
        : surface === 'denim'
          ? 0.9
          : surface === 'puffer'
            ? 0.56
            : surface === 'leather'
              ? 0.46
              : surface === 'metal'
                ? 0.3
                : surface === 'wood'
                  ? 0.72
                  : 0.58),
    metalness: opts?.metalness ?? (surface === 'metal' ? 0.86 : 0),
    side: opts?.side ?? THREE.FrontSide,
    envMapIntensity: surface === 'metal' ? 1.15 : surface === 'leather' ? 0.85 : 0.55,
  });

  if (surface === 'wool' || surface === 'denim') {
    mat.sheen = 0.48;
    mat.sheenRoughness = 0.78;
    mat.sheenColor = c.clone().lerp(new THREE.Color('#efe4d2'), 0.45);
  } else if (surface === 'puffer') {
    mat.sheen = 0.28;
    mat.sheenRoughness = 0.55;
    mat.sheenColor = c.clone().lerp(new THREE.Color('#ffffff'), 0.3);
  } else if (surface === 'leather') {
    mat.clearcoat = 0.18;
    mat.clearcoatRoughness = 0.42;
  } else if (surface === 'skin') {
    mat.sheen = 0.26;
    mat.sheenRoughness = 0.68;
    mat.sheenColor = new THREE.Color('#d8876d');
    mat.specularIntensity = 0.38;
  }

  if (opts?.emissive) {
    mat.emissive = new THREE.Color(opts.emissive);
    mat.emissiveIntensity = opts.emissiveIntensity ?? 1.6;
  }
  return mat;
}
