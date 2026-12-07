// Şehir haritasındaki canlı figürler: gerçek ölçekte insanlar, askerler ve kamyonlar.
// Hepsi src/streets.ts'deki sokak ağı üzerinde yürür; insanlar her zaman dik durur ve
// gittikleri yöne döner, araçlar sokağın eğimine göre hafifçe yatar.
import { useEffect, useRef, type ReactNode } from 'react';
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
      if (t < travel) s = t / travel;
      else if ((t -= travel) < d1) {
        s = 1;
        moving = false;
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
    });
    // ptsKey yolu temsil eder; dizi kimliği her çizimde değişebilir.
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

/** Gerçek ölçekte yürüyen insan (yaklaşık 1,75 m). */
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
      <ellipse cx="0" cy="0" rx="2.2" ry="0.6" fill="rgba(0,0,0,0.55)" />
      {lamp && <polygon className="mp-lamp" points="1.6,-4.6 16,-8.5 16,-0.8" fill="rgba(255,226,160,0.22)" />}
      {/* bacaklar: kalçadan döner */}
      <g className="mp-leg a">
        <line x1="0" y1="-3.5" x2="0" y2="-0.2" stroke="#1d1f22" strokeWidth="0.9" strokeLinecap="round" />
      </g>
      <g className="mp-leg b">
        <line x1="0" y1="-3.5" x2="0" y2="-0.2" stroke="#2a2c30" strokeWidth="0.9" strokeLinecap="round" />
      </g>
      {kind === 'scout' && <rect x="-2" y="-6.1" width="1.4" height="2.6" rx="0.4" fill="#4b3c2c" />}
      {kind === 'soldier' && <rect x="-1.7" y="-6" width="1" height="2" rx="0.3" fill="#2f3529" />}
      {/* gövde: kadın figürde etek boyu manto, erkekte kısa ceket */}
      {female ? (
        <path d="M-0.9 -6.1 L0.9 -6.1 L1.4 -2.4 L-1.4 -2.4 Z" fill={coat} />
      ) : (
        <path d="M-1 -6.2 L1 -6.2 L1.1 -3.3 L-1.1 -3.3 Z" fill={coat} />
      )}
      {accent && <rect x="-1" y="-4.1" width="2.1" height="0.45" fill={accent} />}
      {/* kol */}
      <g className="mp-arm">
        <line x1="0.2" y1="-5.8" x2="0.5" y2="-3.7" stroke={coat} strokeWidth="0.75" strokeLinecap="round" />
      </g>
      {kind === 'soldier' && (
        <line x1="-0.4" y1="-4.4" x2="2.6" y2="-5.4" stroke="#121314" strokeWidth="0.45" strokeLinecap="round" />
      )}
      {/* baş */}
      <circle cx="0.1" cy="-6.95" r="0.78" fill="#c9a98c" />
      {kind === 'soldier' && <path d="M-0.85 -7 C-0.8 -8.2 1 -8.2 1.05 -7 Z" fill="#2c3327" />}
      {kind === 'scout' && <path d="M-0.8 -6.8 C-0.9 -8 0.9 -8.1 0.95 -7 L0.6 -7.1 Z" fill="#2a2522" />}
      {kind === 'civilian-m' && <path d="M-0.75 -7.1 C-0.6 -7.9 0.8 -7.9 0.9 -7.2 Z" fill="#2b2621" />}
      {female && <path d="M-0.95 -6.3 C-1.1 -8 0.9 -8.2 0.9 -7.1 L0.2 -7.4 L-0.5 -6.2 Z" fill="#3a2a20" />}
    </g>
  );
}

/** Üç kişilik devriye: tek sıra, aralarında ~1,5 m. */
export function MapPatrol({ color, lamp }: { color: string; lamp: boolean }) {
  return (
    <g className="map-patrol">
      <g transform="translate(-10 0.6)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <g transform="translate(-5 0.3)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <MapPerson kind="soldier" coat={color} lamp={lamp} />
    </g>
  );
}

/** Brandalı askerî kamyon, ≈8 m (yan-üç çeyrek görünüş). */
export function MapTruck({ lights }: { lights: boolean }) {
  const k = MAP_SCALE.truckLength / 28;
  return (
    <g className="map-truck" transform={`scale(${k})`}>
      <ellipse cx="-1" cy="0.2" rx="15" ry="1.6" fill="rgba(0,0,0,0.5)" />
      {lights && <polygon points="13.5,-4.8 34,-9 34,0" fill="rgba(255,234,170,0.2)" />}
      {/* kasa ve branda */}
      <path d="M-14 -3 L-14 -9.4 Q-14 -11 -12.4 -11 L3 -11 Q4 -11 4 -9.6 L4 -3 Z" fill="#4d5a45" stroke="#1b2019" strokeWidth="0.6" />
      <line x1="-9" y1="-10.8" x2="-9" y2="-3.2" stroke="#3a4535" strokeWidth="0.5" />
      <line x1="-4" y1="-10.8" x2="-4" y2="-3.2" stroke="#3a4535" strokeWidth="0.5" />
      <line x1="1" y1="-10.8" x2="1" y2="-3.2" stroke="#3a4535" strokeWidth="0.5" />
      {/* kabin */}
      <path d="M4.6 -3 L4.6 -8.6 L10 -8.6 L13.6 -5 L13.6 -3 Z" fill="#3f4a39" stroke="#1b2019" strokeWidth="0.6" />
      <path d="M6 -7.7 L9.6 -7.7 L12 -5.3 L6 -5.3 Z" fill="#8aa3b0" opacity="0.75" />
      {/* şasi ve tekerlekler */}
      <rect x="-14.5" y="-3.2" width="28.5" height="1.4" fill="#1d201b" />
      {[-10.5, -6.5, 9.5].map((x) => (
        <g key={x} className="map-wheel" transform={`translate(${x} -1.3)`}>
          <circle r="1.9" fill="#161714" />
          <circle r="0.75" fill="#5d5f58" />
          <line x1="-1.2" y1="0" x2="1.2" y2="0" stroke="#3b3c37" strokeWidth="0.4" />
        </g>
      ))}
      <circle cx="13.6" cy="-4.4" r="0.7" fill={lights ? '#fff1b8' : '#9a9a88'} />
      <circle className="truck-smoke s1" cx="-15.5" cy="-2.5" r="1.4" fill="rgba(170,176,182,0.45)" />
      <circle className="truck-smoke s2" cx="-18" cy="-3.4" r="2" fill="rgba(170,176,182,0.28)" />
    </g>
  );
}

/** Kum torbası siperinde iki nöbetçi. */
export function MapSentry({ x, y, color, lamp }: { x: number; y: number; color: string; lamp: boolean }) {
  return (
    <g className="map-sentry" transform={`translate(${x} ${y})`}>
      {lamp && <polygon className="sentry-searchlight" points="1,-6 30,-15 30,2" fill="rgba(255,232,168,0.16)" />}
      <g transform="translate(-2 0)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      <g transform="translate(3 0.5) scale(-1 1)">
        <MapPerson kind="soldier" coat={color} />
      </g>
      {/* siper önde kalır */}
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
        <polygon className="skirmish-muzzle m-left" points="2.8,-5.3 6,-6.4 5,-5.2 6.4,-4.2" fill="#ffbe55" />
      </g>
      <g transform="translate(18 -2) scale(-1 1)">
        <MapPerson kind="soldier" coat={defenderColor} />
        <path d="M-2 1 L4 1 L4 -1.6 Q1 -2.6 -2 -1.6 Z" fill="#6b5e4c" />
        <polygon className="skirmish-muzzle m-right" points="2.8,-5.3 6,-6.4 5,-5.2 6.4,-4.2" fill="#ff9442" />
      </g>
      <line className="skirmish-tracer t-a" x1="-12" y1="-3" x2="10" y2="-7" stroke="#ffd27d" strokeWidth="0.6" strokeLinecap="round" />
      <line className="skirmish-tracer t-b" x1="12" y1="-6" x2="-10" y2="-2" stroke="#ff7a45" strokeWidth="0.6" strokeLinecap="round" />
    </g>
  );
}

/** Keşifçinin başının üstünde, kim olduğunu gösteren küçük portre rozeti (harita ölçeğinin dışında, arayüz öğesi). */
export function ScoutBadge({ href, stroke, clipId }: { href: string; stroke: string; clipId: string }) {
  return (
    <g className="scout-badge" transform="translate(0 -17)">
      <line x1="0" y1="6.5" x2="0" y2="9.5" stroke={stroke} strokeWidth="0.8" />
      <circle r="6.6" fill="#14161a" stroke={stroke} strokeWidth="1.2" />
      <image href={href} x={-6} y={-6} width={12} height={12} clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" />
    </g>
  );
}
