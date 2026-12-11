// Sığınaktaki tam boy karakter figürü. Her figür, karakterin profil portresiyle (public/art/characters/*.jpg)
// birebir aynı kişiyi ve aynı karakalem / kömür (charcoal & graphite chiaroscuro) çizim tekniğini taşır:
// - Düz vektör renkleri yerine çok duraklı chiaroscuro gradyanları, kömür siyahı (#110f0d), grafit gri tonları,
//   tebeşir beyazı vurgular (#dfd8cd) ve portrelerin sağ konturundaki sıcak kehribar kenar ışığı (#d99456).
// - Gerçek eklem merkezli (kalça → diz → bilek, omuz → dirsek → el, bel → boyun) iskelet hiyerarşisi.
// - Canlı göz kırpma, duruma duyarlı yüz ifadesi, kışın ağızdan çıkan nefes buğusu ve detaylı görev ekipmanları.
import { ARCHETYPES, type ArchetypeId, type Character } from '@kusatma/rules';
import { useId, type CSSProperties } from 'react';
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
  /** Omuz genişliği çarpanı (1 = ortalama). */
  build: number;
  /** Yaşlılıkta öne eğiklik ve derin yüz çizgileri. */
  old?: boolean;
  /** Karakalem kâğıt/ten orta tonu */
  skin: string;
  /** Saç kömür/grafit tonu */
  hair: string;
  hairStyle: HairStyle;
  beard?: 'stubble' | 'full';
  beardColor?: string;
  /** Alın/kaş/elmacık özel portre izi */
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
 * Portrelerden (public/art/characters/*.jpg) birebir alınan karakalem/grafit tonları ve detaylar.
 * Tüm tonlar monokrom grafit-kömür skalasında, sıcak kehribar kenar ışığıyla (#d99456) aydınlanır.
 */
export const FIGURE_LOOKS: Record<ArchetypeId, FigureLook> = {
  doctor: {
    sex: 'f',
    build: 0.92,
    skin: '#aba49b',
    hair: '#1c1917',
    hairStyle: 'bunLow',
    faceMark: 'soot',
    top: 'labcoat',
    topColor: '#969087',
    hem: 82,
    open: true,
    under: '#23211f',
    pants: '#2e2c2a',
    shoes: '#171514',
    extras: ['stethoscope'],
  },
  mechanic: {
    sex: 'm',
    build: 1.12,
    skin: '#9e978e',
    hair: '#1e1b19',
    hairStyle: 'short',
    beard: 'stubble',
    beardColor: '#24201d',
    faceMark: 'grease',
    top: 'workJacket',
    topColor: '#47433e',
    hem: 64,
    under: '#2d2a27',
    pants: '#292725',
    shoes: '#161413',
    extras: ['sleevePatch'],
  },
  cook: {
    sex: 'f',
    build: 1.03,
    skin: '#a49d93',
    hair: '#45413c',
    hairStyle: 'bunGrey',
    faceMark: 'wrinkles',
    top: 'cardigan',
    topColor: '#56514b',
    hem: 66,
    under: '#383430',
    pants: '#302d2a',
    shoes: '#1a1816',
    extras: ['apron'],
  },
  veteran: {
    sex: 'm',
    build: 1.1,
    skin: '#9c958c',
    hair: '#69645d',
    hairStyle: 'crew',
    beard: 'stubble',
    beardColor: '#57524c',
    faceMark: 'browScar',
    top: 'fieldJacket',
    topColor: '#4c4842',
    hem: 65,
    under: '#2e2c29',
    pants: '#32302d',
    shoes: '#171615',
    extras: ['epaulette'],
  },
  engineer: {
    sex: 'f',
    build: 0.9,
    skin: '#ada69c',
    hair: '#221f1c',
    hairStyle: 'tiedBack',
    faceMark: 'soot',
    top: 'parka',
    topColor: '#4e4a44',
    hem: 68,
    under: '#2f2d2a',
    pants: '#2b2927',
    shoes: '#181615',
    extras: ['glasses', 'headlamp', 'radio'],
  },
  merchant: {
    sex: 'm',
    build: 1.04,
    skin: '#9d968d',
    hair: '#524e48',
    hairStyle: 'flatcap',
    beard: 'full',
    beardColor: '#66615a',
    faceMark: 'wrinkles',
    top: 'overcoat',
    topColor: '#3c3935',
    hem: 80,
    under: '#242220',
    pants: '#282624',
    shoes: '#161413',
    extras: ['scarf', 'satchel'],
  },
  athlete: {
    sex: 'm',
    build: 1.08,
    skin: '#a39c92',
    hair: '#1f1c1a',
    hairStyle: 'short',
    beard: 'stubble',
    beardColor: '#332f2b',
    faceMark: 'soot',
    top: 'puffer',
    topColor: '#48443f',
    hem: 62,
    under: '#292725',
    pants: '#2b2927',
    shoes: '#191716',
    extras: ['backpack', 'sportStripes'],
  },
  journalist: {
    sex: 'f',
    build: 0.9,
    skin: '#aea79d',
    hair: '#26221f',
    hairStyle: 'wavyShoulder',
    faceMark: 'soot',
    top: 'fieldJacket',
    topColor: '#4f4a44',
    hem: 66,
    open: true,
    under: '#2e2b28',
    pants: '#2d2b29',
    shoes: '#191716',
    extras: ['pressBadge'],
  },
  student: {
    sex: 'f',
    build: 0.86,
    skin: '#b0a99f',
    hair: '#1b1816',
    hairStyle: 'bobMessy',
    faceMark: 'youth',
    top: 'hoodie',
    topColor: '#3f3c38',
    hem: 63,
    under: '#252321',
    pants: '#2a2826',
    shoes: '#181615',
    extras: ['scarf', 'backpack', 'sleevePatch'],
  },
  retiree: {
    sex: 'm',
    build: 0.98,
    old: true,
    skin: '#a19a90',
    hair: '#c8c2b8',
    hairStyle: 'whiteReceding',
    beard: 'full',
    beardColor: '#cfc9bf',
    faceMark: 'wrinkles',
    top: 'cardigan',
    topColor: '#5c5750',
    hem: 66,
    under: '#34312d',
    pants: '#312e2b',
    shoes: '#1b1917',
    extras: ['plaidScarf', 'cane'],
  },
};

const CHARCOAL_INK = '#110f0d';
const BODY_WIDEN = 1.16;
const GRAPHITE_DARK = '#211e1b';
const CHALK_HIGHLIGHT = '#ded7cc';
const AMBER_RIM = '#d99456';

/** Rengi koyulaştır/aç (-1..1). */
function tone(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Karakter kimliğinden deterministik animasyon faz kayması (-3.8s .. 0s): kimse robot gibi aynı anda nefes alıp göz kırpmaz. */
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

/** Cinsiyete göre anatomik gövde ölçüleri (sağa bakan 3/4 karakalem duruş). */
function bodyFrame(look: FigureLook) {
  const f = look.sex === 'f';
  const sh = (f ? 6.8 : 8.4) * look.build;
  const cx = 34.6;
  return {
    f,
    cx,
    shL: cx - sh,
    shR: cx + sh * 0.92,
    chestR: cx + sh * (f ? 1.16 : 1.05),
    waistL: cx - (f ? 5.0 : 6.6) * look.build,
    waistR: cx + (f ? 5.4 : 7.0) * look.build,
    hipL: cx - (f ? 7.6 : 7.2) * look.build,
    hipR: cx + (f ? 7.6 : 7.2) * look.build,
    limb: f ? 5.0 : 6.0,
    leg: f ? 6.5 : 7.5,
  };
}

const jointStyle = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${x}px ${y}px`,
  transformBox: 'view-box',
});

function Hair({ look, layer }: { look: FigureLook; layer: 'back' | 'front' }) {
  const c = look.hair;
  const dark = tone(c, -0.38);
  const hi = look.old ? '#ebe5dc' : tone(c, 0.28);
  switch (look.hairStyle) {
    case 'bunLow':
      return layer === 'back' ? (
        <g>
          <ellipse cx="28.9" cy="18.4" rx="3.5" ry="3.1" fill={c} stroke={CHARCOAL_INK} strokeWidth="0.75" />
          <path d="M26.6 17.4 Q28.8 16.2 31.2 18.8 M27.1 19.6 Q29.4 18.8 31 20.2" fill="none" stroke={dark} strokeWidth="0.5" />
          <path d="M27.4 20.6 Q26.2 23.4 27.8 25.2 M29.4 21.2 Q28.8 23.8 30 25" fill="none" stroke={c} strokeWidth="0.75" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path
            d="M30 16.6 Q29.2 8.1 35.6 8.0 Q41.1 8.3 41.0 13.3 Q37.8 10.6 34.2 12.0 Q32.8 15.6 32.3 19.8 Q30.4 19.0 30 16.6 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d="M33.6 13.2 Q34.4 17.8 33.4 22.6 M40.4 12.6 Q41.6 16.8 40.5 21.4" fill="none" stroke={c} strokeWidth="0.85" strokeLinecap="round" />
          <path d="M31.6 10.4 Q35.2 9.0 39.4 10.6 M32.4 12.2 Q31.2 15.8 31.8 19.2" fill="none" stroke={hi} strokeWidth="0.45" />
          <path d="M38.2 8.7 Q40.8 9.8 41.1 13.2" fill="none" stroke={AMBER_RIM} strokeWidth="0.58" opacity="0.88" />
        </g>
      );
    case 'bunGrey':
      return layer === 'back' ? (
        <g>
          <ellipse cx="29.6" cy="13.2" rx="3.5" ry="3.1" fill={c} stroke={CHARCOAL_INK} strokeWidth="0.75" />
          <path d="M27.4 13.0 Q29.6 11.8 31.6 13.6" fill="none" stroke="#9e978e" strokeWidth="0.5" />
        </g>
      ) : (
        <g>
          <path
            d="M30.1 16.8 Q29.4 8.5 35.6 8.4 Q40.9 8.6 40.8 13.1 Q37.5 10.9 34.0 12.1 Q32.7 15.0 32.3 18.6 Q30.5 18.2 30.1 16.8 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d="M32.4 9.6 Q36.0 9.1 39.8 11.0 M31.6 11.4 Q34.4 10.6 37.6 11.4" fill="none" stroke="#b5aea4" strokeWidth="0.6" />
          <path d="M40.3 12.6 Q41.3 16.2 40.4 19.6" fill="none" stroke={c} strokeWidth="0.65" />
          <path d="M37.8 8.8 Q40.6 9.8 40.8 12.8" fill="none" stroke={AMBER_RIM} strokeWidth="0.52" opacity="0.82" />
        </g>
      );
    case 'tiedBack':
      return layer === 'back' ? (
        <path
          d="M30.4 12.6 Q27.2 14.6 27.4 20 Q27.6 23.2 26.6 25 Q29.4 23.6 29.8 19.8 Q30.2 16.4 31 14"
          fill={c}
          stroke={CHARCOAL_INK}
          strokeWidth="0.75"
        />
      ) : (
        <g>
          <path
            d="M30.2 16.4 Q29.6 8.4 35.6 8.3 Q40.9 8.5 40.8 12.8 Q37.6 10.6 34 11.8 Q33 14.6 32.6 18.6 Q30.6 18.2 30.2 16.4 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d="M32.0 10.0 Q35.8 9.0 39.6 10.4" fill="none" stroke={hi} strokeWidth="0.45" />
        </g>
      );
    case 'wavyShoulder':
      return layer === 'back' ? (
        <path
          d="M30.2 13 Q28.0 16.6 28.4 21.2 Q28.2 25.6 26.4 28.8 Q29.6 29.8 32.2 27.8 Q33.8 25.8 33.6 22.4 Z"
          fill={c}
          stroke={CHARCOAL_INK}
          strokeWidth="0.75"
        />
      ) : (
        <g>
          <path
            d="M30 17 Q29.2 8.2 35.6 8.1 Q41.3 8.4 41.1 13.4 Q39.4 11.8 37.6 12.0 Q35.2 11.4 34 13 Q33.1 17.2 33.8 22.0 Q31.4 21.2 30 17 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d="M40.3 12.4 Q41.6 15.8 40.7 19.2" fill="none" stroke={c} strokeWidth="1.25" strokeLinecap="round" />
          <path d="M31.6 11.6 Q30.8 16.2 32.2 20.6 M33.2 9.4 Q36.8 8.8 39.8 10.8" fill="none" stroke={hi} strokeWidth="0.5" />
          <path d="M38.4 8.6 Q41.0 10.0 41.1 13.4" fill="none" stroke={AMBER_RIM} strokeWidth="0.58" opacity="0.86" />
        </g>
      );
    case 'bobMessy':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M29.6 19.8 Q28.4 7.8 35.8 7.8 Q41.9 8.1 41.3 13.9 L40 12.8 L39.1 14.1 L38 12.5 Q35.4 12.5 33.9 14.0 Q33.5 18.2 33.3 21.6 Q30.8 21.6 29.6 19.8 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path
            d="M31 10.4 L30.1 9.0 M36.4 8.0 L36.9 6.8 M33.6 8.4 L32.9 7.2 M34.8 12.2 Q36.2 14.4 35.6 16.2"
            stroke={c}
            strokeWidth="0.75"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M32.0 9.6 Q35.6 8.6 39.4 10.2" fill="none" stroke={hi} strokeWidth="0.45" />
          <path d="M30.2 11.2 Q29.4 15.2 30.4 18.6" fill="none" stroke={AMBER_RIM} strokeWidth="0.5" opacity="0.75" />
        </g>
      );
    case 'short':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.3 15.8 Q29.9 8.4 35.6 8.4 Q40.7 8.6 40.9 12.4 Q38.2 11.0 35.2 11.7 Q33.2 12.3 32.5 16.6 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d="M31.6 10.6 Q34.8 9.2 38.8 10.0 M32.4 12.0 Q35.2 10.6 39.6 11.2" fill="none" stroke={hi} strokeWidth="0.48" />
          <path d="M38.2 8.7 Q40.6 9.8 40.8 12.3" fill="none" stroke={AMBER_RIM} strokeWidth="0.52" opacity="0.82" />
        </g>
      );
    case 'crew':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.4 15.6 Q30.2 9.0 35.6 8.8 Q40.3 9.0 40.6 12.0 Q38.0 11.2 35.0 11.8 Q33.2 12.5 32.5 16.2 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.7"
          />
          <path d="M31.4 11.0 L33.2 9.8 M33.6 10.4 L35.8 9.4 M36.2 10.2 L38.6 9.6 M31.2 13.2 L32.6 11.8" stroke="#c5beb4" strokeWidth="0.5" strokeLinecap="round" />
          <path d="M38.4 9.1 Q40.3 10.0 40.5 12.0" fill="none" stroke={AMBER_RIM} strokeWidth="0.52" opacity="0.82" />
        </g>
      );
    case 'flatcap':
      return layer === 'back' ? (
        <path d="M30.6 13 Q29.8 15.8 30.6 18.2 L32.4 17.6 Q32 15 32.6 13 Z" fill={c} />
      ) : (
        <g>
          <path
            d="M29.5 12.8 Q29.8 7.1 35.8 7.3 Q40.6 7.5 41.6 10.8 L44.8 12.1 Q42.8 13.5 40.8 13.0 L30.0 13.6 Z"
            fill="#3a3733"
            stroke={CHARCOAL_INK}
            strokeWidth="0.8"
          />
          <path d="M35.4 7.3 Q33.2 9.6 32.8 13.2 M35.8 7.3 Q38.2 9.6 38.8 12.9" fill="none" stroke="#1e1c1a" strokeWidth="0.5" />
          <path d="M31.0 10.8 Q35.4 9.4 40.8 10.6" fill="none" stroke="#756f67" strokeWidth="0.5" />
          <path d="M39.4 8.2 Q41.4 9.6 44.6 12.0" fill="none" stroke={AMBER_RIM} strokeWidth="0.65" opacity="0.9" />
        </g>
      );
    case 'whiteReceding':
      return layer === 'back' ? null : (
        <g>
          <path
            d="M30.2 17.0 Q29.5 10.6 33.4 9.0 Q37.4 8.2 39.8 10.2 Q36.6 9.6 34.0 11.0 Q32.8 13.6 33.0 17.4 Z"
            fill={c}
            stroke={CHARCOAL_INK}
            strokeWidth="0.65"
          />
          <path d="M31.2 12.2 Q33.6 9.8 37.8 9.4 M30.8 14.4 Q32.6 12.0 35.4 10.6" fill="none" stroke="#f0eae1" strokeWidth="0.55" />
          <path d="M37.4 8.8 Q39.8 9.6 40.4 11.6" fill="none" stroke={AMBER_RIM} strokeWidth="0.55" opacity="0.85" />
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
  const shade = tone(skin, -0.32);
  const deepShade = tone(skin, -0.54);
  const chalk = tone(skin, 0.3);
  const has = (e: Extra) => look.extras.includes(e);

  const face = f
    ? 'M30.8 14 Q31.2 9.4 35.6 9.4 Q40.0 9.6 40.2 13.8 L41.1 16.7 Q40.9 17.7 40.0 18.0 L39.8 19.7 Q38.7 22.2 35.8 22.3 Q32.3 22.0 31.1 19.2 Z'
    : 'M30.6 14 Q31.0 9.3 35.6 9.3 Q40.2 9.5 40.4 14.0 L41.4 17.1 Q41.1 18.1 40.2 18.5 L40.0 20.4 Q38.9 23.1 35.8 23.2 Q32.1 22.8 30.8 19.6 Z';

  // Duruma göre kaş ve ağız ifadeleri
  const browPath =
    mood === 'pained'
      ? 'M36.9 13.5 Q38.4 14.3 40.1 14.2'
      : mood === 'exhausted'
        ? 'M37.0 14.3 Q38.5 14.0 40.0 14.5'
        : mood === 'grim'
          ? 'M36.9 13.9 Q38.5 13.7 40.1 14.2'
          : mood === 'alert'
            ? 'M36.8 13.6 Q38.5 12.9 40.2 13.6'
            : f
              ? 'M37.1 14.2 Q38.5 13.5 40.0 14.0'
              : 'M36.8 14.0 Q38.5 13.1 40.2 13.7';

  const mouthPath =
    mood === 'pained'
      ? 'M37.6 20.2 Q38.7 19.5 39.8 20.3'
      : mood === 'grim' || mood === 'exhausted'
        ? 'M37.7 20.1 Q38.8 19.7 39.7 20.3'
        : pose === 'walk' || pose === 'climb' || pose === 'clearPanels'
          ? 'M37.9 19.9 Q38.9 20.2 39.8 19.9'
          : 'M37.8 19.9 Q38.8 19.6 39.8 19.9';

  return (
    <g className="actor-head" style={jointStyle(35.2, 27.8)}>
      <g transform="translate(0 1.6)">
        <Hair look={look} layer="back" />
        {/* Boyun ve sternokleidomastoid kas/gölge taraması */}
        <path
          d={f ? 'M33.0 20.4 L37.5 20.4 L37.9 27.8 L32.8 27.8 Z' : 'M32.4 20.8 L37.9 20.8 L38.5 28.4 L32.0 28.4 Z'}
          fill={shade}
          stroke={CHARCOAL_INK}
          strokeWidth="0.6"
        />
        <path d="M33.2 21.4 L34.8 26.8 M34.4 21.4 L36.0 26.8" stroke={deepShade} strokeWidth="0.45" />
        {/* Çene altı boyun düşen gölgesi */}
        <path d="M33.4 21.2 Q36.2 23.6 38.0 22.2 L37.8 20.8 L33.2 20.8 Z" fill={deepShade} opacity="0.58" />

        {/* Ana yüz kütlesi (chiaroscuro gradyan dolgulu) */}
        <path d={face} fill={`url(#${skinGradId})`} stroke={CHARCOAL_INK} strokeWidth="0.85" strokeLinejoin="round" />

        {/* Chiaroscuro: Başın sol/arka yarısında kömür gölge ve çapraz kalem taraması */}
        <path
          d="M30.9 13.4 Q31.2 18.6 33.8 21.8 L35.6 22.2 Q33.8 19.2 34.2 14.2 Q33.2 12.0 30.9 13.4 Z"
          fill={shade}
          opacity="0.78"
        />
        <path
          d="M31.6 15.0 l2.2 -1.8 M31.6 16.8 l2.4 -2.0 M32.0 18.6 l2.6 -2.1 M32.8 20.2 l2.4 -1.8"
          stroke={deepShade}
          strokeWidth="0.38"
          opacity="0.75"
        />

        {/* Soğukta / hastalıkta burun ucu ve elmacıkta hafif kızarıklık/solgunluk */}
        {(coldBreath || ill) && (
          <g opacity="0.34">
            <ellipse cx="40.3" cy="17.1" rx="0.85" ry="0.6" fill={ill ? '#7d8a84' : '#b86b58'} />
            <ellipse cx="37.6" cy="17.4" rx="1.2" ry="0.7" fill={ill ? '#7d8a84' : '#b86b58'} />
          </g>
        )}

        {/* Tebeşir beyazı (chalk) alın, burun sırtı ve elmacık aydınlatması */}
        <path
          d="M36.6 10.6 Q39.2 10.8 39.6 13.6 M39.6 14.6 L40.7 16.9 M36.2 16.8 Q37.8 16.6 38.8 17.6"
          fill="none"
          stroke={chalk}
          strokeWidth="0.65"
          strokeLinecap="round"
          opacity="0.82"
        />

        {/* Portrelerin imzası: yüzün sağ/ön konturunda sıcak kehribar kenar ışığı */}
        <path
          d={
            f
              ? 'M39.6 10.8 L40.2 13.8 L41.1 16.7 L40.0 18.0 L39.7 19.9 Q38.8 21.8 37.0 22.1'
              : 'M39.8 10.8 L40.4 14.0 L41.4 17.1 L40.2 18.5 L40.0 20.4 Q39.0 22.6 37.0 23.0'
          }
          fill="none"
          stroke={AMBER_RIM}
          strokeWidth="0.68"
          strokeLinecap="round"
          opacity="0.92"
        />

        {/* Kulak ve iç kıvrım gölgesi */}
        <ellipse cx="33.1" cy="16.5" rx="1.15" ry="1.75" fill={shade} stroke={CHARCOAL_INK} strokeWidth="0.6" />
        <path d="M32.9 15.5 Q33.5 16.5 32.9 17.4" fill="none" stroke={deepShade} strokeWidth="0.45" />

        {/* Göz çukuru, sklera, iris, canlı ışık yansıması ve göz kırpma kapağı */}
        <ellipse cx="38.5" cy="15.7" rx="1.4" ry="0.9" fill={shade} opacity="0.76" />
        <ellipse cx="38.55" cy="15.68" rx="0.98" ry="0.56" fill="#dfd7cb" opacity="0.72" />
        <circle cx="38.7" cy="15.68" r="0.54" fill={CHARCOAL_INK} />
        <circle cx="38.88" cy="15.48" r="0.21" fill="#fbf5ec" />
        <path d="M37.35 15.45 Q38.5 14.75 39.65 15.48" fill="none" stroke={CHARCOAL_INK} strokeWidth="0.68" strokeLinecap="round" />
        {/* Yorgunlukta yarı düşük üst göz kapağı */}
        {(mood === 'exhausted' || pose === 'rest') && (
          <path d="M37.35 15.55 Q38.5 15.2 39.65 15.6" fill={shade} stroke={CHARCOAL_INK} strokeWidth="0.45" />
        )}
        {/* Canlı göz kırpma kapağı */}
        <ellipse
          className="actor-eyelid"
          cx="38.55"
          cy="15.62"
          rx="1.15"
          ry="0.68"
          fill={shade}
          stroke={CHARCOAL_INK}
          strokeWidth="0.42"
          style={jointStyle(38.55, 15.1)}
        />
        {/* Göz altı yorgunluk çizgisi */}
        <path
          d="M37.35 16.42 Q38.5 16.96 39.55 16.32"
          fill="none"
          stroke={deepShade}
          strokeWidth={mood === 'exhausted' || mood === 'grim' ? '0.58' : '0.42'}
        />

        {/* İfadeye duyarlı kaş */}
        <path
          d={browPath}
          fill="none"
          stroke={CHARCOAL_INK}
          strokeWidth={f ? 0.68 : 0.92}
          strokeLinecap="round"
        />

        {/* Elmacık kemiği altı çukur taraması ve burun kanadı */}
        <path d="M35.6 17.6 Q36.8 18.8 37.8 19.6 M39.2 17.6 Q39.6 18.1 40.1 18.0" fill="none" stroke={deepShade} strokeWidth="0.46" />

        {/* Üst dudak gölgesi ve alt dudak vurgusu */}
        <path d={mouthPath} fill="none" stroke={CHARCOAL_INK} strokeWidth="0.62" strokeLinecap="round" />
        <path d="M38.1 20.55 Q38.9 20.85 39.6 20.45" fill="none" stroke={deepShade} strokeWidth="0.45" strokeLinecap="round" />

        {/* Ağır yarada (wound >= 2) alın sargı bezi */}
        {headBandage && (
          <g>
            <path
              d="M30.5 12.6 Q35.6 11.2 40.6 12.3 L40.4 14.3 Q35.6 13.3 30.7 14.5 Z"
              fill="#cfc7b8"
              stroke={CHARCOAL_INK}
              strokeWidth="0.62"
            />
            <path d="M33.2 12.2 L38.4 13.8" stroke="#9e9587" strokeWidth="0.4" />
            <ellipse cx="38.2" cy="13.0" rx="0.95" ry="0.55" fill="#6b2822" opacity="0.72" />
          </g>
        )}

        {/* Portreye özel yüz izleri */}
        {look.faceMark === 'soot' && (
          <g stroke={deepShade} strokeWidth="0.45" opacity="0.75">
            <path d="M35.8 17.2 l1.1 0.4 M36.2 17.8 l0.8 0.3 M37.2 11.8 l0.9 -0.2" />
          </g>
        )}
        {look.faceMark === 'grease' && (
          <g>
            <path d="M35.4 16.8 Q36.8 16.4 37.6 17.2" stroke={CHARCOAL_INK} strokeWidth="0.7" opacity="0.65" strokeLinecap="round" />
            <path d="M36.4 11.4 Q38.2 11.1 39.6 11.5 M36.6 12.3 Q38.2 12.0 39.5 12.4" fill="none" stroke={deepShade} strokeWidth="0.4" />
          </g>
        )}
        {look.faceMark === 'browScar' && (
          <path d="M36.8 12.4 L37.7 13.8 M36.6 13.3 L37.8 12.8" stroke={CHARCOAL_INK} strokeWidth="0.48" strokeLinecap="round" />
        )}
        {(look.old || look.faceMark === 'wrinkles') && (
          <path
            d="M36.0 11.2 Q38.0 10.8 39.6 11.3 M35.8 12.1 Q38.0 11.7 39.5 12.2 M36.2 15.6 l-1.1 -0.5 M36.2 16.1 l-1.1 0.3 M37.2 18.3 Q36.8 19.5 37.5 20.5"
            fill="none"
            stroke={deepShade}
            strokeWidth="0.42"
          />
        )}

        {/* Kirli sakal */}
        {look.beard === 'stubble' && (
          <g>
            <path
              d="M31.6 19.2 Q33.4 23.2 36.0 23.2 Q39.2 23.0 40.1 20.3 L39.5 19.7 Q37.6 21.5 34.0 20.5 Q32.4 19.9 31.6 19.2 Z"
              fill={look.beardColor}
              opacity="0.54"
            />
            <path
              d="M33.2 20.4 l0.4 0.7 M34.4 21.0 l0.4 0.8 M35.6 21.4 l0.4 0.8 M36.8 21.5 l0.4 0.8 M38.0 21.2 l0.4 0.8 M38.2 19.2 l0.8 0.2"
              stroke={CHARCOAL_INK}
              strokeWidth="0.4"
              opacity="0.7"
            />
          </g>
        )}

        {/* Gür sakal */}
        {look.beard === 'full' && (
          <g>
            <path
              d="M31.4 18.6 Q32.2 25.0 36.2 25.8 Q40.0 25.6 40.6 20.4 L39.6 20.2 Q38.6 21.4 37.3 20.7 Q34.5 21.2 31.4 18.6 Z"
              fill={look.beardColor}
              stroke={CHARCOAL_INK}
              strokeWidth="0.65"
            />
            <path
              d="M37.0 19.5 Q38.7 18.8 40.4 19.7"
              fill="none"
              stroke={look.beardColor}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M33.2 20.6 l0.8 2.8 M34.8 21.2 l0.8 3.2 M36.4 21.4 l0.7 3.4 M38.0 21.2 l0.6 3.0"
              stroke={tone(look.beardColor ?? '#66615a', -0.35)}
              strokeWidth="0.45"
            />
            <path
              d="M35.6 21.4 l0.6 2.8 M37.2 21.2 l0.6 2.8"
              stroke={CHALK_HIGHLIGHT}
              strokeWidth="0.4"
              opacity="0.7"
            />
            <path
              d="M40.3 20.4 Q39.8 24.4 36.8 25.6"
              fill="none"
              stroke={AMBER_RIM}
              strokeWidth="0.55"
              opacity="0.85"
            />
          </g>
        )}

        <Hair look={look} layer="front" />

        {has('glasses') && (
          <g fill="none" stroke="#181614" strokeWidth="0.6">
            <rect x="37.2" y="14.5" width="3.1" height="2.4" rx="0.5" fill="rgba(220, 212, 200, 0.14)" />
            <path d="M37.2 15.4 L33.6 15.1" />
            <circle cx="39.6" cy="16.5" r="0.32" fill={AMBER_RIM} stroke="none" />
          </g>
        )}

        {has('headlamp') && (
          <g>
            <path d="M30.4 12.4 Q35.0 10.9 40.7 11.6" fill="none" stroke="#181615" strokeWidth="1.35" />
            <rect x="39.1" y="9.9" width="3.0" height="2.3" rx="0.5" fill="#4a4641" stroke={CHARCOAL_INK} strokeWidth="0.55" />
            <circle cx="41.2" cy="11.05" r="0.6" fill="#f0d59c" />
          </g>
        )}

        {pose === 'radio' && (
          <path
            d="M31.4 11.6 Q35 8.6 38.6 10.4 M32 13.6 L32 17.4"
            fill="none"
            stroke="#1e1c19"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        )}

        {/* Kışın ve soğukta ağızdan süzülen ince nefes buğusu */}
        {coldBreath && pose !== 'rest' && (
          <g className="actor-breath-group" aria-hidden="true">
            <ellipse className="actor-breath b1" cx="42.4" cy="20.1" rx="1.7" ry="1.05" fill="rgba(226, 236, 246, 0.44)" />
            <ellipse className="actor-breath b2" cx="44.8" cy="19.0" rx="2.4" ry="1.4" fill="rgba(218, 230, 242, 0.28)" />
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
  const dark = tone(c, -0.35);
  const deep = tone(c, -0.55);
  const hi = tone(c, 0.25);
  const has = (e: Extra) => look.extras.includes(e);
  const hem = look.hem;
  const hemFlare = hem > 70 ? 2.3 : 0.7;

  const coat = b.f
    ? `M${b.shL} 30.4 Q${b.cx} 27.2 ${b.shR} 30.0 Q${b.chestR + 0.6} 35 ${b.chestR - 0.1} 40 L${b.waistR} 49.5 Q${b.hipR + 0.4} 55 ${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} Q${b.hipL - 0.4} 55 ${b.waistL} 49.5 L${b.shL - 0.6} 40 Q${b.shL - 1.2} 34 ${b.shL} 30.4 Z`
    : `M${b.shL} 30.0 Q${b.cx} 27.0 ${b.shR} 29.6 Q${b.chestR + 0.5} 34 ${b.chestR} 40 L${b.waistR} 51 L${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} L${b.waistL} 51 L${b.shL - 0.8} 40 Q${b.shL - 1} 34 ${b.shL} 30.0 Z`;
  const frontEdge = b.cx + 3.2;

  return (
    <g className="actor-torso" style={jointStyle(b.cx, 55)}>
      {/* Sırtta çapraz asılı tüfek/pompalı/arpalet (nöbet dışında) */}
      {slungLongGun && (
        <g className="actor-slung-gun">
          <line x1={b.shL - 2.6} y1="22.8" x2={b.shL - 0.4} y2="34.5" stroke="#1b1917" strokeWidth="1.5" strokeLinecap="round" />
          <rect x={b.shL - 3.6} y="24.2" width="2.2" height="5.4" rx="0.4" fill="#2c2824" stroke={CHARCOAL_INK} strokeWidth="0.55" transform={`rotate(-18 ${b.shL - 2.5} 26.8)`} />
          <path d={`M${b.hipL - 2.8} 55.5 L${b.hipL + 0.8} 51.5 L${b.hipL + 1.8} 53.6 L${b.hipL - 1.6} 57.6 Z`} fill="#4a3828" stroke={CHARCOAL_INK} strokeWidth="0.65" />
        </g>
      )}

      {/* Ana ceket/üst giysi kütlesi (chiaroscuro gradyan dolgulu) */}
      <path d={coat} fill={`url(#${coatGradId})`} stroke={CHARCOAL_INK} strokeWidth="1.05" strokeLinejoin="round" />

      {/* Chiaroscuro: Sırt/sol yarıda derin kömür gölgesi */}
      <path
        d={`M${b.shL} 30.4 Q${b.shL - 1.2} 36 ${b.waistL} 49.5 L${b.hipL - hemFlare} ${hem} L${b.hipL + 3.8} ${hem} L${b.waistL + 3.2} 49 L${b.shL + 3.2} 31.2 Z`}
        fill={deep}
        opacity="0.56"
      />

      {/* Karakalem çapraz tarama (cross-hatching) ve kumaş kıvrım çizgileri */}
      <g stroke={CHARCOAL_INK} strokeWidth="0.4" opacity="0.58">
        <path
          d={`M${b.shL + 0.4} 35 l2.6 -2.4 M${b.shL + 0.2} 39 l2.8 -2.6 M${b.shL + 0.2} 43 l3.0 -2.8 M${b.waistL + 0.2} 47 l3.0 -2.8 M${b.waistL - 0.2} 51 l3.2 -3.0 M${b.waistL - 0.4} 55 l3.2 -3.0 M${b.hipL + 0.2} 60 l3.2 -3.0`}
        />
        <path
          d={`M${b.shL + 0.6} 34 l2.4 2.2 M${b.shL + 0.4} 40 l2.6 2.4 M${b.waistL + 0.2} 46 l2.6 2.4 M${b.waistL} 52 l2.8 2.6`}
        />
      </g>

      {/* Göğüs ön yüzünde tebeşir/grafit aydınlık yüzey */}
      <path
        d={`M${b.cx + 0.8} 31 Q${b.chestR - 0.5} 34 ${b.chestR - 0.8} 40 L${b.waistR - 0.6} 50 L${b.cx + 1.8} 50 Z`}
        fill={hi}
        opacity="0.24"
      />

      {/* Bel kemeri ve etek gölgesi (kısa ceketlerde) */}
      {hem <= 68 && (
        <g>
          <path
            d={`M${b.hipL - 0.2} ${hem - 2.4} L${b.hipR + 0.2} ${hem - 2.4}`}
            stroke={deep}
            strokeWidth="1.25"
            opacity="0.72"
          />
          <rect
            x={b.cx + 1.4}
            y={hem - 2.2}
            width="2.4"
            height="1.8"
            rx="0.3"
            fill="#6e685f"
            stroke={CHARCOAL_INK}
            strokeWidth="0.45"
          />
        </g>
      )}

      {/* İçteki giysi */}
      {look.open ? (
        <g>
          <path
            d={`M${b.cx - 0.2} 27.6 L${frontEdge + 1.8} 28.2 L${frontEdge + 2.0} ${Math.min(hem - 2, 58)} L${frontEdge - 1.0} ${Math.min(hem - 2, 58)} Z`}
            fill={look.under}
            stroke={CHARCOAL_INK}
            strokeWidth="0.65"
          />
          <path
            d={`M${b.cx + 0.4} 27.8 v4.2 M${b.cx + 1.6} 27.9 v4.2 M${b.cx + 2.8} 28.0 v4.2 M${b.cx + 4.0} 28.2 v4.2`}
            stroke={tone(look.under, 0.25)}
            strokeWidth="0.42"
          />
        </g>
      ) : (
        <path
          d={`M${b.cx - 0.8} 28.2 L${b.cx + 3.8} 28.2 L${b.cx + 2.2} 32.4 Z`}
          fill={look.under}
          stroke={CHARCOAL_INK}
          strokeWidth="0.55"
        />
      )}

      {/* Kalkık yaka ve klapa detayları */}
      <path
        d={`M${b.shL + 2.2} 29.8 L${b.cx - 1.2} 26.8 L${b.cx + 1.2} 33.4 L${b.shL + 1.6} 34.2 Z`}
        fill={dark}
        stroke={CHARCOAL_INK}
        strokeWidth="0.75"
      />

      {/* Sıcak kehribar kenar ışığı (omuz ve göğüs ön konturu) */}
      <path
        d={`M${b.cx + 1.2} 27.8 Q${b.shR} 29.4 ${b.chestR - 0.1} 38.5 L${b.waistR} 49.5`}
        fill="none"
        stroke={AMBER_RIM}
        strokeWidth="0.74"
        strokeLinecap="round"
        opacity="0.9"
      />

      {look.open && (
        <path
          d={`M${frontEdge - 0.8} 29.4 L${frontEdge - 1.2} ${hem}`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.85"
        />
      )}

      {look.top === 'labcoat' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.6" fill="none">
          <path d={`M${frontEdge - 0.8} 29.6 L${b.cx - 1.4} 36.4 L${frontEdge - 1.0} 41.0`} fill={tone(c, 0.12)} />
          <rect x={b.cx - 2.4} y="59" width="5.2" height="5.8" rx="0.4" fill={dark} opacity="0.45" />
          <path d={`M${b.cx - 3.6} 45 l1.8 1.2 M${b.cx - 2.8} 68 l2.2 -1.4 M${b.cx + 0.4} 73 l1.4 0.8`} stroke={deep} strokeWidth="0.75" opacity="0.65" />
        </g>
      )}

      {look.top === 'workJacket' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.65" fill="none">
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.4} ${hem}`} />
          <rect x={b.cx - 0.8} y="37.5" width="5.0" height="4.4" fill={dark} />
          <circle cx={b.cx + 1.7} cy="38.8" r="0.55" fill={CHALK_HIGHLIGHT} />
          <path d={`M${b.hipL} ${hem - 2.2} L${b.hipR} ${hem - 2.2}`} />
        </g>
      )}

      {look.top === 'fieldJacket' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.65" fill="none">
          <rect x={b.cx - 0.2} y="36.8" width="4.8" height="4.0" fill={dark} />
          <rect x={b.cx - 0.6} y="49.6" width="5.2" height="4.8" fill={dark} />
          <path d={`M${b.waistL} 50.8 L${b.waistR} 50.8`} strokeWidth="0.85" />
          {has('epaulette') && (
            <path d={`M${b.shL + 0.4} 29.6 L${b.cx - 1.4} 28.4 L${b.cx - 1.0} 30.4 L${b.shL + 0.6} 31.2 Z`} fill={hi} stroke={CHARCOAL_INK} strokeWidth="0.6" />
          )}
        </g>
      )}

      {look.top === 'parka' && (
        <g>
          <path
            d={`M${b.shL - 0.6} 28.8 Q${b.shL - 4.2} 30.6 ${b.shL - 2.2} 36.0 Q${b.shL + 1.2} 34.4 ${b.shL + 2.8} 29.8`}
            fill={dark}
            stroke={CHARCOAL_INK}
            strokeWidth="0.8"
          />
          <path d={`M${frontEdge} 29.4 L${frontEdge + 0.6} ${hem}`} stroke={CHARCOAL_INK} strokeWidth="0.85" />
          <path d={`M${b.waistL} 52 L${b.waistR + 0.4} 52`} stroke={deep} strokeWidth="0.65" />
        </g>
      )}

      {look.top === 'puffer' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.7" fill="none">
          {[34.5, 39.5, 44.5, 49.5, 54.5].map((y) => (
            <g key={y}>
              <path d={`M${b.shL - 0.6} ${y} Q${b.cx} ${y + 1.3} ${b.chestR - 0.2} ${y}`} />
              <path d={`M${b.cx - 2} ${y - 1.1} Q${b.cx + 2} ${y - 0.4} ${b.chestR - 1.2} ${y - 1.0}`} stroke={CHALK_HIGHLIGHT} strokeWidth="0.38" opacity="0.48" />
            </g>
          ))}
          <path d={`M${frontEdge + 0.6} 29.2 L${frontEdge + 1.0} ${hem}`} />
        </g>
      )}

      {look.top === 'hoodie' && (
        <g>
          <path
            d={`M${b.shL - 0.6} 28.8 Q${b.shL - 4.4} 31.0 ${b.shL - 2.4} 36.2 Q${b.shL + 1.4} 34.4 ${b.shL + 3.0} 29.8`}
            fill={dark}
            stroke={CHARCOAL_INK}
            strokeWidth="0.8"
          />
          <path d={`M${b.cx - 1.0} 47 h7.0 l0.6 5.6 h-8.2 Z`} fill={dark} stroke={CHARCOAL_INK} strokeWidth="0.65" />
        </g>
      )}

      {look.top === 'overcoat' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.7" fill="none">
          <path d={`M${frontEdge} 29.6 L${frontEdge + 1.8} ${hem}`} />
          <path d={`M${frontEdge} 29.8 L${b.cx - 1.2} 37.8 L${frontEdge + 0.6} 39.6`} fill={dark} />
          <circle cx={frontEdge + 2.0} cy="44" r="0.65" fill={CHARCOAL_INK} />
          <circle cx={frontEdge + 2.2} cy="52" r="0.65" fill={CHARCOAL_INK} />
        </g>
      )}

      {look.top === 'cardigan' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.52" fill="none" opacity="0.92">
          {[33.5, 38.0, 42.5, 47.0, 51.5, 56.0, 60.5].map((y) => (
            <path
              key={y}
              d={`M${b.shL + 0.8} ${y} l1.5 1.4 l1.5 -1.4 l1.5 1.4 l1.5 -1.4 l1.5 1.4 l1.5 -1.4 l1.5 1.4`}
            />
          ))}
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.4} ${hem}`} strokeWidth="0.85" />
        </g>
      )}

      {has('sleevePatch') && (
        <g>
          <rect
            x={b.cx - 4.4}
            y="34.2"
            width="4.2"
            height="4.4"
            rx="0.4"
            fill={dark}
            stroke={CHARCOAL_INK}
            strokeWidth="0.65"
            transform={`rotate(-8 ${b.cx - 2.3} 36.4)`}
          />
          <path
            d={`M${b.cx - 4.6} 35.0 h0.8 M${b.cx - 4.6} 36.6 h0.8 M${b.cx - 0.6} 35.0 h0.8 M${b.cx - 0.6} 36.6 h0.8`}
            stroke={CHALK_HIGHLIGHT}
            strokeWidth="0.4"
          />
        </g>
      )}

      {has('apron') && (
        <g>
          <path
            d={`M${b.cx - 2.2} 29.6 L${b.cx - 0.4} 38.2 M${b.cx - 1.4} 38.0 L${b.chestR - 0.5} 38.0 L${b.hipR + 1.2} 72.0 L${b.cx - 2.8} 72.0 Z`}
            fill="#7d776e"
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <rect x={b.cx - 0.8} y="38.8" width="2.2" height="2.2" fill="none" stroke={CHARCOAL_INK} strokeWidth="0.45" />
          <path d={`M${b.cx - 0.8} 38.8 l2.2 2.2 M${b.cx + 1.4} 38.8 l-2.2 2.2`} stroke={CHARCOAL_INK} strokeWidth="0.4" />
        </g>
      )}

      {has('stethoscope') && (
        <g fill="none" stroke="#141312" strokeWidth="1.05" strokeLinecap="round">
          <path d={`M${b.cx - 2.4} 28.4 Q${b.cx - 1.8} 36.2 ${b.cx + 0.8} 40.4`} />
          <path d={`M${b.cx + 3.6} 28.4 Q${b.cx + 4.8} 34.4 ${b.cx + 3.2} 40.4`} />
          <circle cx={b.cx + 0.8} cy="41.4" r="1.45" fill="#7c7770" stroke={CHARCOAL_INK} strokeWidth="0.65" />
          <circle cx={b.cx + 0.8} cy="41.4" r="0.65" fill="#b8b1a6" stroke="none" />
          <path d={`M${b.cx + 2.4} 37.8 Q${b.cx + 3.2} 36.0 ${b.cx + 4.0} 37.8 L${b.cx + 4.3} 41.2`} stroke="#9e978e" strokeWidth="0.65" />
        </g>
      )}

      {has('pressBadge') && (
        <g>
          <path d={`M${b.shR - 0.4} 29.8 L${b.waistL + 1.2} 53.0`} stroke="#1e1c1a" strokeWidth="1.4" />
          <rect x={b.cx + 1.0} y="37.4" width="5.2" height="3.8" rx="0.4" fill="#b3aca1" stroke={CHARCOAL_INK} strokeWidth="0.55" />
          <path d={`M${b.cx + 1.7} 38.7 h3.6 M${b.cx + 1.7} 39.9 h2.4`} stroke="#3a3632" strokeWidth="0.45" />
        </g>
      )}

      {has('radio') && (
        <g>
          <rect x={b.cx + 1.8} y="35.4" width="3.0" height="4.8" rx="0.4" fill="#211f1d" stroke={CHARCOAL_INK} strokeWidth="0.55" />
          <path d={`M${b.cx + 2.4} 36.8 h1.8 M${b.cx + 2.4} 37.8 h1.8 M${b.cx + 2.4} 38.8 h1.8`} stroke="#6e6962" strokeWidth="0.4" />
          <path d={`M${b.cx + 4.2} 35.4 L${b.cx + 4.8} 30.8`} stroke="#141312" strokeWidth="0.75" strokeLinecap="round" />
        </g>
      )}

      {has('satchel') && (
        <g>
          <path d={`M${b.shR - 0.4} 29.4 L${b.hipL + 0.6} 58.0`} stroke="#24211e" strokeWidth="1.8" />
          <rect
            x={b.cx - 0.4}
            y="41.2"
            width="2.6"
            height="2.2"
            rx="0.3"
            fill="none"
            stroke="#b5aea3"
            strokeWidth="0.65"
            transform={`rotate(-52 ${b.cx + 0.9} 42.3)`}
          />
          <path d={`M${b.hipL - 3.2} 56.0 h6.8 v7.0 h-6.8 Z`} fill="#3b3733" stroke={CHARCOAL_INK} strokeWidth="0.7" />
        </g>
      )}

      {(has('backpack') || slungLongGun) && (
        <g fill="none" stroke="#1f1d1b" strokeWidth="1.45">
          {has('backpack') && (
            <>
              <path d={`M${b.shR - 1.4} 29.8 Q${b.cx + 2.6} 40.0 ${b.cx + 1.0} 48.5`} />
              <path d={`M${b.shL + 1.4} 30.2 Q${b.cx - 2.8} 40.0 ${b.cx - 2.0} 48.5`} />
            </>
          )}
          {slungLongGun && (
            <path d={`M${b.shL + 1.2} 29.6 L${b.waistR - 0.6} 50.4`} stroke="#2a241e" strokeWidth="1.25" />
          )}
        </g>
      )}

      {armor && (
        <g>
          <path
            d={`M${b.shL + 1.0} 31.0 L${b.chestR - 0.6} 31.0 L${b.chestR - 0.4} 50.0 L${b.waistL + 0.6} 50.0 Z`}
            fill="#2b2a28"
            stroke="#6e6a64"
            strokeWidth="0.8"
          />
          <rect x={b.cx - 1.8} y="40" width="5.2" height="3.8" fill="#383633" stroke="#7a756e" strokeWidth="0.55" />
          <path d={`M${b.cx - 1.8} 35.4 h6.2 M${b.cx - 1.8} 46.2 h6.2`} stroke="#171614" strokeWidth="0.6" />
        </g>
      )}

      {(warm || has('scarf')) && !has('plaidScarf') && (
        <g className="actor-scarf">
          <path
            d={`M${b.cx - 3.8} 27.4 Q${b.cx} 31.4 ${b.cx + 4.6} 27.2 L${b.cx + 4.8} 30.6 Q${b.cx} 34.0 ${b.cx - 4.0} 30.8 Z M${b.cx + 1.4} 31.2 L${b.cx + 3.6} 38.6 L${b.cx + 1.2} 39.0 Z`}
            fill="#2d2a27"
            stroke={CHARCOAL_INK}
            strokeWidth="0.7"
          />
          <path
            d={`M${b.cx - 2.6} 28.4 l0.4 2.2 M${b.cx - 1.0} 29.0 l0.4 2.2 M${b.cx + 0.6} 29.2 l0.4 2.2 M${b.cx + 2.2} 28.8 l0.4 2.2`}
            stroke="#59544e"
            strokeWidth="0.45"
          />
        </g>
      )}

      {has('plaidScarf') && (
        <g className="actor-scarf">
          <path
            d={`M${b.cx - 3.8} 27.4 Q${b.cx} 31.4 ${b.cx + 4.6} 27.2 L${b.cx + 4.8} 30.8 Q${b.cx} 34.2 ${b.cx - 4.0} 31.0 Z M${b.cx + 1.2} 31.2 L${b.cx + 3.8} 39.2 L${b.cx + 1.0} 39.6 Z`}
            fill="#33302c"
            stroke={CHARCOAL_INK}
            strokeWidth="0.7"
          />
          <path
            d={`M${b.cx - 2.2} 28.2 l0.6 2.8 M${b.cx + 0.4} 28.8 l0.6 2.8 M${b.cx + 2.8} 28.2 l0.6 2.8 M${b.cx - 3.4} 29.6 Q${b.cx} 32.4 ${b.cx + 4.2} 29.4`}
            fill="none"
            stroke="#9e978d"
            strokeWidth="0.45"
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
}: {
  look: FigureLook;
  x: number;
  back: boolean;
  wound: boolean;
  winter: boolean;
  pantsGradId: string;
}) {
  const b = bodyFrame(look);
  const pants = back ? tone(look.pants, -0.22) : look.pants;
  const dark = tone(pants, -0.42);
  const hi = tone(pants, 0.22);
  const shoeLen = b.f ? 7.4 : 8.7;
  const KNEE = 79;

  return (
    <g className={back ? 'actor-leg-back' : 'actor-leg-front'} style={jointStyle(x, 58.5)}>
      {/* Uyluk */}
      <path
        d={`M${x - b.leg / 2 - 0.2} 58 L${x + b.leg / 2 + 0.2} 58 Q${x + b.leg / 2 + 0.8} 67.5 ${x + b.leg / 2 - 0.55} ${KNEE + 1.2} L${x - b.leg / 2 + 0.95} ${KNEE + 1.2} Q${x - b.leg / 2 - 0.5} 68 ${x - b.leg / 2 - 0.2} 58 Z`}
        fill={back ? pants : `url(#${pantsGradId})`}
        stroke={CHARCOAL_INK}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d={`M${x - b.leg / 2 + 0.3} 58.5 L${x - 0.3} 58.5 L${x - 0.5} ${KNEE} L${x - b.leg / 2 + 0.8} ${KNEE} Z`} fill={dark} opacity="0.52" />
      {!back && (
        <path
          d={`M${x + b.leg / 2 - 0.5} 60.5 Q${x + b.leg / 2 - 0.2} 69 ${x + b.leg / 2 - 0.9} ${KNEE - 1.5}`}
          fill="none"
          stroke={hi}
          strokeWidth="0.48"
          opacity="0.55"
        />
      )}

      {/* Baldır ve diz eklemi */}
      <g className="actor-shin" style={jointStyle(x, KNEE)}>
        <path
          d={`M${x - b.leg / 2 + 0.95} ${KNEE - 1.5} L${x + b.leg / 2 - 0.55} ${KNEE - 1.5} Q${x + b.leg / 2 - 0.35} 88 ${x + b.leg / 2 - 0.95} 96.8 L${x + b.leg / 2 - 0.55} 98.4 L${x - b.leg / 2 + 0.8} 98.4 L${x - b.leg / 2 + 1.25} 96.4 Q${x - b.leg / 2 - 0.5} 86 ${x - b.leg / 2 + 0.95} ${KNEE - 1.5} Z`}
          fill={back ? pants : `url(#${pantsGradId})`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Diz kapağı örtüşümü ve pantolon kırışıklıkları */}
        <ellipse cx={x + 0.15} cy={KNEE} rx={b.leg / 2 - 0.5} ry="2.1" fill={pants} />
        <path d={`M${x - b.leg / 2 + 1} ${KNEE} L${x - 0.6} ${KNEE} L${x - 0.6} 98.0 L${x - b.leg / 2 + 1.4} 98.0 Z`} fill={dark} opacity="0.52" />
        <path
          d={`M${x - 1.3} 76.6 l2.4 1.3 M${x - 1.1} 78.8 l2.2 -0.8 M${x - 1.5} 93.4 l2.6 1.0 M${x - 1.2} 95.4 l2.2 -0.5`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.48"
          opacity="0.76"
        />

        {/* Anatomik bot / ayakkabı (bilek eklemli) */}
        <g className="actor-foot" style={jointStyle(x, 99)}>
          {/* Bot boğazı ve gövdesi */}
          <path
            d={`M${x - 2.8} 96.6 L${x + 2.2} 96.6 L${x + 2.5} 98.2 Q${x + shoeLen - 0.7} 98.8 ${x + shoeLen - 0.3} 101.5 L${x + shoeLen - 0.3} 103.1 L${x - 3.0} 103.1 L${x - 3.0} 98.0 Z`}
            fill={back ? tone(look.shoes, -0.18) : look.shoes}
            stroke={CHARCOAL_INK}
            strokeWidth="0.78"
            strokeLinejoin="round"
          />
          {/* Bağcık çizgileri */}
          <path
            d={`M${x + 1.4} 97.6 l1.2 0.3 M${x + 2.0} 98.6 l1.2 0.3 M${x + 2.7} 99.5 l1.1 0.3`}
            stroke="#6e685f"
            strokeWidth="0.45"
            strokeLinecap="round"
          />
          {/* Topuk ve dişli kauçuk taban */}
          <path d={`M${x - 2.9} 102.2 L${x + shoeLen - 0.4} 102.2`} stroke="#4c4741" strokeWidth="0.7" />
          <rect x={x - 2.9} y="102.0" width="2.4" height="1.1" fill="#0d0c0b" />
          {!back && (
            <path
              d={`M${x + 1.8} 98.8 Q${x + shoeLen - 1.3} 99.4 ${x + shoeLen - 0.9} 101.0`}
              fill="none"
              stroke={AMBER_RIM}
              strokeWidth="0.48"
              opacity="0.74"
            />
          )}
          {/* Kışın bot ucunda ince kar/kırağı tozu */}
          {winter && !back && (
            <path
              d={`M${x + 2.4} 101.8 Q${x + shoeLen - 1.6} 101.5 ${x + shoeLen - 0.6} 102.0`}
              fill="none"
              stroke="rgba(226, 234, 242, 0.55)"
              strokeWidth="0.55"
              strokeLinecap="round"
            />
          )}
        </g>

        {wound && (
          <g>
            <rect x={x - 2.8} y="79.5" width="5.6" height="4.8" rx="0.7" fill="#c7bfb2" stroke={CHARCOAL_INK} strokeWidth="0.75" />
            <path d={`M${x - 2.4} 81.2 h4.8 M${x - 2.2} 82.8 h4.4`} stroke="#968d80" strokeWidth="0.38" />
            <ellipse cx={x + 0.5} cy="81.9" rx="1.6" ry="0.9" fill="#5e231e" opacity="0.82" />
          </g>
        )}
      </g>
    </g>
  );
}

function Arm({
  look,
  front,
  hold,
  warm,
  children,
}: {
  look: FigureLook;
  front: boolean;
  hold: boolean;
  warm: boolean;
  children?: React.ReactNode;
}) {
  const b = bodyFrame(look);
  const sleeve = front ? look.topColor : tone(look.topColor, -0.26);
  const sleeveShade = tone(sleeve, -0.34);
  const sx = front ? b.cx + 1.6 : b.cx - 1.8;
  const sy = 31.8;
  const elbowX = hold ? sx + 2.4 : front ? sx + 1.0 : sx - 1.4;
  const elbowY = hold ? 44.0 : 45.0;
  const wristX = hold ? sx + 10.0 : front ? sx + 2.4 : sx - 1.6;
  const wristY = hold ? 51.6 : 57.0;
  const upper = `M${sx} ${sy} L${elbowX} ${elbowY}`;
  const fore = `M${elbowX} ${elbowY} L${wristX} ${wristY}`;
  const hx = hold ? sx + 11.2 : front ? sx + 2.6 : sx - 1.6;
  const hy = hold ? 52.4 : 58.6;
  const handFill = warm ? '#2e2b28' : look.skin;

  return (
    <g className={front ? 'actor-arm-front' : 'actor-arm-back'} style={jointStyle(sx, sy)}>
      <path className="limb-ink" d={upper} fill="none" stroke={CHARCOAL_INK} strokeWidth={b.limb + 1.2} strokeLinecap="round" />

      {/* Ön kol + bilek + eklemli el + elde tutulan eşya (dirsekten bükülür!) */}
      <g className="actor-forearm" style={jointStyle(elbowX, elbowY)}>
        <path className="limb-ink" d={fore} fill="none" stroke={CHARCOAL_INK} strokeWidth={b.limb + 1.0} strokeLinecap="round" />
        <path d={fore} fill="none" stroke={sleeve} strokeWidth={b.limb - 0.15} strokeLinecap="round" />
        {/* Ön kol alt gölge çizgisi */}
        <path
          d={`M${elbowX - 0.8} ${elbowY + 0.9} L${wristX - 0.6} ${wristY + 0.8}`}
          fill="none"
          stroke={sleeveShade}
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.65"
        />
        {front && (
          <path
            d={`M${elbowX + 1.5} ${elbowY - 0.4} L${wristX + 1.1} ${wristY - 0.6}`}
            fill="none"
            stroke={AMBER_RIM}
            strokeWidth="0.52"
            strokeLinecap="round"
            opacity="0.82"
          />
        )}
        {/* Manşet şeridi */}
        <line
          x1={wristX - 1.3}
          y1={wristY - 0.9}
          x2={wristX + 1.3}
          y2={wristY + 0.7}
          stroke={CHARCOAL_INK}
          strokeWidth="0.85"
          strokeLinecap="round"
        />

        {/* Anatomik el: avuç, başparmak ve kavrayan parmaklar (kışın yarım parmak yün eldiven) */}
        <g className="actor-hand">
          <path
            d={
              hold
                ? `M${hx - 1.8} ${hy - 1.4} Q${hx + 0.6} ${hy - 2.0} ${hx + 1.9} ${hy - 0.5} Q${hx + 2.1} ${hy + 1.4} ${hx + 0.3} ${hy + 1.8} Q${hx - 1.6} ${hy + 1.6} ${hx - 1.8} ${hy - 1.4} Z`
                : `M${hx - 1.5} ${hy - 1.8} L${hx + 1.3} ${hy - 1.6} Q${hx + 1.8} ${hy + 0.6} ${hx + 0.8} ${hy + 2.2} Q${hx - 0.9} ${hy + 2.3} ${hx - 1.6} ${hy + 0.5} Z`
            }
            fill={handFill}
            stroke={CHARCOAL_INK}
            strokeWidth="0.62"
            strokeLinejoin="round"
          />
          {/* Başparmak ve parmak uçları */}
          <path
            d={
              hold
                ? `M${hx - 0.4} ${hy - 1.6} Q${hx + 0.9} ${hy - 2.4} ${hx + 1.5} ${hy - 1.4}`
                : `M${hx + 0.9} ${hy - 0.8} Q${hx + 2.0} ${hy + 0.2} ${hx + 1.4} ${hy + 1.1}`
            }
            fill={look.skin}
            stroke={CHARCOAL_INK}
            strokeWidth="0.52"
            strokeLinecap="round"
          />
          {warm && (
            <circle cx={hx + (hold ? 1.3 : 0.3)} cy={hy + (hold ? 0.2 : 1.7)} r="0.72" fill={look.skin} />
          )}
          <path
            d={`M${hx - 0.6} ${hy - 0.3} l1.2 0.25 M${hx - 0.6} ${hy + 0.55} l1.1 0.25`}
            stroke={GRAPHITE_DARK}
            strokeWidth="0.38"
          />
        </g>

        {children}
      </g>

      {/* Üst kol kumaşı ve omuz-dirsek kıvrımları */}
      <path d={upper} fill="none" stroke={sleeve} strokeWidth={b.limb} strokeLinecap="round" />
      <path
        d={`M${sx - 1.1} ${sy + 1.4} L${elbowX - 1.0} ${elbowY - 0.4}`}
        fill="none"
        stroke={sleeveShade}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.6"
      />
      {front && (
        <path
          d={`M${elbowX - 1.2} ${elbowY - 0.8} l2.2 1.2 M${elbowX - 1.0} ${elbowY + 0.8} l2.0 -0.6`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.5"
          opacity="0.78"
        />
      )}
      {front && look.extras.includes('sportStripes') && (
        <path
          d={`M${sx + 0.8} 32.4 L${elbowX + 0.8} ${elbowY - 1.2}`}
          stroke="#c8c0b4"
          strokeWidth="0.75"
          strokeDasharray="1.8 0.8"
        />
      )}
      {front && (
        <path
          d={`M${sx + 1.6} 32.2 L${elbowX + 1.6} ${elbowY}`}
          fill="none"
          stroke={AMBER_RIM}
          strokeWidth="0.54"
          strokeLinecap="round"
          opacity="0.82"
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

export function SurvivorActorFigure({
  character,
  pose,
  gait,
  winter,
}: {
  character: Character;
  pose: ActorPose;
  gait: ActorGait;
  winter: boolean;
}) {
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
    look.extras.includes('backpack') ||
    character.equipment.pack === 'tacticalPack' ||
    character.orders.night.kind === 'scavenge' ||
    pose === 'scavenge';
  const weapon = character.equipment.weapon;
  const longGun = weapon === 'rifle' || weapon === 'shotgun' || weapon === 'crossbow';
  const hold = !['walk', 'climb', 'chat', 'rest'].includes(pose);
  const cane = look.extras.includes('cane') && !hold && pose !== 'climb';
  const phaseSec = actorPhaseSeconds(character.id);
  const coldBreath = winter || gait === 'shiver';

  const coatGradId = `coat_${uid}`;
  const skinGradId = `skin_${uid}`;
  const pantsGradId = `pants_${uid}`;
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
        <linearGradient id={coatGradId} x1="0" y1="0.1" x2="1" y2="0.25">
          <stop offset="0%" stopColor={tone(look.topColor, -0.44)} />
          <stop offset="52%" stopColor={look.topColor} />
          <stop offset="88%" stopColor={tone(look.topColor, 0.16)} />
          <stop offset="100%" stopColor={tone(look.topColor, 0.26)} />
        </linearGradient>
        <linearGradient id={skinGradId} x1="0" y1="0.2" x2="1" y2="0.35">
          <stop offset="0%" stopColor={tone(look.skin, -0.34)} />
          <stop offset="48%" stopColor={look.skin} />
          <stop offset="100%" stopColor={tone(look.skin, 0.16)} />
        </linearGradient>
        <linearGradient id={pantsGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={tone(look.pants, -0.38)} />
          <stop offset="58%" stopColor={look.pants} />
          <stop offset="100%" stopColor={tone(look.pants, 0.15)} />
        </linearGradient>
        {/* Keskin tarama çizgilerini bulandırmadan bedene üç boyutlu kabartma ve sıcak tepe ışığı veren filtre */}
        <filter id={volFilterId} x="-15%" y="-8%" width="130%" height="116%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.35" result="bump" />
          <feDiffuseLighting in="bump" surfaceScale="2.1" diffuseConstant="1.08" lightingColor="#fff4e4" result="light">
            <feDistantLight azimuth="235" elevation="46" />
          </feDiffuseLighting>
          <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="0.62" k2="0.54" k3="0" k4="0" result="lit" />
          <feComposite in="lit" in2="SourceAlpha" operator="in" />
        </filter>
      </defs>

      <ellipse className="actor-floor-shadow-outer" cx="35" cy="103.8" rx="18.5" ry="4.6" fill="rgba(6, 5, 4, 0.44)" />
      <ellipse className="actor-floor-shadow" cx="35" cy="103.2" rx="12.8" ry="2.8" fill="rgba(4, 3, 2, 0.8)" />

      <g className="actor-body-root" filter={`url(#${volFilterId})`} style={jointStyle(35, 99)}>
        {pack && (
          <g className="actor-backpack" transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
            <path
              d={`M${b.shL - 6.6} 33 Q${b.shL - 7.2} 30.8 ${b.shL - 4} 30.8 L${b.shL + 1} 30.8 L${b.shL + 1} 56.2 L${b.shL - 5.6} 56.2 Q${b.shL - 7.4} 56.2 ${b.shL - 7.1} 53 Z`}
              fill="#33302c"
              stroke={CHARCOAL_INK}
              strokeWidth="0.95"
            />
            <path d={`M${b.shL - 5.7} 43.8 h5.5 v7.4 h-5.5 Z`} fill="#24211e" stroke={CHARCOAL_INK} strokeWidth="0.58" />
            <rect x={b.shL - 4.1} y="46.2" width="1.4" height="1.8" rx="0.2" fill="#7c756b" />
            <path d={`M${b.shL - 5.8} 36 l3.2 -2.4 M${b.shL - 5.8} 40 l3.4 -2.4`} stroke={CHARCOAL_INK} strokeWidth="0.42" opacity="0.6" />
            {warm && (
              <g>
                <rect
                  x={b.shL - 6.8}
                  y="28.2"
                  width="7.8"
                  height="3.3"
                  rx="1.2"
                  fill="#575149"
                  stroke={CHARCOAL_INK}
                  strokeWidth="0.58"
                />
                <path d={`M${b.shL - 4.6} 28.2 v3.3 M${b.shL - 1.4} 28.2 v3.3`} stroke="#211e1b" strokeWidth="0.55" />
              </g>
            )}
          </g>
        )}

        <g transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
          <Arm look={look} front={false} hold={false} warm={warm} />
          <Leg look={look} x={b.cx - 3} back wound={false} winter={winter} pantsGradId={pantsGradId} />
          <Leg look={look} x={b.cx + 3} back={false} wound={character.wound > 0} winter={winter} pantsGradId={pantsGradId} />
          <Torso look={look} armor={armor} warm={warm} slungLongGun={longGun && pose !== 'guard'} coatGradId={coatGradId} />
        </g>

        <g transform="translate(35.4 28.6) scale(0.86) translate(-35.4 -28.6)">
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

        <g transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
          <Arm look={look} front hold={hold} warm={warm}>
            {cane && (
              <g className="actor-prop-cane">
                <path
                  d={`M${b.cx + 4.2} 58 L${b.cx + 6.2} 102.6`}
                  stroke="#38332d"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d={`M${b.cx + 1.8} 57.6 Q${b.cx + 4} 55.4 ${b.cx + 5} 58`}
                  fill="none"
                  stroke="#574f45"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Görev eşyaları ön elde (dirsek hareketini doğal biçimde takip eder) */}
            <g transform="translate(-5 -3)">
              {pose === 'guard' && (
                <g className="actor-prop-guard">
                  {longGun ? (
                    <g>
                      <path
                        d="M36.8 57.6 L45.2 55.2 L45.8 57.8 L37.6 60.4 Z"
                        fill="#4e3b2b"
                        stroke={CHARCOAL_INK}
                        strokeWidth="0.8"
                      />
                      <path
                        d="M45.0 55.2 L61.6 50.8 L62.1 52.5 L45.6 57.2 Z"
                        fill="#211f1d"
                        stroke={CHARCOAL_INK}
                        strokeWidth="0.85"
                      />
                      <path d="M49.5 56.2 L50.4 59.8 L48.4 60.2 L47.8 56.6 Z" fill="#1b1917" />
                    </g>
                  ) : (
                    <rect x="50" y="53.4" width="7.4" height="3.1" rx="0.8" fill="#292724" stroke={CHARCOAL_INK} strokeWidth="0.65" />
                  )}
                  <polygon
                    className="actor-flashlight-cone"
                    points="56.5,53.6 96,39 96,69"
                    fill="rgba(238, 190, 122, 0.2)"
                    style={jointStyle(56.5, 53.6)}
                  />
                </g>
              )}

              {pose === 'scavenge' && (
                <g className="actor-prop-scavenge">
                  {/* Keşif hazırlığı: elde çelik levye ve kısık el feneri */}
                  <path
                    d="M49.6 58.6 L57.4 45.4 Q58.8 43.2 60.6 44.8 L59.4 46.2"
                    fill="none"
                    stroke="#595550"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <path d="M50.4 57.8 L56.8 46.6" stroke={AMBER_RIM} strokeWidth="0.42" opacity="0.7" />
                </g>
              )}

              {pose === 'craft' && (
                <g className="actor-prop-hammer">
                  <line
                    x1="51.8"
                    y1="56.2"
                    x2="56.6"
                    y2="43.8"
                    stroke="#5c5750"
                    strokeWidth="2.0"
                    strokeLinecap="round"
                  />
                  <path
                    d="M54.2 44.4 C53.4 41.6 56.2 40.0 58.8 41.2 L57.1 42.9 L58.1 44.1 L59.8 42.5 C60.6 44.5 58.5 46.6 55.8 45.6 Z"
                    fill="#7c7770"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.75"
                  />
                  <g className="actor-sparks">
                    <circle cx="62" cy="54" r="1.15" fill="#f0ad62" />
                    <circle cx="65.2" cy="48.8" r="0.88" fill="#d9823b" />
                    <circle cx="58.8" cy="47.8" r="0.98" fill="#f7d9ab" />
                  </g>
                </g>
              )}

              {pose === 'clearPanels' && (
                <g className="actor-prop-broom">
                  {/* Avluda güneş panellerindeki karı süpüren uzun saplı fırça ve savrulan kar tozları */}
                  <line x1="45.6" y1="49.2" x2="62.4" y2="66.2" stroke="#6b563e" strokeWidth="1.55" strokeLinecap="round" />
                  <path
                    d="M59.4 67.8 L65.2 63.2 L67.6 66.4 L61.4 71.2 Z"
                    fill="#3a3632"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.75"
                  />
                  <g className="actor-snow-sweep">
                    <circle cx="66.5" cy="62.4" r="1.1" fill="rgba(232, 240, 250, 0.85)" />
                    <circle cx="69.2" cy="65.6" r="0.85" fill="rgba(222, 234, 248, 0.72)" />
                    <circle cx="64.8" cy="70.2" r="0.95" fill="rgba(236, 244, 252, 0.78)" />
                  </g>
                </g>
              )}

              {pose === 'water' && (
                <g className="actor-prop-water">
                  {/* Taşınan ağır su bidonu */}
                  <rect x="49.2" y="54.2" width="8.6" height="10.8" rx="1.4" fill="#4f616d" stroke={CHARCOAL_INK} strokeWidth="0.85" />
                  <path d="M51.4 54.2 V52.4 H55.6 V54.2" fill="none" stroke="#36424a" strokeWidth="1.2" />
                  <rect x="55.2" y="52.2" width="1.9" height="1.4" rx="0.3" fill="#b86b52" />
                  <path d="M50.4 59.8 Q53.5 58.8 56.6 59.8" fill="none" stroke="rgba(196, 224, 242, 0.75)" strokeWidth="0.9" />
                </g>
              )}

              {pose === 'garden' && (
                <g className="actor-prop-garden">
                  <path
                    d="M50 53.6 L58 55 L56.6 61 L49.4 59.6 Z"
                    fill="#5a5852"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.9"
                  />
                  <line x1="58" y1="55.6" x2="62.4" y2="58.4" stroke="#5a5852" strokeWidth="1.5" />
                  <circle className="actor-water-drop d1" cx="62.6" cy="62" r="0.95" fill="#b8c4cc" />
                  <circle className="actor-water-drop d2" cx="61" cy="66" r="0.85" fill="#b8c4cc" />
                </g>
              )}

              {pose === 'radio' && (
                <g className="actor-prop-radio">
                  <rect
                    x="49"
                    y="50"
                    width="8.4"
                    height="10"
                    rx="1.2"
                    fill="#7d776f"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.9"
                  />
                  <line x1="50.6" y1="53.4" x2="55.8" y2="53.4" stroke="#262320" strokeWidth="0.9" />
                  <line x1="50.6" y1="56.6" x2="55" y2="56.6" stroke="#262320" strokeWidth="0.9" />
                  <circle cx="56.0" cy="51.8" r="0.65" fill="#8fd19e" />
                </g>
              )}

              {pose === 'treat' && (
                <g className="actor-prop-treat">
                  <rect
                    x="49"
                    y="51.6"
                    width="9.4"
                    height="6.8"
                    rx="1.4"
                    fill="#aca59b"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.9"
                  />
                  <line x1="53.7" y1="52.8" x2="53.7" y2="57.2" stroke="#5e241e" strokeWidth="1.4" />
                  <line x1="51.5" y1="55" x2="55.9" y2="55" stroke="#5e241e" strokeWidth="1.4" />
                </g>
              )}

              {pose === 'warm' && (
                <g className="actor-prop-mug">
                  <rect
                    x="50.4"
                    y="51.6"
                    width="5.8"
                    height="6.6"
                    rx="0.9"
                    fill="#8c867d"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.85"
                  />
                  <path d="M56.2 53.0 Q58.2 53.2 58.0 55.2 Q57.8 56.8 56.2 56.8" fill="none" stroke="#6e685f" strokeWidth="0.85" />
                  <path d="M50.4 52.1 H56.2" stroke={AMBER_RIM} strokeWidth="0.65" />
                  <path
                    className="actor-mug-steam"
                    d="M53.2 49.8 Q51.6 46.4 53.8 43.4"
                    fill="none"
                    stroke="rgba(228, 218, 202, 0.58)"
                    strokeWidth="1.05"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {pose === 'cook' && (
                <g className="actor-prop-cook">
                  <line x1="46" y1="54.2" x2="51" y2="54.2" stroke="#24211e" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M50.5 52.2 H61.5 L59.8 57.6 H52.2 Z" fill="#363431" stroke={CHARCOAL_INK} strokeWidth="0.9" />
                  <ellipse cx="56" cy="52.4" rx="4.8" ry="1.3" fill={AMBER_RIM} />
                  <line x1="56.4" y1="52.2" x2="60.8" y2="44.8" stroke="#6e6860" strokeWidth="1.3" strokeLinecap="round" />
                  <path
                    className="actor-mug-steam"
                    d="M54 50 Q52.4 46 54.6 42.6"
                    fill="none"
                    stroke="rgba(228, 218, 204, 0.68)"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                  />
                  <path
                    className="actor-mug-steam s2"
                    d="M58 49.4 Q56.6 45.4 58.6 42"
                    fill="none"
                    stroke="rgba(228, 218, 204, 0.52)"
                    strokeWidth="1.05"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {pose === 'eat' && (
                <g className="actor-prop-eat">
                  <path d="M49.4 52.8 Q54.2 59.6 59 52.8 Z" fill="#59534c" stroke={CHARCOAL_INK} strokeWidth="0.9" />
                  <ellipse cx="54.2" cy="52.8" rx="4.6" ry="1.4" fill={AMBER_RIM} stroke={CHARCOAL_INK} strokeWidth="0.6" />
                  <line x1="55.2" y1="52.4" x2="58.6" y2="46.2" stroke="#9e9890" strokeWidth="1.2" strokeLinecap="round" />
                  <path
                    className="actor-mug-steam"
                    d="M53.6 50.2 Q52 46.6 54.2 43.8"
                    fill="none"
                    stroke="rgba(228, 218, 204, 0.62)"
                    strokeWidth="1.05"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {pose === 'drink' && (
                <g className="actor-prop-drink">
                  <rect
                    x="50.4"
                    y="50.4"
                    width="6.2"
                    height="7.8"
                    rx="1.2"
                    fill="#6e7378"
                    stroke={CHARCOAL_INK}
                    strokeWidth="0.85"
                  />
                  <rect x="52" y="48.8" width="3" height="1.8" rx="0.4" fill="#94908a" stroke={CHARCOAL_INK} strokeWidth="0.6" />
                  <path d="M51.2 54.4 H55.8" stroke="#c2d0d8" strokeWidth="1.1" />
                  <circle className="actor-water-drop d1" cx="54.2" cy="46.6" r="0.95" fill="#b8c8d4" />
                  <circle className="actor-water-drop d2" cx="56.6" cy="48.4" r="0.8" fill="#b8c8d4" />
                </g>
              )}
            </g>
          </Arm>
        </g>
      </g>
    </svg>
  );
}
