import {
  activeCharacters,
  count,
  isBroken,
  isSolarClearedToday,
  isSolarSnowCovered,
  kitchenBlocker,
  previewDayTaskImpact,
  raidTargetName,
  simulateNightDefense,
  strategicResourceRates,
  type Character,
  type DayTask,
  type GameState,
  type RationPolicy,
} from '@kusatma/rules';
import { useState, type DragEvent } from 'react';
import { ARCHETYPE_PORTRAITS } from '../art';
import { planChecks } from '../planChecks';
import { defaultWeapon, expectedWork, suggestTarget } from '../plan';
import type { Dispatch } from '../store';
import { TargetPicker } from './CrewBoard';

type DayKind = DayTask['kind'];
type NightKind = 'sleep' | 'guard' | 'scavenge';
type Drop = { col: 'day'; kind: DayKind } | { col: 'night'; kind: NightKind };

const DAY_ZONES: { kind: DayKind; icon: string; label: string; needs?: 'garden' | 'radio' | 'solarPanel' }[] = [
  { kind: 'craft', icon: '⚒', label: 'Atölye' },
  { kind: 'water', icon: '💧', label: 'Su taşı' },
  { kind: 'cook', icon: '🍲', label: 'Mutfak' },
  { kind: 'treat', icon: '🩹', label: 'Revir' },
  { kind: 'garden', icon: '🌱', label: 'Bahçe', needs: 'garden' },
  { kind: 'radio', icon: '📡', label: 'Telsiz', needs: 'radio' },
  { kind: 'clearPanels', icon: '❄', label: 'Kar temizle', needs: 'solarPanel' },
  { kind: 'rest', icon: '🛏', label: 'Dinlen' },
];

const NIGHT_ZONES: { kind: NightKind; icon: string; label: string }[] = [
  { kind: 'scavenge', icon: '🎒', label: 'Yağma / keşif' },
  { kind: 'guard', icon: '🛡', label: 'Nöbet' },
  { kind: 'sleep', icon: '🌙', label: 'Uyu' },
];

const RATION_OPTIONS: { id: RationPolicy; label: string; hint: string }[] = [
  { id: 'generous', label: 'Bol', hint: 'Hızlı moral ve toparlanma, yüksek erzak tüketimi' },
  { id: 'measured', label: 'Ölçülü', hint: 'Dengeli standart porsiyon' },
  { id: 'strict', label: 'Kısıntı', hint: 'Az erzak harcar ama moral düşer, yorgunluk artar' },
];

function dayBlocker(state: GameState, kind: DayKind): string | null {
  if (kind === 'cook') return kitchenBlocker(state);
  return null;
}

const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];

function condition(c: Character): { cls: string; text: string } | null {
  if (c.wound > 0) return { cls: 'bad', text: c.wound === 2 ? 'Ağır yaralı' : 'Yaralı' };
  if (c.illness > 0) return { cls: 'bad', text: c.illness === 2 ? 'Ağır hasta' : 'Hasta' };
  if (isBroken(c)) return { cls: 'bad', text: 'Morali çöktü' };
  if (c.fatigue >= 70) return { cls: 'warn', text: 'Bitkin' };
  if (c.hunger >= 60 || c.thirst >= 60) return { cls: 'warn', text: 'Aç ya da susuz' };
  return null;
}

/**
 * Plan tahtası: bir turun bütün görev kararları tek yerde.
 * Kişi kartını bir görev kutusuna sürükle ya da önce kişiye, sonra kutuya dokun.
 * Her kişi bir gündüz ve bir gece kutusunda görünür.
 */
export function PlanBoard({
  state,
  dispatch,
  onAutoPlan,
  onOpenMap,
  onOpenRaids,
  onOpenChar,
}: {
  state: GameState;
  dispatch: Dispatch;
  onAutoPlan?: () => void;
  onOpenMap: () => void;
  onOpenRaids?: () => void;
  onOpenChar?: (id: string) => void;
}) {
  const crew = activeCharacters(state);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  /** Kimse seçili değilken dokunulan görev: kutuda "Kim yapsın?" seçicisi açılır. */
  const [pickZone, setPickZone] = useState<string | null>(null);
  const focus = crew.find((c) => c.id === (dragId ?? selected)) ?? null;

  const defense = simulateNightDefense(state);
  const rates = strategicResourceRates(state);
  const checks = planChecks(state);
  const water = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  const hurt = crew.filter((c) => c.wound > 0 || c.illness > 0).length;
  const work = expectedWork(state);
  const solarUrgent =
    (state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state);
  const ration: RationPolicy = state.rationPolicy ?? 'measured';

  const nightBlocker = (c: Character | null, kind: NightKind): string | null =>
    kind === 'scavenge' && c && isBroken(c) ? `${firstName(c)} morali çökmüşken dışarı çıkamaz.` : null;

  const assign = (charId: string, drop: Drop) => {
    const c = crew.find((x) => x.id === charId);
    if (!c) return;
    if (drop.col === 'day') {
      if (dayBlocker(state, drop.kind) || c.orders.day.kind === drop.kind) return;
      if (drop.kind === 'clearPanels') dispatch({ type: 'clearSolarPanels', charId });
      else dispatch({ type: 'setDayTask', charId, task: { kind: drop.kind } });
      return;
    }
    if (nightBlocker(c, drop.kind)) return;
    const cur = c.orders.night;
    if (drop.kind === 'scavenge') {
      if (cur.kind === 'scavenge') return;
      const taken = crew.flatMap((o) => (o.orders.night.kind === 'scavenge' ? [o.orders.night.locationId] : []));
      dispatch({
        type: 'setNightTask',
        charId,
        task: {
          kind: 'scavenge',
          locationId: suggestTarget(state, c, taken) ?? 'apartment',
          stance: 'cautious',
          weapon: defaultWeapon(state, c),
        },
      });
    } else if (cur.kind !== drop.kind) {
      dispatch({ type: 'setNightTask', charId, task: { kind: drop.kind } });
    }
  };

  const zoneProps = (key: string, drop: Drop, blocked: boolean) => ({
    className: `pb-zone ${hover === key ? 'is-hover' : ''} ${blocked ? 'is-blocked' : ''} ${
      focus && !blocked ? 'is-target' : ''
    }`,
    onDragOver: (e: DragEvent) => {
      if (blocked) return;
      e.preventDefault();
      setHover(key);
    },
    onDragLeave: () => setHover((h) => (h === key ? null : h)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData('text/plain') || dragId;
      if (id) assign(id, drop);
      setHover(null);
      setDragId(null);
    },
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      if (blocked) return;
      if (selected) {
        assign(selected, drop);
        setSelected(null);
        setPickZone(null);
      } else {
        setPickZone((z) => (z === key ? null : key));
      }
    },
  });

  /** Görev kutusunda açılan kişi seçici: o görevde olmayanlar listelenir. */
  const picker = (key: string, drop: Drop, here: Character[]) => {
    if (pickZone !== key) return null;
    const others = crew.filter((c) => !here.some((h) => h.id === c.id));
    return (
      <div className="pb-picker" onClick={(e) => e.stopPropagation()}>
        <span className="small muted">Kim yapsın?</span>
        {others.length === 0 ? (
          <span className="small muted">Herkes zaten burada.</span>
        ) : (
          others.map((c) => {
            const blocked = drop.col === 'night' && !!nightBlocker(c, drop.kind);
            return (
              <button
                key={c.id}
                type="button"
                className="pb-pick"
                disabled={blocked}
                title={blocked ? (nightBlocker(c, drop.kind as NightKind) ?? '') : `${c.name} buraya`}
                onClick={() => {
                  assign(c.id, drop);
                  setPickZone(null);
                }}
              >
                <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                {firstName(c)}
              </button>
            );
          })
        )}
      </div>
    );
  };

  const chip = (c: Character) => {
    const cond = condition(c);
    return (
      <span
        key={c.id}
        role="button"
        tabIndex={0}
        draggable
        className={`pb-chip ${focus?.id === c.id ? 'is-focus' : ''} ${cond ? `has-${cond.cls}` : ''}`}
        title={`${c.name}${cond ? ` · ${cond.text}` : ''} — sürükle ya da seç, sonra bir göreve dokun. Çift tıkla: ayrıntılar`}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', c.id);
          e.dataTransfer.effectAllowed = 'move';
          setDragId(c.id);
        }}
        onDragEnd={() => {
          setDragId(null);
          setHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelected((s) => (s === c.id ? null : c.id));
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onOpenChar?.(c.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelected((s) => (s === c.id ? null : c.id));
          }
        }}
      >
        <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
        <span>{firstName(c)}</span>
        {cond && <i className={`pb-dot ${cond.cls}`} aria-label={cond.text} />}
      </span>
    );
  };

  const dayNote = (kind: DayKind): string => {
    switch (kind) {
      case 'craft':
        return state.craftQueue.length === 0
          ? 'Kuyruk boş'
          : `${state.craftQueue.length} iş sırada · yarın +${work} iş puanı`;
      case 'water':
        return `Stok ${water} birim`;
      case 'treat':
        return hurt > 0 ? `${hurt} kişi bakım bekliyor` : 'Yaralı ya da hasta yok';
      case 'clearPanels':
        return solarUrgent ? 'Paneller karla kaplı' : 'Panel bakımı';
      case 'rest':
        return 'Yorgunluk düşer';
      default:
        return '';
    }
  };

  const nightNote = (kind: NightKind): string => {
    if (kind === 'guard') return `Savunma %${defense.repelSuccessPct} · baskın ihtimali %${defense.raidChancePct}`;
    if (kind === 'scavenge') return `Yiyecek ${rates.foodDaysRemaining >= 99 ? '∞' : `${rates.foodDaysRemaining} gün`} yeter`;
    return 'Dinlenir, sığınağı kalabalık gösterir';
  };

  const raiders = crew.filter((c) => c.orders.night.kind === 'raidPlayer');
  const outsideCount = crew.filter((c) => c.orders.night.kind === 'scavenge').length + raiders.length;
  const warnCount = checks.filter((c) => c.tone === 'warn').length;

  return (
    <section
      className="card plan-board"
      aria-label="Plan tahtası"
      onClick={() => {
        setSelected(null);
        setPickZone(null);
      }}
    >
      <header className="pb-head">
        <div>
          <h3>Plan tahtası</h3>
          <p className="small muted">
            {focus
              ? `${firstName(focus)} seçili: bir görev kutusuna dokun.`
              : 'Bir göreve dokun ve kimin yapacağını seç; ya da kişiyi göreve sürükle.'}
          </p>
        </div>
        <div className="pb-head-right" onClick={(e) => e.stopPropagation()}>
          <span className="pb-sum small mono">
            {outsideCount} dışarıda · {defense.guardCount} nöbette
          </span>
          {onAutoPlan && (
            <button type="button" className="small" onClick={onAutoPlan} title="Kısayol: P">
              Önerilen plan
            </button>
          )}
        </div>
      </header>

      <div className="pb-cols">
        <div className="pb-col" aria-label="Gündüz görevleri">
          <h4>Gündüz</h4>
          <div className="pb-zones">
            {DAY_ZONES.filter((z) => !z.needs || (state.structures[z.needs] ?? 0) > 0).map((z) => {
              const blocker = dayBlocker(state, z.kind);
              const people = crew.filter((c) => c.orders.day.kind === z.kind);
              const tip = blocker ?? (focus ? previewDayTaskImpact(state, focus, z.kind) : dayNote(z.kind));
              return (
                <div
                  key={z.kind}
                  {...zoneProps(`day-${z.kind}`, { col: 'day', kind: z.kind }, !!blocker)}
                  title={tip}
                  data-urgent={z.kind === 'clearPanels' && solarUrgent ? '' : undefined}
                >
                  <div className="pb-zone-top">
                    <strong>
                      <span aria-hidden="true">{z.icon}</span> {z.label}
                    </strong>
                    <em className="small muted">{blocker ?? dayNote(z.kind)}</em>
                  </div>
                  <div className="pb-chips">{people.map(chip)}</div>
                  {picker(`day-${z.kind}`, { col: 'day', kind: z.kind }, people)}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pb-col" aria-label="Gece görevleri">
          <h4>Gece</h4>
          <div className="pb-zones">
            {NIGHT_ZONES.map((z) => {
              const blocker = nightBlocker(focus, z.kind);
              const people = crew.filter((c) => c.orders.night.kind === z.kind);
              return (
                <div key={z.kind} {...zoneProps(`night-${z.kind}`, { col: 'night', kind: z.kind }, !!blocker)} title={blocker ?? nightNote(z.kind)}>
                  <div className="pb-zone-top">
                    <strong>
                      <span aria-hidden="true">{z.icon}</span> {z.label}
                    </strong>
                    <em className="small muted">{blocker ?? nightNote(z.kind)}</em>
                  </div>
                  {z.kind === 'scavenge' ? (
                    <div className="pb-scouts">
                      {people.map((c) => (
                        <div key={c.id} className="pb-scout" onClick={(e) => e.stopPropagation()}>
                          {chip(c)}
                          <TargetPicker state={state} c={c} dispatch={dispatch} onOpenMap={onOpenMap} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="pb-chips">{people.map(chip)}</div>
                  )}
                  {picker(`night-${z.kind}`, { col: 'night', kind: z.kind }, people)}
                </div>
              );
            })}
            {(raiders.length > 0 || (onOpenRaids && (state.sharedCity?.targets?.length ?? 0) > 0)) && (
              <div className="pb-zone is-raid" onClick={(e) => e.stopPropagation()}>
                <div className="pb-zone-top">
                  <strong>
                    <span aria-hidden="true">🗡</span> Baskın / gözetleme
                  </strong>
                  {onOpenRaids && (
                    <button type="button" className="small" onClick={onOpenRaids}>
                      Baskın planla →
                    </button>
                  )}
                </div>
                <div className="pb-scouts">
                  {raiders.map((c) => {
                    const n = c.orders.night;
                    return (
                      <div key={c.id} className="pb-scout">
                        {chip(c)}
                        {n.kind === 'raidPlayer' && (
                          <span className="small muted">
                            → {raidTargetName(state, n.targetPlayerId) ?? 'bir sığınak'} ({n.mode === 'scout' ? 'gözetleme' : 'baskın'})
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="pb-foot" onClick={(e) => e.stopPropagation()}>
        <div className="pb-ration">
          <span className="small muted">Tayın</span>
          <div className="segmented">
            {RATION_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                title={o.hint}
                className={ration === o.id ? 'active' : ''}
                onClick={() => dispatch({ type: 'setRationPolicy', policy: o.id })}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className={`pb-checks ${warnCount > 0 ? 'has-warn' : ''}`} aria-live="polite">
          <strong className="small">
            {checks.length === 0 ? 'Plan kontrolü: sorun yok' : `Plan kontrolü: ${warnCount} uyarı, ${checks.length - warnCount} öneri`}
          </strong>
          {checks.length > 0 && (
            <ul>
              {checks.map((c) => (
                <li key={c.id} className={`tone-${c.tone}`}>
                  {c.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </footer>
    </section>
  );
}
