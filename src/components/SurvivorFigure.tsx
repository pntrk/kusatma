// Sığınaktaki tam boy karakter figürü. Her figür, karakterin profil portresiyle aynı kişiyi
// anlatır: cinsiyet, yaş, beden, saç, sakal ve kıyafet portreden alınmıştır. Oranlar gerçekçi
// (boy ≈ 7,5 baş), çizim dili portrelerdeki karakalem tonlarına yakın: soluk renk, mürekkep
// kontur ve gölge tarafında ince tarama.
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

type TopKind = 'labcoat' | 'workJacket' | 'cardigan' | 'fieldJacket' | 'parka' | 'overcoat' | 'puffer' | 'hoodie';

type Extra =
  | 'stethoscope'
  | 'apron'
  | 'glasses'
  | 'headlamp'
  | 'scarf'
  | 'pressBadge'
  | 'radio'
  | 'satchel'
  | 'backpack'
  | 'cane';

export interface FigureLook {
  sex: 'f' | 'm';
  /** Omuz genişliği çarpanı (1 = ortalama). */
  build: number;
  /** Yaşlılıkta öne eğiklik. */
  old?: boolean;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  beard?: 'stubble' | 'full';
  beardColor?: string;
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

/** Portrelerden: public/art/characters/*.jpg */
export const FIGURE_LOOKS: Record<ArchetypeId, FigureLook> = {
  // Dr. Elif Karaca, 34: önü açık beyaz önlük, koyu balıkçı yaka, ensede dağınık topuz, steteskop
  doctor: {
    sex: 'f', build: 0.92, skin: '#d9bca2', hair: '#2b211c', hairStyle: 'bunLow',
    top: 'labcoat', topColor: '#cfcac0', hem: 82, open: true, under: '#2c2c30', pants: '#34373d', shoes: '#1d1b1a',
    extras: ['stethoscope'],
  },
  // Mert Ustaoğlu, 41: kalın iş ceketi, kısa koyu saç, sakal gölgesi, iri yapılı
  mechanic: {
    sex: 'm', build: 1.12, skin: '#c9a487', hair: '#241d19', hairStyle: 'short', beard: 'stubble', beardColor: '#2b231e',
    top: 'workJacket', topColor: '#4a4238', hem: 64, under: '#3a3631', pants: '#2c2f33', shoes: '#1b1918',
    extras: [],
  },
  // Sevgi Demir, 52: kalın örgü hırka, önlük, kırlaşmış saç topuz, dolgun
  cook: {
    sex: 'f', build: 1.02, skin: '#d4b298', hair: '#5d5048', hairStyle: 'bunGrey',
    top: 'cardigan', topColor: '#6b6157', hem: 66, under: '#4a443e', pants: '#37332f', shoes: '#22201d',
    extras: ['apron', 'scarf'],
  },
  // Tuna Bozkurt, 44: haki arazi ceketi, kısa kırçıl saç, dik duruş
  veteran: {
    sex: 'm', build: 1.1, skin: '#c6a184', hair: '#77736d', hairStyle: 'crew', beard: 'stubble', beardColor: '#5d5853',
    top: 'fieldJacket', topColor: '#535a46', hem: 64, under: '#3d4236', pants: '#3a3d33', shoes: '#191a17',
    extras: [],
  },
  // Defne Yalçın, 29: kapüşonlu parka, gözlük, alnında kafa feneri, göğsünde telsiz, toplu saç
  engineer: {
    sex: 'f', build: 0.9, skin: '#dcc0a6', hair: '#3a2c23', hairStyle: 'tiedBack',
    top: 'parka', topColor: '#55584f', hem: 68, under: '#3b3d39', pants: '#30333a', shoes: '#1c1c1d',
    extras: ['glasses', 'headlamp', 'radio'],
  },
  // Kerem Çelik, 46: kasket, yün palto, boyun atkısı, kırçıl sakal, omzunda çanta
  merchant: {
    sex: 'm', build: 1.04, skin: '#c8a387', hair: '#66605a', hairStyle: 'flatcap', beard: 'full', beardColor: '#6d6760',
    top: 'overcoat', topColor: '#45403b', hem: 80, under: '#2d2a28', pants: '#2c2a29', shoes: '#181716',
    extras: ['scarf', 'satchel'],
  },
  // Burak Kaya, 26: şişme yelek/mont, sırt çantası askıları, kısa saç, atletik
  athlete: {
    sex: 'm', build: 1.08, skin: '#cfa98b', hair: '#221b17', hairStyle: 'short',
    top: 'puffer', topColor: '#3d4148', hem: 62, under: '#2a2c30', pants: '#2d3036', shoes: '#202022',
    extras: ['backpack'],
  },
  // Zeynep Aksoy, 31: omuz hizasında dalgalı saç, arazi ceketi, basın kartı
  journalist: {
    sex: 'f', build: 0.9, skin: '#dcbfa4', hair: '#3b2a20', hairStyle: 'wavyShoulder',
    top: 'fieldJacket', topColor: '#5a5246', hem: 66, open: true, under: '#3a3633', pants: '#30343a', shoes: '#1e1c1b',
    extras: ['pressBadge'],
  },
  // İrem Sönmez, 21: koyu kapüşonlu, kalın atkı, dağınık kısa saç, sırt çantası
  student: {
    sex: 'f', build: 0.86, skin: '#dec2a8', hair: '#221a16', hairStyle: 'bobMessy',
    top: 'hoodie', topColor: '#36383d', hem: 63, under: '#2b2c30', pants: '#2e3138', shoes: '#1d1d1f',
    extras: ['scarf', 'backpack'],
  },
  // Hasan Erdem, 66: beyaz saç ve sakal, örgü hırka, atkı, hafif kambur, baston
  retiree: {
    sex: 'm', build: 0.98, old: true, skin: '#cfae94', hair: '#d6d2ca', hairStyle: 'whiteReceding', beard: 'full', beardColor: '#dcd8d0',
    top: 'cardigan', topColor: '#6a6155', hem: 66, under: '#4b463f', pants: '#3a3732', shoes: '#211f1c',
    extras: ['scarf', 'cane'],
  },
};

const INK = '#16120f';

/** Rengi koyulaştır/aç (-1..1). */
function tone(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Cinsiyete göre gövde ölçüleri (sağa bakan 3/4 görünüş). */
function bodyFrame(look: FigureLook) {
  const f = look.sex === 'f';
  const sh = (f ? 6.8 : 8.4) * look.build; // omuzun gövde ortasından uzaklığı
  const cx = 34.6;
  return {
    f,
    cx,
    shL: cx - sh,
    shR: cx + sh * 0.92,
    chestR: cx + sh * (f ? 1.18 : 1.05),
    waistL: cx - (f ? 5 : 6.6) * look.build,
    waistR: cx + (f ? 5.4 : 7) * look.build,
    hipL: cx - (f ? 7.8 : 7.2) * look.build,
    hipR: cx + (f ? 7.8 : 7.2) * look.build,
    limb: f ? 5 : 6,
    leg: f ? 6.6 : 7.6,
  };
}

function Hair({ look, layer }: { look: FigureLook; layer: 'back' | 'front' }) {
  const c = look.hair;
  const dark = tone(c, -0.3);
  switch (look.hairStyle) {
    case 'bunLow':
      return layer === 'back' ? (
        <g>
          <ellipse cx="29.4" cy="18.6" rx="3.2" ry="2.8" fill={c} stroke={INK} strokeWidth="0.7" />
          <path d="M28 20.5 Q27 23 28.2 24.6" fill="none" stroke={c} strokeWidth="0.8" />
        </g>
      ) : (
        <g>
          <path d="M30 16.5 Q29.4 8.4 35.6 8.3 Q40.9 8.5 40.8 13.2 Q37.6 10.8 34.2 12.2 Q33 15.6 32.4 19.6 Q30.4 19 30 16.5 Z" fill={c} stroke={INK} strokeWidth="0.7" />
          <path d="M39.6 11.6 Q40.6 14 40 16" fill="none" stroke={dark} strokeWidth="0.6" />
          <path d="M35 10 Q33.4 11 32.6 13.6" fill="none" stroke={dark} strokeWidth="0.5" />
        </g>
      );
    case 'bunGrey':
      return layer === 'back' ? (
        <ellipse cx="30" cy="12.6" rx="3.4" ry="3" fill={c} stroke={INK} strokeWidth="0.7" />
      ) : (
        <g>
          <path d="M30.2 16.8 Q29.6 8.6 35.6 8.5 Q40.8 8.7 40.7 13 Q37.4 11 34 12.2 Q32.8 15 32.4 18.4 Q30.6 18.2 30.2 16.8 Z" fill={c} stroke={INK} strokeWidth="0.7" />
          <path d="M33 9.6 Q36 9.4 39.6 11" fill="none" stroke="#8f877e" strokeWidth="0.6" />
        </g>
      );
    case 'tiedBack':
      return layer === 'back' ? (
        <path d="M30.4 12.6 Q27.2 14.6 27.4 20 Q27.6 23.2 26.6 25 Q29.4 23.6 29.8 19.8 Q30.2 16.4 31 14" fill={c} stroke={INK} strokeWidth="0.7" />
      ) : (
        <path d="M30.2 16.4 Q29.6 8.4 35.6 8.3 Q40.9 8.5 40.8 12.8 Q37.6 10.6 34 11.8 Q33 14.6 32.6 18.6 Q30.6 18.2 30.2 16.4 Z" fill={c} stroke={INK} strokeWidth="0.7" />
      );
    case 'wavyShoulder':
      return layer === 'back' ? (
        <path d="M30.4 13 Q28.2 16.6 28.6 21 Q28.4 25.4 26.6 28.6 Q29.6 29.6 32 27.8 Q33.8 25.8 33.6 22.4 Z" fill={c} stroke={INK} strokeWidth="0.7" />
      ) : (
        <g>
          <path d="M30 17 Q29.2 8.2 35.6 8.2 Q41.2 8.4 41 13.4 Q39.4 12 37.6 12.2 Q35.2 11.6 34 13 Q33.2 17 33.8 21.6 Q31.6 21 30 17 Z" fill={c} stroke={INK} strokeWidth="0.7" />
          <path d="M40.2 12.4 Q41.4 15.6 40.6 18.4" fill="none" stroke={c} strokeWidth="1.3" />
          <path d="M31.6 12 Q31 16 32.2 20" fill="none" stroke={dark} strokeWidth="0.5" />
        </g>
      );
    case 'bobMessy':
      return layer === 'back' ? null : (
        <g>
          <path d="M29.8 19.6 Q28.6 8 35.8 8 Q41.8 8.2 41.2 13.8 L40 12.9 L39.1 14 L38 12.6 Q35.6 12.6 34 14 Q33.6 18 33.4 21.4 Q31 21.6 29.8 19.6 Z" fill={c} stroke={INK} strokeWidth="0.7" />
          <path d="M31 10.4 L30.2 9.2 M36.4 8.2 L36.8 7 M33.6 8.6 L33 7.4" stroke={c} strokeWidth="0.8" strokeLinecap="round" />
        </g>
      );
    case 'short':
      return layer === 'back' ? null : (
        <path d="M30.4 15.6 Q30 8.6 35.6 8.6 Q40.6 8.8 40.7 12.4 Q38.2 11.2 35.2 11.8 Q33.2 12.4 32.6 16.6 Z" fill={c} stroke={INK} strokeWidth="0.7" />
      );
    case 'crew':
      return layer === 'back' ? null : (
        <path d="M30.5 15.4 Q30.3 9.2 35.6 9 Q40.2 9.2 40.5 12 Q38 11.4 35 11.9 Q33.2 12.6 32.6 16.2 Z" fill={c} stroke={INK} strokeWidth="0.6" />
      );
    case 'flatcap':
      return layer === 'back' ? (
        <path d="M30.6 13 Q29.8 15.8 30.6 18.2 L32.4 17.6 Q32 15 32.6 13 Z" fill={c} />
      ) : (
        <g>
          <path d="M29.8 12.8 Q30 7.4 35.8 7.6 Q40.4 7.8 41.2 10.8 L44.6 12.2 Q42.8 13.4 41 13 L30.2 13.6 Z" fill="#3f3a34" stroke={INK} strokeWidth="0.7" />
          <path d="M31 11 Q35 9.6 40.6 10.6" fill="none" stroke="#56504a" strokeWidth="0.5" />
        </g>
      );
    case 'whiteReceding':
      return layer === 'back' ? null : (
        <g>
          <path d="M30.4 16.8 Q29.8 12 32.2 10.6 Q33 13.2 33.2 17.4 Z" fill={c} stroke={INK} strokeWidth="0.5" />
          <path d="M33 9.4 Q35.4 8.6 37.6 9.2" fill="none" stroke={c} strokeWidth="0.7" />
        </g>
      );
  }
}

function Head({ look, pose }: { look: FigureLook; pose: ActorPose }) {
  const f = look.sex === 'f';
  const skin = look.skin;
  const shade = tone(skin, -0.22);
  const has = (e: Extra) => look.extras.includes(e);
  // Yüz: 3/4 profil, burun sağda. Kadın çenesi daha yumuşak ve küçük.
  const face = f
    ? 'M30.8 14 Q31.2 9.4 35.6 9.4 Q40 9.6 40.2 14 L40.8 17 Q40.6 17.9 40 18.2 L39.7 19.8 Q38.6 22.2 35.8 22.2 Q32.4 22 31.2 19.2 Z'
    : 'M30.6 14 Q31 9.4 35.6 9.4 Q40.2 9.6 40.4 14.2 L41.1 17.3 Q40.9 18.3 40.2 18.6 L40 20.4 Q38.9 23 35.8 23.1 Q32.2 22.8 30.9 19.6 Z';
  return (
    <g className="actor-head">
      <g transform="translate(0 1.6)">
      <Hair look={look} layer="back" />
      {/* boyun */}
      <path d={f ? 'M33.2 20.5 L37.4 20.5 L37.8 27.4 L33 27.4 Z' : 'M32.6 21 L37.8 21 L38.4 28 L32.2 28 Z'} fill={shade} />
      <path d={face} fill={skin} stroke={INK} strokeWidth="0.85" strokeLinejoin="round" />
      {/* başın arka tarafı gölgede */}
      <path d="M31 13.6 Q31.2 18.6 33.2 21.4 Q31.6 20.6 31 19 Z" fill={shade} opacity="0.7" />
      {/* kulak */}
      <ellipse cx="33.4" cy="16.4" rx="1.1" ry="1.6" fill={shade} stroke={INK} strokeWidth="0.5" />
      {/* göz, kaş, ağız */}
      <path d="M38 15.7 Q38.8 15.2 39.5 15.7" fill="none" stroke={INK} strokeWidth="0.55" />
      <circle cx="38.9" cy="15.9" r="0.42" fill={INK} />
      <path d={f ? 'M37.5 14.2 Q38.8 13.6 40 14' : 'M37.2 14.1 Q38.8 13.3 40.2 13.8'} fill="none" stroke={tone(look.hair, -0.2)} strokeWidth={f ? 0.55 : 0.8} strokeLinecap="round" />
      <path d="M38.3 20.2 L39.6 20" stroke={f ? '#8c5a50' : '#6e5143'} strokeWidth={f ? 0.6 : 0.5} strokeLinecap="round" />
      {look.old && <path d="M38.2 17.2 Q38.9 18 39.6 17.8 M36.6 18.6 Q37 19.8 38 20.6" fill="none" stroke={shade} strokeWidth="0.45" />}
      {/* sakal */}
      {look.beard === 'stubble' && (
        <path d="M31.6 19.4 Q33.4 23.2 36 23.2 Q39.2 23 40.1 20.4 L39.6 19.9 Q37.6 21.6 34 20.6 Q32.4 20 31.6 19.4 Z" fill={look.beardColor} opacity="0.42" />
      )}
      {look.beard === 'full' && (
        <g>
          <path d="M31.6 18.8 Q32.4 24.8 36.2 25.6 Q39.8 25.4 40.4 20.6 L39.6 20.5 Q38.6 21.4 37.4 20.8 Q34.6 21.2 31.6 18.8 Z" fill={look.beardColor} stroke={INK} strokeWidth="0.5" />
          <path d="M37.2 19.6 Q38.6 19 40.3 19.8" fill="none" stroke={look.beardColor} strokeWidth="1" strokeLinecap="round" />
        </g>
      )}
      <Hair look={look} layer="front" />
      {has('glasses') && (
        <g fill="none" stroke="#2a2420" strokeWidth="0.55">
          <circle cx="39" cy="15.9" r="1.5" />
          <path d="M37.5 15.6 L33.9 15.2" />
        </g>
      )}
      {has('headlamp') && (
        <g>
          <path d="M30.6 12.4 Q35 11 40.6 11.6" fill="none" stroke="#1f1f1f" strokeWidth="1.1" />
          <rect x="39.4" y="10.2" width="2.6" height="2" rx="0.5" fill="#6b6b66" stroke={INK} strokeWidth="0.4" />
          <circle cx="41.9" cy="11.2" r="0.55" fill="#f6e7b0" />
        </g>
      )}
      {pose === 'radio' && (
        <path d="M31.4 11.6 Q35 8.6 38.6 10.4 M32 13.6 L32 17.4" fill="none" stroke="#2f2b27" strokeWidth="1.1" strokeLinecap="round" />
      )}
      </g>
    </g>
  );
}

function Torso({ look, armor, warm }: { look: FigureLook; armor: boolean; warm: boolean }) {
  const b = bodyFrame(look);
  const c = look.topColor;
  const has = (e: Extra) => look.extras.includes(e);
  const hem = look.hem;
  const hemFlare = hem > 70 ? 2.2 : 0.6;
  // Gövde ve ceket tek parça: omuz → göğüs → bel → kalça → etek.
  const coat = b.f
    ? `M${b.shL} 30.6 Q${b.cx} 27.4 ${b.shR} 30.2 Q${b.chestR + 0.6} 35 ${b.chestR - 0.2} 40 L${b.waistR} 49.5 Q${b.hipR + 0.4} 55 ${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} Q${b.hipL - 0.4} 55 ${b.waistL} 49.5 L${b.shL - 0.6} 40 Q${b.shL - 1.2} 34 ${b.shL} 30.6 Z`
    : `M${b.shL} 30.2 Q${b.cx} 27.2 ${b.shR} 29.8 Q${b.chestR + 0.4} 34 ${b.chestR} 40 L${b.waistR} 51 L${b.hipR + hemFlare * 0.6} ${hem} L${b.hipL - hemFlare} ${hem} L${b.waistL} 51 L${b.shL - 0.8} 40 Q${b.shL - 1} 34 ${b.shL} 30.2 Z`;
  const frontEdge = b.cx + 3.2;
  return (
    <g className="actor-torso">
      <path d={coat} fill={c} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      {/* ışık önden: göğüs ve karın önünde hafif parlaklık */}
      <path d={`M${b.cx + 1} 31 Q${b.chestR - 0.6} 34 ${b.chestR - 1} 40 L${b.waistR - 0.8} 50 L${b.cx + 2} 50 Z`} fill="#fff" opacity="0.07" />
      {/* gölge tarafı (sırt) ve karakalem tarama */}
      <path d={`M${b.shL} 30.6 Q${b.shL - 1.2} 36 ${b.waistL} 49.5 L${b.hipL - hemFlare} ${hem} L${b.hipL + 3} ${hem} L${b.waistL + 2.4} 49 L${b.shL + 2.4} 32 Z`} fill="#000" opacity="0.2" />
      <g stroke={INK} strokeWidth="0.35" opacity="0.4">
        <path d={`M${b.shL + 0.6} 38 l2 -2.4 M${b.shL + 0.4} 42 l2.4 -2.8 M${b.waistL + 0.2} 47 l2.4 -2.8 M${b.waistL - 0.4} 52 l2.6 -3`} />
      </g>
      {/* içteki giysi: açık ceketlerde göğüs boyunca, kapalılarda yakada */}
      {look.open ? (
        <path d={`M${b.cx + 0.4} 29 L${frontEdge + 1.6} 29.4 L${frontEdge + 1.8} ${Math.min(hem - 2, 58)} L${frontEdge - 0.8} ${Math.min(hem - 2, 58)} Z`} fill={look.under} />
      ) : (
        <path d={`M${b.cx - 0.6} 28.6 L${b.cx + 3.6} 28.6 L${b.cx + 2} 32 Z`} fill={look.under} />
      )}
      {/* ceket ayrıntıları */}
      {look.open && <path d={`M${frontEdge - 0.8} 30 L${frontEdge - 1.2} ${hem}`} stroke={tone(c, -0.35)} strokeWidth="0.7" />}
      {look.top === 'labcoat' && (
        <g stroke={tone(c, -0.3)} strokeWidth="0.55" fill="none">
          <path d={`M${b.cx - 2} 62 h4.4 v4`} />
          <path d={`M${frontEdge - 1} 30 L${b.cx + 0.6} 36`} />
        </g>
      )}
      {look.top === 'workJacket' && (
        <g stroke={tone(c, -0.4)} strokeWidth="0.6" fill="none">
          <path d={`M${frontEdge} 30 L${frontEdge + 0.4} ${hem}`} />
          <rect x={b.cx - 0.6} y="38" width="4.6" height="3.8" />
          <path d={`M${b.hipL} ${hem - 2.2} L${b.hipR} ${hem - 2.2}`} />
        </g>
      )}
      {look.top === 'fieldJacket' && (
        <g stroke={tone(c, -0.4)} strokeWidth="0.6" fill="none">
          <rect x={b.cx - 0.2} y="37" width="4.4" height="3.6" />
          <rect x={b.cx - 0.6} y="50" width="5" height="4.6" />
          <path d={`M${b.waistL} 51.2 L${b.waistR} 51.2`} strokeWidth="0.8" />
        </g>
      )}
      {look.top === 'parka' && (
        <g>
          {/* arkaya düşmüş kapüşon */}
          <path d={`M${b.shL - 0.4} 29 Q${b.shL - 3.6} 30.6 ${b.shL - 2} 35.6 Q${b.shL + 1} 34 ${b.shL + 2.6} 30`} fill={tone(c, -0.12)} stroke={INK} strokeWidth="0.7" />
          <path d={`M${frontEdge} 29.6 L${frontEdge + 0.6} ${hem}`} stroke={tone(c, -0.4)} strokeWidth="0.6" />
          <path d={`M${b.waistL} 52 L${b.waistR + 0.4} 52`} stroke={tone(c, -0.35)} strokeWidth="0.6" />
        </g>
      )}
      {look.top === 'puffer' && (
        <g stroke={tone(c, -0.45)} strokeWidth="0.6" fill="none">
          {[35, 40, 45, 50, 55].map((y) => (
            <path key={y} d={`M${b.shL - 0.6} ${y} Q${b.cx} ${y + 1.2} ${b.chestR - 0.2} ${y}`} />
          ))}
          <path d={`M${frontEdge + 0.6} 29.4 L${frontEdge + 1} ${hem}`} />
        </g>
      )}
      {look.top === 'hoodie' && (
        <g>
          <path d={`M${b.shL - 0.4} 29 Q${b.shL - 4} 31 ${b.shL - 2.2} 36 Q${b.shL + 1.4} 34.4 ${b.shL + 3} 30`} fill={tone(c, -0.15)} stroke={INK} strokeWidth="0.7" />
          <path d={`M${b.cx - 1} 47 h7 l0.6 5.6 h-8.2 Z`} fill="none" stroke={tone(c, -0.45)} strokeWidth="0.6" />
        </g>
      )}
      {look.top === 'overcoat' && (
        <g stroke={tone(c, -0.45)} strokeWidth="0.6" fill="none">
          <path d={`M${frontEdge} 30 L${frontEdge + 1.8} ${hem}`} />
          <path d={`M${frontEdge} 30 L${b.cx - 0.6} 37.6 L${frontEdge + 0.4} 39`} />
          <circle cx={frontEdge + 2} cy="44" r="0.6" fill={tone(c, -0.45)} />
          <circle cx={frontEdge + 2.2} cy="52" r="0.6" fill={tone(c, -0.45)} />
        </g>
      )}
      {look.top === 'cardigan' && (
        <g stroke={tone(c, -0.35)} strokeWidth="0.45" fill="none" opacity="0.9">
          {/* örgü dokusu */}
          {[34, 39, 44, 49, 54, 59].map((y) => (
            <path key={y} d={`M${b.shL + 1} ${y} l1.4 1.4 l1.4 -1.4 l1.4 1.4 l1.4 -1.4 l1.4 1.4 l1.4 -1.4`} />
          ))}
          <path d={`M${frontEdge} 30 L${frontEdge + 0.4} ${hem}`} strokeWidth="0.7" />
        </g>
      )}

      {has('apron') && (
        <path d={`M${b.cx - 1.4} 38 L${b.chestR - 0.6} 38 L${b.hipR + 1.2} 72 L${b.cx - 2.6} 72 Z`} fill="#b9b1a3" stroke={INK} strokeWidth="0.7" />
      )}
      {has('stethoscope') && (
        <g fill="none" stroke="#2a2a2d" strokeWidth="0.85" strokeLinecap="round">
          <path d={`M${b.cx - 2} 28.6 Q${b.cx - 1} 35 ${b.cx + 1.6} 37.6`} />
          <path d={`M${b.cx + 3.6} 28.6 Q${b.cx + 4.2} 33 ${b.cx + 2} 37.6`} />
          <circle cx={b.cx + 1.8} cy="38.8" r="1.2" fill="#8d8f93" />
        </g>
      )}
      {has('pressBadge') && (
        <g>
          <rect x={b.cx + 1.2} y="38" width="4.8" height="3.2" rx="0.4" fill="#d9d2c0" stroke={INK} strokeWidth="0.45" />
          <path d={`M${b.cx + 1.8} 39.2 h3.4 M${b.cx + 1.8} 40.3 h2.2`} stroke="#5a5348" strokeWidth="0.4" />
        </g>
      )}
      {has('radio') && (
        <g>
          <rect x={b.cx + 2.2} y="35.6" width="2.6" height="4.6" rx="0.4" fill="#2d2f2e" stroke={INK} strokeWidth="0.4" />
          <path d={`M${b.cx + 4.4} 35.6 v-2.4`} stroke="#2d2f2e" strokeWidth="0.6" />
        </g>
      )}
      {has('satchel') && (
        <g>
          <path d={`M${b.shR - 0.6} 29.6 L${b.hipL + 0.6} 58`} stroke="#3a2a1e" strokeWidth="1.2" />
          <path d={`M${b.hipL - 3} 56 h6.4 v6.8 h-6.4 Z`} fill="#5a4330" stroke={INK} strokeWidth="0.6" />
        </g>
      )}
      {has('backpack') && (
        <path d={`M${b.shR - 1.6} 29.8 Q${b.cx + 2.4} 40 ${b.cx + 1} 48`} fill="none" stroke="#24221f" strokeWidth="1.2" />
      )}

      {armor && (
        <g>
          <path d={`M${b.shL + 1} 31 L${b.chestR - 0.6} 31 L${b.chestR - 0.4} 50 L${b.waistL + 0.6} 50 Z`} fill="#2e3236" stroke="#5f666e" strokeWidth="0.8" />
          <rect x={b.cx - 1.8} y="40" width="5" height="3.6" fill="#3a3f45" stroke="#5f666e" strokeWidth="0.5" />
        </g>
      )}
      {(warm || has('scarf')) && (
        <path
          d={`M${b.cx - 3.6} 27.8 Q${b.cx} 31.2 ${b.cx + 4.4} 27.6 L${b.cx + 4.6} 30.2 Q${b.cx} 33.4 ${b.cx - 3.8} 30.4 Z M${b.cx + 1.6} 31 L${b.cx + 3.6} 38 L${b.cx + 1.4} 38.4 Z`}
          fill={look.extras.includes('scarf') ? (look.sex === 'f' ? '#6e4b42' : '#3f4a52') : '#6b5d4c'}
          stroke={INK}
          strokeWidth="0.6"
        />
      )}
    </g>
  );
}

function Leg({ look, x, back, wound }: { look: FigureLook; x: number; back: boolean; wound: boolean }) {
  const b = bodyFrame(look);
  const pants = back ? tone(look.pants, -0.18) : look.pants;
  const shoeLen = b.f ? 7 : 8.4;
  return (
    <g className={back ? 'actor-leg-back' : 'actor-leg-front'}>
      {/* uyluk ve baldır: kalçadan dize, dizden bileğe incelir */}
      <path
        d={`M${x - b.leg / 2} 58 L${x + b.leg / 2} 58 L${x + b.leg / 2 - 0.4} 79 L${x + b.leg / 2 - 1.2} 98.6 L${x - b.leg / 2 + 1.4} 98.6 L${x - b.leg / 2 + 0.6} 79 Z`}
        fill={pants}
        stroke={INK}
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      <path d={`M${x - 0.4} 76 l1.4 4`} stroke={tone(pants, -0.4)} strokeWidth="0.5" />
      {/* ayakkabı: burnu öne */}
      <path
        d={`M${x - 2.8} 98 L${x + 2} 98 Q${x + shoeLen - 1} 98.6 ${x + shoeLen - 0.6} 101.4 L${x + shoeLen - 0.6} 102.8 L${x - 2.8} 102.8 Z`}
        fill={look.shoes}
        stroke={INK}
        strokeWidth="0.6"
      />
      {wound && <rect x={x - 2.6} y="80" width="5.2" height="4.2" rx="0.8" fill="#d8cfc0" stroke="#8a2c24" strokeWidth="0.8" />}
    </g>
  );
}

function Arm({ look, front, hold }: { look: FigureLook; front: boolean; hold: boolean }) {
  const b = bodyFrame(look);
  const sleeve = front ? look.topColor : tone(look.topColor, -0.2);
  const sx = front ? b.cx + 1.6 : b.cx - 1.8;
  const pts = hold
    ? `M${sx} 31.6 L${sx + 2.4} 44 L${sx + 10} 51.6`
    : front
      ? `M${sx} 31.6 L${sx + 1} 45 L${sx + 2.4} 57`
      : `M${sx} 31.6 L${sx - 1.4} 45 L${sx - 1.6} 57`;
  const hand = hold ? [sx + 11.2, 52.4] : front ? [sx + 2.6, 58.6] : [sx - 1.6, 58.6];
  return (
    <>
      <path d={pts} fill="none" stroke={INK} strokeWidth={b.limb + 1.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={pts} fill="none" stroke={sleeve} strokeWidth={b.limb} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={hand[0]} cy={hand[1]} rx={b.f ? 1.6 : 1.9} ry={b.f ? 1.9 : 2.2} fill={look.skin} stroke={INK} strokeWidth="0.6" />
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
 * Sığınak içinde yürüyen, çalışan ve sohbet eden tam boy karakter figürü.
 * Görev eşyaları (çekiç, sulama kabı, telsiz, ilk yardım, kupa, silah) ön elde durur.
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
      <ellipse className="actor-floor-shadow" cx="35" cy="103.4" rx="13" ry="3.2" fill="rgba(0,0,0,0.55)" />
      <g className="actor-body-root">
        {pack && (
          <g className="actor-backpack">
            <path d={`M${b.shL - 6.4} 33 Q${b.shL - 7} 31 ${b.shL - 4} 31 L${b.shL + 1} 31 L${b.shL + 1} 56 L${b.shL - 5.6} 56 Q${b.shL - 7.2} 56 ${b.shL - 7} 53 Z`} fill="#3d352b" stroke={INK} strokeWidth="0.9" />
            <path d={`M${b.shL - 5.6} 44 h5.4 v7 h-5.4 Z`} fill="#332c24" stroke={INK} strokeWidth="0.5" />
            {warm && <path d={`M${b.shL - 6.6} 31.6 h7.6 v-3 h-7.6 Z`} fill="#6c5e4a" stroke={INK} strokeWidth="0.5" />}
          </g>
        )}
        <g className="actor-arm-back">
          <Arm look={look} front={false} hold={false} />
        </g>
        <Leg look={look} x={b.cx - 3} back wound={false} />
        <Leg look={look} x={b.cx + 3} back={false} wound={character.wound > 0} />
        <Torso look={look} armor={armor} warm={warm} />
        <Head look={look} pose={pose} />
        <g className="actor-arm-front">
          <Arm look={look} front hold={hold} />
          {cane && (
            <g>
              <path d={`M${b.cx + 4.2} 58 L${b.cx + 6.2} 102.6`} stroke="#4a3626" strokeWidth="1.3" strokeLinecap="round" />
              <path d={`M${b.cx + 1.8} 57.6 Q${b.cx + 4} 55.4 ${b.cx + 5} 58`} fill="none" stroke="#4a3626" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          )}
          {/* Görev eşyaları ön elde (el yaklaşık 47,53) */}
          <g transform="translate(-5 -3)">
            {pose === 'guard' && (
              <g className="actor-prop-guard">
                {longGun ? (
                  <path d="M38 57 L60 51.6 L60.6 53.4 L41 59.4 Z" fill="#23201d" stroke="#0e0d0b" strokeWidth="1" />
                ) : (
                  <rect x="50" y="53.6" width="7" height="3" rx="0.8" fill="#2c2a29" />
                )}
                <polygon className="actor-flashlight-cone" points="56,54 96,40 96,70" fill="rgba(255, 224, 150, 0.2)" />
              </g>
            )}
            {pose === 'craft' && (
              <g className="actor-prop-hammer">
                <line x1="52" y1="56" x2="56" y2="44" stroke="#6d4c32" strokeWidth="1.8" strokeLinecap="round" />
                <rect x="52.4" y="41.6" width="7.4" height="3.4" rx="0.6" fill="#4f565e" stroke="#181a1c" strokeWidth="0.8" />
                <g className="actor-sparks">
                  <circle cx="62" cy="54" r="1.2" fill="#ffbe5c" />
                  <circle cx="65" cy="49" r="0.9" fill="#ff893b" />
                  <circle cx="59" cy="48" r="1" fill="#ffe49e" />
                </g>
              </g>
            )}
            {pose === 'garden' && (
              <g className="actor-prop-garden">
                <path d="M50 53.6 L58 55 L56.6 61 L49.4 59.6 Z" fill="#5d6e55" stroke="#161f17" strokeWidth="0.9" />
                <line x1="58" y1="55.6" x2="62.4" y2="58.4" stroke="#5d6e55" strokeWidth="1.5" />
                <circle className="actor-water-drop d1" cx="62.6" cy="62" r="1" fill="#9cc7e0" />
                <circle className="actor-water-drop d2" cx="61" cy="66" r="0.9" fill="#9cc7e0" />
              </g>
            )}
            {pose === 'radio' && (
              <g className="actor-prop-radio">
                <rect x="49" y="50" width="8.4" height="10" rx="1.2" fill="#b9ad94" stroke="#26211b" strokeWidth="0.9" />
                <line x1="50.6" y1="53.4" x2="55.8" y2="53.4" stroke="#473e33" strokeWidth="0.9" />
                <line x1="50.6" y1="56.6" x2="55" y2="56.6" stroke="#473e33" strokeWidth="0.9" />
              </g>
            )}
            {pose === 'treat' && (
              <g className="actor-prop-treat">
                <rect x="49" y="51.6" width="9.4" height="6.8" rx="1.4" fill="#dfd7c8" stroke="#302a24" strokeWidth="0.9" />
                <line x1="53.7" y1="52.8" x2="53.7" y2="57.2" stroke="#a8392f" strokeWidth="1.4" />
                <line x1="51.5" y1="55" x2="55.9" y2="55" stroke="#a8392f" strokeWidth="1.4" />
              </g>
            )}
            {pose === 'warm' && (
              <g className="actor-prop-mug">
                <rect x="50.6" y="51.8" width="5.4" height="6.4" rx="1" fill="#7a5241" stroke="#1f1612" strokeWidth="0.8" />
                <path className="actor-mug-steam" d="M53 50 Q51.4 46.6 53.6 44" fill="none" stroke="rgba(235, 224, 206, 0.6)" strokeWidth="1.1" strokeLinecap="round" />
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}
