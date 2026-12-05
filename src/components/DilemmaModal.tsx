import { ITEMS, LOCATIONS, count, type GameState, type ItemId } from '@kusatma/rules';
import { LOCATION_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';

export function DilemmaModal({
  state,
  dispatch,
  closing,
}: {
  state: GameState;
  dispatch: Dispatch;
  closing?: boolean;
}) {
  const dilemma = state.pendingDilemma;
  if (!dilemma) return null;

  const locDef = LOCATIONS[dilemma.locationId];

  return (
    <div
      className={`overlay dilemma-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dilemma-title"
    >
      <div className="card gameover dilemma-modal">
        <div className="gameover-banner">
          <img src={LOCATION_IMAGES[dilemma.locationId]} alt={locDef.name} />
          <div className="gameover-banner-shade" />
          <div className="gameover-title">
            <span className="mono small">
              GECE KEŞFİ İKİLEMİ · {locDef.name.toUpperCase()} · KEŞİFÇİ: {dilemma.charName.toUpperCase()}
            </span>
            <h2 id="dilemma-title">{dilemma.title}</h2>
          </div>
        </div>

        <div className="gameover-body">
          <p className="dilemma-desc">{dilemma.description}</p>

          <div className="dilemma-choices">
            {dilemma.choices.map((ch, i) => {
              const costEntries = Object.entries(ch.costItems ?? {}) as [ItemId, number][];
              const rewardEntries = Object.entries(ch.rewardItems ?? {}) as [ItemId, number][];
              const missingCost = costEntries.some(([id, need]) => count(state.inventory, id) < need);

              return (
                <button
                  key={ch.id}
                  type="button"
                  className="dilemma-choice-btn"
                  style={{ ['--i' as string]: i }}
                  disabled={missingCost || closing}
                  onClick={() => dispatch({ type: 'resolveDilemma', choiceId: ch.id })}
                >
                  <div className="dilemma-choice-head">
                    <strong>{ch.label}</strong>
                    <span className="mono small muted">
                      Sicil: {ch.moralDelta >= 0 ? `+${ch.moralDelta}` : ch.moralDelta} · Moral:{' '}
                      {ch.moraleDelta >= 0 ? `+${ch.moraleDelta}` : ch.moraleDelta}
                    </span>
                  </div>

                  <div className="dilemma-items-row">
                    {costEntries.map(([id, qty]) => (
                      <span key={id} className="small bad-text inline-icon">
                        <ItemThumb item={id} size={24} /> −{qty} {ITEMS[id].name}
                      </span>
                    ))}
                    {rewardEntries.map(([id, qty]) => (
                      <span key={id} className="small good-text inline-icon">
                        <ItemThumb item={id} size={24} /> +{qty} {ITEMS[id].name}
                      </span>
                    ))}
                    {ch.healthDelta && (
                      <span className="small bad-text mono">Sağlık: {ch.healthDelta}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
