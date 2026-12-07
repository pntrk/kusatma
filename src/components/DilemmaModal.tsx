import { ECHO_SCENES, ITEMS, LOCATIONS, count, isWinter, type GameState, type ItemId } from '@kusatma/rules';
import { HUB_IMAGES, LOCATION_IMAGES } from '../art';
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

  const atHome = dilemma.locationId === 'home';
  const placeName = atHome ? 'Sığınağın kapısı' : LOCATIONS[dilemma.locationId as keyof typeof LOCATIONS].name;
  const image = atHome
    ? isWinter(state)
      ? HUB_IMAGES.shelterWinter
      : HUB_IMAGES.shelter
    : LOCATION_IMAGES[dilemma.locationId as keyof typeof LOCATION_IMAGES];
  const isEcho = !!dilemma.templateId && !!ECHO_SCENES[dilemma.templateId];
  const recallMemory = isEcho
    ? (state.memories ?? []).find((m) => m.echoScene === dilemma.templateId && m.returnedDay !== undefined && !m.outcome)
    : undefined;
  const kicker = isEcho
    ? `GERİ DÖNEN SONUÇ · ${placeName.toUpperCase()}`
    : atHome
      ? `GECE KAPIDA · NÖBETTE: ${dilemma.charName.toUpperCase()}`
      : `GECE KEŞFİ İKİLEMİ · ${placeName.toUpperCase()} · KEŞİFÇİ: ${dilemma.charName.toUpperCase()}`;

  return (
    <div
      className={`overlay dilemma-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dilemma-title"
    >
      <div className={`card gameover dilemma-modal ${isEcho ? 'is-echo' : ''}`}>
        <div className="gameover-banner">
          <img src={image} alt={placeName} />
          <div className="gameover-banner-shade" />
          <div className="gameover-title">
            <span className="mono small">{kicker}</span>
            <h2 id="dilemma-title">{dilemma.title}</h2>
          </div>
        </div>

        <div className="gameover-body">
          {dilemma.recall && (
            <div className="dilemma-recall">
              <span className="mono small">
                {recallMemory ? `${recallMemory.day}. GÜN` : 'GEÇMİŞTE'} · HATIRLA
              </span>
              <p>{dilemma.recall}</p>
            </div>
          )}
          <p className="dilemma-desc">{dilemma.description}</p>

          <div className="dilemma-choices">
            {dilemma.choices.map((ch, i) => {
              const costEntries = Object.entries(ch.costItems ?? {}) as [ItemId, number][];
              const rewardEntries = Object.entries(ch.rewardItems ?? {}) as [ItemId, number][];
              const takeEntries = (Object.entries(ch.takeItems ?? {}) as [ItemId, number][]).filter(
                ([id]) => count(state.inventory, id) > 0,
              );
              const remembered = !!(ch.memory || ch.echo);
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

                  {remembered && (
                    <span className="dilemma-remembered" title="Bu karar unutulmayacak; bir gün karşına çıkabilir.">
                      ↻ Bu karar hatırlanacak
                    </span>
                  )}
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
                    {takeEntries.map(([id, qty]) => (
                      <span key={`t_${id}`} className="small bad-text inline-icon">
                        <ItemThumb item={id} size={24} /> −{Math.min(qty, count(state.inventory, id))} {ITEMS[id].name}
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
