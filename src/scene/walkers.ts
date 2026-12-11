/**
 * Sığınak kesitinde yürüyen figürler: bir figürün yeri değişince ışınlanmak yerine
 * merdiven ve geçitlerden geçerek, gerçekçi hızla yürür.
 * Koordinatlar kesit çiziminin pikselleri (1280x714).
 */
export interface Pt {
  x: number;
  y: number;
}

export type Level = 'surface' | 'water' | 'ground';

/** Avludan su odasına inen merdiven ve su odasından alt kata inen el merdiveni. */
export const PASSAGES = {
  stairTop: { x: 730, y: 250 },
  stairFoot: { x: 818, y: 423 },
  ladderTop: { x: 800, y: 423 },
  ladderFoot: { x: 800, y: 592 },
} as const;

/** Yürüme hızı (çizim pikseli / sn). Figür boyu ~100 px ≈ 1,7 m: düz yolda ~1,2 m/sn. */
export const WALK_SPEED = 72;
export const CLIMB_SPEED = 34;

export function levelOf(y: number): Level {
  return y < 330 ? 'surface' : y < 510 ? 'water' : 'ground';
}

const ORDER: Level[] = ['surface', 'water', 'ground'];

/** a'dan b'ye uğranacak noktalar (a hariç, b dahil). Kat değişirse merdivenden geçer. */
export function routeBetween(a: Pt, b: Pt): Pt[] {
  const la = ORDER.indexOf(levelOf(a.y));
  const lb = ORDER.indexOf(levelOf(b.y));
  if (la === lb) return [{ x: b.x, y: b.y }];
  const P = PASSAGES;
  const down: Pt[][] = [
    [P.stairTop, P.stairFoot], // avlu → su odası
    [P.ladderTop, P.ladderFoot], // su odası → alt kat
  ];
  const path: Pt[] = [];
  if (la < lb) {
    for (let i = la; i < lb; i++) path.push(...down[i]!);
  } else {
    for (let i = la - 1; i >= lb; i--) path.push(...[...down[i]!].reverse());
  }
  path.push({ x: b.x, y: b.y });
  // Art arda aynı noktayı ele (merdiven ayağı ile el merdiveni başı yakın).
  return path.filter((p, i) => i === 0 || Math.hypot(p.x - path[i - 1]!.x, p.y - path[i - 1]!.y) > 1);
}

/** Bir parçanın süresi (ms): dik parçalar tırmanma hızıyla. */
export function segmentMs(a: Pt, b: Pt): number {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const d = Math.hypot(dx, dy);
  const speed = dy > dx ? CLIMB_SPEED : WALK_SPEED;
  return Math.max(120, Math.round((d / speed) * 1000));
}

export interface Walker {
  /** Şu an yöneldiği nokta (CSS geçişi buraya kayar). */
  at: Pt;
  /** Sıradaki noktalar. */
  path: Pt[];
  /** Bu parçanın süresi (ms); 0 ise yerinde duruyor. */
  ms: number;
  walking: boolean;
  /** Merdiven veya el merdiveninde dikey tırmanış/iniş yapıyor mu. */
  climbing?: boolean;
  facingLeft: boolean;
  /** Varış noktası (değişince yeni rota çizilir). */
  goal: Pt;
  /** Her yeni parçada artar; zamanlayıcı anahtarı. */
  seg: number;
}

function isClimbSegment(a: Pt, b: Pt): boolean {
  return Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
}

export function idleWalker(p: Pt, facingLeft: boolean): Walker {
  return { at: p, path: [], ms: 0, walking: false, climbing: false, facingLeft, goal: p, seg: 0 };
}

/** Yeni hedefe yürümeye başla. */
export function retarget(w: Walker, goal: Pt, goalFacingLeft: boolean): Walker {
  if (Math.hypot(goal.x - w.goal.x, goal.y - w.goal.y) < 1) {
    return w.walking ? w : { ...w, facingLeft: goalFacingLeft };
  }
  const rawRoute = routeBetween(w.at, goal);
  const route =
    rawRoute.length > 1 && Math.hypot(rawRoute[0]!.x - w.at.x, rawRoute[0]!.y - w.at.y) < 1
      ? rawRoute.slice(1)
      : rawRoute;
  const first = route[0]!;
  if (Math.hypot(first.x - w.at.x, first.y - w.at.y) < 1 && route.length === 1) {
    return { ...idleWalker(goal, goalFacingLeft), seg: w.seg + 1 };
  }
  return {
    at: first,
    path: route.slice(1),
    ms: segmentMs(w.at, first),
    walking: true,
    climbing: isClimbSegment(w.at, first),
    facingLeft: first.x < w.at.x - 0.5 ? true : first.x > w.at.x + 0.5 ? false : w.facingLeft,
    goal,
    seg: w.seg + 1,
  };
}

/** Bir parça bitti: sıradakine geç ya da dur. */
export function advance(w: Walker, goalFacingLeft: boolean): Walker {
  const next = w.path[0];
  if (!next) return { ...w, ms: 0, walking: false, climbing: false, facingLeft: goalFacingLeft, seg: w.seg + 1 };
  return {
    ...w,
    at: next,
    path: w.path.slice(1),
    ms: segmentMs(w.at, next),
    climbing: isClimbSegment(w.at, next),
    facingLeft: next.x < w.at.x - 0.5 ? true : next.x > w.at.x + 0.5 ? false : w.facingLeft,
    seg: w.seg + 1,
  };
}
