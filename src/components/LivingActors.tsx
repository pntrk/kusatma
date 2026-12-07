// Yaşayan 2D Tam Boy Eklemli Karakterler, Hızlı Emir Halkası ve Şehir Sokak Figürleri
import {
  ARCHETYPES,
  count,
  type ArchetypeId,
  type Character,
  type DayTask,
  type GameState,
} from '@kusatma/rules';
import type { Dispatch } from '../store';

export type ActorPose =
  | 'walk'
  | 'chat'
  | 'guard'
  | 'craft'
  | 'garden'
  | 'radio'
  | 'treat'
  | 'warm'
  | 'rest'
  | 'scavenge';

export type ActorGait = 'normal' | 'limp' | 'slouch';

interface ArchetypeStyle {
  coat: string;
  trim: string;
  pants: string;
  skin: string;
  hair: string;
  headgear: 'beret' | 'cap' | 'hood' | 'bun' | 'goggles' | 'glasses' | 'scarf' | 'flatcap' | 'short';
  emblem?: 'cross' | 'gear' | 'star' | 'press';
}

const ARCHETYPE_STYLES: Record<ArchetypeId, ArchetypeStyle> = {
  doctor: {
    coat: '#c7c1b4',
    trim: '#a83c32',
    pants: '#343840',
    skin: '#dfc2a8',
    hair: '#2c2420',
    headgear: 'bun',
    emblem: 'cross',
  },
  mechanic: {
    coat: '#4b5866',
    trim: '#c97b3b',
    pants: '#2c333b',
    skin: '#d4b092',
    hair: '#251f1c',
    headgear: 'cap',
    emblem: 'gear',
  },
  cook: {
    coat: '#8b634b',
    trim: '#d8ccb8',
    pants: '#38302c',
    skin: '#debba0',
    hair: '#3b2820',
    headgear: 'scarf',
  },
  veteran: {
    coat: '#48523e',
    trim: '#8c7a53',
    pants: '#2d3328',
    skin: '#c9a688',
    hair: '#4a4642',
    headgear: 'beret',
    emblem: 'star',
  },
  engineer: {
    coat: '#5c4d3c',
    trim: '#d49b4b',
    pants: '#33363d',
    skin: '#e0bfa3',
    hair: '#36271e',
    headgear: 'goggles',
  },
  merchant: {
    coat: '#594238',
    trim: '#b89456',
    pants: '#2e2927',
    skin: '#d3ae90',
    hair: '#382f2b',
    headgear: 'flatcap',
  },
  athlete: {
    coat: '#6e3d34',
    trim: '#d48756',
    pants: '#2d3138',
    skin: '#d8b598',
    hair: '#241e1a',
    headgear: 'hood',
  },
  journalist: {
    coat: '#6b5a47',
    trim: '#9e886c',
    pants: '#30343a',
    skin: '#e2c2a7',
    hair: '#422c22',
    headgear: 'glasses',
    emblem: 'press',
  },
  student: {
    coat: '#465768',
    trim: '#b57c4a',
    pants: '#2e343d',
    skin: '#e3c4aa',
    hair: '#2e231c',
    headgear: 'short',
  },
  retiree: {
    coat: '#5e584c',
    trim: '#998d78',
    pants: '#36332e',
    skin: '#d8b89c',
    hair: '#9e988e',
    headgear: 'flatcap',
  },
};

export function resolveActorGait(c: Character): ActorGait {
  if (c.wound > 0 || c.health < 45) return 'limp';
  if (c.fatigue >= 68 || c.hunger >= 70 || c.illness > 0) return 'slouch';
  return 'normal';
}

export function resolveActorPose(c: Character, isWalking: boolean, isChatting: boolean): ActorPose {
  if (isChatting) return 'chat';
  if (isWalking) return 'walk';
  if (c.orders.night.kind === 'guard') return 'guard';
  const dayKind = c.orders.day.kind;
  if (dayKind === 'craft') return 'craft';
  if (dayKind === 'garden') return 'garden';
  if (dayKind === 'radio') return 'radio';
  if (dayKind === 'treat') return 'treat';
  if (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer') return 'scavenge';
  return 'warm';
}

/**
 * Sığınak içinde yürüyen, çalışan ve sohbet eden eklemli tam boy 2D karakter figürü.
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
  const st = ARCHETYPE_STYLES[character.archetype];
  const hasPack =
    character.equipment.pack === 'tacticalPack' ||
    character.orders.night.kind === 'scavenge' ||
    character.archetype === 'student';
  const hasArmor =
    character.equipment.armor === 'armorVest' || character.equipment.armor === 'riotGear';
  const hasWarmCoat = character.equipment.armor === 'warmCoat' || winter;
  const weapon = character.equipment.weapon;
  const longGun = weapon === 'rifle' || weapon === 'shotgun' || weapon === 'crossbow';

  return (
    <svg
      className={`actor-svg pose-${pose} gait-${gait}`}
      viewBox="0 0 68 112"
      width="62"
      height="102"
      aria-hidden="true"
    >
      {/* Zemin gölgesi */}
      <ellipse className="actor-floor-shadow" cx="34" cy="104" rx="17" ry="4.5" fill="rgba(0,0,0,0.58)" />

      {/* Ana gövde grubu (yürüyüş sekmesi, topallama ve kamburluk burada uygulanır) */}
      <g className="actor-body-root">
        {/* Sırt Çantası */}
        {hasPack && (
          <g className="actor-backpack">
            <rect
              x="14"
              y="36"
              width="12"
              height="26"
              rx="4"
              fill="#3d352b"
              stroke="#14110e"
              strokeWidth="1.6"
            />
            <line x1="16" y1="43" x2="24" y2="43" stroke="#8c775c" strokeWidth="1.4" />
            <rect x="15" y="47" width="8" height="9" rx="2" fill="#2e2720" />
          </g>
        )}

        {/* Arka Kol (Sol Kol) */}
        <g className="actor-arm-back">
          <path
            d="M27 38 L21 55 L25 66"
            fill="none"
            stroke={st.coat}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25" cy="67" r="2.8" fill={st.skin} />
        </g>

        {/* Arka Bacak (Sol Bacak) */}
        <g className="actor-leg-back">
          <path
            d="M30 66 L27 84 L26 99"
            fill="none"
            stroke={st.pants}
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Bot */}
          <path d="M23 99 L31 99 L32 103 L22 103 Z" fill="#1b1815" />
          {character.wound > 0 && (
            <rect x="24" y="81" width="7" height="6" rx="1" fill="#d8cfc0" stroke="#8a2c24" strokeWidth="1" />
          )}
        </g>

        {/* Ön Bacak (Sağ Bacak) */}
        <g className="actor-leg-front">
          <path
            d="M37 66 L40 84 L41 99"
            fill="none"
            stroke={st.pants}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M38 99 L47 99 L48 103 L37 103 Z" fill="#161311" />
        </g>

        {/* Gövde / Palto / Önlük */}
        <g className="actor-torso">
          <path
            d="M24 35 C24 32 43 32 43 35 L45 68 L22 68 Z"
            fill={st.coat}
            stroke="#151210"
            strokeWidth="1.7"
          />
          {/* Kışlık kürklü yaka veya arketip detayı */}
          {hasWarmCoat ? (
            <path
              d="M23 35 Q34 42 44 35"
              fill="none"
              stroke="#cbbba2"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          ) : (
            <path d="M29 35 L34 46 L39 35" fill="none" stroke={st.trim} strokeWidth="2.2" />
          )}

          {/* Zırh Yeleği */}
          {hasArmor && (
            <rect
              x="25"
              y="38"
              width="17"
              height="21"
              rx="3"
              fill="#2b3036"
              stroke="#6e7885"
              strokeWidth="1.3"
            />
          )}

          {/* Doktor haçı veya arketip rozeti */}
          {st.emblem === 'cross' && !hasArmor && (
            <g stroke="#b83b32" strokeWidth="2">
              <line x1="36" y1="45" x2="36" y2="53" />
              <line x1="32" y1="49" x2="40" y2="49" />
            </g>
          )}

          {/* Kemer */}
          <line x1="23" y1="61" x2="44" y2="61" stroke="#1c1815" strokeWidth="2.4" />
        </g>

        {/* Baş, Yüz ve Başlık */}
        <g className="actor-head">
          {/* Boyun */}
          <rect x="31" y="29" width="6" height="6" fill={st.skin} />
          {/* Kafa */}
          <circle cx="34.5" cy="22" r="8.5" fill={st.skin} stroke="#161310" strokeWidth="1.5" />
          {/* Göz ve kaş (sağa bakış varsayılan, sola dönerken tüm SVG aynalanır) */}
          <circle cx="38" cy="21.5" r="1.2" fill="#1a1613" />
          <line x1="36" y1="19" x2="40" y2="19.3" stroke="#1a1613" strokeWidth="1.2" strokeLinecap="round" />

          {/* Saç ve Başlık */}
          {st.headgear === 'beret' && (
            <path d="M25 18 C25 11 42 10 44 16 L26 19 Z" fill="#3b4732" stroke="#161310" strokeWidth="1.4" />
          )}
          {st.headgear === 'cap' && (
            <path d="M26 18 C26 11 41 11 42 17 L47 18 L26 18 Z" fill="#3a4552" stroke="#161310" strokeWidth="1.4" />
          )}
          {st.headgear === 'hood' && (
            <path
              d="M25 24 C23 13 32 10 42 14 C44 18 43 24 40 27"
              fill="none"
              stroke={st.coat}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}
          {st.headgear === 'bun' && (
            <>
              <circle cx="25" cy="17" r="4" fill={st.hair} />
              <path d="M26 20 C26 13 40 12 42 18" fill={st.hair} />
            </>
          )}
          {st.headgear === 'goggles' && (
            <>
              <path d="M26 19 C27 12 40 12 42 18" fill={st.hair} />
              <rect x="31" y="14" width="10" height="4.5" rx="2" fill="#d69c46" stroke="#181512" strokeWidth="1.1" />
            </>
          )}
          {st.headgear === 'glasses' && (
            <>
              <path d="M26 19 C27 12 41 12 42 18" fill={st.hair} />
              <circle cx="38" cy="21.5" r="2.8" fill="none" stroke="#2c241d" strokeWidth="1.1" />
            </>
          )}
          {st.headgear === 'flatcap' && (
            <path d="M25 17 C26 12 41 12 45 16 L25 18 Z" fill="#4a4137" stroke="#161310" strokeWidth="1.3" />
          )}
          {(st.headgear === 'short' || st.headgear === 'scarf') && (
            <path d="M26 19 C26 12 41 12 42 18 C37 16 30 16 26 19 Z" fill={st.hair} />
          )}

          {/* Telsiz görevinde kulaklık */}
          {pose === 'radio' && (
            <path
              d="M29 14 C33 11 38 12 39 22"
              fill="none"
              stroke="#d49b4b"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Ön Kol (Sağ Kol) ve Göreve Özel Alet/Silah */}
        <g className="actor-arm-front">
          <path
            d="M37 38 L44 53 L51 56"
            fill="none"
            stroke={st.coat}
            strokeWidth="5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="52" cy="56" r="3" fill={st.skin} />

          {/* GÖREV EŞYALARI VE EFEKTLER */}
          {pose === 'guard' && (
            <g className="actor-prop-guard">
              {longGun ? (
                <path
                  d="M36 56 L59 50 L61 53 L40 59 Z"
                  fill="#23201d"
                  stroke="#0e0d0b"
                  strokeWidth="1.2"
                />
              ) : (
                <rect x="49" y="53" width="9" height="4" rx="1" fill="#2c2a29" />
              )}
              {/* El feneri ışık konisi */}
              <polygon
                className="actor-flashlight-cone"
                points="56,54 98,38 98,72"
                fill="rgba(255, 224, 150, 0.24)"
              />
            </g>
          )}

          {pose === 'craft' && (
            <g className="actor-prop-hammer">
              <line x1="51" y1="56" x2="57" y2="42" stroke="#7d583a" strokeWidth="2.4" strokeLinecap="round" />
              <rect x="52" y="39" width="10" height="5" rx="1" fill="#4f565e" stroke="#181a1c" strokeWidth="1" />
              <g className="actor-sparks">
                <circle cx="62" cy="54" r="1.6" fill="#ffbe5c" />
                <circle cx="65" cy="49" r="1.2" fill="#ff893b" />
                <circle cx="59" cy="48" r="1.3" fill="#ffe49e" />
              </g>
            </g>
          )}

          {pose === 'garden' && (
            <g className="actor-prop-garden">
              <path d="M49 53 L59 55 L57 62 L48 60 Z" fill="#4f7553" stroke="#161f17" strokeWidth="1.2" />
              <line x1="59" y1="56" x2="64" y2="59" stroke="#4f7553" strokeWidth="2" />
              <circle className="actor-water-drop d1" cx="64" cy="64" r="1.4" fill="#7ec8f0" />
              <circle className="actor-water-drop d2" cx="62" cy="69" r="1.3" fill="#7ec8f0" />
            </g>
          )}

          {pose === 'radio' && (
            <g className="actor-prop-radio">
              <rect x="48" y="49" width="10" height="12" rx="1.5" fill="#c9ba9b" stroke="#26211b" strokeWidth="1.2" />
              <line x1="50" y1="53" x2="56" y2="53" stroke="#473e33" strokeWidth="1.2" />
              <line x1="50" y1="57" x2="55" y2="57" stroke="#473e33" strokeWidth="1.2" />
            </g>
          )}

          {pose === 'treat' && (
            <g className="actor-prop-treat">
              <rect x="48" y="51" width="11" height="8" rx="2" fill="#dfd7c8" stroke="#302a24" strokeWidth="1.2" />
              <line x1="53.5" y1="52.5" x2="53.5" y2="57.5" stroke="#b83b32" strokeWidth="1.8" />
              <line x1="51" y1="55" x2="56" y2="55" stroke="#b83b32" strokeWidth="1.8" />
            </g>
          )}

          {pose === 'warm' && (
            <g className="actor-prop-mug">
              <rect x="50" y="51" width="7" height="8" rx="1.5" fill="#8c533e" stroke="#1f1612" strokeWidth="1.1" />
              <path
                className="actor-mug-steam"
                d="M53 49 Q51 45 54 42"
                fill="none"
                stroke="rgba(235, 224, 206, 0.65)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

/**
 * Sığınakta bir karaktere tıklandığında etrafında açılan Hızlı Emir ve Etkileşim Halkası.
 */
export function QuickActionRing({
  character,
  state,
  dispatch,
  onClose,
}: {
  character: Character;
  state: GameState;
  dispatch: Dispatch;
  onClose: () => void;
}) {
  const dayTasks: { kind: DayTask['kind']; label: string; icon: string }[] = [
    { kind: 'rest', label: 'Dinlen', icon: '💤' },
    { kind: 'craft', label: 'Atölye', icon: '🔨' },
    { kind: 'garden', label: 'Bahçe', icon: '🌱' },
    { kind: 'radio', label: 'Telsiz', icon: '📻' },
    { kind: 'treat', label: 'Revir', icon: '✚' },
  ];

  const hasCoffee = count(state.inventory, 'coffee') > 0;
  const hasCigs = count(state.inventory, 'cigarettes') > 0;

  return (
    <div
      className="actor-quick-ring"
      role="dialog"
      aria-label={`${character.name} hızlı emir halkası`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="quick-ring-head">
        <strong>{character.name}</strong>
        <span className="mono small">{ARCHETYPES[character.archetype].name}</span>
        <button type="button" className="quick-ring-close" onClick={onClose} aria-label="Kapat">
          ✕
        </button>
      </div>

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">GÜNDÜZ</span>
        <div className="quick-ring-btns">
          {dayTasks.map((t) => (
            <button
              key={t.kind}
              type="button"
              className={`quick-ring-btn ${character.orders.day.kind === t.kind ? 'active' : ''}`}
              onClick={() => dispatch({ type: 'setDayTask', charId: character.id, task: { kind: t.kind } })}
              title={`Gündüz: ${t.label}`}
            >
              <span>{t.icon}</span>
              <em>{t.label}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">GECE</span>
        <div className="quick-ring-btns">
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'sleep' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'setNightTask', charId: character.id, task: { kind: 'sleep' } })}
          >
            <span>🛌</span>
            <em>Uyu</em>
          </button>
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'guard' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'setNightTask', charId: character.id, task: { kind: 'guard' } })}
          >
            <span>🛡</span>
            <em>Nöbet</em>
          </button>
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'scavenge' ? 'active' : ''}`}
            onClick={() =>
              dispatch({
                type: 'setNightTask',
                charId: character.id,
                task: {
                  kind: 'scavenge',
                  locationId:
                    character.orders.night.kind === 'scavenge'
                      ? character.orders.night.locationId
                      : 'apartment',
                  stance: 'cautious',
                  weapon: character.equipment.weapon,
                },
              })
            }
          >
            <span>🎒</span>
            <em>Keşif</em>
          </button>
        </div>
      </div>

      {(hasCoffee || hasCigs) && (
        <div className="quick-ring-row">
          <span className="quick-ring-label mono">MORAL</span>
          <div className="quick-ring-btns">
            {hasCoffee && (
              <button
                type="button"
                className="quick-ring-btn"
                onClick={() => dispatch({ type: 'useItem', item: 'coffee', charId: character.id })}
              >
                <span>☕</span>
                <em>Kahve (−15 yorg.)</em>
              </button>
            )}
            {hasCigs && (
              <button
                type="button"
                className="quick-ring-btn"
                onClick={() => dispatch({ type: 'useItem', item: 'cigarettes', charId: character.id })}
              >
                <span>🚬</span>
                <em>Sigara (+12 moral)</em>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Şehir haritasında sokaklarda devriye gezen fenerli 2 kişilik silahlı asker mangası (SVG).
 */
export function StreetPatrolSquadSvg({ color }: { color: string }) {
  return (
    <g className="street-patrol-squad">
      {/* Öndeki askerin tarayan el feneri hüzmesi */}
      <polygon
        className="street-flashlight-beam"
        points="8,-2 48,-15 48,11"
        fill="rgba(255, 232, 162, 0.28)"
      />
      {/* Zemin gölgesi */}
      <ellipse cx="0" cy="10" rx="14" ry="4" fill="rgba(0,0,0,0.65)" />

      {/* Artçı Asker (-9px geride) */}
      <g className="street-soldier rear" transform="translate(-8, 1) scale(0.88)">
        <line className="s-leg-a" x1="-1" y1="2" x2="-3" y2="9" stroke="#1f2328" strokeWidth="2.4" strokeLinecap="round" />
        <line className="s-leg-b" x1="2" y1="2" x2="4" y2="9" stroke="#1f2328" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M-3.5 -6 L3.5 -6 L4 3 L-4 3 Z" fill={color} stroke="#101214" strokeWidth="1.2" />
        <circle cx="0" cy="-9" r="3.4" fill="#d8b89a" stroke="#101214" strokeWidth="1" />
        <path d="M-4 -10 C-3 -14 3 -14 4 -10 Z" fill="#282e26" />
        <line x1="-2" y1="-2" x2="8" y2="-4" stroke="#1b1c1e" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Öncü Asker (fenerli ve tüfekli) */}
      <g className="street-soldier lead" transform="translate(4, 0)">
        <line className="s-leg-a" x1="-1" y1="2" x2="-3.5" y2="9.5" stroke="#1a1d21" strokeWidth="2.6" strokeLinecap="round" />
        <line className="s-leg-b" x1="2" y1="2" x2="4.5" y2="9.5" stroke="#1a1d21" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M-4 -6.5 L4 -6.5 L4.5 3 L-4.5 3 Z" fill={color} stroke="#0d0f12" strokeWidth="1.3" />
        <circle cx="0" cy="-9.5" r="3.6" fill="#dec0a4" stroke="#0d0f12" strokeWidth="1.1" />
        {/* Askeri miğfer */}
        <path d="M-4.2 -10 C-3.5 -14.5 3.5 -14.5 4.2 -10 Z" fill="#232922" stroke="#0d0f12" strokeWidth="0.9" />
        {/* Tüfek ve fener noktası */}
        <line x1="-2" y1="-2" x2="9" y2="-3.5" stroke="#141618" strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="9" cy="-3.5" r="1.7" fill="#fff3c4" />
      </g>
    </g>
  );
}

/**
 * Şehir haritasında ve gece sahnesinde yürüyen sırt çantalı tam boy keşifçi / sivil toplayıcı figürü (SVG).
 */
export function StreetScavengerSvg({
  stroke = '#ff8a47',
  portraitHref,
  searching = false,
}: {
  stroke?: string;
  portraitHref?: string;
  searching?: boolean;
}) {
  return (
    <g className={`street-scavenger ${searching ? 'is-searching' : 'is-walking'}`}>
      {/* Fener hüzmesi */}
      <polygon
        className="street-flashlight-beam"
        points="7,-3 38,-13 38,8"
        fill="rgba(255, 206, 132, 0.25)"
      />
      <ellipse cx="0" cy="11" rx="11" ry="3.5" fill="rgba(0,0,0,0.68)" />

      {/* Sırt Çantası */}
      <rect x="-7.5" y="-7" width="5.5" height="10" rx="2" fill="#5c4632" stroke="#12100e" strokeWidth="1.2" />

      {/* Yürüyen Bacaklar */}
      <line className="s-leg-a" x1="-1.5" y1="3" x2="-4" y2="10.5" stroke="#25282e" strokeWidth="2.6" strokeLinecap="round" />
      <line className="s-leg-b" x1="2" y1="3" x2="4.5" y2="10.5" stroke="#25282e" strokeWidth="2.6" strokeLinecap="round" />

      {/* Gövde / Palto */}
      <path d="M-4 -7 L4.5 -7 L5 3.5 L-4.5 3.5 Z" fill="#463d35" stroke={stroke} strokeWidth="1.5" />

      {/* Baş veya Portre */}
      <circle cx="0.5" cy="-11" r="4.2" fill="#dfbda0" stroke={stroke} strokeWidth="1.4" />
      {/* Levye / Fener */}
      <line x1="1" y1="-2" x2="8.5" y2="-3" stroke="#d49b4b" strokeWidth="2.1" strokeLinecap="round" />

      {portraitHref && (
        <g transform="translate(-14, -22)">
          <circle r="8.5" cx="0" cy="0" fill="#14161a" stroke={stroke} strokeWidth="1.8" />
          <image
            href={portraitHref}
            x={-7.5}
            y={-7.5}
            width={15}
            height={15}
            clipPath="url(#walkerSmallClip)"
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
      )}
    </g>
  );
}

/**
 * Şehir sokaklarında ilerleyen farlı ve tekerlekli askeri ikmal kamyonu konvoyu (SVG).
 */
export function MilitaryConvoyTruckSvg() {
  return (
    <g className="street-convoy-truck">
      {/* Çift far ışık konisi */}
      <polygon points="16,-3 58,-16 58,-1" fill="rgba(255, 236, 170, 0.28)" />
      <polygon points="16,3 58,1 58,16" fill="rgba(255, 236, 170, 0.28)" />
      {/* Gölge */}
      <rect x="-18" y="-8" width="35" height="16" rx="4" fill="rgba(0,0,0,0.55)" />
      {/* Kasa (brandalı askeri yük bölümü) */}
      <rect x="-16" y="-6.5" width="21" height="13" rx="2" fill="#3a4c3e" stroke="#141a15" strokeWidth="1.5" />
      <line x1="-11" y1="-6.5" x2="-11" y2="6.5" stroke="#27342a" strokeWidth="1.2" />
      <line x1="-5" y1="-6.5" x2="-5" y2="6.5" stroke="#27342a" strokeWidth="1.2" />
      <line x1="1" y1="-6.5" x2="1" y2="6.5" stroke="#27342a" strokeWidth="1.2" />
      {/* Zırhlı Kabin */}
      <rect x="5" y="-5.5" width="10" height="11" rx="2" fill="#2c3b30" stroke="#141a15" strokeWidth="1.5" />
      <rect x="8.5" y="-4" width="4" height="8" rx="1" fill="#89b4cc" opacity="0.8" />
      {/* Farlar */}
      <circle cx="15.2" cy="-3.5" r="1.6" fill="#fff2b2" />
      <circle cx="15.2" cy="3.5" r="1.6" fill="#fff2b2" />
      {/* Egzoz dumanı */}
      <circle className="truck-smoke s1" cx="-19" cy="-3" r="2.8" fill="rgba(180, 186, 194, 0.45)" />
      <circle className="truck-smoke s2" cx="-24" cy="-4" r="3.8" fill="rgba(180, 186, 194, 0.28)" />
    </g>
  );
}

/**
 * Kontrol noktası ve köprü başında kum torbaları arkasında nöbet tutan askerler (SVG).
 */
export function CheckpointSentrySvg({ x, y, color = '#6b8e5a' }: { x: number; y: number; color?: string }) {
  return (
    <g className="street-checkpoint-sentry" transform={`translate(${x}, ${y})`}>
      {/* Projektör tarama hüzmesi */}
      <polygon
        className="sentry-searchlight"
        points="4,-8 52,-24 52,8"
        fill="rgba(255, 232, 168, 0.2)"
      />
      {/* Kum torbası siperi */}
      <rect x="-14" y="2" width="24" height="6" rx="3" fill="#7c6e58" stroke="#1f1b15" strokeWidth="1.2" />
      <rect x="-11" y="-2" width="18" height="5" rx="2.5" fill="#8c7d65" stroke="#1f1b15" strokeWidth="1.2" />
      {/* Nöbetçi asker */}
      <g className="sentry-guard">
        <path d="M-3 -10 L4 -10 L4.5 -1 L-3.5 -1 Z" fill={color} stroke="#121412" strokeWidth="1.2" />
        <circle cx="0.5" cy="-13" r="3.2" fill="#dbb99b" stroke="#121412" strokeWidth="1" />
        <path d="M-3.2 -13.5 C-2.5 -17 3.5 -17 4.2 -13.5 Z" fill="#262e23" />
        <line x1="-1" y1="-6" x2="9" y2="-7.5" stroke="#1a1c1e" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </g>
  );
}

/**
 * Çatışma bölgelerinde siper alıp karşılıklı ateş eden fraksiyon birlikleri (SVG).
 */
export function FrontlineSkirmishSvg({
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
    <g className="street-skirmish" transform={`translate(${x}, ${y})`}>
      {/* Sol siper ve taarruz birliği */}
      <g transform="translate(-22, 4)">
        <rect x="-8" y="1" width="14" height="6" rx="2.5" fill="#6b5e4c" stroke="#1a1712" strokeWidth="1.1" />
        <path d="M-3 -7 L3 -7 L3.5 1 L-3.5 1 Z" fill={attackerColor} stroke="#111" strokeWidth="1.1" />
        <circle cx="0" cy="-10" r="3" fill="#dcb99a" stroke="#111" strokeWidth="1" />
        <line x1="1" y1="-4" x2="10" y2="-5" stroke="#1a1c1e" strokeWidth="2" strokeLinecap="round" />
        {/* Namlu alevi */}
        <polygon className="skirmish-muzzle m-left" points="10,-5 17,-8 15,-5 18,-2" fill="#ffbe55" />
      </g>

      {/* Sağ siper ve savunma birliği */}
      <g transform="translate(22, -4)">
        <rect x="-6" y="1" width="14" height="6" rx="2.5" fill="#6b5e4c" stroke="#1a1712" strokeWidth="1.1" />
        <path d="M-3 -7 L3 -7 L3.5 1 L-3.5 1 Z" fill={defenderColor} stroke="#111" strokeWidth="1.1" />
        <circle cx="0" cy="-10" r="3" fill="#dcb99a" stroke="#111" strokeWidth="1" />
        <line x1="-1" y1="-4" x2="-10" y2="-3" stroke="#1a1c1e" strokeWidth="2" strokeLinecap="round" />
        <polygon className="skirmish-muzzle m-right" points="-10,-3 -17,-6 -15,-3 -18,0" fill="#ff9442" />
      </g>

      {/* Karşılıklı izli mermi çizgileri */}
      <line className="skirmish-tracer t-a" x1="-10" y1="-1" x2="10" y2="-7" stroke="#ffd27d" strokeWidth="1.6" strokeLinecap="round" />
      <line className="skirmish-tracer t-b" x1="10" y1="-5" x2="-10" y2="1" stroke="#ff7a45" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}
