import { setFigureMode, useFigureMode } from '../figure3d/settings';
import {
  WEATHER_ICONS,
  WEATHER_LABELS,
  activeCharacters,
  activeWinterWave,
  count,
  difficultyProfile,
  forecastHorizon,
  formatTemp,
  getSeasonPhase,
  heatStock,
  isWinter,
  outdoorTemp,
  roomClimate,
  snowDepth,
  strategicResourceRates,
  weatherOn,
  type GameState,
} from '@kusatma/rules';
import { useEffect, useRef, useState } from 'react';
import type { Alert, Screen } from '../alerts';
import { musicEnabled, setMusicEnabled } from '../music';
import { setSoundEnabled, soundEnabled } from '../sound';
import { StatIcon } from './icons';

const SCREENS: { id: Screen; num: string; label: string }[] = [
  { id: 'command', num: '1', label: 'Sabah' },
  { id: 'shelter', num: '2', label: 'Sığınak' },
  { id: 'city', num: '3', label: 'Gece' },
];

export function TopBar({
  state,
  previous,
  alerts,
  screen,
  scouts,
  onEndTurn,
  onGo,
  canUndo,
  onUndo,
  onOpenInventory,
  onOpenTrade,
  onOpenRadio,
  onOpenJournal,
  onOpenHelp,
  onOpenLobby,
  onOpenNewGame,
  showGuideButton,
  onShowGuide,
  endTurnLabel = 'Geceyi Başlat',
  endTurnDisabled = false,
}: {
  state: GameState;
  previous?: GameState | null;
  alerts: Alert[];
  screen: Screen;
  scouts: number;
  onEndTurn: () => void;
  onGo: (s: Screen) => void;
  canUndo: boolean;
  onUndo: () => void;
  onOpenInventory: () => void;
  onOpenTrade: () => void;
  onOpenRadio: () => void;
  onOpenJournal: () => void;
  onOpenHelp: () => void;
  onOpenLobby?: () => void;
  onOpenNewGame?: () => void;
  showGuideButton?: boolean;
  onShowGuide?: () => void;
  endTurnLabel?: string;
  endTurnDisabled?: boolean;
}) {
  const [soundOn, setSoundOn] = useState(soundEnabled);
  const [musicOn, setMusicOn] = useState(musicEnabled);
  const figureMode = useFigureMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const [forecastOpen, setForecastOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const forecastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen && !forecastOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (forecastOpen && forecastRef.current && !forecastRef.current.contains(e.target as Node)) setForecastOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setForecastOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, forecastOpen]);

  const active = activeCharacters(state);
  const rates = strategicResourceRates(state);
  const room = roomClimate(state);
  const winter = isWinter(state);
  const weather = weatherOn(state, state.day);
  const snow = snowDepth(state, state.day);
  const diff = difficultyProfile(state);
  const phase = getSeasonPhase(state, state.day);
  const horizon = forecastHorizon(state);

  const waterTotal = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  const fuel = heatStock(state.inventory);
  const medsTotal =
    count(state.inventory, 'meds') +
    count(state.inventory, 'antibiotics') +
    count(state.inventory, 'bandage') +
    count(state.inventory, 'sterileKit');
  const hasSickOrWounded = active.some((c) => c.wound > 0 || c.illness > 0 || c.specialCondition !== 'none');

  const foodTone = rates.totalFood === 0 ? 'bad' : rates.foodDaysRemaining <= 2 ? 'warn' : '';
  const waterTone = waterTotal === 0 ? 'bad' : waterTotal <= active.length ? 'warn' : '';
  const fuelTone = fuel === 0 && room.need > 0 ? 'bad' : fuel < room.need * 2 && room.need > 0 ? 'warn' : '';
  const medsTone = medsTotal === 0 && hasSickOrWounded ? 'bad' : medsTotal <= 1 && hasSickOrWounded ? 'warn' : '';
  const powerTone = state.powerStorage <= 6 ? 'warn' : '';

  const prevRates = previous ? strategicResourceRates(previous) : null;
  const foodDelta = prevRates ? rates.totalFood - prevRates.totalFood : 0;

  const waterDays = active.length > 0 ? Math.floor(waterTotal / Math.max(1, active.length * 0.6)) : 99;
  const fuelDays = room.need > 0 ? Math.floor(fuel / room.need) : 99;
  const daysToWinter = state.winterStart - state.day;

  // En acil 1 uyarı (yalnız bad veya warn ise üst çubuk altında ince şerit)
  const topAlert = alerts.find((a) => a.tone === 'bad' || a.tone === 'warn') ?? null;

  const hasScreenAlert = (id: Screen): boolean => {
    if (id === 'command') return Boolean(state.pendingDilemma || state.pendingNewcomer);
    if (id === 'shelter') return alerts.some((a) => a.tone === 'bad' && (a.screen === 'shelter' || a.screen === 'workshop'));
    if (id === 'city') return alerts.some((a) => a.tone === 'bad' && a.screen === 'city');
    return false;
  };

  const forecastDays = forecastOpen
    ? Array.from({ length: horizon.days }, (_, i) => {
        const d = state.day + i;
        if (d > state.seasonLength) return null;
        const w = weatherOn(state, d);
        const wave = activeWinterWave(state, d);
        return {
          day: d,
          weather: w,
          temp: outdoorTemp(state, d),
          snowCm: snowDepth(state, d),
          severe: Boolean(wave) || w === 'snow',
          waveTitle: wave?.title ?? null,
        };
      }).filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  return (
    <header className={`tb-slim ${winter ? 'is-winter' : ''}`}>
      <div className="tb-slim-row">
        {/* SOL: Marka · Gün · Zorluk · Hava/Tahmin Açılır Tetikleyici */}
        <div className="tb-slim-left">
          <span className="tb-slim-brand">KUŞATMA</span>
          <span className="tb-sep" aria-hidden="true">·</span>
          <span className="tb-slim-day mono">
            <strong>{state.day}</strong>/{state.seasonLength}
          </span>
          <span className="tb-sep" aria-hidden="true">·</span>
          <span className={`tb-slim-diff ${diff.id === 'hardcore' ? 'is-hardcore' : ''}`} title={diff.summary}>
            {diff.shortLabel}
          </span>
          <span className="tb-sep" aria-hidden="true">·</span>

          <div className="tb-forecast-wrap" ref={forecastRef}>
            <button
              type="button"
              className={`tb-weather-btn ${forecastOpen ? 'is-open' : ''} ${room.band === 'freezing' || room.band === 'veryCold' ? 'is-cold' : ''}`}
              aria-expanded={forecastOpen}
              onClick={() => setForecastOpen((v) => !v)}
              title="Hava tahmini ve kış takvimi"
            >
              <span aria-hidden="true">{WEATHER_ICONS[weather]}</span>
              <span className="mono">{formatTemp(room.outdoor)}</span>
              {snow > 0 && <span className="tb-snow-mini mono">· {snow}cm</span>}
              <span className="tb-caret" aria-hidden="true">{forecastOpen ? '▴' : '▾'}</span>
            </button>

            {forecastOpen && (
              <div className="tb-forecast-popover" role="region" aria-label="Hava Tahmini ve Kış Takvimi">
                <div className="tb-fp-head">
                  <div>
                    <strong>{phase.name}</strong>
                    <span className="small muted"> · {WEATHER_LABELS[weather]} · Bodrum {formatTemp(room.temp)}</span>
                  </div>
                  <span className="small muted mono">
                    Kış {state.winterStart}–{state.winterEnd}. gün
                  </span>
                </div>

                <div className="tb-fp-runway">
                  <span>Yiyecek: <strong className="mono">{rates.foodDaysRemaining >= 99 ? '∞' : `${rates.foodDaysRemaining}g`}</strong></span>
                  <span className="tb-sep">·</span>
                  <span>Su: <strong className="mono">{waterDays >= 99 ? '∞' : `${waterDays}g`}</strong></span>
                  <span className="tb-sep">·</span>
                  <span>Yakıt: <strong className="mono">{fuelDays >= 99 ? '∞' : `${fuelDays}g`}</strong></span>
                  <span className="tb-sep">·</span>
                  <span>İlaç: <strong className="mono">{medsTotal}</strong></span>
                </div>

                <div className="tb-fp-grid">
                  {forecastDays.map((f) => (
                    <div
                      key={f.day}
                      className={`tb-fp-day ${f.day === state.day ? 'is-today' : ''} ${f.severe ? 'is-severe' : ''}`}
                      title={f.waveTitle ?? `${f.day}. gün: ${WEATHER_LABELS[f.weather]}`}
                    >
                      <span className="mono tb-fp-d">G{f.day}</span>
                      <span aria-hidden="true">{WEATHER_ICONS[f.weather]}</span>
                      <span className="mono">{formatTemp(f.temp)}</span>
                      {f.snowCm > 0 && <span className="tb-fp-snow mono">{f.snowCm}cm</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ORTA: 3 Odaklı Ana Ekran */}
        <nav className="tb-slim-nav" aria-label="Ana ekranlar">
          {SCREENS.map((s) => {
            const activeTab = screen === s.id || (screen === 'workshop' && s.id === 'shelter');
            const alertDot = hasScreenAlert(s.id);
            return (
              <button
                key={s.id}
                type="button"
                data-screen={s.id}
                className={`tb-slim-tab ${activeTab ? 'is-active' : ''}`}
                aria-current={activeTab ? 'page' : undefined}
                onClick={() => onGo(s.id)}
              >
                <span className="tb-tab-num mono">{s.num}</span>
                <span>{s.label}</span>
                {s.id === 'city' && scouts > 0 && <span className="tb-tab-meta mono">({scouts})</span>}
                {alertDot && <span className="tb-tab-flag" aria-label="Kritik uyarı" />}
              </button>
            );
          })}
        </nav>

        {/* SAĞ: Sıfır-Hap Tipografik 5 Kaynak + Kompakt Araçlar Menüsü + Geceyi Başlat */}
        <div className="tb-slim-right">
          <button
            type="button"
            className="tb-res-strip"
            onClick={onOpenInventory}
            title="Depo ve ekipmanı aç (E)"
          >
            <span className={`tb-res-item ${foodTone}`} title={`Yiyecek: ${rates.totalFood} (${rates.foodDaysRemaining} gün)`}>
              <StatIcon kind="hunger" size={13} />
              <strong className="mono">{rates.totalFood}</strong>
              {foodDelta !== 0 && <em className={`tb-delta ${foodDelta > 0 ? 'up' : 'down'}`}>{foodDelta > 0 ? `+${foodDelta}` : foodDelta}</em>}
            </span>
            <span className="tb-sep" aria-hidden="true">·</span>
            <span className={`tb-res-item ${waterTone}`} title={`Su: ${waterTotal} birim (${waterDays >= 99 ? 'bol' : `~${waterDays} gün`})`}>
              <StatIcon kind="thirst" size={13} />
              <strong className="mono">{waterTotal}</strong>
            </span>
            <span className="tb-sep" aria-hidden="true">·</span>
            <span className={`tb-res-item ${fuelTone}`} title={`Yakıt (odun değeri): ${fuel}${room.need > 0 ? ` (${fuelDays} gece)` : ''}`}>
              <StatIcon kind="warm" size={13} />
              <strong className="mono">{fuel}</strong>
            </span>
            <span className="tb-sep" aria-hidden="true">·</span>
            <span className={`tb-res-item ${medsTone}`} title={`Tıbbi malzeme: ${medsTotal}`}>
              <StatIcon kind="health" size={13} />
              <strong className="mono">{medsTotal}</strong>
            </span>
            <span className="tb-sep" aria-hidden="true">·</span>
            <span className={`tb-res-item ${powerTone}`} title={`Akü enerjisi: ${state.powerStorage} Ah`}>
              <StatIcon kind="power" size={13} />
              <strong className="mono">{state.powerStorage}</strong>
            </span>
            {!winter && daysToWinter > 0 && daysToWinter <= 10 && (
              <>
                <span className="tb-sep" aria-hidden="true">·</span>
                <span
                  className={`tb-res-item ${daysToWinter <= 3 ? 'warn' : ''}`}
                  title={`Kışa ${daysToWinter} gün kaldı: yakıt, ısınma ve kapalı yollar için hazırlan`}
                >
                  ❄ <strong className="mono">{daysToWinter}g</strong>
                </span>
              </>
            )}
          </button>

          <div className="tb-tools-wrap" ref={menuRef}>
            <button
              type="button"
              className={`tb-tools-btn ${menuOpen ? 'is-open' : ''}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              title="Araçlar, ticaret, telsiz ve ayarlar"
            >
              ⋯
            </button>
            {menuOpen && (
              <div className="tb-tools-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenTrade(); }}>
                  <span>Kara Borsa &amp; Takas</span>
                  <kbd>T</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenRadio(); }}>
                  <span>Telsiz &amp; Diplomasi</span>
                  <kbd>R</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenInventory(); }}>
                  <span>Depo &amp; Envanter</span>
                  <kbd>E</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenJournal(); }}>
                  <span>Günlük &amp; Raporlar</span>
                  <kbd>G</kbd>
                </button>
                {onOpenLobby && (
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenLobby(); }}>
                    <span>Şehir Lobisi</span>
                    <span className="muted small">Online</span>
                  </button>
                )}
                <div className="tb-menu-divider" />
                {canUndo && (
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onUndo(); }}>
                    <span>Son Emri Geri Al</span>
                    <kbd>U</kbd>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const next = !soundOn;
                    setSoundEnabled(next);
                    setSoundOn(next);
                  }}
                >
                  <span>{soundOn ? 'Ses Efektlerini Kapat' : 'Ses Efektlerini Aç'}</span>
                  <span className="muted small">{soundOn ? 'Açık' : 'Kapalı'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  title="3B: gerçek zamanlı eklemli insan modelleri. 2B: eski çizim figürler (zayıf cihazlar için)."
                  onClick={() => setFigureMode(figureMode === '3d' ? '2d' : '3d')}
                >
                  <span>{figureMode === '3d' ? 'Figürleri 2B Çiz' : 'Figürleri 3B Çiz'}</span>
                  <span className="muted small">{figureMode === '3d' ? '3B' : '2B'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const next = !musicOn;
                    setMusicEnabled(next);
                    setMusicOn(next);
                  }}
                >
                  <span>{musicOn ? 'Müziği Kapat' : 'Müziği Aç'}</span>
                  <span className="muted small">{musicOn ? 'Açık' : 'Kapalı'}</span>
                </button>
                {showGuideButton && onShowGuide && (
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onShowGuide(); }}>
                    <span>Rehberi Göster</span>
                    <span className="muted small">?</span>
                  </button>
                )}
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenHelp(); }}>
                  <span>Klavye Kısayolları</span>
                  <kbd>?</kbd>
                </button>
                {onOpenNewGame && (
                  <>
                    <div className="tb-menu-divider" />
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenNewGame(); }}>
                      <span>Yeni Oyun / Zorluk Seç</span>
                      <span className="muted small">↻</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="primary tb-end-btn"
            data-guide="end-turn"
            disabled={!!state.gameOver || endTurnDisabled}
            onClick={onEndTurn}
          >
            <StatIcon kind="night" size={14} />
            <span>{endTurnLabel}</span>
          </button>
        </div>
      </div>

      {/* Yalnız kritik uyarı varsa tek ince satır */}
      {topAlert && (
        <div
          className={`tb-alert-line tone-${topAlert.tone}`}
          role="status"
          onClick={() => topAlert.screen && onGo(topAlert.screen === 'workshop' ? 'shelter' : topAlert.screen)}
        >
          <span className="tb-alert-text">{topAlert.text}</span>
          {alerts.length > 1 && <span className="tb-alert-more mono">+{alerts.length - 1}</span>}
        </div>
      )}
    </header>
  );
}
