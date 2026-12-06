// Önsöz sahnelerinin çizimleri: karakalem tonlarında katmanlı SVG siluetleri.
// Tüm sahneler 1600x900 viewBox'tadır; önemli öğeler telefonda kırpılmasın diye x 280..1320 arasında durur.
// Hareketli parçalar (yürüyen askerler, tramvay, kuyruk) CSS ile oynar; "Hareket: Kapalı" iken durur.
import type { ReactNode } from 'react';
import { mulberry32 } from '../scene/engine';
import type { PrologueSceneId } from '../stories';

const INK = '#16130f';
const INK2 = '#221d18';
const WARM = '#f2b264';

/** Kâğıt dokusu ve el çizimi titreşimi: yalnızca durağan katmanlara uygulanır (hareketliler yeniden süzülmesin). */
export function ArtDefs() {
  return (
    <defs>
      <filter id="pl-rough" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
      </filter>
      <radialGradient id="pl-vignette" cx="50%" cy="48%" r="70%">
        <stop offset="55%" stopColor="#000" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
      </radialGradient>
      <linearGradient id="pl-fog" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.55" />
      </linearGradient>
      <radialGradient id="pl-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor={WARM} stopOpacity="0.85" />
        <stop offset="1" stopColor={WARM} stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

interface SkylineOpts {
  seed: number;
  base: number;
  minH: number;
  maxH: number;
  fill: string;
  lit: number;
  ruined?: number;
  /** Pencereler sırayla söner (ilk gece). */
  dimming?: boolean;
  windowColor?: string;
  stroke?: string;
}

/** Tohumdan şehir silueti: kubbeler, bacalar, antenler, yıkık tepeler ve pencereler. */
export function Skyline({ seed, base, minH, maxH, fill, lit, ruined = 0, dimming, windowColor = WARM, stroke }: SkylineOpts) {
  const rng = mulberry32(seed);
  const shapes: ReactNode[] = [];
  const windows: ReactNode[] = [];
  let x = -40;
  let i = 0;
  while (x < 1640) {
    const w = 70 + rng() * 110;
    const h = minH + rng() * (maxH - minH);
    const top = base - h;
    const broken = rng() < ruined;
    const k = i++;
    if (broken) {
      // Yıkık tepe: kırık çizgi
      const pts = [`${x},${base}`, `${x},${top + 20}`];
      const steps = 4 + Math.floor(rng() * 4);
      for (let s = 1; s < steps; s++) pts.push(`${x + (w * s) / steps},${top + rng() * h * 0.45}`);
      pts.push(`${x + w},${top + h * 0.3 * rng()}`, `${x + w},${base}`);
      shapes.push(<polygon key={`b${k}`} points={pts.join(' ')} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} />);
    } else {
      shapes.push(<rect key={`b${k}`} x={x} y={top} width={w} height={h} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} />);
      const roof = rng();
      if (roof < 0.12) shapes.push(<path key={`r${k}`} d={`M${x + w * 0.2},${top} a${w * 0.3},${w * 0.3} 0 0 1 ${w * 0.6},0z`} fill={fill} />);
      else if (roof < 0.32) shapes.push(<rect key={`r${k}`} x={x + w * 0.65} y={top - 26} width={10} height={26} fill={fill} />);
      else if (roof < 0.42) shapes.push(<line key={`r${k}`} x1={x + w * 0.3} y1={top} x2={x + w * 0.3} y2={top - 40} stroke={fill} strokeWidth={3} />);
      else if (roof < 0.6) shapes.push(<polygon key={`r${k}`} points={`${x - 4},${top} ${x + w / 2},${top - 30} ${x + w + 4},${top}`} fill={fill} />);
    }
    // Pencereler
    if (lit > 0) {
      const cols = Math.max(2, Math.floor(w / 26));
      const rows = Math.floor((h - 30) / 34);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() > lit) continue;
          const wx = x + 10 + c * ((w - 20) / cols);
          const wy = base - h + 22 + r * 34;
          if (broken && wy < top + h * 0.5) continue;
          const delay = dimming ? (0.6 + rng() * 5).toFixed(2) : undefined;
          windows.push(
            <rect
              key={`w${k}-${r}-${c}`}
              className={dimming ? 'pl-dim' : rng() < 0.08 ? 'pl-flick' : undefined}
              style={delay ? { animationDelay: `${delay}s` } : rng() < 0.08 ? { animationDelay: `${(rng() * 6).toFixed(2)}s` } : undefined}
              x={wx}
              y={wy}
              width={9}
              height={14}
              fill={windowColor}
              opacity={0.55 + rng() * 0.4}
            />,
          );
        }
      }
    }
    x += w + (rng() < 0.3 ? 6 + rng() * 20 : 0);
  }
  return (
    <g>
      <g filter="url(#pl-rough)">{shapes}</g>
      <g>{windows}</g>
    </g>
  );
}

/** Asker silueti: miğfer, palto, tüfek. walking ise bacaklar adım atar. */
export function Soldier({ x, y, s = 1, flip, walking, delay = 0, aim }: { x: number; y: number; s?: number; flip?: boolean; walking?: boolean; delay?: number; aim?: boolean }) {
  const d = { animationDelay: `${delay}s` };
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className={walking ? 'pl-bob' : 'pl-idle'} style={d}>
        <g className={walking ? 'pl-leg-a' : undefined} style={d}>
          <path d="M-9,-58 L-13,0 L-4,0 L0,-50z" fill={INK} />
        </g>
        <g className={walking ? 'pl-leg-b' : undefined} style={d}>
          <path d="M9,-58 L13,0 L4,0 L0,-50z" fill={INK} />
        </g>
        {/* palto */}
        <path d="M-15,-112 Q0,-118 15,-112 L19,-52 Q0,-46 -19,-52z" fill={INK} />
        {/* sırt çantası */}
        <rect x={-24} y={-108} width={12} height={34} rx={3} fill={INK2} />
        {/* baş ve miğfer */}
        <circle cx={1} cy={-124} r={9} fill={INK} />
        <path d="M-12,-124 Q1,-146 15,-124 L17,-121 L-14,-121z" fill={INK} />
        {/* tüfek */}
        {aim ? (
          <path d="M6,-104 L64,-112 L64,-108 L8,-98z" fill={INK} />
        ) : (
          <path d="M10,-74 L34,-150 L38,-149 L15,-72z" fill={INK} />
        )}
        <path d="M12,-108 L22,-84 L16,-82 L8,-104z" fill={INK} />
      </g>
    </g>
  );
}

/** Sivil silueti: palto, atkı; bidon, çanta ya da çocuk elinde. */
export function Civilian({
  x,
  y,
  s = 1,
  flip,
  carry,
  hat,
  delay = 0,
  walking,
  tone = INK,
}: {
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  carry?: 'can' | 'bag' | 'none';
  hat?: 'scarf' | 'cap' | 'none';
  delay?: number;
  walking?: boolean;
  tone?: string;
}) {
  const d = { animationDelay: `${delay}s` };
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className={walking ? 'pl-bob' : 'pl-sway'} style={d}>
        <g className={walking ? 'pl-leg-a' : undefined} style={d}>
          <path d="M-8,-50 L-9,0 L-2,0 L0,-46z" fill={tone} />
        </g>
        <g className={walking ? 'pl-leg-b' : undefined} style={d}>
          <path d="M8,-50 L9,0 L2,0 L0,-46z" fill={tone} />
        </g>
        <path d="M-14,-104 Q0,-110 14,-104 L22,-40 Q0,-34 -22,-40z" fill={tone} />
        <circle cx={0} cy={-116} r={10} fill={tone} />
        {hat === 'scarf' && <path d="M-12,-118 Q0,-136 12,-118 L14,-104 L-14,-104z" fill={tone} />}
        {hat === 'cap' && <path d="M-11,-120 Q0,-134 11,-120 L18,-118 L-11,-117z" fill={tone} />}
        {carry === 'can' && (
          <g>
            <path d="M14,-70 L18,-56" stroke={tone} strokeWidth={4} />
            <rect x={10} y={-56} width={22} height={28} rx={3} fill={tone} />
            <rect x={16} y={-62} width={10} height={5} fill={tone} />
          </g>
        )}
        {carry === 'bag' && <path d="M-18,-74 L-26,-40 L-10,-38z" fill={tone} />}
      </g>
    </g>
  );
}

function Rubble({ x, y, w, seed, fill = INK }: { x: number; y: number; w: number; seed: number; fill?: string }) {
  const rng = mulberry32(seed);
  const pts: string[] = [`${x},${y}`];
  const n = 10;
  for (let i = 1; i < n; i++) pts.push(`${x + (w * i) / n},${y - 8 - rng() * 34}`);
  pts.push(`${x + w},${y}`);
  return <polygon points={pts.join(' ')} fill={fill} filter="url(#pl-rough)" />;
}

function Lamp({ x, y, lit = true, broken }: { x: number; y: number; lit?: boolean; broken?: boolean }) {
  return (
    <g>
      <path d={broken ? `M${x},${y} L${x},${y - 120} L${x + 36},${y - 150}` : `M${x},${y} L${x},${y - 170} Q${x},${y - 184} ${x + 22},${y - 184}`} stroke={INK} strokeWidth={6} fill="none" />
      {lit && !broken && <circle cx={x + 24} cy={y - 176} r={30} fill="url(#pl-glow)" className="pl-flick-soft" />}
    </g>
  );
}

/** Kafes köprü; broken ise ortası çökmüştür. */
function Bridge({ y, broken, fill = INK }: { y: number; broken?: boolean; fill?: string }) {
  const truss = (x0: number, x1: number, k: string) => {
    const lines: ReactNode[] = [];
    const n = Math.round((x1 - x0) / 60);
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      lines.push(<path key={`${k}${i}`} d={`M${a},${y} L${b},${y - 70} M${a},${y - 70} L${b},${y}`} stroke={fill} strokeWidth={4} />);
    }
    return (
      <g key={k}>
        <rect x={x0} y={y - 74} width={x1 - x0} height={7} fill={fill} />
        <rect x={x0} y={y - 2} width={x1 - x0} height={12} fill={fill} />
        {lines}
      </g>
    );
  };
  return (
    <g filter="url(#pl-rough)">
      {broken ? (
        <>
          {truss(180, 690, 'l')}
          {truss(930, 1420, 'r')}
          <g transform={`rotate(28 700 ${y})`}>{truss(700, 880, 'm')}</g>
        </>
      ) : (
        truss(180, 1420, 'a')
      )}
      {[260, 800, 1340].map((px) => (
        <rect key={px} x={px - 18} y={y + 8} width={36} height={900 - y} fill={fill} />
      ))}
    </g>
  );
}

function Tram() {
  return (
    <g className="pl-tram">
      <g transform="translate(0 566)">
        <rect x={0} y={-62} width={230} height={56} rx={10} fill="#3a2b22" stroke={INK} strokeWidth={3} />
        <rect x={0} y={-30} width={230} height={8} fill="#6b3b24" />
        {[14, 58, 102, 146, 190].map((wx) => (
          <rect key={wx} x={wx} y={-54} width={30} height={20} fill={WARM} opacity={0.9} />
        ))}
        <path d="M110,-62 L130,-92 L170,-92" stroke={INK} strokeWidth={3} fill="none" />
        <circle cx={40} cy={-4} r={7} fill={INK} />
        <circle cx={190} cy={-4} r={7} fill={INK} />
        <circle cx={232} cy={-30} r={22} fill="url(#pl-glow)" />
      </g>
    </g>
  );
}

function SceneBefore() {
  return (
    <>
      <linearGradient id="pl-sky-before" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4c4552" />
        <stop offset="0.45" stopColor="#b9876a" />
        <stop offset="0.7" stopColor="#e7b47c" />
      </linearGradient>
      <rect width={1600} height={900} fill="url(#pl-sky-before)" />
      <circle cx={980} cy={420} r={120} fill="#f7d39a" opacity={0.55} />
      <Skyline seed={11} base={520} minH={90} maxH={240} fill="#7b6460" lit={0.25} />
      <Skyline seed={23} base={560} minH={110} maxH={300} fill="#3f3330" lit={0.45} />
      {/* nehir */}
      <rect y={560} width={1600} height={340} fill="#2c2a2f" />
      <g className="pl-shimmer">
        {Array.from({ length: 40 }, (_, i) => {
          const r = mulberry32(400 + i);
          return <rect key={i} x={r() * 1600} y={600 + r() * 260} width={20 + r() * 60} height={3} fill={WARM} opacity={0.2 + r() * 0.35} />;
        })}
      </g>
      <Bridge y={580} fill="#1f1a17" />
      <Tram />
      {/* rıhtım */}
      <rect y={760} width={1600} height={140} fill={INK2} filter="url(#pl-rough)" />
      <Lamp x={310} y={780} />
      <Lamp x={1250} y={780} />
      <Civilian x={560} y={800} s={0.9} hat="cap" walking delay={0.2} />
      <Civilian x={600} y={800} s={0.75} carry="bag" walking delay={0.5} />
      <Civilian x={1020} y={800} s={0.92} hat="scarf" flip />
    </>
  );
}

function SceneFirstNight() {
  return (
    <>
      <linearGradient id="pl-sky-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0e0d12" />
        <stop offset="0.55" stopColor="#2a1c18" />
        <stop offset="0.68" stopColor="#6a3a22" />
      </linearGradient>
      <rect width={1600} height={900} fill="url(#pl-sky-night)" />
      <Skyline seed={11} base={520} minH={90} maxH={240} fill="#2a201d" lit={0.3} dimming ruined={0.25} />
      <Skyline seed={23} base={560} minH={110} maxH={300} fill="#171310" lit={0.4} dimming ruined={0.3} />
      <rect y={560} width={1600} height={340} fill="#120f0e" />
      {[
        [420, 410, 1.2],
        [1180, 390, 1],
        [800, 600, 1.5],
        [250, 470, 0.8],
        [1400, 450, 0.9],
      ].map(([fx, fy, fs], i) => (
        <g key={i} transform={`translate(${fx} ${fy}) scale(${fs})`}>
          <circle r={70} fill="url(#pl-glow)" opacity={0.7} className="pl-flick-soft" style={{ animationDelay: `${i * 0.3}s` }} />
          <path className="pl-candle" style={{ animationDelay: `${i * 0.17}s` }} d="M-26,10 Q-30,-20 -12,-40 Q-14,-18 0,-14 Q-4,-46 14,-66 Q14,-30 28,-22 Q34,-4 26,10z" fill="#f08a3a" opacity={0.9} />
          <path className="pl-candle" d="M-12,10 Q-12,-10 0,-26 Q4,-8 12,-4 Q16,4 12,10z" fill="#ffd08a" />
        </g>
      ))}
      <Bridge y={580} broken fill="#0d0b0a" />
      <rect y={760} width={1600} height={140} fill="#0b0908" filter="url(#pl-rough)" />
      <Lamp x={310} y={780} broken />
      <Rubble x={980} y={780} w={320} seed={5} fill="#0b0908" />
      <Civilian x={520} y={800} s={0.9} hat="scarf" flip />
      <Civilian x={556} y={800} s={0.6} />
    </>
  );
}

function SceneSoldiers() {
  // Perspektif: kaybolma noktası (800, 470)
  return (
    <>
      <linearGradient id="pl-sky-dawn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#24272e" />
        <stop offset="0.6" stopColor="#4d4f55" />
      </linearGradient>
      <rect width={1600} height={900} fill="url(#pl-sky-dawn)" />
      <Skyline seed={77} base={470} minH={60} maxH={170} fill="#3a3b40" lit={0} ruined={0.4} />
      {/* yol */}
      <polygon points="0,900 1600,900 860,470 740,470" fill="#2d2c2d" />
      <polygon points="790,470 810,470 830,900 770,900" fill="#3a3937" opacity={0.6} />
      {/* sol cephe */}
      <g filter="url(#pl-rough)">
        <polygon points="0,90 520,300 520,520 0,900" fill="#1c1a19" />
        <polygon points="520,300 740,400 740,480 520,520" fill="#232120" />
        <polygon points="1600,120 1100,300 1100,520 1600,900" fill="#1a1817" />
        <polygon points="1100,300 860,400 860,480 1100,520" fill="#22201f" />
        {/* yıkık köşe */}
        <polygon points="0,90 160,150 120,210 210,190 260,260 0,230" fill="#3a3637" />
      </g>
      {/* pencere boşlukları (sol cephe, perspektifli) */}
      {[80, 220, 360].map((wx) =>
        [0, 1, 2, 3].map((r) => {
          const top = 90 + wx * 0.404;
          const bot = 900 - wx * 0.73;
          const h = bot - top;
          const y0 = top + h * (0.12 + r * 0.2);
          const y1 = y0 + h * 0.11;
          const k = 0.404 - (0.404 + 0.73) * (0.12 + r * 0.2);
          return (
            <polygon
              key={`w${wx}${r}`}
              points={`${wx},${y0} ${wx + 60},${y0 + 60 * k} ${wx + 60},${y1 + 60 * k} ${wx},${y1}`}
              fill="#0c0b0b"
            />
          );
        }),
      )}
      {/* çatıdaki keskin nişancı */}
      <g transform="translate(1180 300)">
        <rect x={-60} y={-14} width={120} height={14} fill="#141211" />
        <Soldier x={0} y={0} s={0.55} flip aim />
        <circle cx={-34} cy={-61} r={3} fill="#e8f0ff" className="pl-glint" />
      </g>
      {/* duvardaki ilan */}
      <g transform="translate(150 470) skewY(20)">
        <rect width={170} height={110} fill="#b9ad97" opacity={0.85} />
        <text x={85} y={36} textAnchor="middle" className="pl-sign" fontSize={22}>SOKAĞA ÇIKMA</text>
        <text x={85} y={64} textAnchor="middle" className="pl-sign" fontSize={22}>YASAĞI</text>
        <text x={85} y={94} textAnchor="middle" className="pl-sign" fontSize={18}>19.00 – 06.00</text>
      </g>
      {/* kontrol noktası */}
      <g filter="url(#pl-rough)">
        {[0, 1, 2].map((r) =>
          Array.from({ length: 7 - r }, (_, i) => (
            <ellipse key={`${r}${i}`} cx={560 + r * 22 + i * 46} cy={640 - r * 22} rx={26} ry={13} fill="#3d372d" stroke={INK} strokeWidth={2} />
          )),
        )}
        {[0, 1, 2].map((r) =>
          Array.from({ length: 5 - r }, (_, i) => (
            <ellipse key={`b${r}${i}`} cx={890 + r * 22 + i * 46} cy={640 - r * 22} rx={26} ry={13} fill="#3d372d" stroke={INK} strokeWidth={2} />
          )),
        )}
      </g>
      <g className="pl-barrier">
        <rect x={870} y={594} width={240} height={12} fill="#c9c1b3" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={882 + i * 40} y={594} width={20} height={12} fill="#7a2a22" />
        ))}
      </g>
      <rect x={862} y={590} width={14} height={60} fill={INK} />
      <g transform="translate(700 520)">
        <rect x={-4} y={0} width={8} height={70} fill={INK} />
        <rect x={-70} y={-48} width={140} height={50} fill="#8c2b20" stroke={INK} strokeWidth={3} />
        <text x={0} y={-16} textAnchor="middle" className="pl-sign light" fontSize={24}>DUR!</text>
      </g>
      <Soldier x={770} y={620} s={0.7} />
      <Soldier x={1000} y={610} s={0.66} flip />
      {/* yanmış araç */}
      <g transform="translate(1250 690)" filter="url(#pl-rough)">
        <path d="M0,0 L20,-50 L110,-58 L150,-20 L170,0z" fill="#191716" />
        <circle cx={34} cy={4} r={18} fill={INK} />
        <circle cx={140} cy={4} r={18} fill={INK} />
      </g>
      {/* devriye */}
      <g className="pl-patrol">
        <Soldier x={0} y={790} s={1.1} walking delay={0} />
        <Soldier x={-120} y={796} s={1.13} walking delay={0.35} />
        <Soldier x={-240} y={788} s={1.08} walking delay={0.7} />
      </g>
      {/* sarkan kablolar */}
      <path d="M0,160 Q400,260 800,200 T1600,180" stroke={INK} strokeWidth={3} fill="none" />
      <path d="M0,200 Q420,330 760,250" stroke={INK} strokeWidth={2} fill="none" />
    </>
  );
}

function SceneScarcity() {
  // Kuyruk sağdan tankerin musluğuna doğru uzanır; fırın solda, metnin üstünde kalır.
  const queue = [
    { x: 1120, s: 1, hat: 'scarf' as const },
    { x: 1185, s: 0.96, hat: 'cap' as const },
    { x: 1250, s: 1.02, hat: 'none' as const },
    { x: 1300, s: 0.66, hat: 'none' as const },
    { x: 1350, s: 0.98, hat: 'scarf' as const },
    { x: 1415, s: 1.04, hat: 'cap' as const },
    { x: 1480, s: 0.94, hat: 'scarf' as const },
    { x: 1545, s: 1, hat: 'none' as const },
    { x: 1610, s: 0.9, hat: 'scarf' as const },
  ];
  return (
    <>
      <linearGradient id="pl-sky-snow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5d5f63" />
        <stop offset="0.6" stopColor="#8b8a86" />
      </linearGradient>
      <rect width={1600} height={900} fill="url(#pl-sky-snow)" />
      <Skyline seed={51} base={500} minH={80} maxH={220} fill="#6d6b68" lit={0} ruined={0.45} />
      <Skyline seed={63} base={560} minH={120} maxH={320} fill="#46423e" lit={0} ruined={0.35} />
      <rect y={560} width={1600} height={340} fill="#b8b4ac" />
      <rect y={560} width={1600} height={340} fill="url(#pl-fog)" opacity={0.4} />
      {/* kepenkli fırın */}
      <g transform="translate(300 330)" filter="url(#pl-rough)">
        <rect width={300} height={250} fill="#3b3631" />
        <rect x={20} y={70} width={260} height={160} fill="#57514a" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect key={i} x={20} y={78 + i * 20} width={260} height={4} fill="#3b3631" />
        ))}
        <rect x={40} y={20} width={220} height={38} fill="#2a2622" />
      </g>
      <text x={450} y={362} textAnchor="middle" className="pl-sign light" fontSize={24}>FIRIN</text>
      <text x={450} y={480} textAnchor="middle" className="pl-sign paint" fontSize={44} transform="rotate(-4 450 480)">
        EKMEK YOK
      </text>
      {/* varil ateşi */}
      <g transform="translate(560 690)">
        <rect x={-30} y={-60} width={60} height={70} fill="#2a2420" filter="url(#pl-rough)" />
        <circle cx={0} cy={-66} r={46} fill="url(#pl-glow)" className="pl-flick-soft" />
      </g>
      <Civilian x={500} y={770} s={0.98} hat="cap" />
      <Civilian x={625} y={770} s={1} hat="scarf" flip />
      {/* su tankeri */}
      <g transform="translate(660 730)" filter="url(#pl-rough)">
        <rect x={0} y={-150} width={110} height={120} rx={8} fill="#3d3a33" />
        <rect x={12} y={-136} width={60} height={44} fill="#7c7a72" />
        <rect x={110} y={-130} width={250} height={100} rx={46} fill="#4a463e" />
        <rect x={110} y={-36} width={260} height={18} fill="#2c2924" />
        <circle cx={60} cy={-10} r={26} fill={INK} />
        <circle cx={300} cy={-10} r={26} fill={INK} />
        <rect x={360} y={-70} width={40} height={10} fill="#2c2924" />
      </g>
      <text x={895} y={650} textAnchor="middle" className="pl-sign light" fontSize={20}>İÇME SUYU</text>
      <rect x={1056} y={672} width={4} height={14} fill="#dfe8ef" className="pl-drip" />
      <Soldier x={1000} y={790} s={0.95} flip />
      {queue.map((p, i) => (
        <Civilian key={i} x={p.x} y={780 + (i % 2) * 6} s={p.s} hat={p.hat} carry={p.s < 0.8 ? 'none' : 'can'} delay={i * 0.37} flip />
      ))}
      {/* suyunu alıp giden */}
      <g className="pl-leave">
        <Civilian x={0} y={830} s={1.05} hat="scarf" carry="can" walking flip />
      </g>
      <rect y={840} width={1600} height={60} fill="#d8d6d0" opacity={0.6} />
    </>
  );
}

function SceneRadio() {
  return (
    <>
      <rect width={1600} height={900} fill="#120f0d" />
      {/* pencere ve uzak şehir */}
      <g>
        <rect x={180} y={150} width={400} height={300} fill="#2a2522" />
        <rect x={196} y={166} width={368} height={268} fill="#3a302c" />
        <Skyline seed={88} base={400} minH={40} maxH={160} fill="#1a1514" lit={0} ruined={0.5} />
        <rect x={0} y={0} width={196} height={900} fill="#120f0d" />
        <rect x={564} y={0} width={1036} height={900} fill="#120f0d" />
        <rect x={180} y={0} width={420} height={166} fill="#120f0d" />
        <rect x={180} y={434} width={420} height={466} fill="#120f0d" />
        <rect x={376} y={150} width={8} height={300} fill="#2a2522" />
        <rect x={180} y={296} width={400} height={8} fill="#2a2522" />
        {/* tahta çakılmış */}
        <rect x={160} y={220} width={440} height={24} fill="#3b2d22" transform="rotate(-8 380 232)" />
      </g>
      {/* masa */}
      <rect x={0} y={640} width={1600} height={260} fill="#2b1f17" filter="url(#pl-rough)" />
      <rect x={0} y={640} width={1600} height={10} fill="#3d2c20" />
      {/* telsiz */}
      <g transform="translate(560 420)" filter="url(#pl-rough)">
        <rect x={0} y={0} width={360} height={220} rx={14} fill="#3a3129" stroke={INK} strokeWidth={4} />
        <rect x={22} y={24} width={150} height={170} rx={8} fill="#231d18" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={30} y={34 + i * 18} width={134} height={6} fill="#120f0d" />
        ))}
        <rect x={196} y={28} width={140} height={60} rx={6} fill="#c98d45" opacity={0.85} />
        <circle cx={226} cy={150} r={26} fill="#1d1813" stroke="#5b4c3d" strokeWidth={3} />
        <circle cx={300} cy={150} r={26} fill="#1d1813" stroke="#5b4c3d" strokeWidth={3} />
        <line x1={320} y1={0} x2={420} y2={-200} stroke={INK} strokeWidth={5} />
      </g>
      <rect x={760} y={452} width={132} height={52} fill="#f1b96d" opacity={0.25} className="pl-flick-soft" />
      <polyline
        className="pl-wave"
        points={Array.from({ length: 26 }, (_, i) => `${762 + i * 5},${478 + Math.sin(i * 1.3) * (i % 3 === 0 ? 14 : 6)}`).join(' ')}
        fill="none"
        stroke="#2b1a0b"
        strokeWidth={2.5}
      />
      {/* mum */}
      <g transform="translate(1010 640)">
        <rect x={-12} y={-90} width={24} height={90} fill="#d8cdb6" />
        <path d="M0,-118 Q10,-100 0,-92 Q-10,-100 0,-118z" fill="#ffd38a" className="pl-candle" />
        <circle cx={0} cy={-104} r={60} fill="url(#pl-glow)" className="pl-flick-soft" />
      </g>
      {/* kağıtlar, kupa */}
      <rect x={300} y={680} width={200} height={130} fill="#b9ad97" transform="rotate(-6 400 745)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={320} y={700 + i * 20} width={150} height={3} fill="#5b5040" transform="rotate(-6 400 745)" />
      ))}
      <rect x={1180} y={600} width={60} height={70} rx={6} fill="#3f362e" />
      <Civilian x={1420} y={900} s={3.2} hat="scarf" tone="#0a0807" flip />
    </>
  );
}

export function PrologueArt({ id }: { id: PrologueSceneId }) {
  switch (id) {
    case 'before':
      return <SceneBefore />;
    case 'firstNight':
      return <SceneFirstNight />;
    case 'soldiers':
      return <SceneSoldiers />;
    case 'scarcity':
      return <SceneScarcity />;
    case 'radio':
      return <SceneRadio />;
    case 'shelter':
      return null;
  }
}
