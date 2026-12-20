// 3B figürün hareketleri: saf matematik (WebGL'siz test edilebilir).
// Her poz, zamana bağlı eklem açıları üretir. Açı işaretleri (figür +Z'ye bakarken):
//  - Uyluk/omuz X eksi: uzuv öne gider. Diz X artı: baldır geriye kırılır. Dirsek X eksi: ön kol öne kırılır.
//  - Sol omuz Z eksi: kol dışa açılır; sağ omuz Z artı: kol dışa açılır.
//  - Omurga X artı: gövde öne eğilir. Baş X artı: aşağı bakar. Y: sağa/sola döner.
import type { ActorGait, ActorPose } from '../components/LivingActors';
import type { ClimbKind } from '../scene/walkers';

export type V3 = [number, number, number];

export interface Joints {
  /** Yön: figürün dönük olduğu açı (radyan, 0 = kameraya). */
  yaw: number;
  /** Kalça yüksekliğine ek (m); zemin çözücüsü ayrıca indirir. */
  lift: number;
  hips: V3;
  spine: V3;
  chest: V3;
  neck: V3;
  head: V3;
  shL: V3;
  elL: number;
  wrL: V3;
  shR: V3;
  elR: number;
  wrR: V3;
  thL: V3;
  knL: number;
  anL: number;
  thR: V3;
  knR: number;
  anR: number;
  breath: number;
}

export const JOINT_KEYS: (keyof Joints)[] = [
  'yaw',
  'lift',
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'shL',
  'elL',
  'wrL',
  'shR',
  'elR',
  'wrR',
  'thL',
  'knL',
  'anL',
  'thR',
  'knR',
  'anR',
  'breath',
];

export function neutral(): Joints {
  return {
    yaw: 0,
    lift: 0,
    hips: [0, 0, 0],
    spine: [0, 0, 0],
    chest: [0, 0, 0],
    neck: [0, 0, 0],
    head: [0, 0, 0],
    shL: [0.02, 0, -0.09],
    elL: -0.18,
    wrL: [0, 0, 0],
    shR: [0.02, 0, 0.09],
    elR: -0.18,
    wrR: [0, 0, 0],
    thL: [0, 0, -0.02],
    knL: 0.04,
    anL: 0,
    thR: [0, 0, 0.02],
    knR: 0.04,
    anR: 0,
    breath: 1,
  };
}

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const frac = (v: number) => v - Math.floor(v);

/** Birkaç sinüsün toplamı: tekrar etmeyen, doğal küçük oynamalar. */
function drift(t: number, seed: number): number {
  return (
    Math.sin(t * 0.37 + seed * 1.7) * 0.5 + Math.sin(t * 0.61 + seed * 3.1) * 0.3 + Math.sin(t * 1.13 + seed * 5.3) * 0.2
  );
}

/** Zaman zaman başka yöne bakış: çoğu zaman 0, ara sıra yumuşakça ±1. */
function glance(t: number, seed: number, period = 9): number {
  const u = frac(t / period + seed * 0.13);
  const k = smooth((u - 0.55) / 0.08) * (1 - smooth((u - 0.82) / 0.08));
  return k * (Math.sin(Math.floor(t / period + seed * 0.13) * 12.9898) > 0 ? 1 : -1);
}

/** Yürüyüş adımı: 0..1 faz, iki adım. Gerçek yürüme açılarına (kalça ±22°, salınımda diz ~60°) dayanır. */
function stride(j: Joints, p: number, amp: number, gait: ActorGait) {
  const legs: ['L' | 'R', number][] = [
    ['L', p],
    ['R', p + 0.5],
  ];
  for (const [side, ph0] of legs) {
    let ph = ph0;
    let a = amp;
    let kneeK = 1;
    if (gait === 'limp' && side === 'R') {
      // Yaralı bacak: kısa ve çabuk basış, diz az bükülür
      a *= 0.7;
      kneeK = 0.55;
      ph = ph0 + 0.04 * Math.sin(TAU * ph0);
    }
    const s = Math.sin(TAU * ph);
    const c = Math.cos(TAU * ph);
    const hip = a * s; // + = öne
    const swing = Math.max(0, Math.cos(TAU * ph + 0.55));
    const knee = (0.08 + 1.0 * Math.pow(swing, 1.6) * (amp / 0.4)) * kneeK + 0.1 * Math.max(0, -c) * (amp / 0.4);
    const thighX = -hip;
    // Bilek: ayak zemine paralel kalsın, itişte parmak ucu, basışta topuk
    const push = Math.max(0, Math.sin(TAU * (ph - 0.62))) * 0.35;
    const ankle = -(thighX + knee) * 0.92 - push * 0.6 + (s > 0.85 ? -0.12 : 0);
    if (side === 'L') {
      j.thL = [thighX, 0, -0.03];
      j.knL = knee;
      j.anL = ankle;
    } else {
      j.thR = [thighX, 0, 0.03];
      j.knR = knee;
      j.anR = ankle;
    }
  }
  // Kollar karşı bacakla salınır
  const armAmp = amp * 0.95;
  const sL = Math.sin(TAU * (p + 0.5));
  const sR = Math.sin(TAU * p);
  j.shL = [-armAmp * sL + 0.06, 0, -0.08];
  j.shR = [-armAmp * sR + 0.06, 0, 0.08];
  j.elL = -0.25 - Math.max(0, sL) * 0.35;
  j.elR = -0.25 - Math.max(0, sR) * 0.35;
  // Leğen dönüşü/yalpası, gövde karşı döner, adım başına iki kez iner-kalkar
  j.hips = [0, 0.09 * Math.sin(TAU * p) * (amp / 0.4), 0.035 * Math.sin(TAU * p + Math.PI / 2)];
  j.chest = [0, -0.11 * Math.sin(TAU * p) * (amp / 0.4), 0];
  j.lift = 0.012 * Math.cos(2 * TAU * p);
  j.spine = [0.05, 0, 0];
  j.head = [0.02, 0.06 * Math.sin(TAU * p), 0];
  if (gait === 'limp') {
    // Yaralı bacağa basarken gövde iner ve yana yatar
    const onBad = Math.max(0, Math.sin(TAU * (p + 0.5)));
    j.lift -= onBad * 0.03;
    j.spine = [0.08, 0, 0.07 * onBad];
    j.head = [0.08, 0, -0.04 * onBad];
  }
}

function contrapposto(j: Joints, t: number, seed: number, depth = 1) {
  const w = drift(t * 0.35, seed); // -1..1 ağırlık hangi bacakta
  const k = w * 0.5 + 0.5;
  j.thL = [-0.04 * (1 - k) * depth, 0, -0.035 - 0.02 * k];
  j.thR = [-0.04 * k * depth, 0, 0.035 + 0.02 * (1 - k)];
  j.knL = 0.03 + 0.16 * k * depth;
  j.knR = 0.03 + 0.16 * (1 - k) * depth;
  j.anL = -(j.thL[0] + j.knL) * 0.9;
  j.anR = -(j.thR[0] + j.knR) * 0.9;
  j.hips = [0, 0.04 * w, -0.045 * w * depth];
  j.spine = [0.02, 0, 0.035 * w * depth];
}

export interface PoseInput {
  pose: ActorPose;
  gait: ActorGait;
  facingLeft: boolean;
  t: number;
  seed: number;
  longGun: boolean;
  old: boolean;
  /** Baston: dinlenirken ve konuşurken sağ el bastona dayanır. */
  cane?: boolean;
  /** Vitrin (büyük karakter kartı): yürüme ve dinlenme yerine doğal ayakta bekleyiş. */
  studio?: boolean;
  /** Kat geçişi: el merdiveninde yüz basamağa (sırtı kameraya), merdivende iniş yönüne dönük. */
  climb?: ClimbKind | null;
}

/**
 * Kat geçişinde figürün yönü. Merdiven çizimde kameraya doğru, hafif sağa iner:
 * inerken yüzü bize ve biraz sağa, çıkarken sırtı bize ve biraz sola. El merdiveninde yüzü duvara.
 */
export function climbYaw(kind: ClimbKind): number {
  switch (kind) {
    case 'ladderUp':
    case 'ladderDown':
      // Tam arkadan değil, hafif yandan: dizin kalkışı ve kolların sırası okunur
      return Math.PI - 0.3;
    case 'stairsDown':
      return 0.38;
    case 'stairsUp':
      return -Math.PI + 0.38;
  }
}

/**
 * Doğal ayakta bekleyiş: ağırlık bir bacaktan ötekine geçer, kollar gevşek ve hafif bükük,
 * nefesle omuzlar kalkar, baş ara sıra etrafa bakar. Kollar gövdeden biraz açık (kalın montta
 * kol gövdeye gömülmez).
 */
function standIdle(j: Joints, t: number, seed: number, look: number) {
  contrapposto(j, t, seed, 1.4);
  const br = Math.sin(TAU * 0.27 * t + seed);
  const sh = 0.025 * br;
  j.shL = [0.02 + sh, 0.18, -0.13 - 0.015 * br];
  j.elL = -0.2 - 0.04 * Math.max(0, br);
  j.wrL = [0.05, 0, 0.1];
  j.shR = [0.035 + sh, -0.18, 0.13 + 0.015 * br];
  j.elR = -0.24 - 0.04 * Math.max(0, br);
  j.wrR = [0.05, 0, -0.1];
  j.chest = [-0.015 * br, 0, 0];
  j.head = [0.04 + 0.03 * Math.sin(t * 0.21 + seed), look * 1.2, 0.03 * drift(t * 0.3, seed + 3)];
}

/**
 * Gece keşfi duruşlarının (kayıtlı 3B hareketleri olan) en yakın eski karşılığı:
 * 2B çizim figürü ve kodla hesaplanan eklem açıları yalnız eski duruşları bilir.
 */
export function basePose(pose: ActorPose): ActorPose {
  switch (pose) {
    case 'run':
    case 'sneak':
      return 'walk';
    case 'crouch':
    case 'search':
    case 'searchLow':
    case 'forceDoor':
      return 'scavenge';
    case 'listen':
    case 'knock':
      return 'guard';
    default:
      return pose;
  }
}

/** Bir pozun bu andaki hedef eklem açıları. */
export function computePose(inp: PoseInput): Joints {
  const { gait, t, seed } = inp;
  const pose = basePose(inp.pose);
  const j = neutral();
  const side = inp.facingLeft ? -1 : 1;
  const breathRate = gait === 'shiver' ? 0.42 : pose === 'water' || pose === 'scavenge' ? 0.36 : 0.27;
  j.breath = 1 + 0.014 * Math.sin(TAU * breathRate * t + seed);
  // Baş: doğal küçük oynama + ara sıra bakış
  const look = drift(t, seed) * 0.08 + glance(t, seed) * 0.45;
  j.yaw = side * 0.62;

  const studioIdle = !!inp.studio && (pose === 'rest' || pose === 'walk' || pose === 'climb' || pose === 'chat');
  switch (studioIdle ? 'idle' : pose) {
    case 'idle':
      standIdle(j, t, seed, look);
      break;
    case 'walk': {
      const slow = gait === 'slouch' ? 0.78 : gait === 'limp' ? 0.82 : 1;
      const p = frac(t * 0.92 * slow + seed * 0.1);
      stride(j, p, gait === 'slouch' ? 0.27 : 0.35, gait);
      j.yaw = side * 1.32;
      break;
    }
    case 'climb': {
      // Merdiven çıkışı: diz yüksek, gövde öne, bir el tırabzana uzanır
      const p = frac(t * 0.7 + seed * 0.1);
      stride(j, p, 0.3, gait);
      const s = Math.sin(TAU * p);
      j.thL = [j.thL[0] - 0.45 - 0.2 * Math.max(0, s), 0, -0.03];
      j.thR = [j.thR[0] - 0.45 - 0.2 * Math.max(0, -s), 0, 0.03];
      j.knL += 0.5 + 0.3 * Math.max(0, s);
      j.knR += 0.5 + 0.3 * Math.max(0, -s);
      j.anL = -(j.thL[0] + j.knL) * 0.9;
      j.anR = -(j.thR[0] + j.knR) * 0.9;
      j.spine = [0.22, 0, 0];
      j.head = [-0.12, 0, 0];
      j.shR = [-1.05 - 0.15 * s, 0, 0.1];
      j.elR = -0.35;
      j.yaw = side * 1.38;
      if (inp.climb === 'ladderUp' || inp.climb === 'ladderDown') {
        // El merdiveni: iki kol yukarıda basamaklarda, çapraz sırayla
        j.shL = [-2.5 - 0.3 * s, 0, -0.12];
        j.shR = [-2.5 + 0.3 * s, 0, 0.12];
        j.elL = -0.6 + 0.3 * s;
        j.elR = -0.6 - 0.3 * s;
        j.spine = [0.1, 0, 0];
        j.head = [-0.3, 0, 0];
      }
      if (inp.climb) j.yaw = climbYaw(inp.climb);
      break;
    }
    case 'craft': {
      contrapposto(j, t, seed, 0.6);
      // Çekiç: yerçekimine karşı kontrollü kaldır, tepe noktasından hızla indir ve örsten hafif sektir
      const u = frac(t * 0.96 + seed * 0.2);
      let raise = 0;
      let wrist = 0.3;
      let impact = 0;
      if (u < 0.54) {
        const p = u / 0.54;
        raise = smooth(p);
        wrist = 0.32 - 0.62 * Math.pow(p, 1.35);
      } else if (u < 0.62) {
        const p = (u - 0.54) / 0.08;
        raise = 1 - 0.03 * p * p;
        wrist = -0.3 - 0.04 * Math.sin(p * Math.PI);
      } else if (u < 0.74) {
        const p = (u - 0.62) / 0.12;
        raise = 0.97 * (1 - Math.pow(p, 2.25));
        wrist = -0.3 + 0.64 * Math.pow(p, 1.7);
        impact = p > 0.88 ? (p - 0.88) / 0.12 : 0;
      } else if (u < 0.88) {
        const p = (u - 0.74) / 0.14;
        const bounce = 4 * p * (1 - p);
        raise = 0.13 * bounce;
        wrist = 0.34 - 0.14 * bounce;
        impact = 1 - p;
      } else {
        const p = (u - 0.88) / 0.12;
        raise = 0;
        wrist = 0.34 - 0.02 * p;
      }
      j.spine = [0.18 + 0.05 * (1 - raise) + 0.03 * impact, 0, 0];
      j.chest = [0.08 + 0.03 * (1 - raise), -0.08, 0];
      j.head = [0.35 + 0.04 * (1 - raise), 0.05, 0];
      j.shR = [-0.46 - 0.72 * raise, 0, 0.16];
      j.elR = -0.52 - 0.86 * raise;
      j.wrR = [wrist, 0, 0];
      j.shL = [-0.62, 0.68, 0.05];
      j.elL = -0.96 - 0.04 * impact;
      j.wrL = [0.18, 0, 0];
      j.yaw = side * 0.85;
      break;
    }
    case 'cook': {
      contrapposto(j, t, seed, 0.5);
      const a = TAU * t * 0.7;
      j.spine = [0.12, 0, 0];
      j.head = [0.42 + 0.03 * Math.sin(a), 0.04, 0];
      j.shL = [-0.55, 0.7, 0.1];
      j.elL = -1.0;
      j.wrL = [0.2, 0, 0];
      j.shR = [-0.72 + 0.12 * Math.sin(a), 0, 0.12 + 0.1 * Math.cos(a)];
      j.elR = -1.15 + 0.12 * Math.cos(a);
      j.yaw = side * 0.8;
      break;
    }
    case 'garden': {
      // Diz çöküp sulama
      const tip = 0.5 + 0.5 * Math.sin(TAU * t * 0.25 + seed);
      j.thR = [-1.45, 0, 0.1];
      j.knR = 1.35;
      j.anR = 0.05;
      j.thL = [0.12, 0, -0.06];
      j.knL = 1.5;
      j.anL = 0.6;
      j.spine = [0.32, 0, 0];
      j.head = [0.35, 0, 0];
      j.shR = [-0.75, 0, 0.2];
      j.elR = -0.45;
      j.wrR = [0.15 + 0.35 * tip, 0, 0];
      j.shL = [-0.2, 0, -0.2];
      j.elL = -0.7;
      j.yaw = side * 0.85;
      break;
    }
    case 'treat': {
      const work = Math.sin(TAU * t * 0.9 + seed);
      j.thR = [-1.45, 0, 0.12];
      j.knR = 1.4;
      j.anR = 0.05;
      j.thL = [0.1, 0, -0.06];
      j.knL = 1.5;
      j.anL = 0.6;
      j.spine = [0.38, 0, 0];
      j.head = [0.45, 0.1 * Math.sin(t * 0.4), 0];
      j.shL = [-0.95, 0, 0.12];
      j.elL = -0.65 + 0.08 * work;
      j.shR = [-0.95 + 0.08 * work, 0, -0.04];
      j.elR = -0.7 - 0.1 * work;
      j.yaw = side * 0.9;
      break;
    }
    case 'radio': {
      contrapposto(j, t, seed, 0.6);
      const turn = Math.sin(TAU * t * 0.35 + seed);
      j.spine = [0.1, 0, 0];
      j.head = [0.18, 0.1, -0.22];
      // Sol el ahizeyi kulağa tutar
      j.shL = [-0.55, 0.3, -0.75];
      j.elL = -2.35;
      j.wrL = [0, 0, 0.3];
      // Sağ el düğmeyi çevirir
      j.shR = [-0.85, 0, 0.12];
      j.elR = -0.85;
      j.wrR = [0, 0.6 * turn, 0];
      j.yaw = side * 0.7;
      break;
    }
    case 'warm': {
      contrapposto(j, t, seed);
      // Kupa iki elde, ara sıra yudum
      const u = frac(t / 7.5 + seed * 0.21);
      const sip = smooth((u - 0.7) / 0.06) * (1 - smooth((u - 0.86) / 0.06));
      j.spine = [0.06 + (gait === 'shiver' ? 0.06 : 0), 0, j.spine[2]];
      j.shR = [-0.5 - 0.25 * sip, -0.75, -0.05];
      j.elR = -1.35 - 0.6 * sip;
      j.shL = [-0.45 - 0.2 * sip, 0.85, 0.05];
      j.elL = -1.4 - 0.55 * sip;
      j.wrL = [0, 0, 0.4];
      j.head = [0.22 - 0.32 * sip + look * 0.2, look, 0];
      break;
    }
    case 'rest': {
      contrapposto(j, t, seed, 1.2);
      // Kollar kavuşmuş (ön kollar üst üste, eller karşı kolun dirseğinde), omuzlar düşük
      j.spine = [0.07, 0, j.spine[2]];
      j.shL = [-0.42, 1.38, 0.1];
      j.elL = -1.62;
      j.wrL = [0.25, 0, 0.35];
      j.shR = [-0.3, -1.4, -0.1];
      j.elR = -1.58;
      j.wrR = [0.25, 0, -0.35];
      j.head = [0.1 + look * 0.15, look * 1.1, 0.04];
      j.yaw = side * 0.45;
      break;
    }
    case 'scavenge': {
      // Çömelip karıştırıyor
      const r = Math.sin(TAU * t * 0.8 + seed);
      j.thL = [-1.1, 0, -0.18];
      j.thR = [-0.75, 0, 0.18];
      j.knL = 1.85;
      j.knR = 1.5;
      j.anL = -0.7;
      j.anR = -0.7;
      j.spine = [0.5, 0, 0];
      j.chest = [0.12, 0.08 * r, 0];
      j.head = [0.15, 0.2 * glance(t, seed, 6), 0];
      j.shR = [-1.0 + 0.2 * r, 0, 0.15];
      j.elR = -0.5;
      j.shL = [-0.85 - 0.2 * r, 0, -0.1];
      j.elL = -0.6;
      j.yaw = side * 0.75;
      break;
    }
    case 'guard': {
      contrapposto(j, t, seed, 0.4);
      j.thL = [-0.08, 0, -0.08];
      j.thR = [0.05, 0, 0.08];
      j.knL = 0.14;
      j.knR = 0.06;
      j.anL = -0.06;
      j.anR = -0.1;
      const scan = Math.sin(TAU * t * 0.09 + seed) * 0.45 + glance(t, seed, 7) * 0.3;
      j.head = [0.02, scan, 0];
      j.chest = [0, scan * 0.25, 0];
      if (inp.longGun) {
        // Tüfek alçak hazırda
        j.shR = [-0.42, 0, 0.12];
        j.elR = -1.25;
        j.wrR = [0, 0, 0];
        j.shL = [-0.7, 0.8, 0.15];
        j.elL = -1.0;
      } else {
        // Fener ve tabanca öne
        j.shR = [-1.15 + 0.05 * scan, scan * 0.4, 0.05];
        j.elR = -0.25;
        j.shL = [-0.3, 0, -0.1];
        j.elL = -0.5;
      }
      j.yaw = side * 0.7;
      break;
    }
    case 'chat': {
      contrapposto(j, t, seed);
      const g1 = Math.max(0, Math.sin(TAU * t * 0.42 + seed));
      const g2 = Math.max(0, Math.sin(TAU * t * 0.31 + seed * 2));
      j.shR = [-0.35 - 0.45 * g1, 0, 0.2];
      j.elR = -0.9 - 0.6 * g1;
      j.wrR = [0, 0.6 * g1, 0];
      j.shL = [-0.2 - 0.35 * g2, 0, -0.14];
      j.elL = -0.6 - 0.5 * g2;
      j.head = [0.05 + 0.06 * Math.sin(TAU * t * 0.8), 0.1 * Math.sin(t * 0.5), 0.05 * Math.sin(t * 0.7)];
      j.yaw = side * 0.95;
      break;
    }
    case 'eat': {
      contrapposto(j, t, seed, 0.6);
      const u = frac(t / 2.8 + seed * 0.3);
      const up = smooth(u / 0.3) * (1 - smooth((u - 0.48) / 0.25));
      j.shL = [-0.5, 0.9, 0.08];
      j.elL = -1.35;
      j.wrL = [0.2, 0, 0.3];
      j.shR = [-0.45 - 0.25 * up, 0, -0.1];
      j.elR = -1.45 - 0.85 * up;
      j.head = [0.28 - 0.12 * up, 0, 0];
      j.spine = [0.08, 0, j.spine[2]];
      break;
    }
    case 'drink': {
      contrapposto(j, t, seed, 0.6);
      const u = frac(t / 5 + seed * 0.3);
      const up = smooth(u / 0.18) * (1 - smooth((u - 0.55) / 0.18));
      j.shR = [-0.35 - 0.4 * up, 0, -0.05];
      j.elR = -1.3 - 1.05 * up;
      j.wrR = [0.6 * up, 0, 0];
      j.head = [0.1 - 0.4 * up, 0, 0];
      j.shL = [0, 0, -0.1];
      j.elL = -0.25;
      break;
    }
    case 'water': {
      contrapposto(j, t, seed, 0.5);
      // Ağır bidon sağ elde: gövde karşı yana yatar, sol kol dengede
      j.spine = [0.05, 0, -0.1];
      j.chest = [0, 0, -0.04];
      j.shR = [0.03, 0, 0.12];
      j.elR = -0.05;
      j.shL = [-0.1, 0, -0.42];
      j.elL = -0.3;
      j.head = [0.1, look * 0.6, 0.08];
      break;
    }
    case 'clearPanels': {
      contrapposto(j, t, seed, 0.4);
      const s = Math.sin(TAU * t * 0.85 + seed);
      j.spine = [0.25, 0.18 * s, 0];
      j.head = [0.3, 0.1 * s, 0];
      j.shR = [-0.55 + 0.32 * s, 0, 0.14];
      j.elR = -0.65;
      j.shL = [-1.05 + 0.32 * s, 0, 0.32];
      j.elL = -0.55;
      j.thL = [-0.18, 0, -0.1];
      j.knL = 0.3;
      j.anL = -0.1;
      j.yaw = side * 0.8;
      break;
    }
  }

  // Yürüyüş biçimi duruşa da yansır
  if (pose !== 'walk' && pose !== 'climb') {
    if (gait === 'slouch') {
      j.spine = [j.spine[0] + 0.14, j.spine[1], j.spine[2]];
      j.head = [j.head[0] + 0.12, j.head[1], j.head[2]];
      j.lift -= 0.01;
    } else if (gait === 'limp') {
      // Ağırlık sağlam (sol) bacakta
      j.thR = [j.thR[0] - 0.06, j.thR[1], j.thR[2] + 0.03];
      j.knR += 0.14;
      j.hips = [j.hips[0], j.hips[1], j.hips[2] + 0.05];
    }
  }
  if (gait === 'shiver') {
    const tr = Math.sin(t * 41 + seed) * 0.018 + Math.sin(t * 29) * 0.012;
    j.chest = [j.chest[0] + 0.05, j.chest[1] + tr, j.chest[2]];
    j.head = [j.head[0] + 0.05, j.head[1] + tr * 0.6, j.head[2]];
    if (pose === 'rest' || pose === 'chat') {
      // Kendine sarılır
      j.shL = [-0.5, 1.25, 0.2];
      j.elL = -1.6;
      j.shR = [-0.48, -1.25, -0.2];
      j.elR = -1.62;
    }
  }
  if (inp.cane && (pose === 'rest' || pose === 'chat' || pose === 'walk')) {
    j.shR = [-0.22 + (pose === 'walk' ? j.shR[0] * 0.3 : 0), 0, 0.14];
    j.elR = -0.35;
    j.wrR = [0, 0, 0];
  }
  if (inp.old) {
    j.spine = [j.spine[0] + 0.1, j.spine[1], j.spine[2]];
    j.neck = [j.neck[0] - 0.08, j.neck[1], j.neck[2]];
  }
  return j;
}

/** Hedefe yumuşak geçiş (pozlar arası ani sıçrama yerine). k: 0..1 karışım. */
export function blendJoints(cur: Joints, target: Joints, k: number): Joints {
  const out = { ...cur } as Joints;
  for (const key of JOINT_KEYS) {
    const a = cur[key];
    const b = target[key];
    if (typeof a === 'number' && typeof b === 'number') {
      if (key === 'yaw') {
        let d = b - a;
        while (d > Math.PI) d -= TAU;
        while (d < -Math.PI) d += TAU;
        (out[key] as number) = a + d * k;
      } else (out[key] as number) = a + (b - a) * k;
    } else {
      const av = a as V3;
      const bv = b as V3;
      (out[key] as V3) = [av[0] + (bv[0] - av[0]) * k, av[1] + (bv[1] - av[1]) * k, av[2] + (bv[2] - av[2]) * k];
    }
  }
  return out;
}

export interface LegDims {
  thigh: number;
  shin: number;
  ankle: number;
}

/**
 * Zemin çözücü: kalça, en aşağı uzanan bacak (ayak tabanı ya da yere değen diz) zemine değecek
 * yüksekliğe iner. Çömelme, diz çökme ve yürüyüşte ayaklar zeminin içine girmez ya da havada kalmaz.
 */
export function groundDrop(j: Joints, d: LegDims): number {
  const depth = (th: number, kn: number) => {
    const a = j.hips[0] + th;
    const kneeDepth = d.thigh * Math.cos(a);
    const footDepth = kneeDepth + d.shin * Math.cos(a + kn) + d.ankle;
    return Math.max(kneeDepth + 0.03, footDepth);
  };
  const deepest = Math.max(depth(j.thL[0], j.knL), depth(j.thR[0], j.knR));
  return d.thigh + d.shin + d.ankle - deepest;
}
