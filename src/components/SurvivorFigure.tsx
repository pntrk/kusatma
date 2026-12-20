// Sığınaktaki tam boy karakter figürü: gerçekçi insan anatomisi (~1:7.2 oran),
// kontursuz hacimsel ışık-gölge (chiaroscuro) gradyanları, doğal mat kıyafet/ten paleti,
// katmanlı kumaş kıvrımları ve zemine oturan çift katmanlı temas gölgesi.
// Tüm eklem sınıfları ve pivot noktaları (kalça → diz → bilek, omuz → dirsek → el, bel → boyun)
// yürüyüş, tırmanma, çalışma ve nefes animasyonlarıyla tam uyumludur.
import { ARCHETYPES, type ArchetypeId, type Character } from '@kusatma/rules';
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { engineModule, loadEngine, markEngineFailed, useEngineStatus, useFigureMode } from '../figure3d/settings';
import type { FigureHandle } from '../figure3d/engine';
import { basePose } from '../figure3d/pose';
import type { ActorGait, ActorPose } from './LivingActors';

type HairStyle =
  | 'bunLow'
  | 'bunGrey'
  | 'tiedBack'
  | 'wavyShoulder'
  | 'bobMessy'
  | 'short'
  | 'crew'
  | 'flatcap'
  | 'whiteReceding';

type TopKind =
  | 'labcoat'
  | 'workJacket'
  | 'cardigan'
  | 'fieldJacket'
  | 'parka'
  | 'overcoat'
  | 'puffer'
  | 'hoodie';

type Extra =
  | 'stethoscope'
  | 'apron'
  | 'glasses'
  | 'headlamp'
  | 'scarf'
  | 'plaidScarf'
  | 'pressBadge'
  | 'radio'
  | 'satchel'
  | 'backpack'
  | 'cane'
  | 'epaulette'
  | 'sleevePatch'
  | 'sportStripes';

type FaceMood = 'pained' | 'exhausted' | 'grim' | 'alert' | 'calm';

export interface FigureLook {
  sex: 'f' | 'm';
  /** Omuz ve gövde yapılılık çarpanı (1 = ortalama). */
  build: number;
  /** Yaşlılıkta hafif öne eğiklik ve belirgin yüz çizgileri. */
  old?: boolean;
  /** Doğal, loş ışıkta solgunlaştırılmış gerçekçi ten tonu */
  skin: string;
  /** Saç tonu */
  hair: string;
  hairStyle: HairStyle;
  beard?: 'stubble' | 'full';
  beardColor?: string;
  /** Yüz karakter izi */
  faceMark?: 'soot' | 'grease' | 'browScar' | 'wrinkles' | 'youth';
  top: TopKind;
  topColor: string;
  /** Ceketin etek boyu (y). */
  hem: number;
  /** Ceketin önü açık mı (içerideki giysi görünür). */
  open?: boolean;
  under: string;
  pants: string;
  shoes: string;
  extras: Extra[];
}

/**
 * Gerçekçi, yıpranmış savaş sonrası giysi kumaşları ve doğal mat ten tonları.
 * Aşırı doygunluk olmadan yün, kanvas, kot, deri ve keten malzeme ayrımı sağlar.
 */
export const FIGURE_LOOKS: Record<ArchetypeId, FigureLook> = {
  doctor: {
    sex: 'f',
    build: 0.92,
    skin: '#c4a48d',
    hair: '#241d19',
    hairStyle: 'bunLow',
    faceMark: 'soot',
    top: 'labcoat',
    topColor: '#a69f92',
    hem: 81,
    open: true,
    under: '#2a2d31',
    pants: '#2f3339',
    shoes: '#1e1916',
    extras: ['stethoscope'],
  },
  mechanic: {
    sex: 'm',
    build: 1.1,
    skin: '#b8967d',
    hair: '#251e1a',
    hairStyle: 'short',
    beard: 'stubble',
    beardColor: '#2c2520',
    faceMark: 'grease',
    top: 'workJacket',
    topColor: '#3c4752',
    hem: 64,
    under: '#322f2b',
    pants: '#2b2f35',
    shoes: '#201a16',
    extras: ['sleevePatch'],
  },
  cook: {
    sex: 'f',
    build: 1.02,
    skin: '#bf9e87',
    hair: '#524c46',
    hairStyle: 'bunGrey',
    faceMark: 'wrinkles',
    top: 'cardigan',
    topColor: '#664d41',
    hem: 66,
    under: '#3c3631',
    pants: '#322f2c',
    shoes: '#211c18',
    extras: ['apron'],
  },
  veteran: {
    sex: 'm',
    build: 1.08,
    skin: '#b5937b',
    hair: '#726c64',
    hairStyle: 'crew',
    beard: 'stubble',
    beardColor: '#5c564e',
    faceMark: 'browScar',
    top: 'fieldJacket',
    topColor: '#4c5443',
    hem: 65,
    under: '#302e2a',
    pants: '#35342e',
    shoes: '#1d1916',
    extras: ['epaulette'],
  },
  engineer: {
    sex: 'f',
    build: 0.91,
    skin: '#c6a690',
    hair: '#29211d',
    hairStyle: 'tiedBack',
    faceMark: 'soot',
    top: 'parka',
    topColor: '#5c5343',
    hem: 68,
    under: '#2f3236',
    pants: '#2d3137',
    shoes: '#1f1b18',
    extras: ['glasses', 'headlamp', 'radio'],
  },
  merchant: {
    sex: 'm',
    build: 1.04,
    skin: '#b7967f',
    hair: '#58524a',
    hairStyle: 'flatcap',
    beard: 'full',
    beardColor: '#6c655c',
    faceMark: 'wrinkles',
    top: 'overcoat',
    topColor: '#373a3f',
    hem: 80,
    under: '#292624',
    pants: '#2c2b29',
    shoes: '#1c1714',
    extras: ['scarf', 'satchel'],
  },
  athlete: {
    sex: 'm',
    build: 1.07,
    skin: '#be9b83',
    hair: '#221c18',
    hairStyle: 'short',
    beard: 'stubble',
    beardColor: '#37312b',
    faceMark: 'soot',
    top: 'puffer',
    topColor: '#3d4c48',
    hem: 62,
    under: '#2a2c2e',
    pants: '#2b2e34',
    shoes: '#201d1b',
    extras: ['backpack', 'sportStripes'],
  },
  journalist: {
    sex: 'f',
    build: 0.91,
    skin: '#c8a791',
    hair: '#2e231c',
    hairStyle: 'wavyShoulder',
    faceMark: 'soot',
    top: 'fieldJacket',
    topColor: '#584a3d',
    hem: 66,
    open: true,
    under: '#312f2c',
    pants: '#2f333a',
    shoes: '#211c19',
    extras: ['pressBadge'],
  },
  student: {
    sex: 'f',
    build: 0.87,
    skin: '#cba995',
    hair: '#201b18',
    hairStyle: 'bobMessy',
    faceMark: 'youth',
    top: 'hoodie',
    topColor: '#484d57',
    hem: 63,
    under: '#2a292b',
    pants: '#323842',
    shoes: '#1f1d1b',
    extras: ['scarf', 'backpack', 'sleevePatch'],
  },
  retiree: {
    sex: 'm',
    build: 0.97,
    old: true,
    skin: '#bc9b84',
    hair: '#cbc5bb',
    hairStyle: 'whiteReceding',
    beard: 'full',
    beardColor: '#d2ccc2',
    faceMark: 'wrinkles',
    top: 'cardigan',
    topColor: '#605648',
    hem: 66,
    under: '#383430',
    pants: '#34322e',
    shoes: '#231e19',
    extras: ['plaidScarf', 'cane'],
  },
};

/** Yumuşak, boyamsı kenar tanımlayıcı (kalın karikatür konturu yerine) */
const SOFT_EDGE = 'rgba(14, 11, 9, 0.42)';
const DEEP_CREASE = 'rgba(16, 13, 10, 0.56)';
const WARM_RIM = 'rgba(235, 186, 132, 0.36)';
const SOFT_HIGHLIGHT = 'rgba(244, 232, 214, 0.34)';

/** Rengi koyulaştır/aç (-1..1). */
function tone(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Karakter kimliğinden deterministik animasyon faz kayması (-3.8s .. 0s). */
function actorPhaseSeconds(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return -(((h >>> 0) % 380) / 100);
}

function resolveFaceMood(c: Character, pose: ActorPose): FaceMood {
  if (c.wound > 0 || c.health < 45) return 'pained';
  if (c.fatigue >= 68 || c.illness > 0) return 'exhausted';
  if (c.morale < 38 || c.hunger >= 65 || c.thirst >= 65) return 'grim';
  if (pose === 'guard' || pose === 'scavenge') return 'alert';
  return 'calm';
}

/**
 * Gerçekçi ~1:7.2 yetişkin insan oranları (3/4 sağa bakan duruş).
 * Yatay yapay genişletme (BODY_WIDEN) yerine doğrudan anatomik omuz/bel/kalça/bacak ölçüleri.
 */
function bodyFrame(look: FigureLook) {
  const f = look.sex === 'f';
  const sh = (f ? 7.4 : 9.1) * look.build;
  const cx = 34.6;
  return {
    f,
    cx,
    shL: cx - sh,
    shR: cx + sh * 0.9,
    chestR: cx + sh * (f ? 1.12 : 1.03),
    waistL: cx - (f ? 5.2 : 7.0) * look.build,
    waistR: cx + (f ? 5.6 : 7.3) * look.build,
    hipL: cx - (f ? 7.9 : 7.5) * look.build,
    hipR: cx + (f ? 7.9 : 7.5) * look.build,
    armW: (f ? 4.4 : 5.4) * Math.sqrt(look.build),
    legW: (f ? 6.4 : 7.4) * Math.sqrt(look.build),
  };
}

const jointStyle = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${x}px ${y}px`,
  transformBox: 'view-box',
});

function Hair({ look, layer }: { look: FigureLook; layer: 'back' | 'front' }) {
  const c = look.hair;
  const dark = tone(c, -0.36);
  const hi = look.old ? '#e8e2d9' : tone(c, 0.26);
  switch (look.hairStyle) {
    case 'bunLow':
      return layer === 'back' ? (
        <g>
          <ellipse cx="29.0" cy="18.3" rx="3.3" ry="2.9" fill={c} stroke={SOFT_EDGE} strokeWidth="0.32" />
          <path d="M26.9 17.5 Q29.0 16.4 31.0 18.6" fill="none" stroke={dark} strokeWidth="0.45" />
          <path d="M27.6 20.5 Q26.6 23.0 28.0 24.6" fill="none" stroke={c} strokeWidth="0.65" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path
            d="M30.1 16.6 Q29.4 8.3 35.6 8.2 Q41.0 8.5 40.9 13.2 Q37.8 10.8 34.3 12.1 Q32.9 15.5 32.4 19.6 Q30.5 18.8 30.1 16.6 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path d="M33.6 13.3 Q34.3 17.4 33.4 21.8 M40.2 12.6 Q41.2 16.2 40.3 20.4" fill="none" stroke={c} strokeWidth="0.7" strokeLinecap="round" />
          <path d="M31.9 10.3 Q35.4 9.0 39.2 10.5" fill="none" stroke={hi} strokeWidth="0.48" opacity="0.72" />
          <path d="M38.2 8.8 Q40.6 9.9 40.9 13.0" fill="none" stroke={WARM_RIM} strokeWidth="0.45" />
        </g>
      );
    case 'bunGrey':
      return layer === 'back' ? (
        <g>
          <ellipse cx="29.6" cy="13.2" rx="3.3" ry="2.9" fill={c} stroke={SOFT_EDGE} strokeWidth="0.32" />
          <path d="M27.5 13.0 Q29.6 11.9 31.5 13.5" fill="none" stroke="#9e978e" strokeWidth="0.48" />
        </g>
      ) : (
        <g>
          <path
            d="M30.2 16.7 Q29.5 8.6 35.6 8.5 Q40.8 8.7 40.7 13.0 Q37.5 11.0 34.1 12.2 Q32.8 14.9 32.4 18.4 Q30.6 18.0 30.2 16.7 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path d="M32.4 9.7 Q36.0 9.1 39.6 10.9 M31.8 11.4 Q34.5 10.7 37.4 11.4" fill="none" stroke="#b9b2a8" strokeWidth="0.52" opacity="0.76" />
          <path d="M37.8 8.9 Q40.4 9.8 40.6 12.7" fill="none" stroke={WARM_RIM} strokeWidth="0.42" />
        </g>
      );
    case 'tiedBack':
      return layer === 'back' ? (
        <path
          d="M30.4 12.7 Q27.4 14.6 27.6 19.8 Q27.8 22.8 26.8 24.6 Q29.4 23.2 29.8 19.6 Q30.2 16.3 31.0 14.0"
          fill={c}
          stroke={SOFT_EDGE}
          strokeWidth="0.3"
        />
      ) : (
        <g>
          <path
            d="M30.3 16.4 Q29.7 8.5 35.6 8.4 Q40.8 8.6 40.7 12.8 Q37.6 10.7 34.1 11.9 Q33.1 14.6 32.7 18.4 Q30.7 18.0 30.3 16.4 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path d="M32.1 10.0 Q35.8 9.0 39.4 10.4" fill="none" stroke={hi} strokeWidth="0.45" opacity="0.68" />
        </g>
      );
    case 'wavyShoulder':
      return layer === 'back' ? (
        <path
          d="M30.2 13.0 Q28.2 16.6 28.5 21.0 Q28.3 25.2 26.6 28.4 Q29.6 29.3 32.1 27.4 Q33.6 25.5 33.4 22.2 Z"
          fill={c}
          stroke={SOFT_EDGE}
          strokeWidth="0.32"
        />
      ) : (
        <g>
          <path
            d="M30.1 16.8 Q29.4 8.4 35.6 8.3 Q41.2 8.6 41.0 13.3 Q39.3 11.8 37.6 12.0 Q35.2 11.5 34.1 13.0 Q33.2 17.0 33.8 21.6 Q31.5 20.9 30.1 16.8 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path d="M40.2 12.4 Q41.3 15.6 40.5 18.8" fill="none" stroke={c} strokeWidth="1.05" strokeLinecap="round" />
          <path d="M31.7 11.6 Q31.0 16.0 32.3 20.2 M33.3 9.5 Q36.8 8.9 39.6 10.8" fill="none" stroke={hi} strokeWidth="0.48" opacity="0.68" />
          <path d="M38.4 8.7 Q40.8 10.0 41.0 13.2" fill="none" stroke={WARM_RIM} strokeWidth="0.44" />
        </g>
      );
    case 'bobMessy':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M29.7 19.6 Q28.6 8.0 35.8 8.0 Q41.7 8.3 41.2 13.8 L39.9 12.8 L39.1 14.0 L38.0 12.6 Q35.4 12.6 34.0 14.0 Q33.6 18.0 33.4 21.3 Q30.9 21.3 29.7 19.6 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path
            d="M31.2 10.4 L30.3 9.2 M36.3 8.2 L36.8 7.1 M34.8 12.2 Q36.1 14.2 35.6 15.8"
            stroke={c}
            strokeWidth="0.62"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M32.1 9.6 Q35.6 8.7 39.2 10.2" fill="none" stroke={hi} strokeWidth="0.44" opacity="0.66" />
        </g>
      );
    case 'short':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.4 15.8 Q30.0 8.5 35.6 8.5 Q40.6 8.7 40.8 12.4 Q38.2 11.1 35.2 11.8 Q33.3 12.4 32.6 16.5 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path d="M31.8 10.5 Q34.8 9.2 38.6 10.0" fill="none" stroke={hi} strokeWidth="0.45" opacity="0.66" />
          <path d="M38.2 8.8 Q40.4 9.8 40.7 12.2" fill="none" stroke={WARM_RIM} strokeWidth="0.42" />
        </g>
      );
    case 'crew':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.5 15.5 Q30.3 9.1 35.6 8.9 Q40.2 9.1 40.5 12.0 Q38.0 11.3 35.0 11.9 Q33.3 12.5 32.6 16.1 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.28"
          />
          <path d="M31.6 10.9 L33.4 9.9 M34.0 10.3 L36.0 9.5 M36.6 10.1 L38.6 9.6" stroke="#c5beb4" strokeWidth="0.45" strokeLinecap="round" opacity="0.7" />
          <path d="M38.4 9.1 Q40.2 10.0 40.4 11.9" fill="none" stroke={WARM_RIM} strokeWidth="0.4" />
        </g>
      );
    case 'flatcap':
      return layer === 'back' ? (
        <path d="M30.7 13.0 Q29.9 15.6 30.7 18.0 L32.4 17.5 Q32.0 15.0 32.6 13.0 Z" fill={c} />
      ) : (
        <g>
          <path
            d="M29.6 12.8 Q29.9 7.3 35.8 7.5 Q40.5 7.7 41.5 10.8 L44.5 12.0 Q42.6 13.3 40.7 12.9 L30.1 13.5 Z"
            fill="#3b3936"
            stroke={SOFT_EDGE}
            strokeWidth="0.34"
          />
          <path d="M35.4 7.5 Q33.3 9.7 32.9 13.1 M35.8 7.5 Q38.1 9.7 38.7 12.8" fill="none" stroke="#22201e" strokeWidth="0.42" />
          <path d="M31.2 10.7 Q35.4 9.5 40.6 10.6" fill="none" stroke="#756f67" strokeWidth="0.45" opacity="0.7" />
          <path d="M39.4 8.3 Q41.3 9.7 44.3 11.9" fill="none" stroke={WARM_RIM} strokeWidth="0.48" />
        </g>
      );
    case 'whiteReceding':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.3 16.9 Q29.6 10.7 33.4 9.1 Q37.3 8.3 39.7 10.2 Q36.6 9.7 34.0 11.0 Q32.9 13.6 33.1 17.2 Z"
            fill={c}
            stroke={SOFT_EDGE}
            strokeWidth="0.28"
          />
          <path d="M31.3 12.2 Q33.6 9.9 37.6 9.5 M30.9 14.3 Q32.6 12.1 35.2 10.7" fill="none" stroke="#f0eae1" strokeWidth="0.48" opacity="0.82" />
          <path d="M37.4 8.9 Q39.7 9.7 40.3 11.5" fill="none" stroke={WARM_RIM} strokeWidth="0.42" />
        </g>
      );
  }
}

function Head({
  look,
  pose,
  mood,
  coldBreath,
  headBandage,
  ill,
  skinGradId,
}: {
  look: FigureLook;
  pose: ActorPose;
  mood: FaceMood;
  coldBreath: boolean;
  headBandage: boolean;
  ill: boolean;
  skinGradId: string;
}) {
  const f = look.sex === 'f';
  const skin = look.skin;
  const shade = tone(skin, -0.28);
  const deepShade = tone(skin, -0.48);
  const hi = tone(skin, 0.22);
  const has = (e: Extra) => look.extras.includes(e);

  const face = f
    ? 'M30.9 14.0 Q31.3 9.5 35.6 9.5 Q39.9 9.7 40.1 13.8 L41.0 16.6 Q40.8 17.6 39.9 17.9 L39.7 19.6 Q38.6 22.0 35.8 22.1 Q32.4 21.8 31.2 19.1 Z'
    : 'M30.7 14.0 Q31.1 9.4 35.6 9.4 Q40.1 9.6 40.3 14.0 L41.3 17.0 Q41.0 18.0 40.1 18.4 L39.9 20.3 Q38.8 22.9 35.8 23.0 Q32.2 22.6 30.9 19.5 Z';

  const browPath =
    mood === 'pained'
      ? 'M36.9 13.5 Q38.4 14.3 40.0 14.2'
      : mood === 'exhausted'
        ? 'M37.0 14.3 Q38.5 14.0 39.9 14.5'
        : mood === 'grim'
          ? 'M36.9 13.9 Q38.5 13.7 40.0 14.2'
          : mood === 'alert'
            ? 'M36.8 13.6 Q38.5 12.9 40.1 13.6'
            : f
              ? 'M37.1 14.2 Q38.5 13.5 39.9 14.0'
              : 'M36.8 14.0 Q38.5 13.1 40.1 13.7';

  const mouthPath =
    mood === 'pained'
      ? 'M37.6 20.1 Q38.7 19.5 39.7 20.2'
      : mood === 'grim' || mood === 'exhausted'
        ? 'M37.7 20.0 Q38.8 19.7 39.6 20.2'
        : pose === 'walk' || pose === 'climb' || pose === 'clearPanels'
          ? 'M37.9 19.9 Q38.9 20.1 39.7 19.9'
          : 'M37.8 19.9 Q38.8 19.6 39.7 19.9';

  return (
    <g className="actor-head" style={jointStyle(35.2, 27.6)}>
      <g transform="translate(0 1.4)">
        <Hair look={look} layer="back" />
        {/* Boyun ve çene altı temas gölgesi */}
        <path
          d={f ? 'M33.2 20.5 L37.3 20.5 L37.7 27.6 L32.9 27.6 Z' : 'M32.6 20.8 L37.8 20.8 L38.4 28.2 L32.2 28.2 Z'}
          fill={shade}
          stroke={SOFT_EDGE}
          strokeWidth="0.28"
        />
        <path d="M33.3 21.1 Q36.0 23.4 37.8 22.0 L37.6 20.8 L33.2 20.8 Z" fill={deepShade} opacity="0.62" />

        {/* Ana yüz kütlesi (yumuşak hacimsel ten gradyanı) */}
        <path d={face} fill={`url(#${skinGradId})`} stroke={SOFT_EDGE} strokeWidth="0.34" strokeLinejoin="round" />

        {/* Arka yanak/şakak hacim gölgesi */}
        <path
          d="M31.0 13.5 Q31.3 18.5 33.8 21.6 L35.5 22.0 Q33.8 19.0 34.2 14.2 Q33.2 12.1 31.0 13.5 Z"
          fill={shade}
          opacity="0.52"
        />

        {/* Soğukta / hastalıkta burun ucu ve yanak doğal ton farkı */}
        {(coldBreath || ill) && (
          <g opacity="0.32">
            <ellipse cx="40.1" cy="17.0" rx="0.8" ry="0.55" fill={ill ? '#7f8c86' : '#ba6e5a'} />
            <ellipse cx="37.5" cy="17.3" rx="1.15" ry="0.65" fill={ill ? '#7f8c86' : '#ba6e5a'} />
          </g>
        )}

        {/* Alın, burun sırtı ve elmacık doğal ışık yakalaması */}
        <path
          d="M36.8 10.7 Q39.1 10.9 39.5 13.5 M39.6 14.6 L40.6 16.8 M36.3 16.8 Q37.8 16.6 38.7 17.5"
          fill="none"
          stroke={hi}
          strokeWidth="0.55"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* İnce, doğal fener/soba kenar ışığı */}
        <path
          d={
            f
              ? 'M39.5 10.9 L40.1 13.8 L41.0 16.6 L39.9 17.9 L39.6 19.7 Q38.7 21.6 37.0 21.9'
              : 'M39.7 10.9 L40.3 14.0 L41.3 17.0 L40.1 18.4 L39.9 20.3 Q38.9 22.4 37.0 22.8'
          }
          fill="none"
          stroke={WARM_RIM}
          strokeWidth="0.44"
          strokeLinecap="round"
        />

        {/* Kulak */}
        <ellipse cx="33.1" cy="16.4" rx="1.05" ry="1.65" fill={shade} stroke={SOFT_EDGE} strokeWidth="0.28" />
        <path d="M32.9 15.5 Q33.4 16.4 32.9 17.3" fill="none" stroke={deepShade} strokeWidth="0.4" />

        {/* Göz çukuru, doğal göz ve göz kırpma kapağı */}
        <ellipse cx="38.5" cy="15.7" rx="1.35" ry="0.85" fill={shade} opacity="0.58" />
        <ellipse cx="38.55" cy="15.66" rx="0.92" ry="0.52" fill="#e6dfd4" opacity="0.8" />
        <circle cx="38.68" cy="15.66" r="0.5" fill="#1e1a17" />
        <circle cx="38.86" cy="15.48" r="0.19" fill="#fff8ee" />
        <path d="M37.4 15.44 Q38.5 14.8 39.6 15.46" fill="none" stroke="#221d19" strokeWidth="0.54" strokeLinecap="round" />
        {(mood === 'exhausted' || pose === 'rest') && (
          <path d="M37.4 15.54 Q38.5 15.22 39.6 15.58" fill={shade} stroke="#28221e" strokeWidth="0.34" />
        )}
        <ellipse
          className="actor-eyelid"
          cx="38.55"
          cy="15.6"
          rx="1.1"
          ry="0.64"
          fill={shade}
          stroke={SOFT_EDGE}
          strokeWidth="0.26"
          style={jointStyle(38.55, 15.1)}
        />
        <path
          d="M37.4 16.4 Q38.5 16.88 39.5 16.3"
          fill="none"
          stroke={deepShade}
          strokeWidth={mood === 'exhausted' || mood === 'grim' ? '0.46' : '0.32'}
          opacity="0.72"
        />

        {/* Kaş */}
        <path
          d={browPath}
          fill="none"
          stroke={tone(look.hair, -0.1)}
          strokeWidth={f ? 0.56 : 0.78}
          strokeLinecap="round"
        />

        {/* Elmacık gölgesi ve burun kanadı */}
        <path d="M35.6 17.6 Q36.8 18.7 37.7 19.4 M39.2 17.5 Q39.6 18.0 40.0 17.9" fill="none" stroke={deepShade} strokeWidth="0.36" opacity="0.7" />

        {/* Dudaklar */}
        <path d={mouthPath} fill="none" stroke={tone(skin, -0.45)} strokeWidth="0.54" strokeLinecap="round" />
        <path d="M38.1 20.48 Q38.9 20.76 39.5 20.4" fill="none" stroke={deepShade} strokeWidth="0.34" strokeLinecap="round" opacity="0.65" />

        {/* Alın sargısı (ağır yarada) */}
        {headBandage && (
          <g>
            <path
              d="M30.6 12.6 Q35.6 11.3 40.5 12.3 L40.3 14.2 Q35.6 13.3 30.8 14.4 Z"
              fill="#d2cabd"
              stroke={SOFT_EDGE}
              strokeWidth="0.32"
            />
            <path d="M33.2 12.2 L38.3 13.7" stroke="#9e9587" strokeWidth="0.36" />
            <ellipse cx="38.1" cy="13.0" rx="0.9" ry="0.5" fill="#702821" opacity="0.76" />
          </g>
        )}

        {/* Yüz izleri */}
        {look.faceMark === 'soot' && (
          <ellipse cx="36.4" cy="17.5" rx="1.1" ry="0.55" fill={deepShade} opacity="0.28" />
        )}
        {look.faceMark === 'grease' && (
          <path d="M35.5 16.9 Q36.8 16.5 37.5 17.2" stroke="#24201c" strokeWidth="0.58" opacity="0.45" strokeLinecap="round" />
        )}
        {look.faceMark === 'browScar' && (
          <path d="M36.9 12.5 L37.7 13.7" stroke="#6f4d42" strokeWidth="0.44" strokeLinecap="round" />
        )}
        {(look.old || look.faceMark === 'wrinkles') && (
          <path
            d="M36.2 11.3 Q38.0 10.9 39.4 11.3 M36.1 15.6 l-1.0 -0.4 M37.2 18.3 Q36.8 19.4 37.4 20.3"
            fill="none"
            stroke={deepShade}
            strokeWidth="0.34"
            opacity="0.65"
          />
        )}

        {/* Kirli sakal */}
        {look.beard === 'stubble' && (
          <path
            d="M31.6 19.1 Q33.4 23.0 36.0 23.0 Q39.1 22.8 40.0 20.2 L39.4 19.6 Q37.5 21.3 34.0 20.4 Q32.4 19.8 31.6 19.1 Z"
            fill={look.beardColor}
            opacity="0.44"
          />
        )}

        {/* Gür sakal */}
        {look.beard === 'full' && (
          <g>
            <path
              d="M31.5 18.6 Q32.3 24.8 36.2 25.5 Q39.9 25.3 40.5 20.3 L39.5 20.1 Q38.5 21.3 37.3 20.6 Q34.5 21.1 31.5 18.6 Z"
              fill={look.beardColor}
              stroke={SOFT_EDGE}
              strokeWidth="0.3"
            />
            <path
              d="M37.0 19.5 Q38.7 18.8 40.3 19.7"
              fill="none"
              stroke={look.beardColor}
              strokeWidth="1.05"
              strokeLinecap="round"
            />
            <path
              d="M33.4 20.6 l0.7 2.6 M35.2 21.2 l0.7 3.0 M37.2 21.2 l0.5 2.8"
              stroke={tone(look.beardColor ?? '#66615a', -0.32)}
              strokeWidth="0.38"
              opacity="0.65"
            />
          </g>
        )}

        <Hair look={look} layer="front" />

        {has('glasses') && (
          <g fill="none" stroke="#221f1c" strokeWidth="0.48">
            <rect x="37.2" y="14.5" width="3.0" height="2.3" rx="0.5" fill="rgba(225, 232, 238, 0.16)" />
            <path d="M37.2 15.4 L33.6 15.1" />
          </g>
        )}

        {has('headlamp') && (
          <g>
            <path d="M30.5 12.4 Q35.0 10.9 40.6 11.6" fill="none" stroke="#1e1c1a" strokeWidth="1.15" />
            <rect x="39.1" y="10.0" width="2.8" height="2.2" rx="0.45" fill="#4c4842" stroke={SOFT_EDGE} strokeWidth="0.3" />
            <circle cx="41.1" cy="11.1" r="0.55" fill="#f3daa2" />
          </g>
        )}

        {pose === 'radio' && (
          <path
            d="M31.5 11.6 Q35.0 8.8 38.5 10.4 M32.1 13.6 L32.1 17.2"
            fill="none"
            stroke="#221f1c"
            strokeWidth="1.0"
            strokeLinecap="round"
          />
        )}

        {coldBreath && pose !== 'rest' && (
          <g className="actor-breath-group" aria-hidden="true">
            <ellipse className="actor-breath b1" cx="42.4" cy="20.0" rx="1.6" ry="0.95" fill="rgba(226, 236, 246, 0.36)" />
            <ellipse className="actor-breath b2" cx="44.7" cy="18.9" rx="2.3" ry="1.3" fill="rgba(218, 230, 242, 0.22)" />
          </g>
        )}
      </g>
    </g>
  );
}

function Torso({
  look,
  armor,
  warm,
  slungLongGun,
  coatGradId,
}: {
  look: FigureLook;
  armor: boolean;
  warm: boolean;
  slungLongGun: boolean;
  coatGradId: string;
}) {
  const b = bodyFrame(look);
  const c = look.topColor;
  const dark = tone(c, -0.32);
  const deep = tone(c, -0.5);
  const hi = tone(c, 0.22);
  const has = (e: Extra) => look.extras.includes(e);
  const hem = look.hem;
  const hemFlare = hem > 70 ? 2.1 : 0.65;

  const coat = b.f
    ? `M${b.shL} 30.2 Q${b.cx} 27.0 ${b.shR} 29.8 Q${b.chestR + 0.4} 34.8 ${b.chestR - 0.2} 40.0 L${b.waistR} 49.4 Q${b.hipR + 0.3} 55 ${b.hipR + hemFlare * 0.55} ${hem} L${b.hipL - hemFlare} ${hem} Q${b.hipL - 0.3} 55 ${b.waistL} 49.4 L${b.shL - 0.5} 40.0 Q${b.shL - 1.0} 34 ${b.shL} 30.2 Z`
    : `M${b.shL} 29.8 Q${b.cx} 26.8 ${b.shR} 29.4 Q${b.chestR + 0.4} 34 ${b.chestR - 0.1} 40.0 L${b.waistR} 51.0 L${b.hipR + hemFlare * 0.55} ${hem} L${b.hipL - hemFlare} ${hem} L${b.waistL} 51.0 L${b.shL - 0.7} 40.0 Q${b.shL - 0.9} 34 ${b.shL} 29.8 Z`;
  const frontEdge = b.cx + 3.1;

  return (
    <g className="actor-torso-mesh">
      {/* Sırtta çapraz asılı uzun namlulu silah */}
      {slungLongGun && (
        <g className="actor-slung-gun">
          <line x1={b.shL - 2.4} y1="22.8" x2={b.shL - 0.3} y2="34.2" stroke="#22201d" strokeWidth="1.45" strokeLinecap="round" />
          <rect
            x={b.shL - 3.3}
            y="24.2"
            width="2.0"
            height="5.2"
            rx="0.35"
            fill="#322e2a"
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
            transform={`rotate(-18 ${b.shL - 2.3} 26.8)`}
          />
          <path d={`M${b.hipL - 2.6} 55.2 L${b.hipL + 0.7} 51.4 L${b.hipL + 1.6} 53.4 L${b.hipL - 1.5} 57.2 Z`} fill="#4d3a29" stroke={SOFT_EDGE} strokeWidth="0.3" />
        </g>
      )}

      {/* Ana üst giysi kütlesi (yumuşak 3B chiaroscuro gradyan) */}
      <path d={coat} fill={`url(#${coatGradId})`} stroke={SOFT_EDGE} strokeWidth="0.4" strokeLinejoin="round" />

      {/* Sırt / arka taraf hacim gölgesi */}
      <path
        d={`M${b.shL} 30.2 Q${b.shL - 1.0} 36 ${b.waistL} 49.4 L${b.hipL - hemFlare} ${hem} L${b.hipL + 3.4} ${hem} L${b.waistL + 3.0} 49 L${b.shL + 3.0} 31.0 Z`}
        fill={deep}
        opacity="0.42"
      />

      {/* Doğal kumaş dökümü ve bel/göğüs kırışıklıkları (çizgi film taraması yerine yumuşak kıvrım gölgeleri) */}
      <g fill="none" stroke={DEEP_CREASE} strokeWidth="0.42" strokeLinecap="round" opacity="0.44">
        <path d={`M${b.shL + 1.4} 38.5 Q${b.cx - 2.0} 41.2 ${b.waistL + 1.8} 47.6`} />
        <path d={`M${b.waistL + 1.0} 50.2 Q${b.cx - 1.4} 52.0 ${b.hipL + 2.8} 56.8`} />
        <path d={`M${b.cx + 0.4} 42.2 Q${b.cx + 2.2} 44.6 ${b.waistR - 1.4} 48.8`} />
      </g>

      {/* Göğüs ön yüzünde yumuşak ışık geçişi */}
      <path
        d={`M${b.cx + 0.9} 30.8 Q${b.chestR - 0.6} 34 ${b.chestR - 0.9} 40 L${b.waistR - 0.7} 49.5 L${b.cx + 1.8} 49.5 Z`}
        fill={hi}
        opacity="0.22"
      />

      {/* Bel kemeri ve metal toka (kısa ceketlerde) */}
      {hem <= 68 && (
        <g>
          <path d={`M${b.hipL - 0.1} ${hem - 2.3} L${b.hipR + 0.1} ${hem - 2.3}`} stroke="#231e19" strokeWidth="1.45" opacity="0.82" />
          <rect x={b.cx + 1.4} y={hem - 2.9} width="2.3" height="1.55" rx="0.25" fill="#7c7366" stroke={SOFT_EDGE} strokeWidth="0.28" />
        </g>
      )}

      {/* İç katman giysi (tişört/kazak/gömlek) */}
      {look.open ? (
        <g>
          <path
            d={`M${b.cx - 0.2} 27.6 L${frontEdge + 1.8} 28.2 L${frontEdge + 2.0} ${Math.min(hem - 1.5, 58)} L${frontEdge - 1.0} ${Math.min(hem - 1.5, 58)} Z`}
            fill={look.under}
            stroke={SOFT_EDGE}
            strokeWidth="0.3"
          />
          <path
            d={`M${b.cx + 0.6} 28.0 v3.6 M${b.cx + 2.0} 28.1 v3.6 M${b.cx + 3.4} 28.2 v3.6`}
            stroke={tone(look.under, 0.2)}
            strokeWidth="0.36"
            opacity="0.5"
          />
        </g>
      ) : (
        <path
          d={`M${b.cx - 0.8} 28.0 L${b.cx + 3.8} 28.0 L${b.cx + 2.2} 32.2 Z`}
          fill={look.under}
          stroke={SOFT_EDGE}
          strokeWidth="0.26"
        />
      )}

      {/* Kalkık yaka ve klapa derinliği */}
      <path
        d={`M${b.shL + 2.2} 29.6 L${b.cx - 1.2} 26.8 L${b.cx + 1.2} 33.2 L${b.shL + 1.6} 34.0 Z`}
        fill={dark}
        stroke={SOFT_EDGE}
        strokeWidth="0.34"
      />
      <path d={`M${b.cx - 0.8} 27.4 L${b.cx + 1.0} 32.8`} stroke={SOFT_HIGHLIGHT} strokeWidth="0.36" />

      {/* İnce yönlü tungsten ışık kenarı */}
      <path
        d={`M${b.cx + 1.2} 27.8 Q${b.shR} 29.4 ${b.chestR - 0.2} 38.5 L${b.waistR} 49.4`}
        fill="none"
        stroke={WARM_RIM}
        strokeWidth="0.48"
        strokeLinecap="round"
      />

      {look.open && (
        <path d={`M${frontEdge - 0.8} 29.4 L${frontEdge - 1.2} ${hem}`} stroke={DEEP_CREASE} strokeWidth="0.65" />
      )}

      {look.top === 'labcoat' && (
        <g stroke={SOFT_EDGE} strokeWidth="0.34" fill="none">
          <path d={`M${frontEdge - 0.8} 29.6 L${b.cx - 1.4} 36.4 L${frontEdge - 1.0} 41.0`} fill={tone(c, 0.1)} />
          <rect x={b.cx - 2.3} y="59" width="5.0" height="5.6" rx="0.35" fill={dark} opacity="0.38" />
          <path d={`M${b.cx - 2.6} 67 Q${b.cx - 1.4} 72 ${b.cx - 2.2} 78`} stroke={deep} strokeWidth="0.42" opacity="0.42" />
        </g>
      )}

      {look.top === 'workJacket' && (
        <g stroke={SOFT_EDGE} strokeWidth="0.36" fill="none">
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.4} ${hem}`} stroke={DEEP_CREASE} strokeWidth="0.55" />
          <rect x={b.cx - 0.7} y="37.5" width="4.8" height="4.2" rx="0.3" fill={dark} opacity="0.72" />
          <circle cx={b.cx + 1.7} cy="38.8" r="0.48" fill="#bfb7aa" stroke="none" />
          <path d={`M${b.hipL} ${hem - 2.2} L${b.hipR} ${hem - 2.2}`} />
        </g>
      )}

      {look.top === 'fieldJacket' && (
        <g stroke={SOFT_EDGE} strokeWidth="0.36" fill="none">
          <rect x={b.cx - 0.2} y="36.8" width="4.7" height="3.9" rx="0.3" fill={dark} opacity="0.7" />
          <rect x={b.cx - 0.5} y="49.6" width="5.1" height="4.6" rx="0.3" fill={dark} opacity="0.7" />
          <path d={`M${b.waistL} 50.8 L${b.waistR} 50.8`} stroke={DEEP_CREASE} strokeWidth="0.65" />
          {has('epaulette') && (
            <path d={`M${b.shL + 0.5} 29.5 L${b.cx - 1.4} 28.4 L${b.cx - 1.0} 30.3 L${b.shL + 0.7} 31.0 Z`} fill={hi} stroke={SOFT_EDGE} strokeWidth="0.3" />
          )}
        </g>
      )}

      {look.top === 'parka' && (
        <g>
          <path
            d={`M${b.shL - 0.6} 28.8 Q${b.shL - 4.0} 30.6 ${b.shL - 2.1} 35.8 Q${b.shL + 1.2} 34.2 ${b.shL + 2.8} 29.8`}
            fill={dark}
            stroke={SOFT_EDGE}
            strokeWidth="0.36"
          />
          <path d={`M${frontEdge} 29.4 L${frontEdge + 0.6} ${hem}`} stroke={DEEP_CREASE} strokeWidth="0.6" />
          <path d={`M${b.waistL} 52.0 L${b.waistR + 0.4} 52.0`} stroke={deep} strokeWidth="0.52" opacity="0.7" />
        </g>
      )}

      {look.top === 'puffer' && (
        <g stroke={DEEP_CREASE} strokeWidth="0.48" fill="none" opacity="0.7">
          {[34.5, 39.5, 44.5, 49.5, 54.5].map((y) => (
            <g key={y}>
              <path d={`M${b.shL - 0.5} ${y} Q${b.cx} ${y + 1.2} ${b.chestR - 0.3} ${y}`} />
              <path d={`M${b.cx - 2} ${y - 1.0} Q${b.cx + 2} ${y - 0.4} ${b.chestR - 1.2} ${y - 0.9}`} stroke={SOFT_HIGHLIGHT} strokeWidth="0.36" />
            </g>
          ))}
          <path d={`M${frontEdge + 0.6} 29.2 L${frontEdge + 1.0} ${hem}`} />
        </g>
      )}

      {look.top === 'hoodie' && (
        <g>
          <path
            d={`M${b.shL - 0.6} 28.8 Q${b.shL - 4.2} 30.8 ${b.shL - 2.3} 36.0 Q${b.shL + 1.3} 34.3 ${b.shL + 2.9} 29.8`}
            fill={dark}
            stroke={SOFT_EDGE}
            strokeWidth="0.36"
          />
          <path d={`M${b.cx - 1.0} 47 h6.8 l0.6 5.4 h-8.0 Z`} fill={dark} opacity="0.72" stroke={SOFT_EDGE} strokeWidth="0.32" />
        </g>
      )}

      {look.top === 'overcoat' && (
        <g stroke={DEEP_CREASE} strokeWidth="0.5" fill="none">
          <path d={`M${frontEdge} 29.6 L${frontEdge + 1.7} ${hem}`} />
          <path d={`M${frontEdge} 29.8 L${b.cx - 1.2} 37.8 L${frontEdge + 0.6} 39.6`} fill={dark} opacity="0.82" />
          <circle cx={frontEdge + 1.9} cy="44" r="0.58" fill="#1d1b19" stroke="none" />
          <circle cx={frontEdge + 2.1} cy="52" r="0.58" fill="#1d1b19" stroke="none" />
        </g>
      )}

      {look.top === 'cardigan' && (
        <g stroke={DEEP_CREASE} strokeWidth="0.36" fill="none" opacity="0.55">
          {[34.0, 39.5, 45.0, 50.5, 56.0, 61.0].map((y) => (
            <path key={y} d={`M${b.shL + 1.0} ${y} Q${b.cx} ${y + 0.8} ${b.waistR - 0.6} ${y}`} />
          ))}
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.4} ${hem}`} strokeWidth="0.62" opacity="0.9" />
        </g>
      )}

      {has('sleevePatch') && (
        <rect
          x={b.cx - 4.2}
          y="34.2"
          width="4.0"
          height="4.2"
          rx="0.35"
          fill={dark}
          stroke={SOFT_EDGE}
          strokeWidth="0.32"
          transform={`rotate(-8 ${b.cx - 2.2} 36.3)`}
        />
      )}

      {has('apron') && (
        <g>
          <path
            d={`M${b.cx - 2.1} 29.6 L${b.cx - 0.4} 38.0 M${b.cx - 1.4} 37.8 L${b.chestR - 0.6} 37.8 L${b.hipR + 1.1} 71.8 L${b.cx - 2.7} 71.8 Z`}
            fill="#857d72"
            stroke={SOFT_EDGE}
            strokeWidth="0.36"
          />
          <path d={`M${b.cx - 1.8} 49.5 L${b.hipR + 0.2} 49.5`} stroke={DEEP_CREASE} strokeWidth="0.45" opacity="0.5" />
        </g>
      )}

      {has('stethoscope') && (
        <g fill="none" stroke="#1e1c1b" strokeWidth="0.95" strokeLinecap="round">
          <path d={`M${b.cx - 2.3} 28.4 Q${b.cx - 1.7} 36.0 ${b.cx + 0.8} 40.2`} />
          <path d={`M${b.cx + 3.5} 28.4 Q${b.cx + 4.7} 34.2 ${b.cx + 3.1} 40.2`} />
          <circle cx={b.cx + 0.8} cy="41.2" r="1.35" fill="#8b8780" stroke={SOFT_EDGE} strokeWidth="0.32" />
          <circle cx={b.cx + 0.8} cy="41.2" r="0.6" fill="#cfc9be" stroke="none" />
        </g>
      )}

      {has('pressBadge') && (
        <g>
          <path d={`M${b.shR - 0.4} 29.8 L${b.waistL + 1.2} 52.8`} stroke="#252220" strokeWidth="1.2" />
          <rect x={b.cx + 1.0} y="37.4" width="5.0" height="3.6" rx="0.35" fill="#c2bbb0" stroke={SOFT_EDGE} strokeWidth="0.3" />
          <path d={`M${b.cx + 1.7} 38.6 h3.4 M${b.cx + 1.7} 39.8 h2.3`} stroke="#3a3632" strokeWidth="0.4" />
        </g>
      )}

      {has('radio') && (
        <g>
          <rect x={b.cx + 1.8} y="35.4" width="2.9" height="4.6" rx="0.35" fill="#262422" stroke={SOFT_EDGE} strokeWidth="0.3" />
          <path d={`M${b.cx + 2.3} 36.8 h1.7 M${b.cx + 2.3} 37.8 h1.7`} stroke="#7a746c" strokeWidth="0.38" />
          <path d={`M${b.cx + 4.1} 35.4 L${b.cx + 4.7} 30.8`} stroke="#1c1a18" strokeWidth="0.68" strokeLinecap="round" />
        </g>
      )}

      {has('satchel') && (
        <g>
          <path d={`M${b.shR - 0.4} 29.4 L${b.hipL + 0.6} 57.6`} stroke="#3b2f24" strokeWidth="1.6" />
          <rect
            x={b.cx - 0.4}
            y="41.2"
            width="2.4"
            height="2.0"
            rx="0.25"
            fill="none"
            stroke="#b5aa98"
            strokeWidth="0.52"
            transform={`rotate(-52 ${b.cx + 0.8} 42.2)`}
          />
          <path d={`M${b.hipL - 3.0} 56.0 h6.6 v6.8 h-6.6 Z`} fill="#4a3a2d" stroke={SOFT_EDGE} strokeWidth="0.36" />
        </g>
      )}

      {(has('backpack') || slungLongGun) && (
        <g fill="none" stroke="#282420" strokeWidth="1.35">
          {has('backpack') && (
            <>
              <path d={`M${b.shR - 1.4} 29.8 Q${b.cx + 2.5} 40.0 ${b.cx + 1.0} 48.2`} />
              <path d={`M${b.shL + 1.4} 30.2 Q${b.cx - 2.6} 40.0 ${b.cx - 1.9} 48.2`} />
            </>
          )}
          {slungLongGun && (
            <path d={`M${b.shL + 1.2} 29.6 L${b.waistR - 0.6} 50.2`} stroke="#382e24" strokeWidth="1.15" />
          )}
        </g>
      )}

      {armor && (
        <g>
          <path
            d={`M${b.shL + 1.0} 31.0 L${b.chestR - 0.6} 31.0 L${b.chestR - 0.4} 49.8 L${b.waistL + 0.6} 49.8 Z`}
            fill="#2d3033"
            stroke="#5e6165"
            strokeWidth="0.45"
          />
          <rect x={b.cx - 1.7} y="40.0" width="5.0" height="3.6" rx="0.3" fill="#3a3d40" stroke="#6d7074" strokeWidth="0.35" />
          <path d={`M${b.cx - 1.7} 35.4 h6.0 M${b.cx - 1.7} 46.0 h6.0`} stroke="#1b1d1f" strokeWidth="0.5" />
        </g>
      )}

      {(warm || has('scarf')) && !has('plaidScarf') && (
        <g className="actor-scarf">
          <path
            d={`M${b.cx - 3.7} 27.4 Q${b.cx} 31.3 ${b.cx + 4.5} 27.2 L${b.cx + 4.7} 30.5 Q${b.cx} 33.8 ${b.cx - 3.9} 30.7 Z M${b.cx + 1.4} 31.1 L${b.cx + 3.5} 38.4 L${b.cx + 1.2} 38.8 Z`}
            fill="#473c36"
            stroke={SOFT_EDGE}
            strokeWidth="0.34"
          />
          <path
            d={`M${b.cx - 2.4} 28.4 l0.4 2.0 M${b.cx - 0.8} 29.0 l0.4 2.0 M${b.cx + 0.8} 29.1 l0.4 2.0`}
            stroke="#6a5d54"
            strokeWidth="0.38"
            opacity="0.65"
          />
        </g>
      )}

      {has('plaidScarf') && (
        <g className="actor-scarf">
          <path
            d={`M${b.cx - 3.7} 27.4 Q${b.cx} 31.3 ${b.cx + 4.5} 27.2 L${b.cx + 4.7} 30.7 Q${b.cx} 34.0 ${b.cx - 3.9} 30.9 Z M${b.cx + 1.2} 31.1 L${b.cx + 3.7} 39.0 L${b.cx + 1.0} 39.4 Z`}
            fill="#4d3d35"
            stroke={SOFT_EDGE}
            strokeWidth="0.34"
          />
          <path
            d={`M${b.cx - 2.2} 28.2 l0.5 2.6 M${b.cx + 0.4} 28.8 l0.5 2.6 M${b.cx + 2.8} 28.2 l0.5 2.6 M${b.cx - 3.3} 29.6 Q${b.cx} 32.3 ${b.cx + 4.1} 29.4`}
            fill="none"
            stroke="#a89988"
            strokeWidth="0.38"
            opacity="0.72"
          />
        </g>
      )}
    </g>
  );
}

function Leg({
  look,
  x,
  back,
  wound,
  winter,
  pantsGradId,
  bootGradId,
}: {
  look: FigureLook;
  x: number;
  back: boolean;
  wound: boolean;
  winter: boolean;
  pantsGradId: string;
  bootGradId: string;
}) {
  const b = bodyFrame(look);
  const pants = back ? tone(look.pants, -0.24) : look.pants;
  const dark = tone(pants, -0.38);
  const hi = tone(pants, 0.18);
  const shoeLen = b.f ? 7.3 : 8.5;
  const KNEE = 79;
  const hw = b.legW / 2;

  return (
    <g className={back ? 'actor-leg-back' : 'actor-leg-front'} style={jointStyle(x, 58.5)}>
      {/* Anatomik uyluk (üstten dize doğru doğal daralma) */}
      <path
        d={`M${x - hw - 0.1} 58.0 L${x + hw + 0.2} 58.0 Q${x + hw + 0.65} 67.5 ${x + hw - 0.65} ${KNEE + 1.0} L${x - hw + 0.95} ${KNEE + 1.0} Q${x - hw - 0.4} 68.0 ${x - hw - 0.1} 58.0 Z`}
        fill={back ? pants : `url(#${pantsGradId})`}
        stroke={SOFT_EDGE}
        strokeWidth="0.36"
        strokeLinejoin="round"
      />
      <path d={`M${x - hw + 0.3} 58.4 L${x - 0.3} 58.4 L${x - 0.5} ${KNEE} L${x - hw + 0.8} ${KNEE} Z`} fill={dark} opacity="0.42" />
      {!back && (
        <path
          d={`M${x + hw - 0.5} 60.5 Q${x + hw - 0.2} 69 ${x + hw - 0.9} ${KNEE - 1.5}`}
          fill="none"
          stroke={hi}
          strokeWidth="0.44"
          opacity="0.52"
        />
      )}

      {/* Baldır ve diz eklemi */}
      <g className="actor-shin" style={jointStyle(x, KNEE)}>
        <path
          d={`M${x - hw + 0.95} ${KNEE - 1.4} L${x + hw - 0.65} ${KNEE - 1.4} Q${x + hw - 0.45} 87.5 ${x + hw - 1.05} 96.6 L${x + hw - 0.65} 98.2 L${x - hw + 0.9} 98.2 L${x - hw + 1.3} 96.2 Q${x - hw - 0.35} 85.8 ${x - hw + 0.95} ${KNEE - 1.4} Z`}
          fill={back ? pants : `url(#${pantsGradId})`}
          stroke={SOFT_EDGE}
          strokeWidth="0.36"
          strokeLinejoin="round"
        />
        {/* Diz kapağı yumuşak örtüşümü ve paça kırışıklıkları */}
        <ellipse cx={x + 0.1} cy={KNEE} rx={hw - 0.6} ry="1.9" fill={pants} opacity="0.88" />
        <path d={`M${x - hw + 1.0} ${KNEE} L${x - 0.5} ${KNEE} L${x - 0.5} 97.8 L${x - hw + 1.3} 97.8 Z`} fill={dark} opacity="0.42" />
        <path
          d={`M${x - 1.2} 77.0 Q${x} 77.8 ${x + 1.2} 77.2 M${x - 1.3} 94.0 Q${x} 94.7 ${x + 1.1} 94.1`}
          fill="none"
          stroke={DEEP_CREASE}
          strokeWidth="0.4"
          opacity="0.58"
        />

        {/* Anatomik deri bot (bilek eklemli, tabanı y=103.0 zemin çizgisinde) */}
        <g className="actor-foot" style={jointStyle(x, 99)}>
          <path
            d={`M${x - 2.6} 96.6 L${x + 2.1} 96.6 L${x + 2.4} 98.1 Q${x + shoeLen - 0.7} 98.8 ${x + shoeLen - 0.3} 101.4 L${x + shoeLen - 0.3} 103.0 L${x - 2.9} 103.0 L${x - 2.9} 98.0 Z`}
            fill={back ? tone(look.shoes, -0.18) : `url(#${bootGradId})`}
            stroke={SOFT_EDGE}
            strokeWidth="0.36"
            strokeLinejoin="round"
          />
          <path
            d={`M${x + 1.3} 97.6 l1.1 0.28 M${x + 1.9} 98.6 l1.1 0.28 M${x + 2.5} 99.5 l1.0 0.25`}
            stroke="#736a5f"
            strokeWidth="0.4"
            strokeLinecap="round"
          />
          <path d={`M${x - 2.8} 102.2 L${x + shoeLen - 0.4} 102.2`} stroke="#4f4840" strokeWidth="0.65" />
          <rect x={x - 2.8} y="102.0" width="2.3" height="1.0" fill="#100e0d" />
          {!back && (
            <path
              d={`M${x + 1.8} 98.9 Q${x + shoeLen - 1.4} 99.4 ${x + shoeLen - 1.0} 100.9`}
              fill="none"
              stroke={WARM_RIM}
              strokeWidth="0.42"
            />
          )}
          {winter && !back && (
            <path
              d={`M${x + 2.3} 101.8 Q${x + shoeLen - 1.6} 101.5 ${x + shoeLen - 0.6} 102.0`}
              fill="none"
              stroke="rgba(226, 234, 242, 0.52)"
              strokeWidth="0.5"
              strokeLinecap="round"
            />
          )}
        </g>

        {wound && (
          <g>
            <rect x={x - 2.7} y="79.5" width="5.4" height="4.6" rx="0.6" fill="#cfc7b9" stroke={SOFT_EDGE} strokeWidth="0.34" />
            <path d={`M${x - 2.3} 81.2 h4.6 M${x - 2.1} 82.7 h4.2`} stroke="#968d80" strokeWidth="0.35" />
            <ellipse cx={x + 0.5} cy="81.8" rx="1.5" ry="0.85" fill="#68241e" opacity="0.8" />
          </g>
        )}
      </g>
    </g>
  );
}

/**
 * İki nokta arasında anatomik olarak daralan kol kılıfı poligonu (boru çizgi yerine).
 */
function taperedSegmentPath(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const rm = (r1 + r2) * 0.53;
  return [
    `M ${(x1 + nx * r1).toFixed(2)} ${(y1 + ny * r1).toFixed(2)}`,
    `Q ${(mx + nx * rm).toFixed(2)} ${(my + ny * rm).toFixed(2)} ${(x2 + nx * r2).toFixed(2)} ${(y2 + ny * r2).toFixed(2)}`,
    `A ${r2.toFixed(2)} ${r2.toFixed(2)} 0 0 1 ${(x2 - nx * r2).toFixed(2)} ${(y2 - ny * r2).toFixed(2)}`,
    `Q ${(mx - nx * rm).toFixed(2)} ${(my - ny * rm).toFixed(2)} ${(x1 - nx * r1).toFixed(2)} ${(y1 - ny * r1).toFixed(2)}`,
    `A ${r1.toFixed(2)} ${r1.toFixed(2)} 0 0 1 ${(x1 + nx * r1).toFixed(2)} ${(y1 + ny * r1).toFixed(2)} Z`,
  ].join(' ');
}

function Arm({
  look,
  front,
  hold,
  warm,
  coatGradId,
  children,
}: {
  look: FigureLook;
  front: boolean;
  hold: boolean;
  warm: boolean;
  coatGradId: string;
  children?: React.ReactNode;
}) {
  const b = bodyFrame(look);
  const sleeve = front ? look.topColor : tone(look.topColor, -0.28);
  const sleeveShade = tone(sleeve, -0.36);
  const sx = front ? b.cx + 1.5 : b.cx - 2.0;
  const sy = 31.8;
  const elbowX = hold ? sx + 2.4 : front ? sx + 1.0 : sx - 1.4;
  const elbowY = hold ? 44.0 : 45.0;
  const wristX = hold ? sx + 9.8 : front ? sx + 2.3 : sx - 1.6;
  const wristY = hold ? 51.6 : 56.8;
  const hx = hold ? sx + 11.0 : front ? sx + 2.5 : sx - 1.6;
  const hy = hold ? 52.3 : 58.4;
  const handFill = warm ? '#332f2b' : look.skin;

  const rShoulder = b.armW * 0.56;
  const rElbow = b.armW * 0.47;
  const rWrist = b.armW * 0.36;
  const upperPath = taperedSegmentPath(sx, sy, rShoulder, elbowX, elbowY, rElbow);
  const forePath = taperedSegmentPath(elbowX, elbowY, rElbow * 0.96, wristX, wristY, rWrist);

  return (
    <g className={front ? 'actor-arm-front' : 'actor-arm-back'} style={jointStyle(sx, sy)}>
      {/* Ön kol + bilek manşeti + anatomik el + görev eşyaları (dirsekten eklemli) */}
      <g className="actor-forearm" style={jointStyle(elbowX, elbowY)}>
        <path
          d={forePath}
          fill={front ? `url(#${coatGradId})` : sleeve}
          stroke={SOFT_EDGE}
          strokeWidth="0.34"
          strokeLinejoin="round"
        />
        <path
          d={`M${elbowX - 0.7} ${elbowY + 0.9} L${wristX - 0.5} ${wristY + 0.7}`}
          fill="none"
          stroke={sleeveShade}
          strokeWidth="0.95"
          strokeLinecap="round"
          opacity="0.52"
        />
        {front && (
          <path
            d={`M${elbowX + 1.2} ${elbowY - 0.4} L${wristX + 0.9} ${wristY - 0.5}`}
            fill="none"
            stroke={WARM_RIM}
            strokeWidth="0.4"
            strokeLinecap="round"
          />
        )}
        {/* Manşet kenarı */}
        <line
          x1={wristX - 1.2}
          y1={wristY - 0.8}
          x2={wristX + 1.2}
          y2={wristY + 0.6}
          stroke={DEEP_CREASE}
          strokeWidth="0.6"
          strokeLinecap="round"
        />

        {/* Anatomik el */}
        <g className="actor-hand">
          <path
            d={
              hold
                ? `M${hx - 1.7} ${hy - 1.3} Q${hx + 0.6} ${hy - 1.9} ${hx + 1.8} ${hy - 0.5} Q${hx + 2.0} ${hy + 1.3} ${hx + 0.3} ${hy + 1.7} Q${hx - 1.5} ${hy + 1.5} ${hx - 1.7} ${hy - 1.3} Z`
                : `M${hx - 1.4} ${hy - 1.7} L${hx + 1.2} ${hy - 1.5} Q${hx + 1.7} ${hy + 0.6} ${hx + 0.7} ${hy + 2.1} Q${hx - 0.8} ${hy + 2.2} ${hx - 1.5} ${hy + 0.4} Z`
            }
            fill={handFill}
            stroke={SOFT_EDGE}
            strokeWidth="0.32"
            strokeLinejoin="round"
          />
          <path
            d={
              hold
                ? `M${hx - 0.4} ${hy - 1.5} Q${hx + 0.8} ${hy - 2.2} ${hx + 1.4} ${hy - 1.3}`
                : `M${hx + 0.8} ${hy - 0.8} Q${hx + 1.8} ${hy + 0.2} ${hx + 1.3} ${hy + 1.0}`
            }
            fill={look.skin}
            stroke={SOFT_EDGE}
            strokeWidth="0.28"
            strokeLinecap="round"
          />
          {warm && (
            <circle cx={hx + (hold ? 1.2 : 0.3)} cy={hy + (hold ? 0.2 : 1.6)} r="0.68" fill={look.skin} />
          )}
        </g>

        {children}
      </g>

      {/* Anatomik üst kol (deltoid omuz başından dirseğe daralan) */}
      <path
        d={upperPath}
        fill={front ? `url(#${coatGradId})` : sleeve}
        stroke={SOFT_EDGE}
        strokeWidth="0.36"
        strokeLinejoin="round"
      />
      <path
        d={`M${sx - 1.0} ${sy + 1.4} L${elbowX - 0.9} ${elbowY - 0.4}`}
        fill="none"
        stroke={sleeveShade}
        strokeWidth="1.0"
        strokeLinecap="round"
        opacity="0.48"
      />
      {front && (
        <path
          d={`M${elbowX - 1.1} ${elbowY - 0.6} Q${elbowX} ${elbowY + 0.3} ${elbowX + 1.0} ${elbowY - 0.4}`}
          fill="none"
          stroke={DEEP_CREASE}
          strokeWidth="0.42"
          opacity="0.6"
        />
      )}
      {front && look.extras.includes('sportStripes') && (
        <path
          d={`M${sx + 0.7} 32.4 L${elbowX + 0.7} ${elbowY - 1.2}`}
          stroke="#c8c0b4"
          strokeWidth="0.65"
          strokeDasharray="1.8 0.8"
          opacity="0.72"
        />
      )}
      {front && (
        <path
          d={`M${sx + 1.4} 32.2 L${elbowX + 1.4} ${elbowY}`}
          fill="none"
          stroke={WARM_RIM}
          strokeWidth="0.4"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

export function figureLook(c: Character): FigureLook {
  return FIGURE_LOOKS[c.archetype];
}

/** Arketipin cinsiyeti (portre ve figür aynı kişiyi gösterir). */
export function figureSex(c: Character): 'f' | 'm' {
  return ARCHETYPES[c.archetype].gender === 'Kadın' ? 'f' : 'm';
}

interface ActorFigureProps {
  character: Character;
  pose: ActorPose;
  gait: ActorGait;
  winter: boolean;
  /** Sakin ev içi sahnelerde (dinlenme, sohbet, ısınma) sırt çantası ve dışarı ekipmanını gizler. */
  indoorCalm?: boolean;
}

/**
 * Karakter figürü: varsayılan olarak gerçek zamanlı 3B (eklemli insan modeli, three.js).
 * 3B motor yüklenene kadar, WebGL yoksa ya da oyuncu 2B'yi seçtiyse eski SVG figür çizilir.
 */
export function SurvivorActorFigure(props: ActorFigureProps) {
  const mode = useFigureMode();
  const status = useEngineStatus();
  useEffect(() => {
    if (mode === '3d') loadEngine();
  }, [mode]);
  if (mode === '3d' && status === 'ready') return <SurvivorActorFigure3D {...props} />;
  return <SurvivorActorFigureSvg {...props} />;
}

/**
 * Karakter vitrini: seçili karakter stüdyo ışığında, büyük ve sürükleyerek döndürülebilir 3B model.
 * 3B kapalıysa ya da yüklenemezse `fallback` (ör. portre) gösterilir.
 */
export function SurvivorShowcase({
  character,
  pose,
  gait,
  winter,
  fallback,
  className = '',
}: {
  character: Character;
  pose: ActorPose;
  gait: ActorGait;
  winter: boolean;
  fallback?: ReactNode;
  className?: string;
}) {
  const mode = useFigureMode();
  const status = useEngineStatus();
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<FigureHandle | null>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const params = { character, pose, gait, winter, indoorCalm: false };
  const latest = useRef(params);
  latest.current = params;
  useEffect(() => {
    if (mode === '3d') loadEngine();
  }, [mode]);
  const ready = mode === '3d' && status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const m = engineModule();
    if (!m || !ref.current) return;
    handle.current = m.mountFigure(ref.current, latest.current, markEngineFailed, { studio: true });
    return () => {
      handle.current?.dispose();
      handle.current = null;
    };
  }, [ready]);
  useEffect(() => {
    handle.current?.update({ character, pose, gait, winter, indoorCalm: false });
  }, [character, pose, gait, winter]);
  if (!ready) return <div className={`figure-showcase is-fallback ${className}`}>{fallback}</div>;
  return (
    <div className={`figure-showcase ${className}`}>
      <canvas
        ref={ref}
        className="figure-showcase-canvas"
        aria-label={`${character.name}: 3B görünüm, sürükleyerek döndür`}
        role="img"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          handle.current?.rotate((e.clientX - d.x) * 0.013);
          d.x = e.clientX;
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <span className="figure-showcase-hint" aria-hidden="true">
        ⟲ sürükle
      </span>
    </div>
  );
}

function SurvivorActorFigure3D({ character, pose, gait, winter, indoorCalm = false }: ActorFigureProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<FigureHandle | null>(null);
  const params = { character, pose, gait, winter, indoorCalm };
  const latest = useRef(params);
  latest.current = params;
  useEffect(() => {
    const m = engineModule();
    if (!m || !ref.current) return;
    handle.current = m.mountFigure(ref.current, latest.current, markEngineFailed);
    if (!handle.current) markEngineFailed();
    return () => {
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);
  useEffect(() => {
    handle.current?.update({ character, pose, gait, winter, indoorCalm });
  }, [character, pose, gait, winter, indoorCalm]);
  const look = figureLook(character);
  return (
    <canvas
      ref={ref}
      className={`actor-svg actor-3d pose-${pose} gait-${gait} sex-${look.sex}`}
      width={62}
      height={102}
      aria-hidden="true"
      data-sex={look.sex}
      data-look={character.archetype}
    />
  );
}

function SurvivorActorFigureSvg({
  character,
  pose: rawPose,
  gait,
  winter,
  indoorCalm = false,
}: {
  character: Character;
  pose: ActorPose;
  gait: ActorGait;
  winter: boolean;
  /** Sakin ev içi sahnelerde (dinlenme, sohbet, ısınma) sırt çantası ve dışarı ekipmanını gizler. */
  indoorCalm?: boolean;
}) {
  const pose = basePose(rawPose);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `${character.id}_${rawUid}`;
  const look = figureLook(character);
  const b = bodyFrame(look);
  const mood = resolveFaceMood(character, pose);
  const armor =
    character.equipment.armor === 'armorVest' ||
    character.equipment.armor === 'riotGear' ||
    character.equipment.armor === 'motoJacket';
  const warm = character.equipment.armor === 'warmCoat' || winter;
  const pack =
    !indoorCalm &&
    (look.extras.includes('backpack') ||
      character.equipment.pack === 'tacticalPack' ||
      character.orders.night.kind === 'scavenge' ||
      pose === 'scavenge' ||
      ['run', 'sneak', 'crouch', 'search', 'searchLow', 'listen', 'forceDoor'].includes(rawPose));
  const weapon = character.equipment.weapon;
  const longGun = weapon === 'rifle' || weapon === 'shotgun' || weapon === 'crossbow';
  const hold = !['walk', 'climb', 'chat', 'rest'].includes(pose);
  const cane = look.extras.includes('cane') && !hold && pose !== 'climb';
  const phaseSec = actorPhaseSeconds(character.id);
  const coldBreath = winter || gait === 'shiver';

  const coatGradId = `coat_${uid}`;
  const skinGradId = `skin_${uid}`;
  const pantsGradId = `pants_${uid}`;
  const bootGradId = `boot_${uid}`;
  const shadowGradId = `shd_${uid}`;
  const beamGradId = `beam_${uid}`;
  const volFilterId = `vol_${uid}`;

  return (
    <svg
      className={`actor-svg pose-${pose} gait-${gait} mood-${mood} sex-${look.sex} ${look.old ? 'age-old' : ''} ${winter ? 'is-winter' : ''}`}
      style={{ ['--actor-phase' as string]: `${phaseSec}s` }}
      viewBox="0 0 68 112"
      width="62"
      height="102"
      aria-hidden="true"
      data-sex={look.sex}
      data-look={character.archetype}
    >
      <defs>
        <linearGradient id={coatGradId} x1="0" y1="0.1" x2="1" y2="0.22">
          <stop offset="0%" stopColor={tone(look.topColor, -0.44)} />
          <stop offset="46%" stopColor={look.topColor} />
          <stop offset="86%" stopColor={tone(look.topColor, 0.14)} />
          <stop offset="100%" stopColor={tone(look.topColor, 0.22)} />
        </linearGradient>
        <linearGradient id={skinGradId} x1="0" y1="0.18" x2="1" y2="0.32">
          <stop offset="0%" stopColor={tone(look.skin, -0.32)} />
          <stop offset="46%" stopColor={look.skin} />
          <stop offset="100%" stopColor={tone(look.skin, 0.14)} />
        </linearGradient>
        <linearGradient id={pantsGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={tone(look.pants, -0.36)} />
          <stop offset="56%" stopColor={look.pants} />
          <stop offset="100%" stopColor={tone(look.pants, 0.14)} />
        </linearGradient>
        <linearGradient id={bootGradId} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0%" stopColor={tone(look.shoes, -0.3)} />
          <stop offset="60%" stopColor={look.shoes} />
          <stop offset="100%" stopColor={tone(look.shoes, 0.22)} />
        </linearGradient>
        <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(4, 3, 2, 0.86)" />
          <stop offset="58%" stopColor="rgba(4, 3, 2, 0.48)" />
          <stop offset="100%" stopColor="rgba(4, 3, 2, 0)" />
        </radialGradient>
        <linearGradient id={beamGradId} x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%" stopColor="rgba(248, 212, 152, 0.28)" />
          <stop offset="55%" stopColor="rgba(238, 194, 128, 0.1)" />
          <stop offset="100%" stopColor="rgba(238, 194, 128, 0)" />
        </linearGradient>
        {/* Yumuşak tepe-ön hacim ışığı: figürü kesit arka planına entegre eder */}
        <filter id={volFilterId} x="-12%" y="-6%" width="124%" height="112%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.05" result="bump" />
          <feDiffuseLighting in="bump" surfaceScale="1.35" diffuseConstant="1.0" lightingColor="#f7e8d2" result="light">
            <feDistantLight azimuth="235" elevation="52" />
          </feDiffuseLighting>
          <feBlend in="SourceGraphic" in2="light" mode="soft-light" result="lit" />
          <feComposite in="lit" in2="SourceAlpha" operator="in" />
        </filter>
      </defs>

      {/* Çift katmanlı yumuşak zemin temas gölgesi (ambient occlusion + yayılı gölge) */}
      <ellipse className="actor-floor-shadow-outer" cx="35" cy="103.5" rx="16.5" ry="4.2" fill={`url(#${shadowGradId})`} />
      <ellipse className="actor-floor-shadow" cx="35" cy="103.0" rx="9.8" ry="1.9" fill="rgba(4, 3, 2, 0.78)" />

      <g className="actor-body-root" filter={`url(#${volFilterId})`} style={jointStyle(35, 99)}>
        <Leg look={look} x={b.cx - 3.3} back wound={false} winter={winter} pantsGradId={pantsGradId} bootGradId={bootGradId} />
        <Leg look={look} x={b.cx + 3.3} back={false} wound={character.wound > 0} winter={winter} pantsGradId={pantsGradId} bootGradId={bootGradId} />

        {/* Hiyerarşik üst gövde (bel eklemi pivotu): gövde eğildiğinde çanta, omuzlar, kollar ve boyun/baş birlikte hareket eder */}
        <g className="actor-torso" style={jointStyle(b.cx, 55)}>
          {pack && (
            <g className="actor-backpack">
              <path
                d={`M${b.shL - 6.8} 33.2 Q${b.shL - 7.4} 31.0 ${b.shL - 4.2} 31.0 L${b.shL + 0.8} 31.0 L${b.shL + 0.8} 55.8 L${b.shL - 5.8} 55.8 Q${b.shL - 7.5} 55.8 ${b.shL - 7.2} 52.8 Z`}
                fill="#423b32"
                stroke={SOFT_EDGE}
                strokeWidth="0.4"
              />
              <path d={`M${b.shL - 5.9} 43.6 h5.5 v7.2 h-5.5 Z`} fill="#322c25" stroke={SOFT_EDGE} strokeWidth="0.32" />
              <rect x={b.shL - 4.2} y="46.0" width="1.35" height="1.7" rx="0.2" fill="#8b8173" />
              {warm && (
                <g>
                  <rect
                    x={b.shL - 6.9}
                    y="28.3"
                    width="7.7"
                    height="3.2"
                    rx="1.15"
                    fill="#61584d"
                    stroke={SOFT_EDGE}
                    strokeWidth="0.32"
                  />
                  <path d={`M${b.shL - 4.7} 28.3 v3.2 M${b.shL - 1.5} 28.3 v3.2`} stroke="#25201b" strokeWidth="0.5" />
                </g>
              )}
            </g>
          )}

          <Arm look={look} front={false} hold={false} warm={warm} coatGradId={coatGradId} />
          <Torso look={look} armor={armor} warm={warm} slungLongGun={longGun && pose !== 'guard'} coatGradId={coatGradId} />

          <g transform="translate(35.0 28.4) scale(0.92) translate(-35.0 -28.4)">
            <Head
              look={look}
              pose={pose}
              mood={mood}
              coldBreath={coldBreath}
              headBandage={character.wound >= 2}
              ill={character.illness > 0}
              skinGradId={skinGradId}
            />
          </g>

          <Arm look={look} front hold={hold} warm={warm} coatGradId={coatGradId}>
          {cane && (
            <g className="actor-prop-cane">
              <path
                d={`M${b.cx + 4.4} 58 L${b.cx + 6.4} 102.6`}
                stroke="#43382e"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
              <path
                d={`M${b.cx + 2.0} 57.6 Q${b.cx + 4.2} 55.4 ${b.cx + 5.2} 58`}
                fill="none"
                stroke="#645648"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Görev eşyaları ön elde */}
          <g transform="translate(-5 -3)">
            {pose === 'guard' && (
              <g className="actor-prop-guard">
                {longGun ? (
                  <g>
                    <path d="M36.8 57.6 L45.2 55.2 L45.8 57.8 L37.6 60.4 Z" fill="#523e2c" stroke={SOFT_EDGE} strokeWidth="0.34" />
                    <path d="M45.0 55.2 L61.6 50.8 L62.1 52.5 L45.6 57.2 Z" fill="#272625" stroke={SOFT_EDGE} strokeWidth="0.34" />
                    <path d="M49.5 56.2 L50.4 59.8 L48.4 60.2 L47.8 56.6 Z" fill="#1f1d1c" />
                  </g>
                ) : (
                  <rect x="50" y="53.4" width="7.2" height="2.9" rx="0.7" fill="#2d2b28" stroke={SOFT_EDGE} strokeWidth="0.32" />
                )}
                <polygon
                  className="actor-flashlight-cone"
                  points="56.5,53.6 96,39 96,69"
                  fill={`url(#${beamGradId})`}
                  style={jointStyle(56.5, 53.6)}
                />
              </g>
            )}

            {pose === 'scavenge' && (
              <g className="actor-prop-scavenge">
                <path
                  d="M49.6 58.6 L57.4 45.4 Q58.8 43.2 60.6 44.8 L59.4 46.2"
                  fill="none"
                  stroke="#5f5b56"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
                <path d="M50.4 57.8 L56.8 46.6" stroke={WARM_RIM} strokeWidth="0.38" />
              </g>
            )}

            {pose === 'craft' && (
              <g className="actor-prop-hammer">
                <line x1="51.8" y1="56.2" x2="56.6" y2="43.8" stroke="#685642" strokeWidth="1.85" strokeLinecap="round" />
                <path
                  d="M54.2 44.4 C53.4 41.6 56.2 40.0 58.8 41.2 L57.1 42.9 L58.1 44.1 L59.8 42.5 C60.6 44.5 58.5 46.6 55.8 45.6 Z"
                  fill="#7c7a76"
                  stroke={SOFT_EDGE}
                  strokeWidth="0.34"
                />
                <g className="actor-sparks">
                  <circle cx="62" cy="54" r="1.05" fill="#f0ad62" />
                  <circle cx="65.2" cy="48.8" r="0.82" fill="#d9823b" />
                  <circle cx="58.8" cy="47.8" r="0.9" fill="#f7d9ab" />
                </g>
              </g>
            )}

            {pose === 'clearPanels' && (
              <g className="actor-prop-broom">
                <line x1="45.6" y1="49.2" x2="62.4" y2="66.2" stroke="#6f5840" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M59.4 67.8 L65.2 63.2 L67.6 66.4 L61.4 71.2 Z" fill="#3e3934" stroke={SOFT_EDGE} strokeWidth="0.34" />
                <g className="actor-snow-sweep">
                  <circle cx="66.5" cy="62.4" r="1.05" fill="rgba(232, 240, 250, 0.8)" />
                  <circle cx="69.2" cy="65.6" r="0.8" fill="rgba(222, 234, 248, 0.68)" />
                  <circle cx="64.8" cy="70.2" r="0.9" fill="rgba(236, 244, 252, 0.74)" />
                </g>
              </g>
            )}

            {pose === 'water' && (
              <g className="actor-prop-water">
                <rect x="49.2" y="54.2" width="8.6" height="10.8" rx="1.3" fill="#4f6370" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <path d="M51.4 54.2 V52.4 H55.6 V54.2" fill="none" stroke="#38454e" strokeWidth="1.15" />
                <rect x="55.2" y="52.2" width="1.9" height="1.4" rx="0.3" fill="#b46a52" />
                <path d="M50.4 59.8 Q53.5 58.8 56.6 59.8" fill="none" stroke="rgba(196, 224, 242, 0.7)" strokeWidth="0.85" />
              </g>
            )}

            {pose === 'garden' && (
              <g className="actor-prop-garden">
                <path d="M50 53.6 L58 55 L56.6 61 L49.4 59.6 Z" fill="#596058" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <line x1="58" y1="55.6" x2="62.4" y2="58.4" stroke="#596058" strokeWidth="1.4" />
                <circle className="actor-water-drop d1" cx="62.6" cy="62" r="0.9" fill="#b8c8d4" />
                <circle className="actor-water-drop d2" cx="61" cy="66" r="0.8" fill="#b8c8d4" />
              </g>
            )}

            {pose === 'radio' && (
              <g className="actor-prop-radio">
                <rect x="49" y="50" width="8.4" height="10" rx="1.1" fill="#736e66" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <line x1="50.6" y1="53.4" x2="55.8" y2="53.4" stroke="#262320" strokeWidth="0.85" />
                <line x1="50.6" y1="56.6" x2="55" y2="56.6" stroke="#262320" strokeWidth="0.85" />
                <circle cx="56.0" cy="51.8" r="0.6" fill="#8fd19e" />
              </g>
            )}

            {pose === 'treat' && (
              <g className="actor-prop-treat">
                <rect x="49" y="51.6" width="9.4" height="6.8" rx="1.2" fill="#b5afa5" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <line x1="53.7" y1="52.8" x2="53.7" y2="57.2" stroke="#752821" strokeWidth="1.35" />
                <line x1="51.5" y1="55" x2="55.9" y2="55" stroke="#752821" strokeWidth="1.35" />
              </g>
            )}

            {pose === 'warm' && (
              <g className="actor-prop-mug">
                <rect x="50.4" y="51.6" width="5.8" height="6.6" rx="0.85" fill="#8a8278" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <path d="M56.2 53.0 Q58.2 53.2 58.0 55.2 Q57.8 56.8 56.2 56.8" fill="none" stroke="#6e685f" strokeWidth="0.8" />
                <path
                  className="actor-mug-steam"
                  d="M53.2 49.8 Q51.6 46.4 53.8 43.4"
                  fill="none"
                  stroke="rgba(228, 218, 202, 0.52)"
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
              </g>
            )}

            {pose === 'cook' && (
              <g className="actor-prop-cook">
                <line x1="46" y1="54.2" x2="51" y2="54.2" stroke="#24211e" strokeWidth="1.7" strokeLinecap="round" />
                <path d="M50.5 52.2 H61.5 L59.8 57.6 H52.2 Z" fill="#3a3734" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <ellipse cx="56" cy="52.4" rx="4.8" ry="1.25" fill="#b57a45" />
                <line x1="56.4" y1="52.2" x2="60.8" y2="44.8" stroke="#787168" strokeWidth="1.2" strokeLinecap="round" />
                <path
                  className="actor-mug-steam"
                  d="M54 50 Q52.4 46 54.6 42.6"
                  fill="none"
                  stroke="rgba(228, 218, 204, 0.62)"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
                <path
                  className="actor-mug-steam s2"
                  d="M58 49.4 Q56.6 45.4 58.6 42"
                  fill="none"
                  stroke="rgba(228, 218, 204, 0.46)"
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
              </g>
            )}

            {pose === 'eat' && (
              <g className="actor-prop-eat">
                <path d="M49.4 52.8 Q54.2 59.4 59 52.8 Z" fill="#5e574f" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <ellipse cx="54.2" cy="52.8" rx="4.5" ry="1.35" fill="#b57a45" stroke={SOFT_EDGE} strokeWidth="0.3" />
                <line x1="55.2" y1="52.4" x2="58.6" y2="46.2" stroke="#a49d94" strokeWidth="1.15" strokeLinecap="round" />
                <path
                  className="actor-mug-steam"
                  d="M53.6 50.2 Q52 46.6 54.2 43.8"
                  fill="none"
                  stroke="rgba(228, 218, 204, 0.56)"
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
              </g>
            )}

            {pose === 'drink' && (
              <g className="actor-prop-drink">
                <rect x="50.4" y="50.4" width="6.2" height="7.8" rx="1.1" fill="#6d767d" stroke={SOFT_EDGE} strokeWidth="0.36" />
                <rect x="52" y="48.8" width="3" height="1.8" rx="0.35" fill="#94908a" stroke={SOFT_EDGE} strokeWidth="0.3" />
                <path d="M51.2 54.4 H55.8" stroke="#c2d0d8" strokeWidth="1.0" />
                <circle className="actor-water-drop d1" cx="54.2" cy="46.6" r="0.9" fill="#b8c8d4" />
                <circle className="actor-water-drop d2" cx="56.6" cy="48.4" r="0.75" fill="#b8c8d4" />
              </g>
            )}
          </g>
        </Arm>
        </g>
      </g>
    </svg>
  );
}
