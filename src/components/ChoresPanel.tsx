import { CHORES, CHORE_INFO, chorePlan, choreOrder, isDirty, type ChoreId, type GameState } from '@kusatma/rules';
import type { Dispatch } from '../store';

/**
 * Ev işleri sırası: gündüz evde kalanların emeği sınırlı, işler yukarıdan aşağı yapılır.
 * Oyuncu sırayı değiştirir ya da bir işi kapatır; emek yetmeyen iş o gün yapılmaz.
 */
export function ChoresPanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const plan = chorePlan(state);
  const order = choreOrder(state);
  const grime = state.grime ?? 0;
  const workers = state.characters.filter((c) => c.status === 'active' && c.orders.day.kind === 'chores').length;

  const set = (next: ChoreId[]) => dispatch({ type: 'setChoreOrder', order: next });
  const move = (id: ChoreId, dir: -1 | 1) => {
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    set(next);
  };
  const toggle = (id: ChoreId, on: boolean) => set(on ? order.filter((x) => x !== id) : [...order, id]);

  return (
    <section className="card chores-panel" aria-label="Ev işleri sırası">
      <header className="chores-head">
        <h3>Ev işleri</h3>
        <span className={`chores-labor ${plan.used < plan.rows.filter((r) => r.on && r.needed).reduce((s, r) => s + r.cost, 0) ? 'short' : ''}`}>
          Emek {plan.used}/{plan.labor}
        </span>
        {grime > 0 && (
          <span className={`chores-grime ${isDirty(state) ? 'bad' : 'warn'}`} title={CHORE_INFO.clean.desc}>
            {isDirty(state) ? `Oda pis (${grime} gün)` : `Kir ${grime}/${CHORES.grime.dirtyFrom}`}
          </span>
        )}
      </header>
      <p className="chores-hint small muted">
        İşler yukarıdan aşağı yapılır. Ev işlerine verilen biri {CHORES.labor.worker} emek, gündüz dinlenen biri {CHORES.labor.resting} emek verir
        {workers === 0 ? '; şu an ev işlerinde kimse yok.' : '.'}
      </p>
      <ol className="chores-list">
        {plan.rows.map((r, idx) => {
          const status = !r.on ? 'off' : !r.needed ? 'idle' : r.done ? 'done' : 'short';
          const label = { off: 'Kapalı', idle: 'Gerek yok', done: 'Yapılacak', short: 'Emek yetmiyor' }[status];
          return (
            <li key={r.id} className={`chore-row ${status}`} title={CHORE_INFO[r.id].desc}>
              <span className="chore-rank mono">{r.on ? idx + 1 : '–'}</span>
              <span className="chore-name">
                <strong>{r.name}</strong>
                <small>{r.why}</small>
              </span>
              <span className="chore-cost mono" aria-label={`${r.cost} emek`}>
                {r.cost}
              </span>
              <span className={`chore-status ${status}`}>{label}</span>
              <span className="chore-ctrl">
                {r.on && (
                  <>
                    <button type="button" className="tiny" disabled={idx === 0} onClick={() => move(r.id, -1)} aria-label={`${r.name} yukarı`}>
                      ▲
                    </button>
                    <button
                      type="button"
                      className="tiny"
                      disabled={idx === order.length - 1}
                      onClick={() => move(r.id, 1)}
                      aria-label={`${r.name} aşağı`}
                    >
                      ▼
                    </button>
                  </>
                )}
                <button type="button" className="tiny" onClick={() => toggle(r.id, r.on)} aria-pressed={r.on}>
                  {r.on ? 'Kapat' : 'Aç'}
                </button>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
