import { MemoryLog } from './components/MemoryLog';
import {
  RECIPES_BY_ID,
  STORY_CHAPTERS,
  activeCharacters,
  applyAction,
  detectStoryChapter,
  difficultyOf,
  doorVisitorForDay,
  isWinter,
  type ChapterId,
  type DifficultyMode,
  type GameState,
  type ItemId,
  type NightTacticEvent,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeAlerts, type Screen } from './alerts';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, STRUCTURE_IMAGES } from './art';
import { DayClock } from './components/DayClock';
import { DilemmaModal } from './components/DilemmaModal';
import { DoorVisitorModal } from './components/DoorVisitorModal';
import { GuideCard, GuideSpotlight, NewGameModal, WelcomeModal, useGuide } from './components/Guide';
import { InventoryMenu } from './components/InventoryMenu';
import { LobbyModal } from './components/LobbyModal';
import { MorningTab } from './components/MorningTab';
import { NightScreen } from './components/NightScreen';
import { NightSequence } from './components/NightSequence';
import { Prologue, prologueSeen } from './components/Prologue';
import { ReportList } from './components/ReportList';
import { ScavengeExpeditionModal } from './components/ScavengeExpeditionModal';
import { ShelterTab } from './components/ShelterTab';
import { ShortcutHelp } from './components/ShortcutHelp';
import { ChapterCinema, EndingCinema } from './components/StoryCinema';
import { TopBar } from './components/TopBar';
import { TradeTab, type MarketView } from './components/TradeTab';
import { TurnClock } from './components/TurnClock';
import { TurnSteps } from './components/TurnSteps';
import { flyTo, useLatest, usePresence } from './fx';
import type { GuideStep, GuideView } from './guide';
import { pickMood, setMusicMood } from './music';
import { loadNotificationPrefs, notifyNightOutcome, sendGameNotification } from './notifications';
import { suggestPlan } from './plan';
import { planChecks, type PlanCheck } from './planChecks';
import { installAudioUnlock, installUiSounds, play } from './sound';
import { SOLO, useGame, type Dispatch } from './store';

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
    reportPlayer,
    requestAccountCode,
    verifyAccountCode,
    logoutAllDevices,
    createCityTradeOffer,
    acceptCityTradeOffer,
    cancelCityTradeOffer,
    proposePact,
    respondPact,
    cancelPact,
    breakPact,
    shareAllianceResource,
    online,
    turnInfo,
    nightResult,
    consumeNightResult,
    cancelReady,
    isLocal,
    localSpeed,
    setLocalSpeed,
    setClockHold,
    configureLobby,
    activeScavenge,
    startLiveScavenge,
    sendScavengeAction,
    closeLiveScavenge,
  } = useGame();

  // 3 odakli ana ekran: 'command' = 1. Sabah, 'shelter' = 2. Sığınak, 'city' = 3. Gece
  const [screen, setScreen] = useState<Screen>('command');
  const [journalOpen, setJournalOpen] = useState(false);
  const [tradeDrawerView, setTradeDrawerView] = useState<MarketView | null>(null);
  const [lobbyOpen, setLobbyOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryFocus, setInventoryFocus] = useState<{ item: ItemId; nonce: number } | null>(null);
  const [scavengeMinimized, setScavengeMinimized] = useState(false);
  const [doorVisitorOpen, setDoorVisitorOpen] = useState(false);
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
  /** Tur akışından Sığınak'ın belli bir sekmesini açma isteği. */
  const [shelterFocus, setShelterFocus] = useState<{ tab: 'crew' | 'craft'; at: number } | null>(null);
  /** Gece başlamadan önce plan kontrolündeki uyarılar (onay penceresi). */
  const [planConfirm, setPlanConfirm] = useState<PlanCheck[] | null>(null);

  const doorVisitor = useMemo(() => doorVisitorForDay(state), [state]);

  // Canlı çok oyunculu karşılaşma çıktığında küçültülmüş keşif ekranını hemen öne getir
  useEffect(() => {
    if (activeScavenge?.activeEncounter) {
      setScavengeMinimized(false);
      play('bang');
    }
  }, [activeScavenge?.activeEncounter]);

  // Yeni güne geçildiğinde açık kapı ziyaretçi penceresini sıfırla
  useEffect(() => {
    if (!doorVisitor) setDoorVisitorOpen(false);
  }, [doorVisitor]);

  const onStartLiveScavenge = useCallback(
    async (charId?: string) => {
      if (activeScavenge) {
        setScavengeMinimized(false);
        return;
      }
      const ok = await startLiveScavenge(charId);
      if (ok) {
        setScavengeMinimized(false);
        play('open');
      }
    },
    [activeScavenge, startLiveScavenge],
  );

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

  const [prologueOpen, setPrologueOpen] = useState(() => SOLO && !prologueSeen() && state.day === 1 && !state.gameOver);
  const lastClicked = useRef<HTMLElement | null>(null);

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
      if (img) flyTo(from, img, '[data-screen="shelter"]');
    } else if (action.type === 'buy') {
      const img = ITEM_IMAGES[action.item];
      if (img) flyTo(from, img, '[data-screen="shelter"]');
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
  const tradeDrawer = usePresence(!!tradeDrawerView, 240);
  const shownTradeView = useLatest(tradeDrawerView);
  const welcome = usePresence(!guide.welcomed && !state.gameOver && !prologueOpen && !activeChapter, 300);

  const active = activeCharacters(state);
  const winter = isWinter(state);
  const alerts = useMemo(() => computeAlerts(state), [state]);
  const scouts = active.filter((c) => c.orders.night.kind === 'scavenge').length;

  useEffect(() => {
    document.body.classList.toggle('winter-theme', winter);
  }, [winter]);

  const go = (s: Screen) => {
    setScreen(s === 'workshop' ? 'shelter' : s);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentView: GuideView | null = screen === 'city' ? 'map' : null;

  const mood = pickMood({
    prologue: prologueOpen || !!activeChapter,
    welcome: welcome.mounted,
    night: !!nightRun,
    gameOver: !!state.gameOver,
  });
  useEffect(() => setMusicMood(mood), [mood]);

  const scavengeModalVisible = !!activeScavenge && !scavengeMinimized;
  const modalOpen =
    !!nightRun ||
    !!activeChapter ||
    !!state.pendingDilemma ||
    !!state.gameOver ||
    !guide.welcomed ||
    prologueOpen ||
    newGameOpen ||
    !!planConfirm ||
    scavengeModalVisible ||
    doorVisitorOpen;
  const guideActive = !guide.hidden && guide.welcomed && !state.gameOver && !activeChapter;

  const showGuideStep = (step: GuideStep) => {
    if (step.view === 'market' || step.view === 'diplomacy') {
      setTradeDrawerView(step.view);
    } else {
      setScreen(step.screen === 'workshop' ? 'shelter' : step.screen);
    }
    setGuidePulse((n) => n + 1);
  };

  useEffect(() => {
    setClockHold(
      !!nightRun ||
        !!activeChapter ||
        prologueOpen ||
        !!state.pendingDilemma ||
        !!state.gameOver ||
        scavengeModalVisible ||
        doorVisitorOpen,
    );
  }, [
    nightRun,
    activeChapter,
    prologueOpen,
    state.pendingDilemma,
    state.gameOver,
    scavengeModalVisible,
    doorVisitorOpen,
    setClockHold,
    isLocal,
  ]);

  const onEndTurn = () => {
    if (!endTurnDisabled && !planConfirm) {
      const warns = planChecks(state).filter((c) => c.tone === 'warn');
      if (warns.length > 0) {
        setPlanConfirm(warns);
        return;
      }
    }
    runEndTurn();
  };

  const runEndTurn = () => {
    setPlanConfirm(null);
    const run = endTurn();
    if (run) {
      setNightRun(run);
      go('command');
    }
  };

  const warnedTurnRef = useRef<number>(0);

  useEffect(() => {
    if (!nightResult) return;
    notifyNightOutcome(nightResult.before, nightResult.after);
    setNightRun(nightResult);
    consumeNightResult();
    go('command');
  }, [nightResult]);

  // Canlı sunucuda turun kapanmasına 1 saatten az kaldıysa ve oyuncu henüz "Hazırım" demediyse uyar.
  useEffect(() => {
    if (!online || isLocal || !cityState || turnInfo?.ready || turnInfo?.waiting) return;
    const check = () => {
      const leftMs = cityState.nextNightAt - Date.now();
      if (leftMs > 0 && leftMs <= 3_600_000 && warnedTurnRef.current !== cityState.turn) {
        const prefs = loadNotificationPrefs();
        if (prefs.enabled && prefs.turnClosing && document.hidden) {
          warnedTurnRef.current = cityState.turn;
          void sendGameNotification(
            `KUŞATMA · ${cityState.turn}. Tur Kapanıyor`,
            'Gece çözülmesine 1 saatten az kaldı ve emirlerin henüz kilitlenmedi.',
            `kusatma-closing-${cityState.turn}`,
          );
        }
      }
    };
    check();
    const id = window.setInterval(check, 60_000);
    return () => window.clearInterval(id);
  }, [online, isLocal, cityState, turnInfo?.ready, turnInfo?.waiting]);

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
    go('command');
  };

  const startFresh = (difficulty: DifficultyMode, inPlace = false) => {
    setNewGameOpen(false);
    setActiveChapter(null);
    restart(difficulty, { inPlace });
    go('command');
  };

  const onWelcomeStart = (withGuide: boolean, difficulty: DifficultyMode) => {
    guide.welcome(withGuide);
    if (difficulty !== difficultyOf(state) && state.day === 1) {
      restart(difficulty, { inPlace: true });
    }
  };

  const onRestart = () => {
    setNewGameOpen(true);
  };

  const openPrologue = () => setPrologueOpen(true);

  const endTurnLabel = online
    ? turnInfo?.waiting
      ? 'Sezonu bekliyorsun'
      : turnInfo?.ready
        ? 'Gece bekleniyor'
        : isLocal
          ? 'Hazırım, geceyi başlat'
          : 'Hazırım'
    : 'Geceyi başlat';
  const endTurnDisabled = online && (!!turnInfo?.ready || !!turnInfo?.waiting);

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
      if (e.key.toLowerCase() === 'e' || e.key.toLowerCase() === 'i') setInventoryOpen(false);
      return;
    }
    if (e.key === 'Escape') {
      if (planConfirm) setPlanConfirm(null);
      else if (newGameOpen) setNewGameOpen(false);
      else if (helpOpen) setHelpOpen(false);
      else if (tradeDrawerView) setTradeDrawerView(null);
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
    if (k === '1') go('command');
    else if (k === '2') go('shelter');
    else if (k === '3') go('city');
    else if (k === 't') setTradeDrawerView((v) => (v === 'market' ? null : 'market'));
    else if (k === 'r') setTradeDrawerView((v) => (v === 'online' ? null : 'online'));
    else if (k === 'g') setJournalOpen((v) => !v);
    else if ((k === 'e' || k === 'i') && !journalOpen) setInventoryOpen(true);
    else if (k === 'p') onAutoPlan();
    else if (k === 'u') canUndo && undo();
    else if (k === 'n' && !journalOpen && !tradeDrawerView) onEndTurn();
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
        screen={screen}
        scouts={scouts}
        onEndTurn={onEndTurn}
        onGo={go}
        canUndo={canUndo}
        onUndo={undo}
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenTrade={() => setTradeDrawerView('market')}
        onOpenRadio={() => setTradeDrawerView('online')}
        onOpenJournal={() => setJournalOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenLobby={online ? () => setLobbyOpen(true) : undefined}
        onOpenNewGame={() => setNewGameOpen(true)}
        showGuideButton={guide.hidden && !!guide.progress.current}
        onShowGuide={guide.show}
        endTurnLabel={endTurnLabel}
        endTurnDisabled={endTurnDisabled}
      />

      <TurnSteps
        state={state}
        screen={screen}
        onGo={(step) => {
          if (step.id === 'craft') setShelterFocus({ tab: 'craft', at: Date.now() });
          if (step.id === 'plan') setShelterFocus({ tab: 'crew', at: Date.now() });
          go(step.screen);
        }}
      />

      {online && isLocal && (
        <DayClock
          city={cityState}
          ready={!!turnInfo?.ready}
          speed={localSpeed}
          onSpeed={setLocalSpeed}
          onCancelReady={cancelReady}
          onOpenLobby={() => setLobbyOpen(true)}
        />
      )}
      {online && !isLocal && (
        <TurnClock
          city={cityState}
          ready={!!turnInfo?.ready}
          shieldTurnsLeft={turnInfo?.shieldTurnsLeft ?? 0}
          waiting={!!turnInfo?.waiting}
          onCancelReady={cancelReady}
          onOpenLobby={() => setLobbyOpen(true)}
        />
      )}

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

      {/* Canlı Keşif küçültüldüyse ya da Kapıda Ziyaretçi varsa tek satırlık sakin bildirim şeridi */}
      {(activeScavenge && scavengeMinimized) && (
        <div className="twom-live-banner is-scavenge" role="status">
          <span>
            <strong>Canlı Keşif Sürüyor:</strong> {activeScavenge.locationName} ({activeScavenge.me.charName})
          </span>
          <button type="button" className="small primary" onClick={() => setScavengeMinimized(false)}>
            Keşfe Dön →
          </button>
        </div>
      )}

      {doorVisitor && !doorVisitorOpen && !activeScavenge && (screen === 'command' || screen === 'shelter') && (
        <div className="twom-live-banner is-door" role="status">
          <span>
            <strong>Kapı Çalıyor:</strong> {doorVisitor.visitorName} ({doorVisitor.roleLabel}) sığınak kapısında bekliyor.
          </span>
          <button
            type="button"
            className="small primary"
            onClick={() => {
              play('knock');
              setDoorVisitorOpen(true);
            }}
          >
            Kapıya Bak →
          </button>
        </div>
      )}

      <main className={`main-content ${screen === 'command' ? '' : 'screen-enter'}`} key={`${screen}-${currentView ?? ''}`}>
        {/* 1. EKRAN: SABAH */}
        {screen === 'command' && (
          <MorningTab
            state={state}
            dispatch={fxDispatch}
            onNavigate={go}
            onAutoPlan={onAutoPlan}
            onEndTurn={onEndTurn}
            endTurnLabel={endTurnLabel}
            endTurnDisabled={endTurnDisabled}
          />
        )}

        {/* 2. EKRAN: SIĞINAK */}
        {(screen === 'shelter' || screen === 'workshop') && (
          <ShelterTab
            focusTab={shelterFocus}
            state={state}
            cityState={cityState}
            dispatch={fxDispatch}
            onOpenWorkshop={() => go('shelter')}
            onOpenMap={() => go('city')}
            onOpenRaids={() => go('city')}
            onAutoPlan={onAutoPlan}
            onInspectItem={inspectItem}
            onOpenDoorVisitor={() => setDoorVisitorOpen(true)}
            previous={previous}
          />
        )}

        {/* 3. EKRAN: GECE */}
        {screen === 'city' && (
          <NightScreen
            state={state}
            previous={previous}
            playerId={playerId}
            cityState={cityState}
            dispatch={fxDispatch}
            dispatchMany={dispatchMany}
            onOpenShelter={() => go('shelter')}
            onOpenWorkshop={() => go('shelter')}
            onOpenMarket={() => setTradeDrawerView('market')}
            onOpenRadio={() => setTradeDrawerView('online')}
            onOpenLobby={online ? () => setLobbyOpen(true) : undefined}
            onProposePact={online ? proposePact : undefined}
            onStartLiveScavenge={(charId) => void onStartLiveScavenge(charId)}
            hasActiveScavenge={!!activeScavenge}
            onEndTurn={onEndTurn}
            endTurnLabel={endTurnLabel}
            endTurnDisabled={endTurnDisabled}
          />
        )}
      </main>

      {planConfirm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Gece öncesi plan kontrolü" onClick={() => setPlanConfirm(null)}>
          <div className="modal plan-confirm" onClick={(e) => e.stopPropagation()}>
            <h2>Gece başlamadan bir bak</h2>
            <ul>
              {planConfirm.map((c) => (
                <li key={c.id}>{c.text}</li>
              ))}
            </ul>
            <div className="row">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setPlanConfirm(null);
                  go('shelter');
                }}
              >
                Plana dön
              </button>
              <button type="button" onClick={runEndTurn}>
                Yine de başlat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* İSTEĞE BAĞLI ÇEKMECE: TİCARET, FRAKSİYONLAR VE TELSİZ / İTTİFAK */}
      {tradeDrawer.mounted && shownTradeView && (
        <div
          className={`drawer-backdrop ${tradeDrawer.closing ? 'is-closing' : ''}`}
          onClick={() => setTradeDrawerView(null)}
        >
          <aside
            className="drawer drawer-wide"
            role="dialog"
            aria-modal="true"
            aria-label="Ticaret, Fraksiyonlar ve Telsiz"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="drawer-close"
              onClick={() => setTradeDrawerView(null)}
              aria-label="Kapat"
            >
              ✕
            </button>
            <div className="drawer-subtabs-head">
              <h2 className="drawer-title">
                {shownTradeView === 'online'
                  ? 'Telsiz & İttifaklar'
                  : shownTradeView === 'diplomacy'
                    ? 'Şehir Fraksiyonları'
                    : 'Karaborsa & Ticaret'}
              </h2>
              <div className="drawer-mode-pills">
                <button
                  type="button"
                  className={`small ${shownTradeView === 'market' ? 'primary' : ''}`}
                  onClick={() => setTradeDrawerView('market')}
                >
                  ⚖ Pazar
                </button>
                <button
                  type="button"
                  className={`small ${shownTradeView === 'diplomacy' ? 'primary' : ''}`}
                  onClick={() => setTradeDrawerView('diplomacy')}
                >
                  ⚑ Fraksiyonlar
                </button>
                <button
                  type="button"
                  className={`small ${shownTradeView === 'online' ? 'primary' : ''}`}
                  onClick={() => setTradeDrawerView('online')}
                >
                  📡 Telsiz &amp; İttifak
                </button>
              </div>
            </div>

            <TradeTab
              view={shownTradeView}
              state={state}
              dispatch={fxDispatch}
              playerId={playerId}
              playerName={playerName}
              setPlayerName={setPlayerName}
              cityState={cityState}
              wsConnected={wsConnected}
              sendRadioMessage={sendRadioMessage}
              privateRadio={turnInfo?.privateRadio ?? []}
              onReportPlayer={online ? reportPlayer : undefined}
              createCityTradeOffer={createCityTradeOffer}
              acceptCityTradeOffer={acceptCityTradeOffer}
              cancelCityTradeOffer={cancelCityTradeOffer}
              online={online}
              pacts={turnInfo?.pacts ?? []}
              pactActions={{
                proposePact,
                respondPact,
                cancelPact,
                breakPact,
                shareAllianceResource,
              }}
            />
          </aside>
        </div>
      )}

      {/* GÜNLÜK ÇEKMECESİ */}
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

      {/* DEPO / ENVANTER ÇEKMECESİ */}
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
      {guideActive && !modalOpen && !journalOpen && !tradeDrawerView && (
        <GuideSpotlight step={guide.progress.current} screen={screen} view={currentView} pulse={guidePulse} />
      )}
      {prologueOpen && <Prologue state={state} onDone={() => setPrologueOpen(false)} />}
      {activeChapter && <ChapterCinema chapterId={activeChapter} onDone={() => setActiveChapter(null)} />}
      {welcome.mounted && (
        <WelcomeModal
          initialDifficulty={difficultyOf(state)}
          onStart={onWelcomeStart}
          closing={welcome.closing}
        />
      )}

      {newGameOpen && (
        <NewGameModal
          currentDifficulty={difficultyOf(state)}
          isLocal={isLocal}
          inProgress={!state.gameOver && state.day > 1}
          onConfirm={(diff) => startFresh(diff, false)}
          onClose={() => setNewGameOpen(false)}
        />
      )}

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

      {doorVisitorOpen && doorVisitor && (
        <DoorVisitorModal
          visitor={doorVisitor}
          state={state}
          onChoose={(choiceId) => {
            dispatch({ type: 'resolveDoorVisitor', choiceId });
            setDoorVisitorOpen(false);
          }}
          onClose={() => setDoorVisitorOpen(false)}
        />
      )}

      {scavengeModalVisible && activeScavenge && (
        <ScavengeExpeditionModal
          view={activeScavenge}
          onAction={async (action) => {
            const res = await sendScavengeAction(action);
            if (res.extracted) {
              closeLiveScavenge();
              setScavengeMinimized(false);
            }
            return res;
          }}
          onClose={() => setScavengeMinimized(true)}
        />
      )}

      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}

      {lobbyOpen && online && (
        <LobbyModal
          city={cityState}
          playerId={playerId}
          playerName={playerName}
          onRename={setPlayerName}
          isLocal={isLocal}
          onSaveConfig={(cfg) => void configureLobby(cfg)}
          onRestartMatch={onRestart}
          accountEmail={turnInfo?.email ?? null}
          onRequestCode={requestAccountCode}
          onVerifyCode={verifyAccountCode}
          onLogoutAll={logoutAllDevices}
          onClose={() => setLobbyOpen(false)}
        />
      )}

      {!nightRun && !activeChapter && state.gameOver && (
        <EndingCinema state={state} onRestart={onRestart} />
      )}

      <footer className="footer muted small">
        <span>Kuşatma</span>
        <button className="link" onClick={openPrologue}>
          Önsözü izle
        </button>
        <button className="link" onClick={onRestart}>
          {isLocal && !state.gameOver ? 'Şehri sıfırla' : 'Yeni sezon başlat'}
        </button>
      </footer>
    </div>
  );
}

export default App;
