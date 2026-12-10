import {
  ARCHETYPES,
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
  MISSION_HINTS,
  MISSION_LABELS,
  RAID_GRACE_DAYS,
  activeCharacters,
  canAssignMission,
  count,
  isBroken,
  missionOf,
  simulateNightDefense,
  type Character,
  type GameState,
  type NightMission,
  SEARCH_FOCUS,
  SEARCH_FOCUS_IDS,
  MASTERY,
  SKILLS,
  rankProgress,
  skillPerk,
  skillRank,
  topSkill,
  type SkillId,
  isWeak,
  raidTargetName,
} from '@kusatma/rules';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES } from '../art';
import { usePresence, useLatest } from '../fx';
import { defaultWeapon, rankTargets, retargetForMission, suggestTarget } from '../plan';
import { MISSION_ICONS } from './MissionPicker';
import { pickBestFoodInStock, pickBestWaterInStock } from './LivingActors';
import type { Dispatch } from '../store';
import { CharacterCard } from './CharacterCard';
import { StatIcon } from './icons';

type DayKind = Character['orders']['day']['kind'];
type NightKind = 'sleep' | 'guard' | 'scavenge';

const DAY_TASKS: { value: DayKind; label: string; needs?: 'garden' | 'radio' }[] = [
  { value: 'rest', label: 'Dinlen' },
  { value: 'craft', label: 'Atölye' },
  { value: 'treat', label: 'Revir' },
  { value: 'garden', label: 'Bahçe', needs: 'garden' },
  { value: 'radio', label: 'Telsiz', needs: 'radio' },
  { value: 'water', label: 'Su' },
];

const NIGHT_TASKS: { value: NightKind; label: string }[] = [
  { value: 'sleep', label: 'Uyu' },
  { value: 'guard', label: 'Nöbet' },
  { value: 'scavenge', label: 'Keşif' },
];

const TASK_SKILL: Partial<Record<string, SkillId>> = {
  craft: 'craft',
  treat: 'treat',
  garden: 'garden',
  guard: 'guard',
  scavenge: 'scout',
};

/** Görev düğmesinin ustalık işareti ve açıklaması: kaçıncı basamak, ne kazandırıyor, kimden öğrenir. */
function skillHint(state: GameState, c: Character, skill: SkillId): { pips: number; title: string } {
  const rank = skillRank(c, skill);
  const prog = rankProgress(c, skill);
  const mentor = activeCharacters(state).find(
    (o) => o.id !== c.id && skillRank(o, skill) >= MASTERY.mentorRank && skillRank(o, skill) > rank,
  );
  const parts = [
    `${SKILLS[skill].name} ustalığı: ${MASTERY.rankNames[rank]}${rank > 0 ? ` (${skillPerk(skill, rank)})` : ''}`,
    prog ? `Sonraki basamağa ${prog.need - prog.have} gün/gece daha` : 'En üst basamakta',
    mentor ? `${mentor.name} da aynı işi yaparsa iki kat hızlı öğrenir` : '',
  ].filter(Boolean);
  return { pips: rank, title: parts.join(' · ') };
}

function Pips({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="skill-pips" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

const NEEDS = [
  { key: 'hunger', label: 'Açlık', invert: true },
  { key: 'thirst', label: 'Susuzluk', invert: true },
  { key: 'fatigue', label: 'Yorgunluk', invert: true },
  { key: 'health', label: 'Sağlık', invert: false },
  { key: 'morale', label: 'Moral', invert: false },
] as const;

function MiniBar({ label, value, invert }: { label: string; value: number; invert: boolean }) {
  const good = invert ? 100 - value : value;
  const level = good >= 60 ? 'ok' : good >= 30 ? 'warn' : 'bad';
  return (
    <div className={`mb ${level} ${good < 20 ? 'pulse' : ''}`} title={`${label}: ${value}`}>
      <span className="mb-label">{label}</span>
      <span className="mb-track">
        <span className="mb-fill" style={{ width: `${Math.max(4, invert ? 100 - value : value)}%` }} />
      </span>
    </div>
  );
}

function CrewRow({
  state,
  c,
  dispatch,
  onOpen,
  onPickTarget,
  onOpenRaids,
  selected,
}: {
  state: GameState;
  c: Character;
  dispatch: Dispatch;
  selected?: boolean;
  onOpen: () => void;
  onPickTarget: () => void;
  onOpenRaids?: () => void;
}) {
  const night = c.orders.night;
  const nightKind: NightKind = night.kind === 'raidPlayer' ? 'scavenge' : night.kind;
  const broken = isBroken(c);

  const setNight = (kind: NightKind) => {
    if (kind === 'scavenge') {
      // İlk kez keşfe çıkarken en uygun bilinen hedef otomatik seçilir
      dispatch({
        type: 'setNightTask',
        charId: c.id,
        task: {
          kind: 'scavenge',
          locationId: night.kind === 'scavenge' ? night.locationId : (suggestTarget(state, c) ?? 'apartment'),
          stance: night.kind === 'scavenge' ? night.stance : 'cautious',
          weapon: night.kind === 'scavenge' ? night.weapon : defaultWeapon(state, c),
        },
      });
    } else {
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind } });
    }
  };

  const mood = [
    c.wound > 0 && 'is-hurt',
    c.illness > 0 && 'is-sick',
    c.fatigue >= 75 && 'is-tired',
    (c.hunger >= 75 || c.thirst >= 75) && 'is-starving',
    broken && 'is-broken',
  ]
    .filter(Boolean)
    .join(' ');

  const conditions = [
    c.wound > 0 && (c.wound === 2 ? 'Ağır yaralı' : 'Yaralı'),
    c.illness > 0 && (c.illness === 2 ? 'Ağır hasta' : 'Hasta'),
    broken && 'Morali çöktü',
    isWeak(c) && 'Bitkin (açlıktan)',
  ].filter(Boolean) as string[];
  const bestFood = pickBestFoodInStock(state);
  const bestWater = pickBestWaterInStock(state);

  return (
    <li className={`crew-row ${selected ? 'selected' : ''}`}>
      <button type="button" className={`crew-id ${mood}`} onClick={onOpen} title="Ayrıntılar, ekipman ve tayın">
        <span className="crew-portrait">
          <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
        </span>
        <span className="crew-name">
          <strong>{c.name}</strong>
          <span>
            {ARCHETYPES[c.archetype].name}
            {(() => {
              const top = topSkill(c);
              return top ? (
                <b className={`skill-badge rank-${top.rank}`}>
                  {MASTERY.rankNames[top.rank]} · {SKILLS[top.id].name.toLocaleLowerCase('tr')}
                </b>
              ) : null;
            })()}
          </span>
          {conditions.length > 0 && <em>{conditions.join(' · ')}</em>}
        </span>
      </button>

      <div className="crew-needs-wrap">
        <div className="crew-needs">
          {NEEDS.map((n) => (
            <MiniBar key={n.key} label={n.label} value={c[n.key]} invert={n.invert} />
          ))}
        </div>
        <div className="crew-quick-feed">
          <button
            type="button"
            className={`small crew-feed-btn ${c.hunger >= 50 && bestFood ? 'primary' : ''}`}
            disabled={!bestFood}
            onClick={() => bestFood && dispatch({ type: 'useItem', item: bestFood, charId: c.id })}
            title={
              bestFood
                ? `${ITEMS[bestFood].name} hemen yedir (${count(state.inventory, bestFood)} adet stokta)`
                : 'Depoda yiyecek yok'
            }
          >
            🍽 {bestFood ? `Yedir (${ITEMS[bestFood].name})` : 'Yemek Yok'}
          </button>
          <button
            type="button"
            className={`small crew-water-btn ${c.thirst >= 50 && bestWater ? 'primary' : ''}`}
            disabled={!bestWater}
            onClick={() => bestWater && dispatch({ type: 'useItem', item: bestWater, charId: c.id })}
            title={
              bestWater
                ? bestWater === 'dirtyWater'
                  ? 'Su kaynatılıp hemen içirilir (yakıt harcar)'
                  : `İçme suyu hemen içir (${count(state.inventory, bestWater)} adet)`
                : count(state.inventory, 'dirtyWater') > 0
                  ? 'Suyu kaynatacak yakıt yok'
                  : 'Depoda su yok: gündüz birini çeşmeye gönder'
            }
          >
            💧 {bestWater ? `Su İçir (${count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater')})` : 'Su Yok'}
          </button>
          {(c.illness > 0 || c.specialCondition === 'infection' || c.isolated) && (
            <button
              type="button"
              className={`small crew-isolate-btn ${c.isolated ? 'on' : ''}`}
              onClick={() => dispatch({ type: 'setIsolation', charId: c.id, isolated: !c.isolated })}
              title={
                c.isolated
                  ? 'Ayrı yatıyor: kimseye bulaştırmaz ama her gün moral −3, yorgunluk +4. Tıkla: ekibe geri al.'
                  : 'Hastayı ayrı yatır: hastalık ekibe bulaşmaz. Bedeli: yalnızlık (moral −3/gün) ve soğuk köşe (yorgunluk +4).'
              }
            >
              {c.isolated ? '🚪 Ayrı yatıyor' : '🚪 Ayrı yatır'}
            </button>
          )}
        </div>
      </div>

      <div className="crew-orders">
        <div className="seg" role="group" aria-label={`${c.name} gündüz görevi`}>
          <span className="seg-label">
            <StatIcon kind="day" size={13} />
          </span>
          {DAY_TASKS.map((t) => {
            const skill = TASK_SKILL[t.value];
            const hint = skill ? skillHint(state, c, skill) : null;
            return (
              <button
                key={t.value}
                type="button"
                className={c.orders.day.kind === t.value ? 'on' : ''}
                disabled={!!t.needs && (state.structures[t.needs] ?? 0) === 0}
                title={hint?.title ?? (t.value === 'water' ? 'Gündüz mahalle çeşmesinden 2–4 bidon su taşır (yorgunluk +12; keskin nişancı ya da bombardıman günü tehlikeli)' : undefined)}
                onClick={() => dispatch({ type: 'setDayTask', charId: c.id, task: { kind: t.value } })}
              >
                {t.label}
                {hint && <Pips n={hint.pips} />}
              </button>
            );
          })}
        </div>
        <div className="seg" role="group" aria-label={`${c.name} gece görevi`}>
          <span className="seg-label">
            <StatIcon kind="night" size={13} />
          </span>
          {NIGHT_TASKS.map((t) => {
            const skill = TASK_SKILL[t.value];
            const hint = skill ? skillHint(state, c, skill) : null;
            return (
              <button
                key={t.value}
                type="button"
                className={nightKind === t.value ? 'on' : ''}
                disabled={t.value === 'scavenge' && broken}
                title={hint?.title}
                onClick={() => setNight(t.value)}
              >
                {t.label}
                {hint && <Pips n={hint.pips} />}
              </button>
            );
          })}
          {night.kind === 'scavenge' && (
            <TargetPicker state={state} c={c} dispatch={dispatch} onOpenMap={onPickTarget} />
          )}
          {night.kind === 'raidPlayer' && (
            <button type="button" className="seg-target raid-chip" onClick={onOpenRaids} title="Baskın planını aç">
              {night.mode === 'scout' ? '👁' : '🗡'}{' '}
              {raidTargetName(state, night.targetPlayerId) ?? 'Baskın'}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Keşif hedefini haritaya gitmeden seçmek için açılır liste. */
function TargetPicker({
  state,
  c,
  dispatch,
  onOpenMap,
}: {
  state: GameState;
  c: Character;
  dispatch: Dispatch;
  onOpenMap: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<{ openUp: boolean; alignLeft: boolean }>({
    openUp: false,
    alignLeft: false,
  });
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const night = c.orders.night;
  const narrow = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 760px)').matches;

  useEffect(() => {
    if (!open) return;
    const updatePlacement = () => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setPlacement({
        openUp: spaceBelow < 340 && spaceAbove > spaceBelow,
        alignLeft: rect.right < 330 && window.innerWidth - rect.left >= 330,
      });
    };
    updatePlacement();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePlacement);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePlacement);
    };
  }, [open]);

  if (night.kind !== 'scavenge') return null;
  const mission = missionOf(night);
  const options = open ? rankTargets(state, c, mission) : [];
  const supportAny = open && LOCATION_IDS.some((l) => canAssignMission(state, l, 'support'));
  const best = options[0]?.id;
  const switchMission = (m: NightMission) => {
    const next = retargetForMission(state, c, night, m);
    if (next) dispatch({ type: 'setNightTask', charId: c.id, task: next });
  };
  const pop = (
        <div
          className={`tp-pop ${placement.openUp ? 'open-up' : ''} ${placement.alignLeft ? 'align-left' : ''}`}
          ref={popRef}
        >
          <div className="tp-missions" role="radiogroup" aria-label="Gece görevi türü">
            {(['search', 'scout', 'support'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={m === mission}
                className={m === mission ? 'on' : ''}
                disabled={m === 'support' && !supportAny}
                title={m === 'support' && !supportAny ? 'Şu an saldırı altında bir mahalle yok.' : MISSION_HINTS[m]}
                onClick={() => switchMission(m)}
              >
                {MISSION_ICONS[m]} {MISSION_LABELS[m]}
              </button>
            ))}
          </div>
          {mission === 'search' && (
            <div className="tp-missions tp-focus" role="radiogroup" aria-label="Arama önceliği">
              {SEARCH_FOCUS_IDS.map((f) => {
                const on = (night.focus ?? 'any') === f;
                return (
                  <button
                    key={f}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={on ? 'on' : ''}
                    title={`Öncelik: ${SEARCH_FOCUS[f].label}`}
                    onClick={() => dispatch({ type: 'setNightTask', charId: c.id, task: { ...night, focus: f } })}
                  >
                    {SEARCH_FOCUS[f].short}
                  </button>
                );
              })}
            </div>
          )}
          <div role="listbox" aria-label={`${c.name} keşif hedefi`}>
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={o.id === night.locationId}
              className={`tp-opt ${o.id === night.locationId ? 'on' : ''}`}
              onClick={() => {
                dispatch({ type: 'setNightTask', charId: c.id, task: { ...night, locationId: o.id } });
                setOpen(false);
              }}
            >
              <img src={LOCATION_IMAGES[o.id]} alt="" className={o.scouted ? '' : 'fogged'} />
              <span className="tp-name">
                <strong>{LOCATIONS[o.id].name}</strong>
                <span>
                  {o.scouted ? `Başarı %${o.successPct}` : 'Keşfedilmedi'} · yol %{o.routeRiskPct}
                </span>
              </span>
              {o.id === best && <em className="tp-best">Önerilen</em>}
            </button>
          ))}
          </div>
          <button
            type="button"
            className="tp-map"
            onClick={() => {
              setOpen(false);
              onOpenMap();
            }}
          >
            Haritada aç →
          </button>
        </div>
  );

  return (
    <div className="tp" ref={ref}>
      <button
        type="button"
        className="seg-target"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title="Keşif hedefini seç"
      >
        → {LOCATIONS[night.locationId].name}
        {mission !== 'search' && (
          <em className="tp-mission-tag">
            {MISSION_ICONS[mission]} {MISSION_LABELS[mission]}
          </em>
        )}{' '}
        <span aria-hidden="true">▾</span>
      </button>
      {open &&
        (narrow
          ? createPortal(<div className="tp-sheet-backdrop">{pop}</div>, document.body)
          : pop)}
    </div>
  );
}

export function CrewBoard({
  state,
  dispatch,
  selectedCharId,
  onSelectChar,
  openRequest,
  onPickTarget,
  onOpenRaids,
  onAutoPlan,
}: {
  state: GameState;
  dispatch: Dispatch;
  selectedCharId?: string | null;
  onSelectChar?: (id: string) => void;
  /** Baskın planlayıcısını açar. */
  onOpenRaids?: () => void;
  /** Ekibe önerilen görevleri tek tıkla dağıtır. */
  onAutoPlan?: () => void;
  /** Sahnede bir karaktere tıklanınca ayrıntı panelini açar. */
  openRequest?: { id: string; at: number } | null;
  onPickTarget: () => void;
}) {
  const crew = activeCharacters(state);
  const [openId, setOpenId] = useState<string | null>(null);
  const found = crew.find((c) => c.id === openId) ?? null;
  const drawer = usePresence(!!found, 240);
  const open = useLatest(found);
  const defense = simulateNightDefense(state);
  const scouts = crew.filter((c) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');

  useEffect(() => {
    if (openRequest) setOpenId(openRequest.id);
  }, [openRequest]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);


  return (
    <section className="crew">
      <div className="crew-head">
        <div className="crew-summary-bar">
          {onAutoPlan && (
            <button type="button" className="small crew-autoplan" onClick={onAutoPlan} title="Kısayol: P">
              ✦ Önerilen plan
            </button>
          )}
          <p className="crew-night">
            <StatIcon kind="night" size={14} />
            {scouts.length > 0
              ? scouts
                  .map((c) => {
                    const n = c.orders.night;
                    if (n.kind === 'scavenge') {
                      return `${c.name.split(' ')[0]} → ${LOCATIONS[n.locationId].name}${
                        missionOf(n) !== 'search' ? ` (${MISSION_LABELS[missionOf(n)]})` : ''
                      }`;
                    }
                    if (n.kind === 'raidPlayer') {
                      const target = raidTargetName(state, n.targetPlayerId) ?? 'bir sığınak';
                      return `${c.name.split(' ')[0]} → ${target} (${n.mode === 'scout' ? 'gözetleme' : 'baskın'})`;
                    }
                    return '';
                  })
                  .join(' · ')
              : 'Bu gece dışarı çıkan yok'}
            <span className="sep">·</span>
            {defense.guardCount} nöbetçi
            <span className="sep">·</span>
            {state.day <= RAID_GRACE_DAYS ? (
              <span className="good-text">Yağmacı koruması {RAID_GRACE_DAYS - state.day + 1} gece</span>
            ) : (
              <span className={defense.repelSuccessPct >= 75 ? 'good-text' : defense.repelSuccessPct >= 50 ? 'warn-text' : 'bad-text'}>
                Baskın %{defense.raidChancePct}, savunma %{defense.repelSuccessPct}
              </span>
            )}
          </p>
        </div>
      </div>

      <ul className="crew-list">
        {crew.map((c) => (
          <CrewRow
            key={c.id}
            state={state}
            c={c}
            dispatch={dispatch}
            selected={selectedCharId === c.id}
            onOpen={() => {
              onSelectChar?.(c.id);
              setOpenId(c.id);
            }}
            onPickTarget={onPickTarget}
            onOpenRaids={onOpenRaids}
          />
        ))}
      </ul>

      {drawer.mounted && open && (
        <div className={`drawer-backdrop ${drawer.closing ? 'is-closing' : ''}`} onClick={() => setOpenId(null)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={open.name} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="drawer-close" onClick={() => setOpenId(null)} aria-label="Kapat">
              ✕
            </button>
            <CharacterCard
              state={state}
              c={state.characters.find((x) => x.id === open.id) ?? open}
              dispatch={dispatch}
              highlighted={false}
            />
          </aside>
        </div>
      )}
    </section>
  );
}
