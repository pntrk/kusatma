// Şehir haritasındaki canlı figürler: gerçek ölçekte insanlar, askerler ve kamyonlar.
// Hepsi src/streets.ts'deki sokak ağı üzerinde yürür; insanlar her zaman dik durur,
// gittikleri yöne döner, hedefte beklerken çevrelerini kolaçan eder; araçlar sokağın eğimine göre yatar.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { MAP_SCALE, pathLength, pointAt, type Pt } from '../streets';

// ---------- Tek bir requestAnimationFrame döngüsü ----------

type Tick = (now: number) => void;
const ticks = new Set<Tick>();
let raf = 0;
function loop(now: number) {
  for (const t of ticks) t(now);
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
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

/** Gerçek ölçekte yürüyen karakalem insan silueti (yaklaşık 1,75 m). */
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
  const k = H / 7.5;
  const female = kind === 'civilian-f';
  return (
    <g className={`mp mp-${kind}`} transform={`scale(${k})`}>
      <ellipse cx="0" cy="0" rx="2.35" ry="0.68" fill="rgba(0,0,0,0.62)" />
      {lamp && (
        <g className="mp-lamp-group" style={pivot(1.5, -4.6)}>
          <polygon className="mp-lamp" points="1.5,-4.6 17.5,-9.2 17.5,-0.4" fill="rgba(255,222,152,0.24)" />
          <polygon points="1.5,-4.6 9.5,-6.9 9.5,-2.3" fill="rgba(255,238,186,0.18)" />
          <circle cx="1.6" cy="-4.6" r="0.48" fill="#fff3c4" />
        </g>
      )}

      <g className="mp-pose-root" style={pivot(0, -1)}>
        {/* Arka kol */}
        <g className="mp-arm back" style={pivot(-0.2, -5.8)}>
          <line x1="-0.2" y1="-5.8" x2="-0.6" y2="-3.8" stroke="#1b1918" strokeWidth="0.72" strokeLinecap="round" />
        </g>

        {/* Bacaklar ve botlar: kalçadan döner */}
        <g className="mp-leg b" style={pivot(-0.15, -3.5)}>
          <line x1="-0.15" y1="-3.5" x2="-0.25" y2="-0.45" stroke="#18191c" strokeWidth="0.95" strokeLinecap="round" />
          <path d="M-0.75 -0.65 H0.55 V-0.05 H-0.75 Z" fill="#101113" />
        </g>
        <g className="mp-leg a" style={pivot(0.15, -3.5)}>
          <line x1="0.15" y1="-3.5" x2="0.2" y2="-0.45" stroke="#282a2e" strokeWidth="0.98" strokeLinecap="round" />
          <path d="M-0.35 -0.65 H1.0 V-0.05 H-0.35 Z" fill="#151619" />
        </g>

        {/* Sırt çantası ve dürülü battaniye */}
        {kind === 'scout' && (
          <g>
            <rect x="-2.15" y="-6.15" width="1.5" height="2.75" rx="0.42" fill="#463728" stroke="#12100e" strokeWidth="0.28" />
            <rect x="-2.05" y="-6.65" width="1.35" height="0.62" rx="0.25" fill="#635a4f" />
          </g>
        )}
        {kind === 'soldier' && (
          <rect x="-1.85" y="-6.05" width="1.15" height="2.15" rx="0.32" fill="#2c3326" stroke="#11130f" strokeWidth="0.26" />
        )}

        {/* Gövde / manto + karakalem kontur + kehribar ön kenar ışığı */}
        {female ? (
          <path d="M-0.95 -6.15 Q0 -6.45 0.95 -6.1 L1.48 -2.35 L-1.42 -2.35 Z" fill={coat} stroke="#12100e" strokeWidth="0.3" />
        ) : (
          <path d="M-1.08 -6.22 Q0 -6.5 1.05 -6.18 L1.16 -3.25 L-1.15 -3.25 Z" fill={coat} stroke="#12100e" strokeWidth="0.3" />
        )}
        <path
          d={female ? 'M0.9 -6.05 L1.38 -2.45' : 'M0.98 -6.12 L1.08 -3.35'}
          stroke="rgba(232, 168, 102, 0.65)"
          strokeWidth="0.26"
          strokeLinecap="round"
        />
        {/* Boyun atkısı / yaka */}
        <path d="M-0.9 -6.25 Q0.1 -5.85 1.0 -6.2" fill="none" stroke="#23201d" strokeWidth="0.55" strokeLinecap="round" />
        {accent && <rect x="-1.05" y="-4.15" width="2.15" height="0.48" fill={accent} />}

        {/* Ön kol */}
        <g className="mp-arm front" style={pivot(0.25, -5.8)}>
          <line x1="0.25" y1="-5.8" x2="0.65" y2="-3.65" stroke={coat} strokeWidth="0.82" strokeLinecap="round" />
          <circle cx="0.7" cy="-3.55" r="0.32" fill="#bfa288" />
        </g>

        {kind === 'soldier' && (
          <g>
            <line x1="-0.45" y1="-4.35" x2="2.75" y2="-5.45" stroke="#121314" strokeWidth="0.52" strokeLinecap="round" />
            <line x1="1.1" y1="-4.9" x2="2.75" y2="-5.45" stroke="#52565c" strokeWidth="0.22" strokeLinecap="round" />
          </g>
        )}

        {/* Baş, başlık / miğfer ve kenar ışığı */}
        <circle cx="0.12" cy="-6.98" r="0.8" fill="#c9ab8e" stroke="#141210" strokeWidth="0.24" />
        {kind === 'soldier' && (
          <path d="M-0.9 -7.0 C-0.85 -8.3 1.06 -8.3 1.12 -7.0 Z" fill="#2c3327" stroke="#11140f" strokeWidth="0.25" />
        )}
        {kind === 'scout' && (
          <path d="M-0.88 -6.78 C-0.95 -8.12 0.95 -8.18 1.02 -7.02 L0.55 -7.12 Z" fill="#292420" stroke="#12100e" strokeWidth="0.24" />
        )}
        {kind === 'civilian-m' && (
          <path d="M-0.78 -7.12 C-0.62 -7.96 0.85 -7.96 0.96 -7.2 Z" fill="#2b2621" />
        )}
        {female && (
          <path d="M-0.98 -6.28 C-1.15 -8.05 0.94 -8.22 0.94 -7.1 L0.2 -7.42 L-0.55 -6.2 Z" fill="#3a2a20" />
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

/** Brandalı askerî kamyon, ≈8 m (yan-üç çeyrek görünüş, dönen tekerlekli). */
export function MapTruck({ lights }: { lights: boolean }) {
  const k = MAP_SCALE.truckLength / 28;
  return (
    <g className="map-truck" transform={`scale(${k})`}>
      <ellipse cx="-1" cy="0.3" rx="15.4" ry="1.75" fill="rgba(0,0,0,0.56)" />
      {lights && (
        <g>
          <polygon points="13.6,-4.6 36,-9.8 36,0.6" fill="rgba(255,232,166,0.22)" />
          <polygon points="13.6,-4.6 24,-7.0 24,-2.0" fill="rgba(255,244,204,0.2)" />
        </g>
      )}
      <g className="map-truck-chassis">
        {/* Kasa ve branda */}
        <path
          d="M-14 -3 L-14 -9.5 Q-14 -11.2 -12.3 -11.2 L3 -11.2 Q4.1 -11.2 4.1 -9.6 L4.1 -3 Z"
          fill="#4b5843"
          stroke="#181c16"
          strokeWidth="0.65"
        />
        <path d="M-13.4 -10.4 H3.4" stroke="rgba(232, 214, 182, 0.32)" strokeWidth="0.5" />
        <line x1="-9" y1="-10.9" x2="-9" y2="-3.2" stroke="#354030" strokeWidth="0.55" />
        <line x1="-4" y1="-10.9" x2="-4" y2="-3.2" stroke="#354030" strokeWidth="0.55" />
        <line x1="1" y1="-10.9" x2="1" y2="-3.2" stroke="#354030" strokeWidth="0.55" />
        {/* Kabin */}
        <path d="M4.6 -3 L4.6 -8.7 L10.1 -8.7 L13.7 -5.1 L13.7 -3 Z" fill="#3e4938" stroke="#181c16" strokeWidth="0.65" />
        <path d="M6 -7.8 L9.7 -7.8 L12.1 -5.3 L6 -5.3 Z" fill="#92acc0" opacity="0.8" />
        <line x1="12.2" y1="-5.2" x2="13.6" y2="-4.9" stroke="rgba(240, 190, 120, 0.55)" strokeWidth="0.4" />
        {/* Şasi */}
        <rect x="-14.6" y="-3.2" width="28.7" height="1.45" rx="0.3" fill="#1a1d18" />
        <circle cx="13.7" cy="-4.4" r="0.78" fill={lights ? '#fff3c0' : '#9a9a88'} />
        <circle cx="-14.3" cy="-3.8" r="0.48" fill="#c94438" opacity="0.85" />
      </g>
      {[-10.5, -6.5, 9.5].map((x) => (
        <g key={x} transform={`translate(${x} -1.3)`}>
          <g className="map-wheel-spin" style={pivot(0, 0)}>
            <circle r="1.95" fill="#151613" stroke="#0b0c0a" strokeWidth="0.3" />
            <circle r="0.82" fill="#5e6059" />
            <line x1="-1.3" y1="0" x2="1.3" y2="0" stroke="#363732" strokeWidth="0.42" />
            <line x1="0" y1="-1.3" x2="0" y2="1.3" stroke="#363732" strokeWidth="0.42" />
          </g>
        </g>
      ))}
      <circle className="truck-smoke s1" cx="-15.5" cy="-2.5" r="1.45" fill="rgba(176,182,188,0.48)" />
      <circle className="truck-smoke s2" cx="-18.2" cy="-3.5" r="2.1" fill="rgba(176,182,188,0.3)" />
    </g>
  );
}

/** Kum torbası siperinde iki nöbetçi. */
export function MapSentry({ x, y, color, lamp }: { x: number; y: number; color: string; lamp: boolean }) {
  return (
    <g className="map-sentry" transform={`translate(${x} ${y})`}>
      {lamp && <polygon className="sentry-searchlight" points="1,-6 30,-15 30,2" fill="rgba(255,232,168,0.18)" />}
      <g transform="translate(-2 0)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <g transform="translate(3 0.5) scale(-1 1)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      {/* Siper önde kalır */}
      <path d="M-6 1 Q-6 -2 -3 -2.2 L5 -2.2 Q7.5 -2 7.5 1 Z" fill="#7c6e58" stroke="#2a241b" strokeWidth="0.5" />
      <path d="M-4.5 -1.8 Q-4.5 -3.6 -2 -3.6 L4 -3.6 Q6 -3.6 6 -1.8 Z" fill="#8c7d65" stroke="#2a241b" strokeWidth="0.5" />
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
