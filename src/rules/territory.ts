import { DISTRICTS, DISTRICT_IDS, HOME_DISTRICT, INITIAL_FACTIONS, LOCATIONS, ROUTES, TERRITORY } from './content';
import { CLIMATE } from './content';
import { roadStates, type RoadState } from './climate';
import type { DistrictId, DistrictState, FactionId, GameState, LocationId, RouteDef } from './types';

/** Derin şehir haritası: sis, yollar ve fraksiyonların bölge kontrolü. Saf fonksiyonlar. */

export type FactionAttitude = 'friendly' | 'neutral' | 'hostile';

export interface RoutePlan {
  /** Sığınaktan hedefe sırayla geçilen mahalleler (ev dahil). */
  districts: DistrictId[];
  edges: RouteDef[];
  hops: number;
  /** Bu geceki yolculukta yolda bir olay yaşanma olasılığı (0..1). */
  danger: number;
  /** Yolculuğun ek yorgunluğu. */
  fatigue: number;
  /** Rotadaki düşman kontrolündeki ara mahalleler. */
  hostileTransit: DistrictId[];
  /** Karla kapalı yollar yüzünden hedefe hiç yol yok. */
  closed: boolean;
  /** Kar yüzünden açık yol uzadı (kısa yol kapalı). */
  detour: boolean;
  /** Rotada karı derin (yorucu) yollar. */
  deepSnow: RouteDef[];
}

export function initialDistricts(): Record<DistrictId, DistrictState> {
  const out = {} as Record<DistrictId, DistrictState>;
  for (const id of DISTRICT_IDS) {
    const def = DISTRICTS[id];
    out[id] = { id, fog: 'hidden', controller: def.initialController, hold: def.initialHold };
  }
  revealDistrict(out, HOME_DISTRICT);
  return out;
}

export function districtOf(locationId: LocationId): DistrictId {
  return LOCATIONS[locationId].district;
}

export function neighbors(id: DistrictId): DistrictId[] {
  const out: DistrictId[] = [];
  for (const r of ROUTES) {
    if (r.a === id) out.push(r.b);
    else if (r.b === id) out.push(r.a);
  }
  return out;
}

/**
 * Bir mahalleyi keşfedilmiş yapar ve komşularını haritaya "duyulan" olarak ekler.
 * Yeni duyulan mahallelerin listesini döndürür. districts yerinde değiştirilir.
 */
export function revealDistrict(districts: Record<DistrictId, DistrictState>, id: DistrictId): DistrictId[] {
  const d = districts[id];
  d.fog = 'scouted';
  const newly: DistrictId[] = [];
  for (const n of neighbors(id)) {
    if (districts[n].fog === 'hidden') {
      districts[n].fog = 'rumored';
      newly.push(n);
    }
  }
  return newly;
}

export function factionAttitude(state: Pick<GameState, 'factions'>, faction: FactionId | null): FactionAttitude {
  if (!faction) return 'neutral';
  const rep = state.factions?.[faction]?.reputation ?? 0;
  if (rep >= TERRITORY.friendlyRep) return 'friendly';
  if (rep <= TERRITORY.hostileRep) return 'hostile';
  return 'neutral';
}

export function isContested(d: DistrictState): boolean {
  return d.hold < TERRITORY.contestedHold;
}

export function districtsOf(state: Pick<GameState, 'districts'>, faction: FactionId): DistrictId[] {
  return DISTRICT_IDS.filter((id) => state.districts[id]?.controller === faction);
}

export function factionName(faction: FactionId | null): string {
  return faction ? INITIAL_FACTIONS[faction].name : 'Bağımsız siviller';
}

/** Yol ağı üzerinde sığınaktan bir mahalleye en kısa (durak sayısı, sonra temel tehlike) yol. */
export function shortestPath(
  target: DistrictId,
  closed: ReadonlySet<RouteDef> = new Set(),
): { districts: DistrictId[]; edges: RouteDef[]; reachable: boolean } {
  const dist = new Map<DistrictId, number>([[HOME_DISTRICT, 0]]);
  const prev = new Map<DistrictId, { from: DistrictId; edge: RouteDef }>();
  const queue: DistrictId[] = [HOME_DISTRICT];
  const done = new Set<DistrictId>();
  while (queue.length > 0) {
    queue.sort((x, y) => (dist.get(x) ?? Infinity) - (dist.get(y) ?? Infinity));
    const cur = queue.shift()!;
    if (done.has(cur)) continue;
    done.add(cur);
    for (const edge of ROUTES) {
      if (closed.has(edge)) continue;
      const next = edge.a === cur ? edge.b : edge.b === cur ? edge.a : null;
      if (!next || done.has(next)) continue;
      const cost = (dist.get(cur) ?? 0) + 1 + edge.danger;
      if (cost < (dist.get(next) ?? Infinity)) {
        dist.set(next, cost);
        prev.set(next, { from: cur, edge });
        queue.push(next);
      }
    }
  }
  const districts: DistrictId[] = [target];
  const edges: RouteDef[] = [];
  let cur = target;
  while (cur !== HOME_DISTRICT) {
    const p = prev.get(cur);
    if (!p) return { districts: [target], edges: [], reachable: false };
    edges.unshift(p.edge);
    districts.unshift(p.from);
    cur = p.from;
  }
  return { districts, edges, reachable: true };
}

export function planRoute(
  state: Pick<GameState, 'factions' | 'districts' | 'cityEvents' | 'day' | 'winterStart' | 'winterEnd' | 'seed'>,
  locationId: LocationId,
): RoutePlan {
  const target = districtOf(locationId);
  const roads: Map<RouteDef, RoadState> = roadStates(state);
  const closedSet = new Set([...roads].filter(([, s]) => s === 'closed').map(([e]) => e));
  const open = shortestPath(target, closedSet);
  const plain = closedSet.size > 0 ? shortestPath(target) : open;
  const closed = !open.reachable;
  const { districts, edges } = closed ? plain : open;
  const detour = !closed && open.edges.length > plain.edges.length;
  const deepSnow = edges.filter((e) => roads.get(e) === 'deep');
  const sniper = (state.cityEvents ?? []).some((e) => e.kind === 'sniperCurfew');
  const winter = state.day >= state.winterStart && state.day <= state.winterEnd;
  const hostileTransit: DistrictId[] = [];

  let danger = 0;
  edges.forEach((edge, i) => {
    const entering = districts[i + 1]!;
    const controller = state.districts?.[entering]?.controller ?? null;
    let d = edge.danger;
    if (sniper && edge.boulevard) d *= 2;
    if (factionAttitude(state, controller) === 'friendly') d *= 0.5;
    if (winter) d += TERRITORY.winterDangerPerHop;
    if (roads.get(edge) === 'deep') d += CLIMATE.snow.deepDanger;
    danger += d;
  });
  // Hedef dışındaki ara mahalleler (ev hariç) düşman kontrolündeyse geçiş riski
  for (const id of districts.slice(1, -1)) {
    if (factionAttitude(state, state.districts?.[id]?.controller ?? null) === 'hostile') {
      hostileTransit.push(id);
      danger += TERRITORY.hostileTransitDanger;
    }
  }

  const hops = edges.length;
  const fatigue =
    Math.max(0, hops - 1) * TERRITORY.fatiguePerExtraHop +
    (winter ? hops * TERRITORY.winterFatiguePerHop : 0) +
    deepSnow.length * CLIMATE.snow.deepFatigue;
  return {
    districts,
    edges,
    hops,
    danger: Math.min(TERRITORY.maxRouteDanger, Number(danger.toFixed(3))),
    fatigue,
    hostileTransit,
    closed,
    detour,
    deepSnow,
  };
}

/** Bölgenin kontrolü, çekişme ve sis durumuna göre hedefteki karşılaşma riski çarpanı. */
export function territoryRiskFactor(state: Pick<GameState, 'factions' | 'districts'>, locationId: LocationId): number {
  const d = state.districts?.[districtOf(locationId)];
  if (!d) return 1;
  let f = 1;
  const att = factionAttitude(state, d.controller);
  if (att === 'friendly') f *= TERRITORY.friendlyRisk;
  if (att === 'hostile') f *= TERRITORY.hostileRisk;
  if (d.controller && isContested(d)) f *= TERRITORY.contestedRisk;
  if (d.fog !== 'scouted') f *= TERRITORY.unscoutedRisk;
  return f;
}

/** Sığınağın mahallesini kimin tuttuğuna göre baskın olasılığı düzeltmesi. */
export function homeRaidModifier(state: Pick<GameState, 'factions' | 'districts'>): number {
  const home = state.districts?.[HOME_DISTRICT];
  if (!home?.controller) return 0;
  const att = factionAttitude(state, home.controller);
  if (att === 'hostile') return TERRITORY.homeRaid.hostile;
  if (att === 'friendly') return TERRITORY.homeRaid.friendly;
  return home.controller === 'gang' ? TERRITORY.homeRaid.gang : 0;
}

/** Bir fraksiyonun en zayıf bölgesine destek verir (yerinde). Desteklenen mahalleyi döndürür. */
export function supportFaction(districts: Record<DistrictId, DistrictState>, faction: FactionId): DistrictId | null {
  const own = DISTRICT_IDS.filter((id) => districts[id].controller === faction);
  if (own.length === 0) return null;
  own.sort((a, b) => districts[a].hold - districts[b].hold);
  const target = own[0]!;
  districts[target].hold = Math.min(TERRITORY.maxHold, districts[target].hold + TERRITORY.supportHoldGain);
  return target;
}

export function cloneDistricts(districts: Record<DistrictId, DistrictState>): Record<DistrictId, DistrictState> {
  const out = {} as Record<DistrictId, DistrictState>;
  for (const id of DISTRICT_IDS) out[id] = { ...districts[id] };
  return out;
}
