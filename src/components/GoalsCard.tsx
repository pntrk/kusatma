import { ITEMS, goalScore, goalViews, type GameState } from '@kusatma/rules';
import type { Screen } from '../alerts';
import { goalContention, goalNextStep } from '../goalsUi';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';

const SCREEN_LABEL: Record<Screen, string> = {
  command: 'Sabah',
  shelter: 'Sığınağa git',
  workshop: 'Atölyeye git',
  city: 'Haritada ara',
};

function deadlineText(daysLeft: number): string {
  if (daysLeft <= 0) return 'son gün bugün';
  if (daysLeft === 1) return 'yarın son gün';
  return `${daysLeft} gün kaldı`;
}

/**
 * Sezon hedefleri: kuşatmanın yol haritası. Her açık hedefte bir sonraki somut adım, eksik
 * malzeme ve nereden bulunacağı yazar; tek tuşla ilgili ekrana ya da kuyruğa.
 */
export function GoalsCard({
  state,
  dispatch,
  onNavigate,
}: {
  state: GameState;
  dispatch: Dispatch;
  onNavigate: (s: Screen) => void;
}) {
  const views = goalViews(state).sort((a, b) => {
    const rank = (v: (typeof views)[number]) => (v.status === 'active' ? 0 : v.status === 'done' ? 1 : 2);
    return rank(a) - rank(b) || a.deadline - b.deadline;
  });
  const done = views.filter((v) => v.status === 'done').length;
  const contention = goalContention(state);

  return (
    <section className="card goals-card" aria-label="Sezon hedefleri">
      <header className="goals-head">
        <div>
          <h3>Sezon hedefleri</h3>
          <p className="small muted">Son güne kadar tamamlanan her hedef sezon puanına eklenir.</p>
        </div>
        <span className="goals-score mono">
          {done}/{views.length} · +{goalScore(state)} puan
        </span>
      </header>
      {contention.length > 0 && (
        <div className="goals-contention" role="note">
          <strong className="small">Ortak malzeme hepsine yetmiyor: sırayı sen seç.</strong>
          {contention.map((c) => (
            <span key={c.item} className="goals-contention-row small">
              <ItemThumb item={c.item} size={20} />
              {ITEMS[c.item].name} {c.have}/{c.need}: {c.goals.join(', ')}
            </span>
          ))}
        </div>
      )}
      <ul className="goals-list">
        {views.map((v) => {
          const step = v.status === 'active' ? goalNextStep(state, v.goal.id) : null;
          const urgent = v.status === 'active' && v.daysLeft <= 3;
          return (
            <li key={v.goal.id} className={`goal is-${v.status} ${urgent ? 'is-urgent' : ''}`}>
              <div className="goal-top">
                <span className="goal-mark" aria-hidden="true">
                  {v.status === 'done' ? '✓' : v.status === 'failed' ? '✕' : '◯'}
                </span>
                <strong title={v.goal.why}>{v.goal.title}</strong>
                <span className="goal-reward mono">+{v.goal.reward}</span>
                <span className="goal-when small">
                  {v.status === 'done'
                    ? `${v.doneDay}. günde tamamlandı`
                    : v.status === 'failed'
                      ? `${v.deadline}. gün geçti`
                      : `${v.deadline}. güne kadar · ${deadlineText(v.daysLeft)}`}
                </span>
              </div>
              {v.status === 'active' && (
                <>
                  <span className="goal-bar" aria-hidden="true">
                    <i style={{ width: `${Math.round(v.progress * 100)}%` }} />
                  </span>
                  {step && (
                    <div className="goal-step">
                      <span className="small">{step.text}</span>
                      {step.shortages.length > 0 && (
                        <span className="goal-needs">
                          {step.shortages.map((sh) => (
                            <span key={sh.item} className="goal-need" title={sh.source ? `Bulunur: ${sh.source}` : undefined}>
                              <ItemThumb item={sh.item} size={22} />
                              <span>
                                {sh.missing} {ITEMS[sh.item].name}
                                {sh.source && <em> · {sh.source}</em>}
                              </span>
                            </span>
                          ))}
                        </span>
                      )}
                      <div className="goal-actions">
                        {step.readyRecipe ? (
                          <button
                            type="button"
                            className="small primary"
                            onClick={() => dispatch({ type: 'enqueueCraft', recipeId: step.readyRecipe! })}
                          >
                            Kuyruğa ekle
                          </button>
                        ) : null}
                        <button type="button" className="small" onClick={() => onNavigate(step.screen)}>
                          {SCREEN_LABEL[step.screen]} →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
