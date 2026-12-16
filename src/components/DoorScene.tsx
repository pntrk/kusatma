// Kapıya gelen kişi: sokaktan yürüyüp sığınağın kapısına gelir, kapıyı çalar, bekler.
// Kapı ziyaretçisi penceresinde ve sığınma isteyen yeni gelen kartında oynar.
import type { Character } from '@kusatma/rules';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getMotion } from '../scene/motion';
import { play } from '../sound';
import type { ActorPose } from './LivingActors';
import { SurvivorActorFigure } from './SurvivorFigure';

const WALK_MS = 2600;
const KNOCK_MS = 1700;

// Sahne çizimi 600×220 birim. Gerçek oran: kapı 2,05 m = 134 birim, insan 1,75 m ≈ 114 birim.
// Figür bu birimlerle çizilir; ekran genişliği ne olursa olsun kapıyla oranı sabit kalır.
const VB_W = 600;
const VB_H = 220;
const GROUND_Y = 200;
const PERSON_UNITS = 114;
/** 3B tuval, insanın üstünde baş payı bırakır (×1,18) ve 0,61 en-boy oranlıdır. */
const CANVAS_H = PERSON_UNITS * 1.18;
const CANVAS_W = CANVAS_H * 0.61;
const START_X = 40;
/** Kapının hemen solu: el kapıya uzanır. */
const DOOR_AT = 392;

export function doorScenePose(t: number, hurt: boolean, startX = START_X): { x: number; pose: ActorPose } {
  void hurt;
  if (t < WALK_MS) {
    const k = t / WALK_MS;
    const eased = 1 - (1 - k) * (1 - k);
    return { x: startX + (DOOR_AT - startX) * eased, pose: 'walk' };
  }
  if (t < WALK_MS + KNOCK_MS) return { x: DOOR_AT, pose: 'knock' };
  return { x: DOOR_AT, pose: 'guard' };
}

export function DoorScene({
  character,
  hurt = false,
  dusk = false,
  label,
}: {
  character: Character;
  hurt?: boolean;
  /** Akşam ışığı (yoksa gündüz kapalı hava). */
  dusk?: boolean;
  label?: string;
}) {
  const [t, setT] = useState(0);
  const knocked = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  // Çizimin ekrandaki ölçeği ve kayması ("xMaxYMax meet" ile aynı hesap): kapı ve insan hiç kırpılmaz,
  // geniş ekranda soldaki boşluk sokağın devamıdır
  const [fit, setFit] = useState({ s: 1, ox: 0, oy: 0, h: VB_H });
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      const h = e?.contentRect.height ?? 0;
      if (w <= 0 || h <= 0) return;
      const s = Math.min(w / VB_W, h / VB_H);
      setFit({ s, ox: w - VB_W * s, oy: h - VB_H * s, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    // Sahne içeriktir: yalnız oyuncu hareketi tamamen kapattıysa doğrudan son kare
    if (getMotion() === 'off') {
      setT(WALK_MS + KNOCK_MS + 1);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const loop = () => {
      const el = performance.now() - start;
      setT(el);
      if (!knocked.current && el > WALK_MS + 150) {
        knocked.current = true;
        play('knock');
      }
      if (el < WALK_MS + KNOCK_MS + 200) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  // Geniş ekranda sokağın en solundan yürüyerek gelir
  const startX = Math.min(START_X, -fit.ox / fit.s + 20);
  const { x, pose } = doorScenePose(t, hurt, startX);
  const knocking = pose === 'knock';

  return (
    <div
      ref={boxRef}
      className={`door-scene ${dusk ? 'is-dusk' : ''} ${knocking ? 'is-knocking' : ''}`}
      aria-label={label ?? `${character.name} kapıda`}
      style={
        {
          '--ds-cw': `${CANVAS_W * fit.s}px`,
          '--ds-ch': `${CANVAS_H * fit.s}px`,
        } as CSSProperties
      }
    >
      <svg className="door-scene-bg" viewBox="0 0 600 220" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
        <defs>
          <linearGradient id="dsSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={dusk ? '#1a1220' : '#232a33'} />
            <stop offset="100%" stopColor={dusk ? '#3a2418' : '#3a3d40'} />
          </linearGradient>
          <pattern id="dsBrick" width="34" height="16" patternUnits="userSpaceOnUse">
            <rect width="34" height="16" fill="#3e2c22" />
            <path d="M0 0.5H34M0 8.5H34M8 0V8M25 8V16" stroke="#271a12" strokeWidth="1.5" />
          </pattern>
          <radialGradient id="dsLamp">
            <stop offset="0%" stopColor="rgba(255,179,71,0.55)" />
            <stop offset="100%" stopColor="rgba(255,179,71,0)" />
          </radialGradient>
        </defs>
        <rect width="600" height="220" fill="url(#dsSky)" />
        {/* karşı binaların silueti */}
        <path d="M0 120 L40 120 L40 70 L90 70 L90 100 L140 100 L140 50 L170 40 L200 50 L200 120 L260 120 L260 85 L300 85 L300 130 L0 130Z" fill="#15171b" />
        {/* sığınağın bulunduğu bina cephesi */}
        <rect x="300" y="20" width="300" height="180" fill="url(#dsBrick)" />
        <rect x="300" y="20" width="300" height="180" fill="rgba(0,0,0,0.25)" />
        <rect x="330" y="40" width="44" height="54" fill="#0d1218" stroke="#241a12" strokeWidth="4" />
        <path d="M330 40 l18 26 l-8 8 l16 20" stroke="rgba(160,190,220,0.3)" fill="none" />
        <rect x="326" y="58" width="52" height="6" fill="#4a3826" transform="rotate(-7 352 61)" />
        {/* bodrum kapısı ve basamaklar */}
        {/* kapı: 2,05 m (134 birim), en 0,9 m */}
        <rect x="396" y="62" width="66" height="138" fill="#120e0b" />
        <rect className="door-scene-leaf" x="400" y="66" width="58" height="134" fill="#4a3624" stroke="#6b4f36" strokeWidth="2" />
        <rect x="405" y="74" width="48" height="50" fill="none" stroke="#5b432d" strokeWidth="1.5" />
        <rect x="405" y="134" width="48" height="58" fill="none" stroke="#5b432d" strokeWidth="1.5" />
        <circle cx="450" cy="138" r="3" fill="#c09a52" />
        <path d="M380 200 h96 M384 192 h88" stroke="#2c2a27" strokeWidth="6" />
        {/* kapı lambası */}
        <ellipse className="door-scene-glow" cx="429" cy="58" rx="120" ry="80" fill="url(#dsLamp)" />
        <rect x="423" y="46" width="12" height="9" rx="2" fill="#ffd28a" className="door-scene-lamp" />
        {/* kum torbaları */}
        <g fill="#6d6048" stroke="#857555" strokeWidth="1">
          <ellipse cx="510" cy="196" rx="30" ry="9" />
          <ellipse cx="560" cy="196" rx="30" ry="9" />
          <ellipse cx="535" cy="184" rx="30" ry="9" />
        </g>
        {/* kaldırım ve su birikintisi */}
        <rect y="198" width="600" height="22" fill="#1b1c1e" />
        <ellipse cx="200" cy="208" rx="70" ry="5" fill="rgba(140,170,200,0.12)" />
        <ellipse cx="427" cy="208" rx="40" ry="4" fill="rgba(255,179,71,0.18)" />
      </svg>
      <div className="door-scene-rain" aria-hidden="true" />
      <div
        className="door-scene-actor"
        style={{ left: `${fit.ox + x * fit.s}px`, bottom: `${fit.h - (fit.oy + GROUND_Y * fit.s)}px` }}
      >
        <SurvivorActorFigure character={character} pose={pose} gait={hurt ? 'limp' : 'normal'} winter={false} indoorCalm={false} />
      </div>
      {knocking && (
        <span
          className="door-scene-knock"
          style={{ left: `${fit.ox + 466 * fit.s}px`, top: `${fit.oy + 90 * fit.s}px` }}
          aria-hidden="true"
        >
          tak tak
        </span>
      )}
    </div>
  );
}
