// Sığınaktaki tam boy karakter figürü. Her figür, karakterin profil portresiyle (public/art/characters/*.jpg)
// birebir aynı kişiyi ve aynı karakalem / kömür (charcoal & graphite chiaroscuro) çizim tekniğini taşır:
// - Düz vektör renkleri yerine kömür siyahı (#110f0d), grafit gri tonları (#2b2825 .. #9e978e),
//   tebeşir beyazı vurgular (#dfd8cd) ve portrelerin sağ konturundaki sıcak kehribar kenar ışığı (#d99456).
// - Çapraz kalem taramaları (cross-hatching), kumaş kıvrımları, dikiş/yama izleri ve portreyle birebir
//   eşleşen yüz, bakış, saç, sakal ve aksesuar detayları.
import { ARCHETYPES, type ArchetypeId, type Character } from '@kusatma/rules';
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
  // Dr. Elif Karaca, 34: açık lekeli beyaz/gri önlük, kalın koyu balıkçı yaka, dağınık ense topuzu ve yüz yanından sarkan tutamlar, çift borulu steteskop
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
  // Mert Ustaoğlu, 41: kalkık yakalı kalın iş ceketi, omuz yaması, kısa taranmış koyu saç, kirli sakal, elmacıkta yağ izi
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
  // Sevgi Demir, 52: kalın saç örgüsü desenli hırka, kare dikişli önlük, kırlaşmış ortadan ayrık basık topuz, şefkatli yorgun çizgiler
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
  // Tuna Bozkurt, 44: dik yakalı apoletli askeri sahra ceketi, kırçıl kısa saç, sağ kaş üstünde yara izi, kırçıl kirli sakal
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
  // Defne Yalçın, 29: alında kayışlı kafa feneri, ince çerçeveli gözlük, kapüşonlu parka, göğüs cebinde antenli telsiz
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
  // Kerem Çelik, 46: parçalı dikişli tüvit kasket, kırçıl gür sakal, kalın boyun atkısı, geniş yakalı palto, tokalı çapraz çanta kayışı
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
  // Burak Kaya, 26: yatay boğumlu şişme yelek, kolunda üç şeritli spor ceket, kalın sırt çantası askıları, kısa dağınık saç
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
  // Zeynep Aksoy, 31: omuz hizasında dalgalı saçlar, kalkık yakalı arazi ceketi, çapraz kamera/çanta askısı, göğüs cebinde basın not defteri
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
  // İrem Sönmez, 21: dağınık kısa katlı saç, çene altına sarılı kalın örgü atkı, omuzda yamalı kapüşonlu ceket, sırt çantası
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
  // Hasan Erdem, 66: geriye taranmış gümüş-beyaz saç ve gür beyaz sakal, ekoseli atkı, kalın örgü şal yaka hırka, baston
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
/** Gövdenin yatay genişletme çarpanı (baş hariç). */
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

function Hair({ look, layer }: { look: FigureLook; layer: 'back' | 'front' }) {
  const c = look.hair;
  const dark = tone(c, -0.38);
  const hi = look.old ? '#ebe5dc' : tone(c, 0.28);
  switch (look.hairStyle) {
    case 'bunLow':
      return layer === 'back' ? (
        <g>
          {/* Dr. Elif: ensede dağınık topuz ve serbest bukleler */}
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
          {/* Portredeki yüzün iki yanından sarkan ince saç tutamları ve kehribar kenar ışığı */}
          <path d="M33.6 13.2 Q34.4 17.8 33.4 22.6 M40.4 12.6 Q41.6 16.8 40.5 21.4" fill="none" stroke={c} strokeWidth="0.85" strokeLinecap="round" />
          <path d="M31.6 10.4 Q35.2 9.0 39.4 10.6 M32.4 12.2 Q31.2 15.8 31.8 19.2" fill="none" stroke={hi} strokeWidth="0.45" />
          <path d="M38.2 8.7 Q40.8 9.8 41.1 13.2" fill="none" stroke={AMBER_RIM} strokeWidth="0.55" opacity="0.85" />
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
          {/* Sevgi: kırlaşmış saç telleri ve şakaktan inen ince tutam */}
          <path d="M32.4 9.6 Q36.0 9.1 39.8 11.0 M31.6 11.4 Q34.4 10.6 37.6 11.4" fill="none" stroke="#b5aea4" strokeWidth="0.6" />
          <path d="M40.3 12.6 Q41.3 16.2 40.4 19.6" fill="none" stroke={c} strokeWidth="0.65" />
          <path d="M37.8 8.8 Q40.6 9.8 40.8 12.8" fill="none" stroke={AMBER_RIM} strokeWidth="0.5" opacity="0.8" />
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
          <path d="M38.4 8.6 Q41.0 10.0 41.1 13.4" fill="none" stroke={AMBER_RIM} strokeWidth="0.55" opacity="0.85" />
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
          {/* Karakalem saç tarama çizgileri */}
          <path d="M31.6 10.6 Q34.8 9.2 38.8 10.0 M32.4 12.0 Q35.2 10.6 39.6 11.2" fill="none" stroke={hi} strokeWidth="0.48" />
          <path d="M38.2 8.7 Q40.6 9.8 40.8 12.3" fill="none" stroke={AMBER_RIM} strokeWidth="0.5" opacity="0.8" />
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
          {/* Tuna: kırçıl asker tıraşı tebeşir çizgileri */}
          <path d="M31.4 11.0 L33.2 9.8 M33.6 10.4 L35.8 9.4 M36.2 10.2 L38.6 9.6 M31.2 13.2 L32.6 11.8" stroke="#c5beb4" strokeWidth="0.5" strokeLinecap="round" />
          <path d="M38.4 9.1 Q40.3 10.0 40.5 12.0" fill="none" stroke={AMBER_RIM} strokeWidth="0.5" opacity="0.8" />
        </g>
      );
    case 'flatcap':
      return layer === 'back' ? (
        <path d="M30.6 13 Q29.8 15.8 30.6 18.2 L32.4 17.6 Q32 15 32.6 13 Z" fill={c} />
      ) : (
        <g>
          {/* Kerem: parçalı dikişli karakalem tüvit kasket ve siperlikte kehribar ışık */}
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
          {/* Hasan: geriye taranmış gümüş-beyaz saç telleri */}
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

function Head({ look, pose }: { look: FigureLook; pose: ActorPose }) {
  const f = look.sex === 'f';
  const skin = look.skin;
  const shade = tone(skin, -0.32);
  const deepShade = tone(skin, -0.52);
  const chalk = tone(skin, 0.28);
  const has = (e: Extra) => look.extras.includes(e);

  // 3/4 profil anatomik yüz konturu: alın, kaş kemeri, burun sırtı, dudak ve çene.
  const face = f
    ? 'M30.8 14 Q31.2 9.4 35.6 9.4 Q40.0 9.6 40.2 13.8 L41.1 16.7 Q40.9 17.7 40.0 18.0 L39.8 19.7 Q38.7 22.2 35.8 22.3 Q32.3 22.0 31.1 19.2 Z'
    : 'M30.6 14 Q31.0 9.3 35.6 9.3 Q40.2 9.5 40.4 14.0 L41.4 17.1 Q41.1 18.1 40.2 18.5 L40.0 20.4 Q38.9 23.1 35.8 23.2 Q32.1 22.8 30.8 19.6 Z';

  return (
    <g className="actor-head">
      <g transform="translate(0 1.6)">
        <Hair look={look} layer="back" />
        {/* Boyun ve sternokleidomastoid kas/gölge taraması */}
        <path
          d={f ? 'M33.0 20.4 L37.5 20.4 L37.9 27.6 L32.8 27.6 Z' : 'M32.4 20.8 L37.9 20.8 L38.5 28.2 L32.0 28.2 Z'}
          fill={shade}
          stroke={CHARCOAL_INK}
          strokeWidth="0.6"
        />
        <path d="M33.2 21.4 L34.8 26.8 M34.4 21.4 L36.0 26.8" stroke={deepShade} strokeWidth="0.45" />

        {/* Ana yüz kütlesi (karakalem kâğıt tonu) */}
        <path d={face} fill={skin} stroke={CHARCOAL_INK} strokeWidth="0.85" strokeLinejoin="round" />

        {/* Chiaroscuro: Başın sol/arka yarısında kömür gölge ve çapraz kalem taraması */}
        <path
          d="M30.9 13.4 Q31.2 18.6 33.8 21.8 L35.6 22.2 Q33.8 19.2 34.2 14.2 Q33.2 12.0 30.9 13.4 Z"
          fill={shade}
          opacity="0.82"
        />
        <path
          d="M31.6 15.0 l2.2 -1.8 M31.6 16.8 l2.4 -2.0 M32.0 18.6 l2.6 -2.1 M32.8 20.2 l2.4 -1.8"
          stroke={deepShade}
          strokeWidth="0.38"
          opacity="0.75"
        />

        {/* Tebeşir beyazı (chalk) alın, burun sırtı ve elmacık aydınlatması */}
        <path
          d="M36.6 10.6 Q39.2 10.8 39.6 13.6 M39.6 14.6 L40.7 16.9 M36.2 16.8 Q37.8 16.6 38.8 17.6"
          fill="none"
          stroke={chalk}
          strokeWidth="0.65"
          strokeLinecap="round"
          opacity="0.78"
        />

        {/* Portrelerin imzası: yüzün sağ/ön konturunda sıcak kehribar kenar ışığı (amber rim-light) */}
        <path
          d={
            f
              ? 'M39.6 10.8 L40.2 13.8 L41.1 16.7 L40.0 18.0 L39.7 19.9 Q38.8 21.8 37.0 22.1'
              : 'M39.8 10.8 L40.4 14.0 L41.4 17.1 L40.2 18.5 L40.0 20.4 Q39.0 22.6 37.0 23.0'
          }
          fill="none"
          stroke={AMBER_RIM}
          strokeWidth="0.65"
          strokeLinecap="round"
          opacity="0.9"
        />

        {/* Kulak ve iç kıvrım gölgesi */}
        <ellipse cx="33.1" cy="16.5" rx="1.15" ry="1.75" fill={shade} stroke={CHARCOAL_INK} strokeWidth="0.6" />
        <path d="M32.9 15.5 Q33.5 16.5 32.9 17.4" fill="none" stroke={deepShade} strokeWidth="0.45" />

        {/* Derin göz çukuru gölgesi, üst göz kapağı, iris, tebeşir parıltısı ve yorgun göz altı halkası */}
        <ellipse cx="38.5" cy="15.7" rx="1.35" ry="0.85" fill={shade} opacity="0.75" />
        <path d="M37.4 15.5 Q38.5 14.8 39.6 15.5" fill="none" stroke={CHARCOAL_INK} strokeWidth="0.65" strokeLinecap="round" />
        <circle cx="38.6" cy="15.7" r="0.52" fill={CHARCOAL_INK} />
        <circle cx="38.8" cy="15.5" r="0.2" fill="#f5efe6" />
        {/* Göz altı yorgunluk çizgisi */}
        <path d="M37.4 16.4 Q38.5 16.9 39.5 16.3" fill="none" stroke={deepShade} strokeWidth="0.42" />

        {/* Karakteristik kaş */}
        <path
          d={f ? 'M37.1 14.2 Q38.5 13.5 40.0 14.0' : 'M36.8 14.0 Q38.5 13.1 40.2 13.7'}
          fill="none"
          stroke={CHARCOAL_INK}
          strokeWidth={f ? 0.65 : 0.9}
          strokeLinecap="round"
        />

        {/* Elmacık kemiği altı çukur taraması ve burun kanadı */}
        <path d="M35.6 17.6 Q36.8 18.8 37.8 19.6 M39.2 17.6 Q39.6 18.1 40.1 18.0" fill="none" stroke={deepShade} strokeWidth="0.45" />

        {/* Üst dudak gölgesi ve alt dudak vurgusu */}
        <path d="M37.8 19.9 Q38.8 19.6 39.8 19.9" fill="none" stroke={CHARCOAL_INK} strokeWidth="0.6" strokeLinecap="round" />
        <path d="M38.1 20.5 Q38.9 20.8 39.6 20.4" fill="none" stroke={deepShade} strokeWidth="0.45" strokeLinecap="round" />

        {/* Portreye özel yüz izleri: is lekesi, yağ izi, kaş yarası, yaşlılık çizgileri */}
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

        {/* Kirli sakal (karakalem nokta ve kısa tarama darbeleri) */}
        {look.beard === 'stubble' && (
          <g>
            <path
              d="M31.6 19.2 Q33.4 23.2 36.0 23.2 Q39.2 23.0 40.1 20.3 L39.5 19.7 Q37.6 21.5 34.0 20.5 Q32.4 19.9 31.6 19.2 Z"
              fill={look.beardColor}
              opacity="0.52"
            />
            <path
              d="M33.2 20.4 l0.4 0.7 M34.4 21.0 l0.4 0.8 M35.6 21.4 l0.4 0.8 M36.8 21.5 l0.4 0.8 M38.0 21.2 l0.4 0.8 M38.2 19.2 l0.8 0.2"
              stroke={CHARCOAL_INK}
              strokeWidth="0.4"
              opacity="0.7"
            />
          </g>
        )}

        {/* Gür sakal (Kerem ve Hasan: karakalem kıl taraması + kehribar sakal ucu ışığı) */}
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

        {/* Defne: ince çerçeveli gözlük ve kehribar yansıma damlası */}
        {has('glasses') && (
          <g fill="none" stroke="#181614" strokeWidth="0.6">
            <rect x="37.2" y="14.5" width="3.1" height="2.4" rx="0.5" fill="rgba(220, 212, 200, 0.12)" />
            <path d="M37.2 15.4 L33.6 15.1" />
            <circle cx="39.6" cy="16.5" r="0.32" fill={AMBER_RIM} stroke="none" />
          </g>
        )}

        {/* Defne: elastik bantlı dikdörtgen kafa feneri */}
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
      </g>
    </g>
  );
}

function Torso({ look, armor, warm }: { look: FigureLook; armor: boolean; warm: boolean }) {
  const b = bodyFrame(look);
  const c = look.topColor;
  const dark = tone(c, -0.35);
  const deep = tone(c, -0.55);
  const hi = tone(c, 0.25);
  const has = (e: Extra) => look.extras.includes(e);
  const hem = look.hem;
  const hemFlare = hem > 70 ? 2.3 : 0.7;

  // Gövde ve ceket silueti
  const coat = b.f
    ? `M${b.shL} 30.4 Q${b.cx} 27.2 ${b.shR} 30.0 Q${b.chestR + 0.6} 35 ${b.chestR - 0.1} 40 L${b.waistR} 49.5 Q${b.hipR + 0.4} 55 ${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} Q${b.hipL - 0.4} 55 ${b.waistL} 49.5 L${b.shL - 0.6} 40 Q${b.shL - 1.2} 34 ${b.shL} 30.4 Z`
    : `M${b.shL} 30.0 Q${b.cx} 27.0 ${b.shR} 29.6 Q${b.chestR + 0.5} 34 ${b.chestR} 40 L${b.waistR} 51 L${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} L${b.waistL} 51 L${b.shL - 0.8} 40 Q${b.shL - 1} 34 ${b.shL} 30.0 Z`;
  const frontEdge = b.cx + 3.2;

  return (
    <g className="actor-torso">
      {/* Ana ceket/üst giysi kütlesi */}
      <path d={coat} fill={c} stroke={CHARCOAL_INK} strokeWidth="1.05" strokeLinejoin="round" />

      {/* Chiaroscuro: Sırt/sol yarıda derin kömür gölgesi */}
      <path
        d={`M${b.shL} 30.4 Q${b.shL - 1.2} 36 ${b.waistL} 49.5 L${b.hipL - hemFlare} ${hem} L${b.hipL + 3.8} ${hem} L${b.waistL + 3.2} 49 L${b.shL + 3.2} 31.2 Z`}
        fill={deep}
        opacity="0.62"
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
        opacity="0.22"
      />

      {/* İçteki giysi: Doktorun fitilli balıkçı yakası veya iç kazak */}
      {look.open ? (
        <g>
          <path
            d={`M${b.cx - 0.2} 27.6 L${frontEdge + 1.8} 28.2 L${frontEdge + 2.0} ${Math.min(hem - 2, 58)} L${frontEdge - 1.0} ${Math.min(hem - 2, 58)} Z`}
            fill={look.under}
            stroke={CHARCOAL_INK}
            strokeWidth="0.65"
          />
          {/* Balıkçı yaka fitil çizgileri */}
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

      {/* Kalkık yaka ve klapa detayları (portrelerdeki sert yaka konturları) */}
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
        strokeWidth="0.7"
        strokeLinecap="round"
        opacity="0.88"
      />

      {/* Arketipe özel ceket/kumaş detayları */}
      {look.open && (
        <path
          d={`M${frontEdge - 0.8} 29.4 L${frontEdge - 1.2} ${hem}`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.85"
        />
      )}

      {look.top === 'labcoat' && (
        <g stroke={CHARCOAL_INK} strokeWidth="0.6" fill="none">
          {/* Dr. Elif: geniş önlük klapası, cep ve kömür/is lekeleri */}
          <path d={`M${frontEdge - 0.8} 29.6 L${b.cx - 1.4} 36.4 L${frontEdge - 1.0} 41.0`} fill={ tone(c, 0.12) } />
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
          {/* Defne: arkaya katlanmış kalın kapüşon ve fermuar hattı */}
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
          {/* Burak: şişme yelek yatay boğumları ve tebeşir parlaklık çizgileri */}
          {[34.5, 39.5, 44.5, 49.5, 54.5].map((y) => (
            <g key={y}>
              <path d={`M${b.shL - 0.6} ${y} Q${b.cx} ${y + 1.3} ${b.chestR - 0.2} ${y}`} />
              <path d={`M${b.cx - 2} ${y - 1.1} Q${b.cx + 2} ${y - 0.4} ${b.chestR - 1.2} ${y - 1.0}`} stroke={CHALK_HIGHLIGHT} strokeWidth="0.38" opacity="0.45" />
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
          {/* Sevgi & Hasan: kalın saç örgüsü (cable-knit) dokusu */}
          {[33.5, 38.0, 42.5, 47.0, 51.5, 56.0, 60.5].map((y) => (
            <path
              key={y}
              d={`M${b.shL + 0.8} ${y} l1.5 1.4 l1.5 -1.4 l1.5 1.4 l1.5 -1.4 l1.5 1.4 l1.5 -1.4 l1.5 1.4`}
            />
          ))}
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.4} ${hem}`} strokeWidth="0.85" />
        </g>
      )}

      {/* Omuz/kol dikişli kare yama (Mert ve İrem portrelerinden) */}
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

      {/* Sevgi: omuz askılı ve kare dikişli karakalem mutfak önlüğü */}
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

      {/* Dr. Elif: boyunda çift borulu gerçekçi steteskop */}
      {has('stethoscope') && (
        <g fill="none" stroke="#141312" strokeWidth="1.05" strokeLinecap="round">
          <path d={`M${b.cx - 2.4} 28.4 Q${b.cx - 1.8} 36.2 ${b.cx + 0.8} 40.4`} />
          <path d={`M${b.cx + 3.6} 28.4 Q${b.cx + 4.8} 34.4 ${b.cx + 3.2} 40.4`} />
          <circle cx={b.cx + 0.8} cy="41.4" r="1.45" fill="#7c7770" stroke={CHARCOAL_INK} strokeWidth="0.65" />
          <circle cx={b.cx + 0.8} cy="41.4" r="0.65" fill="#b8b1a6" stroke="none" />
          <path d={`M${b.cx + 2.4} 37.8 Q${b.cx + 3.2} 36.0 ${b.cx + 4.0} 37.8 L${b.cx + 4.3} 41.2`} stroke="#9e978e" strokeWidth="0.65" />
        </g>
      )}

      {/* Zeynep: çapraz kamera/çanta kayışı ve göğüs cebinde basın defteri */}
      {has('pressBadge') && (
        <g>
          <path d={`M${b.shR - 0.4} 29.8 L${b.waistL + 1.2} 53.0`} stroke="#1e1c1a" strokeWidth="1.4" />
          <rect x={b.cx + 1.0} y="37.4" width="5.2" height="3.8" rx="0.4" fill="#b3aca1" stroke={CHARCOAL_INK} strokeWidth="0.55" />
          <path d={`M${b.cx + 1.7} 38.7 h3.6 M${b.cx + 1.7} 39.9 h2.4`} stroke="#3a3632" strokeWidth="0.45" />
        </g>
      )}

      {/* Defne: göğüs cebinde uzun antenli telsiz */}
      {has('radio') && (
        <g>
          <rect x={b.cx + 1.8} y="35.4" width="3.0" height="4.8" rx="0.4" fill="#211f1d" stroke={CHARCOAL_INK} strokeWidth="0.55" />
          <path d={`M${b.cx + 2.4} 36.8 h1.8 M${b.cx + 2.4} 37.8 h1.8 M${b.cx + 2.4} 38.8 h1.8`} stroke="#6e6962" strokeWidth="0.4" />
          <path d={`M${b.cx + 4.2} 35.4 L${b.cx + 4.8} 30.8`} stroke="#141312" strokeWidth="0.75" strokeLinecap="round" />
        </g>
      )}

      {/* Kerem: üzerinde metal tokalı geniş deri çapraz çanta kayışı */}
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

      {/* Burak & İrem: dolgulu sırt çantası omuz askıları */}
      {has('backpack') && (
        <g fill="none" stroke="#1f1d1b" strokeWidth="1.45">
          <path d={`M${b.shR - 1.4} 29.8 Q${b.cx + 2.6} 40.0 ${b.cx + 1.0} 48.5`} />
          <path d={`M${b.shL + 1.4} 30.2 Q${b.cx - 2.8} 40.0 ${b.cx - 2.0} 48.5`} />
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
        </g>
      )}

      {/* Kalın örgü boyun atkısı (Kerem, İrem veya kış modu) */}
      {(warm || has('scarf')) && !has('plaidScarf') && (
        <g>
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

      {/* Hasan: ekoseli (tartan) karakalem boyun atkısı */}
      {has('plaidScarf') && (
        <g>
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

function Leg({ look, x, back, wound }: { look: FigureLook; x: number; back: boolean; wound: boolean }) {
  const b = bodyFrame(look);
  const pants = back ? tone(look.pants, -0.22) : look.pants;
  const dark = tone(pants, -0.4);
  const shoeLen = b.f ? 7.2 : 8.5;
  const KNEE = 79;
  // Eklemli bacak: uyluk kalçadan döner (actor-leg-*), baldır ve ayak dizden (actor-shin).
  return (
    <g className={back ? 'actor-leg-back' : 'actor-leg-front'}>
      {/* Uyluk */}
      <path
        d={`M${x - b.leg / 2 - 0.2} 58 L${x + b.leg / 2 + 0.2} 58 Q${x + b.leg / 2 + 0.7} 67 ${x + b.leg / 2 - 0.6} ${KNEE + 1} L${x - b.leg / 2 + 1.0} ${KNEE + 1} Q${x - b.leg / 2 - 0.5} 68 ${x - b.leg / 2 - 0.2} 58 Z`}
        fill={pants}
        stroke={CHARCOAL_INK}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d={`M${x - b.leg / 2 + 0.3} 58.5 L${x - 0.4} 58.5 L${x - 0.5} ${KNEE} L${x - b.leg / 2 + 0.8} ${KNEE} Z`} fill={dark} opacity="0.55" />
      <g className="actor-shin" style={{ transformOrigin: `${x}px ${KNEE}px` }}>
        {/* Baldır: diz kapağında uylukla örtüşür, büküldüğünde arada boşluk kalmaz */}
        <path
          d={`M${x - b.leg / 2 + 1.0} ${KNEE - 1.4} L${x + b.leg / 2 - 0.6} ${KNEE - 1.4} Q${x + b.leg / 2 - 0.4} 88 ${x + b.leg / 2 - 1.0} 97.2 L${x + b.leg / 2 - 0.6} 98.6 L${x - b.leg / 2 + 0.8} 98.6 L${x - b.leg / 2 + 1.3} 96.6 Q${x - b.leg / 2 - 0.5} 86 ${x - b.leg / 2 + 1.0} ${KNEE - 1.4} Z`}
          fill={pants}
          stroke={CHARCOAL_INK}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <ellipse cx={x} cy={KNEE} rx={b.leg / 2 - 0.5} ry="2" fill={pants} />
        <path d={`M${x - b.leg / 2 + 1} ${KNEE} L${x - 0.6} ${KNEE} L${x - 0.6} 98.0 L${x - b.leg / 2 + 1.4} 98.0 Z`} fill={dark} opacity="0.55" />
        <path
          d={`M${x - 1.2} 76.5 l2.2 1.4 M${x - 1.0} 78.6 l2.0 -0.8 M${x - 1.4} 94.0 l2.4 1.0`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.5"
          opacity="0.75"
        />
        {/* Bot / ayakkabı: kalın taban, bağcık sırtı ve burun tebeşir parıltısı */}
        <g className="actor-foot" style={{ transformOrigin: `${x}px 100px` }}>
          <path
            d={`M${x - 2.9} 97.8 L${x + 2.1} 97.8 Q${x + shoeLen - 0.8} 98.5 ${x + shoeLen - 0.5} 101.4 L${x + shoeLen - 0.5} 103.0 L${x - 2.9} 103.0 Z`}
            fill={look.shoes}
            stroke={CHARCOAL_INK}
            strokeWidth="0.75"
          />
          <path d={`M${x - 2.8} 102.2 L${x + shoeLen - 0.5} 102.2`} stroke="#4f4a44" strokeWidth="0.6" />
          {!back && (
            <path
              d={`M${x + 1.6} 98.6 Q${x + shoeLen - 1.4} 99.2 ${x + shoeLen - 1.0} 101.0`}
              fill="none"
              stroke={AMBER_RIM}
              strokeWidth="0.45"
              opacity="0.7"
            />
          )}
        </g>
        {wound && (
          <g>
            <rect x={x - 2.7} y="79.6" width="5.4" height="4.6" rx="0.7" fill="#b8b0a4" stroke={CHARCOAL_INK} strokeWidth="0.75" />
            <path d={`M${x - 2.4} 81.8 h4.8`} stroke="#4a201c" strokeWidth="0.7" />
          </g>
        )}
      </g>
    </g>
  );
}

function Arm({ look, front, hold }: { look: FigureLook; front: boolean; hold: boolean }) {
  const b = bodyFrame(look);
  const sleeve = front ? look.topColor : tone(look.topColor, -0.25);
  const sx = front ? b.cx + 1.6 : b.cx - 1.8;
  const elbowX = hold ? sx + 2.4 : front ? sx + 1.0 : sx - 1.4;
  const elbowY = hold ? 44.0 : 45.0;
  const wristX = hold ? sx + 10.0 : front ? sx + 2.4 : sx - 1.6;
  const wristY = hold ? 51.6 : 57.0;
  const upper = `M${sx} 31.6 L${elbowX} ${elbowY}`;
  const fore = `M${elbowX} ${elbowY} L${wristX} ${wristY}`;
  const hand = hold ? [sx + 11.2, 52.4] : front ? [sx + 2.6, 58.6] : [sx - 1.6, 58.6];

  // Eklemli kol: üst kol omuzdan döner (actor-arm-*), ön kol dirsekten (actor-forearm).
  // Çizim sırası: üst kol konturu, ön kol (kontur + kumaş + el), üst kol kumaşı. Böylece dirsekte dikiş görünmez.
  return (
    <>
      <path className="limb-ink" d={upper} fill="none" stroke={CHARCOAL_INK} strokeWidth={b.limb + 1.1} strokeLinecap="round" />
      <g className="actor-forearm" style={{ transformOrigin: `${elbowX}px ${elbowY}px` }}>
        <path className="limb-ink" d={fore} fill="none" stroke={CHARCOAL_INK} strokeWidth={b.limb + 1.1} strokeLinecap="round" />
        <path d={fore} fill="none" stroke={sleeve} strokeWidth={b.limb} strokeLinecap="round" />
        {front && (
          <path
            d={`M${elbowX + 1.6} ${elbowY} L${wristX + 1.2} ${wristY}`}
            fill="none"
            stroke={AMBER_RIM}
            strokeWidth="0.5"
            strokeLinecap="round"
            opacity="0.8"
          />
        )}
        {/* Anatomik el ve parmak boğum çizgileri */}
        <ellipse
          cx={hand[0]}
          cy={hand[1]}
          rx={b.f ? 1.65 : 1.95}
          ry={b.f ? 1.95 : 2.25}
          fill={look.skin}
          stroke={CHARCOAL_INK}
          strokeWidth="0.65"
        />
        <path
          d={`M${hand[0]! - 0.5} ${hand[1]! - 0.4} l1.1 0.3 M${hand[0]! - 0.5} ${hand[1]! + 0.5} l1.0 0.3`}
          stroke={GRAPHITE_DARK}
          strokeWidth="0.4"
        />
      </g>
      <path d={upper} fill="none" stroke={sleeve} strokeWidth={b.limb} strokeLinecap="round" />
      {/* Dirsek kıvrım çizgileri ve Burak'ın spor şeritleri */}
      {front && (
        <path
          d={`M${elbowX - 1.2} ${elbowY - 0.8} l2.2 1.2 M${elbowX - 1.0} ${elbowY + 0.8} l2.0 -0.6`}
          stroke={CHARCOAL_INK}
          strokeWidth="0.5"
          opacity="0.75"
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
          strokeWidth="0.5"
          strokeLinecap="round"
          opacity="0.8"
        />
      )}
    </>
  );
}

export function figureLook(c: Character): FigureLook {
  return FIGURE_LOOKS[c.archetype];
}

/** Arketipin cinsiyeti (portre ve figür aynı kişiyi gösterir). */
export function figureSex(c: Character): 'f' | 'm' {
  return ARCHETYPES[c.archetype].gender === 'Kadın' ? 'f' : 'm';
}

/**
 * Sığınak içinde görev istasyonlarında duran, çalışan ve sohbet eden tam boy karakalem karakter figürü.
 * Görev eşyaları (İngiliz anahtarı/çekiç, sulama kabı, telsiz, ilk yardım çantası, emaye kupa, silah)
 * portrelerin kömür-grafit ve kehribar kenar ışığı estetiğiyle ön elde çizilir.
 */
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
  const look = figureLook(character);
  const b = bodyFrame(look);
  const armor =
    character.equipment.armor === 'armorVest' ||
    character.equipment.armor === 'riotGear' ||
    character.equipment.armor === 'motoJacket';
  const warm = character.equipment.armor === 'warmCoat' || winter;
  const pack =
    look.extras.includes('backpack') ||
    character.equipment.pack === 'tacticalPack' ||
    character.orders.night.kind === 'scavenge';
  const weapon = character.equipment.weapon;
  const longGun = weapon === 'rifle' || weapon === 'shotgun' || weapon === 'crossbow';
  const hold = !['walk', 'chat', 'rest', 'scavenge'].includes(pose);
  const cane = look.extras.includes('cane') && !hold;

  return (
    <svg
      className={`actor-svg pose-${pose} gait-${gait} sex-${look.sex} ${look.old ? 'age-old' : ''}`}
      viewBox="0 0 68 112"
      width="62"
      height="102"
      aria-hidden="true"
      data-sex={look.sex}
      data-look={character.archetype}
    >
      <defs>
        <linearGradient id={`ao-${character.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000" stopOpacity="0" />
          <stop offset="62%" stopColor="#090807" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#050403" stopOpacity="0.48" />
        </linearGradient>
        {/* Hacim ışığı: siluetin bulanık alfa kanalından kabartma çıkarılır, yukarı-soldan gelen lamba ışığıyla
            gölgelenir ve figürün renkleriyle çarpılır. Düz kesik kâğıt yerine yuvarlak, ışık alan bir beden. */}
        <filter id={`vol-${character.id}`} x="-15%" y="-8%" width="130%" height="116%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.7" result="bump" />
          <feDiffuseLighting in="bump" surfaceScale="2.6" diffuseConstant="1.15" lightingColor="#fff4e6" result="light">
            <feDistantLight azimuth="230" elevation="42" />
          </feDiffuseLighting>
          <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="1.3" k2="0" k3="0" k4="0" result="lit" />
          <feComposite in="lit" in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <ellipse className="actor-floor-shadow-outer" cx="35" cy="103.8" rx="18" ry="4.6" fill="rgba(6, 5, 4, 0.42)" />
      <ellipse className="actor-floor-shadow" cx="35" cy="103.2" rx="12.5" ry="2.8" fill="rgba(4, 3, 2, 0.78)" />
      <g className="actor-body-root" filter={`url(#vol-${character.id})`}>
        {pack && (
          <g className="actor-backpack" transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
            <path
              d={`M${b.shL - 6.4} 33 Q${b.shL - 7} 31 ${b.shL - 4} 31 L${b.shL + 1} 31 L${b.shL + 1} 56 L${b.shL - 5.6} 56 Q${b.shL - 7.2} 56 ${b.shL - 7} 53 Z`}
              fill="#33302c"
              stroke={CHARCOAL_INK}
              strokeWidth="0.95"
            />
            <path d={`M${b.shL - 5.6} 44 h5.4 v7 h-5.4 Z`} fill="#262320" stroke={CHARCOAL_INK} strokeWidth="0.55" />
            <path d={`M${b.shL - 5.8} 36 l3.2 -2.4 M${b.shL - 5.8} 40 l3.4 -2.4`} stroke={CHARCOAL_INK} strokeWidth="0.42" opacity="0.6" />
            {warm && (
              <path
                d={`M${b.shL - 6.6} 31.6 h7.6 v-3 h-7.6 Z`}
                fill="#524d46"
                stroke={CHARCOAL_INK}
                strokeWidth="0.55"
              />
            )}
          </g>
        )}
        {/* Gövde ve bacaklar yatayda genişletilir: önceki oranlarla figür çöp adam gibi inceydi
            (omuz genişliği boyun ~%14'ü; gerçekte ~%22–25). Baş ölçeklenmez. */}
        <g transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
          <g className="actor-arm-back">
            <Arm look={look} front={false} hold={false} />
          </g>
          <Leg look={look} x={b.cx - 3} back wound={false} />
          <Leg look={look} x={b.cx + 3} back={false} wound={character.wound > 0} />
          <Torso look={look} armor={armor} warm={warm} />
        </g>
        {/* Baş gerçek orana küçültülür (boy ≈ 7,5 baş): boyun dibinden ölçeklenir. */}
        <g transform="translate(35.4 28.6) scale(0.86) translate(-35.4 -28.6)">
          <Head look={look} pose={pose} />
        </g>
        <g transform={`translate(${b.cx} 0) scale(${BODY_WIDEN} 1) translate(${-b.cx} 0)`}>
        <g className="actor-arm-front">
          <Arm look={look} front hold={hold} />
          {cane && (
            <g>
              <path
                d={`M${b.cx + 4.2} 58 L${b.cx + 6.2} 102.6`}
                stroke="#38332d"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
              <path
                d={`M${b.cx + 1.8} 57.6 Q${b.cx + 4} 55.4 ${b.cx + 5} 58`}
                fill="none"
                stroke="#4a443c"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
            </g>
          )}
          {/* Görev eşyaları ön elde (karakalem & kehribar ışık stilinde) */}
          <g transform="translate(-5 -3)">
            {pose === 'guard' && (
              <g className="actor-prop-guard">
                {longGun ? (
                  <path
                    d="M38 57 L60 51.6 L60.6 53.4 L41 59.4 Z"
                    fill="#211f1d"
                    stroke={CHARCOAL_INK}
                    strokeWidth="1"
                  />
                ) : (
                  <rect x="50" y="53.6" width="7" height="3" rx="0.8" fill="#292724" stroke={CHARCOAL_INK} strokeWidth="0.6" />
                )}
                <polygon
                  className="actor-flashlight-cone"
                  points="56,54 96,40 96,70"
                  fill="rgba(235, 184, 118, 0.18)"
                />
              </g>
            )}
            {pose === 'craft' && (
              <g className="actor-prop-hammer">
                {/* Mert'in portresindeki döküm İngiliz anahtarı / ağır çekiç */}
                <line
                  x1="51.8"
                  y1="56.2"
                  x2="56.4"
                  y2="44.2"
                  stroke="#5c5750"
                  strokeWidth="2.0"
                  strokeLinecap="round"
                />
                <path
                  d="M54.2 44.6 C53.4 41.8 56.2 40.2 58.6 41.4 L57.0 43.0 L58.0 44.2 L59.6 42.6 C60.4 44.6 58.4 46.6 55.8 45.6 Z"
                  fill="#7c7770"
                  stroke={CHARCOAL_INK}
                  strokeWidth="0.75"
                />
                <g className="actor-sparks">
                  <circle cx="62" cy="54" r="1.1" fill="#e8a45c" />
                  <circle cx="65" cy="49" r="0.85" fill="#d9823b" />
                  <circle cx="59" cy="48" r="0.95" fill="#f2cfa0" />
                </g>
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
                <line x1="53.7" y1="52.8" x2="53.7" y2="57.2" stroke="#4a221d" strokeWidth="1.4" />
                <line x1="51.5" y1="55" x2="55.9" y2="55" stroke="#4a221d" strokeWidth="1.4" />
              </g>
            )}
            {pose === 'warm' && (
              <g className="actor-prop-mug">
                {/* Sevgi'nin portresindeki emaye metal kupa ve kehribar ağız kenarı */}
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
                <path d="M50.4 52.1 H56.2" stroke={AMBER_RIM} strokeWidth="0.65" />
                <path
                  className="actor-mug-steam"
                  d="M53.2 49.8 Q51.6 46.4 53.8 43.8"
                  fill="none"
                  stroke="rgba(224, 214, 198, 0.55)"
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
                  className="actor-mug-steam"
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
        </g>
        </g>
      </g>
    </svg>
  );
}
