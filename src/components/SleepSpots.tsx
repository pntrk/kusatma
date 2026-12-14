// Gece sahnesinde uyku yerleri: yatak (üçüncü ve dördüncü yatak ranzanın üst katı), çekyat,
// örtülü mutfak masası ve yerde karton/battaniye. Uyuyan karakter eşyanın üstüne yatar;
// masa başındaki başını masaya koyup oturduğu yerde uyuklar. Kimse havada uyumaz.
import { assignSleepSpots, SLEEP, type Character, type GameState, type SleepSpot } from '@kusatma/rules';
import type { ReactNode } from 'react';
import { SurvivorActorFigure } from './SurvivorFigure';

const INK = '#0d0b09';
/** Yatan figürün kutusu (102x62 figürün 0.82 ölçeği, yan yatırılmış). */
const LIE_W = 84;
const LIE_H = 51;
/** Yatan gövdenin alt çizgisi (kutunun tepesinden). */
const LIE_BODY_BOTTOM = 35;

const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];

/** Eşyanın sahnedeki yeri (yüzde, sahnenin solundan). */
const SPOT_X = {
  sofa: [11, 25],
  bed: [41, 57],
  table: [70],
  floor: [22, 48, 35, 61, 9],
} as const;

/** Yan yatmış uyuyan: başı solda, battaniye omuzlarından ayak ucuna. */
function Lying({ c, winter, left, top, blanket }: { c: Character; winter: boolean; left: number; top: number; blanket: string }) {
  return (
    <div className="nsh-lie" style={{ left, top: top - LIE_BODY_BOTTOM }}>
      <div className="nsh-lie-fig">
        <SurvivorActorFigure character={c} pose="rest" gait="normal" winter={winter} indoorCalm />
      </div>
      <svg className="nsh-blanket" viewBox={`0 0 ${LIE_W} ${LIE_H}`} width={LIE_W} height={LIE_H} aria-hidden="true">
        <path
          d="M18 37 L18 24 Q20 18 30 18 Q52 16 70 18 Q80 19 82 26 L83 37 Z"
          fill={blanket}
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M24 21 Q25 27 24 35 M46 18 Q48 26 46 35 M66 19 Q68 27 67 36" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
        <path d="M18 24 Q20 20 25 19" fill="none" stroke="rgba(255,240,210,0.25)" strokeWidth="1.2" />
      </svg>
      <span className="nsh-z">z</span>
    </div>
  );
}

function SpotName({ c, top }: { c: Character; top: number }) {
  return (
    <span className="nsh-spot-name" style={{ top }}>
      {firstName(c)}
    </span>
  );
}

/** Tek yatak ya da ranza (üst kat dolu ya da boş). */
function BedFrame({ lower, upper, bunk, winter }: { lower: Character | null; upper: Character | null; bunk: boolean; winter: boolean }) {
  const W = 96;
  const H = bunk ? 104 : 46;
  const lowTop = H - 24; // alt yatak şiltesinin üstü
  const upTop = 20;
  const metal = '#3b3835';
  const mattress = (y: number) => (
    <>
      <rect x="6" y={y} width="84" height="9" rx="3" fill="#8f8670" stroke={INK} strokeWidth="1.3" />
      <path d={`M8 ${y + 4} H88`} stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
      <rect x="4" y={y + 9} width="88" height="4" fill={metal} stroke={INK} strokeWidth="1" />
    </>
  );
  return (
    <div className="nsh-spot nsh-bed" style={{ width: W, height: H }}>
      <svg className="nsh-furn" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        {/* başucu ve ayakucu demirleri */}
        <rect x="2" y={bunk ? 0 : lowTop - 18} width="5" height={bunk ? H : 42} fill={metal} stroke={INK} strokeWidth="1" />
        <rect x="89" y={bunk ? 0 : lowTop - 8} width="5" height={bunk ? H : 32} fill={metal} stroke={INK} strokeWidth="1" />
        <path d={`M4 ${lowTop - 10} H7 M4 ${lowTop - 4} H7`} stroke={INK} strokeWidth="1" />
        {mattress(lowTop)}
        <rect x="8" y={lowTop - 5} width="15" height="7" rx="3" fill="#cfc6ad" stroke={INK} strokeWidth="1" />
        {bunk && (
          <>
            {mattress(upTop)}
            <rect x="8" y={upTop - 5} width="15" height="7" rx="3" fill="#cfc6ad" stroke={INK} strokeWidth="1" />
            {/* korkuluk ve merdiven */}
            <path d={`M30 ${upTop - 8} H70`} stroke={metal} strokeWidth="2.4" />
            <path d={`M76 ${upTop + 13} V${H} M84 ${upTop + 13} V${H}`} stroke={metal} strokeWidth="2" />
            {[0, 1, 2, 3].map((i) => (
              <path key={i} d={`M76 ${upTop + 24 + i * 13} H84`} stroke={metal} strokeWidth="1.6" />
            ))}
          </>
        )}
      </svg>
      {lower && (
        <>
          <Lying c={lower} winter={winter} left={9} top={lowTop + 1} blanket="#6b3d34" />
          <SpotName c={lower} top={lowTop - 30} />
        </>
      )}
      {bunk && upper && (
        <>
          <Lying c={upper} winter={winter} left={9} top={upTop + 1} blanket="#4f5a4c" />
          <SpotName c={upper} top={upTop - 30} />
        </>
      )}
    </div>
  );
}

function Sofa({ c, winter }: { c: Character | null; winter: boolean }) {
  const W = 88;
  const H = 44;
  const seat = 24;
  return (
    <div className="nsh-spot nsh-sofa" style={{ width: W, height: H }}>
      <svg className="nsh-furn" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        <path d="M6 6 Q6 2 12 2 H76 Q82 2 82 6 V30 H6 Z" fill="#6b5a46" stroke={INK} strokeWidth="1.3" />
        <path d="M44 4 V24" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
        <rect x="4" y={seat} width="80" height="12" rx="3" fill="#826c54" stroke={INK} strokeWidth="1.3" />
        <path d="M0 18 Q0 12 6 12 Q11 12 11 18 V38 H0 Z" fill="#6f5d48" stroke={INK} strokeWidth="1.3" />
        <path d="M77 18 Q77 12 82 12 Q88 12 88 18 V38 H77 Z" fill="#6f5d48" stroke={INK} strokeWidth="1.3" />
        <rect x="3" y="36" width="82" height="3" fill="#4a3c2e" stroke={INK} strokeWidth="0.8" />
        <path d="M6 39 V44 M82 39 V44" stroke="#3a2d20" strokeWidth="2.6" />
        <rect x="9" y={seat - 5} width="13" height="7" rx="3" fill="#a69878" stroke={INK} strokeWidth="1" />
      </svg>
      {c && (
        <>
          <Lying c={c} winter={winter} left={8} top={seat + 1} blanket="#5e6a60" />
          <SpotName c={c} top={-16} />
        </>
      )}
    </div>
  );
}

/** Örtülü mutfak masası: iki yanında sandalye; uyuklayan başını masaya koymuş, bacakları örtünün altında. */
function Table({ seated, winter }: { seated: Character[]; winter: boolean }) {
  const W = 76;
  const H = 52;
  const top = 20;
  const wood = '#5a4330';
  return (
    <div className="nsh-spot nsh-table" style={{ width: W, height: H }}>
      <svg className="nsh-furn" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        {/* sandalye arkalıkları (oturanın arkasında) */}
        <path d={`M1 10 V${H} M75 10 V${H}`} stroke={wood} strokeWidth="3" />
        <path d="M1 16 H6 M1 24 H6 M70 16 H75 M70 24 H75" stroke={wood} strokeWidth="2" />
        {/* masa üstü ve yere kadar inen örtü */}
        <rect x="14" y={top} width="48" height="4" fill="#6e5038" stroke={INK} strokeWidth="1.2" />
        <path d={`M15 ${top + 3} H61 L63 ${H - 2} Q38 ${H + 1} 13 ${H - 2} Z`} fill="#8a6f58" stroke={INK} strokeWidth="1.2" />
        <path d={`M20 ${top + 6} L19 ${H - 4} M29 ${top + 6} L29 ${H - 3} M38 ${top + 6} V${H - 2} M47 ${top + 6} L47 ${H - 3} M56 ${top + 6} L57 ${H - 4}`} stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
        <path d={`M16 ${top + 10} H60 M16 ${top + 20} H61`} stroke="rgba(240,220,190,0.18)" strokeWidth="1.4" />
        {/* masada mum */}
        <rect x="37" y={top - 8} width="3" height="8" fill="#d8ccb0" stroke={INK} strokeWidth="0.6" />
        <path d={`M38.5 ${top - 8} Q36.5 ${top - 12} 38.5 ${top - 15} Q40.5 ${top - 12} 38.5 ${top - 8}`} fill="#f3c06a" className="nsh-candle" />
      </svg>
      {seated.slice(0, SLEEP.tableSeats).map((c, i) => (
        <div key={c.id} className={`nsh-slump ${i === 1 ? 'right' : ''}`}>
          <SurvivorActorFigure character={c} pose="rest" gait="normal" winter={winter} indoorCalm />
        </div>
      ))}
      <svg className="nsh-furn top" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        {/* sandalye oturakları ve ayakları (oturanın kalçasını örter) */}
        <rect x="0" y="35" width="14" height="3" fill="#6a4f37" stroke={INK} strokeWidth="0.8" />
        <path d={`M2 38 V${H} M12 38 V${H}`} stroke={wood} strokeWidth="2" />
        <rect x="62" y="35" width="14" height="3" fill="#6a4f37" stroke={INK} strokeWidth="0.8" />
        <path d={`M64 38 V${H} M74 38 V${H}`} stroke={wood} strokeWidth="2" />
      </svg>
      {seated.slice(0, SLEEP.tableSeats).map((c, i) => (
        <span key={`z_${c.id}`} className="nsh-z" style={{ left: i === 0 ? 30 : 40, top: -2 }}>
          z
        </span>
      ))}
      {seated.slice(0, SLEEP.tableSeats).map((c, i) => (
        <span key={`n_${c.id}`} className="nsh-spot-name" style={{ top: -22, left: i === 0 ? '22%' : '78%' }}>
          {firstName(c)}
        </span>
      ))}
    </div>
  );
}

/** Yerde: karton, üstünde ince battaniye. */
function FloorMat({ c, winter }: { c: Character; winter: boolean }) {
  const W = 88;
  const H = 6;
  return (
    <div className="nsh-spot nsh-floor" style={{ width: W, height: H }}>
      <svg className="nsh-furn" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        <path d="M2 1 L86 0 L87 6 L1 6 Z" fill="#8a7350" stroke={INK} strokeWidth="1" />
        <path d="M30 1 V6 M58 0 V6" stroke="rgba(0,0,0,0.3)" strokeWidth="0.8" />
      </svg>
      <Lying c={c} winter={winter} left={3} top={1} blanket="#5b5348" />
      <SpotName c={c} top={-24} />
    </div>
  );
}

/**
 * Sığınaktaki uyku yerleri ve üstlerinde uyuyanlar. awake: baskında kalkanlar burada çizilmez
 * (ayakta, kapıya doğru gösterilirler); eşyalar yerinde kalır.
 */
export function SleepSpots({ state, awake, winter }: { state: GameState; awake: boolean; winter: boolean }) {
  const spots = assignSleepSpots(state.characters, state.structures);
  const crew = state.characters.filter((c) => c.id in spots);
  const at = (kind: SleepSpot) => (awake ? [] : crew.filter((c) => spots[c.id] === kind));
  const beds = Math.min(4, state.structures.bed ?? 0);
  const sofas = Math.min(SPOT_X.sofa.length, state.structures.sofa ?? 0);
  const tables = Math.min(1, state.structures.tableChairs ?? 0);
  const inBed = at('bed');
  const onSofa = at('sofa');
  const atTable = at('table');
  const onFloor = at('floor');

  const pieces: ReactNode[] = [];
  // Yatak 1-2 yan yana; 3. ve 4. yatak onların üstünde ranza katı.
  for (let i = 0; i < Math.min(2, beds); i++) {
    const bunk = beds >= 3 + i;
    pieces.push(
      <div key={`bed${i}`} className="nsh-spot-slot" style={{ left: `${SPOT_X.bed[i]}%` }}>
        <BedFrame lower={inBed[i] ?? null} upper={bunk ? (inBed[i + 2] ?? null) : null} bunk={bunk} winter={winter} />
      </div>,
    );
  }
  for (let i = 0; i < sofas; i++) {
    pieces.push(
      <div key={`sofa${i}`} className="nsh-spot-slot" style={{ left: `${SPOT_X.sofa[i]}%` }}>
        <Sofa c={onSofa[i] ?? null} winter={winter} />
      </div>,
    );
  }
  if (tables > 0) {
    pieces.push(
      <div key="table" className="nsh-spot-slot" style={{ left: `${SPOT_X.table[0]}%` }}>
        <Table seated={atTable} winter={winter} />
      </div>,
    );
  }
  onFloor.forEach((c, i) => {
    pieces.push(
      <div key={`floor_${c.id}`} className="nsh-spot-slot front" style={{ left: `${SPOT_X.floor[i % SPOT_X.floor.length]}%` }}>
        <FloorMat c={c} winter={winter} />
      </div>,
    );
  });
  return <>{pieces}</>;
}
