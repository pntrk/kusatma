import {
  CLIMATE,
  HEATER_MODE_HINTS,
  HEATER_MODE_LABELS,
  ITEMS,
  POWER,
  RECIPES,
  TEMP_BAND_HINTS,
  TEMP_BAND_LABELS,
  WEATHER_ICONS,
  WEATHER_LABELS,
  activeCharacters,
  activeWinterWave,
  count,
  craftBlocker,
  dailyPowerBalance,
  formatTemp,
  getSeasonPhase,
  getWinterProfile,
  heatStock,
  isSolarClearedToday,
  isSolarSnowCovered,
  meltSnowBlocker,
  meltSnowCost,
  powerCapacity,
  previewHeaterImpact,
  roomClimate,
  sleepersTonight,
  snowDepth,
  solarFactor,
  weatherOn,
  type GameState,
  type HeaterMode,
  type PowerSwitchId,
} from '@kusatma/rules';
import { useState } from 'react';
import type { Dispatch } from '../store';
import { ItemIcon } from './icons';

const MODES: HeaterMode[] = ['off', 'save', 'warm'];

const DEVICE_ORDER: PowerSwitchId[] = [
  'nightLights',
  'trapAlarm',
  'floodlight',
  'airPurifier',
  'cooler',
  'radio',
];

const DEVICE_CATEGORY_LABEL: Record<PowerSwitchId, string> = {
  nightLights: 'Aydınlatma',
  trapAlarm: 'Güvenlik',
  floodlight: 'Güvenlik',
  airPurifier: 'Isıtma & Hava',
  cooler: 'Su & Erzak',
  radio: 'Telsiz',
};

const DEVICE_RECIPE_ID: Partial<Record<PowerSwitchId, string>> = {
  trapAlarm: 'build_trapAlarm',
  floodlight: 'build_floodlight',
  airPurifier: 'build_airPurifier',
  cooler: 'build_cooler',
  radio: 'build_radio',
};

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(n * 10) / 10)}`;

/**
 * Birleşik Kış, Isı & Enerji Paneli (WinterPanel):
 * ClimatePanel ve PowerPanel'i tek stratejik omurgada birleştirir:
 * - Bu geceki ev/dış sıcaklık, kış evresi, 3/7 gün yakıt ufku
 * - Soba modu (Kapalı / İdareli / Sıcak) ve anlık etki önizlemesi
 * - Güneş paneli kar temizleme (%25 → %50 verim) ve kapı önü kar eritme
 * - Elektrik üretimi (güneş/jeneratör/dinamo), akü durumu ve 4 ana hat şalterleri
 */
export function WinterPanel({
  state,
  dispatch,
  compact = false,
}: {
  state: GameState;
  dispatch: Dispatch;
  compact?: boolean;
}) {
  const [hoveredMode, setHoveredMode] = useState<HeaterMode | null>(null);
  const room = roomClimate(state);
  const R = CLIMATE.room;
  const people = Math.min(R.maxCrowd, sleepersTonight(state.characters));
  const insulation = state.structures.insulation ?? 0;
  const groundSnow = Math.max(snowDepth(state, state.day), snowDepth(state, state.day - 1));
  const fuel = heatStock(state.inventory);
  const woodCount = count(state.inventory, 'wood');
  const charcoalCount = count(state.inventory, 'charcoal');
  const fuelCanCount = count(state.inventory, 'fuel');

  const phase = getSeasonPhase(state, state.day);
  const profile = getWinterProfile(state);
  const wave = activeWinterWave(state, state.day);

  const cap = powerCapacity(state);
  const pBal = dailyPowerBalance(state);
  const today = weatherOn(state, state.day);
  const sFactorPct = Math.round(solarFactor(state) * 100);
  const snowCovered = isSolarSnowCovered(state);
  const snowCleared = isSolarClearedToday(state);
  const hasSolar = (state.structures.solarPanel ?? 0) > 0;
  const nextMorningAh = Math.max(0, Math.min(cap, state.powerStorage + pBal.net));
  const batteryCount = count(state.inventory, 'battery');
  const powerbankCount = count(state.inventory, 'powerbank');
  const fillPct = cap > 0 ? Math.round((state.powerStorage / cap) * 100) : 0;

  const isBlackout = state.powerStorage <= 0;
  const batteryTone =
    isBlackout || (nextMorningAh <= 0 && pBal.consumed > 0)
      ? 'bad'
      : state.powerStorage <= 12 || pBal.net < 0
        ? 'warn'
        : 'good';

  const parts: { label: string; value: number }[] = [
    { label: 'Toprak tabanı', value: R.base },
    { label: `Dış hava (${formatTemp(room.outdoor)})`, value: room.outdoor * R.outdoorShare },
    { label: people > 0 ? `${people} kişi içeride` : 'İçeride kimse yok', value: people * R.perPerson },
  ];
  if (insulation > 0) parts.push({ label: `Yalıtım ×${insulation}`, value: insulation * R.insulationWarmth });
  if (room.burn > 0) parts.push({ label: `Soba (${room.burn} odun değeri)`, value: room.burn * room.perFuel });

  const previewMode = hoveredMode ?? room.mode;
  const heaterPreview = previewHeaterImpact(state, previewMode);
  const heaterBlocker = craftBlocker(state, 'build_heater');
  const insulationBlocker = craftBlocker(state, 'build_insulation');

  const crew = activeCharacters(state);
  const availableSnowCleaner = crew.find((c) => c.orders.day.kind !== 'clearPanels');

  const setAllSwitches = (enabled: boolean, essentialOnly = false) => {
    for (const id of DEVICE_ORDER) {
      const target = essentialOnly ? id === 'nightLights' || id === 'trapAlarm' : enabled;
      if (pBal.devices[id].switchOn !== target) {
        dispatch({ type: 'setPowerSwitch', device: id, enabled: target });
      }
    }
  };

  return (
    <section
      className={`winter-unified-panel card ${compact ? 'compact' : ''} band-${room.band} tone-${batteryTone}`}
      data-testid="winter-panel"
      aria-label="Kış, ısı ve enerji paneli"
    >
      {/* ÜST ÖZET: Mevsim Evresi, Oda Sıcaklığı, Yakıt Ufku, Akü Durumu */}
      <header className="winter-panel-header">
        <div className="winter-panel-title-block">
          <span className="winter-panel-eyebrow">
            {phase.name.toUpperCase()} · {profile.severityLabel.toUpperCase()}
            {wave ? ` · ⚠ ${wave.title.toUpperCase()}` : ''}
          </span>
          <h3>Kış, Isı &amp; Enerji Paneli</h3>
          <p className="small muted no-margin">{TEMP_BAND_HINTS[room.band]}</p>
        </div>

        <div className="winter-kpi-strip">
          <div className="winter-kpi-card" data-testid="climate-panel">
            <span className="small muted">Bu Gece Ev / Dış</span>
            <strong className="tabular-nums">
              {formatTemp(room.temp)} <small className="muted">/ {formatTemp(room.outdoor)}</small>
            </strong>
            <span className={`chip climate-band ${room.band}`}>{TEMP_BAND_LABELS[room.band]}</span>
          </div>

          <div className="winter-kpi-card">
            <span className="small muted">Yakıt Stoğu (Odun+Kömür)</span>
            <strong className={`tabular-nums ${room.short ? 'bad-text' : fuel <= 3 ? 'warn-text' : ''}`}>
              {fuel} birim
            </strong>
            <span className="small muted">
              {woodCount} odun · {charcoalCount} kömür (×2)
            </span>
          </div>

          <div className="winter-kpi-card" data-testid="power-panel">
            <span className="small muted">Akü ({state.structures.batteryBank ?? 0}/4 Grup)</span>
            <strong className={`tabular-nums ${batteryTone}-text`}>
              {state.powerStorage} / {cap} Ah
            </strong>
            <span className={`small tabular-nums ${pBal.net >= 0 ? 'good-text' : 'warn-text'}`}>
              Net {pBal.net >= 0 ? `+${pBal.net}` : pBal.net} Ah/gün (Sabah ~{nextMorningAh} Ah)
            </span>
          </div>
        </div>
      </header>

      <div className="winter-two-col">
        {/* SOL SÜTUN: ISI, SOBA MODU, KAR ERİTME VE PANEL KAR TEMİZLİĞİ */}
        <div className="winter-col-heat">
          <div className="winter-subcard">
            <div className="winter-subcard-head">
              <h4>Bodrum Isısı ve Soba Ayarı</h4>
              <span className="small muted">Yalıtım Sv.{insulation}/2</span>
            </div>

            <ul className="climate-parts" aria-label="Sıcaklık dökümü">
              {parts.map((p) => (
                <li key={p.label}>
                  <span>{p.label}</span>
                  <span className={`mono tabular-nums ${p.value >= 0 ? 'up' : 'down'}`}>{signed(p.value)}°</span>
                </li>
              ))}
            </ul>

            {room.hasHeater ? (
              <div className="winter-heater-controls">
                <div className="seg" role="radiogroup" aria-label="Soba ayarı">
                  {MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={room.mode === m}
                      className={`seg-btn ${room.mode === m ? 'on' : ''}`}
                      title={HEATER_MODE_HINTS[m]}
                      onMouseEnter={() => setHoveredMode(m)}
                      onMouseLeave={() => setHoveredMode(null)}
                      onClick={() => dispatch({ type: 'setHeaterMode', mode: m })}
                    >
                      {HEATER_MODE_LABELS[m]}
                    </button>
                  ))}
                </div>
                <div className={`winter-impact-preview tone-${room.short ? 'bad' : 'info'}`} role="status">
                  <strong>Etki Önizlemesi ({HEATER_MODE_LABELS[previewMode]}):</strong> {heaterPreview}
                </div>
              </div>
            ) : (
              <div className="winter-missing-heater">
                <p className="small warn-text no-margin">
                  Soba kurulu değil: kış gecelerinde ev soğur ve ekip hızla hastalanır.
                </p>
                <div className="row" style={{ marginTop: '0.45rem' }}>
                  <button
                    type="button"
                    className={`small ${heaterBlocker ? '' : 'primary'}`}
                    disabled={!!heaterBlocker}
                    title={heaterBlocker ?? 'Soba kurulumunu üretim kuyruğuna ekle'}
                    onClick={() => dispatch({ type: 'enqueueCraft', recipeId: 'build_heater' })}
                  >
                    + Soba Kur (Ev +6..+11°C)
                  </button>
                  {insulation < 2 && (
                    <button
                      type="button"
                      className="small"
                      disabled={!!insulationBlocker}
                      title={insulationBlocker ?? 'Duvar yalıtımını üretim kuyruğuna ekle'}
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: 'build_insulation' })}
                    >
                      + Yalıtım Keçesi (+3°C kalıcı)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* GÜNEŞ PANELİ KAR TEMİZLİĞİ & KAR ERİTME */}
          <div className="winter-subcard">
            <div className="winter-subcard-head">
              <h4>Kar Yönetimi: Panel Temizliği &amp; Su Eritme</h4>
              <span className="small muted tabular-nums">Yerde {groundSnow} cm kar</span>
            </div>

            {hasSolar && (
              <div className="winter-snow-panel-box">
                <div className="winter-snow-panel-info">
                  <strong>☀ Güneş Panelleri ({state.structures.solarPanel}/2)</strong>
                  <span className="small muted">
                    {snowCovered
                      ? snowCleared
                        ? `Bugün kar temizlendi: panel verimi %25 → %${sFactorPct} (yarı verim kurtarıldı)`
                        : `Kar ve buz panelleri kapladı: verim %${sFactorPct} seviyesine düştü!`
                      : `Paneller açık · Bugünkü verim %${sFactorPct}`}
                  </span>
                </div>
                {snowCovered && !snowCleared && (
                  <button
                    type="button"
                    className="small primary"
                    disabled={!availableSnowCleaner}
                    onClick={() =>
                      dispatch({
                        type: 'clearSolarPanels',
                        charId: availableSnowCleaner?.id,
                      })
                    }
                    title="Bir karakteri bugün çatıdaki panellerin karını kürümeye gönderir (o kişi bugün atölyede üretim yapamaz, panel verimi %50'ye çıkar)"
                  >
                    ❄ Panellerin Karını Temizle (%25 → %50)
                  </button>
                )}
                {snowCleared && <span className="chip good">Kar Temizlendi (%50 Verim)</span>}
              </div>
            )}

            {groundSnow >= CLIMATE.melt.minSnow ? (
              <div className="winter-melt-row">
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
                            ? 'Karı eritip kaynatarak doğrudan içilebilir temiz su üretir.'
                            : 'Karı eriterek ham su üretir; filtre veya ocakta arıtılabilir.')
                        }
                        onClick={() => dispatch({ type: 'meltSnow', boil })}
                      >
                        {boil
                          ? `Karı Erit & Kaynat (${meltSnowCost(true)} yakıt → +${CLIMATE.melt.water} temiz su)`
                          : `Karı Erit (${meltSnowCost(false)} yakıt → +${CLIMATE.melt.water} ham su)`}
                      </button>
                    );
                  })}
                </div>
                <span className="small muted tabular-nums">
                  Bugün eritilen: {state.snowMeltedToday ?? 0}/{CLIMATE.melt.perDay}
                </span>
              </div>
            ) : (
              <p className="small muted no-margin">
                Kapı önünde eritilecek kalınlıkta kar yok (en az {CLIMATE.melt.minSnow} cm gerekir).
              </p>
            )}
          </div>
        </div>

        {/* SAĞ SÜTUN: ELEKTRİK ÜRETİMİ, AKÜ VE 4 ANA HAT ŞALTERLERİ */}
        <div className="winter-col-power">
          <div className="winter-subcard">
            <div className="winter-subcard-head">
              <h4>Elektrik Üretimi &amp; Akü Şebekesi</h4>
              <span className="small muted tabular-nums">
                Üretim +{pBal.produced} Ah · Tüketim −{pBal.consumed} Ah
              </span>
            </div>

            <div className="power-battery-bar-wrap">
              <div
                className="power-battery-bar"
                role="progressbar"
                aria-valuenow={state.powerStorage}
                aria-valuemin={0}
                aria-valuemax={cap}
              >
                <i
                  className={`tone-${batteryTone}`}
                  style={{ width: `${Math.max(state.powerStorage > 0 ? 4 : 0, fillPct)}%` }}
                />
              </div>

              {(batteryCount > 0 || powerbankCount > 0) && (
                <div className="power-emergency-charge">
                  <span className="small muted">Acil Şarj:</span>
                  {batteryCount > 0 && (
                    <button
                      type="button"
                      className="small primary"
                      disabled={cap === 0 || state.powerStorage >= cap}
                      onClick={() => dispatch({ type: 'useItem', item: 'battery' })}
                    >
                      <ItemIcon item="battery" size={14} /> Pil (+{ITEMS.battery.powerCharge} Ah · elde {batteryCount})
                    </button>
                  )}
                  {powerbankCount > 0 && (
                    <button
                      type="button"
                      className="small primary"
                      disabled={cap === 0 || state.powerStorage >= cap}
                      onClick={() => dispatch({ type: 'useItem', item: 'powerbank' })}
                    >
                      <ItemIcon item="powerbank" size={14} /> Powerbank (+{ITEMS.powerbank.powerCharge} Ah · elde{' '}
                      {powerbankCount})
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="power-sources-grid compact">
              <div className="power-source-card">
                <div className="power-source-top">
                  <strong>☀ Güneş ({state.structures.solarPanel ?? 0}/2)</strong>
                  <span className="mono good-text tabular-nums">+{pBal.solar} Ah</span>
                </div>
                <span className="small muted">
                  {WEATHER_ICONS[today]} {WEATHER_LABELS[today]} · %{sFactorPct} verim
                </span>
              </div>

              <div className="power-source-card">
                <div className="power-source-top">
                  <strong>⛽ Jeneratör ({state.structures.generator ?? 0}/1)</strong>
                  <span className={`mono tabular-nums ${pBal.generator ? 'good-text' : 'muted'}`}>
                    +{pBal.generator ? pBal.generatorOut : 0} Ah
                  </span>
                </div>
                <span className="small muted">
                  {(state.structures.generator ?? 0) === 0
                    ? 'Atölyede kurulabilir'
                    : `Depoda ${fuelCanCount} bidon sıvı yakıt`}
                </span>
              </div>

              <div className="power-source-card">
                <div className="power-source-top">
                  <strong>⚙ Dinamo ({state.structures.dynamo ?? 0}/1)</strong>
                  <span className={`mono tabular-nums ${pBal.dynamoOut > 0 ? 'good-text' : 'muted'}`}>
                    +{pBal.dynamoOut} Ah
                  </span>
                </div>
                <span className="small muted">Sabit insan gücü üretimi</span>
              </div>
            </div>
          </div>

          <div className="winter-subcard">
            <div className="power-breakers-header">
              <h4>Enerji Dağıtım Şalterleri</h4>
              <div className="power-quick-actions">
                <button
                  type="button"
                  className="small"
                  onClick={() => setAllSwitches(true, true)}
                  title="Yalnızca Gece İç Aydınlatması ve Güvenlik Alarm şalterini açık bırakır"
                >
                  Tasarruf (Işık &amp; Alarm)
                </button>
                <button type="button" className="small" onClick={() => setAllSwitches(true, false)}>
                  Tümünü Aç
                </button>
                <button type="button" className="small" onClick={() => setAllSwitches(false, false)}>
                  Karartma
                </button>
              </div>
            </div>

            <div className="power-breakers-list compact" role="group" aria-label="Cihaz şalterleri">
              {DEVICE_ORDER.map((id) => {
                const d = pBal.devices[id];
                const isBuilt = d.builtCount > 0;
                const recipeId = DEVICE_RECIPE_ID[id];
                const recipe = recipeId ? RECIPES.find((r) => r.id === recipeId) : null;
                const blocker = recipeId ? craftBlocker(state, recipeId) : null;

                const statusBadge = !isBuilt
                  ? { cls: 'neutral', text: 'Kurulu Değil' }
                  : !d.switchOn
                    ? { cls: 'warn', text: 'Kapalı · 0 Ah' }
                    : d.online
                      ? { cls: 'good', text: `Aktif · −${d.activeDrain} Ah` }
                      : { cls: 'bad', text: 'Akü Boş · Devre Dışı' };

                return (
                  <div
                    key={id}
                    data-testid={`power-device-${id}`}
                    className={`power-device-card ${isBuilt ? 'built' : 'unbuilt'} ${d.online ? 'online' : 'offline'} ${!d.switchOn ? 'switched-off' : ''}`}
                  >
                    <div className="power-device-main">
                      <div className="power-device-head">
                        <span className="winter-device-cat">{DEVICE_CATEGORY_LABEL[id]}</span>
                        <strong>{d.name}</strong>
                        <span className={`chip ${statusBadge.cls}`}>{statusBadge.text}</span>
                      </div>
                      <p className="small muted no-margin">{d.effectSummary}</p>
                      {isBuilt && (!d.switchOn || !d.online) && (
                        <p className="small warn-text power-offline-note no-margin">↳ {d.offlineWarning}</p>
                      )}
                    </div>

                    <div className="power-device-Action">
                      {isBuilt ? (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={d.switchOn}
                          data-testid={`switch-${id}`}
                          className={`power-breaker-btn ${d.switchOn ? 'on' : 'off'}`}
                          onClick={() =>
                            dispatch({
                              type: 'setPowerSwitch',
                              device: id,
                              enabled: !d.switchOn,
                            })
                          }
                        >
                          <span className="breaker-lever" aria-hidden="true" />
                          <span>{d.switchOn ? 'Açık' : 'Kapalı'}</span>
                        </button>
                      ) : (
                        recipe && (
                          <button
                            type="button"
                            className={`small ${blocker ? '' : 'primary'}`}
                            disabled={!!blocker}
                            title={blocker ?? `${recipe.name}: üretim kuyruğuna ekle`}
                            onClick={() => dispatch({ type: 'enqueueCraft', recipeId: recipe.id })}
                          >
                            + Kur (−{POWER.costs[id]} Ah)
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
