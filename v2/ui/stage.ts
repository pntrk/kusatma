// Sığınak kesitinin sahne geometrisi: figürler arka plan görselinin içinde yaşar.
// Bütün ölçüler görselin kendi pikselleriyle (1376×768); arayüz yüzdeye çevirir.
// Ölçek görseldeki nesnelerden çıkarıldı: ana tonozun kapısı ~130 px (2 m), rafı ~125 px, sobası ~58 px
// → 1,75 m'lik insan arka duvarda ~110 px. Alçak tavanlı yatakhane ressamın elinde daha küçük çizilmiş (~92 px).
// Saf işlevler; test edilir.
import type { Job } from '../rules/types';

export const ART_W = 1376;
export const ART_H = 768;

export type RoomId = 'store' | 'hall' | 'bunk' | 'boiler' | 'stairs';
export type Variant = 'autumn' | 'winter';

export interface Room {
  id: RoomId;
  /** Yürünebilir yatay aralık (eşyaların ve duvarların arası). */
  x1: number;
  x2: number;
  /** Zemin: arka duvar dibi (z=0) ve ön kesit kenarı (z=1). */
  back: number;
  front: number;
  /** Arka duvarda 1,75 m'lik insanın boyu (px). */
  person: number;
  /** Odanın ışığı: parlaklık, sıcaklık (sepya), doygunluk; lambanın yatay yeri. */
  light: { b: number; warm: number; sat: number; x: number; reach: number };
}

const BASE: Record<RoomId, Room> = {
  store: { id: 'store', x1: 250, x2: 334, back: 594, front: 644, person: 108, light: { b: 0.8, warm: 0.22, sat: 0.85, x: 272, reach: 140 } },
  hall: { id: 'hall', x1: 446, x2: 786, back: 590, front: 646, person: 110, light: { b: 1, warm: 0.28, sat: 0.95, x: 600, reach: 230 } },
  bunk: { id: 'bunk', x1: 862, x2: 1036, back: 606, front: 646, person: 92, light: { b: 0.7, warm: 0.16, sat: 0.8, x: 922, reach: 120 } },
  boiler: { id: 'boiler', x1: 1088, x2: 1176, back: 604, front: 646, person: 98, light: { b: 0.72, warm: 0.1, sat: 0.75, x: 1138, reach: 110 } },
  // Merdiven: sokağa çıkan basamaklar (eğik zemin; aşağıda z=0, yukarıda z=1)
  stairs: { id: 'stairs', x1: 846, x2: 884, back: 452, front: 384, person: 96, light: { b: 0.62, warm: 0, sat: 0.7, x: 860, reach: 80 } },
};

/** Kışta sol tonoz boşaltılmış, kazan dairesinde boru yok: yürünecek yer genişler. */
export function roomsOf(v: Variant): Record<RoomId, Room> {
  if (v === 'autumn') return BASE;
  return {
    ...BASE,
    store: { ...BASE.store, x1: 214, back: 596 },
    // Kışın yatakhaneyle kazan dairesi arasındaki direk daha solda
    bunk: { ...BASE.bunk, x2: 1018 },
    boiler: { ...BASE.boiler, x2: 1236, back: 600, light: { ...BASE.boiler.light, b: 0.66, warm: 0.04 } },
  };
}

/**
 * Önde kalan şeyler (figürün önünden geçer): görselin kendisinden kesilip figürlerin üstüne konur.
 * Çokgen, görsel pikseli; base: önünde durduğu zemin çizgisi (bundan gerideki figürü örter).
 */
export interface Occluder {
  id: string;
  points: [number, number][];
  base: number;
}
const HALL_BENCHES: Occluder[] = [
  { id: 'bench', base: 652, points: [[540, 606], [659, 606], [659, 653], [540, 653]] },
  { id: 'bench-left', base: 652, points: [[408, 602], [517, 602], [517, 653], [408, 653]] },
];
export function occludersOf(v: Variant): Occluder[] {
  if (v === 'autumn')
    return [
      ...HALL_BENCHES,
      { id: 'store-post', base: 650, points: [[349, 508], [365, 508], [365, 650], [349, 650]] },
      { id: 'bunk-post', base: 650, points: [[831, 466], [849, 466], [849, 650], [831, 650]] },
      { id: 'boiler-post', base: 650, points: [[1051, 466], [1070, 466], [1070, 650], [1051, 650]] },
    ];
  return [
    ...HALL_BENCHES,
    { id: 'bunk-post', base: 650, points: [[833, 462], [850, 462], [850, 650], [833, 650]] },
    { id: 'boiler-post', base: 650, points: [[1034, 512], [1061, 512], [1061, 650], [1034, 650]] },
  ];
}

export interface Place {
  room: RoomId;
  x: number;
  /** Derinlik: 0 arka duvar, 1 ön kenar. */
  z: number;
}

/** Zemindeki yerin görseldeki ayak noktası ve o noktadaki insan boyu (px). */
export function footOf(rooms: Record<RoomId, Room>, p: Place): { x: number; y: number; person: number } {
  const r = rooms[p.room];
  const y = r.back + (r.front - r.back) * p.z;
  // Öne gelen biraz büyür (perspektif); merdivende yükseldikçe küçülmez, aynı kalır
  const person = r.person * (p.room === 'stairs' ? 1 : 1 + 0.16 * p.z);
  return { x: p.x, y, person };
}

/** Işığın figüre düşüşü: lambadan uzaklaştıkça kararır. */
export function lightAt(rooms: Record<RoomId, Room>, p: Place): { b: number; warm: number; sat: number } {
  const l = rooms[p.room].light;
  const d = Math.min(1, Math.abs(p.x - l.x) / l.reach);
  return { b: +(l.b * (1 - 0.28 * d)).toFixed(3), warm: l.warm, sat: l.sat };
}

export type Spot = Job['kind'] | 'guard' | 'out';

/** İşlere göre duruş yerleri (sırayla doldurulur): her iş kendi eşyasının başında. */
const SPOTS: Record<Spot, Place[]> = {
  // Yatakhanede yatakların önü, sonra ana tonozdaki şiltelerin başı
  rest: [
    { room: 'bunk', x: 900, z: 0.72 },
    { room: 'bunk', x: 960, z: 0.62 },
    { room: 'bunk', x: 1012, z: 0.8 },
    { room: 'hall', x: 470, z: 0.3 },
    { room: 'hall', x: 768, z: 0.34 },
  ],
  // Kazan dairesinde borular (su), sonra kapı ağzı
  chores: [
    { room: 'boiler', x: 1150, z: 0.45 },
    { room: 'boiler', x: 1112, z: 0.78 },
    { room: 'hall', x: 690, z: 0.4 },
  ],
  // Ana tonozun sol tarafındaki tezgâh
  build: [
    { room: 'hall', x: 508, z: 0.22 },
    { room: 'hall', x: 556, z: 0.36 },
    { room: 'hall', x: 470, z: 0.55 },
  ],
  repair: [
    { room: 'hall', x: 530, z: 0.3 },
    { room: 'boiler', x: 1120, z: 0.5 },
  ],
  // Sol tonozdaki raflar ve kasalar (atölye)
  craft: [
    { room: 'store', x: 300, z: 0.4 },
    { room: 'store', x: 268, z: 0.78 },
    { room: 'hall', x: 520, z: 0.5 },
  ],
  // Yatakhanede yatanın başı
  care: [
    { room: 'bunk', x: 1000, z: 0.45 },
    { room: 'bunk', x: 940, z: 0.85 },
    { room: 'hall', x: 744, z: 0.45 },
  ],
  // Sobanın önünde, sıranın yanında konuşma
  comfort: [
    { room: 'hall', x: 640, z: 0.5 },
    { room: 'hall', x: 700, z: 0.6 },
  ],
  scout: [
    { room: 'stairs', x: 868, z: 0.55 },
    { room: 'stairs', x: 858, z: 0.25 },
  ],
  spy: [
    { room: 'stairs', x: 862, z: 0.4 },
    { room: 'stairs', x: 854, z: 0.2 },
  ],
  // Nöbet: merdivenin dibinde, sokak kapısına bakar
  guard: [
    { room: 'stairs', x: 852, z: 0 },
    { room: 'hall', x: 778, z: 0.3 },
  ],
  out: [
    { room: 'stairs', x: 870, z: 0.6 },
    { room: 'stairs', x: 860, z: 0.3 },
  ],
};

/**
 * Herkese yer: aynı işi yapanlar sırayla o işin yerlerini alır; yerler biterse aynı odada,
 * duvarların arasında, en yakın boş aralığa dizilir (kimse duvarın içine taşmaz).
 */
export function placeAll(rooms: Record<RoomId, Room>, jobs: { id: string; spot: Spot }[]): Map<string, Place> {
  const out = new Map<string, Place>();
  const used = new Map<Spot, number>();
  const taken: Place[] = [];
  const free = (p: Place) => !taken.some((t) => t.room === p.room && Math.abs(t.x - p.x) < 34 && Math.abs(t.z - p.z) < 0.3);
  for (const { id, spot } of jobs) {
    const list = SPOTS[spot];
    let k = used.get(spot) ?? 0;
    let place: Place | undefined;
    while (k < list.length && !place) {
      if (free(list[k]!)) place = list[k];
      k++;
    }
    used.set(spot, k);
    if (!place) {
      // Yerler dolu: aynı odada en yakın boş aralık; oda da doluysa (dar merdiven gibi) ana tonoz
      const base = list[0]!;
      const search = (room: RoomId, x0: number) => {
        const r = rooms[room];
        for (let step = 0; step < 14; step++)
          for (const dir of [1, -1]) {
            for (const z of [0.5, 0.78, 0.25]) {
              const cand = { room, x: Math.max(r.x1, Math.min(r.x2, x0 + dir * step * 38)), z: room === 'stairs' ? base.z : z };
              if (free(cand)) return cand;
            }
          }
        return undefined;
      };
      place = search(base.room, base.x) ?? search('hall', 700) ?? { ...base };
    }
    const r = rooms[place.room];
    place = { ...place, x: Math.max(r.x1, Math.min(r.x2, place.x)) };
    taken.push(place);
    out.set(id, place);
  }
  return out;
}

/** Yürüme yolunda bir nokta; dark: kapı aralığından ya da sütunun arkasından geçerken (loş/görünmez). */
export interface Waypoint extends Place {
  dark?: 'dim' | 'hidden';
}

/** Odalar soldan sağa: sol tonoz – ana tonoz – yatakhane – kazan dairesi. Merdivene ana tonozun sağından çıkılır. */
const ORDER: RoomId[] = ['store', 'hall', 'bunk', 'boiler'];

/** İki komşu oda arasındaki geçiş: çıkış ve giriş noktaları ve aradaki durum. */
function passage(a: RoomId, b: RoomId): Waypoint[] {
  const key = `${a}>${b}`;
  const z = 0.82;
  switch (key) {
    case 'store>hall':
      return [{ room: 'store', x: 334, z }, { room: 'store', x: 372, z: 0.86, dark: 'dim' }, { room: 'hall', x: 446, z }];
    case 'hall>store':
      return [{ room: 'hall', x: 446, z }, { room: 'store', x: 372, z: 0.86, dark: 'dim' }, { room: 'store', x: 334, z }];
    case 'hall>bunk':
      return [{ room: 'hall', x: 786, z }, { room: 'hall', x: 822, z, dark: 'hidden' }, { room: 'bunk', x: 862, z }];
    case 'bunk>hall':
      return [{ room: 'bunk', x: 862, z }, { room: 'hall', x: 822, z, dark: 'hidden' }, { room: 'hall', x: 786, z }];
    case 'bunk>boiler':
      return [{ room: 'bunk', x: 1036, z }, { room: 'bunk', x: 1060, z, dark: 'hidden' }, { room: 'boiler', x: 1088, z }];
    case 'boiler>bunk':
      return [{ room: 'boiler', x: 1088, z }, { room: 'bunk', x: 1060, z, dark: 'hidden' }, { room: 'bunk', x: 1036, z }];
    case 'hall>stairs':
      return [{ room: 'hall', x: 786, z: 0.3 }, { room: 'hall', x: 812, z: 0.1, dark: 'hidden' }, { room: 'stairs', x: 846, z: 0 }];
    case 'stairs>hall':
      return [{ room: 'stairs', x: 846, z: 0 }, { room: 'hall', x: 812, z: 0.1, dark: 'hidden' }, { room: 'hall', x: 786, z: 0.3 }];
    default:
      return [];
  }
}

/** Bir yerden ötekine yürüme yolu: odadan odaya kapılardan geçerek (duvarların içinden değil). */
export function route(from: Place, to: Place): Waypoint[] {
  if (from.room === to.room) return [from, to];
  const path: Waypoint[] = [from];
  // Merdiven yalnız ana tonozdan
  const via = (r: RoomId): RoomId => (r === 'stairs' ? 'hall' : r);
  const a = via(from.room);
  const b = via(to.room);
  if (from.room === 'stairs') path.push(...passage('stairs', 'hall'));
  const ia = ORDER.indexOf(a);
  const ib = ORDER.indexOf(b);
  const dir = ib > ia ? 1 : -1;
  for (let i = ia; i !== ib; i += dir) path.push(...passage(ORDER[i]!, ORDER[i + dir]!));
  if (to.room === 'stairs') path.push(...passage('hall', 'stairs'));
  path.push(to);
  return path;
}

/** Yolun uzunluğu (görsel pikseli; derinlik farkı da sayılır). */
export function segLength(rooms: Record<RoomId, Room>, a: Place, b: Place): number {
  const fa = footOf(rooms, a);
  const fb = footOf(rooms, b);
  return Math.hypot(fb.x - fa.x, (fb.y - fa.y) * 1.6);
}
