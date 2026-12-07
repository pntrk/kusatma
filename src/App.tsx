import { MemoryLog } from './components/MemoryLog';
import {
  RECIPES_BY_ID,
  STORY_CHAPTERS,
  activeCharacters,
  applyAction,
  detectStoryChapter,
  isWinter,
  type ChapterId,
  type GameState,
  type ItemId,
  type NightTacticEvent,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeAlerts, type Screen } from './alerts';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, STRUCTURE_IMAGES } from './art';
import { ShortcutHelp } from './components/ShortcutHelp';
import { flyTo, useLatest, usePresence } from './fx';
import { suggestPlan } from './plan';
import { DilemmaModal } from './components/DilemmaModal';
import { InventoryMenu } from './components/InventoryMenu';
import { GuideCard, GuideSpotlight, WelcomeModal, useGuide } from './components/Guide';
import type { GuideStep, GuideView } from './guide';
import { MapTab } from './components/MapTab';
import { RaidTab } from './components/RaidPanels';
import { NightSequence } from './components/NightSequence';
import { Prologue, prologueSeen } from './components/Prologue';
import { ChapterCinema, EndingCinema } from './components/StoryCinema';
import { ReportList } from './components/ReportList';
import { ShelterTab } from './components/ShelterTab';
import { StorageTab, type WorkshopView } from './components/StorageTab';
import { TopBar } from './components/TopBar';
import { TradeTab, type MarketView } from './components/TradeTab';
import { SubTabs } from './components/ui';
import { OFFLINE, useGame, type Dispatch } from './store';
import { MOTION_LABELS, nextMotion, setMotion, useMotion } from './scene/motion';
import { installAudioUnlock, installUiSounds, play } from './sound';
import { pickMood, setMusicMood } from './music';
import { SoundButton } from './components/SoundMenu';

const CHAPTERS_STORAGE_KEY = 'kusatma/chapters-v1';

function loadSeenChapters(seed: number): ChapterId[] {
  try {
    const raw = localStorage.getItem(CHAPTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { seed?: number; ids?: ChapterId[] };
    return parsed.seed === seed && Array.isArray(parsed.ids) ? parsed.ids : [];
  } catch {
    return [];
  }
}

function saveSeenChapters(seed: number, ids: ChapterId[]): void {
  try {
    localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify({ seed, ids }));
  } catch {
    /* depolama kapalı */
  }
}

type CityView = 'map' | 'raids' | MarketView;

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'shelter', label: 'Sığınak' },
  { id: 'city', label: 'Şehir' },
  { id: 'workshop', label: 'Atölye' },
];

const CITY_VIEWS: { id: CityView; label: string }[] = [
  { id: 'map', label: 'Harita' },
  { id: 'raids', label: 'Baskın' },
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
    dispatchMany,
    undo,
    canUndo,
    notify,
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
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryFocus, setInventoryFocus] = useState<{ item: ItemId; nonce: number } | null>(null);
  const inspectItem = useCallback((item: ItemId) => {
    setInventoryFocus({ item, nonce: Date.now() });
    setInventoryOpen(true);
  }, []);
  const [nightRun, setNightRun] = useState<{ before: GameState; after: GameState } | null>(null);
  const [seenChapters, setSeenChapters] = useState<ChapterId[]>(() => loadSeenChapters(state.seed));
  const [activeChapter, setActiveChapter] = useState<ChapterId | null>(null);
  const prevBridgeRef = useRef(state.bridgeRepaired);
  const guide = useGuide(state);
  const [guidePulse, setGuidePulse] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    setSeenChapters(loadSeenChapters(state.seed));
    setActiveChapter(null);
    prevBridgeRef.current = state.bridgeRepaired;
  }, [state.seed]);

  // Gündüz köprü onarılırsa dönüm noktası sinematiğini tetikle
  useEffect(() => {
    if (!prevBridgeRef.current && state.bridgeRepaired && !seenChapters.includes('bridgeRestored')) {
      const next = [...seenChapters, 'bridgeRestored'] as ChapterId[];
      setSeenChapters(next);
      saveSeenChapters(state.seed, next);
      setActiveChapter('bridgeRestored');
    }
    prevBridgeRef.current = state.bridgeRepaired;
  }, [state.bridgeRepaired, state.seed, seenChapters]);
  useEffect(() => {
    if (error) play('error');
  }, [error]);
  useEffect(() => {
    const off = installUiSounds();
    const unlock = installAudioUnlock();
    return () => {
      off();
      unlock();
    };
  }, []);
  // Önsöz: tarayıcıda ilk kez yeni bir oyuna başlanırken kendiliğinden, sonra alt bilgiden isteğe bağlı.
  const [prologueOpen, setPrologueOpen] = useState(() => !prologueSeen() && state.day === 1 && !state.gameOver);
  const motion = useMotion();
  const lastClicked = useRef<HTMLElement | null>(null);

  // Görsel geri bildirim için son tıklanan düğmeyi hatırla
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      lastClicked.current = (e.target as HTMLElement | null)?.closest('button') ?? null;
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  /** Eylemi uygular; başarılıysa ilgili görseli hedefine uçurur. */
  const fxDispatch: Dispatch = (action) => {
    const ok = applyAction(state, action).ok;
    dispatch(action);
    if (!ok) return;
    const from = lastClicked.current;
    if (action.type === 'enqueueCraft') {
      const r = RECIPES_BY_ID[action.recipeId];
      if (!r) return;
      const img = r.output.kind === 'structure' ? STRUCTURE_IMAGES[r.output.structure] : ITEM_IMAGES[r.output.item];
      if (img) flyTo(from, img, '[data-screen="workshop"]');
    } else if (action.type === 'buy') {
      const img = ITEM_IMAGES[action.item];
      if (img) flyTo(from, img, '[data-screen="workshop"]');
    } else if (action.type === 'setNightTask' && action.task.kind === 'scavenge') {
      const c = state.characters.find((x) => x.id === action.charId);
      const prevNight = c?.orders.night;
      if (!c || (prevNight?.kind === 'scavenge' && prevNight.locationId === action.task.locationId)) return;
      const pin = `[data-loc-pin="${action.task.locationId}"]`;
      flyTo(from, ARCHETYPE_PORTRAITS[c.archetype], document.querySelector(pin) ? pin : '[data-screen="city"]');
    }
  };

  const onAutoPlan = () => {
    const actions = suggestPlan(state);
    if (actions.length === 0) {
      notify('Ekip zaten önerilen planda.');
      return;
    }
    dispatchMany(actions);
    notify('Önerilen plan uygulandı. Beğenmezsen "Geri al".');
  };

  const night = usePresence(!!nightRun, 380);
  const shownNight = useLatest(nightRun);
  const dilemmaOpen = !nightRun && !activeChapter && !!state.pendingDilemma;
  const dilemma = usePresence(dilemmaOpen, 260);
  const shownDilemma = useLatest(state.pendingDilemma);
  const journal = usePresence(journalOpen, 240);
  const welcome = usePresence(!guide.welcomed && !state.gameOver && !prologueOpen && !activeChapter, 300);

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
  // Tema müziği: açılış, önsöz, bölüm sinematiği, gece ve oyun sonunda çalar; gün içinde susar
  const mood = pickMood({
    prologue: prologueOpen || !!activeChapter,
    welcome: welcome.mounted,
    night: !!nightRun,
    gameOver: !!state.gameOver,
  });
  useEffect(() => setMusicMood(mood), [mood]);
  const modalOpen = !!nightRun || !!activeChapter || !!state.pendingDilemma || !!state.gameOver || !guide.welcomed || prologueOpen;
  const guideActive = !guide.hidden && guide.welcomed && !state.gameOver && !activeChapter;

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

  const onResolveNightTactic = (event: NightTacticEvent, choiceId: string) => {
    dispatch({ type: 'resolveNightTactic', event, choiceId });
    setNightRun((cur) => {
      if (!cur) return cur;
      const res = applyAction(cur.after, { type: 'resolveNightTactic', event, choiceId });
      return res.ok ? { ...cur, after: res.state } : cur;
    });
  };

  const onCloseNight = () => {
    const run = nightRun;
    setNightRun(null);
    if (run) {
      const ch = detectStoryChapter(run.before, state, seenChapters);
      if (ch) {
        const next = [...seenChapters, ch];
        setSeenChapters(next);
        saveSeenChapters(state.seed, next);
        setActiveChapter(ch);
      }
    }
  };

  const onRestart = () => {
    setActiveChapter(null);
    restart();
    go('shelter');
  };

  const openPrologue = () => setPrologueOpen(true);

  // Klavye kısayolları
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (canUndo && !modalOpen) {
        e.preventDefault();
        undo();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (inventoryOpen) {
      // Envanter kendi Esc'ini yönetir; açıkken yalnızca E/I kapatır.
      if (e.key.toLowerCase() === 'e' || e.key.toLowerCase() === 'i') setInventoryOpen(false);
      return;
    }
    if (e.key === 'Escape') {
      if (helpOpen) setHelpOpen(false);
      else if (journalOpen) setJournalOpen(false);
      return;
    }
    if (prologueOpen) return;
    if (e.key === '?') {
      setHelpOpen((v) => !v);
      return;
    }
    if (modalOpen || helpOpen) return;
    const k = e.key.toLowerCase();
    if (k === '1') go('shelter');
    else if (k === '2') go('city');
    else if (k === '3') go('workshop');
    else if (k === 'g') setJournalOpen((v) => !v);
    else if ((k === 'e' || k === 'i') && !journalOpen) setInventoryOpen(true);
    else if (k === 'p') onAutoPlan();
    else if (k === 'u') canUndo && undo();
    else if (k === 'n' && !journalOpen) onEndTurn();
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className={`app ${winter ? 'is-winter' : ''}`}>
      {winter && (
        <>
          <div className="snow far" aria-hidden="true" />
          <div className="snow" aria-hidden="true" />
        </>
      )}
      <TopBar
        state={state}
        previous={previous}
        alerts={alerts}
        onEndTurn={onEndTurn}
        onGo={go}
        canUndo={canUndo}
        onUndo={undo}
      />

      <nav className="nav" aria-label="Oyun bölümleri">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            type="button"
            data-screen={s.id}
            className={screen === s.id ? 'on' : ''}
            onClick={() => go(s.id)}
            title={`Kısayol: ${SCREENS.indexOf(s) + 1}`}
          >
            {s.label}
            {s.id === 'shelter' && state.pendingNewcomer && <em className="nav-badge alert">kapıda biri var</em>}
            {s.id === 'city' && scouts > 0 && <em className="nav-badge">{scouts} keşif</em>}
            {s.id === 'workshop' && state.craftQueue.length > 0 && <em className="nav-badge">{state.craftQueue.length} iş</em>}
          </button>
        ))}
        {guide.hidden && guide.progress.current && (
          <button type="button" className="nav-guide nav-tool" onClick={guide.show}>
            Rehber
          </button>
        )}
        <button
          type="button"
          className="nav-inventory nav-tool"
          onClick={() => setInventoryOpen(true)}
          title="Envanter (Kısayol: E)"
        >
          <svg className="nav-inventory-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M8 7V5.5a4 4 0 0 1 8 0V7M5 7h14l-1 13H6L5 7Zm4 4.5h6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Envanter
        </button>
        <button type="button" className="nav-journal nav-tool" onClick={() => setJournalOpen(true)} title="Günlük (Kısayol: G)">
          <svg className="nav-tool-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Zm0 12.5a3 3 0 0 1 3-3h9.5M9 8.5h5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Günlük
        </button>
        <button
          type="button"
          className="nav-motion nav-tool"
          data-level={motion}
          onClick={() => setMotion(nextMotion(motion))}
          title="Canlı sahneler: yağmur, duman, ışık ve bombardıman hareketi. Tıkla: Tam → Azaltılmış → Kapalı"
          aria-label={`Sahne hareketi: ${MOTION_LABELS[motion]}`}
        >
          <span className="motion-dot" aria-hidden="true" />
          <span className="motion-text">Hareket: {MOTION_LABELS[motion]}</span>
        </button>
        <SoundButton />
        <button type="button" className="nav-help nav-tool" onClick={() => setHelpOpen(true)} aria-label="Kısayollar" title="Kısayollar (?)">
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path
              d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9ZM7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </nav>

      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          <span className="toast-icon" aria-hidden="true">!</span>
          <span>{error}</span>
          <span className="small muted">✕</span>
        </div>
      )}

      {notice && !error && (
        <div className="toast notice-toast" role="status" onClick={clearNotice}>
          <span className="toast-icon" aria-hidden="true">✓</span>
          <span>{notice}</span>
          <span className="small muted">✕</span>
        </div>
      )}

      <main className="main-content screen-enter" key={`${screen}-${currentView ?? ''}`}>
        {screen === 'shelter' && (
          <ShelterTab
            state={state}
            dispatch={fxDispatch}
            onOpenWorkshop={() => go('workshop')}
            onOpenMap={() => go('city')}
            onOpenRaids={() => {
              setCityView('raids');
              go('city');
            }}
            onAutoPlan={onAutoPlan}
            previous={previous}
          />
        )}

        {screen === 'city' && (
          <>
            <SubTabs value={cityView} options={CITY_VIEWS} onChange={setCityView} />
            {cityView === 'raids' ? (
              <RaidTab state={state} dispatchMany={dispatchMany} />
            ) : cityView === 'map' ? (
              <MapTab
                state={state}
                previous={previous}
                cityState={cityState}
                dispatch={fxDispatch}
                onJumpToMultiplayer={() => setCityView(OFFLINE ? 'market' : 'online')}
                onOpenShelter={() => go('shelter')}
                onOpenMarket={() => setCityView('market')}
              />
            ) : (
              <TradeTab
                view={cityView}
                state={state}
                dispatch={fxDispatch}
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
            <StorageTab state={state} dispatch={fxDispatch} view={workshopView} onJumpToMap={() => go('city')} onInspectItem={inspectItem} />
          </>
        )}
      </main>

      {journal.mounted && (
        <div className={`drawer-backdrop ${journal.closing ? 'is-closing' : ''}`} onClick={() => setJournalOpen(false)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Günlük" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="drawer-close" onClick={() => setJournalOpen(false)} aria-label="Kapat">
              ✕
            </button>
            <h2 className="drawer-title">Günlük</h2>
            {seenChapters.length > 0 && (
              <>
                <h3 className="journal-sub">Hikâye bölümleri</h3>
                <div className="journal-chapters">
                  {seenChapters.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="small"
                      onClick={() => {
                        setJournalOpen(false);
                        setActiveChapter(id);
                      }}
                    >
                      ▶ {STORY_CHAPTERS[id].title}
                    </button>
                  ))}
                </div>
              </>
            )}
            <h3 className="journal-sub">Kararlar ve izleri</h3>
            <MemoryLog memories={state.memories ?? []} />
            <h3 className="journal-sub">Gece raporları</h3>
            <ReportList reports={state.reports} />
          </aside>
        </div>
      )}

      <InventoryMenu
        open={inventoryOpen && !modalOpen}
        state={state}
        dispatch={fxDispatch}
        onClose={() => setInventoryOpen(false)}
        focusItem={inventoryFocus}
      />

      {guideActive && !nightRun && (
        <GuideCard progress={guide.progress} onShow={showGuideStep} onHide={guide.hide} />
      )}
      {guideActive && !modalOpen && !journalOpen && (
        <GuideSpotlight step={guide.progress.current} screen={screen} view={currentView} pulse={guidePulse} />
      )}
      {prologueOpen && <Prologue state={state} onDone={() => setPrologueOpen(false)} />}
      {activeChapter && <ChapterCinema chapterId={activeChapter} onDone={() => setActiveChapter(null)} />}
      {welcome.mounted && <WelcomeModal onStart={guide.welcome} closing={welcome.closing} />}

      {night.mounted && shownNight && (
        <NightSequence
          before={shownNight.before}
          after={shownNight.after}
          closing={night.closing}
          onResolveTactic={onResolveNightTactic}
          onClose={onCloseNight}
        />
      )}

      {dilemma.mounted && shownDilemma && (
        <DilemmaModal
          state={{ ...state, pendingDilemma: shownDilemma }}
          dispatch={dispatch}
          closing={dilemma.closing}
        />
      )}

      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}

      {!nightRun && !activeChapter && state.gameOver && (
        <EndingCinema state={state} onRestart={onRestart} />
      )}

      <footer className="footer muted small">
        <span>Kuşatma</span>
        <button className="link" onClick={openPrologue}>
          Önsözü izle
        </button>
        <button className="link" onClick={onRestart}>
          Yeni sezon başlat
        </button>
      </footer>
    </div>
  );
}

export default App;
