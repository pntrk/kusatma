import {
  ARCHETYPES,
  LOCATIONS,
  RAID_GRACE_DAYS,
  activeCharacters,
  isBroken,
  simulateNightDefense,
  type Character,
  type GameState,
} from '@kusatma/rules';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES } from '../art';
import { usePresence, useLatest } from '../fx';
import { defaultWeapon, rankTargets, suggestTarget } from '../plan';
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
];

const NIGHT_TASKS: { value: NightKind; label: string }[] = [
  { value: 'sleep', label: 'Uyu' },
  { value: 'guard', label: 'Nöbet' },
  { value: 'scavenge', label: 'Keşif' },
];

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
}: {
  state: GameState;
  c: Character;
  dispatch: Dispatch;
  onOpen: () => void;
  onPickTarget: () => void;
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
  ].filter(Boolean) as string[];

  return (
    <li className="crew-row">
      <button type="button" className={`crew-id ${mood}`} onClick={onOpen} title="Ayrıntılar, ekipman ve tayın">
        <span className="crew-portrait">
          <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
        </span>
        <span className="crew-name">
          <strong>{c.name}</strong>
          <span>{ARCHETYPES[c.archetype].name}</span>
          {conditions.length > 0 && <em>{conditions.join(' · ')}</em>}
        </span>
      </button>

      <div className="crew-needs">
        {NEEDS.map((n) => (
          <MiniBar key={n.key} label={n.label} value={c[n.key]} invert={n.invert} />
        ))}
      </div>

      <div className="crew-orders">
        <div className="seg" role="group" aria-label={`${c.name} gündüz görevi`}>
          <span className="seg-label">
            <StatIcon kind="day" size={13} />
          </span>
          {DAY_TASKS.map((t) => (
            <button
              key={t.value}
              type="button"
              className={c.orders.day.kind === t.value ? 'on' : ''}
              disabled={!!t.needs && (state.structures[t.needs] ?? 0) === 0}
              onClick={() => dispatch({ type: 'setDayTask', charId: c.id, task: { kind: t.value } })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label={`${c.name} gece görevi`}>
          <span className="seg-label">
            <StatIcon kind="night" size={13} />
          </span>
          {NIGHT_TASKS.map((t) => (
            <button
              key={t.value}
              type="button"
              className={nightKind === t.value ? 'on' : ''}
              disabled={t.value === 'scavenge' && broken}
              onClick={() => setNight(t.value)}
            >
              {t.label}
            </button>
          ))}
          {night.kind === 'scavenge' && (
            <TargetPicker state={state} c={c} dispatch={dispatch} onOpenMap={onPickTarget} />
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
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const night = c.orders.night;
  const narrow = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 760px)').matches;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (night.kind !== 'scavenge') return null;
  const options = open ? rankTargets(state, c) : [];
  const best = options[0]?.id;
  const pop = (
        <div className="tp-pop" ref={popRef} role="listbox" aria-label={`${c.name} keşif hedefi`}>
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
        → {LOCATIONS[night.locationId].name} <span aria-hidden="true">▾</span>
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
  openRequest,
  onPickTarget,
  onAutoPlan,
}: {
  state: GameState;
  dispatch: Dispatch;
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
  const scouts = crew.filter((c) => c.orders.night.kind === 'scavenge');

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
        <h2>Ekip</h2>
        {onAutoPlan && (
          <button type="button" className="small crew-autoplan" onClick={onAutoPlan} title="Kısayol: P">
            ✦ Önerilen plan
          </button>
        )}
        <p className="crew-night">
          <StatIcon kind="night" size={14} />
          {scouts.length > 0
            ? scouts
                .map((c) => (c.orders.night.kind === 'scavenge' ? `${c.name.split(' ')[0]} → ${LOCATIONS[c.orders.night.locationId].name}` : ''))
                .join(' · ')
            : 'Bu gece keşfe çıkan yok'}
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

      <ul className="crew-list">
        {crew.map((c) => (
          <CrewRow
            key={c.id}
            state={state}
            c={c}
            dispatch={dispatch}
            onOpen={() => setOpenId(c.id)}
            onPickTarget={onPickTarget}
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
