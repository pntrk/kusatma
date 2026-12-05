import type { DistrictId, FactionAttitude, FactionId } from '@kusatma/rules';

/** Harita arayüzü için fraksiyon renkleri, kısa adlar ve mahalle çapa noktaları (harita yüzdesi). */
export const FACTION_COLORS: Record<FactionId, string> = {
  trader: '#e0a83e',
  church: '#79b4e0',
  gang: '#e0564f',
  military: '#8fb35d',
};
export const INDEPENDENT_COLOR = '#c9c1b0';

export const FACTION_SHORT: Record<FactionId, string> = {
  trader: 'Lonca',
  church: 'Cemaat',
  gang: 'Çete',
  military: 'Garnizon',
};

export const ATTITUDE_LABELS: Record<FactionAttitude, string> = {
  friendly: 'dost',
  neutral: 'tarafsız',
  hostile: 'düşman',
};

export const ATTITUDE_TONE: Record<FactionAttitude, 'good' | 'neutral' | 'bad'> = {
  friendly: 'good',
  neutral: 'neutral',
  hostile: 'bad',
};

export function controllerColor(f: FactionId | null): string {
  return f ? FACTION_COLORS[f] : INDEPENDENT_COLOR;
}

export function controllerShort(f: FactionId | null): string {
  return f ? FACTION_SHORT[f] : 'Bağımsız';
}

export const DISTRICT_ANCHORS: Record<DistrictId, { xPct: number; yPct: number }> = {
  oldQuarter: { xPct: 31, yPct: 53 },
  deadEnd: { xPct: 14, yPct: 72 },
  centralBlvd: { xPct: 45, yPct: 68 },
  riverbank: { xPct: 58, yPct: 22 },
  marketSq: { xPct: 78, yPct: 48 },
  industrial: { xPct: 84, yPct: 77 },
  northFront: { xPct: 87, yPct: 21 },
};

/** Köprü üzerinden giden yollar haritadaki köprü noktasından geçer. */
export const BRIDGE_ANCHOR = { xPct: 63.5, yPct: 51 };
