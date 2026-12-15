// Gece haritasında yağmacının yolculuğu: saf zaman çizelgesi (gece saatine bağlı, test edilir).
// Gerçek bir gece yürüyüşü gibi: evden çıkış, köşe başlarında durup kolaçan etme, hedefe yaklaşırken
// eğilip yavaşlama, içeride arama, sonra yüküne ve yarasına göre dönüş (yüklü yavaş, yaralı topal,
// kaçan koşar). Zaman birimi gece saatidir: 0 = 22:00, 8 = 06:00.
import type { Pt } from '../streets';

export type TripState = 'home' | 'walk' | 'peek' | 'sneak' | 'search' | 'run' | 'limp' | 'laden';
export type ReturnGait = 'walk' | 'run' | 'limp' | 'laden';

export interface TripPeek {
  /** Yol üzerindeki yeri (0..1). */
  s: number;
  /** Başladığı gece saati. */
  at: number;
  dur: number;
}

export interface TripPlan {
  pts: readonly Pt[];
  depart: number;
  arrive: number;
  leave: number;
  home: number;
  /** Yaklaşma: yolun bu kesiminden sonra eğilip yavaşlar. */
  sneakFrom: number;
  peeks: TripPeek[];
  returnGait: ReturnGait;
  /** Gidiş hareketinin (saat, konum) kırılma noktaları. */
  outKeys: { h: number; s: number; state: TripState }[];
}

export interface TripSample {
  /** Yol üzerindeki konum (0..1). */
  s: number;
  /** Hareket yönü: 1 hedefe, -1 eve. */
  dir: 1 | -1;
  state: TripState;
}

/** Gece saatleri: 22:00 → 06:00. */
export const NIGHT_HOURS = 8;
const PEEK_H = 0.42;
const SNEAK_SPEED = 0.45;

/** Yolun kırılma noktalarında birikimli uzunluk (0..1) ve dönüş açısı (radyan). */
export function pathCorners(pts: readonly Pt[]): { s: number; turn: number }[] {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const total = lens[lens.length - 1]! || 1;
  const out: { s: number; turn: number }[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const ax = pts[i]![0] - pts[i - 1]![0];
    const ay = pts[i]![1] - pts[i - 1]![1];
    const bx = pts[i + 1]![0] - pts[i]![0];
    const by = pts[i + 1]![1] - pts[i]![1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 1e-6 || lb < 1e-6) continue;
    const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
    out.push({ s: lens[i]! / total, turn: Math.acos(cos) });
  }
  return out;
}

/**
 * Bir yağmacının gece planı. index: ekipteki sırası (çıkışlar kademeli), escaped: pusudan kaçtı,
 * hurt: yaralandı, loaded: ganimetle döndü.
 */
export function planNightTrip(
  pts: readonly Pt[],
  opts: { index: number; hurt: boolean; escaped: boolean; loaded: boolean },
): TripPlan {
  const lag = Math.min(3, opts.index) * 0.22;
  const depart = 0.15 + lag;
  const arrive = 3.0 + lag * 0.6;
  const leave = 4.4 + lag * 0.6;
  const returnGait: ReturnGait = opts.escaped ? 'run' : opts.hurt ? 'limp' : opts.loaded ? 'laden' : 'walk';
  const home = returnGait === 'run' ? 6.1 : returnGait === 'limp' ? 7.8 : returnGait === 'laden' ? 7.4 : 7.1;
  const sneakFrom = 0.82;

  // En keskin iki köşede (yolun ortasında) durup kolaçan eder
  const corners = pathCorners(pts)
    .filter((c) => c.turn > 0.6 && c.s > 0.15 && c.s < sneakFrom - 0.04)
    .sort((a, b) => b.turn - a.turn)
    .slice(0, 2)
    .sort((a, b) => a.s - b.s);

  // Gidiş: hareket süresi mesafe/hız ile paylaştırılır, duraklar sabit
  const moveTime = Math.max(0.4, arrive - depart - corners.length * PEEK_H);
  const stops = [...corners.map((c) => c.s), sneakFrom, 1];
  let prev = 0;
  let cost = 0;
  for (const s of stops) {
    cost += (s - prev) / (prev >= sneakFrom - 1e-9 ? SNEAK_SPEED : 1);
    prev = s;
  }
  const k = moveTime / cost;
  const outKeys: TripPlan['outKeys'] = [{ h: depart, s: 0, state: 'walk' }];
  const peeks: TripPeek[] = [];
  let h = depart;
  prev = 0;
  for (const c of corners) {
    h += (c.s - prev) * k;
    outKeys.push({ h, s: c.s, state: 'peek' });
    peeks.push({ s: c.s, at: h, dur: PEEK_H });
    h += PEEK_H;
    outKeys.push({ h, s: c.s, state: 'walk' });
    prev = c.s;
  }
  h += (sneakFrom - prev) * k;
  outKeys.push({ h, s: sneakFrom, state: 'sneak' });
  h += ((1 - sneakFrom) * k) / SNEAK_SPEED;
  outKeys.push({ h, s: 1, state: 'search' });

  return { pts, depart, arrive: h, leave, home, sneakFrom, peeks, returnGait, outKeys };
}

/** Gece saatinde (0..8) yağmacının yeri ve hâli. */
export function sampleTrip(plan: TripPlan, h: number): TripSample {
  if (h <= plan.depart) return { s: 0, dir: 1, state: 'home' };
  if (h < plan.arrive) {
    const keys = plan.outKeys;
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1]!;
      const b = keys[i]!;
      if (h <= b.h) {
        const u = b.h > a.h ? (h - a.h) / (b.h - a.h) : 1;
        // a.state bu aralığın hâli: peek aralığında konum sabit
        return { s: a.s + (b.s - a.s) * u, dir: 1, state: a.state };
      }
    }
  }
  if (h < plan.leave) return { s: 1, dir: 1, state: 'search' };
  if (h < plan.home) {
    const u = (h - plan.leave) / (plan.home - plan.leave);
    // Dönüşte ilk adımlar temkinli, sonra kendi yürüyüşü
    const eased = u < 0.1 ? u * u * 5 : u - 0.05;
    return { s: Math.max(0, 1 - Math.min(1, eased / 0.95)), dir: -1, state: plan.returnGait };
  }
  return { s: 0, dir: -1, state: 'home' };
}
