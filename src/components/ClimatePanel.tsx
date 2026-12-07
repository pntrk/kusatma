import {
  CLIMATE,
  HEATER_MODE_HINTS,
  HEATER_MODE_LABELS,
  TEMP_BAND_HINTS,
  TEMP_BAND_LABELS,
  formatTemp,
  heatStock,
  meltSnowBlocker,
  meltSnowCost,
  roomClimate,
  sleepersTonight,
  snowDepth,
  type GameState,
  type HeaterMode,
} from '@kusatma/rules';
import type { Dispatch } from '../store';

const MODES: HeaterMode[] = ['off', 'save', 'warm'];

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(n * 10) / 10)}`;

/**
 * Bodrumun ısısı: bu geceki oda sıcaklığının dökümü, soba ayarı ve kar eritme.
 * Sığınak ekranında ve soba/yalıtım yuvasının panelinde gösterilir.
 */
export function ClimatePanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const room = roomClimate(state);
  const R = CLIMATE.room;
  const people = Math.min(R.maxCrowd, sleepersTonight(state.characters));
  const insulation = state.structures.insulation ?? 0;
  const groundSnow = snowDepth(state, state.day - 1);
  const fuel = heatStock(state.inventory);
  const parts: { label: string; value: number }[] = [
    { label: 'Toprak', value: R.base },
    { label: `Dış hava (${formatTemp(room.outdoor)})`, value: room.outdoor * R.outdoorShare },
    { label: people > 0 ? `${people} kişi içeride` : 'İçeride kimse yok', value: people * R.perPerson },
  ];
  if (insulation > 0) parts.push({ label: `Yalıtım ×${insulation}`, value: insulation * R.insulationWarmth });
  if (room.burn > 0) parts.push({ label: `Soba (${room.burn} odun değeri)`, value: room.burn * room.perFuel });

  return (
    <section className={`climate card band-${room.band}`} data-testid="climate-panel" aria-label="Oda sıcaklığı">
      <header className="climate-head">
        <div className="climate-temp">
          <span className="climate-label">Bu gece bodrum</span>
          <strong>{formatTemp(room.temp)}</strong>
          <span className={`chip climate-band ${room.band}`}>{TEMP_BAND_LABELS[room.band]}</span>
        </div>
        <p className="climate-hint">{TEMP_BAND_HINTS[room.band]}</p>
      </header>

      <ul className="climate-parts" aria-label="Sıcaklık dökümü">
        {parts.map((p) => (
          <li key={p.label}>
            <span>{p.label}</span>
            <span className={`mono ${p.value >= 0 ? 'up' : 'down'}`}>{signed(p.value)}°</span>
          </li>
        ))}
      </ul>

      {room.hasHeater ? (
        <div className="climate-row">
          <span className="climate-label">Soba</span>
          <div className="seg" role="radiogroup" aria-label="Soba ayarı">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={room.mode === m}
                className={`seg-btn ${room.mode === m ? 'on' : ''}`}
                title={HEATER_MODE_HINTS[m]}
                onClick={() => dispatch({ type: 'setHeaterMode', mode: m })}
              >
                {HEATER_MODE_LABELS[m]}
              </button>
            ))}
          </div>
          <span className={`small ${room.short ? 'bad-text' : 'muted'}`}>
            {room.need === 0
              ? 'Bu gece yakmaz'
              : `${room.need} odun değeri yakar · elde ${fuel}${room.short ? ' (yetmiyor)' : ''}`}
          </span>
        </div>
      ) : (
        <p className="sp-tip">Soba yok: Atölyede kurulabilir. Yalıtım keçesi ve kalabalık da odayı ısıtır.</p>
      )}

      {groundSnow >= CLIMATE.melt.minSnow && (
        <div className="climate-row">
          <span className="climate-label">Kapının önünde {groundSnow} cm kar</span>
          <div className="climate-melt">
            {[false, true].map((boil) => {
              const blocker = meltSnowBlocker(state, boil);
              return (
                <button
                  key={String(boil)}
                  type="button"
                  className={`small ${blocker ? '' : 'primary'}`}
                  disabled={!!blocker}
                  title={
                    blocker ??
                    (boil
                      ? 'Kar küllü ve kirli: kaynatınca içilebilir temiz su olur.'
                      : 'Eriyen kar kirli sudur; filtreden geçirmek ya da kaynatmak gerekir.')
                  }
                  onClick={() => dispatch({ type: 'meltSnow', boil })}
                >
                  {boil
                    ? `Erit ve kaynat · ${meltSnowCost(true)} yakıt → ${CLIMATE.melt.water} temiz su`
                    : `Kar erit · ${meltSnowCost(false)} yakıt → ${CLIMATE.melt.water} kirli su`}
                </button>
              );
            })}
          </div>
          <span className="small muted">
            Bugün {state.snowMeltedToday ?? 0}/{CLIMATE.melt.perDay}
          </span>
        </div>
      )}
    </section>
  );
}
