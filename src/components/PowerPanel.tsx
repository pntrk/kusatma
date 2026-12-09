import {
  ITEMS,
  POWER,
  RECIPES,
  WEATHER_ICONS,
  WEATHER_LABELS,
  count,
  craftBlocker,
  dailyPowerBalance,
  powerCapacity,
  solarFactor,
  weatherOn,
  type GameState,
  type PowerSwitchId,
} from '@kusatma/rules';
import type { Dispatch } from '../store';
import { ItemIcon, StatIcon } from './icons';

const DEVICE_ORDER: PowerSwitchId[] = [
  'nightLights',
  'trapAlarm',
  'floodlight',
  'airPurifier',
  'cooler',
  'radio',
];

const DEVICE_RECIPE_ID: Partial<Record<PowerSwitchId, string>> = {
  trapAlarm: 'build_trapAlarm',
  floodlight: 'build_floodlight',
  airPurifier: 'build_airPurifier',
  cooler: 'build_cooler',
  radio: 'build_radio',
};

export function PowerPanel({
  state,
  dispatch,
  compact = false,
}: {
  state: GameState;
  dispatch: Dispatch;
  compact?: boolean;
}) {
  const cap = powerCapacity(state);
  const pBal = dailyPowerBalance(state);
  const today = weatherOn(state, state.day);
  const sFactor = Math.round(solarFactor(state) * 100);
  const nextMorningAh = Math.max(0, Math.min(cap, state.powerStorage + pBal.net));
  const batteryCount = count(state.inventory, 'battery');
  const powerbankCount = count(state.inventory, 'powerbank');
  const fuelCount = count(state.inventory, 'fuel');
  const fillPct = cap > 0 ? Math.round((state.powerStorage / cap) * 100) : 0;

  const isBlackout = state.powerStorage <= 0;
  const lightsOff = !pBal.devices.nightLights.switchOn;
  const batteryTone =
    isBlackout || (nextMorningAh <= 0 && pBal.consumed > 0)
      ? 'bad'
      : state.powerStorage <= 12 || pBal.net < 0
        ? 'warn'
        : 'good';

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
      className={`power-grid-panel card ${compact ? 'compact' : ''} tone-${batteryTone}`}
      data-testid="power-panel"
      aria-label="Elektrik şebekesi ve şalter paneli"
    >
      <header className="power-panel-head">
        <div className="power-panel-title">
          <span className="power-icon-badge" aria-hidden="true">
            <StatIcon kind="power" size={18} />
          </span>
          <div>
            <h3>Elektrik Şebekesi &amp; Şalter Paneli</h3>
            <p className="small muted no-margin">
              Aküde depolanan elektrik gece iç aydınlatmasını, güvenlik kamera/alarm hattını, projektörü, hava filtresini, soğutucu dolabı ve telsizi besler.
            </p>
          </div>
        </div>

        <div className="power-panel-kpis">
          <div className="power-kpi-box">
            <span className="small muted">Akü Deposu ({state.structures.batteryBank ?? 0}/4 Grup)</span>
            <strong className={`mono ${batteryTone}-text`}>
              {state.powerStorage} / {cap} Ah
            </strong>
          </div>
          <div className="power-kpi-box">
            <span className="small muted">Günlük Net Denge</span>
            <strong className={`mono ${pBal.net > 0 ? 'good-text' : pBal.net < 0 ? 'warn-text' : ''}`}>
              {pBal.net >= 0 ? `+${pBal.net}` : pBal.net} Ah/gün
            </strong>
          </div>
          <div className="power-kpi-box">
            <span className="small muted">Sabah Tahmini</span>
            <strong className={`mono ${nextMorningAh === 0 ? 'bad-text' : 'good-text'}`}>
              ~{nextMorningAh} Ah
            </strong>
          </div>
        </div>
      </header>

      {/* Akü Doluluk Çubuğu ve Acil Yedek Şarj */}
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
        <div className="power-battery-meta small">
          <span>
            Üretim: <strong className="good-text">+{pBal.produced} Ah</strong> · Tüketim:{' '}
            <strong className="warn-text">−{pBal.consumed} Ah</strong>
          </span>
          {isBlackout ? (
            <span className="bad-text">
              ⚠ Akü boş (0 Ah): Gece sığınak karanlığa gömülür (moral düşer), alarm/kamera ve cihazlar devre dışı kalır!
            </span>
          ) : lightsOff ? (
            <span className="warn-text">
              ⚠ Gece iç aydınlatma şalteri kapalı: Akü korunur ancak karanlıkta kalan ekibin gece morali düşer.
            </span>
          ) : (
            <span className="muted">
              Gece iç aydınlatması açık: bodrum lambaları yanıyor, karanlık moral cezası yok.
            </span>
          )}
        </div>

        {(batteryCount > 0 || powerbankCount > 0) && (
          <div className="power-emergency-charge">
            <span className="small muted">Yedek Şarj Aktar:</span>
            {batteryCount > 0 && (
              <button
                type="button"
                className="small primary"
                disabled={cap === 0 || state.powerStorage >= cap}
                onClick={() => dispatch({ type: 'useItem', item: 'battery' })}
                title="Envanterdeki 1 pili akü grubuna boşaltır"
              >
                <ItemIcon item="battery" size={14} /> Pil Bağla (+{ITEMS.battery.powerCharge} Ah · elde {batteryCount})
              </button>
            )}
            {powerbankCount > 0 && (
              <button
                type="button"
                className="small primary"
                disabled={cap === 0 || state.powerStorage >= cap}
                onClick={() => dispatch({ type: 'useItem', item: 'powerbank' })}
                title="Envanterdeki 1 powerbank'i akü grubuna boşaltır"
              >
                <ItemIcon item="powerbank" size={14} /> Powerbank Bağla (+{ITEMS.powerbank.powerCharge} Ah · elde{' '}
                {powerbankCount})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Üretim Kaynakları Özeti */}
      <div className="power-sources-grid" aria-label="Elektrik üretim kaynakları">
        <div className="power-source-card">
          <div className="power-source-top">
            <strong>☀ Güneş Paneli ({state.structures.solarPanel ?? 0}/2)</strong>
            <span className="mono good-text">+{pBal.solar} Ah/gün</span>
          </div>
          <span className="small muted">
            Bugün {WEATHER_ICONS[today]} {WEATHER_LABELS[today]} (%{sFactor} panel verimi)
          </span>
        </div>

        <div className="power-source-card">
          <div className="power-source-top">
            <strong>⛽ Yakıt Jeneratörü ({state.structures.generator ?? 0}/1)</strong>
            <span className={`mono ${pBal.generator ? 'good-text' : 'muted'}`}>
              {pBal.generator ? `+${pBal.generatorOut} Ah/gün` : '0 Ah (Beklemede)'}
            </span>
          </div>
          <span className="small muted">
            {(state.structures.generator ?? 0) === 0
              ? 'Atölyede kurulabilir (+28 Ah/gün)'
              : fuelCount === 0
                ? 'Depoda yakıt yok (0 bidon)'
                : pBal.generator
                  ? `Bu gece 1 yakıt yakıp şarj edecek (elde ${fuelCount} bidon)`
                  : `Akü yeterli seviyede, yakıt harcamaz (elde ${fuelCount} bidon)`}
          </span>
        </div>

        <div className="power-source-card">
          <div className="power-source-top">
            <strong>⚙ El Dinamosu ({state.structures.dynamo ?? 0}/1)</strong>
            <span className={`mono ${pBal.dynamoOut > 0 ? 'good-text' : 'muted'}`}>
              +{pBal.dynamoOut} Ah/gün
            </span>
          </div>
          <span className="small muted">
            {(state.structures.dynamo ?? 0) > 0
              ? 'Hava ve yakıttan bağımsız sabit üretim'
              : 'Atölyede tasarlanabilir (+10 Ah/gün)'}
            {pBal.engineerBonusActive ? ' · Mühendis +%25 verim aktif' : ''}
          </span>
        </div>
      </div>

      {/* Şalter Başlığı ve Hızlı Şalter Modları */}
      <div className="power-breakers-header">
        <h4>Cihaz Şalterleri ve Güç Tüketimi</h4>
        <div className="power-quick-actions">
          <button
            type="button"
            className="small"
            onClick={() => setAllSwitches(true, true)}
            title="Yalnızca Gece İç Aydınlatması ve Alarm/Kamera şalterini açık bırakır, diğerlerini kapatır"
          >
            Tasarruf Modu (Işık &amp; Alarm)
          </button>
          <button
            type="button"
            className="small"
            onClick={() => setAllSwitches(true, false)}
            title="Kurulu tüm elektrikli cihazların şalterini açar"
          >
            Tüm Şalterleri Aç
          </button>
          <button
            type="button"
            className="small"
            onClick={() => setAllSwitches(false, false)}
            title="Tüm şalterleri kapatıp üretilen tüm elektriği aküde biriktirir (gece karanlık olur)"
          >
            Tam Karartma (Hepsini Kapat)
          </button>
        </div>
      </div>

      {/* Bireysel Cihaz Şalter Kartları */}
      <div className="power-breakers-list" role="group" aria-label="Cihaz şalterleri">
        {DEVICE_ORDER.map((id) => {
          const d = pBal.devices[id];
          const isBuilt = d.builtCount > 0;
          const recipeId = DEVICE_RECIPE_ID[id];
          const recipe = recipeId ? RECIPES.find((r) => r.id === recipeId) : null;
          const blocker = recipeId ? craftBlocker(state, recipeId) : null;

          const statusBadge = !isBuilt
            ? { cls: 'neutral', text: 'Kurulu Değil · 0 Ah' }
            : !d.switchOn
              ? { cls: 'warn', text: 'Şalter Kapalı · 0 Ah' }
              : d.online
                ? { cls: 'good', text: `Aktif · −${d.activeDrain} Ah/gün` }
                : { cls: 'bad', text: `Akü Yetersiz (${state.powerStorage}/${d.costPerUnit} Ah) · Devre Dışı` };

          return (
            <div
              key={id}
              data-testid={`power-device-${id}`}
              className={`power-device-card ${isBuilt ? 'built' : 'unbuilt'} ${d.online ? 'online' : 'offline'} ${!d.switchOn ? 'switched-off' : ''}`}
            >
              <div className="power-device-main">
                <div className="power-device-head">
                  <strong>{d.name}</strong>
                  {id !== 'nightLights' && (
                    <span className="small muted">
                      ({d.builtCount}/{d.maxCount} kurulu · birim başına −{d.costPerUnit} Ah)
                    </span>
                  )}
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
                    title={
                      d.switchOn
                        ? `${d.name} şalterini kapat (${d.potentialDrain} Ah/gün tasarruf)`
                        : `${d.name} şalterini aç (−${d.potentialDrain} Ah/gün)`
                    }
                  >
                    <span className="breaker-lever" aria-hidden="true" />
                    <span>{d.switchOn ? 'Şalter Açık' : 'Şalter Kapalı'}</span>
                  </button>
                ) : (
                  recipe && (
                    <button
                      type="button"
                      className={`small ${blocker ? '' : 'primary'}`}
                      disabled={!!blocker}
                      title={blocker ?? `${recipe.name}: atölye kuyruğuna ekle`}
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: recipe.id })}
                    >
                      + Atölyede Kur (−{POWER.costs[id]} Ah)
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
