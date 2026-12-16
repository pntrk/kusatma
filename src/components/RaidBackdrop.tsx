// Canlı keşif sahnesinin mimarisi: yıkık kesit bina, oda dokuları, mekâna özel eşyalar,
// ay ışığı sızan pencereler, merdiven ve el merdiveni. Yalnız çizim; etkileşim ScavengeExpeditionModal'da.
import type { LocationId } from '@kusatma/rules';
import { memo } from 'react';
import { FLOOR_CEIL, FLOOR_Y, RAID_CONNECTORS, RAID_DOORS, RAID_H, RAID_W, ROOM_GEOM, type RoomGeometry } from '../scene/raidWorld';

type Wall = 'plaster' | 'wallpaper' | 'tile' | 'concrete' | 'wood' | 'brick';
type Floor = 'planks' | 'tile' | 'concrete';
type Prop =
  | 'shelf'
  | 'rack'
  | 'bed'
  | 'hospitalBed'
  | 'sofa'
  | 'table'
  | 'desk'
  | 'fridge'
  | 'counter'
  | 'oven'
  | 'crates'
  | 'barrels'
  | 'sacks'
  | 'boiler'
  | 'lockers'
  | 'workbench'
  | 'debris'
  | 'boxes'
  | 'wardrobe'
  | 'pipes'
  | 'sandbags'
  | 'wire'
  | 'ammo';

/** Duvar ayrıntısı: mekânı tanıtan tabela, işaret, yazı ya da kişisel eşya. */
type Decor =
  | { kind: 'sign'; text: string; bg: string; fg: string }
  | { kind: 'cross'; color: string }
  | { kind: 'graffiti'; text: string; color: string }
  | { kind: 'chalkboard'; text: string }
  | { kind: 'photos' }
  | { kind: 'calendar' }
  | { kind: 'notice'; text: string }
  | { kind: 'stripes' }
  | { kind: 'map' };

interface Theme {
  wall: Wall;
  floor: Floor;
  props: Prop[];
  decor?: Decor[];
}

type RoomId = 'entry' | 'hall' | 'storage' | 'upper' | 'locked';

const BASE: Record<RoomId, Theme> = {
  entry: { wall: 'plaster', floor: 'tile', props: ['debris', 'shelf'] },
  hall: { wall: 'wallpaper', floor: 'planks', props: ['sofa', 'table', 'shelf'] },
  storage: { wall: 'concrete', floor: 'concrete', props: ['crates', 'boiler', 'pipes', 'barrels'] },
  upper: { wall: 'wood', floor: 'planks', props: ['bed', 'boxes', 'wardrobe'] },
  locked: { wall: 'wallpaper', floor: 'planks', props: ['wardrobe', 'desk', 'bed'] },
};

const BY_LOCATION: Partial<Record<LocationId, Partial<Record<RoomId, Partial<Theme>>>>> = {
  apartment: {
    hall: { decor: [{ kind: 'photos' }, { kind: 'calendar' }] },
    upper: { decor: [{ kind: 'photos' }] },
  },
  elderly: {
    entry: { decor: [{ kind: 'sign', text: 'HUZUREVİ', bg: '#3c4a3a', fg: '#e8e2c8' }] },
    hall: { props: ['sofa', 'bed', 'table'], decor: [{ kind: 'photos' }, { kind: 'calendar' }] },
    upper: { props: ['bed', 'bed', 'wardrobe'], decor: [{ kind: 'notice', text: 'İlaç saatleri' }] },
  },
  pharmacy: {
    entry: { wall: 'tile', props: ['counter', 'shelf'], decor: [{ kind: 'cross', color: '#3fae5a' }, { kind: 'sign', text: 'ECZANE', bg: '#1f5a32', fg: '#eaf7ea' }] },
    hall: { wall: 'tile', floor: 'tile', props: ['rack', 'rack', 'counter'] },
    locked: { wall: 'tile', props: ['lockers', 'rack'] },
    storage: { props: ['fridge', 'crates', 'rack'] },
  },
  hospital: {
    entry: { wall: 'tile', props: ['counter', 'debris'], decor: [{ kind: 'cross', color: '#c8342c' }, { kind: 'sign', text: 'ACİL', bg: '#8a1e18', fg: '#fff' }] },
    hall: { wall: 'tile', floor: 'tile', props: ['hospitalBed', 'hospitalBed', 'rack'], decor: [{ kind: 'notice', text: 'Servis 2' }] },
    upper: { wall: 'tile', floor: 'tile', props: ['hospitalBed', 'hospitalBed', 'lockers'] },
    locked: { wall: 'tile', floor: 'tile', props: ['table', 'rack', 'lockers'] },
  },
  supermarket: {
    entry: { props: ['counter', 'debris'], decor: [{ kind: 'sign', text: 'MARKET', bg: '#b7462a', fg: '#fff3d8' }] },
    hall: { wall: 'plaster', floor: 'tile', props: ['rack', 'rack', 'rack'], decor: [{ kind: 'sign', text: '%50 İNDİRİM', bg: '#d8b23a', fg: '#3a1a10' }] },
    storage: { props: ['fridge', 'fridge', 'crates'] },
    locked: { wall: 'plaster', props: ['desk', 'lockers'] },
  },
  bakery: {
    entry: { wall: 'tile', props: ['counter', 'shelf'], decor: [{ kind: 'sign', text: 'FIRIN', bg: '#6a3a1e', fg: '#f6dcae' }] },
    hall: { wall: 'brick', floor: 'tile', props: ['oven', 'table', 'sacks'] },
    storage: { props: ['sacks', 'sacks', 'barrels'] },
  },
  hardware: {
    entry: { props: ['counter', 'rack'], decor: [{ kind: 'sign', text: 'NALBUR', bg: '#2e4a6a', fg: '#f0f0e0' }] },
    hall: { wall: 'brick', floor: 'concrete', props: ['rack', 'rack', 'workbench'] },
    storage: { props: ['crates', 'boxes', 'workbench'] },
    locked: { wall: 'concrete', props: ['lockers', 'workbench'] },
  },
  gasStation: {
    entry: { wall: 'tile', props: ['counter', 'rack'], decor: [{ kind: 'sign', text: 'AKARYAKIT', bg: '#c8a020', fg: '#202020' }] },
    hall: { wall: 'concrete', floor: 'concrete', props: ['workbench', 'barrels', 'rack'], decor: [{ kind: 'notice', text: 'SİGARA İÇMEK YASAKTIR' }] },
    storage: { props: ['barrels', 'barrels', 'pipes'] },
  },
  factory: {
    entry: { wall: 'brick', floor: 'concrete', props: ['debris', 'crates'], decor: [{ kind: 'graffiti', text: 'DEMİR KÖPRÜ', color: '#c43a2a' }] },
    hall: { wall: 'brick', floor: 'concrete', props: ['workbench', 'workbench', 'pipes'], decor: [{ kind: 'stripes' }] },
    upper: { wall: 'concrete', floor: 'concrete', props: ['desk', 'lockers'] },
  },
  school: {
    hall: { wall: 'plaster', props: ['desk', 'desk', 'table'], decor: [{ kind: 'chalkboard', text: 'Ödev: s. 42' }] },
    storage: { props: ['boiler', 'pipes', 'crates'] },
    locked: { wall: 'plaster', props: ['desk', 'shelf', 'lockers'] },
  },
  policeStation: {
    entry: { wall: 'plaster', floor: 'tile', props: ['counter', 'desk'], decor: [{ kind: 'sign', text: 'POLİS', bg: '#1e3a6a', fg: '#ffffff' }] },
    hall: { wall: 'plaster', floor: 'tile', props: ['desk', 'desk', 'shelf'], decor: [{ kind: 'notice', text: 'ARANIYOR' }, { kind: 'map' }] },
    locked: { wall: 'concrete', floor: 'concrete', props: ['lockers', 'ammo'], decor: [{ kind: 'sign', text: 'CEPHANELİK', bg: '#3a3a3a', fg: '#e0d050' }] },
  },
  checkpoint: {
    entry: {
      wall: 'concrete',
      floor: 'concrete',
      props: ['sandbags', 'wire'],
      decor: [{ kind: 'sign', text: 'ASKERİ BÖLGE · GİRMEK YASAKTIR', bg: '#8a1e18', fg: '#fff' }],
    },
    hall: { wall: 'concrete', floor: 'concrete', props: ['table', 'ammo', 'sandbags'], decor: [{ kind: 'map' }, { kind: 'stripes' }] },
    storage: { props: ['ammo', 'crates', 'barrels'] },
    upper: { wall: 'concrete', floor: 'concrete', props: ['bed', 'lockers', 'ammo'], decor: [{ kind: 'notice', text: 'NÖBET ÇİZELGESİ' }] },
    locked: { wall: 'concrete', floor: 'concrete', props: ['ammo', 'crates'], decor: [{ kind: 'sign', text: 'CEPHANE', bg: '#3a4a2a', fg: '#e8e0b0' }] },
  },
  railyard: {
    entry: { decor: [{ kind: 'graffiti', text: 'BİZİM BÖLGE', color: '#d8d8d8' }] },
    hall: { wall: 'wood', floor: 'planks', props: ['crates', 'crates', 'sacks'], decor: [{ kind: 'stripes' }] },
    locked: { wall: 'wood', props: ['crates', 'boxes'] },
  },
  mall: {
    entry: { decor: [{ kind: 'graffiti', text: 'GİRME!', color: '#c43a2a' }] },
    hall: { wall: 'plaster', floor: 'tile', props: ['rack', 'counter', 'rack'], decor: [{ kind: 'sign', text: 'AVM · KAT 1', bg: '#2a2a40', fg: '#c8c8ff' }] },
    locked: { wall: 'plaster', props: ['desk', 'lockers'] },
  },
};

export function roomTheme(locationId: LocationId, roomId: string): Theme {
  const base = BASE[(roomId as RoomId) in BASE ? (roomId as RoomId) : 'hall'];
  const over = BY_LOCATION[locationId]?.[roomId as RoomId];
  return { ...base, ...over, props: over?.props ?? base.props, decor: over?.decor ?? base.decor };
}

/** Eşyaların duramayacağı noktalar: dolap, niş, kapılar ve merdivenler. */
function reservedXs(g: RoomGeometry): number[] {
  const xs = [g.containerX];
  if (g.alcoveX != null) xs.push(g.alcoveX);
  if (g.exitX != null) xs.push(g.exitX);
  for (const d of RAID_DOORS) if (FLOOR_Y[d.floor] === g.yFloor) xs.push(d.x);
  for (const c of RAID_CONNECTORS) if (FLOOR_Y[c.fromFloor] === g.yFloor || FLOOR_Y[c.toFloor] === g.yFloor) xs.push(c.x);
  return xs;
}

/** Odaya eşyaları yerleştirir: tabandan eşit aralıklı yuvalar, ayrılmış noktalardan uzak. */
export function placeProps(g: RoomGeometry, props: Prop[]): { prop: Prop; x: number }[] {
  const reserved = reservedXs(g);
  const slots: number[] = [];
  for (let x = g.x1 + 60; x <= g.x2 - 60; x += 24) {
    if (reserved.every((r) => Math.abs(r - x) > 78)) slots.push(x);
  }
  const out: { prop: Prop; x: number }[] = [];
  const used: number[] = [];
  props.forEach((prop, i) => {
    const target = g.x1 + ((i + 1) / (props.length + 1)) * (g.x2 - g.x1);
    const free = slots.filter((s) => used.every((u) => Math.abs(u - s) > 96));
    if (free.length === 0) return;
    const x = free.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    used.push(x);
    out.push({ prop, x });
  });
  return out;
}

/** Kapı boşluğu yüksekliği (birim): insan boyu ~115, kapı ~135. */
const DOORWAY = 135;

const WALL_FILL: Record<Wall, string> = {
  plaster: 'url(#rbPlaster)',
  wallpaper: 'url(#rbWallpaper)',
  tile: 'url(#rbTile)',
  concrete: 'url(#rbConcrete)',
  wood: 'url(#rbWood)',
  brick: 'url(#rbBrickIn)',
};

const FLOOR_FILL: Record<Floor, string> = {
  planks: '#3a2c20',
  tile: '#3b3c3a',
  concrete: '#2e2d2a',
};

/* ---------------- Eşya çizimleri (taban noktası: x, y = yer) ---------------- */

const MID = '#3a3128';
const EDGE = '#665545';
const METAL = '#4b5258';
const METAL_EDGE = '#7a838a';

function PropShape({ prop, x, y }: { prop: Prop; x: number; y: number }) {
  switch (prop) {
    case 'shelf':
      return (
        <g>
          <rect x={x - 34} y={y - 92} width={68} height={92} fill={MID} stroke={EDGE} strokeWidth={2} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <line x1={x - 34} y1={y - 62 + i * 28} x2={x + 34} y2={y - 62 + i * 28} stroke={EDGE} strokeWidth={3} />
              <rect x={x - 28 + i * 7} y={y - 80 + i * 28} width={12} height={16} fill="#5a4a36" />
              <rect x={x + 2 - i * 4} y={y - 76 + i * 28} width={16} height={12} fill="#4b5a44" />
            </g>
          ))}
        </g>
      );
    case 'rack':
      return (
        <g>
          <line x1={x - 38} y1={y} x2={x - 38} y2={y - 104} stroke={METAL_EDGE} strokeWidth={3} />
          <line x1={x + 38} y1={y} x2={x + 38} y2={y - 104} stroke={METAL_EDGE} strokeWidth={3} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <line x1={x - 38} y1={y - 8 - i * 30} x2={x + 38} y2={y - 8 - i * 30} stroke={METAL_EDGE} strokeWidth={3} />
              {i % 2 === 0 && <rect x={x - 30} y={y - 24 - i * 30} width={14} height={16} fill="#6b4f2e" />}
              <rect x={x - 10 + (i % 2) * 14} y={y - 20 - i * 30} width={10} height={12} fill="#7e8b8f" />
              {i !== 1 && <rect x={x + 16} y={y - 22 - i * 30} width={12} height={14} fill="#8a3e2c" />}
            </g>
          ))}
        </g>
      );
    case 'bed':
      return (
        <g>
          <rect x={x - 52} y={y - 30} width={104} height={20} fill="#3a3330" stroke={EDGE} strokeWidth={2} />
          <rect x={x - 50} y={y - 40} width={100} height={12} rx={4} fill="#5c5650" />
          <rect x={x - 46} y={y - 46} width={24} height={9} rx={4} fill="#8a8378" />
          <rect x={x - 56} y={y - 62} width={6} height={62} fill={EDGE} />
          <line x1={x - 48} y1={y - 10} x2={x - 48} y2={y} stroke={EDGE} strokeWidth={4} />
          <line x1={x + 48} y1={y - 10} x2={x + 48} y2={y} stroke={EDGE} strokeWidth={4} />
        </g>
      );
    case 'hospitalBed':
      return (
        <g>
          <rect x={x - 48} y={y - 38} width={96} height={10} rx={3} fill="#9aa6a8" />
          <rect x={x - 44} y={y - 44} width={22} height={7} rx={3} fill="#c9cfcf" />
          <path d={`M ${x - 50} ${y - 28} H ${x + 50} M ${x - 44} ${y - 28} V ${y} M ${x + 44} ${y - 28} V ${y}`} stroke={METAL_EDGE} strokeWidth={3} fill="none" />
          <path d={`M ${x - 52} ${y - 58} V ${y - 28} M ${x + 52} ${y - 50} V ${y - 28}`} stroke={METAL_EDGE} strokeWidth={3} />
          <line x1={x + 62} y1={y} x2={x + 62} y2={y - 86} stroke={METAL_EDGE} strokeWidth={2} />
          <rect x={x + 56} y={y - 90} width={12} height={18} rx={3} fill="rgba(170, 200, 210, 0.35)" />
        </g>
      );
    case 'sofa':
      return (
        <g>
          <rect x={x - 54} y={y - 44} width={108} height={30} rx={8} fill="#43302a" stroke="#5c4237" strokeWidth={2} />
          <rect x={x - 58} y={y - 32} width={116} height={24} rx={6} fill="#4f3830" />
          <rect x={x - 62} y={y - 36} width={14} height={30} rx={5} fill="#3f2d27" />
          <rect x={x + 48} y={y - 36} width={14} height={30} rx={5} fill="#3f2d27" />
          <path d={`M ${x - 20} ${y - 40} l 14 4 l -6 6 z`} fill="#2a1f1a" />
        </g>
      );
    case 'table':
      return (
        <g>
          <rect x={x - 44} y={y - 46} width={88} height={7} fill="#4a3727" />
          <line x1={x - 38} y1={y - 40} x2={x - 38} y2={y} stroke={EDGE} strokeWidth={4} />
          <line x1={x + 38} y1={y - 40} x2={x + 38} y2={y} stroke={EDGE} strokeWidth={4} />
          <path d={`M ${x - 64} ${y} V ${y - 30} H ${x - 52} V ${y - 64}`} stroke={EDGE} strokeWidth={3} fill="none" />
          <rect x={x - 14} y={y - 58} width={12} height={12} fill="#6a6f6c" />
          <path d={`M ${x + 6} ${y - 46} l 10 -10 l 8 10 z`} fill="#8a7a5c" opacity={0.7} />
        </g>
      );
    case 'desk':
      return (
        <g>
          <rect x={x - 46} y={y - 44} width={92} height={8} fill="#4a3727" />
          <rect x={x + 10} y={y - 36} width={32} height={36} fill={MID} stroke={EDGE} strokeWidth={2} />
          <line x1={x + 14} y1={y - 22} x2={x + 38} y2={y - 22} stroke={EDGE} strokeWidth={2} />
          <line x1={x - 40} y1={y - 36} x2={x - 40} y2={y} stroke={EDGE} strokeWidth={4} />
          <rect x={x - 30} y={y - 62} width={30} height={18} fill="#222" stroke={METAL_EDGE} strokeWidth={2} />
          <path d={`M ${x - 70} ${y} V ${y - 26} M ${x - 74} ${y - 26} H ${x - 54} V ${y - 52}`} stroke={EDGE} strokeWidth={3} fill="none" />
        </g>
      );
    case 'fridge':
      return (
        <g>
          <rect x={x - 26} y={y - 104} width={52} height={104} rx={5} fill="#7b8384" stroke="#9aa2a3" strokeWidth={2} />
          <line x1={x - 26} y1={y - 66} x2={x + 26} y2={y - 66} stroke="#5d6466" strokeWidth={2} />
          <line x1={x + 18} y1={y - 94} x2={x + 18} y2={y - 76} stroke="#c4cbcc" strokeWidth={3} />
          <line x1={x + 18} y1={y - 58} x2={x + 18} y2={y - 34} stroke="#c4cbcc" strokeWidth={3} />
          <path d={`M ${x - 22} ${y - 20} l 18 -12`} stroke="#4f5657" strokeWidth={2} />
        </g>
      );
    case 'counter':
      return (
        <g>
          <rect x={x - 58} y={y - 50} width={116} height={50} fill={MID} stroke={EDGE} strokeWidth={2} />
          <rect x={x - 62} y={y - 56} width={124} height={8} fill="#5a4632" />
          <rect x={x - 46} y={y - 76} width={26} height={20} fill="#2a2c2e" stroke={METAL_EDGE} strokeWidth={2} />
          <line x1={x + 4} y1={y - 42} x2={x + 4} y2={y} stroke={EDGE} strokeWidth={2} />
        </g>
      );
    case 'oven':
      return (
        <g>
          <path d={`M ${x - 56} ${y} V ${y - 70} Q ${x} ${y - 120} ${x + 56} ${y - 70} V ${y} Z`} fill="#4b3226" stroke="#6b4632" strokeWidth={3} />
          <path d={`M ${x - 22} ${y - 18} V ${y - 46} Q ${x} ${y - 64} ${x + 22} ${y - 46} V ${y - 18} Z`} fill="#140c08" />
          <ellipse cx={x} cy={y - 26} rx={14} ry={5} fill="rgba(210, 98, 40, 0.35)" />
          <rect x={x - 8} y={y - 140} width={16} height={34} fill="#3a2a22" />
        </g>
      );
    case 'crates':
      return (
        <g>
          {[
            [-40, 0, 40],
            [2, 0, 38],
            [-20, -40, 36],
          ].map(([dx, dy, s], i) => (
            <g key={i}>
              <rect x={x + dx!} y={y + dy! - s!} width={s} height={s} fill="#4e3a26" stroke="#6b5136" strokeWidth={2} />
              <path d={`M ${x + dx!} ${y + dy! - s!} l ${s} ${s} M ${x + dx! + s!} ${y + dy! - s!} l ${-s!} ${s}`} stroke="#6b5136" strokeWidth={2} />
            </g>
          ))}
        </g>
      );
    case 'boxes':
      return (
        <g>
          <rect x={x - 36} y={y - 30} width={40} height={30} fill="#6b5538" stroke="#836947" strokeWidth={2} />
          <rect x={x + 6} y={y - 24} width={32} height={24} fill="#5e4a31" stroke="#836947" strokeWidth={2} />
          <rect x={x - 24} y={y - 54} width={34} height={24} fill="#73603f" stroke="#836947" strokeWidth={2} />
          <line x1={x - 16} y1={y - 30} x2={x - 16} y2={y} stroke="#9a8257" strokeWidth={2} />
        </g>
      );
    case 'barrels':
      return (
        <g>
          {[-24, 16].map((dx, i) => (
            <g key={i}>
              <rect x={x + dx - 18} y={y - 56} width={36} height={56} rx={6} fill={i ? '#5a2a20' : '#2f4a3a'} stroke={METAL_EDGE} strokeWidth={2} />
              <line x1={x + dx - 18} y1={y - 40} x2={x + dx + 18} y2={y - 40} stroke={METAL_EDGE} strokeWidth={2} />
              <line x1={x + dx - 18} y1={y - 16} x2={x + dx + 18} y2={y - 16} stroke={METAL_EDGE} strokeWidth={2} />
            </g>
          ))}
        </g>
      );
    case 'sacks':
      return (
        <g>
          {[
            [-34, 0],
            [0, 0],
            [-18, -22],
          ].map(([dx, dy], i) => (
            <path
              key={i}
              d={`M ${x + dx! - 18} ${y + dy!} q -4 -20 6 -26 q 12 -6 24 0 q 10 6 6 26 z`}
              fill="#8a7a5a"
              stroke="#a38f68"
              strokeWidth={1.5}
            />
          ))}
        </g>
      );
    case 'boiler':
      return (
        <g>
          <rect x={x - 32} y={y - 112} width={64} height={112} rx={14} fill="#3c3530" stroke="#5a4e44" strokeWidth={3} />
          <circle cx={x} cy={y - 74} r={12} fill="#1c1a18" stroke={METAL_EDGE} strokeWidth={2} />
          <line x1={x} y1={y - 74} x2={x + 7} y2={y - 80} stroke="#c9a14a" strokeWidth={2} />
          <rect x={x - 6} y={y - 150} width={12} height={40} fill="#3c3530" />
          <rect x={x - 20} y={y - 34} width={40} height={16} rx={3} fill="#1c1410" />
        </g>
      );
    case 'pipes':
      return (
        <g opacity={0.9}>
          <path d={`M ${x - 60} ${y - 120} H ${x + 40} V ${y - 20}`} stroke="#4d453c" strokeWidth={8} fill="none" />
          <path d={`M ${x - 60} ${y - 104} H ${x + 20}`} stroke="#3e372f" strokeWidth={6} fill="none" />
          <circle cx={x + 40} cy={y - 120} r={6} fill="#5d544a" />
          <circle cx={x - 8} cy={y - 104} r={5} fill="#a06a2c" />
        </g>
      );
    case 'lockers':
      return (
        <g>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={x - 42 + i * 28} y={y - 104} width={26} height={104} fill={METAL} stroke={METAL_EDGE} strokeWidth={2} />
              {[0, 1, 2].map((j) => (
                <line key={j} x1={x - 36 + i * 28} y1={y - 96 + j * 5} x2={x - 22 + i * 28} y2={y - 96 + j * 5} stroke="#2a2e32" strokeWidth={1.5} />
              ))}
              <rect x={x - 22 + i * 28} y={y - 56} width={3} height={10} fill="#9aa2a8" />
            </g>
          ))}
        </g>
      );
    case 'workbench':
      return (
        <g>
          <rect x={x - 56} y={y - 46} width={112} height={9} fill="#5b4430" />
          <line x1={x - 50} y1={y - 38} x2={x - 50} y2={y} stroke={EDGE} strokeWidth={5} />
          <line x1={x + 50} y1={y - 38} x2={x + 50} y2={y} stroke={EDGE} strokeWidth={5} />
          <line x1={x - 50} y1={y - 14} x2={x + 50} y2={y - 14} stroke={EDGE} strokeWidth={3} />
          <rect x={x - 54} y={y - 110} width={108} height={52} fill="#2c2620" stroke={EDGE} strokeWidth={2} />
          {[-40, -22, -4, 14, 32].map((dx, i) => (
            <path key={i} d={`M ${x + dx} ${y - 104} v ${18 + (i % 2) * 8}`} stroke={i % 2 ? '#8c9398' : '#7a5a3a'} strokeWidth={4} />
          ))}
          <rect x={x - 20} y={y - 56} width={26} height={10} fill="#4a5258" />
        </g>
      );
    case 'wardrobe':
      return (
        <g>
          <rect x={x - 34} y={y - 116} width={68} height={116} fill="#3a2a1e" stroke="#5a4230" strokeWidth={2} />
          <line x1={x} y1={y - 116} x2={x} y2={y - 6} stroke="#5a4230" strokeWidth={2} />
          <circle cx={x - 5} cy={y - 60} r={2.5} fill="#b08d52" />
          <circle cx={x + 5} cy={y - 60} r={2.5} fill="#b08d52" />
          <rect x={x - 38} y={y - 122} width={76} height={8} fill="#4a3626" />
        </g>
      );
    case 'sandbags':
      return (
        <g>
          {[
            [-48, 0],
            [-16, 0],
            [16, 0],
            [-32, -16],
            [0, -16],
            [-16, -32],
          ].map(([dx, dy], i) => (
            <rect key={i} x={x + dx!} y={y + dy! - 17} width={34} height={17} rx={8} fill="#7a6a48" stroke="#5a4c32" strokeWidth={1.5} />
          ))}
        </g>
      );
    case 'wire':
      return (
        <g stroke="#8a8c88" strokeWidth={1.5} fill="none">
          <line x1={x - 50} y1={y} x2={x - 50} y2={y - 52} stroke="#4a3a28" strokeWidth={4} />
          <line x1={x + 50} y1={y} x2={x + 50} y2={y - 52} stroke="#4a3a28" strokeWidth={4} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={x - 42 + i * 17} cy={y - 34} r={12} />
          ))}
          <path d={`M ${x - 50} ${y - 48} H ${x + 50} M ${x - 50} ${y - 20} H ${x + 50}`} />
        </g>
      );
    case 'ammo':
      return (
        <g>
          {[
            [-44, 0],
            [0, 0],
            [-22, -22],
          ].map(([dx, dy], i) => (
            <g key={i}>
              <rect x={x + dx!} y={y + dy! - 22} width={42} height={22} fill="#3e4a2c" stroke="#26301a" strokeWidth={2} />
              <rect x={x + dx! + 15} y={y + dy! - 26} width={12} height={4} fill="#26301a" />
              <text x={x + dx! + 21} y={y + dy! - 8} fontSize={7} fill="#d8d0a0" textAnchor="middle" fontFamily="monospace">
                7.62
              </text>
            </g>
          ))}
        </g>
      );
    case 'debris':
    default:
      return (
        <g>
          <path d={`M ${x - 60} ${y} l 14 -18 l 12 6 l 10 -16 l 18 10 l 12 -6 l 14 24 z`} fill="#3a342e" />
          <path d={`M ${x - 30} ${y - 2} l 46 -34`} stroke="#5a4c3c" strokeWidth={5} />
          <path d={`M ${x + 10} ${y - 18} l 30 -8`} stroke="#6b6158" strokeWidth={3} />
          <circle cx={x - 40} cy={y - 6} r={5} fill="#4a433c" />
        </g>
      );
  }
}

/* ---------------- Duvar ayrıntıları ---------------- */

function DecorShape({ d, x, y }: { d: Decor; x: number; y: number }) {
  switch (d.kind) {
    case 'sign': {
      const w = Math.max(70, d.text.length * 8.5 + 20);
      return (
        <g>
          <rect x={x - w / 2} y={y} width={w} height={24} fill={d.bg} stroke="rgba(0,0,0,0.5)" strokeWidth={2} />
          <text x={x} y={y + 16.5} fontSize={13} fontWeight={700} fill={d.fg} textAnchor="middle" fontFamily="sans-serif" letterSpacing={0.5}>
            {d.text}
          </text>
          {/* paslı vida ve akıntı */}
          <circle cx={x - w / 2 + 5} cy={y + 5} r={1.6} fill="#2a2018" />
          <circle cx={x + w / 2 - 5} cy={y + 5} r={1.6} fill="#2a2018" />
          <path d={`M ${x + w / 4} ${y + 24} v 14`} stroke="rgba(60,30,10,0.45)" strokeWidth={3} />
        </g>
      );
    }
    case 'cross':
      return (
        <g>
          <rect x={x - 20} y={y - 6} width={40} height={40} rx={4} fill="#1a1a1a" stroke="#333" strokeWidth={2} />
          <path d={`M ${x - 5} ${y} h 10 v 9 h 9 v 10 h -9 v 9 h -10 v -9 h -9 v -10 h 9 z`} fill={d.color} />
        </g>
      );
    case 'graffiti':
      return (
        <g transform={`rotate(-6 ${x} ${y + 20})`}>
          <text x={x} y={y + 28} fontSize={24} fontWeight={900} fill={d.color} opacity={0.75} textAnchor="middle" fontFamily="Impact, sans-serif">
            {d.text}
          </text>
          <path d={`M ${x - 30} ${y + 32} v 12 M ${x + 14} ${y + 32} v 8`} stroke={d.color} strokeWidth={2.5} opacity={0.6} />
        </g>
      );
    case 'chalkboard':
      return (
        <g>
          <rect x={x - 70} y={y} width={140} height={60} fill="#1f3326" stroke="#5a4028" strokeWidth={5} />
          <text x={x} y={y + 26} fontSize={13} fill="#d8e0d0" textAnchor="middle" fontFamily="cursive">
            {d.text}
          </text>
          <path d={`M ${x - 50} ${y + 40} q 20 -8 40 0 t 40 0`} stroke="#c8d0c0" strokeWidth={1.5} fill="none" opacity={0.6} />
        </g>
      );
    case 'photos':
      return (
        <g>
          {[
            [-34, 4, -4],
            [0, 0, 3],
            [32, 8, -2],
          ].map(([dx, dy, r], i) => (
            <g key={i} transform={`rotate(${r} ${x + dx!} ${y + dy!})`}>
              <rect x={x + dx! - 13} y={y + dy!} width={26} height={32} fill="#3a2a1a" />
              <rect x={x + dx! - 10} y={y + dy! + 3} width={20} height={26} fill={['#6a7a8a', '#8a7a5a', '#7a6a7a'][i]} />
              <circle cx={x + dx!} cy={y + dy! + 13} r={5} fill="rgba(30,20,15,0.6)" />
            </g>
          ))}
        </g>
      );
    case 'calendar':
      return (
        <g>
          <rect x={x - 16} y={y} width={32} height={40} fill="#d8d0b8" />
          <rect x={x - 16} y={y} width={32} height={10} fill="#a8342a" />
          {[0, 1, 2, 3].map((r) => (
            <path key={r} d={`M ${x - 12} ${y + 16 + r * 6} h 24`} stroke="#7a7060" strokeWidth={1} strokeDasharray="3 2" />
          ))}
          <path d={`M ${x - 6} ${y + 20} l 6 6 m 0 -6 l -6 6`} stroke="#a8342a" strokeWidth={1.5} />
        </g>
      );
    case 'notice':
      return (
        <g transform={`rotate(2 ${x} ${y})`}>
          <rect x={x - 34} y={y} width={68} height={44} fill="#cfc6a8" />
          <text x={x} y={y + 14} fontSize={8} fontWeight={700} fill="#2a2018" textAnchor="middle" fontFamily="sans-serif">
            {d.text}
          </text>
          {[0, 1, 2].map((r) => (
            <path key={r} d={`M ${x - 26} ${y + 22 + r * 6} h ${40 - r * 8}`} stroke="#6a6050" strokeWidth={1.2} />
          ))}
          <circle cx={x} cy={y + 2} r={2} fill="#a8342a" />
        </g>
      );
    case 'stripes':
      return (
        <g>
          <rect x={x - 60} y={y + 104} width={120} height={14} fill="#d8b030" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M ${x - 60 + i * 20} ${y + 118} l 10 -14 h 8 l -10 14 z`} fill="#1a1a1a" />
          ))}
        </g>
      );
    case 'map':
      return (
        <g>
          <rect x={x - 44} y={y} width={88} height={56} fill="#b8b090" stroke="#4a3a28" strokeWidth={3} />
          <path d={`M ${x - 40} ${y + 30} q 20 -16 40 -4 t 40 -10`} stroke="#4a7a9a" strokeWidth={3} fill="none" />
          <path d={`M ${x - 30} ${y + 10} l 20 30 M ${x + 10} ${y + 6} l 6 44`} stroke="#7a6a50" strokeWidth={1.2} />
          <circle cx={x - 12} cy={y + 22} r={4} fill="none" stroke="#c43a2a" strokeWidth={2} />
          <path d={`M ${x + 18} ${y + 34} l 6 6 m 0 -6 l -6 6`} stroke="#c43a2a" strokeWidth={2} />
        </g>
      );
  }
}

/* ---------------- Oda iç mekânı ---------------- */

function RoomInterior({ g, theme, window }: { g: RoomGeometry; theme: Theme; window: number | null }) {
  const w = g.x2 - g.x1;
  const h = g.yFloor - g.yCeil;
  const props = placeProps(g, theme.props);
  const bulbX = g.x1 + w * 0.5;
  return (
    <g>
      <rect x={g.x1} y={g.yCeil} width={w} height={h} fill={WALL_FILL[theme.wall]} />
      {/* duvarın alt kısmı daha karanlık: tavandaki ampul yukarıyı aydınlatır */}
      <rect x={g.x1} y={g.yCeil} width={w} height={h} fill="url(#rbRoomShade)" />
      {/* lekeler ve rutubet */}
      <ellipse cx={g.x1 + w * 0.3} cy={g.yCeil + 18} rx={50} ry={14} fill="rgba(40, 32, 20, 0.35)" />
      <ellipse cx={g.x1 + w * 0.78} cy={g.yFloor - 40} rx={34} ry={40} fill="rgba(20, 24, 18, 0.25)" />
      {/* süpürgelik ve taban */}
      <rect x={g.x1} y={g.yFloor - 7} width={w} height={7} fill={FLOOR_FILL[theme.floor]} />
      <rect x={g.x1} y={g.yFloor - 12} width={w} height={5} fill="rgba(0, 0, 0, 0.35)" />
      {/* pencere ve ay ışığı */}
      {window != null && (
        <g>
          <polygon
            points={`${window - 24},${g.yCeil + 34} ${window + 24},${g.yCeil + 34} ${window + 80},${g.yFloor - 2} ${window + 6},${g.yFloor - 2}`}
            fill="url(#rbMoonShaft)"
          />
          <rect x={window - 26} y={g.yCeil + 28} width={52} height={62} fill="#0e1622" stroke="#2b2620" strokeWidth={5} />
          <path d={`M ${window - 26} ${g.yCeil + 28} l 22 30 l -12 10 l 20 22`} stroke="rgba(160, 190, 220, 0.35)" strokeWidth={1.5} fill="none" />
          <line x1={window} y1={g.yCeil + 28} x2={window} y2={g.yCeil + 90} stroke="#2b2620" strokeWidth={3} />
          <path d={`M ${window - 26} ${g.yCeil + 52} h 52`} stroke="#2b2620" strokeWidth={3} />
          {/* tahtayla kapatılmış */}
          <rect x={window - 32} y={g.yCeil + 44} width={64} height={7} fill="#4a3a28" transform={`rotate(-8 ${window} ${g.yCeil + 48})`} />
        </g>
      )}
      {/* duvar ayrıntıları: pencereden uzak, eşyaların arkasında */}
      {theme.decor?.map((d, i) => {
        const n = theme.decor!.length;
        let dx = g.x1 + (w * (i + 1)) / (n + 1);
        if (window != null && Math.abs(dx - window) < 90) dx = window < g.x1 + w / 2 ? Math.min(g.x2 - 80, window + 140) : Math.max(g.x1 + 80, window - 140);
        return <DecorShape key={i} d={d} x={dx} y={g.yCeil + 30} />;
      })}
      {/* eşyalar */}
      {props.map((p, i) => (
        <PropShape key={i} prop={p.prop} x={p.x} y={g.yFloor - 6} />
      ))}
      {/* tavandan sarkan ampul */}
      <line x1={bulbX} y1={g.yCeil} x2={bulbX} y2={g.yCeil + 22} stroke="#2a2622" strokeWidth={2} />
      <circle className="rb-bulb" cx={bulbX} cy={g.yCeil + 26} r={5} fill="#d9a35a" />
      <ellipse className="rb-bulb-glow" cx={bulbX} cy={g.yCeil + 60} rx={150} ry={80} fill="url(#rbBulbGlow)" />
      {/* tavan kirişi gölgesi */}
      <rect x={g.x1} y={g.yCeil} width={w} height={10} fill="rgba(0, 0, 0, 0.45)" />
    </g>
  );
}

const WINDOWS: Record<string, number | null> = {
  entry: 400,
  hall: 1000,
  upper: 330,
  locked: 930,
  storage: null,
};

/** Statik bina çizimi. Hareketli katmanlar (fener, sis, NPC görüş konisi) modalda kalır. */
export const RaidBackdrop = memo(function RaidBackdrop({ locationId }: { locationId: LocationId }) {
  const rooms = Object.values(ROOM_GEOM);
  const groundY = FLOOR_Y[0];
  return (
    <g>
      <defs>
        <linearGradient id="rbSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070a12" />
          <stop offset="60%" stopColor="#141a26" />
          <stop offset="100%" stopColor="#1d1b1c" />
        </linearGradient>
        <radialGradient id="rbMoonGlow">
          <stop offset="0%" stopColor="rgba(200, 215, 235, 0.35)" />
          <stop offset="100%" stopColor="rgba(200, 215, 235, 0)" />
        </radialGradient>
        <linearGradient id="rbMoonShaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(170, 195, 230, 0.22)" />
          <stop offset="100%" stopColor="rgba(170, 195, 230, 0)" />
        </linearGradient>
        <radialGradient id="rbBulbGlow">
          <stop offset="0%" stopColor="rgba(235, 175, 95, 0.34)" />
          <stop offset="100%" stopColor="rgba(230, 170, 90, 0)" />
        </radialGradient>
        <linearGradient id="rbRoomShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(0,0,0,0.05)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
        </linearGradient>
        <pattern id="rbBrick" width="40" height="20" patternUnits="userSpaceOnUse">
          <rect width="40" height="20" fill="#3b2a22" />
          <path d="M0 0.5 H40 M0 10.5 H40 M10 0 V10 M30 10 V20" stroke="#24190f" strokeWidth="2" />
          <rect x="2" y="2" width="6" height="6" fill="rgba(255,255,255,0.025)" />
        </pattern>
        <pattern id="rbBrickIn" width="36" height="18" patternUnits="userSpaceOnUse">
          <rect width="36" height="18" fill="#6a4a38" />
          <path d="M0 0.5 H36 M0 9.5 H36 M9 0 V9 M27 9 V18" stroke="#2c1e16" strokeWidth="1.6" />
        </pattern>
        <pattern id="rbPlaster" width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill="#6b5f50" />
          <path d="M8 14 l14 6 M50 60 l10 -8 M30 40 l4 10" stroke="#544a3d" strokeWidth="1.5" />
          <circle cx="62" cy="20" r="6" fill="rgba(0,0,0,0.08)" />
        </pattern>
        <pattern id="rbWallpaper" width="28" height="40" patternUnits="userSpaceOnUse">
          <rect width="28" height="40" fill="#6a5244" />
          <rect x="0" width="10" height="40" fill="#755c4c" />
          <path d="M19 8 q4 6 0 12 q-4 6 0 12" stroke="#86695a" strokeWidth="1.5" fill="none" />
        </pattern>
        <pattern id="rbTile" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#7c8580" />
          <path d="M0 0.5 H22 M0.5 0 V22" stroke="#59605c" strokeWidth="1.4" />
          <rect x="3" y="3" width="6" height="4" fill="rgba(255,255,255,0.04)" />
        </pattern>
        <pattern id="rbConcrete" width="90" height="60" patternUnits="userSpaceOnUse">
          <rect width="90" height="60" fill="#4d4a44" />
          <path d="M0 30 H90 M45 0 V30" stroke="#3d3a35" strokeWidth="1.5" />
          <circle cx="20" cy="14" r="2" fill="#2a2825" />
          <circle cx="70" cy="44" r="1.5" fill="#2a2825" />
        </pattern>
        <pattern id="rbWood" width="120" height="16" patternUnits="userSpaceOnUse">
          <rect width="120" height="16" fill="#5c4532" />
          <path d="M0 0.5 H120 M70 0 V16" stroke="#2a1f17" strokeWidth="1.5" />
          <path d="M10 8 q20 -3 40 0" stroke="#47362a" strokeWidth="1" fill="none" />
        </pattern>
      </defs>

      {/* Gökyüzü, ay ve uzak şehir */}
      <rect x="0" y="0" width={RAID_W} height={RAID_H} fill="url(#rbSky)" />
      <circle cx="1225" cy="60" r="90" fill="url(#rbMoonGlow)" />
      <circle cx="1225" cy="60" r="20" fill="#d6dde6" opacity="0.85" />
      <path
        d="M0 210 L30 210 L30 160 L60 160 L60 190 L90 190 L90 130 L104 120 L116 130 L116 220 L0 220 Z"
        fill="#0b0d12"
      />
      <path d="M1180 260 L1200 200 L1230 200 L1240 150 L1260 150 L1260 120 L1280 120 L1280 380 L1180 380 Z" fill="#0b0d12" />

      {/* Sokak */}
      <rect x="0" y={groundY} width="120" height={RAID_H - groundY} fill="#121315" />
      <rect x="0" y={groundY} width="120" height="4" fill="#3a3530" />
      <path d={`M10 ${groundY} l14 -14 l18 8 l10 -10 l16 16 z`} fill="#2a2622" />
      <line x1="28" y1={groundY} x2="28" y2={groundY - 140} stroke="#2e2b28" strokeWidth="4" />
      <path d={`M28 ${groundY - 140} q18 -4 26 8`} stroke="#2e2b28" strokeWidth="4" fill="none" />
      <circle className="rb-streetlamp" cx="55" cy={groundY - 128} r="5" fill="#cfa25c" />

      {/* Bina kabuğu: dış tuğla, yıkık çatı ve kesit kenarları */}
      <rect x="112" y="34" width="1070" height="350" fill="url(#rbBrick)" />
      <rect x="512" y="376" width="670" height="172" fill="url(#rbConcrete)" />
      <path d="M100 40 L260 40 L285 22 L330 44 L520 44 L560 18 L600 40 L760 40 L800 28 L860 46 L1000 40 L1060 20 L1120 44 L1190 40 L1190 30 L100 30 Z" fill="#141210" />
      <path d="M560 18 l-6 -14 M562 18 l10 -12 M1060 20 l-4 -12" stroke="#5a4c3c" strokeWidth="2" />

      {/* Odalar */}
      {rooms.map((g) => (
        <RoomInterior key={g.id} g={g} theme={roomTheme(locationId, g.id)} window={WINDOWS[g.id] ?? null} />
      ))}

      {/* Kat döşemeleri (kesit kalınlığı) */}
      {[
        [112, 1182, FLOOR_Y[1]],
        [112, 1182, FLOOR_Y[0]],
        [512, 1182, FLOOR_Y[-1]],
      ].map(([a, b, y], i) => (
        <g key={i}>
          <rect x={a} y={y} width={b! - a!} height={10} fill="#2a2520" />
          <rect x={a} y={y} width={b! - a!} height={3} fill="#5a4c3c" />
          <path d={`M${a! + 40} ${y! + 10} l6 6 M${a! + 300} ${y! + 10} l-4 8 M${b! - 120} ${y! + 10} l5 7`} stroke="#6a5a46" strokeWidth="1.5" />
        </g>
      ))}
      {/* Dış duvar kesitleri */}
      <rect x="112" y="34" width="10" height={groundY - 34} fill="#2a2520" />
      <rect x="1172" y="34" width="10" height={FLOOR_Y[-1] - 34 + 8} fill="#2a2520" />
      <rect x="512" y={groundY} width="10" height={FLOOR_Y[-1] - groundY + 8} fill="#2a2520" />
      {/* Oda ara duvarları: altında kapı boşluğu. Ölçek: insan ~115 birim (1,75 m), kapı 135 birim (2,05 m) */}
      <rect x="515" y={FLOOR_CEIL[0]} width="10" height={FLOOR_Y[0] - DOORWAY - FLOOR_CEIL[0]} fill="#2a2520" />
      <rect x="512" y={FLOOR_Y[0] - DOORWAY - 6} width="16" height="6" fill="#4a3a2a" />
      <rect x="655" y={FLOOR_CEIL[1]} width="10" height={FLOOR_Y[1] - DOORWAY - FLOOR_CEIL[1]} fill="#2a2520" />
      <rect x="652" y={FLOOR_Y[1] - DOORWAY - 6} width="16" height="6" fill="#4a3a2a" />

      {/* Ana merdiven (giriş ⇄ üst kat) */}
      <g>
        <path d={`M 200 ${FLOOR_Y[0]} L 286 ${FLOOR_Y[1]} L 300 ${FLOOR_Y[1]} L 214 ${FLOOR_Y[0]} Z`} fill="#3a2d22" stroke="#5a4632" strokeWidth="2" />
        {Array.from({ length: 10 }).map((_, i) => {
          const t = (i + 0.5) / 10;
          const x = 207 + t * 86;
          const y = FLOOR_Y[0] - t * (FLOOR_Y[0] - FLOOR_Y[1]);
          return <rect key={i} x={x - 4} y={y - 3} width={22} height={5} fill="#6b5640" />;
        })}
        <path d={`M 196 ${FLOOR_Y[0] - 50} L 282 ${FLOOR_Y[1] - 50}`} stroke="#7a6248" strokeWidth="3" />
        {[0, 0.33, 0.66, 1].map((t) => (
          <line
            key={t}
            x1={196 + t * 86}
            y1={FLOOR_Y[0] - 50 - t * (FLOOR_Y[0] - FLOOR_Y[1])}
            x2={204 + t * 86}
            y2={FLOOR_Y[0] - t * (FLOOR_Y[0] - FLOOR_Y[1]) - 4}
            stroke="#5a4632"
            strokeWidth="2"
          />
        ))}
      </g>

      {/* Bodrum el merdiveni ve kapak boşluğu */}
      <g>
        <rect x="818" y={FLOOR_Y[0] - 1} width="34" height="12" fill="#0b0a09" />
        <line x1="823" y1={FLOOR_Y[0] + 2} x2="823" y2={FLOOR_Y[-1]} stroke="#7a6650" strokeWidth="4" />
        <line x1="847" y1={FLOOR_Y[0] + 2} x2="847" y2={FLOOR_Y[-1]} stroke="#7a6650" strokeWidth="4" />
        {Array.from({ length: 8 }).map((_, i) => (
          <line key={i} x1="823" y1={FLOOR_Y[0] + 18 + i * 19} x2="847" y2={FLOOR_Y[0] + 18 + i * 19} stroke="#957e62" strokeWidth="3" />
        ))}
      </g>

      {/* Yıkık köşe: dış duvarda delik, filizlenen demir */}
      <path d="M1172 120 l10 -20 l0 70 l-10 -10 z" fill="#0b0d12" />
      <path d="M1176 110 l20 -14 M1176 130 l24 -4 M1176 150 l18 8" stroke="#6b5136" strokeWidth="2" />
    </g>
  );
});
