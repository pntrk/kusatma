// Haritadaki konumlar ve yollar: şehir haritası ve gece sahnesi aynı çizimi kullanır.
// Koordinatlar harita kutusunun yüzdesidir; SVG katmanı 1000x560 görünüm kutusundadır.
import { planRoute, type DistrictId, type GameState, type LocationId, type RouteDef } from '@kusatma/rules';
import { DISTRICT_DOORS, HOME_DOOR, LOCATION_DOORS, pathD, streetPath, type Pt } from './streets';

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
  hardware: { xPct: 17.8, yPct: 51.4 },
  bakery: { xPct: 32.8, yPct: 82.5 },
  pharmacy: { xPct: 42, yPct: 53.4 },
  gasStation: { xPct: 49.2, yPct: 80.7 },
  railyard: { xPct: 30, yPct: 18.6 },
  policeStation: { xPct: 92.8, yPct: 48.6 },
};

export const SHELTER_2D_COORD: MapPoint = { xPct: 31, yPct: 53 };

export const sx = (p: { xPct: number }) => p.xPct * 10;
export const sy = (p: { yPct: number }) => p.yPct * 5.6;

/** Bir yol kesimini (iki mahalle arası) haritadaki gerçek sokaklardan çizer. */
export function edgePoints(edge: RouteDef, from: DistrictId): Pt[] {
  const to = edge.a === from ? edge.b : edge.a;
  return streetPath(DISTRICT_DOORS[from], DISTRICT_DOORS[to]);
}

export function edgePath(edge: RouteDef, from: DistrictId): string {
  return pathD(edgePoints(edge, from));
}

export function routePoints(districts: DistrictId[], edges: RouteDef[]): Pt[] {
  const out: Pt[] = [];
  edges.forEach((e, i) => {
    const seg = edgePoints(e, districts[i]!);
    out.push(...(out.length ? seg.slice(1) : seg));
  });
  return out;
}

export function routePath(districts: DistrictId[], edges: RouteDef[]): string {
  return pathD(routePoints(districts, edges));
}

/** Sığınaktan bir mekâna gece yolu: sokaklardan geçen yol, varış noktası ve durak sayısı. */
export function scoutPath(
  state: GameState,
  locationId: LocationId,
): { d: string; pts: Pt[]; end: MapPoint; hops: number } {
  const route = planRoute(state, locationId);
  const pts = streetPath(HOME_DOOR, LOCATION_DOORS[locationId]);
  const last = pts[pts.length - 1]!;
  return { d: pathD(pts), pts, end: { xPct: last[0] / 10, yPct: last[1] / 5.6 }, hops: route.hops };
}
