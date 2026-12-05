// Haritadaki konumlar ve yollar: şehir haritası ve gece sahnesi aynı çizimi kullanır.
// Koordinatlar harita kutusunun yüzdesidir; SVG katmanı 1000x560 görünüm kutusundadır.
import { planRoute, type DistrictId, type GameState, type LocationId, type RouteDef } from '@kusatma/rules';
import { BRIDGE_ANCHOR, DISTRICT_ANCHORS } from './territoryUi';

export interface MapPoint {
  xPct: number;
  yPct: number;
}

/** Çizimdeki binalarla hizalı mekân noktaları. */
export const LOCATION_2D_COORDS: Record<LocationId, MapPoint> = {
  elderly: { xPct: 14, yPct: 72 },
  apartment: { xPct: 23, yPct: 39 },
  school: { xPct: 38, yPct: 26 },
  supermarket: { xPct: 45, yPct: 68 },
  hospital: { xPct: 58, yPct: 22 },
  mall: { xPct: 78, yPct: 48 },
  factory: { xPct: 84, yPct: 77 },
  checkpoint: { xPct: 87, yPct: 21 },
};

export const SHELTER_2D_COORD: MapPoint = { xPct: 31, yPct: 53 };

export const sx = (p: { xPct: number }) => p.xPct * 10;
export const sy = (p: { yPct: number }) => p.yPct * 5.6;

/** Bir yol kesimini harita üzerinde hafif kavisli çizer; köprü yolları köprü noktasından geçer. */
export function edgePath(edge: RouteDef, from: DistrictId): string {
  const to = edge.a === from ? edge.b : edge.a;
  const a = DISTRICT_ANCHORS[from];
  const b = DISTRICT_ANCHORS[to];
  const viaBridge = edge.bridge && edge.boulevard;
  if (viaBridge) {
    return `M ${sx(a)} ${sy(a)} Q ${(sx(a) + sx(BRIDGE_ANCHOR)) / 2} ${(sy(a) + sy(BRIDGE_ANCHOR)) / 2 - 16} ${sx(BRIDGE_ANCHOR)} ${sy(BRIDGE_ANCHOR)} Q ${(sx(BRIDGE_ANCHOR) + sx(b)) / 2} ${(sy(BRIDGE_ANCHOR) + sy(b)) / 2 - 14} ${sx(b)} ${sy(b)}`;
  }
  return `M ${sx(a)} ${sy(a)} Q ${(sx(a) + sx(b)) / 2} ${(sy(a) + sy(b)) / 2 - 22} ${sx(b)} ${sy(b)}`;
}

export function routePath(districts: DistrictId[], edges: RouteDef[]): string {
  return edges.map((e, i) => edgePath(e, districts[i]!)).join(' ');
}

/** Sığınaktan bir mekâna gece yolu: SVG yolu ve varış noktası. */
export function scoutPath(state: GameState, locationId: LocationId): { d: string; end: MapPoint; hops: number } {
  const route = planRoute(state, locationId);
  const dest = LOCATION_2D_COORDS[locationId];
  const home = SHELTER_2D_COORD;
  const d =
    route.hops > 0
      ? routePath(route.districts, route.edges)
      : `M ${sx(home)} ${sy(home)} Q ${(sx(home) + sx(dest)) / 2} ${(sy(home) + sy(dest)) / 2 - 26} ${sx(dest)} ${sy(dest)}`;
  const end = route.hops > 0 ? DISTRICT_ANCHORS[route.districts[route.districts.length - 1]!] : dest;
  return { d, end, hops: route.hops };
}
