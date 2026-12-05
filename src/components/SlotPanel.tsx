import { ARCHETYPE_PORTRAITS, STRUCTURE_IMAGES } from '../art';
import {
  STRUCTURES,
  activeCharacters,
  craftBlocker,
  type DayTask,
  type GameState,
  type StructureId,
} from '@kusatma/rules';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { structureSlotInfo } from '../plan';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';

const TASK_VERB: Record<DayTask['kind'], string> = {
  craft: 'Atölyede çalışanlar',
  garden: 'Bahçede çalışanlar',
  radio: 'Telsizi dinleyenler',
  rest: 'Dinlenenler',
  treat: 'Revirdekiler',
};

const TASK_HINT: Record<DayTask['kind'], string> = {
  craft: 'Atölyedekiler kuyruktaki işleri ilerletir.',
  garden: 'Bahçıvan her gün sebze toplar.',
  radio: 'Telsizci sisli bölgeleri ve haberleri yakalar.',
  rest: 'Dinlenen yorgunluk atar, yatak iyileşmeyi hızlandırır.',
  treat: 'Revirdekiler yaralıları tedavi eder.',
};

function daysText(d: number | null): string {
  if (d === null) return 'atölyede kimse yok';
  return d === 1 ? 'yarın biter' : `~${d} gün`;
}

/**
 * Sığınak kesitinde bir yuvaya tıklanınca yanında açılan panel:
 * durum, malzemeler, tek tıkla inşa, görevli atama ve açtığı tarifler.
 */
export function SlotPanel({
  state,
  id,
  side,
  closing,
  dispatch,
  onClose,
  onOpenWorkshop,
}: {
  state: GameState;
  id: StructureId;
  side: 'left' | 'right';
  closing?: boolean;
  dispatch: Dispatch;
  onClose: () => void;
  onOpenWorkshop: () => void;
}) {
  const def = STRUCTURES[id];
  const info = structureSlotInfo(state, id);
  const crew = activeCharacters(state);

  const ref = useRef<HTMLElement>(null);
  const sheet = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 640px)').matches;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // Panel ve yuvalar dışında bir yere tıklanınca kapan (geri al düğmesi hariç).
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || ref.current?.contains(t)) return;
      if (t.closest('.shelter-2d-hotspot, .tb-undo, .modal, .overlay')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [onClose]);

  const status =
    info.built >= info.max
      ? { tone: 'good', text: info.max > 1 ? `Tamamı kurulu (${info.built}/${info.max})` : 'Kurulu' }
      : info.built > 0
        ? { tone: 'good', text: `Kurulu ${info.built}/${info.max}` }
        : info.queued.length > 0
          ? { tone: 'warn', text: 'Yapılıyor' }
          : { tone: 'neutral', text: 'Kurulu değil' };

  const missing = info.inputs.filter((i) => i.have < i.need);

  const panel = (
    <aside
      ref={ref}
      className={`slot-panel side-${side} ${sheet ? 'sp-sheet' : ''} ${info.built > 0 ? 'is-built' : 'is-empty'} ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-label={def.name}
    >
      <header className="sp-head">
        <div className={`sp-art ${info.built > 0 ? '' : 'dim'}`}>
          <img src={STRUCTURE_IMAGES[id]} alt="" draggable={false} />
        </div>
        <div className="sp-title">
          <strong>{def.name}</strong>
          <div className="sp-chips">
            <span className={`chip ${status.tone}`}>{status.text}</span>
            {def.powerDelta ? (
              <span className={`chip ${def.powerDelta > 0 ? 'good' : 'neutral'}`}>
                ⚡ {def.powerDelta > 0 ? `+${def.powerDelta}` : def.powerDelta}/gün
              </span>
            ) : null}
          </div>
        </div>
        <button type="button" className="sp-close" onClick={onClose} aria-label="Kapat" title="Kapat (Esc)">
          ×
        </button>
      </header>

      <p className="sp-desc">{def.description}</p>

      {info.queued.length > 0 && (
        <section className="sp-block">
          <h5>Yapım sürüyor</h5>
          {info.queued.map((q) => (
            <div key={q.index} className="sp-progress">
              <div className="meter-bar">
                <div className="meter-fill ok" style={{ width: `${Math.max(6, q.pct)}%` }} />
              </div>
              <span className="mono small">
                %{q.pct} · {daysText(q.daysLeft)}
              </span>
              <button
                type="button"
                className="small"
                onClick={() => dispatch({ type: 'cancelCraft', index: q.index })}
                title="Malzemeler depoya geri döner"
              >
                İptal
              </button>
            </div>
          ))}
        </section>
      )}

      {info.recipe && info.canBuildMore && (
        <section className="sp-block">
          <h5>{info.built > 0 ? 'Bir tane daha kur' : 'Kurmak için'}</h5>
          <ul className="sp-inputs">
            {info.inputs.map((i) => (
              <li key={i.item} className={i.have >= i.need ? 'ok' : 'short'}>
                <ItemThumb item={i.item} size={30} />
                <span className="sp-in-name">{i.name}</span>
                <span className="mono">
                  {i.have}/{i.need}
                </span>
              </li>
            ))}
          </ul>
          <div className="sp-build-row">
            <button
              type="button"
              className={`sp-build ${info.blocker ? '' : 'primary'}`}
              disabled={!!info.blocker}
              onClick={() => info.recipe && dispatch({ type: 'enqueueCraft', recipeId: info.recipe.id })}
            >
              {info.blocker
                ? missing.length > 1
                  ? `${missing.length} malzeme eksik`
                  : info.blocker
                : `${def.isAppliance ? 'Tasarla' : 'İnşa et'} · ${info.recipe.work} iş`}
            </button>
            {!info.blocker && <span className="muted small">{daysText(info.etaDays)}</span>}
          </div>
          {missing.length > 0 && (
            <p className="sp-tip">Eksikleri şehirde keşifte bulabilir ya da pazardan alabilirsin.</p>
          )}
        </section>
      )}

      {info.linkedTask && info.built > 0 && (
        <section className="sp-block">
          <h5>{TASK_VERB[info.linkedTask]}</h5>
          <div className="sp-crew">
            {crew.map((c) => {
              const on = c.orders.day.kind === info.linkedTask;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`sp-crew-btn ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  title={on ? `${c.name} burada. Dinlenmeye almak için tıkla.` : `${c.name} buraya ata`}
                  onClick={() =>
                    dispatch({
                      type: 'setDayTask',
                      charId: c.id,
                      task: { kind: on && info.linkedTask !== 'rest' ? 'rest' : info.linkedTask! },
                    })
                  }
                >
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" draggable={false} />
                  <span>{c.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
          <p className="sp-tip">{TASK_HINT[info.linkedTask]}</p>
        </section>
      )}

      {info.unlocks.length > 0 && (
        <section className="sp-block">
          <h5>{info.built > 0 ? 'Burada üretilebilir' : 'Kurulunca açılır'}</h5>
          <ul className="sp-recipes">
            {info.unlocks.slice(0, 4).map((r) => {
              const blocker = craftBlocker(state, r.id);
              return (
                <li key={r.id}>
                  {r.output.kind === 'item' ? (
                    <ItemThumb item={r.output.item} size={28} qty={r.output.qty} dimmed={!!blocker} />
                  ) : (
                    <img className="sp-mini" src={STRUCTURE_IMAGES[r.output.structure]} alt="" />
                  )}
                  <span className="sp-in-name">{r.name}</span>
                  {info.built > 0 && (
                    <button
                      type="button"
                      className={`small ${blocker ? '' : 'primary'}`}
                      disabled={!!blocker}
                      title={blocker ?? `${r.work} iş puanı`}
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                    >
                      {blocker ? 'Eksik' : 'Üret'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="sp-foot">
        <button type="button" className="small" onClick={onOpenWorkshop}>
          Atölyede aç →
        </button>
      </footer>
    </aside>
  );
  return sheet ? createPortal(panel, document.body) : panel;
}
