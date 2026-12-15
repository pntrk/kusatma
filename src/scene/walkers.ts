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

/**
 * Avludan su odasına inen beton merdiven ve su odasından yatakhaneye inen el merdiveni.
 * Merdiven çizimdeki basamakları izler: döşemedeki boşluktan kameraya doğru iner (üst → orta → ayak).
 * El merdiveni su odasının sağ duvarı dibindeki kapaktan yatakhaneye dik iner (koğuş perdesinin yanı).
 */
export const PASSAGES = {
  stairTop: { x: 776, y: 250 },
  stairMid: { x: 790, y: 346 },
  stairFoot: { x: 818, y: 423 },
  ladderTop: { x: 962, y: 423 },
  ladderFoot: { x: 962, y: 592 },
} as const;

/** El merdiveninin ekseni (çizim pikseli). */
export const LADDER_X = PASSAGES.ladderTop.x;

/** Yürüme hızı (çizim pikseli / sn). Figür boyu ~100 px ≈ 1,7 m: düz yolda ~1,2 m/sn. */
export const WALK_SPEED = 72;
/** Merdivende basamak basamak (~0,7 m/sn yol boyunca). */
export const STAIR_SPEED = 44;
/** El merdiveninde el-ayak sırasıyla tırmanış (~0,45 m/sn dikey). */
export const LADDER_SPEED = 27;
/** Eski ad: dik parçaların hızı (el merdiveni). */
export const CLIMB_SPEED = LADDER_SPEED;

/** Kat geçişinin türü ve yönü: figürün duruşu ve kameraya dönüşü buna göre seçilir. */
export type ClimbKind = 'ladderUp' | 'ladderDown' | 'stairsUp' | 'stairsDown';

function onStairs(p: Pt): boolean {
  return p.x >= 760 && p.x <= 836 && p.y >= 244 && p.y <= 430;
}

/** a→b parçası bir kat geçişiyse türü (değilse null). */
export function climbKindOf(a: Pt, b: Pt): ClimbKind | null {
  const dy = b.y - a.y;
  if (Math.abs(dy) < 3) return null;
  if (Math.abs(a.x - LADDER_X) < 3 && Math.abs(b.x - LADDER_X) < 3) return dy < 0 ? 'ladderUp' : 'ladderDown';
  if (onStairs(a) && onStairs(b)) return dy < 0 ? 'stairsUp' : 'stairsDown';
  return Math.abs(dy) > Math.abs(b.x - a.x) ? (dy < 0 ? 'ladderUp' : 'ladderDown') : null;
}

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
    [P.stairTop, P.stairMid, P.stairFoot], // avlu → su odası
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

/** Bir parçanın süresi (ms): merdiven ve el merdiveni kendi hızlarıyla. */
export function segmentMs(a: Pt, b: Pt): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const kind = climbKindOf(a, b);
  const speed = kind?.startsWith('ladder') ? LADDER_SPEED : kind ? STAIR_SPEED : WALK_SPEED;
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
  /** Merdiven veya el merdiveninde tırmanış/iniş yapıyor mu. */
  climbing?: boolean;
  /** Hangi geçitte, hangi yöne (merdivende kameraya doğru iner, el merdiveninde yüzü duvara). */
  climb?: ClimbKind | null;
  facingLeft: boolean;
  /** Varış noktası (değişince yeni rota çizilir). */
  goal: Pt;
  /** Her yeni parçada artar; zamanlayıcı anahtarı. */
  seg: number;
}

export function idleWalker(p: Pt, facingLeft: boolean): Walker {
  return { at: p, path: [], ms: 0, walking: false, climbing: false, climb: null, facingLeft, goal: p, seg: 0 };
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
    climbing: !!climbKindOf(w.at, first),
    climb: climbKindOf(w.at, first),
    facingLeft: first.x < w.at.x - 0.5 ? true : first.x > w.at.x + 0.5 ? false : w.facingLeft,
    goal,
    seg: w.seg + 1,
  };
}

/** Bir parça bitti: sıradakine geç ya da dur. */
export function advance(w: Walker, goalFacingLeft: boolean): Walker {
  const next = w.path[0];
  if (!next)
    return { ...w, ms: 0, walking: false, climbing: false, climb: null, facingLeft: goalFacingLeft, seg: w.seg + 1 };
  return {
    ...w,
    at: next,
    path: w.path.slice(1),
    ms: segmentMs(w.at, next),
    climbing: !!climbKindOf(w.at, next),
    climb: climbKindOf(w.at, next),
    facingLeft: next.x < w.at.x - 0.5 ? true : next.x > w.at.x + 0.5 ? false : w.facingLeft,
    seg: w.seg + 1,
  };
}
