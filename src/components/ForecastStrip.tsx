import {
  activeWinterWave,
  computeForecastStrip,
  computeSingleSuggestion,
  formatTemp,
  getSeasonPhase,
  getWinterProfile,
  type CausalChainItem,
  type GameState,
} from '@kusatma/rules';
import { useState } from 'react';
import type { Screen } from '../alerts';

const SCREEN_MAP: Record<'morning' | 'shelter' | 'night', Screen> = {
  morning: 'command',
  shelter: 'shelter',
  night: 'city',
};

/**
 * Her kötü sonucun ve durumun yanında açılabilen "Neden?" zincir rozeti.
 * Örn: "Mehmet hasta ← Ev 4°C ← Soba kurulu değil" + Çözüm önerisi.
 */
export function WhyChainBadge({
  chain,
  onNavigate,
  compact = false,
}: {
  chain: CausalChainItem;
  onNavigate?: (screen: Screen) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`why-chain-wrap ${open ? 'is-open' : ''} ${compact ? 'is-compact' : ''}`}>
      <button
        type="button"
        className={`why-chain-trigger tone-${chain.tone}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        title="Neden-sonuç zincirini ve çözümü gör"
      >
        <span>Neden?</span>
      </button>

      {open && (
        <div
          className={`why-chain-popover tone-${chain.tone}`}
          role="dialog"
          aria-label={`${chain.headline} neden-sonuç zinciri`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="why-chain-pop-head">
            <strong>{chain.headline}</strong>
            <button
              type="button"
              className="why-chain-close"
              onClick={() => setOpen(false)}
              aria-label="Kapat"
            >
              ✕
            </button>
          </div>
          <div className="why-chain-steps" aria-label="Neden zinciri">
            {chain.chain.map((step, i) => (
              <span key={i} className="why-chain-step">
                {i > 0 && (
                  <span className="why-chain-arrow" aria-hidden="true">
                    ←
                  </span>
                )}
                <span className="why-chain-text">{step}</span>
              </span>
            ))}
          </div>
          <p className="why-chain-remedy">
            <strong>Çözüm:</strong> {chain.remedy}
          </p>
          {onNavigate && chain.targetScreen && (
            <button
              type="button"
              className="small primary why-chain-go"
              onClick={() => {
                setOpen(false);
                onNavigate(SCREEN_MAP[chain.targetScreen!]);
              }}
            >
              İlgili Ekrana Git →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Üst barda yer alan 7 Günlük Öngörü Şeridi + Tek Öneri Kartı:
 * - "Yakıt X gün yeter · Erzak Y gün yeter · Bu gece ev Z°C · Enerji W gün"
 * - 3 veya 7 günlük hava/kış evresi ufku (Telsiz/Gazeteci varsa 7 gün açık)
 * - Aynı anda en fazla 1 adet, tek tıkla "Geç" denilebilen stratejik öneri kartı
 */
export function ForecastStrip({
  state,
  onNavigate,
}: {
  state: GameState;
  onNavigate?: (screen: Screen) => void;
}) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const strip = computeForecastStrip(state);
  const phase = getSeasonPhase(state, state.day);
  const profile = getWinterProfile(state);
  const wave = activeWinterWave(state, state.day);
  const rawSuggestion = computeSingleSuggestion(state);
  const suggestion = rawSuggestion && !dismissedIds.includes(rawSuggestion.id) ? rawSuggestion : null;

  const fuelTone =
    strip.fuelDaysLeft <= 1 ? 'bad' : strip.fuelDaysLeft <= 3 ? 'warn' : 'good';

  const provTone =
    strip.provisionsDaysLeft <= 1 ? 'bad' : strip.provisionsDaysLeft <= 3 ? 'warn' : 'good';

  const tempTone =
    strip.expectedRoomTemp <= 0
      ? 'bad'
      : strip.expectedRoomTemp <= 7
        ? 'warn'
        : 'good';

  const powerTone =
    state.powerStorage <= 0 || strip.powerDaysLeft <= 1
      ? 'bad'
      : strip.powerDaysLeft <= 3
        ? 'warn'
        : 'good';

  return (
    <section className="forecast-strip-bar" aria-label="7 günlük öngörü şeridi" data-testid="forecast-strip">
      <div className="forecast-strip-main">
        {/* Sol: Mevsim Evresi & Kış Profili */}
        <div className="forecast-phase-pill" title={`${phase.description} · ${profile.severityLabel}`}>
          <span className="forecast-phase-kicker">
            MEVSİM EVRESİ · {strip.daysToNextPhase}G → {strip.nextPhaseName.toUpperCase()}
          </span>
          <strong className="forecast-phase-name">{phase.name}</strong>
          <span className="forecast-phase-sub">
            {profile.severityLabel}
            {wave ? ` · ⚠ ${wave.title}` : ''}
          </span>
        </div>

        {/* Orta: 4 Temel Öngörü Göstergesi (Yakıt, Erzak, Ev Sıcaklığı, Enerji) */}
        <div className="forecast-runway-group" role="list" aria-label="Kaynak ve ısı öngörüsü">
          <div className={`forecast-runway-item tone-${fuelTone}`} role="listitem">
            <span className="forecast-runway-label">Yakıt Ufku</span>
            <strong className="forecast-runway-val tabular-nums">
              {strip.fuelDaysLeft === 0
                ? 'Yakıt bitti (0g)'
                : strip.fuelDaysLeft >= 30
                  ? '30+ gün yeter'
                  : `${strip.fuelDaysLeft} gün yeter`}
            </strong>
          </div>

          <div className={`forecast-runway-item tone-${provTone}`} role="listitem">
            <span className="forecast-runway-label">Erzak Ufku</span>
            <strong className="forecast-runway-val tabular-nums">
              {strip.provisionsDaysLeft === 0
                ? 'Erzak tükendi!'
                : strip.provisionsDaysLeft >= 30
                  ? '30+ gün yeter'
                  : `${strip.provisionsDaysLeft} gün yeter`}
            </strong>
          </div>

          <div className={`forecast-runway-item tone-${tempTone}`} role="listitem">
            <span className="forecast-runway-label">Bu Gece Ev</span>
            <strong className="forecast-runway-val tabular-nums">
              {formatTemp(strip.expectedRoomTemp)}
            </strong>
          </div>

          <div className={`forecast-runway-item tone-${powerTone}`} role="listitem">
            <span className="forecast-runway-label">Akü Ufku</span>
            <strong className="forecast-runway-val tabular-nums">
              {state.powerStorage <= 0
                ? 'Akü boş (0 Ah)'
                : strip.powerDaysLeft >= 30
                  ? `Dengeli (${state.powerStorage} Ah)`
                  : `${strip.powerDaysLeft} gün yeter`}
            </strong>
          </div>
        </div>

        {/* Sağ: 3 / 7 Günlük Hava & Sıcaklık Zaman Çizgisi */}
        <div
          className="forecast-days-timeline"
          aria-label={`${strip.horizonDays} günlük hava tahmini`}
          title={
            strip.horizonDays >= 7
              ? `${strip.extendedBy === 'journalist' ? 'Gazeteci' : 'Telsiz istasyonu'} sayesinde 7 günlük tam meteoroloji ufku açık.`
              : 'Varsayılan tahmin ufku 3 gündür. Telsizi çalıştırarak veya ekibe Gazeteci katarak 7 günü görebilirsin.'
          }
        >
          {strip.days.map((d) =>
            !d.locked ? (
              <div
                key={d.day}
                className={`forecast-day-cell ${d.day === state.day ? 'is-today' : ''} ${
                  d.temp <= -10 ? 'is-extreme-cold' : d.temp <= 0 ? 'is-freezing' : ''
                }`}
                title={`Gün ${d.day} (${d.phaseName}): ${d.weatherLabel}, dış hava ${formatTemp(d.temp)}, güneş %${d.solarPct}${
                  d.waveTitle ? ` · ⚠ ${d.waveTitle}` : ''
                }`}
              >
                <span className="forecast-day-num">{d.day === state.day ? 'Bugün' : `G${d.day}`}</span>
                <span className="forecast-day-icon" aria-hidden="true">
                  {d.weatherIcon}
                </span>
                <strong className="forecast-day-temp tabular-nums">{formatTemp(d.temp)}</strong>
              </div>
            ) : (
              <div
                key={d.day}
                className="forecast-day-cell is-locked"
                title="Telsiz istasyonu aktif olduğunda veya ekipte Gazeteci bulunduğunda 7 günlük hava tahmini açılır."
              >
                <span className="forecast-day-num">G{d.day}</span>
                <span className="forecast-day-lock" aria-hidden="true">
                  📡?
                </span>
              </div>
            ),
          )}
        </div>
      </div>

      {/* Tek Öneri Kartı (Aynı anda en fazla 1 öneri, tek tıkla "Geç") */}
      {suggestion && (
        <div className="forecast-suggestion-banner tone-warn" role="status">
          <div className="forecast-suggestion-body">
            <span className="forecast-suggestion-kicker">STRATEJİK ÖNERİ</span>
            <span>{suggestion.text}</span>
          </div>
          <div className="forecast-suggestion-actions">
            {onNavigate && suggestion.screen && (
              <button
                type="button"
                className="small primary"
                onClick={() => onNavigate(SCREEN_MAP[suggestion.screen!])}
              >
                {suggestion.actionLabel ?? 'İlgilen'} →
              </button>
            )}
            <button
              type="button"
              className="small"
              onClick={() => setDismissedIds((prev) => [...prev, suggestion.id])}
              title="Bu öneriyi kapat"
            >
              Geç
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
