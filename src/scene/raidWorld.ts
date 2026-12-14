/**
 * 2D Yan Kesit Gece Yağması Mimari Dünyası, Fizik ve Rota Motoru.
 *
 * - 1280 × 580 sahne koordinatlarında 3 katlı This War of Mine tarzı kesit bina:
 *   • Üst Kat  (y = 205): upper (120..660) ──[kapı 660]── locked (660..1160)
 *   • Zemin    (y = 375): çıkış (45..120) · entry (120..520) ──[kapı 520]── hall (520..1160)
 *   • Bodrum   (y = 540): storage (520..1160)
 * - Dikey Geçişler:
 *   • Merdiven: entry (240, 375) ⇄ upper (240, 205)
 *   • El Merdiveni: hall (835, 375) ⇄ storage (835, 540)
 */
import type { ScavengeRoomView } from '@kusatma/rules';

export const RAID_W = 1280;
export const RAID_H = 580;

export type RaidFloor = 1 | 0 | -1;

export const FLOOR_Y: Record<RaidFloor, number> = {
  1: 205,
  0: 375,
  [-1]: 540,
};

export const FLOOR_CEIL: Record<RaidFloor, number> = {
  1: 42,
  0: 215,
  [-1]: 385,
};

export interface RoomGeometry {
  id: string;
  floor: RaidFloor;
  x1: number;
  x2: number;
  yFloor: number;
  yCeil: number;
  containerX: number;
  alcoveX?: number;
  doorX?: number; // Bu odaya giren kilitli/kapalı geçit x konumu
  exitX?: number;
}

export const ROOM_GEOM: Record<string, RoomGeometry> = {
  entry: {
    id: 'entry',
    floor: 0,
    x1: 70,
    x2: 520,
    yFloor: FLOOR_Y[0],
    yCeil: FLOOR_CEIL[0],
    containerX: 392,
    exitX: 102,
  },
  hall: {
    id: 'hall',
    floor: 0,
    x1: 520,
    x2: 1170,
    yFloor: FLOOR_Y[0],
    yCeil: FLOOR_CEIL[0],
    containerX: 1020,
    alcoveX: 675,
    doorX: 520,
  },
  upper: {
    id: 'upper',
    floor: 1,
    x1: 120,
    x2: 660,
    yFloor: FLOOR_Y[1],
    yCeil: FLOOR_CEIL[1],
    containerX: 545,
    alcoveX: 410,
    doorX: 240,
  },
  locked: {
    id: 'locked',
    floor: 1,
    x1: 660,
    x2: 1170,
    yFloor: FLOOR_Y[1],
    yCeil: FLOOR_CEIL[1],
    containerX: 1030,
    alcoveX: 790,
    doorX: 660,
  },
  storage: {
    id: 'storage',
    floor: -1,
    x1: 520,
    x2: 1170,
    yFloor: FLOOR_Y[-1],
    yCeil: FLOOR_CEIL[-1],
    containerX: 1035,
    alcoveX: 635,
    doorX: 835,
  },
};

export interface RaidConnector {
  id: string;
  kind: 'stairs' | 'ladder';
  x: number;
  fromFloor: RaidFloor;
  toFloor: RaidFloor;
  fromRoom: string;
  toRoom: string;
}

export const RAID_CONNECTORS: RaidConnector[] = [
  {
    id: 'main-stairs',
    kind: 'stairs',
    x: 240,
    fromFloor: 0,
    toFloor: 1,
    fromRoom: 'entry',
    toRoom: 'upper',
  },
  {
    id: 'basement-ladder',
    kind: 'ladder',
    x: 835,
    fromFloor: 0,
    toFloor: -1,
    fromRoom: 'hall',
    toRoom: 'storage',
  },
];

export interface RaidDoor {
  id: string;
  roomId: string; // Engel bu odanın obstacle'ına bağlıdır
  otherRoomId: string;
  floor: RaidFloor;
  x: number;
  isHatch?: boolean;
}

export const RAID_DOORS: RaidDoor[] = [
  { id: 'door-hall', roomId: 'hall', otherRoomId: 'entry', floor: 0, x: 520 },
  { id: 'door-locked', roomId: 'locked', otherRoomId: 'upper', floor: 1, x: 660 },
  { id: 'hatch-storage', roomId: 'storage', otherRoomId: 'hall', floor: 0, x: 835, isHatch: true },
];

export function floorFromY(y: number): RaidFloor {
  if (y < 290) return 1;
  if (y < 460) return 0;
  return -1;
}

export function roomAtPosition(x: number, y: number): string {
  const fl = floorFromY(y);
  if (fl === 1) return x < 660 ? 'upper' : 'locked';
  if (fl === -1) return 'storage';
  return x < 520 ? 'entry' : 'hall';
}

export function roomCenter(roomId: string): { x: number; y: number } {
  const g = ROOM_GEOM[roomId] ?? ROOM_GEOM.entry!;
  return { x: Math.round((g.x1 + g.x2) / 2), y: g.yFloor };
}

/** İki nokta arasında kat ve merdiven farkını gözeten yürüyüş rotası üretir. */
export function computeRaidRoute(
  from: { x: number; y: number },
  to: { x: number; y: number },
  roomMap: Record<string, ScavengeRoomView>,
): { x: number; y: number }[] {
  const fA = floorFromY(from.y);
  const fB = floorFromY(to.y);
  const clampTarget = (x: number, fl: RaidFloor) => {
    const minX = fl === 0 ? 84 : fl === 1 ? 142 : 542;
    const maxX = 1148;
    return Math.max(minX, Math.min(maxX, x));
  };

  if (fA === fB) {
    return [{ x: clampTarget(to.x, fB), y: FLOOR_Y[fB] }];
  }

  const pts: { x: number; y: number }[] = [];
  let curFloor: RaidFloor = fA;

  // Önce zemin kata (0) in/çık
  if (curFloor === 1) {
    pts.push({ x: 240, y: FLOOR_Y[1] }, { x: 240, y: FLOOR_Y[0] });
    curFloor = 0;
  } else if (curFloor === -1) {
    pts.push({ x: 835, y: FLOOR_Y[-1] }, { x: 835, y: FLOOR_Y[0] });
    curFloor = 0;
  }

  // Hedef üst kat veya bodrumsa ilgili merdivene yürü
  if (fB === 1) {
    const upperBlocked = roomMap.upper && !roomMap.upper.obstacleCleared;
    if (!upperBlocked) {
      pts.push({ x: 240, y: FLOOR_Y[0] }, { x: 240, y: FLOOR_Y[1] });
      pts.push({ x: clampTarget(to.x, 1), y: FLOOR_Y[1] });
    } else {
      pts.push({ x: 240, y: FLOOR_Y[0] });
    }
  } else if (fB === -1) {
    const storageBlocked = roomMap.storage && !roomMap.storage.obstacleCleared;
    if (!storageBlocked) {
      pts.push({ x: 835, y: FLOOR_Y[0] }, { x: 835, y: FLOOR_Y[-1] });
      pts.push({ x: clampTarget(to.x, -1), y: FLOOR_Y[-1] });
    } else {
      pts.push({ x: 835, y: FLOOR_Y[0] });
    }
  } else {
    pts.push({ x: clampTarget(to.x, 0), y: FLOOR_Y[0] });
  }

  return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1]!.x, p.y - pts[i - 1]!.y) > 4);
}

/** Kapalı kilitli/molozlu kapılar ve bina dış duvarları için yatay çarpışma sınırı. */
export function clampRaidX(
  prevX: number,
  nextX: number,
  floor: RaidFloor,
  roomMap: Record<string, ScavengeRoomView>,
): number {
  const minX = floor === 0 ? 82 : floor === 1 ? 142 : 544;
  const maxX = 1148;
  let x = Math.max(minX, Math.min(maxX, nextX));

  // Üst kat kilitli oda kapısı (x = 660)
  if (floor === 1 && roomMap.locked && !roomMap.locked.obstacleCleared) {
    if (prevX <= 640 && x > 638) x = 638;
    if (prevX >= 680 && x < 682) x = 682;
  }

  // Zemin kat salon kapısı (x = 520, engel varsa)
  if (floor === 0 && roomMap.hall && !roomMap.hall.obstacleCleared) {
    if (prevX <= 500 && x > 498) x = 498;
    if (prevX >= 540 && x < 542) x = 542;
  }

  return x;
}

export type RaidInteractable =
  | { kind: 'exit'; x: number; y: number; label: string }
  | { kind: 'container'; roomId: string; x: number; y: number; label: string; searched: boolean }
  | { kind: 'door'; door: RaidDoor; x: number; y: number; label: string; blocked: boolean; obstacle: 'locked' | 'rubble' | 'none' }
  | { kind: 'alcove'; roomId: string; x: number; y: number; label: string }
  | { kind: 'connector'; connector: RaidConnector; direction: 'up' | 'down'; x: number; y: number; label: string; blockedRoomId?: string };

/** Oyuncunun hemen yanındaki birincil etkileşim nesnesini bulur ([E] ipucu için). */
export function findNearestInteractable(
  x: number,
  y: number,
  hidden: boolean,
  roomMap: Record<string, ScavengeRoomView>,
): RaidInteractable | null {
  const fl = floorFromY(y);
  const candidates: { dist: number; item: RaidInteractable }[] = [];

  // Çıkış (zemin kat sol sokak kenarı)
  if (fl === 0 && Math.abs(x - 102) <= 68) {
    candidates.push({
      dist: Math.abs(x - 102) - 8,
      item: { kind: 'exit', x: 102, y: FLOOR_Y[0], label: 'Sığınağa Dön' },
    });
  }

  // Kapılar (kilitli veya molozlu engeller, ya da bitişik kapalı odayı dinleme)
  for (const d of RAID_DOORS) {
    if (d.floor !== fl) continue;
    const dist = Math.abs(x - d.x);
    if (dist <= 62) {
      const targetRoom = roomMap[d.roomId];
      if (!targetRoom) continue;
      const blocked = !targetRoom.obstacleCleared;
      if (blocked || !targetRoom.listened) {
        candidates.push({
          dist: dist - (blocked ? 14 : 2),
          item: {
            kind: 'door',
            door: d,
            x: d.x,
            y: FLOOR_Y[fl],
            blocked,
            obstacle: targetRoom.obstacle,
            label: blocked
              ? targetRoom.obstacle === 'locked'
                ? `${targetRoom.name} · Kilidi Aç`
                : `${targetRoom.name} · Molozu Kaldır`
              : `${targetRoom.name} · Kapıyı Dinle`,
          },
        });
      }
    }
  }

  // Odadaki dolaplar ve saklanma nişleri
  for (const g of Object.values(ROOM_GEOM)) {
    if (g.floor !== fl) continue;
    const rv = roomMap[g.id];
    if (!rv || !rv.obstacleCleared) continue;

    const cDist = Math.abs(x - g.containerX);
    if (cDist <= 64) {
      candidates.push({
        dist: cDist,
        item: {
          kind: 'container',
          roomId: g.id,
          x: g.containerX,
          y: g.yFloor,
          searched: rv.searched,
          label: rv.searched ? `${rv.containerName} · Aç` : `${rv.containerName} · Ara`,
        },
      });
    }

    if (g.alcoveX != null) {
      const aDist = Math.abs(x - g.alcoveX);
      if (aDist <= 54) {
        candidates.push({
          dist: aDist - (hidden ? 20 : 0),
          item: {
            kind: 'alcove',
            roomId: g.id,
            x: g.alcoveX,
            y: g.yFloor,
            label: hidden ? 'Gölgeden Çık' : 'Gölgeye Saklan',
          },
        });
      }
    }
  }

  // Merdiven ve el merdiveni geçişleri
  for (const c of RAID_CONNECTORS) {
    if (c.fromFloor === fl && Math.abs(x - c.x) <= 52) {
      const targetRv = roomMap[c.toRoom];
      const blocked = targetRv && !targetRv.obstacleCleared;
      candidates.push({
        dist: Math.abs(x - c.x) + 12,
        item: {
          kind: 'connector',
          connector: c,
          direction: c.toFloor > fl ? 'up' : 'down',
          x: c.x,
          y: FLOOR_Y[fl],
          blockedRoomId: blocked ? c.toRoom : undefined,
          label: c.toFloor > fl ? 'Üst Kata Çık (W)' : 'Bodruma İn (S)',
        },
      });
    } else if (c.toFloor === fl && Math.abs(x - c.x) <= 52) {
      candidates.push({
        dist: Math.abs(x - c.x) + 12,
        item: {
          kind: 'connector',
          connector: c,
          direction: c.fromFloor > fl ? 'up' : 'down',
          x: c.x,
          y: FLOOR_Y[fl],
          label: c.fromFloor > fl ? 'Zemin Kata Çık (W)' : 'Zemin Kata İn (S)',
        },
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0]!.item;
}
