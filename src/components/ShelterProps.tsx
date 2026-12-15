// Sığınak kesitindeki yapılar: her yapı çizimdeki gerçek yerinde, zemine ya da duvara oturan
// bir nesne olarak çizilir (havada asılı kart yok). Koordinatlar çizimin pikselidir (1280x714).
// Arka plan resmindeki boyalı eşyalar yapı kurulmadan görünmesin diye örtülür: soğuk soba kapağı,
// paletlerin ve boyalı yatakların üstüne koli yığını.
import type { ReactNode } from 'react';
import type { StructureId } from '@kusatma/rules';

export const ART_W = 1280;
export const ART_H = 714;

const INK = '#0d0b09';

/** Bir yapı biriminin kesitteki kutusu: x ortası, y zemin (alt kenar), w/h boyut. */
export interface PropSlot {
  id: StructureId;
  unit: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Çizimdeki zeminler (alt kenar y): */
export const FLOORS = {
  surface: 250, // yıkık binanın açıkta kalan döşemesi, avlu
  left: 600, // sol kemer: giriş ve enerji
  center: 600, // orta kemer: mutfak ve oturma
  dorm: 584, // sağ alt oda: koğuş
  water: 425, // sağ üst küçük oda: su
  shop: 592, // en sağdaki boru odası: atölye ve telsiz
} as const;

export const PROP_SLOTS: PropSlot[] = [
  // Avlu (yüzey): bahçe sola, güneş ve yağmur sağa
  { id: 'floodlight', unit: 0, x: 104, y: FLOORS.surface, w: 34, h: 70 },
  { id: 'garden', unit: 0, x: 158, y: FLOORS.surface, w: 70, h: 40 },
  { id: 'garden', unit: 1, x: 234, y: FLOORS.surface, w: 70, h: 40 },
  { id: 'rainCollector', unit: 0, x: 900, y: 247, w: 40, h: 52 },
  { id: 'rainCollector', unit: 1, x: 958, y: 248, w: 40, h: 52 },
  { id: 'solarPanel', unit: 0, x: 1062, y: FLOORS.surface, w: 76, h: 46 },
  { id: 'solarPanel', unit: 1, x: 1144, y: FLOORS.surface, w: 76, h: 46 },
  // Sol kemer: giriş, savunma ve enerji
  { id: 'steelDoor', unit: 0, x: 262, y: 566, w: 58, h: 118 },
  { id: 'barricade', unit: 0, x: 268, y: 588, w: 92, h: 44 },
  { id: 'trapAlarm', unit: 0, x: 262, y: 602, w: 124, h: 70 },
  { id: 'generator', unit: 0, x: 222, y: 604, w: 52, h: 40 },
  { id: 'batteryBank', unit: 0, x: 314, y: 602, w: 34, h: 96 },
  { id: 'hiddenStash', unit: 0, x: 168, y: 548, w: 26, h: 24 },
  // Orta kemer: mutfak ve oturma
  { id: 'insulation', unit: 0, x: 392, y: 520, w: 30, h: 112 },
  { id: 'insulation', unit: 1, x: 733, y: 520, w: 26, h: 112 },
  { id: 'tableChairs', unit: 0, x: 468, y: 550, w: 112, h: 52 },
  { id: 'sofa', unit: 0, x: 418, y: 572, w: 90, h: 42 },
  { id: 'heater', unit: 0, x: 551, y: 548, w: 58, h: 162 },
  { id: 'stove', unit: 0, x: 616, y: 552, w: 30, h: 44 },
  { id: 'airPurifier', unit: 0, x: 470, y: 430, w: 42, h: 28 },
  { id: 'cooler', unit: 0, x: 690, y: 552, w: 36, h: 68 },
  { id: 'sofa', unit: 1, x: 706, y: 574, w: 90, h: 42 },
  // Sağ alt oda: koğuş (3. ve 4. yatak ranzanın üst katı)
  { id: 'bed', unit: 0, x: 822, y: FLOORS.dorm, w: 84, h: 38 },
  { id: 'bed', unit: 1, x: 912, y: FLOORS.dorm, w: 84, h: 38 },
  { id: 'bed', unit: 2, x: 822, y: FLOORS.dorm, w: 84, h: 104 },
  { id: 'bed', unit: 3, x: 912, y: FLOORS.dorm, w: 84, h: 104 },
  // Sağ üst küçük oda: su (yağmur toplayıcının borusu buraya iner)
  { id: 'waterFilter', unit: 0, x: 884, y: FLOORS.water, w: 38, h: 64 },
  { id: 'distiller', unit: 0, x: 940, y: FLOORS.water, w: 46, h: 58 },
  { id: 'waterTank', unit: 0, x: 848, y: FLOORS.water, w: 34, h: 50 },
  { id: 'waterTank', unit: 1, x: 984, y: FLOORS.water, w: 34, h: 50 },
  // En sağ oda: atölye, dinamo ve telsiz (anteni yüzeyde)
  { id: 'workbench', unit: 0, x: 1042, y: FLOORS.shop, w: 94, h: 72 },
  { id: 'dynamo', unit: 0, x: 1108, y: FLOORS.shop, w: 34, h: 44 },
  { id: 'radio', unit: 0, x: 1150, y: FLOORS.shop, w: 50, h: 60 },
];

/** Bir kutunun kesit katmanındaki yüzde konumu. */
export function slotStyle(s: Pick<PropSlot, 'x' | 'y' | 'w' | 'h'>) {
  return {
    left: `${((s.x - s.w / 2) / ART_W) * 100}%`,
    top: `${((s.y - s.h) / ART_H) * 100}%`,
    width: `${(s.w / ART_W) * 100}%`,
    height: `${(s.h / ART_H) * 100}%`,
  };
}

/** Çizimdeki bir noktanın yüzde konumu. */
export function artPct(x: number, y: number): { xPct: number; yPct: number } {
  return { xPct: (x / ART_W) * 100, yPct: (y / ART_H) * 100 };
}

const box = (w: number, h: number, x: number, y: number, fill: string, key?: string) => (
  <rect key={key} x={x} y={y} width={w} height={h} fill={fill} stroke={INK} strokeWidth="1.2" />
);

/** Üst üste koli ve sarılı şilte: boyalı yatak ya da paleti, yapı kurulana dek örter. */
function Boxes({ w, h }: { w: number; h: number }) {
  const b = h;
  return (
    <>
      <path d={`M4 ${b} h${w * 0.45} v-${h * 0.42} h-${w * 0.45} Z`} fill="#8b6f4c" stroke={INK} strokeWidth="1.2" />
      <path d={`M${w * 0.5} ${b} h${w * 0.46} v-${h * 0.5} h-${w * 0.46} Z`} fill="#7d6444" stroke={INK} strokeWidth="1.2" />
      <path d={`M${w * 0.12} ${b - h * 0.42} h${w * 0.38} v-${h * 0.36} h-${w * 0.38} Z`} fill="#92775a" stroke={INK} strokeWidth="1.2" />
      <path d={`M${w * 0.56} ${b - h * 0.5} q${w * 0.18} -${h * 0.36} ${w * 0.38} 0 Z`} fill="#6f6a5c" stroke={INK} strokeWidth="1.2" />
      <path d={`M${w * 0.06} ${b - h * 0.2} h${w * 0.4} M${w * 0.52} ${b - h * 0.25} h${w * 0.42}`} stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
      <path d={`M${w * 0.2} ${b - h * 0.6} h${w * 0.22}`} stroke="#c9b48a" strokeWidth="2" />
    </>
  );
}

function Bed({ w, h }: { w: number; h: number }) {
  const m = h - 22;
  return (
    <>
      <rect x="1" y={m - 12} width="4" height={h - m + 12} fill="#3b3835" stroke={INK} strokeWidth="1" />
      <rect x={w - 5} y={m - 4} width="4" height={h - m + 4} fill="#3b3835" stroke={INK} strokeWidth="1" />
      <rect x="4" y={m} width={w - 8} height="9" rx="2" fill="#8f8670" stroke={INK} strokeWidth="1.2" />
      <rect x="3" y={m + 9} width={w - 6} height="4" fill="#3b3835" stroke={INK} strokeWidth="1" />
      <path d={`M6 ${m + 13} V${h} M${w - 6} ${m + 13} V${h}`} stroke="#3b3835" strokeWidth="2.4" />
      <rect x="7" y={m - 5} width="15" height="7" rx="3" fill="#cfc6ad" stroke={INK} strokeWidth="1" />
      <path d={`M${w * 0.5} ${m + 1} q${w * 0.2} -6 ${w * 0.45} -1 v8 h-${w * 0.45} Z`} fill="#6b3d34" stroke={INK} strokeWidth="1" />
    </>
  );
}

/** Ranzanın üst katı: dikmeler zemine iner, merdiven sağda. */
function UpperBunk({ w, h }: { w: number; h: number }) {
  const m = 30;
  return (
    <>
      <path d={`M2 0 V${h} M${w - 2} 0 V${h}`} stroke="#3b3835" strokeWidth="4" />
      <rect x="4" y={m} width={w - 8} height="9" rx="2" fill="#8f8670" stroke={INK} strokeWidth="1.2" />
      <rect x="3" y={m + 9} width={w - 6} height="4" fill="#3b3835" stroke={INK} strokeWidth="1" />
      <path d={`M20 ${m - 8} H${w - 18}`} stroke="#3b3835" strokeWidth="2.4" />
      <rect x="7" y={m - 5} width="15" height="7" rx="3" fill="#cfc6ad" stroke={INK} strokeWidth="1" />
      <path d={`M${w * 0.5} ${m + 1} q${w * 0.2} -6 ${w * 0.45} -1 v8 h-${w * 0.45} Z`} fill="#4f5a4c" stroke={INK} strokeWidth="1" />
      <path d={`M${w - 14} ${m + 13} V${h} M${w - 6} ${m + 13} V${h}`} stroke="#3b3835" strokeWidth="1.8" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${w - 14} ${m + 24 + i * 13} H${w - 6}`} stroke="#3b3835" strokeWidth="1.6" />
      ))}
    </>
  );
}

function Sofa({ w, h }: { w: number; h: number }) {
  const s = h - 18;
  return (
    <>
      <path d={`M6 4 Q6 0 12 0 H${w - 12} Q${w - 6} 0 ${w - 6} 4 V${s + 6} H6 Z`} fill="#6b5a46" stroke={INK} strokeWidth="1.3" />
      <path d={`M${w / 2} 3 V${s}`} stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
      <rect x="4" y={s} width={w - 8} height="11" rx="3" fill="#826c54" stroke={INK} strokeWidth="1.3" />
      <path d={`M0 ${s - 6} Q0 ${s - 12} 6 ${s - 12} Q11 ${s - 12} 11 ${s - 6} V${h - 4} H0 Z`} fill="#6f5d48" stroke={INK} strokeWidth="1.3" />
      <path d={`M${w - 11} ${s - 6} Q${w - 11} ${s - 12} ${w - 6} ${s - 12} Q${w} ${s - 12} ${w} ${s - 6} V${h - 4} H${w - 11} Z`} fill="#6f5d48" stroke={INK} strokeWidth="1.3" />
      <rect x="3" y={h - 7} width={w - 6} height="3" fill="#4a3c2e" stroke={INK} strokeWidth="0.8" />
      <path d={`M6 ${h - 4} V${h} M${w - 6} ${h - 4} V${h}`} stroke="#3a2d20" strokeWidth="2.6" />
      <path d={`M${w * 0.6} ${s - 2} l10 -1 1 9 -10 1 Z`} fill="#5e6a60" stroke={INK} strokeWidth="0.8" />
    </>
  );
}

function Chairs({ w, h }: { w: number; h: number }) {
  const seat = h - 20;
  const chair = (x: number, flip: boolean) => {
    const back = flip ? x + 14 : x;
    return (
      <>
        <path d={`M${back} ${seat - 26} V${h}`} stroke="#5a4330" strokeWidth="3" />
        <path d={`M${back} ${seat - 20} h${flip ? -6 : 6} M${back} ${seat - 12} h${flip ? -6 : 6}`} stroke="#5a4330" strokeWidth="2" />
        <rect x={x} y={seat} width="15" height="3" fill="#6a4f37" stroke={INK} strokeWidth="0.8" />
        <path d={`M${x + 2} ${seat + 3} V${h} M${x + 13} ${seat + 3} V${h}`} stroke="#5a4330" strokeWidth="2" />
      </>
    );
  };
  return (
    <>
      {chair(0, false)}
      {chair(w - 15, true)}
    </>
  );
}

function ColdStove() {
  // Soba kurulmadan önce: paslı, kapağı kapalı soğuk gövde (boyalı ateş görünmesin).
  return (
    <>
      <rect x="0" y="0" width="38" height="30" rx="2" fill="#2a2724" stroke={INK} strokeWidth="1.2" />
      <rect x="5" y="5" width="28" height="18" fill="#3a352f" stroke={INK} strokeWidth="1" />
      <path d="M7 9 L31 19 M31 9 L7 19" stroke="rgba(120,90,60,0.5)" strokeWidth="1" />
      <circle cx="30" cy="14" r="1.6" fill="#77695a" />
      <path d="M4 30 V34 M34 30 V34" stroke={INK} strokeWidth="2.4" />
    </>
  );
}

function GasCooker({ w, h, level = 1 }: { w: number; h: number; level?: number }) {
  // Seviye 1: Tüp ocak; Seviye 2: Çift gözlü tezgâh ocak; Seviye 3: Sahra mutfağı kazanı ve davlumbazı.
  return (
    <>
      <path d={`M4 ${h} V14 Q4 8 ${w / 2} 8 Q${w - 4} 8 ${w - 4} 14 V${h} Z`} fill={level >= 3 ? '#3f5243' : '#4f6b84'} stroke={INK} strokeWidth="1.2" />
      <path d={`M4 ${h - 10} H${w - 4} M4 22 H${w - 4}`} stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
      <rect x={w / 2 - 3} y="4" width="6" height="4" fill="#555" stroke={INK} strokeWidth="0.8" />
      <rect x={level >= 2 ? -3 : 2} y="0" width={level >= 2 ? w + 6 : w - 4} height="4.5" fill="#2b2b2b" stroke={INK} strokeWidth="0.8" />
      {/* Mavi/turuncu ocak alevi */}
      <ellipse cx={level >= 2 ? w * 0.28 : w / 2} cy="0" rx="4" ry="1.4" fill="#ff9642" />
      {level >= 2 && <ellipse cx={w * 0.74} cy="0" rx="4" ry="1.4" fill="#59bfff" />}
      {/* Tencere / Sahra kazanı */}
      <path
        d={
          level >= 3
            ? `M1 0 l1 -9 h${w - 4} l1 9 Z`
            : `M${w / 2 - 6} 0 l1.5 -6 h9 l1.5 6 Z`
        }
        fill={level >= 3 ? '#6e757a' : '#a07c3a'}
        stroke={INK}
        strokeWidth="0.85"
      />
      <path d={`M${w / 2 + 6} -3 h5`} stroke="#a07c3a" strokeWidth="1.4" />
      {/* Buhar */}
      <path d={`M${w / 2 - 2} -7 Q${w / 2 - 4} -12 ${w / 2} -15`} fill="none" stroke="rgba(245,235,215,0.7)" strokeWidth="1.1" strokeLinecap="round" />
      {level >= 2 && (
        <path d={`M${w / 2 + 4} -7 Q${w / 2 + 2} -12 ${w / 2 + 6} -16`} fill="none" stroke="rgba(245,235,215,0.65)" strokeWidth="1.1" strokeLinecap="round" />
      )}
    </>
  );
}

function Cooler({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="1" y="1" width={w - 2} height={h - 4} rx="4" fill="#bdb6a2" stroke={INK} strokeWidth="1.3" />
      <path d={`M2 ${h * 0.36} H${w - 2}`} stroke={INK} strokeWidth="1.2" />
      <path d={`M${w - 7} 8 V${h * 0.3} M${w - 7} ${h * 0.42} V${h * 0.62}`} stroke="#6d6758" strokeWidth="2.2" />
      <path d={`M3 ${h * 0.5} h${w * 0.6} v${h * 0.3} h-${w * 0.6} Z`} fill="#7b7b70" stroke={INK} strokeWidth="0.8" opacity="0.75" />
      <path d={`M6 ${h * 0.56} h${w * 0.5} M6 ${h * 0.66} h${w * 0.5}`} stroke="#4c4c44" strokeWidth="0.8" />
      <path d={`M4 ${h - 3} V${h} M${w - 4} ${h - 3} V${h}`} stroke={INK} strokeWidth="2" />
    </>
  );
}

function AirPurifier({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="1" y="1" width={w - 2} height={h - 2} rx="2" fill="#6e6c66" stroke={INK} strokeWidth="1.2" />
      <circle cx={h / 2} cy={h / 2} r={h / 2 - 4} fill="#3c3b38" stroke={INK} strokeWidth="1" />
      <path className="prop-fan" d={`M${h / 2} ${h / 2 - 7} V${h / 2 + 7} M${h / 2 - 7} ${h / 2} H${h / 2 + 7}`} stroke="#a3a097" strokeWidth="1.6" />
      <path d={`M${h} 8 h${w - h - 6} M${h} 14 h${w - h - 6} M${h} 20 h${w - h - 6}`} stroke="#3c3b38" strokeWidth="1.2" />
    </>
  );
}

function Felt({ w, h }: { w: number; h: number }) {
  // Duvara çakılmış keçe: yumuşak kenarlı, çıtalarla tutturulmuş gri kahve parçalar.
  return (
    <g opacity="0.8">
      <path d={`M1 2 Q${w / 2} 0 ${w - 1} 3 L${w} ${h - 2} Q${w / 2} ${h + 1} 0 ${h - 3} Z`} fill="#4f463b" stroke={INK} strokeWidth="0.9" />
      <path d={`M2 ${h * 0.5} Q${w / 2} ${h * 0.48} ${w - 2} ${h * 0.52}`} stroke="#3a3229" strokeWidth="1" fill="none" />
      <path d={`M0 ${h * 0.12} H${w} M0 ${h * 0.88} H${w}`} stroke="#5a4330" strokeWidth="2.4" />
      {[0.25, 0.75].map((k) => (
        <path key={k} d={`M${w * k} 6 v${h - 12}`} stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
      ))}
    </g>
  );
}

function Workbench({ w, h }: { w: number; h: number }) {
  const top = h - 32;
  return (
    <>
      {/* duvardaki alet panosu PropDecor'da: tezgâhta çalışan kişinin arkasında kalsın */}
      <rect x="0" y={top} width={w} height="7" fill="#7b5a3b" stroke={INK} strokeWidth="1.3" />
      <path d={`M4 ${top + 7} V${h} M${w - 4} ${top + 7} V${h} M4 ${h - 10} H${w - 4}`} stroke="#5a4330" strokeWidth="3" />
      {/* mengene, çekiç, kutu */}
      <rect x={w - 22} y={top - 9} width="14" height="9" fill="#4a5058" stroke={INK} strokeWidth="1" />
      <path d={`M${w - 26} ${top - 5} h-6`} stroke="#4a5058" strokeWidth="2" />
      <path d={`M14 ${top - 2} l14 -4 M26 ${top - 8} l4 6`} stroke="#3c3a36" strokeWidth="2" />
      <rect x="36" y={top - 7} width="16" height="7" fill="#9b3d2e" stroke={INK} strokeWidth="1" />
    </>
  );
}

function Dynamo({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="2" y={h - 18} width={w - 4} height="18" fill="#4a4d4f" stroke={INK} strokeWidth="1.2" />
      <g className="prop-crank" style={{ transformOrigin: `${w / 2}px ${h - 26}px` }}>
        <circle cx={w / 2} cy={h - 26} r="11" fill="none" stroke="#7d7a72" strokeWidth="2.4" />
        <path d={`M${w / 2} ${h - 26} L${w / 2 + 10} ${h - 34}`} stroke="#a09a8c" strokeWidth="2.2" />
        <circle cx={w / 2 + 10} cy={h - 34} r="2.4" fill="#6b4f36" stroke={INK} strokeWidth="0.8" />
      </g>
      <path d={`M${w - 4} ${h - 8} q12 0 14 8`} stroke="#b23a2e" strokeWidth="1.4" fill="none" />
    </>
  );
}

function RadioDesk({ w, h }: { w: number; h: number }) {
  const top = h - 30;
  return (
    <>
      <rect x="0" y={top} width={w} height="5" fill="#6e5038" stroke={INK} strokeWidth="1.2" />
      <path d={`M4 ${top + 5} V${h} M${w - 4} ${top + 5} V${h}`} stroke="#5a4330" strokeWidth="3" />
      <rect x="6" y={top - 18} width="30" height="18" rx="2" fill="#3e4b3f" stroke={INK} strokeWidth="1.2" />
      <circle cx="13" cy={top - 9} r="3.5" fill="#1d1f1c" stroke="#8a948a" strokeWidth="0.8" />
      <rect x="20" y={top - 14} width="12" height="5" fill="#9fd4a4" opacity="0.85" />
      <path d={`M40 ${top} q-2 -10 4 -12`} stroke="#222" strokeWidth="1.6" fill="none" />
      <rect x="40" y={top - 16} width="5" height="7" rx="2" fill="#222" />
    </>
  );
}

function BatteryRack({ w, h, count }: { w: number; h: number; count: number }) {
  const level = 22;
  return (
    <>
      <path d={`M2 ${h - Math.max(1, count) * level - 6} V${h} M${w - 2} ${h - Math.max(1, count) * level - 6} V${h}`} stroke="#4a4744" strokeWidth="2.6" />
      {Array.from({ length: Math.max(1, count) }, (_, i) => {
        const y = h - (i + 1) * level;
        return (
          <g key={i}>
            <rect x="2" y={y + level - 3} width={w - 4} height="3" fill="#4a4744" stroke={INK} strokeWidth="0.6" />
            <rect x="4" y={y + 4} width={w / 2 - 5} height={level - 7} fill="#2f3337" stroke={INK} strokeWidth="1" />
            <rect x={w / 2 + 1} y={y + 4} width={w / 2 - 5} height={level - 7} fill="#33373b" stroke={INK} strokeWidth="1" />
            <rect x="6" y={y + 2} width="3" height="2" fill="#b23a2e" />
            <rect x={w / 2 + 3} y={y + 2} width="3" height="2" fill="#b23a2e" />
            <path d={`M7 ${y + 2} q${w / 4} -4 ${w / 2 - 2} 0`} stroke="#b23a2e" strokeWidth="0.9" fill="none" />
          </g>
        );
      })}
    </>
  );
}

function Generator({ w, h }: { w: number; h: number }) {
  return (
    <>
      <path d={`M4 ${h} V12 H${w - 4} V${h}`} fill="none" stroke="#2e2b27" strokeWidth="3" />
      <rect x="8" y="4" width={w - 18} height="12" rx="4" fill="#b4462d" stroke={INK} strokeWidth="1.2" />
      <rect x="8" y="18" width={w - 16} height={h - 24} fill="#3c3a37" stroke={INK} strokeWidth="1.2" />
      <circle cx="18" cy={h - 14} r="6" fill="#2a2826" stroke="#77736b" strokeWidth="1" />
      <path d={`M${w - 14} 22 h6 v8 h-6 Z`} fill="#6f6a60" stroke={INK} strokeWidth="0.8" />
    </>
  );
}

function SteelDoor({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="0" y="0" width={w} height={h} fill="#2a2a29" stroke={INK} strokeWidth="1.4" />
      <rect x="4" y="4" width={w - 8} height={h - 4} fill="#59605f" stroke={INK} strokeWidth="1.2" />
      <path d={`M4 ${h * 0.33} H${w - 4} M4 ${h * 0.66} H${w - 4}`} stroke="#3c4241" strokeWidth="2" />
      {[0.12, 0.45, 0.78].map((k) =>
        [8, w - 8].map((x) => <circle key={`${k}_${x}`} cx={x} cy={h * k} r="1.6" fill="#9aa09d" />),
      )}
      <rect x={w - 14} y={h * 0.48} width="6" height="12" fill="#2b2b2b" />
      <path d={`M0 ${h * 0.5} H${w}`} stroke="#77502f" strokeWidth="4" opacity="0.9" />
    </>
  );
}

function Barricade({ w, h, level }: { w: number; h: number; level: number }) {
  return (
    <>
      <path d={`M4 ${h} L${w * 0.2} ${h - 34} M${w - 4} ${h} L${w * 0.8} ${h - 34}`} stroke="#6b4f33" strokeWidth="4" />
      <rect x="2" y={h - 30} width={w - 4} height="7" fill="#7c5c3c" stroke={INK} strokeWidth="1" transform={`rotate(-4 ${w / 2} ${h - 26})`} />
      <rect x="6" y={h - 18} width={w - 12} height="7" fill="#735437" stroke={INK} strokeWidth="1" transform={`rotate(3 ${w / 2} ${h - 14})`} />
      {level >= 2 &&
        [0, 1, 2, 3].map((i) => (
          <ellipse key={i} cx={14 + i * ((w - 28) / 3)} cy={h - 5} rx="12" ry="6" fill="#9b8a68" stroke={INK} strokeWidth="1" />
        ))}
      {level >= 3 &&
        [0, 1, 2].map((i) => (
          <ellipse key={i} cx={24 + i * ((w - 48) / 2)} cy={h - 15} rx="12" ry="6" fill="#a39272" stroke={INK} strokeWidth="1" />
        ))}
    </>
  );
}

function TrapAlarm({ w, h, count }: { w: number; h: number; count: number }) {
  return (
    <>
      {/* duvarda zil ve kablo */}
      <circle cx="10" cy="12" r="7" fill="#b08a3c" stroke={INK} strokeWidth="1.2" />
      <path d="M10 19 V22" stroke={INK} strokeWidth="2" />
      <path d={`M10 22 Q12 ${h - 20} 18 ${h - 6}`} stroke="#c9c2b0" strokeWidth="0.9" fill="none" />
      {Array.from({ length: Math.max(1, count) }, (_, i) => (
        <g key={i}>
          <path d={`M18 ${h - 6 - i * 6} H${w - 6}`} stroke="#d8d2c0" strokeWidth="0.9" />
          {[0.3, 0.55, 0.8].map((k) => (
            <rect key={k} x={w * k} y={h - 12 - i * 6} width="5" height="7" fill="#8f9396" stroke={INK} strokeWidth="0.7" />
          ))}
        </g>
      ))}
    </>
  );
}

function Stash({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="0" y="0" width={w} height={h} fill="#1b1612" stroke={INK} strokeWidth="1" />
      <path d={`M2 2 h${w - 4} v${h / 2 - 2} h-${w - 4} Z`} fill="#7a4a34" stroke={INK} strokeWidth="0.8" transform={`rotate(-8 2 ${h / 2})`} />
      <rect x="4" y={h / 2 + 2} width="8" height={h / 2 - 4} fill="#6b6a5e" stroke={INK} strokeWidth="0.6" />
      <rect x="13" y={h / 2 + 4} width="9" height={h / 2 - 6} fill="#5b6b52" stroke={INK} strokeWidth="0.6" />
    </>
  );
}

function Floodlight({ w, h }: { w: number; h: number }) {
  return (
    <>
      <path d={`M${w / 2} ${h} V12`} stroke="#3c3a36" strokeWidth="3" />
      <path d={`M${w / 2 - 8} ${h} L${w / 2} ${h - 12} L${w / 2 + 8} ${h}`} stroke="#3c3a36" strokeWidth="2" fill="none" />
      <path d={`M${w / 2} 14 L4 8 L4 22 Z`} fill="#4a4844" stroke={INK} strokeWidth="1.2" />
      <rect x="1" y="8" width="4" height="14" fill="#f3e3a8" stroke={INK} strokeWidth="0.8" />
      <path d={`M${w / 2 + 2} 4 L${w - 2} 0 L${w - 2} 10 Z`} fill="#8b2f25" stroke={INK} strokeWidth="1" />
      <path d={`M${w / 2} ${h - 20} q-30 6 -40 24`} stroke="#222" strokeWidth="1" fill="none" />
    </>
  );
}

function GardenBed({ w, h }: { w: number; h: number }) {
  const top = h - 14;
  return (
    <>
      {/* naylon tünel */}
      <path d={`M4 ${top} Q${w / 2} -6 ${w - 4} ${top}`} fill="rgba(220,230,225,0.22)" stroke="rgba(230,236,232,0.7)" strokeWidth="1.2" />
      <path d={`M${w * 0.3} ${top} Q${w * 0.32} 6 ${w / 2} 4 M${w * 0.7} ${top} Q${w * 0.68} 6 ${w / 2} 4`} stroke="rgba(230,236,232,0.4)" strokeWidth="0.8" fill="none" />
      {[0.18, 0.34, 0.5, 0.66, 0.82].map((k, i) => (
        <path
          key={k}
          d={`M${w * k} ${top} q-4 -${8 + (i % 2) * 4} -1 -${14 + (i % 2) * 4} M${w * k} ${top} q5 -6 6 -${10 + (i % 3) * 3}`}
          stroke="#5f7d3a"
          strokeWidth="2.2"
          fill="none"
        />
      ))}
      <rect x="0" y={top} width={w} height="14" fill="#6e4d30" stroke={INK} strokeWidth="1.2" />
      <path d={`M0 ${top + 7} H${w}`} stroke="#4f3622" strokeWidth="1" />
    </>
  );
}

function SolarPanel({ w, h }: { w: number; h: number }) {
  // Önden görünen, arkaya yatırılmış panel: üst kenar dar, ızgaralı hücreler, demir ayaklar.
  const top = 4;
  const bot = h - 14;
  return (
    <>
      <path d={`M14 ${bot} L10 ${h} M${w - 14} ${bot} L${w - 10} ${h} M${w / 2} ${bot} V${h}`} stroke="#3c3a36" strokeWidth="2.6" />
      <path d={`M10 ${top} H${w - 10} L${w - 2} ${bot} H2 Z`} fill="#22364d" stroke={INK} strokeWidth="1.4" />
      {[0.25, 0.5, 0.75].map((k) => (
        <path key={k} d={`M${10 + (w - 20) * k} ${top} L${2 + (w - 4) * k} ${bot}`} stroke="#6f8ba8" strokeWidth="0.9" />
      ))}
      {[0.33, 0.66].map((k) => (
        <path key={k} d={`M${10 - 8 * k} ${top + (bot - top) * k} H${w - 10 + 8 * k}`} stroke="#6f8ba8" strokeWidth="0.9" />
      ))}
      <path d={`M12 ${top + 2} L${w * 0.4} ${top + 2}`} stroke="rgba(220,235,255,0.5)" strokeWidth="1.4" />
    </>
  );
}

function RainBarrel({ w, h, level = 1 }: { w: number; h: number; level?: number }) {
  return (
    <>
      <path d={`M${level >= 2 ? -4 : 0} 6 L${w / 2} 18 L${level >= 2 ? w + 4 : w} 6`} fill="rgba(70,90,110,0.65)" stroke="#5b6f82" strokeWidth="1.3" />
      <path d={`M0 6 L-4 0 M${w} 6 L${w + 4} 0`} stroke="#3c3a36" strokeWidth="1.6" />
      {level >= 3 && (
        <path d={`M-4 0 Q${w / 2} -6 ${w + 4} 0`} fill="none" stroke="rgba(160, 210, 240, 0.65)" strokeWidth="1.2" strokeDasharray="2 2" />
      )}
      <rect x="5" y="16" width={w - 10} height={h - 16} rx="4" fill="#2f5d8a" stroke={INK} strokeWidth="1.2" />
      <path d={`M5 ${h * 0.55} H${w - 5} M5 ${h * 0.8} H${w - 5}`} stroke="#1f4062" strokeWidth="1.2" />
      <circle cx={w / 2} cy="12" r="1.4" fill="#7ecbff" />
    </>
  );
}

function WaterFilter({ w, h, level = 1 }: { w: number; h: number; level?: number }) {
  return (
    <>
      <path d={`M6 2 H${w - 6} L${w - 9} 24 H9 Z`} fill="#d8d0bd" stroke={INK} strokeWidth="1.1" />
      <path d={`M9 26 H${w - 9} L${w - 11} 46 H11 Z`} fill="#c9c0aa" stroke={INK} strokeWidth="1.1" />
      <path d={`M11 12 H${w - 11} M12 34 H${w - 12}`} stroke="#3a3a36" strokeWidth="2.6" />
      {level >= 2 && <path d={`M10 20 H${w - 10}`} stroke="#5a8f69" strokeWidth="2" />}
      {level >= 3 && <path d={`M12 40 H${w - 12}`} stroke="#5aa8d6" strokeWidth="2" />}
      <path d={`M${w / 2} 46 v4`} stroke="#777" strokeWidth="2" />
      <rect x="6" y={h - 14} width={w - 12} height="14" rx="2" fill="#4a7a9a" stroke={INK} strokeWidth="1" />
    </>
  );
}

/** 1 tonluk beyaz plastik su deposu, musluğunun altında kova. */
function WaterTank({ w, h }: { w: number; h: number }) {
  const top = 6;
  const bottom = h - 6;
  return (
    <>
      <path
        d={`M3 ${top + 6} Q3 ${top} ${w / 2} ${top} Q${w - 3} ${top} ${w - 3} ${top + 6} V${bottom - 4} Q${w - 3} ${bottom} ${w / 2} ${bottom} Q3 ${bottom} 3 ${bottom - 4} Z`}
        fill="#d9d3c2"
        stroke={INK}
        strokeWidth="1.2"
      />
      {[0.3, 0.5, 0.7].map((f) => (
        <path key={f} d={`M4 ${top + (bottom - top) * f} Q${w / 2} ${top + (bottom - top) * f + 3} ${w - 4} ${top + (bottom - top) * f}`} stroke="#6f6a5c" strokeWidth="1" fill="none" />
      ))}
      <ellipse cx={w / 2} cy={top + 1} rx={w * 0.22} ry="2.6" fill="#9a9483" stroke={INK} strokeWidth="0.8" />
      <rect x={w - 6} y={bottom - 12} width="6" height="3" fill="#b08d4a" stroke={INK} strokeWidth="0.6" />
      <rect x={1} y={bottom - 1} width={w - 2} height="6" fill="#7d5c3e" stroke={INK} strokeWidth="0.8" />
    </>
  );
}

function Distiller({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect x="4" y={h - 14} width="22" height="14" fill="#2f2d2a" stroke={INK} strokeWidth="1" />
      <path d={`M6 ${h - 14} q9 -4 18 0`} stroke="#5aa0e0" strokeWidth="1.4" fill="none" />
      <path d={`M3 ${h - 40} H27 V${h - 16} H3 Z`} fill="#8a8f91" stroke={INK} strokeWidth="1.2" />
      <path d={`M7 ${h - 40} Q15 ${h - 50} 23 ${h - 40}`} fill="#9aa0a2" stroke={INK} strokeWidth="1" />
      <path d={`M15 ${h - 46} Q30 ${h - 56} ${w - 8} ${h - 30}`} stroke="#b36b3a" strokeWidth="2" fill="none" />
      <path d={`M${w - 10} ${h - 32} q-6 4 0 8 q6 4 0 8`} stroke="#b36b3a" strokeWidth="1.6" fill="none" />
      <rect x={w - 14} y={h - 14} width="10" height="14" rx="2" fill="rgba(200,220,230,0.6)" stroke={INK} strokeWidth="0.8" />
    </>
  );
}

/** Kurulu bir birimin çizimi. */
export function PropArt({ slot, count, level = 1 }: { slot: PropSlot; count: number; level?: number }): ReactNode {
  const { w, h } = slot;
  switch (slot.id) {
    case 'bed':
      return slot.unit >= 2 ? <UpperBunk w={w} h={h} /> : <Bed w={w} h={h} />;
    case 'sofa':
      return <Sofa w={w} h={h} />;
    case 'tableChairs':
      return <Chairs w={w} h={h} />;
    case 'heater':
      return null; // boyalı soba
    case 'stove':
      return <GasCooker w={w} h={h} level={level} />;
    case 'cooler':
      return <Cooler w={w} h={h} />;
    case 'airPurifier':
      return <AirPurifier w={w} h={h} />;
    case 'insulation':
      return <Felt w={w} h={h} />;
    case 'workbench':
      return <Workbench w={w} h={h} />;
    case 'dynamo':
      return <Dynamo w={w} h={h} />;
    case 'radio':
      return <RadioDesk w={w} h={h} />;
    case 'batteryBank':
      return <BatteryRack w={w} h={h} count={count} />;
    case 'generator':
      return <Generator w={w} h={h} />;
    case 'steelDoor':
      return <SteelDoor w={w} h={h} />;
    case 'barricade':
      return <Barricade w={w} h={h} level={count} />;
    case 'trapAlarm':
      return <TrapAlarm w={w} h={h} count={count} />;
    case 'hiddenStash':
      return <Stash w={w} h={h} />;
    case 'floodlight':
      return <Floodlight w={w} h={h} />;
    case 'garden':
      return <GardenBed w={w} h={h} />;
    case 'solarPanel':
      return <SolarPanel w={w} h={h} />;
    case 'rainCollector':
      return <RainBarrel w={w} h={h} level={level} />;
    case 'waterFilter':
      return <WaterFilter w={w} h={h} level={level} />;
    case 'distiller':
      return <Distiller w={w} h={h} />;
    case 'waterTank':
      return <WaterTank w={w} h={h} />;
    default:
      return box(w, h, 0, 0, '#555');
  }
}

/**
 * Kurulmamış bir yuvanın arka plan resmindeki boyalı karşılığını örten çizim.
 * Yoksa null: o yuva kurulmadan boş görünür.
 */
export function PropCover({ slot }: { slot: PropSlot }): { node: ReactNode; x: number; y: number; w: number; h: number } | null {
  if (slot.id === 'heater') return { node: <ColdStove />, x: 551, y: 542, w: 38, h: 34 };
  if (slot.id === 'sofa') return { node: <Boxes w={slot.w} h={50} />, x: slot.x, y: slot.y, w: slot.w, h: 50 };
  return null;
}

/**
 * Kodla çizilen eşyaları arka plandaki mürekkep ve boya çizimine yaklaştıran filtre.
 * 1) Hafif titreşim: düz vektör kenarlar elle çizilmiş gibi oynar.
 * 2) Kâğıt/boya dokusu: gri gürültü çarpılır, düz renk alanları lekelenir.
 * 3) Hacim: şeklin kendi alfasından üstten (lambalardan) gelen ışıkla gölge çıkarılır.
 * CSS'te `filter: url(#prop-paint)` ile her eşyaya uygulanır (scene.css).
 */
export function PropPaintFilter() {
  return (
    <defs>
      <filter id="prop-paint" x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="drawn" />
        <feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves="3" seed="11" result="grainRaw" />
        <feColorMatrix in="grainRaw" type="saturate" values="0" result="grainGray" />
        <feComponentTransfer in="grainGray" result="grain">
          <feFuncR type="linear" slope="0.55" intercept="0.6" />
          <feFuncG type="linear" slope="0.55" intercept="0.58" />
          <feFuncB type="linear" slope="0.55" intercept="0.54" />
          <feFuncA type="linear" slope="0" intercept="1" />
        </feComponentTransfer>
        <feBlend in="drawn" in2="grain" mode="multiply" result="painted" />
        <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="bump" />
        <feDiffuseLighting in="bump" surfaceScale="3.5" diffuseConstant="1.15" lightingColor="#ffe6c4" result="light">
          <feDistantLight azimuth="245" elevation="52" />
        </feDiffuseLighting>
        <feBlend in="painted" in2="light" mode="multiply" result="lit" />
        <feComposite in="lit" in2="drawn" operator="in" />
      </filter>
    </defs>
  );
}

/**
 * Yapıları birbirine ve dışarıya bağlayan borular, kablolar ve anten (çizim pikselinde, tek katman).
 * Jeneratörün egzozu dışarı çıkar; yağmur suyu borusu su odasına iner; telsizin anteni yüzeyde.
 */
export function PropDecor({ built }: { built: (id: StructureId) => number }) {
  const pipe = '#4b4842';
  // Koğuşta ipe asılı battaniyeler: bölme perdesi (resimdeki boyalı uyuyanları da örter).
  const blankets = [
    { x0: 768, x1: 832, fill: '#3f3027', stripe: '#5a4334' },
    { x0: 828, x1: 892, fill: '#323a31', stripe: '#465244' },
    { x0: 888, x1: 954, fill: '#4a2b25', stripe: '#643a31' },
  ];
  return (
    <svg className="shelter-props-decor" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="none" aria-hidden="true">
      <PropPaintFilter />
      <g className="dorm-curtain">
        <path d="M766 468 Q861 478 956 468" fill="none" stroke="#2b2925" strokeWidth="1.6" />
        {blankets.map((b, i) => {
          const mid = (b.x0 + b.x1) / 2;
          return (
            <g key={i}>
              <path
                d={`M${b.x0} ${470 + (i === 1 ? 3 : 1)} Q${mid} ${476 + (i === 1 ? 2 : 0)} ${b.x1} ${470 + (i === 1 ? 3 : 1)} L${b.x1 + 2} 584 Q${mid} 588 ${b.x0 - 2} 584 Z`}
                fill={b.fill}
                stroke="#0d0b09"
                strokeWidth="1.2"
              />
              <path d={`M${b.x0 + 2} 500 H${b.x1 - 2} M${b.x0 + 2} 506 H${b.x1 - 2} M${b.x0 + 2} 556 H${b.x1 - 2}`} stroke={b.stripe} strokeWidth="2.2" />
              <path d={`M${b.x0 + 14} 476 Q${b.x0 + 12} 530 ${b.x0 + 16} 582 M${mid + 6} 477 Q${mid + 2} 530 ${mid + 8} 584`} stroke="rgba(0,0,0,0.28)" strokeWidth="1.4" fill="none" />
            </g>
          );
        })}
      </g>
      {built('workbench') > 0 && (
        <g transform="translate(995 500)" className="decor-painted">
          <rect x="8" y="0" width="78" height="22" fill="#5c4a36" stroke={INK} strokeWidth="1" />
          <path d="M16 4 v12 M24 4 l4 12 M36 6 h10 v4 h-10 Z M56 4 v14 M66 6 q4 6 0 12" stroke="#8d8a83" strokeWidth="1.6" fill="none" />
        </g>
      )}
      {built('generator') > 0 && (
        <g fill="none" stroke={pipe} strokeLinecap="round">
          <path d="M212 586 Q200 580 199 566 V262 Q199 246 186 240" strokeWidth="5" />
          <path d="M180 236 l12 8" strokeWidth="7" />
        </g>
      )}
      {built('rainCollector') > 0 && (
        <path d="M900 248 V300 Q900 312 892 318 V360" fill="none" stroke={pipe} strokeWidth="4" />
      )}
      {built('airPurifier') > 0 && <path d="M484 402 V318" fill="none" stroke="#5d5a55" strokeWidth="5" />}
      {built('batteryBank') > 0 && <path d="M326 500 Q330 420 334 300" fill="none" stroke="#222" strokeWidth="1.6" />}
      {built('solarPanel') > 0 && <path d="M1040 244 Q1030 252 1024 262" fill="none" stroke="#222" strokeWidth="1.6" />}
      {built('radio') > 0 && (
        <g fill="none" stroke="#2b2a28" strokeLinecap="round">
          <path d="M1170 518 Q1178 400 1186 262" strokeWidth="1.4" />
          <path d="M1190 250 V138" strokeWidth="3.6" stroke="#1d1c1a" />
          <path d="M1176 160 H1204 M1180 182 H1200 M1184 204 H1196" strokeWidth="1.8" />
          <path d="M1190 250 L1172 250 M1190 250 L1208 250" strokeWidth="2.4" />
        </g>
      )}
    </svg>
  );
}

/**
 * Su odasından yatakhaneye inen el merdiveni ve döşemedeki kapak (ön planda, eşyaların önünde,
 * figürlerin arkasında). Yer: walkers.ts LADDER_X. Kapak kapağı açık, duvara dayalı; merdiven
 * döşeme üstünde tutunmak için iki karış yükselir. Basamak aralığı ~30 cm (17 px).
 */
export function ShelterLadder({ x }: { x: number }) {
  const top = 404;
  const floorUp = FLOORS.water - 1;
  const slabBottom = 452;
  const foot = 594;
  const l = x - 9;
  const r = x + 9;
  const rungs: number[] = [];
  for (let y = foot - 12; y > top + 6; y -= 17) rungs.push(y);
  return (
    <svg className="shelter-ladder" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="none" aria-hidden="true">
      <g filter="url(#prop-paint)">
        {/* Döşemedeki kapak deliği (perspektifte) ve kesitte döşemenin içinden geçen boşluk */}
        <path d={`M${x - 17} ${floorUp + 1} L${x + 17} ${floorUp + 1} L${x + 13} ${floorUp - 5} L${x - 13} ${floorUp - 5} Z`} fill="#070504" />
        <rect x={x - 15} y={floorUp + 1} width={30} height={slabBottom - floorUp} fill="#0a0806" />
        <path d={`M${x - 15} ${floorUp + 1} V${slabBottom + 1} M${x + 15} ${floorUp + 1} V${slabBottom + 1}`} stroke="#3c3833" strokeWidth="1.4" />
        {/* Açık kapak: arka kenarından menteşeli, dik açılıp duvara yaslanmış tahta (üç tahta, iki demir lama) */}
        <path d={`M${x - 15} ${floorUp - 5} L${x + 15} ${floorUp - 5} L${x + 16} ${floorUp - 31} L${x - 14} ${floorUp - 31} Z`} fill="#6a5640" stroke={INK} strokeWidth="1.1" />
        <path d={`M${x - 5} ${floorUp - 6} L${x - 4.5} ${floorUp - 30} M${x + 5} ${floorUp - 6} L${x + 5.5} ${floorUp - 30}`} stroke="#3b2f22" strokeWidth="1.1" />
        <path d={`M${x - 14} ${floorUp - 30} L${x + 15} ${floorUp - 30}`} stroke="#8c7456" strokeWidth="0.8" />
        <path d={`M${x - 14} ${floorUp - 11} H${x + 15} M${x - 13.5} ${floorUp - 25} H${x + 15.5}`} stroke="#2e2b27" strokeWidth="2" />
        <circle cx={x - 10} cy={floorUp - 11} r={0.9} fill="#8a8680" />
        <circle cx={x + 10} cy={floorUp - 25} r={0.9} fill="#8a8680" />
        {/* Ayak dibinde gölge */}
        <ellipse cx={x + 1} cy={foot - 1} rx={17} ry={3} fill="rgba(0,0,0,0.5)" />
        {/* Basamaklar: önce mürekkep kontur, sonra ahşap, üst kenarda ışık */}
        {rungs.map((y) => (
          <g key={y}>
            <path d={`M${l} ${y} H${r}`} stroke={INK} strokeWidth="3.6" />
            <path d={`M${l} ${y} H${r}`} stroke="#5b4934" strokeWidth="2.2" />
            <path d={`M${l + 1} ${y - 0.8} H${r - 1}`} stroke="#8a7254" strokeWidth="0.7" opacity="0.7" />
          </g>
        ))}
        {/* Dikmeler */}
        {[l, r].map((rx, i) => (
          <g key={rx}>
            <path d={`M${rx} ${top} V${foot}`} stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
            <path d={`M${rx} ${top} V${foot}`} stroke={i === 0 ? '#5e4b35' : '#4a3b2a'} strokeWidth="3" strokeLinecap="round" />
            <path d={`M${rx - 0.9} ${top + 2} V${foot - 2}`} stroke="#8f7656" strokeWidth="0.7" opacity={i === 0 ? 0.7 : 0.3} />
            {/* Yıpranma: koyu lekeler */}
            <path d={`M${rx} ${top + 60} v9 M${rx} ${top + 128} v6`} stroke="#2a2118" strokeWidth="2" opacity="0.55" />
          </g>
        ))}
        {/* Kesitte döşeme kenarı merdivenin önünden geçer (beton kirişin alt çizgisi) */}
        <path d={`M${x - 16} ${slabBottom} H${x + 16}`} stroke="#1a1714" strokeWidth="2" />
      </g>
    </svg>
  );
}
