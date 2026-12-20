// Portre-uyumlu 3B karakter tiplemesi (likeness):
// public/art/characters/*.jpg portrelerindeki 10 hayatta kalanın ayırt edici yüz, saç, sakal,
// gözlük, başlık ve yaka/kıyafet imzalarını Rocketbox avatarlarının gerçek yüz kemiklerine
// (Bip01_LEye, Bip01_REye, Bip01_MUpperLip, Bip01_MBottomLip, Bip01_MMiddleEyebrow vb.) milimetrik oturtur.
import * as THREE from 'three';
import type { ArchetypeId } from '@kusatma/rules';

export type BeardKind = 'none' | 'lightStubble' | 'heavyStubble' | 'shortFull' | 'grizzledFull' | 'elderFull';
export type HairAccentKind =
  | 'none'
  | 'whiteReceding'
  | 'lowBun'
  | 'greyNapeBun'
  | 'tiedBack'
  | 'wavyShoulder'
  | 'choppyBob'
  | 'crewCut'
  | 'messyShort'
  | 'tousledShort';
export type HeadgearKind = 'none' | 'flatcap' | 'headlamp';
export type CollarKind =
  | 'none'
  | 'shawlCardigan'
  | 'turtleneckLabcoat'
  | 'knitCowl'
  | 'poppedField'
  | 'poppedWork'
  | 'parkaHood'
  | 'overcoatLapel'
  | 'pufferCollar'
  | 'hoodieCowl';

export interface MaterialGrade {
  /** Saç/şakak ağartma gücü (0..1) — yaşlı ve kır saçlı portreler için. */
  hairSilver: number;
  /** Açık saçlı avatarı portredeki koyu tona çekme gücü (0..1). */
  hairDarken: number;
  /** Yarı saydam saç kartlarının (*_opacity) tonu. */
  hairOpacityTint?: string;
  /** Üst gövde giysisini portre paletine yaklaştıran renk geçişi (ten korunur). */
  coatColor?: string;
  coatStrength?: number;
}

export interface LikenessSpec {
  sex: 'f' | 'm';
  age: number;
  beard: BeardKind;
  beardColor?: string;
  beardShadow?: string;
  brows: 'none' | 'bushy' | 'strong';
  browColor?: string;
  scar?: 'rightBrow';
  glasses?: 'wireRect';
  headgear: HeadgearKind;
  hairAccent: HairAccentKind;
  hairColor: string;
  hairHighlight?: string;
  collar: CollarKind;
  collarColor: string;
  collarAccent?: string;
  grade: MaterialGrade;
}

/** 10 portrenin birebir görsel denetimine dayalı tipleme tablosu. */
export const CHARACTER_LIKENESS: Record<ArchetypeId, LikenessSpec> = {
  // Hasan Erdem — 71: gür ak sakal & bıyık, gümüş-beyaz taranmış saç, kalın örgü hırka & ekose atkı
  retiree: {
    sex: 'm',
    age: 71,
    beard: 'elderFull',
    beardColor: '#d8d3c9',
    beardShadow: '#b4aea3',
    brows: 'bushy',
    browColor: '#cbc5ba',
    headgear: 'none',
    hairAccent: 'whiteReceding',
    hairColor: '#d4cfc5',
    hairHighlight: '#e3dfd6',
    collar: 'shawlCardigan',
    collarColor: '#63594b',
    collarAccent: '#6b382f',
    grade: {
      hairSilver: 0.94,
      hairDarken: 0,
      hairOpacityTint: '#d5d0c6',
      coatColor: '#6a5f50',
      coatStrength: 0.44,
    },
  },
  // Tüccar — 52: koyu yün kasket, kırçıllı tam sakal & bıyık, koyu palto & çapraz deri çanta kayışı
  merchant: {
    sex: 'm',
    age: 52,
    beard: 'grizzledFull',
    beardColor: '#5c564f',
    beardShadow: '#3f3a35',
    brows: 'strong',
    browColor: '#48433d',
    headgear: 'flatcap',
    hairAccent: 'none',
    hairColor: '#565048',
    hairHighlight: '#807a72',
    collar: 'overcoatLapel',
    collarColor: '#373a3f',
    collarAccent: '#3d3530',
    grade: {
      hairSilver: 0.42,
      hairDarken: 0,
      hairOpacityTint: '#5d574f',
      coatColor: '#373a40',
      coatStrength: 0.48,
    },
  },
  // Gazi — 48: kırlaşmış kısa asker tıraşı, sert kirli sakal, sağ kaş yarası, dik yaka haki saha ceketi & apolet
  veteran: {
    sex: 'm',
    age: 48,
    beard: 'heavyStubble',
    beardColor: '#555049',
    beardShadow: '#3b3732',
    brows: 'strong',
    browColor: '#4b463f',
    scar: 'rightBrow',
    headgear: 'none',
    hairAccent: 'crewCut',
    hairColor: '#756f66',
    hairHighlight: '#9a948a',
    collar: 'poppedField',
    collarColor: '#4c5543',
    collarAccent: '#3a4233',
    grade: {
      hairSilver: 0.52,
      hairDarken: 0,
      hairOpacityTint: '#7a746c',
      coatColor: '#4d5644',
      coatStrength: 0.5,
    },
  },
  // Tamirci — 40: dağınık koyu kısa saç, gür kısa koyu sakal & bıyık, kalkık yakalı iş ceketi
  mechanic: {
    sex: 'm',
    age: 40,
    beard: 'shortFull',
    beardColor: '#2e2722',
    beardShadow: '#1e1916',
    brows: 'strong',
    browColor: '#26201c',
    headgear: 'none',
    hairAccent: 'messyShort',
    hairColor: '#27201c',
    collar: 'poppedWork',
    collarColor: '#3b4651',
    collarAccent: '#2b333b',
    grade: {
      hairSilver: 0.08,
      hairDarken: 0.4,
      hairOpacityTint: '#2b241f',
      coatColor: '#3c4752',
      coatStrength: 0.46,
    },
  },
  // Atlet — 28: koyu kısa dağınık saç, hafif genç kirli sakal, şişme yelek & çizgili spor kollar
  athlete: {
    sex: 'm',
    age: 28,
    beard: 'lightStubble',
    beardColor: '#39322c',
    beardShadow: '#2a2420',
    brows: 'none',
    headgear: 'none',
    hairAccent: 'tousledShort',
    hairColor: '#251e1a',
    collar: 'pufferCollar',
    collarColor: '#3d4c48',
    collarAccent: '#2b3233',
    grade: {
      hairSilver: 0,
      hairDarken: 0.32,
      hairOpacityTint: '#2a231e',
      coatColor: '#3d4c48',
      coatStrength: 0.44,
    },
  },
  // Doktor — 36: alçak dağınık koyu topuz, kalın koyu boğazlı kazak üstüne kırık beyaz önlük yakası & stetoskop
  doctor: {
    sex: 'f',
    age: 36,
    beard: 'none',
    brows: 'none',
    headgear: 'none',
    hairAccent: 'lowBun',
    hairColor: '#241d19',
    hairHighlight: '#362d27',
    collar: 'turtleneckLabcoat',
    collarColor: '#aba496',
    collarAccent: '#292c30',
    grade: {
      hairSilver: 0,
      hairDarken: 0.48,
      hairOpacityTint: '#28201b',
      coatColor: '#ada698',
      coatStrength: 0.56,
    },
  },
  // Aşçı — 55: kırlaşmış koyu saç & ensede topuz, kalın örgü kazak yakası, askılı kanvas mutfak önlüğü
  cook: {
    sex: 'f',
    age: 55,
    beard: 'none',
    brows: 'none',
    headgear: 'none',
    hairAccent: 'greyNapeBun',
    hairColor: '#59524b',
    hairHighlight: '#908a80',
    collar: 'knitCowl',
    collarColor: '#664d41',
    collarAccent: '#523d33',
    grade: {
      hairSilver: 0.58,
      hairDarken: 0,
      hairOpacityTint: '#7a746c',
      coatColor: '#684f42',
      coatStrength: 0.46,
    },
  },
  // Mühendis — 32: arkadan toplu koyu saç, dikdörtgen metal çerçeveli gözlük, üst kayışlı kafa feneri, kapüşonlu parka & göğüste telsiz
  engineer: {
    sex: 'f',
    age: 32,
    beard: 'none',
    brows: 'none',
    glasses: 'wireRect',
    headgear: 'headlamp',
    hairAccent: 'tiedBack',
    hairColor: '#29211d',
    collar: 'parkaHood',
    collarColor: '#5b5343',
    collarAccent: '#463f33',
    grade: {
      hairSilver: 0,
      hairDarken: 0.38,
      hairOpacityTint: '#2d241f',
      coatColor: '#5c5343',
      coatStrength: 0.46,
    },
  },
  // Gazeteci — 34: omuz hizasında dalgalı koyu kumral saç, kalkık yakalı saha ceketi, çapraz askı & basın not defteri
  journalist: {
    sex: 'f',
    age: 34,
    beard: 'none',
    brows: 'none',
    headgear: 'none',
    hairAccent: 'wavyShoulder',
    hairColor: '#30241d',
    hairHighlight: '#47362b',
    collar: 'poppedField',
    collarColor: '#5a4c3e',
    collarAccent: '#44392e',
    grade: {
      hairSilver: 0,
      hairDarken: 0.3,
      hairOpacityTint: '#362921',
      coatColor: '#594b3d',
      coatStrength: 0.46,
    },
  },
  // Öğrenci — 21: kısa dağınık koyu pixie-bob saç, kalın örgü boyunluk/atkı, kapüşonlu ceket & kol yaması
  student: {
    sex: 'f',
    age: 21,
    beard: 'none',
    brows: 'none',
    headgear: 'none',
    hairAccent: 'choppyBob',
    hairColor: '#211c19',
    hairHighlight: '#332c27',
    collar: 'hoodieCowl',
    collarColor: '#484d57',
    collarAccent: '#3d3936',
    grade: {
      hairSilver: 0,
      hairDarken: 0.5,
      hairOpacityTint: '#241f1c',
      coatColor: '#484d57',
      coatStrength: 0.46,
    },
  },
};

/** Baş kemiğine (Bip01_Head) göre yerel yüz koordinatları (+X sol, +Y yukarı, +Z ön; birim metre). */
export interface FaceFrame {
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  browY: number;
  browZ: number;
  outerBrowX: number;
  outerBrowZ: number;
  noseY: number;
  noseZ: number;
  upperLipY: number;
  upperLipZ: number;
  bottomLipY: number;
  bottomLipZ: number;
  mouthCornerX: number;
  mouthCornerY: number;
  mouthCornerZ: number;
  cheekX: number;
  cheekY: number;
  cheekZ: number;
  skullW: number;
  skullD: number;
  crownY: number;
}

const DEFAULT_MALE_FACE: FaceFrame = {
  eyeX: 0.0319,
  eyeY: 0.099,
  eyeZ: 0.0859,
  browY: 0.1105,
  browZ: 0.1182,
  outerBrowX: 0.0493,
  outerBrowZ: 0.1009,
  noseY: 0.0676,
  noseZ: 0.1337,
  upperLipY: 0.0323,
  upperLipZ: 0.1246,
  bottomLipY: 0.0196,
  bottomLipZ: 0.1248,
  mouthCornerX: 0.0277,
  mouthCornerY: 0.0242,
  mouthCornerZ: 0.1121,
  cheekX: 0.0414,
  cheekY: 0.0692,
  cheekZ: 0.1082,
  skullW: 0.084,
  skullD: 0.106,
  crownY: 0.21,
};

const DEFAULT_FEMALE_FACE: FaceFrame = {
  eyeX: 0.03,
  eyeY: 0.0897,
  eyeZ: 0.0855,
  browY: 0.1018,
  browZ: 0.1104,
  outerBrowX: 0.047,
  outerBrowZ: 0.0944,
  noseY: 0.0619,
  noseZ: 0.1245,
  upperLipY: 0.0292,
  upperLipZ: 0.1159,
  bottomLipY: 0.0165,
  bottomLipZ: 0.1236,
  mouthCornerX: 0.0265,
  mouthCornerY: 0.0217,
  mouthCornerZ: 0.1042,
  cheekX: 0.0395,
  cheekY: 0.0635,
  cheekZ: 0.1009,
  skullW: 0.079,
  skullD: 0.099,
  crownY: 0.198,
};

/**
 * Dinlenme duruşundaki (T-pose) Rocketbox yüz kemiklerinden gerçek yüz ölçülerini çıkarır.
 * Basit test iskeletlerinde yüz kemikleri yoksa ölçülmüş Rocketbox varsayılanına döner.
 */
export function extractFaceFrame(
  headOrigin: THREE.Vector3,
  fwd: THREE.Vector3,
  leftDir: THREE.Vector3,
  sex: 'f' | 'm',
  findBone: (name: string) => THREE.Object3D | null,
): FaceFrame {
  const base = sex === 'f' ? { ...DEFAULT_FEMALE_FACE } : { ...DEFAULT_MALE_FACE };
  const up = new THREE.Vector3(0, 1, 0);
  const rel = (name: string): THREE.Vector3 | null => {
    const b = findBone(name);
    if (!b) return null;
    const d = b.getWorldPosition(new THREE.Vector3()).sub(headOrigin);
    return new THREE.Vector3(d.dot(leftDir), d.dot(up), d.dot(fwd));
  };

  const lEye = rel('Bip01_LEye');
  const rEye = rel('Bip01_REye');
  if (lEye && rEye) {
    base.eyeX = Math.max(0.024, Math.abs(lEye.x - rEye.x) * 0.5);
    base.eyeY = (lEye.y + rEye.y) * 0.5;
    base.eyeZ = (lEye.z + rEye.z) * 0.5;
  }
  const brow = rel('Bip01_MMiddleEyebrow');
  if (brow) {
    base.browY = brow.y;
    base.browZ = brow.z;
  }
  const lOut = rel('Bip01_LOuterEyebrow');
  if (lOut) {
    base.outerBrowX = Math.abs(lOut.x);
    base.outerBrowZ = lOut.z;
  }
  const nose = rel('Bip01_MNose');
  if (nose) {
    base.noseY = nose.y;
    base.noseZ = nose.z;
  }
  const uLip = rel('Bip01_MUpperLip');
  if (uLip) {
    base.upperLipY = uLip.y;
    base.upperLipZ = uLip.z;
  }
  const bLip = rel('Bip01_MBottomLip');
  if (bLip) {
    base.bottomLipY = bLip.y;
    base.bottomLipZ = bLip.z;
  }
  const mCorner = rel('Bip01_LMouthCorner');
  if (mCorner) {
    base.mouthCornerX = Math.abs(mCorner.x);
    base.mouthCornerY = mCorner.y;
    base.mouthCornerZ = mCorner.z;
  }
  const cheek = rel('Bip01_LCheek');
  if (cheek) {
    base.cheekX = Math.abs(cheek.x);
    base.cheekY = cheek.y;
    base.cheekZ = cheek.z;
  }
  return base;
}

/** Paylaşılan ince saç/sakal lifi dokusu (mat, doğal tel dokusu verir; sunucu/testte null). */
let sharedHairTex: THREE.CanvasTexture | null | undefined;
function hairFiberTexture(): THREE.CanvasTexture | null {
  if (sharedHairTex !== undefined) return sharedHairTex;
  if (typeof document === 'undefined') {
    sharedHairTex = null;
    return null;
  }
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  const g = cv.getContext('2d');
  if (!g) {
    sharedHairTex = null;
    return null;
  }
  const img = g.createImageData(s, s);
  let seed = 7331;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cols = Array.from({ length: s }, () => 210 + (rnd() - 0.5) * 44);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const streak = cols[x]! + Math.sin((y / s) * Math.PI * 6 + x * 0.7) * 8 + (rnd() - 0.5) * 14;
      const v = Math.max(155, Math.min(255, Math.round(streak)));
      const i = (y * s + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  sharedHairTex = t;
  return t;
}

function hairMat(color: string, rough = 0.92): THREE.MeshStandardMaterial {
  const tex = hairFiberTexture();
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: 0.02,
    ...(tex ? { map: tex } : {}),
  });
}

function clothMat(color: string, rough = 0.93): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

function metalMat(color: string, rough = 0.36, metal = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/**
 * Yüzdeki sakal, bıyık ve favori hacmi: çene, yanak ve üst dudak kemiklerine oturan çok parçalı organik form.
 */
function appendBeard(group: THREE.Group, spec: LikenessSpec, f: FaceFrame): void {
  if (spec.beard === 'none') return;
  const mainColor = spec.beardColor ?? spec.hairColor;
  const shadowColor = spec.beardShadow ?? mainColor;
  const mMain = hairMat(mainColor, 0.93);
  const mShadow = hairMat(shadowColor, 0.95);

  const chinY = f.bottomLipY - 0.026;
  const chinZ = f.bottomLipZ - 0.008;

  if (spec.beard === 'elderFull') {
    // Hasan: gür, dolgun gümüş-beyaz tam sakal + kalın aşağı kıvrılan bıyık + şakak favorileri
    const beardGrp = new THREE.Group();
    beardGrp.name = 'likenessBeard';

    // 1) Ana çene sakalı (dolgun, yuvarlatılmış, çene altından hafif sarkan organik kütle)
    const chinMain = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), mMain);
    chinMain.scale.set(1.12, 1.08, 0.84);
    chinMain.position.set(0, chinY - 0.006, chinZ - 0.008);
    beardGrp.add(chinMain);

    // Çene altı gölge hacmi (boğaza yumuşak geçiş)
    const underChin = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), mShadow);
    underChin.scale.set(1.18, 0.72, 1.05);
    underChin.position.set(0, chinY - 0.024, chinZ - 0.036);
    beardGrp.add(underChin);

    // Alt dudak altı tutam (soul patch)
    const soulPatch = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), mMain);
    soulPatch.scale.set(1.25, 0.9, 0.65);
    soulPatch.position.set(0, f.bottomLipY - 0.011, f.bottomLipZ - 0.001);
    beardGrp.add(soulPatch);

    // 2) Çene hattı & yanak sakalı (iki yanda çeneden kulak önü favorilere yükselen kıvrımlı şeritler)
    for (const sx of [-1, 1]) {
      const jawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.016, chinY - 0.008, chinZ - 0.006),
        new THREE.Vector3(sx * 0.048, chinY + 0.004, chinZ - 0.024),
        new THREE.Vector3(sx * 0.068, f.mouthCornerY + 0.012, f.mouthCornerZ - 0.046),
        new THREE.Vector3(sx * 0.075, f.cheekY - 0.004, f.cheekZ - 0.064),
        new THREE.Vector3(sx * 0.077, f.eyeY - 0.006, 0.032),
      ]);
      const jawTube = new THREE.Mesh(new THREE.TubeGeometry(jawCurve, 16, 0.021, 8, false), mMain);
      jawTube.scale.set(0.95, 1.08, 1);
      beardGrp.add(jawTube);

      // Yanak üst geçiş dolgunluğu
      const cheekFill = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), mMain);
      cheekFill.scale.set(0.75, 1.05, 1.05);
      cheekFill.position.set(sx * 0.056, f.mouthCornerY + 0.008, f.mouthCornerZ - 0.024);
      beardGrp.add(cheekFill);

      // Çene alt kenar gölgesi
      const jawUnder = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), mShadow);
      jawUnder.scale.set(0.9, 0.72, 1.2);
      jawUnder.position.set(sx * 0.042, chinY - 0.018, chinZ - 0.034);
      beardGrp.add(jawUnder);
    }

    // 3) Gür gümüş-beyaz bıyık (üst dudak boyunca sağa ve sola doğal kıvrılan iki kanat)
    for (const sx of [-1, 1]) {
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.003, f.upperLipY + 0.009, f.upperLipZ + 0.005),
        new THREE.Vector3(sx * 0.019, f.upperLipY + 0.006, f.upperLipZ + 0.001),
        new THREE.Vector3(sx * 0.034, f.mouthCornerY - 0.002, f.mouthCornerZ - 0.004),
        new THREE.Vector3(sx * 0.039, f.mouthCornerY - 0.015, f.mouthCornerZ - 0.014),
      ]);
      const wing = new THREE.Mesh(new THREE.TubeGeometry(mCurve, 10, 0.0105, 8, false), mMain);
      beardGrp.add(wing);
    }

    group.add(beardGrp);
    return;
  }

  if (spec.beard === 'grizzledFull' || spec.beard === 'shortFull') {
    // Tüccar (kırçıllı kesik tam sakal) ve Tamirci (kısa koyu gür sakal)
    const isGrizzled = spec.beard === 'grizzledFull';
    const beardGrp = new THREE.Group();
    beardGrp.name = 'likenessBeard';
    const chinHighlight = isGrizzled && spec.hairHighlight ? hairMat(spec.hairHighlight, 0.93) : mMain;

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), chinHighlight);
    chin.scale.set(1.12, 0.96, 0.74);
    chin.position.set(0, chinY + 0.001, chinZ - 0.007);
    beardGrp.add(chin);

    const under = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 8), mShadow);
    under.scale.set(1.14, 0.64, 1.0);
    under.position.set(0, chinY - 0.016, chinZ - 0.032);
    beardGrp.add(under);

    for (const sx of [-1, 1]) {
      const jawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.015, chinY - 0.002, chinZ - 0.007),
        new THREE.Vector3(sx * 0.045, chinY + 0.007, chinZ - 0.025),
        new THREE.Vector3(sx * 0.065, f.mouthCornerY + 0.01, f.mouthCornerZ - 0.045),
        new THREE.Vector3(sx * 0.073, f.cheekY - 0.005, f.cheekZ - 0.064),
        new THREE.Vector3(sx * 0.075, f.eyeY - 0.014, 0.034),
      ]);
      const jaw = new THREE.Mesh(new THREE.TubeGeometry(jawCurve, 14, isGrizzled ? 0.016 : 0.0145, 7, false), mMain);
      jaw.scale.set(0.88, 1.02, 1);
      beardGrp.add(jaw);

      const cheekPatch = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mMain);
      cheekPatch.scale.set(0.62, 0.95, 1.0);
      cheekPatch.position.set(sx * 0.054, f.mouthCornerY + 0.006, f.mouthCornerZ - 0.024);
      beardGrp.add(cheekPatch);

      // Bıyık
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.003, f.upperLipY + 0.008, f.upperLipZ + 0.003),
        new THREE.Vector3(sx * 0.018, f.upperLipY + 0.005, f.upperLipZ - 0.001),
        new THREE.Vector3(sx * 0.032, f.mouthCornerY - 0.002, f.mouthCornerZ - 0.005),
      ]);
      const wing = new THREE.Mesh(new THREE.TubeGeometry(mCurve, 8, 0.008, 7, false), mMain);
      beardGrp.add(wing);
    }

    group.add(beardGrp);
    return;
  }

  // heavyStubble (Gazi) & lightStubble (Atlet): yüze yakın oturan ince kirli sakal konturu
  const heavy = spec.beard === 'heavyStubble';
  const stubGrp = new THREE.Group();
  stubGrp.name = 'likenessBeard';
  const stubMat = hairMat(mainColor, 0.96);

  const chinCap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), stubMat);
  chinCap.scale.set(1.06, 0.78, 0.56);
  chinCap.position.set(0, chinY + 0.004, chinZ - 0.009);
  stubGrp.add(chinCap);

  for (const sx of [-1, 1]) {
    const jawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.015, chinY + 0.003, chinZ - 0.011),
      new THREE.Vector3(sx * 0.044, chinY + 0.01, chinZ - 0.028),
      new THREE.Vector3(sx * 0.064, f.mouthCornerY + 0.012, f.mouthCornerZ - 0.048),
      new THREE.Vector3(sx * 0.072, f.cheekY - 0.012, 0.044),
    ]);
    const r = heavy ? 0.0105 : 0.0075;
    const jaw = new THREE.Mesh(new THREE.TubeGeometry(jawCurve, 12, r, 6, false), stubMat);
    jaw.scale.set(0.75, 0.95, 1);
    stubGrp.add(jaw);

    if (heavy) {
      const lipShadow = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.004, f.upperLipY + 0.006, f.upperLipZ),
        new THREE.Vector3(sx * 0.024, f.mouthCornerY + 0.003, f.mouthCornerZ - 0.004),
      ]);
      stubGrp.add(new THREE.Mesh(new THREE.TubeGeometry(lipShadow, 6, 0.0052, 6, false), stubMat));
    }
  }
  group.add(stubGrp);
}

/** Belirgin kaşlar (Hasan'ın ak gür kaşları, Gazi/Tüccar/Tamirci'nin sert kaşları) ve kaş yarası. */
function appendBrowsAndMarks(group: THREE.Group, spec: LikenessSpec, f: FaceFrame): void {
  if (spec.brows !== 'none') {
    const bm = hairMat(spec.browColor ?? spec.hairColor, 0.92);
    const r = spec.brows === 'bushy' ? 0.0058 : 0.0042;
    for (const sx of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.014, f.browY + 0.003, f.browZ + 0.002),
        new THREE.Vector3(sx * 0.032, f.browY + 0.006, f.browZ - 0.003),
        new THREE.Vector3(sx * (f.outerBrowX + 0.003), f.browY + 0.001, f.outerBrowZ + 0.002),
      ]);
      const brow = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, r, 6, false), bm);
      brow.scale.set(1, 0.78, 0.8);
      group.add(brow);
    }
  }

  if (spec.scar === 'rightBrow') {
    // Gazi'nin sağ kaşındaki dikey yara izi
    const scar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0022, 0.018, 3, 6),
      new THREE.MeshStandardMaterial({ color: '#7d4d42', roughness: 0.78 }),
    );
    scar.position.set(-0.032, f.browY + 0.005, f.browZ - 0.001);
    scar.rotation.z = 0.22;
    group.add(scar);
  }
}

/** Mühendis'in portresindeki dikdörtgen ince metal çerçeveli gözlük. */
function appendGlasses(group: THREE.Group, spec: LikenessSpec, f: FaceFrame): void {
  if (spec.glasses !== 'wireRect') return;
  const g = new THREE.Group();
  g.name = 'likenessGlasses';

  const frameM = metalMat('#24272c', 0.34, 0.75);
  const lensM = new THREE.MeshPhysicalMaterial({
    color: '#d8e4ec',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const zPlane = f.browZ + 0.007;
  const hw = 0.0225;
  const hh = 0.0165;
  const r = 0.0018;

  for (const sx of [-1, 1]) {
    const cx = sx * (f.eyeX + 0.003);
    const cy = f.eyeY + 0.001;
    // Yuvarlatılmış dikdörtgen çerçeve halkası
    const pts = [
      new THREE.Vector3(cx - hw, cy + hh * 0.75, zPlane),
      new THREE.Vector3(cx - hw * 0.65, cy + hh, zPlane + 0.001),
      new THREE.Vector3(cx + hw * 0.65, cy + hh, zPlane + 0.001),
      new THREE.Vector3(cx + hw, cy + hh * 0.75, zPlane),
      new THREE.Vector3(cx + hw * 0.96, cy - hh * 0.65, zPlane - 0.002),
      new THREE.Vector3(cx + hw * 0.55, cy - hh, zPlane - 0.002),
      new THREE.Vector3(cx - hw * 0.55, cy - hh, zPlane - 0.002),
      new THREE.Vector3(cx - hw * 0.96, cy - hh * 0.65, zPlane - 0.002),
    ];
    const rimCurve = new THREE.CatmullRomCurve3(pts, true);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 24, r, 6, true), frameM));

    // İnce yansımalı cam
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.85, hh * 1.85), lensM);
    lens.position.set(cx, cy, zPlane - 0.001);
    lens.renderOrder = 2;
    g.add(lens);

    // Kulağa uzanan gözlük sapı
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + sx * hw, cy + hh * 0.45, zPlane - 0.002),
      new THREE.Vector3(sx * (f.skullW * 0.95), cy + hh * 0.42, zPlane * 0.55),
      new THREE.Vector3(sx * (f.skullW * 0.98), cy + hh * 0.35, 0.015),
      new THREE.Vector3(sx * (f.skullW * 0.92), cy - 0.012, -0.012),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, r * 0.9, 5, false), frameM));
  }

  // Burun köprüsü
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-(f.eyeX + 0.003 - hw), f.eyeY + hh * 0.42, zPlane),
    new THREE.Vector3(0, f.eyeY + hh * 0.62, zPlane + 0.004),
    new THREE.Vector3(f.eyeX + 0.003 - hw, f.eyeY + hh * 0.42, zPlane),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 8, r, 5, false), frameM));

  group.add(g);
}

/** Tüccar'ın yün kasketi (flatcap) ve Mühendis'in üst kayışlı kafa feneri. */
function appendHeadgear(group: THREE.Group, spec: LikenessSpec, f: FaceFrame): void {
  if (spec.headgear === 'flatcap') {
    const cap = new THREE.Group();
    cap.name = 'likenessFlatcap';
    const wool = clothMat('#393632', 0.94);
    const bandMat = clothMat('#2d2a27', 0.95);

    // Kasket kubbesi: hafif öne eğimli, 8 panelli geniş kasket silueti
    const crownGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    crownGeo.scale(f.skullW * 1.24, 0.088, f.skullD * 1.26);
    const crown = new THREE.Mesh(crownGeo, wool);
    crown.position.set(0, f.browY + 0.036, 0.006);
    crown.rotation.x = 0.14;
    cap.add(crown);

    // Kasket alt şeridi (başı kavrayan kasnak)
    const bandGeo = new THREE.CylinderGeometry(f.skullW * 1.12, f.skullW * 1.07, 0.03, 20, 1, true);
    bandGeo.scale(1, 1, f.skullD / f.skullW);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.set(0, f.browY + 0.034, -0.002);
    band.rotation.x = 0.12;
    cap.add(band);

    // Öne uzanan kavisli kasket siperi (visor)
    const brimGeo = new THREE.CylinderGeometry(
      f.skullW * 1.06,
      f.skullW * 1.08,
      0.011,
      18,
      1,
      false,
      -Math.PI * 0.44,
      Math.PI * 0.88,
    );
    brimGeo.scale(1, 1, 0.92);
    const brim = new THREE.Mesh(brimGeo, bandMat);
    brim.position.set(0, f.browY + 0.021, f.browZ * 0.58);
    brim.rotation.x = 0.24;
    cap.add(brim);

    // Kasket tepe düğmesi
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), bandMat);
    btn.position.set(0, f.browY + 0.124, 0.006);
    btn.rotation.x = 0.14;
    cap.add(btn);

    group.add(cap);
    return;
  }

  if (spec.headgear === 'headlamp') {
    const lamp = new THREE.Group();
    lamp.name = 'likenessHeadlamp';
    const strapM = clothMat('#2a2d32', 0.88);
    const bodyM = metalMat('#3c4148', 0.48, 0.38);
    const ledM = new THREE.MeshStandardMaterial({
      color: '#fff6d6',
      roughness: 0.2,
      emissive: new THREE.Color('#ffe29c'),
      emissiveIntensity: 1.35,
    });

    const strapY = f.browY + 0.03;
    const strapGeo = new THREE.CylinderGeometry(f.skullW * 1.12, f.skullW * 1.12, 0.025, 22, 1, true);
    strapGeo.scale(1, 1, (f.skullD * 1.12) / (f.skullW * 1.12));
    const strap = new THREE.Mesh(strapGeo, strapM);
    strap.position.set(0, strapY, 0.002);
    strap.rotation.x = 0.08;
    lamp.add(strap);

    // Portredeki gibi tepe üzerinden geçen orta sabitleme kayışı
    const topArch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, strapY + 0.005, f.browZ + 0.003),
      new THREE.Vector3(0, f.crownY + 0.006, 0.045),
      new THREE.Vector3(0, f.crownY + 0.012, -0.015),
      new THREE.Vector3(0, strapY + 0.004, -f.skullD * 1.08),
    ]);
    const topStrap = new THREE.Mesh(new THREE.TubeGeometry(topArch, 16, 0.009, 6, false), strapM);
    topStrap.scale.set(1.4, 0.5, 1);
    lamp.add(topStrap);

    // Yan toka + alın lamba gövdesi + parlayan LED merceği
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.03, 0.026), bodyM);
    housing.position.set(0, strapY + 0.002, f.browZ + 0.01);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.008, 12).rotateX(Math.PI / 2), metalMat('#686e76', 0.35, 0.65));
    bezel.position.set(0, strapY + 0.002, f.browZ + 0.022);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.01, 12), ledM);
    lens.position.set(0, strapY + 0.002, f.browZ + 0.027);
    lamp.add(housing, bezel, lens);

    group.add(lamp);
  }
}

/** Portrelere özgü 3B saç hacimleri (Hasan'ın gümüş taranmış saçı, Doktor/Aşçı topuzu, Gazeteci dalgalı bob, Öğrenci kısa bob vb.). */
function appendHairAccent(group: THREE.Group, spec: LikenessSpec, f: FaceFrame): void {
  if (spec.hairAccent === 'none') return;
  const hGrp = new THREE.Group();
  hGrp.name = 'likenessHair';
  const mainM = hairMat(spec.hairColor, 0.88);
  const hiM = hairMat(spec.hairHighlight ?? spec.hairColor, 0.9);

  switch (spec.hairAccent) {
    case 'whiteReceding': {
      // Hasan: geriye taranmış gümüş-beyaz üst saç + kulak üstü beyaz şakaklar + ense saçı
      const crownGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
      crownGeo.scale(f.skullW * 1.07, 0.085, f.skullD * 1.08);
      const crown = new THREE.Mesh(crownGeo, mainM);
      crown.position.set(0, f.browY + 0.028, -0.016);
      crown.rotation.x = -0.14;
      hGrp.add(crown);

      // Alın üstünde hafif geriye taranmış gümüş dalga
      const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), hiM);
      sweep.scale.set(1.25, 0.52, 1.3);
      sweep.position.set(0.006, f.crownY - 0.018, 0.018);
      hGrp.add(sweep);

      // Kulak üstü ve şakak beyaz saç yanları
      for (const sx of [-1, 1]) {
        const temple = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mainM);
        temple.scale.set(0.55, 1.45, 1.9);
        temple.position.set(sx * (f.skullW * 0.98), f.eyeY + 0.032, -0.012);
        hGrp.add(temple);
      }

      // Ense saçı
      const back = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), mainM);
      back.scale.set(1.12, 1.15, 0.72);
      back.position.set(0, f.eyeY + 0.015, -f.skullD * 0.74);
      hGrp.add(back);
      break;
    }

    case 'lowBun':
    case 'greyNapeBun': {
      // Doktor (alçak dağınık koyu topuz) ve Aşçı (kırlaşmış ense topuzu)
      const isGrey = spec.hairAccent === 'greyNapeBun';
      const bunY = isGrey ? f.eyeY - 0.022 : f.eyeY - 0.012;
      const bunZ = -f.skullD * 1.08;

      const core = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), mainM);
      core.scale.set(1.1, 0.96, 0.95);
      core.position.set(0, bunY, bunZ);
      hGrp.add(core);

      // Topuz etrafı burgu halkası + doğal hacim tutamı
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 8, 16), isGrey ? hiM : mainM);
      coil.position.set(0, bunY + 0.004, bunZ + 0.012);
      coil.rotation.x = 0.25;
      hGrp.add(coil);

      // Aşçı için üstte kırçıllı saç ayrımı ve şakak tutamları; doktor için yüz kenarı ince tutamlar
      if (isGrey) {
        const capGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
        capGeo.scale(f.skullW * 1.09, 0.084, f.skullD * 1.09);
        const cap = new THREE.Mesh(capGeo, mainM);
        cap.position.set(0, f.browY + 0.022, -0.012);
        hGrp.add(cap);
        for (const sx of [-1, 1]) {
          const streak = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.075, 4, 8), hiM);
          streak.position.set(sx * (f.skullW * 0.85), f.eyeY + 0.03, 0.018);
          streak.rotation.set(0.35, 0, sx * 0.18);
          hGrp.add(streak);
        }
      } else {
        for (const sx of [-1, 1]) {
          const lockCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx * (f.skullW * 0.88), f.browY + 0.02, 0.045),
            new THREE.Vector3(sx * (f.skullW * 0.96), f.cheekY + 0.005, 0.055),
            new THREE.Vector3(sx * (f.skullW * 0.82), f.mouthCornerY - 0.015, 0.048),
          ]);
          hGrp.add(new THREE.Mesh(new THREE.TubeGeometry(lockCurve, 10, 0.0085, 6, false), mainM));
        }
      }
      break;
    }

    case 'tiedBack': {
      // Mühendis: arkadan sıkı toplanmış saç topuzu/at kuyruğu
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mainM);
      knot.position.set(0, f.eyeY - 0.008, -f.skullD * 1.06);
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, f.eyeY - 0.012, -f.skullD * 1.08),
        new THREE.Vector3(0, f.mouthCornerY - 0.01, -f.skullD * 1.16),
        new THREE.Vector3(0, -0.035, -f.skullD * 1.08),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.019, 8, false), mainM);
      hGrp.add(knot, tail);
      break;
    }

    case 'wavyShoulder': {
      // Gazeteci: omuz hizasında dalgalı koyu kumral saç katmanları
      for (const sx of [-1, 1]) {
        const wave = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * (f.skullW * 0.84), f.browY + 0.035, 0.025),
          new THREE.Vector3(sx * (f.skullW * 1.12), f.eyeY - 0.005, 0.028),
          new THREE.Vector3(sx * (f.skullW * 1.04), f.mouthCornerY, 0.012),
          new THREE.Vector3(sx * (f.skullW * 1.14), -0.028, -0.012),
        ]);
        const strand = new THREE.Mesh(new THREE.TubeGeometry(wave, 14, 0.022, 8, false), mainM);
        strand.scale.set(0.72, 1, 1.35);
        hGrp.add(strand);
      }
      const backDrape = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), mainM);
      backDrape.scale.set(1.06, 1.35, 0.62);
      backDrape.position.set(0, f.mouthCornerY + 0.03, -f.skullD * 0.72);
      hGrp.add(backDrape);
      break;
    }

    case 'choppyBob': {
      // Öğrenci: kısa dağınık koyu bob/pixie katmanlar ve hafif yan perçem
      const topVol = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mainM);
      topVol.scale.set(f.skullW * 1.14, 0.095, f.skullD * 1.12);
      topVol.position.set(0, f.browY + 0.024, -0.006);
      hGrp.add(topVol);

      for (const sx of [-1, 1]) {
        const sideBob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mainM);
        sideBob.scale.set(0.58, 1.55, 1.45);
        sideBob.position.set(sx * (f.skullW * 1.02), f.cheekY + 0.01, -0.004);
        hGrp.add(sideBob);
      }
      // Alına düşen dağınık perçem
      const bangCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.028, f.browY + 0.048, f.browZ - 0.012),
        new THREE.Vector3(0.012, f.browY + 0.036, f.browZ + 0.004),
        new THREE.Vector3(0.056, f.browY + 0.002, f.outerBrowZ + 0.006),
      ]);
      hGrp.add(new THREE.Mesh(new THREE.TubeGeometry(bangCurve, 10, 0.013, 6, false), hiM));
      break;
    }

    case 'crewCut': {
      // Gazi: kısa kırçıllı asker tıraşı kabuğu + şakak kırlaşması
      const crew = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mainM);
      crew.scale.set(f.skullW * 1.05, 0.08, f.skullD * 1.05);
      crew.position.set(0, f.browY + 0.028, -0.014);
      hGrp.add(crew);
      for (const sx of [-1, 1]) {
        const greySide = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), hiM);
        greySide.scale.set(0.45, 1.25, 1.65);
        greySide.position.set(sx * (f.skullW * 0.96), f.eyeY + 0.03, -0.01);
        hGrp.add(greySide);
      }
      break;
    }

    case 'messyShort':
    case 'tousledShort': {
      // Tamirci & Atlet: üstte doğal dokulu koyu kısa saç hacmi
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), mainM);
      tuft.scale.set(1.16, 0.65, 1.32);
      tuft.position.set(0, f.crownY - 0.02, 0.005);
      hGrp.add(tuft);
      break;
    }
  }

  group.add(hGrp);
}

/**
 * Baş kemiğine bağlanacak tüm portre yüz/saç/gözlük/başlık imzasını kurar.
 */
export function buildHeadLikenessGroup(archetype: ArchetypeId, frame: FaceFrame): THREE.Group {
  const spec = CHARACTER_LIKENESS[archetype];
  const g = new THREE.Group();
  g.name = `likenessHead_${archetype}`;
  appendBeard(g, spec, frame);
  appendBrowsAndMarks(g, spec, frame);
  appendGlasses(g, spec, frame);
  appendHeadgear(g, spec, frame);
  appendHairAccent(g, spec, frame);
  return g;
}

/**
 * Boyun/yaka imza grubu (Bip01_Neck veya Spine2 üstüne bağlanır):
 * Hasan'ın şal yakalı örgü hırkası + ekose atkısı, Doktor'un boğazlı kazağı + önlük yakası,
 * Öğrenci'nin kalın örgü boyunluğu + kapüşonu, Gazi/Tamirci/Gazeteci'nin kalkık ceketi vb.
 */
export function buildCollarLikenessGroup(archetype: ArchetypeId, torso: number): THREE.Group | null {
  const spec = CHARACTER_LIKENESS[archetype];
  if (spec.collar === 'none') return null;

  const g = new THREE.Group();
  g.name = `likenessCollar_${archetype}`;
  const mainM = clothMat(spec.collarColor, 0.93);
  const accM = clothMat(spec.collarAccent ?? spec.collarColor, 0.94);

  switch (spec.collar) {
    case 'shawlCardigan': {
      // Hasan: ekose koyu atkı + kalın örgü şal yaka
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.03, 10, 18), accM);
      scarf.rotation.x = Math.PI / 2 - 0.08;
      scarf.position.set(0, -0.018, 0.012);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.012, 8, 18), clothMat('#383430', 0.95));
      stripe.rotation.x = Math.PI / 2 - 0.08;
      stripe.position.set(0, -0.012, 0.014);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.16, 0.02), accM);
      tail.position.set(0.026, -0.105, 0.098);
      tail.rotation.z = 0.08;
      g.add(scarf, stripe, tail);

      // İki yanda kalın örgü şal yaka kanatları
      for (const sx of [-1, 1]) {
        const shawl = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.14, 5, 10), mainM);
        shawl.position.set(sx * 0.072, -0.08, 0.084);
        shawl.rotation.set(0.18, 0, sx * -0.26);
        g.add(shawl);
      }
      break;
    }

    case 'turtleneckLabcoat': {
      // Doktor: koyu fitilli boğazlı kazak + açık kırık beyaz önlük yakası
      const turtle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.068, 18), accM);
      turtle.position.set(0, -0.008, 0.008);
      const fold = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 18), accM);
      fold.rotation.x = Math.PI / 2;
      fold.position.set(0, 0.018, 0.008);
      g.add(turtle, fold);

      for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.17, 0.016), mainM);
        lapel.position.set(sx * 0.078, -0.095, 0.085);
        lapel.rotation.set(0.16, sx * 0.28, sx * -0.22);
        g.add(lapel);
      }
      break;
    }

    case 'knitCowl': {
      // Aşçı: kalın örgü boğazlı kazak şalı
      const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.032, 10, 18), mainM);
      cowl.rotation.x = Math.PI / 2 - 0.1;
      cowl.position.set(0, -0.016, 0.01);
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.02, 8, 16), accM);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.set(0, 0.012, 0.006);
      g.add(cowl, ridge);
      break;
    }

    case 'overcoatLapel': {
      // Tüccar: koyu yün atkı + geniş kalkık palto yakası
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.027, 8, 16), accM);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, -0.018, 0.01);
      const backCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.104, 0.11, 0.068, 16, 1, true, Math.PI * 0.35, Math.PI * 1.3),
        mainM,
      );
      backCollar.material.side = THREE.DoubleSide;
      backCollar.position.set(0, -0.005, -0.008);
      g.add(scarf, backCollar);
      for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.018), mainM);
        lapel.position.set(sx * 0.082, -0.102, 0.088);
        lapel.rotation.set(0.14, sx * 0.32, sx * -0.25);
        g.add(lapel);
      }
      break;
    }

    case 'poppedField':
    case 'poppedWork': {
      // Gazi, Tamirci, Gazeteci: kalkık dik yaka
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.102, 0.064, 18, 1, true, Math.PI * 0.22, Math.PI * 1.56),
        mainM,
      );
      collar.material.side = THREE.DoubleSide;
      collar.position.set(0, -0.006, -0.006);
      collar.rotation.x = -0.08;
      g.add(collar);
      break;
    }

    case 'parkaHood': {
      // Mühendis: ensede toplanmış parka kapüşonu + yüksek fermuarlı yaka
      const neckZip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.092, 0.058, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5),
        mainM,
      );
      neckZip.material.side = THREE.DoubleSide;
      neckZip.position.set(0, -0.008, -0.004);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), accM);
      hood.scale.set(1.06, 0.65, 0.92);
      hood.position.set(0, -0.032, -0.095);
      hood.rotation.x = -0.95;
      g.add(neckZip, hood);
      break;
    }

    case 'pufferCollar': {
      // Atlet: kalın dolgulu şişme yelek yakası
      const puff = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.032, 10, 18), mainM);
      puff.rotation.x = Math.PI / 2 - 0.08;
      puff.position.set(0, -0.015, 0.004);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.055, 16), accM);
      inner.position.set(0, -0.012, 0.006);
      g.add(puff, inner);
      break;
    }

    case 'hoodieCowl': {
      // Öğrenci: kalın fitilli örgü boyunluk/atkı + arkada kapüşon
      const cowl1 = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.028, 10, 18), accM);
      cowl1.rotation.x = Math.PI / 2 - 0.08;
      cowl1.position.set(0, -0.015, 0.01);
      const cowl2 = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 8, 18), clothMat('#322f2c', 0.95));
      cowl2.rotation.x = Math.PI / 2 - 0.04;
      cowl2.position.set(0, 0.014, 0.01);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.102, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mainM);
      hood.scale.set(1.04, 0.62, 0.88);
      hood.position.set(0, -0.034, -0.092);
      hood.rotation.x = -0.92;
      g.add(cowl1, cowl2, hood);
      break;
    }
  }

  // Gövde boyutuna göre hafif normalize et (Rocketbox erkek/kadın oran farkı)
  const scale = THREE.MathUtils.clamp(torso / 0.45, 0.86, 1.12);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Gölgelendirici için malzeme renk derecelendirme GLSL parçası üretir (wearShader içine enjekte edilir).
 * - head: saç piksellerini (ten dışı koyu/düşük kromalı alanlar veya üst kafa) ağartır/koyulaştırır.
 * - body: üst gövdedeki giysiyi (y: 0.86..1.58 m) portre paletine yaklaştırır; ellerdeki teni korur.
 */
export function buildGradeGlsl(part: 'body' | 'head', grade?: MaterialGrade): string {
  if (!grade) return '';
  if (part === 'head') {
    const silver = Math.max(0, Math.min(1, grade.hairSilver));
    const darken = Math.max(0, Math.min(1, grade.hairDarken));
    if (silver < 0.01 && darken < 0.01) return '';
    return `
  // Portre uyumlu saç tonu (ten rengi korunur)
  float skinWarm = clamp((c.r - c.b) * 3.8, 0.0, 1.0) * smoothstep(0.14, 0.34, luma);
  float isHairPx = (1.0 - skinWarm) * (1.0 - smoothstep(0.42, 0.72, luma));
  float silverK = ${silver.toFixed(3)} * isHairPx;
  c = mix(c, vec3(0.74, 0.72, 0.68) * (0.68 + 0.55 * luma), silverK);
  float darkK = ${darken.toFixed(3)} * isHairPx;
  c = mix(c, c * vec3(0.54, 0.49, 0.45), darkK);`;
  }
  if (grade.coatColor && (grade.coatStrength ?? 0) > 0.01) {
    const col = new THREE.Color(grade.coatColor);
    const s = Math.max(0, Math.min(0.75, grade.coatStrength ?? 0));
    return `
  // Üst gövde giysisini portre paletine uyarla (el/ten tonlarını koru)
  float upperZone = smoothstep(0.84, 0.96, vWearPos.y) * (1.0 - smoothstep(1.52, 1.66, vWearPos.y));
  float skinHand = clamp((c.r - c.b) * 4.2, 0.0, 1.0) * smoothstep(0.18, 0.42, luma) * smoothstep(0.05, 0.14, c.r - c.g);
  float coatK = ${s.toFixed(3)} * upperZone * (1.0 - skinHand * 0.9);
  vec3 targetCoat = vec3(${col.r.toFixed(3)}, ${col.g.toFixed(3)}, ${col.b.toFixed(3)}) * (0.45 + 1.05 * luma);
  c = mix(c, targetCoat, coatK);`;
  }
  return '';
}
