import { ARCHETYPES, activeCharacters, isWinter, type GameState } from '@kusatma/rules';
import { useEffect, useMemo, useState } from 'react';
import { computeAlerts, type Screen } from './alerts';
import { ARCHETYPE_PORTRAITS, HUB_IMAGES } from './art';
import { DilemmaModal } from './components/DilemmaModal';
import { GuideCard, GuideSpotlight, WelcomeModal, useGuide } from './components/Guide';
import type { GuideStep, GuideView } from './guide';
import { MapTab } from './components/MapTab';
import { NightSequence } from './components/NightSequence';
import { ReportList } from './components/ReportList';
import { ShelterTab } from './components/ShelterTab';
import { StorageTab, type WorkshopView } from './components/StorageTab';
import { TopBar } from './components/TopBar';
import { TradeTab, type MarketView } from './components/TradeTab';
import { SubTabs } from './components/ui';
import { OFFLINE, useGame } from './store';

type CityView = 'map' | MarketView;

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'shelter', label: 'Sığınak' },
  { id: 'city', label: 'Şehir' },
  { id: 'workshop', label: 'Atölye' },
];

const CITY_VIEWS: { id: CityView; label: string }[] = [
  { id: 'map', label: 'Harita' },
  { id: 'market', label: 'Pazar' },
  { id: 'diplomacy', label: 'Fraksiyonlar' },
  ...(OFFLINE ? [] : [{ id: 'online' as const, label: 'Telsiz' }]),
];

const WORKSHOP_VIEWS: { id: WorkshopView; label: string }[] = [
  { id: 'craft', label: 'Üretim' },
  { id: 'build', label: 'Yapılar' },
  { id: 'design', label: 'Tasarım' },
  { id: 'stash', label: 'Depo' },
  { id: 'gear', label: 'Ekipman' },
];

export function App() {
  const {
    state,
    previous,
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
  const [screen, setScreen] = useState<Screen>('shelter');
  const [cityView, setCityView] = useState<CityView>('map');
  const [workshopView, setWorkshopView] = useState<WorkshopView>('craft');
  const [journalOpen, setJournalOpen] = useState(false);
  const [nightRun, setNightRun] = useState<{ before: GameState; after: GameState } | null>(null);
  const guide = useGuide(state);
  const [guidePulse, setGuidePulse] = useState(0);

  const active = activeCharacters(state);
  const winter = isWinter(state);
  const alerts = useMemo(() => computeAlerts(state), [state]);
  const scouts = active.filter((c) => c.orders.night.kind === 'scavenge').length;

  useEffect(() => {
    document.body.classList.toggle('winter-theme', winter);
  }, [winter]);

  const go = (s: Screen) => {
    setScreen(s);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentView: GuideView | null =
    screen === 'city' ? (cityView as GuideView) : screen === 'workshop' ? (workshopView as GuideView) : null;
  const modalOpen = !!nightRun || !!state.pendingDilemma || !!state.gameOver || !guide.welcomed;
  const guideActive = !guide.hidden && guide.welcomed && !state.gameOver;

  const showGuideStep = (step: GuideStep) => {
    setScreen(step.screen);
    if (step.view === 'map' || step.view === 'market' || step.view === 'diplomacy') setCityView(step.view);
    if (step.view === 'craft' || step.view === 'build') setWorkshopView(step.view);
    setGuidePulse((n) => n + 1);
  };

  const onEndTurn = () => {
    setNightRun(endTurn());
    go('shelter');
  };

  const onRestart = () => {
    restart();
    go('shelter');
  };

  return (
    <div className={`app ${winter ? 'is-winter' : ''}`}>
      {winter && (
        <>
          <div className="snow far" aria-hidden="true" />
          <div className="snow" aria-hidden="true" />
        </>
      )}
      <TopBar state={state} previous={previous} alerts={alerts} onEndTurn={onEndTurn} onGo={go} />

      <nav className="nav" aria-label="Oyun bölümleri">
        {SCREENS.map((s) => (
          <button key={s.id} type="button" className={screen === s.id ? 'on' : ''} onClick={() => go(s.id)}>
            {s.label}
            {s.id === 'shelter' && state.pendingNewcomer && <em className="nav-badge alert">kapıda biri var</em>}
            {s.id === 'city' && scouts > 0 && <em className="nav-badge">{scouts} keşif</em>}
            {s.id === 'workshop' && state.craftQueue.length > 0 && <em className="nav-badge">{state.craftQueue.length} iş</em>}
          </button>
        ))}
        {guide.hidden && guide.progress.current && (
          <button type="button" className="nav-guide" onClick={guide.show}>
            Rehber
          </button>
        )}
        <button type="button" className="nav-journal" onClick={() => setJournalOpen(true)}>
          Günlük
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

      <main className="main-content screen-enter" key={`${screen}-${currentView ?? ''}`}>
        {screen === 'shelter' && (
          <ShelterTab state={state} dispatch={dispatch} onOpenWorkshop={() => go('workshop')} onOpenMap={() => go('city')} />
        )}

        {screen === 'city' && (
          <>
            <SubTabs value={cityView} options={CITY_VIEWS} onChange={setCityView} />
            {cityView === 'map' ? (
              <MapTab
                state={state}
                previous={previous}
                cityState={cityState}
                dispatch={dispatch}
                onJumpToMultiplayer={() => setCityView(OFFLINE ? 'market' : 'online')}
              />
            ) : (
              <TradeTab
                view={cityView}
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
          </>
        )}

        {screen === 'workshop' && (
          <>
            <SubTabs value={workshopView} options={WORKSHOP_VIEWS} onChange={setWorkshopView} />
            <StorageTab state={state} dispatch={dispatch} view={workshopView} onJumpToMap={() => go('city')} />
          </>
        )}
      </main>

      {journalOpen && (
        <div className="drawer-backdrop" onClick={() => setJournalOpen(false)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Günlük" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="drawer-close" onClick={() => setJournalOpen(false)} aria-label="Kapat">
              ✕
            </button>
            <h2 className="drawer-title">Günlük</h2>
            <ReportList reports={state.reports} />
          </aside>
        </div>
      )}

      {guideActive && !nightRun && (
        <GuideCard progress={guide.progress} onShow={showGuideStep} onHide={guide.hide} />
      )}
      {guideActive && !modalOpen && !journalOpen && (
        <GuideSpotlight step={guide.progress.current} screen={screen} view={currentView} pulse={guidePulse} />
      )}
      {!guide.welcomed && !state.gameOver && <WelcomeModal onStart={guide.welcome} />}

      {nightRun && <NightSequence before={nightRun.before} after={nightRun.after} onClose={() => setNightRun(null)} />}

      {!nightRun && state.pendingDilemma && <DilemmaModal state={state} dispatch={dispatch} />}

      {!nightRun && state.gameOver && (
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
        <span>Kuşatma</span>
        <button className="link" onClick={onRestart}>
          Yeni sezon başlat
        </button>
      </footer>
    </div>
  );
}

export default App;
