// Oyun durumu: kural motorunu sarar, kaydeder, ekran ve etkileşimli gece akışını tutar.
import { useCallback, useEffect, useRef, useState } from 'react';
import { newGame, tryAct } from '../rules/engine';
import { createNightSession, type NightSession } from '../rules/nightRaid';
import type { Action, GameState, InteractiveTripResult, LogEntry } from '../rules/types';

export type Screen = 'title' | 'morning' | 'day' | 'evening' | 'raid' | 'night' | 'end';

const SAVE_KEY = 'kusatma-v2/save';
const SAVE_VERSION = 2;

interface Saved {
  v: number;
  state: GameState;
  screen: Exclude<Screen, 'raid'>;
}

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Saved;
    return s.v === SAVE_VERSION ? s : null;
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  const s = load();
  return !!s && !s.state.over;
}

export function useGame() {
  const [state, setState] = useState<GameState | null>(() => load()?.state ?? null);
  const [screen, setScreen] = useState<Screen>('title');
  const [toast, setToast] = useState<string | null>(null);
  const [lastNight, setLastNight] = useState<LogEntry[]>([]);
  const [nightPrev, setNightPrev] = useState<GameState | null>(null);
  const [raidSession, setRaidSession] = useState<NightSession | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state || screen === 'title' || screen === 'raid') return;
    try {
      const saveScreen: Saved['screen'] = screen === 'night' ? 'morning' : screen;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, state, screen: saveScreen } satisfies Saved));
    } catch {
      /* depolama dolu ya da kapalı */
    }
  }, [state, screen]);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const dispatch = useCallback(
    (a: Action): boolean => {
      if (!state) return false;
      const r = tryAct(state, a);
      if (!r.ok) {
        say(r.error);
        return false;
      }
      if (a.type === 'endDay') {
        const day = state.day;
        setLastNight(r.state.log.filter((l) => l.day === day));
        setNightPrev(state);
      }
      setState(r.state);
      return true;
    },
    [state, say],
  );

  /** Akşam ekranından etkileşimli oda oda gece keşfini başlatır. */
  const startInteractiveNight = useCallback((): boolean => {
    if (!state) return false;
    const session = createNightSession(state);
    if (!session) return false;
    setRaidSession(session);
    setScreen('raid');
    return true;
  }, [state]);

  /** Etkileşimli keşif bittiğinde sonucu ana motora işleyip gece dönüş sahnesine geçer. */
  const finishInteractiveNight = useCallback(
    (result: InteractiveTripResult) => {
      setRaidSession(null);
      if (dispatch({ type: 'endDay', interactive: result })) {
        setScreen('night');
      } else {
        setScreen('evening');
      }
    },
    [dispatch],
  );

  const start = useCallback((difficulty: GameState['difficulty']) => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const s = newGame(seed, difficulty);
    setState(s);
    setLastNight([]);
    setRaidSession(null);
    setScreen('morning');
  }, []);

  const resume = useCallback(() => {
    const s = load();
    if (!s) return;
    setState(s.state);
    setRaidSession(null);
    setScreen(s.state.over ? 'end' : s.screen === 'title' ? 'morning' : s.screen);
  }, []);

  return {
    state,
    screen,
    setScreen,
    toast,
    say,
    dispatch,
    start,
    resume,
    lastNight,
    nightPrev,
    raidSession,
    setRaidSession,
    startInteractiveNight,
    finishInteractiveNight,
  };
}
