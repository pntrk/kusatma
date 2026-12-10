// Şehir haritasındaki gerçek sokaklar. Noktalar harita çiziminin (1280x714) 1000x560 birimlik
// görünüm kutusundaki karşılığıdır ve çizimdeki yolların ortasından elle izlenmiştir.
// Haritadaki araçlar, devriyeler ve keşifçiler binaların içinden değil, bu ağ üzerinden yürür.
import type { DistrictId, LocationId } from '@kusatma/rules';

export type Pt = readonly [number, number];

interface StreetDef {
  id: string;
  name: string;
  pts: Pt[];
  /** Nehri geçen tek yol. */
  bridge?: boolean;
  /** Ana cadde: konvoy ve devriyeler tercih eder. */
  main?: boolean;
}

export const STREETS: StreetDef[] = [
  {
    id: 'A',
    name: 'İstasyon Caddesi',
    main: true,
    pts: [[95, 100], [150, 121], [200, 142], [250, 164], [300, 186], [345, 206], [390, 226], [430, 243], [470, 258], [510, 268], [555, 280]],
  },
  { id: 'bridge', name: 'Demir Köprü', bridge: true, main: true, pts: [[555, 280], [600, 286], [640, 291], [680, 295], [715, 298]] },
  { id: 'B', name: 'Kuyu Sokak', pts: [[40, 222], [100, 256], [150, 287], [200, 320], [255, 368]] },
  {
    id: 'C',
    name: 'Meydan Bulvarı',
    main: true,
    pts: [[90, 482], [150, 440], [200, 405], [255, 368], [300, 342], [350, 312], [400, 280], [430, 243]],
  },
  { id: 'D', name: 'Fırın Sokak', pts: [[255, 368], [300, 398], [345, 428], [400, 458], [450, 488]] },
  { id: 'W', name: 'Batı Rıhtımı', pts: [[555, 280], [548, 330], [540, 385], [530, 450], [520, 530]] },
  { id: 'Wn', name: 'Hastane Rıhtımı', pts: [[555, 280], [590, 225], [615, 180], [640, 130]] },
  { id: 'E', name: 'Çarşı Caddesi', main: true, pts: [[715, 298], [770, 302], [830, 310], [900, 318], [980, 330]] },
  { id: 'En', name: 'Doğu Rıhtımı', pts: [[715, 298], [728, 262], [738, 215], [748, 165], [758, 110]] },
  { id: 'F', name: 'Fabrika Yolu', pts: [[748, 165], [830, 166], [870, 158]] },
  { id: 'I', name: 'Sanayi Yolu', main: true, pts: [[830, 310], [838, 360], [845, 420], [860, 470], [890, 520]] },
  // Mekânların kapısına inen kısa sokaklar
  { id: 'apartment', name: 'Apartman avlusu', pts: [[250, 164], [245, 195], [232, 220]] },
  { id: 'school', name: 'Okul önü', pts: [[390, 226], [385, 205]] },
  { id: 'supermarket', name: 'Market sokağı', pts: [[470, 258], [462, 300], [465, 340], [452, 378]] },
  { id: 'home', name: 'Sığınak girişi', pts: [[300, 342], [308, 318]] },
  { id: 'elderly', name: 'Huzurevi yolu', pts: [[150, 440], [140, 412]] },
  { id: 'hospital', name: 'Hastane önü', pts: [[615, 180], [590, 160], [560, 152]] },
  { id: 'mall', name: 'AVM girişi', pts: [[770, 302], [775, 280]] },
  { id: 'checkpoint', name: 'Kontrol noktası', pts: [[870, 158], [872, 136]] },
  { id: 'hardware', name: 'Nalbur önü', pts: [[200, 320], [194, 310], [188, 300]] },
  { id: 'bakery', name: 'Fırın kapısı', pts: [[345, 428], [340, 440], [335, 452]] },
  { id: 'pharmacy', name: 'Eczane köşesi', pts: [[400, 280], [405, 290], [410, 300]] },
  { id: 'gasStation', name: 'Benzinlik girişi', pts: [[530, 450], [518, 455], [505, 460]] },
  { id: 'railyard', name: 'Gar deposu yolu', pts: [[300, 186], [295, 150], [290, 118]] },
  { id: 'policeStation', name: 'Karakol önü', pts: [[900, 318], [908, 304], [915, 290]] },
];

/** Mekânların sokaktaki kapı noktası (keşifçi burada arar). */
export const LOCATION_DOORS: Record<LocationId, Pt> = {
  apartment: [232, 220],
  school: [385, 205],
  supermarket: [452, 378],
  elderly: [140, 412],
  hospital: [560, 152],
  mall: [775, 280],
  factory: [845, 420],
  checkpoint: [872, 136],
  hardware: [188, 300],
  bakery: [335, 452],
  pharmacy: [410, 300],
  gasStation: [505, 460],
  railyard: [290, 118],
  policeStation: [915, 290],
};

export const HOME_DOOR: Pt = [308, 318];

/** Mahallelerin sokaktaki merkez noktası (devriyeler bunlar arasında dolaşır). */
export const DISTRICT_DOORS: Record<DistrictId, Pt> = {
  oldQuarter: [255, 368],
  deadEnd: [150, 440],
  centralBlvd: [465, 340],
  riverbank: [615, 180],
  marketSq: [770, 302],
  industrial: [845, 420],
  northFront: [830, 166],
};

/** Haritanın dışından gelen yollar (konvoylar buradan girer). */
export const MAP_ENTRIES: Pt[] = [[95, 100], [90, 482], [980, 330], [890, 520], [40, 222]];

// ---------- Ağ ----------

const key = (p: Pt) => `${p[0]},${p[1]}`;

interface Graph {
  nodes: Map<string, Pt>;
  adj: Map<string, { to: string; w: number }[]>;
}

function buildGraph(): Graph {
  const nodes = new Map<string, Pt>();
  const adj = new Map<string, { to: string; w: number }[]>();
  const link = (a: Pt, b: Pt, w: number) => {
    const ka = key(a);
    const kb = key(b);
    nodes.set(ka, a);
    nodes.set(kb, b);
    if (!adj.has(ka)) adj.set(ka, []);
    if (!adj.has(kb)) adj.set(kb, []);
    adj.get(ka)!.push({ to: kb, w });
    adj.get(kb)!.push({ to: ka, w });
  };
  for (const s of STREETS) {
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1]!;
      const b = s.pts[i]!;
      // Ana caddeler biraz "ucuz": konvoy ve devriyeler ara sokak yerine caddeyi seçer.
      link(a, b, Math.hypot(b[0] - a[0], b[1] - a[1]) * (s.main ? 0.85 : 1));
    }
  }
  return { nodes, adj };
}

let graph: Graph | null = null;
const getGraph = () => (graph ??= buildGraph());

/** Bir noktaya en yakın kavşak/düğüm. */
export function nearestNode(p: Pt): Pt {
  let best: Pt = p;
  let bd = Infinity;
  for (const n of getGraph().nodes.values()) {
    const d = (n[0] - p[0]) ** 2 + (n[1] - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

/** İki nokta arasındaki en kısa sokak yolu (Dijkstra). Noktalar ağa en yakın düğümden bağlanır. */
export function streetPath(from: Pt, to: Pt): Pt[] {
  const g = getGraph();
  const s = key(nearestNode(from));
  const t = key(nearestNode(to));
  const dist = new Map<string, number>([[s, 0]]);
  const prev = new Map<string, string>();
  const open = new Set<string>([s]);
  while (open.size) {
    let u = '';
    let ud = Infinity;
    for (const k of open) {
      const d = dist.get(k)!;
      if (d < ud) {
        ud = d;
        u = k;
      }
    }
    open.delete(u);
    if (u === t) break;
    for (const { to: v, w } of g.adj.get(u) ?? []) {
      const nd = ud + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        open.add(v);
      }
    }
  }
  const out: Pt[] = [];
  let cur: string | undefined = t;
  while (cur) {
    out.push(g.nodes.get(cur)!);
    if (cur === s) break;
    cur = prev.get(cur);
  }
  return out.reverse();
}

export function pathLength(pts: readonly Pt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return L;
}

/** SVG yol verisi; köşeler hafifçe yuvarlatılır ki yürüyüş kırık görünmesin. */
export function pathD(pts: readonly Pt[]): string {
  if (pts.length === 0) return '';
  const r = (n: number) => Math.round(n * 10) / 10;
  let d = `M ${r(pts[0]![0])} ${r(pts[0]![1])}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${r(pts[i]![0])} ${r(pts[i]![1])}`;
  return d;
}

/** Yol üzerinde 0..1 arası konum ve o anki hareket yönü. */
export function pointAt(pts: readonly Pt[], t: number): { x: number; y: number; dx: number; dy: number } {
  if (pts.length === 1) return { x: pts[0]![0], y: pts[0]![1], dx: 1, dy: 0 };
  const total = pathLength(pts);
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (want <= seg || i === pts.length - 1) {
      const k = seg === 0 ? 0 : Math.min(1, want / seg);
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0], dy: b[1] - a[1] };
    }
    want -= seg;
  }
  const last = pts[pts.length - 1]!;
  return { x: last[0], y: last[1], dx: 1, dy: 0 };
}

/**
 * Ölçek, çizimin kendi içindeki oranlara göre: çizimdeki insanlar ~12 birim, binek araçlar ~17 birim.
 * Kuşbakışı çizim insanları biraz büyük gösterdiği için figürler de onlara uyar:
 * insan ≈ 10 birim (≈1,75 m), askerî kamyon ≈ 8 m → 30 birim. Hızlar gerçek: yürüme ≈ 1,4 m/sn,
 * enkazlı sokakta kamyon ≈ 15 km/sa.
 */
export const MAP_SCALE = {
  unitsPerMeter: 5.7,
  personHeight: 10,
  truckLength: 30,
  walkSpeed: 8,
  truckSpeed: 24,
};
