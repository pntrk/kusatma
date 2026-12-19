// Oyun durumu: kural motorunu sarar, kaydeder, ekran akışını tutar.
import { useCallback, useEffect, useRef, useState } from 'react';
import { newGame, tryAct } from '../rules/engine';
import type { Action, GameState, LogEntry } from '../rules/types';

export type Screen = 'title' | 'morning' | 'day' | 'evening' | 'night' | 'end';

const SAVE_KEY = 'kusatma-v2/save';
const SAVE_VERSION = 1;

interface Saved {
  v: number;
  state: GameState;
  screen: Screen;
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
  /** Son gecenin kayıtları (gece sahnesi ve sabah raporu bunları gösterir). */
  const [lastNight, setLastNight] = useState<LogEntry[]>([]);
  /** Gece çözülmeden hemen önceki durum (gece sahnesi kimin çıktığını buradan okur). */
  const [nightPrev, setNightPrev] = useState<GameState | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state || screen === 'title') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, state, screen: screen === 'night' ? 'morning' : screen } satisfies Saved));
    } catch {
      /* depolama dolu ya da kapalı */
    }
  }, [state, screen]);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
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

  const start = useCallback((difficulty: GameState['difficulty']) => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const s = newGame(seed, difficulty);
    setState(s);
    setLastNight([]);
    setScreen('morning');
  }, []);

  const resume = useCallback(() => {
    const s = load();
    if (!s) return;
    setState(s.state);
    // Kayıttan dönünce dün gecenin raporu boş kalmasın: günlükten yeniden kur.
    setLastNight(s.state.log.filter((l) => l.day === s.state.day - 1));
    setScreen(s.state.over ? 'end' : s.screen === 'title' ? 'morning' : s.screen);
  }, []);

  return { state, screen, setScreen, dispatch, toast, say, start, resume, lastNight, nightPrev };
}
