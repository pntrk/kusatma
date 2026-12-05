import {
  ARCHETYPES,
  LEVEL_XP,
  activeCharacters,
  count,
  isWinter,
  levelForXp,
  maxCharacters,
  nextLevelXp,
  simulateNightDefense,
  strategicResourceRates,
} from '@kusatma/rules';
import { useEffect, useState } from 'react';
import { ARCHETYPE_PORTRAITS, HUB_IMAGES, ITEM_IMAGES } from './art';
import { DilemmaModal } from './components/DilemmaModal';
import { StatIcon } from './components/icons';
import { MapTab } from './components/MapTab';
import { ReportList } from './components/ReportList';
import { ShelterTab } from './components/ShelterTab';
import { StorageTab } from './components/StorageTab';
import { TradeTab } from './components/TradeTab';
import { useGame } from './store';

type Tab = 'shelter' | 'map' | 'storage' | 'trade' | 'reports';

export function App() {
  const {
    state,
    error,
    notice,
    dispatch,
    endTurn,
    restart,
    clearError,
    clearNotice,
    playerId,
    playerName,
    setPlayerName,
    cityState,
    wsConnected,
    sendRadioMessage,
    createCityTradeOffer,
    acceptCityTradeOffer,
    executePlayerRaid,
  } = useGame();
  const [tab, setTab] = useState<Tab>('shelter');

  const active = activeCharacters(state);
  const level = levelForXp(state.xp);
  const next = nextLevelXp(state.xp);
  const prev = LEVEL_XP[level - 1] ?? 0;
  const xpProgress = next ? ((state.xp - prev) / (next - prev)) * 100 : 100;
  const winter = isWinter(state);

  const clampedDay = Math.min(state.day, state.seasonLength);
  const seasonPct = Math.min(100, ((clampedDay - 1) / Math.max(1, state.seasonLength - 1)) * 100);
  const winterStartPct = ((state.winterStart - 1) / (state.seasonLength - 1)) * 100;
  const winterWidthPct = ((state.winterEnd - state.winterStart) / (state.seasonLength - 1)) * 100;

  const rates = strategicResourceRates(state);
  const defenseSim = simulateNightDefense(state);

  const totalFood = rates.totalFood;
  const totalMeds =
    count(state.inventory, 'bandage') +
    count(state.inventory, 'meds') +
    count(state.inventory, 'antibiotics') +
    count(state.inventory, 'insulin') +
    count(state.inventory, 'painkillers') +
    count(state.inventory, 'sterileKit');
  const cleanWater = rates.cleanWater;
  const wood = rates.wood;
  const scoutsCount = active.filter((c) => c.orders.night.kind === 'scavenge').length;

  useEffect(() => {
    document.body.classList.toggle('winter-theme', winter);
  }, [winter]);

  const onEndTurn = () => {
    endTurn();
    setTab('shelter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onRestart = () => {
    restart();
    setTab('shelter');
  };

  return (
    <div className={`app ${winter ? 'is-winter' : ''}`}>
      <header className="topbar">
        <div className="topbar-main">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <StatIcon kind="morale" size={20} />
            </div>
            <div>
              <h1>KUŞATMA</h1>
              <span className="brand-sub">EL ÇİZİMİ TAKTİK &amp; ÇOK OYUNCULU HAYATTA KALMA STRATEJİSİ</span>
            </div>
          </div>

          <div className="hud-strip">
            <button
              type="button"
              className="hud-pill hud-btn"
              onClick={() => setTab('storage')}
              title={`Gıda detayı — Pişmiş yemek: ${count(state.inventory, 'meal')}, Konserve: ${count(state.inventory, 'canned')}, Sebze: ${count(state.inventory, 'vegetables')}, Çiğ yiyecek: ${count(state.inventory, 'rawFood')}`}
            >
              <img className="hud-thumb" src={ITEM_IMAGES.canned} alt="" />
              <span>Gıda</span>
              <strong className={totalFood === 0 ? 'bad-text' : totalFood <= active.length ? 'warn-text' : ''}>
                {totalFood}
              </strong>
            </button>
            <button
              type="button"
              className="hud-pill hud-btn"
              onClick={() => setTab('storage')}
              title={`Su detayı — Temiz su: ${cleanWater}, Kirli su: ${count(state.inventory, 'dirtyWater')}`}
            >
              <img className="hud-thumb" src={ITEM_IMAGES.cleanWater} alt="" />
              <span>Su</span>
              <strong>{cleanWater}</strong>
            </button>
            <button
              type="button"
              className="hud-pill hud-btn"
              onClick={() => setTab('storage')}
              title={`Tıbbi detay — Bandaj: ${count(state.inventory, 'bandage')}, Steril Kit: ${count(state.inventory, 'sterileKit')}, İlaç: ${count(state.inventory, 'meds')}, Antibiyotik: ${count(state.inventory, 'antibiotics')}, İnsülin: ${count(state.inventory, 'insulin')}`}
            >
              <img className="hud-thumb" src={ITEM_IMAGES.meds} alt="" />
              <span>Tıbbi</span>
              <strong className={totalMeds === 0 ? 'muted' : ''}>{totalMeds}</strong>
            </button>
            <button
              type="button"
              className="hud-pill hud-btn"
              onClick={() => setTab('storage')}
              title={`Yakacak ve yapı — Odun: ${wood}, Hurda: ${count(state.inventory, 'scrap')}, Parça: ${count(state.inventory, 'parts')}`}
            >
              <img className="hud-thumb" src={ITEM_IMAGES.wood} alt="" />
              <span>Odun</span>
              <strong className={winter && wood < 2 ? 'bad-text' : ''}>{wood}</strong>
            </button>
            <button
              type="button"
              className="hud-pill hud-btn"
              onClick={() => setTab('storage')}
              title={`Sığınak Elektrik Şebekesi — Akü: ${state.powerStorage}/${state.maxPowerStorage} kWh`}
            >
              <StatIcon kind="power" size={14} />
              <span>Enerji</span>
              <strong className={state.powerStorage === 0 ? 'warn-text' : 'good-text'}>
                {state.powerStorage}kWh
              </strong>
            </button>
            <div className="hud-pill" title={`${state.xp} XP${next ? ` (Sonraki seviye: ${next} XP)` : ''}`}>
              <span>Sv. {level}</span>
              <span className="xpbar">
                <span style={{ width: `${xpProgress}%` }} />
              </span>
            </div>
            <div className="hud-pill" title="Sığınaktaki aktif kişi / kapasite">
              <strong>
                {active.length}/{maxCharacters(state.xp)}
              </strong>
              <span>kişi</span>
            </div>
          </div>

          <button className="primary end-turn" disabled={!!state.gameOver} onClick={onEndTurn}>
            <StatIcon kind="night" size={16} />
            <span>Günü Bitir ({clampedDay}. Gece) →</span>
          </button>
        </div>

        <div className="season-bar" title={`Kış: ${state.winterStart}–${state.winterEnd}. günler · Ateşkes: ${state.seasonLength}. gün`}>
          <span className="season-day mono">
            <strong>{clampedDay}.</strong> GÜN / {state.seasonLength}
          </span>
          <div className="season-track">
            <div
              className="season-winter-zone"
              style={{ left: `${winterStartPct}%`, width: `${winterWidthPct}%` }}
              title="Kış dönemi"
            />
            <div className="season-progress" style={{ width: `${seasonPct}%` }} />
            <div className="season-cursor" style={{ left: `${seasonPct}%` }} />
          </div>
          <span className="season-goal mono muted">
            {winter ? '❄ KIŞ' : `ATEŞKES: ${state.seasonLength}. GÜN`}
          </span>
        </div>

        {/* Strategic Command Bar: Burn Rates, Weather Forecast & Night Defense vs Threat */}
        <div className="strategic-command-bar" aria-label="Stratejik komuta göstergeleri">
          <div className="cmd-metric">
            <span className="cmd-label">GIDA TÜKETİM HIZI</span>
            <span className="cmd-val mono">
              -{rates.foodDailyUse}/gün ·{' '}
              <strong className={rates.foodDaysRemaining <= 1 ? 'bad-text' : rates.foodDaysRemaining <= 3 ? 'warn-text' : 'good-text'}>
                {rates.foodDaysRemaining >= 50 ? 'Bol' : `${rates.foodDaysRemaining} gün yeter`}
              </strong>
            </span>
          </div>
          <span className="cmd-sep" aria-hidden="true">·</span>
          <div className="cmd-metric">
            <span className="cmd-label">SU &amp; DAMITMA</span>
            <span className="cmd-val mono">
              Stok {rates.cleanWater} ·{' '}
              <strong className={rates.waterDailyNet >= 0 ? 'good-text' : 'warn-text'}>
                {rates.waterDailyNet >= 0 ? `+${rates.waterDailyNet}` : rates.waterDailyNet}/gün
              </strong>
            </span>
          </div>
          <span className="cmd-sep" aria-hidden="true">·</span>
          <div className="cmd-metric">
            <span className="cmd-label">ENERJİ DENGESİ</span>
            <span className="cmd-val mono">
              <strong className={rates.powerDailyNet >= 0 ? 'good-text' : 'bad-text'}>
                {rates.powerDailyNet >= 0 ? `+${rates.powerDailyNet}` : rates.powerDailyNet} kWh/gün
              </strong>
            </span>
          </div>
          <span className="cmd-sep" aria-hidden="true">·</span>
          <div className="cmd-metric">
            <span className="cmd-label">HAVA &amp; MEVSİM</span>
            <span className="cmd-val mono">
              <strong>{rates.tempCelsius}°C</strong> · {rates.weatherSummary}
              {!winter && rates.daysUntilWinter > 0 ? ` (Kışa ${rates.daysUntilWinter}g)` : ''}
            </span>
          </div>
          <span className="cmd-sep" aria-hidden="true">·</span>
          <div className="cmd-metric">
            <span className="cmd-label">GECE SAVUNMA SİMÜLASYONU</span>
            <span className="cmd-val mono">
              Güç <strong>{defenseSim.defenseScore}</strong> vs Tehdit {defenseSim.threatMin}–{defenseSim.threatMax} · Püskürtme{' '}
              <strong
                className={
                  defenseSim.repelSuccessPct >= 75
                    ? 'good-text'
                    : defenseSim.repelSuccessPct >= 50
                      ? 'warn-text'
                      : 'bad-text'
                }
              >
                %{defenseSim.repelSuccessPct}
              </strong>
            </span>
          </div>
        </div>
      </header>

      <nav className="tabs" aria-label="Oyun bölümleri">
        <button className={tab === 'shelter' ? 'active' : ''} onClick={() => setTab('shelter')}>
          <span>Sığınak Kesiti</span>
          {state.pendingNewcomer ? (
            <em className="tab-badge alert">Kapıda biri var!</em>
          ) : (
            <em className="tab-badge">{active.length}</em>
          )}
        </button>

        <button className={tab === 'map' ? 'active' : ''} onClick={() => setTab('map')}>
          <span>Şehir Haritası</span>
          {scoutsCount > 0 && <em className="tab-badge accent">{scoutsCount} keşif</em>}
        </button>

        <button className={tab === 'storage' ? 'active' : ''} onClick={() => setTab('storage')}>
          <span>Mühendislik, Depo &amp; Atölye</span>
          {state.craftQueue.length > 0 && <em className="tab-badge">{state.craftQueue.length} iş</em>}
        </button>

        <button className={tab === 'trade' ? 'active' : ''} onClick={() => setTab('trade')}>
          <span>Takas, Diplomasi ve Online Şehir</span>
          <em className="tab-badge warn">{state.tradeCredit} kr</em>
        </button>

        <button className={tab === 'reports' ? 'active' : ''} onClick={() => setTab('reports')}>
          <span>Günlük</span>
          <em className="tab-badge">{state.reports.length}</em>
        </button>
      </nav>

      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          <span>{error}</span>
          <span className="small muted">✕</span>
        </div>
      )}

      {notice && !error && (
        <div className="toast notice-toast" role="status" onClick={clearNotice}>
          <span>{notice}</span>
          <span className="small muted">✕</span>
        </div>
      )}

      <main className="main-content">
        {tab === 'shelter' && (
          <ShelterTab
            state={state}
            dispatch={dispatch}
            onOpenWorkshop={() => setTab('storage')}
            onOpenMap={() => setTab('map')}
          />
        )}
        {tab === 'map' && (
          <MapTab
            state={state}
            cityState={cityState}
            dispatch={dispatch}
            onJumpToMultiplayer={() => setTab('trade')}
          />
        )}
        {tab === 'storage' && <StorageTab state={state} dispatch={dispatch} onJumpToMap={() => setTab('map')} />}
        {tab === 'trade' && (
          <TradeTab
            state={state}
            dispatch={dispatch}
            playerId={playerId}
            playerName={playerName}
            setPlayerName={setPlayerName}
            cityState={cityState}
            wsConnected={wsConnected}
            sendRadioMessage={sendRadioMessage}
            createCityTradeOffer={createCityTradeOffer}
            acceptCityTradeOffer={acceptCityTradeOffer}
            executePlayerRaid={executePlayerRaid}
          />
        )}
        {tab === 'reports' && <ReportList reports={state.reports} />}
      </main>

      {/* Interactive Moral Dilemma Modal */}
      {state.pendingDilemma && (
        <DilemmaModal state={state} dispatch={dispatch} />
      )}

      {state.gameOver && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <img
              className="gameover-banner"
              src={state.gameOver.reason === 'ceasefire' ? HUB_IMAGES.shelter : HUB_IMAGES.shelterWinter}
              alt=""
            />
            <div className="gameover-eyebrow mono">
              {state.gameOver.reason === 'ceasefire' ? `${state.seasonLength}. GÜN` : `${state.day}. GÜN`}
            </div>
            <h2>{state.gameOver.reason === 'ceasefire' ? 'Ateşkes İlan Edildi' : 'Sığınak Sessizliğe Büründü'}</h2>
            <p>
              {state.gameOver.reason === 'ceasefire'
                ? `${state.seasonLength} günlük kuşatmanın ardından uluslararası gözlemciler şehre girdi. Sığınakta ${active.length} kişi hayatta kaldı.`
                : 'Sığınakta kimse hayatta kalamadı. Kuşatma bir bodrumu daha yuttu.'}
            </p>
            <div className="score-grid">
              <div>
                <span className="muted small">Hayatta kalan</span>
                <strong>{active.length}</strong>
              </div>
              <div>
                <span className="muted small">Yardım edilen</span>
                <strong>{state.helped}</strong>
              </div>
              <div>
                <span className="muted small">Vicdan kaydı</span>
                <strong className={state.moralRecord >= 0 ? 'good-text' : 'bad-text'}>
                  {state.moralRecord >= 0 ? `+${state.moralRecord}` : state.moralRecord}
                </strong>
              </div>
              <div>
                <span className="muted small">Sezon puanı</span>
                <strong>{state.gameOver.score}</strong>
              </div>
            </div>

            {state.characters.length > 0 && (
              <div className="gameover-roster">
                {state.characters.map((c) => (
                  <div key={c.id} className={`gameover-person ${c.status}`}>
                    <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                    <div>
                      <strong>{c.name}</strong>
                      <span className="small muted">
                        {ARCHETYPES[c.archetype].name} ·{' '}
                        {c.status === 'active'
                          ? 'Hayatta kaldı'
                          : c.status === 'dead'
                            ? `${c.endedDay}. gün öldü`
                            : `${c.endedDay}. gün terk etti`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button className="primary" onClick={onRestart}>
              Yeni Sezon Başlat
            </button>
          </div>
        </div>
      )}

      <footer className="footer muted small">
        <span>KUŞATMA · 2D El Çizimi Taktik &amp; Çok Oyunculu Hayatta Kalma Stratejisi</span>
        <button className="link" onClick={onRestart}>
          Yeni sezon başlat
        </button>
      </footer>
    </div>
  );
}

export default App;
