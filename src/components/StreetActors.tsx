// Şehir haritasındaki canlı figürler: gerçek ölçekte, hacimsel gölgeli insanlar, askerler ve kamyonlar.
// Hepsi src/streets.ts'deki sokak ağı üzerinde yürür; insanlar her zaman dik durur,
// gittikleri yöne döner, hedefte beklerken çevrelerini kolaçan eder; araçlar sokağın eğimine göre yatar.
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { MAP_SCALE, pathLength, pointAt, type Pt } from '../streets';

// ---------- Tek bir requestAnimationFrame döngüsü ----------

type Tick = (now: number) => void;
const ticks = new Set<Tick>();
let raf = 0;
function loop(now: number) {
  for (const t of ticks) t(now);
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
}
/** Tüm harita figürleri tek kare döngüsünü paylaşır. */
export function subscribeFrame(t: Tick): () => void {
  return subscribe(t);
}
function subscribe(t: Tick): () => void {
  ticks.add(t);
  if (!raf && typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(loop);
  return () => {
    ticks.delete(t);
  };
}

export type MoverMode = 'pingpong' | 'trip';

const pivot = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${x}px ${y}px`,
  transformBox: 'view-box',
});

function shadeHex(hex: string, k: number): string {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/**
 * Konumu bir sokak yolu üzerinde ilerleyen grup.
 * - pingpong: git, bekle, geri gel, bekle
 * - trip: git, hedefte uzun bekle (arama), geri dön, evde bekle
 * orient: 'flip' insanlar için (yalnızca yöne döner), 'tilt' araçlar için (eğime göre yatar).
 */
export function Mover({
  pts,
  speed,
  mode = 'pingpong',
  dwell = 2,
  endDwell,
  phase = 0,
  orient = 'flip',
  badge,
  children,
}: {
  pts: readonly Pt[];
  speed: number;
  mode?: MoverMode;
  /** Başlangıçta bekleme (sn). */
  dwell?: number;
  /** Hedefte bekleme (sn); verilmezse dwell. */
  endDwell?: number;
  /** 0..1 arası döngü kayması: aynı yoldaki figürler üst üste binmesin. */
  phase?: number;
  orient?: 'flip' | 'tilt';
  /** Dönmeyen ek (ör. portre rozeti). */
  badge?: ReactNode;
  children: ReactNode;
}) {
  const outer = useRef<SVGGElement | null>(null);
  const inner = useRef<SVGGElement | null>(null);
  const ptsKey = pts.map((p) => p.join(',')).join(' ');

  useEffect(() => {
    if (pts.length < 2) return;
    const L = pathLength(pts);
    const travel = Math.max(0.5, L / speed);
    const d0 = dwell;
    const d1 = endDwell ?? dwell;
    const period = 2 * travel + d0 + d1;
    const offset = phase * period;
    const start = performance.now();
    return subscribe((now) => {
      const el = outer.current;
      const body = inner.current;
      if (!el || !body) return;
      let t = ((now - start) / 1000 + offset) % period;
      let s: number;
      let dir: 1 | -1 = 1;
      let moving = true;
      let searching = false;
      if (t < travel) s = t / travel;
      else if ((t -= travel) < d1) {
        s = 1;
        moving = false;
        searching = mode === 'trip';
      } else if ((t -= d1) < travel) {
        s = 1 - t / travel;
        dir = -1;
      } else {
        s = 0;
        moving = false;
      }
      const p = pointAt(pts, s);
      el.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      const vx = p.dx * dir;
      const vy = p.dy * dir;
      const flip = vx < 0 ? -1 : 1;
      if (orient === 'tilt') {
        const ang = Math.max(-34, Math.min(34, (Math.atan2(vy, Math.abs(vx) || 0.001) * 180) / Math.PI));
        body.setAttribute('transform', `scale(${flip} 1) rotate(${ang.toFixed(1)})`);
      } else {
        body.setAttribute('transform', `scale(${flip} 1)`);
      }
      body.classList.toggle('is-moving', moving);
      body.classList.toggle('is-searching', searching);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ptsKey, speed, mode, dwell, endDwell, phase, orient]);

  const p0 = pts[0] ?? [0, 0];
  return (
    <g ref={outer} transform={`translate(${p0[0]} ${p0[1]})`}>
      <g ref={inner} className="mover-body is-moving">
        {children}
      </g>
      {badge}
    </g>
  );
}

// ---------- Figürler (ayak ucu 0,0; sağa bakar) ----------

const H = MAP_SCALE.personHeight;

export type MapPersonKind = 'soldier' | 'civilian-m' | 'civilian-f' | 'scout';

/** Gerçek ölçekte, anatomik orantılı ve hacimsel gölgeli yürüyen figür (~1,75 m). */
export function MapPerson({
  kind,
  coat = '#4a4540',
  accent,
  lamp = false,
}: {
  kind: MapPersonKind;
  coat?: string;
  accent?: string;
  lamp?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const k = H / 7.6;
  const female = kind === 'civilian-f';
  const coatDark = shadeHex(coat, -0.38);
  const coatHi = shadeHex(coat, 0.2);
  const coatGradId = `mpc_${uid}`;
  const lampGradId = `mpl_${uid}`;

  return (
    <g className={`mp mp-${kind}`} transform={`scale(${k})`}>
      <defs>
        <linearGradient id={coatGradId} x1="0" y1="0" x2="1" y2="0.15">
          <stop offset="0%" stopColor={coatDark} />
          <stop offset="55%" stopColor={coat} />
          <stop offset="100%" stopColor={coatHi} />
        </linearGradient>
        {lamp && (
          <linearGradient id={lampGradId} x1="0" y1="0.5" x2="1" y2="0.5">
            <stop offset="0%" stopColor="rgba(255, 224, 158, 0.34)" />
            <stop offset="55%" stopColor="rgba(255, 214, 140, 0.12)" />
            <stop offset="100%" stopColor="rgba(255, 214, 140, 0)" />
          </linearGradient>
        )}
      </defs>

      {/* Çift katmanlı zemin temas gölgesi */}
      <ellipse cx="0" cy="0.1" rx="2.5" ry="0.72" fill="rgba(4, 3, 2, 0.36)" />
      <ellipse cx="0" cy="0" rx="1.45" ry="0.38" fill="rgba(4, 3, 2, 0.78)" />

      {lamp && (
        <g className="mp-lamp-group" style={pivot(1.4, -4.6)}>
          <polygon className="mp-lamp" points="1.4,-4.6 18.0,-9.6 18.0,-0.2" fill={`url(#${lampGradId})`} />
          <circle cx="1.5" cy="-4.6" r="0.42" fill="#fff2c8" opacity="0.92" />
        </g>
      )}

      <g className="mp-pose-root" style={pivot(0, -1)}>
        {/* Arka kol (daralan kılıf) */}
        <g className="mp-arm back" style={pivot(-0.25, -5.75)}>
          <path d="M-0.55 -5.85 L0.05 -5.8 L-0.3 -3.75 L-0.78 -3.8 Z" fill={coatDark} />
        </g>

        {/* Anatomik bacaklar ve deri botlar */}
        <g className="mp-leg b" style={pivot(-0.2, -3.55)}>
          <path d="M-0.72 -3.55 L0.22 -3.55 L0.06 -0.45 L-0.58 -0.45 Z" fill="#1a1c20" />
          <path d="M-0.72 -0.62 H0.46 Q0.58 -0.35 0.52 -0.02 H-0.72 Z" fill="#11100f" />
        </g>
        <g className="mp-leg a" style={pivot(0.18, -3.55)}>
          <path d="M-0.25 -3.55 L0.74 -3.55 L0.55 -0.45 L-0.1 -0.45 Z" fill="#2c2f35" />
          <path d="M-0.25 -0.62 H0.95 Q1.06 -0.35 1.0 -0.02 H-0.25 Z" fill="#191614" />
        </g>

        {/* Sırt çantası ve dürülü battaniye */}
        {kind === 'scout' && (
          <g>
            <path d="M-2.2 -6.05 Q-2.2 -6.3 -1.85 -6.3 H-0.75 V-3.45 H-1.95 Q-2.2 -3.45 -2.2 -3.75 Z" fill="#4c3e30" />
            <rect x="-2.12" y="-6.72" width="1.32" height="0.58" rx="0.24" fill="#6b6256" />
          </g>
        )}
        {kind === 'soldier' && (
          <rect x="-1.85" y="-6.05" width="1.12" height="2.1" rx="0.28" fill="#2e3628" />
        )}

        {/* Hacimsel gölgeli manto / parka */}
        {female ? (
          <path d="M-0.96 -6.1 Q0 -6.45 0.96 -6.05 Q1.22 -4.6 1.44 -2.25 L-1.36 -2.25 Q-1.15 -4.5 -0.96 -6.1 Z" fill={`url(#${coatGradId})`} />
        ) : (
          <path d="M-1.1 -6.18 Q0 -6.5 1.04 -6.14 L1.14 -3.2 L-1.12 -3.2 Z" fill={`url(#${coatGradId})`} />
        )}
        {/* Bel ve yaka derinlik gölgesi */}
        <path d="M-0.95 -4.35 H0.98" stroke="rgba(12, 10, 8, 0.36)" strokeWidth="0.26" />
        <path d="M-0.86 -6.2 Q0.08 -5.82 0.96 -6.16" fill="none" stroke={coatDark} strokeWidth="0.48" strokeLinecap="round" />
        {accent && <rect x="-1.02" y="-4.18" width="2.08" height="0.42" fill={accent} opacity="0.85" />}

        {/* Ön kol (daralan kılıf + el) */}
        <g className="mp-arm front" style={pivot(0.24, -5.78)}>
          <path d="M-0.1 -5.85 L0.58 -5.78 L0.88 -3.7 L0.34 -3.62 Z" fill={`url(#${coatGradId})`} />
          <ellipse cx="0.64" cy="-3.5" rx="0.3" ry="0.26" fill="#bfa088" />
        </g>

        {kind === 'soldier' && (
          <g>
            <path d="M-0.45 -4.35 L2.72 -5.42" stroke="#1b1c1e" strokeWidth="0.48" strokeLinecap="round" />
            <path d="M1.1 -4.88 L2.72 -5.42" stroke="#63686f" strokeWidth="0.18" strokeLinecap="round" />
          </g>
        )}

        {/* Anatomik baş ve başlık/miğfer */}
        <ellipse cx="0.12" cy="-7.0" rx="0.72" ry="0.82" fill="#c7a58c" />
        <path d="M-0.42 -7.3 Q-0.55 -6.7 -0.05 -6.28 L0.12 -6.22 Q-0.25 -6.68 -0.18 -7.3 Z" fill="rgba(34, 24, 18, 0.34)" />
        {kind === 'soldier' && (
          <path d="M-0.88 -7.02 C-0.84 -8.28 1.04 -8.28 1.1 -7.02 Z" fill="#323a2c" />
        )}
        {kind === 'scout' && (
          <path d="M-0.86 -6.82 C-0.94 -8.12 0.94 -8.16 1.0 -7.04 L0.54 -7.12 Z" fill="#2d2722" />
        )}
        {kind === 'civilian-m' && (
          <path d="M-0.75 -7.14 C-0.6 -7.95 0.84 -7.95 0.94 -7.22 Z" fill="#2d2621" />
        )}
        {female && (
          <path d="M-0.94 -6.32 C-1.1 -8.04 0.92 -8.2 0.92 -7.12 L0.2 -7.42 L-0.52 -6.24 Z" fill="#3c2b21" />
        )}
      </g>
    </g>
  );
}

/** Üç kişilik devriye: kademeli yürüyüş fazıyla, aralarında ~1,5 m. */
export function MapPatrol({ color, lamp }: { color: string; lamp: boolean }) {
  return (
    <g className="map-patrol">
      <g className="patrol-mate m-rear" transform="translate(-10 0.6)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <g className="patrol-mate m-mid" transform="translate(-5 0.3)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <MapPerson kind="soldier" coat={color} lamp={lamp} />
    </g>
  );
}

/** Brandalı askerî kamyon, ≈8 m (yan-üç çeyrek görünüş, hacimsel gölgeli, dönen tekerlekli). */
export function MapTruck({ lights }: { lights: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const k = MAP_SCALE.truckLength / 28;
  const tarpGradId = `tarp_${uid}`;
  const cabGradId = `cab_${uid}`;
  const headGradId = `hl_${uid}`;

  return (
    <g className="map-truck" transform={`scale(${k})`}>
      <defs>
        <linearGradient id={tarpGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#637058" />
          <stop offset="52%" stopColor="#46523e" />
          <stop offset="100%" stopColor="#2c3427" />
        </linearGradient>
        <linearGradient id={cabGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#525f49" />
          <stop offset="100%" stopColor="#2f3829" />
        </linearGradient>
        {lights && (
          <linearGradient id={headGradId} x1="0" y1="0.5" x2="1" y2="0.5">
            <stop offset="0%" stopColor="rgba(255, 238, 184, 0.34)" />
            <stop offset="60%" stopColor="rgba(255, 224, 152, 0.1)" />
            <stop offset="100%" stopColor="rgba(255, 224, 152, 0)" />
          </linearGradient>
        )}
      </defs>

      <ellipse cx="-1" cy="0.35" rx="15.8" ry="1.95" fill="rgba(4, 3, 2, 0.62)" />
      {lights && <polygon points="13.6,-4.6 37,-10.2 37,0.8" fill={`url(#${headGradId})`} />}

      <g className="map-truck-chassis">
        {/* Kasa ve kıvrımlı branda */}
        <path
          d="M-14 -3 L-14 -9.5 Q-14 -11.2 -12.3 -11.2 L3 -11.2 Q4.1 -11.2 4.1 -9.6 L4.1 -3 Z"
          fill={`url(#${tarpGradId})`}
          stroke="rgba(16, 18, 14, 0.55)"
          strokeWidth="0.38"
        />
        <path d="M-13.2 -10.4 H3.3" stroke="rgba(232, 220, 196, 0.28)" strokeWidth="0.45" />
        <line x1="-9" y1="-10.9" x2="-9" y2="-3.2" stroke="rgba(24, 30, 20, 0.5)" strokeWidth="0.55" />
        <line x1="-4" y1="-10.9" x2="-4" y2="-3.2" stroke="rgba(24, 30, 20, 0.5)" strokeWidth="0.55" />
        <line x1="1" y1="-10.9" x2="1" y2="-3.2" stroke="rgba(24, 30, 20, 0.5)" strokeWidth="0.55" />
        {/* Kabin ve ön cam */}
        <path d="M4.6 -3 L4.6 -8.7 L10.1 -8.7 L13.7 -5.1 L13.7 -3 Z" fill={`url(#${cabGradId})`} stroke="rgba(16, 18, 14, 0.55)" strokeWidth="0.38" />
        <path d="M6 -7.8 L9.7 -7.8 L12.0 -5.4 L6 -5.4 Z" fill="#6f8496" opacity="0.82" />
        <path d="M6.4 -7.5 L8.6 -7.5 L7.2 -5.8 L6.4 -5.8 Z" fill="rgba(220, 232, 242, 0.32)" />
        {/* Şasi */}
        <rect x="-14.6" y="-3.2" width="28.7" height="1.45" rx="0.3" fill="#181b16" />
        <circle cx="13.7" cy="-4.4" r="0.72" fill={lights ? '#fff3c4' : '#9a9a88'} />
        <circle cx="-14.3" cy="-3.8" r="0.46" fill="#c94438" opacity="0.85" />
      </g>
      {[-10.5, -6.5, 9.5].map((x) => (
        <g key={x} transform={`translate(${x} -1.3)`}>
          <g className="map-wheel-spin" style={pivot(0, 0)}>
            <circle r="1.95" fill="#151613" />
            <circle r="0.84" fill="#5e6059" />
            <line x1="-1.3" y1="0" x2="1.3" y2="0" stroke="#363732" strokeWidth="0.4" />
            <line x1="0" y1="-1.3" x2="0" y2="1.3" stroke="#363732" strokeWidth="0.4" />
          </g>
        </g>
      ))}
      <circle className="truck-smoke s1" cx="-15.5" cy="-2.5" r="1.4" fill="rgba(176,182,188,0.4)" />
      <circle className="truck-smoke s2" cx="-18.2" cy="-3.5" r="2.0" fill="rgba(176,182,188,0.24)" />
    </g>
  );
}

/** Kum torbası siperinde iki nöbetçi. */
export function MapSentry({ x, y, color, lamp }: { x: number; y: number; color: string; lamp: boolean }) {
  return (
    <g className="map-sentry" transform={`translate(${x} ${y})`}>
      {lamp && <polygon className="sentry-searchlight" points="1,-6 30,-15 30,2" fill="rgba(255,232,168,0.14)" />}
      <g transform="translate(-2 0)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <g transform="translate(3 0.5) scale(-1 1)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      {/* Katmanlı kum torbası siperi */}
      <ellipse cx="0.6" cy="1.2" rx="7.2" ry="1.1" fill="rgba(4, 3, 2, 0.5)" />
      <path d="M-6 1 Q-6 -2 -3 -2.2 L5 -2.2 Q7.5 -2 7.5 1 Z" fill="#6d614e" stroke="rgba(28, 23, 17, 0.55)" strokeWidth="0.35" />
      <path d="M-4.5 -1.8 Q-4.5 -3.6 -2 -3.6 L4 -3.6 Q6 -3.6 6 -1.8 Z" fill="#82755f" stroke="rgba(28, 23, 17, 0.55)" strokeWidth="0.35" />
      <line x1="-1.2" y1="-3.4" x2="-1.2" y2="-1.8" stroke="rgba(28, 23, 17, 0.45)" strokeWidth="0.32" />
      <line x1="2.2" y1="-3.4" x2="2.2" y2="-1.8" stroke="rgba(28, 23, 17, 0.45)" strokeWidth="0.32" />
    </g>
  );
}

/** Siper alıp karşılıklı ateş eden iki küçük grup (aralarında ~10 m). */
export function MapSkirmish({
  x,
  y,
  attackerColor,
  defenderColor,
}: {
  x: number;
  y: number;
  attackerColor: string;
  defenderColor: string;
}) {
  return (
    <g className="street-skirmish" transform={`translate(${x} ${y})`}>
      <g transform="translate(-18 2)">
        <MapPerson kind="soldier" coat={attackerColor} />
        <g transform="translate(-3.5 0.4)">
          <MapPerson kind="soldier" coat={attackerColor} />
        </g>
        <path d="M-2 1 L4 1 L4 -1.6 Q1 -2.6 -2 -1.6 Z" fill="#6b5e4c" />
        <polygon className="skirmish-muzzle m-left" points="2.8,-5.3 6.4,-6.5 5.2,-5.2 6.8,-4.1" fill="#ffc45c" />
      </g>
      <g transform="translate(18 -2) scale(-1 1)">
        <MapPerson kind="soldier" coat={defenderColor} />
        <path d="M-2 1 L4 1 L4 -1.6 Q1 -2.6 -2 -1.6 Z" fill="#6b5e4c" />
        <polygon className="skirmish-muzzle m-right" points="2.8,-5.3 6.4,-6.5 5.2,-5.2 6.8,-4.1" fill="#ff9848" />
      </g>
      <line className="skirmish-tracer t-a" x1="-12" y1="-3" x2="10" y2="-7" stroke="#ffd886" strokeWidth="0.65" strokeLinecap="round" />
      <line className="skirmish-tracer t-b" x1="12" y1="-6" x2="-10" y2="-2" stroke="#ff7e4a" strokeWidth="0.65" strokeLinecap="round" />
    </g>
  );
}

/** Keşifçinin başının üstünde, kim olduğunu gösteren küçük portre rozeti (harita ölçeğinin dışında, arayüz öğesi). */
export function ScoutBadge({ href, stroke, clipId }: { href: string; stroke: string; clipId: string }) {
  return (
    <g className="scout-badge" transform="translate(0 -17.5)">
      <line x1="0" y1="6.6" x2="0" y2="9.8" stroke={stroke} strokeWidth="0.9" />
      <circle r="7.4" fill="rgba(10, 12, 16, 0.72)" />
      <circle r="6.6" fill="#14161a" stroke={stroke} strokeWidth="1.3" />
      <image href={href} x={-6} y={-6} width={12} height={12} clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" />
    </g>
  );
}
