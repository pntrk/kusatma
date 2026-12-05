// Hareket ayarı: canlı sahnelerin ne kadar hareket edeceğini oyuncu seçer.
// "full": her şey, "reduced": yalnızca yumuşak ışık ve hava, "off": hiç parçacık yok.
import { useSyncExternalStore } from 'react';

export type MotionLevel = 'full' | 'reduced' | 'off';

export const MOTION_LEVELS: MotionLevel[] = ['full', 'reduced', 'off'];

export const MOTION_LABELS: Record<MotionLevel, string> = {
  full: 'Tam',
  reduced: 'Azaltılmış',
  off: 'Kapalı',
};

const KEY = 'kusatma/motion';

export function parseMotion(raw: string | null | undefined, reducedPref: boolean): MotionLevel {
  if (raw === 'full' || raw === 'reduced' || raw === 'off') return raw;
  return reducedPref ? 'reduced' : 'full';
}

export function nextMotion(level: MotionLevel): MotionLevel {
  return MOTION_LEVELS[(MOTION_LEVELS.indexOf(level) + 1) % MOTION_LEVELS.length]!;
}

function systemPrefersReduced(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function read(): MotionLevel {
  let raw: string | null = null;
  try {
    raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  } catch {
    raw = null;
  }
  return parseMotion(raw, systemPrefersReduced());
}

let current: MotionLevel | null = null;
const listeners = new Set<() => void>();

export function getMotion(): MotionLevel {
  if (current === null) {
    current = read();
    applyToDocument(current);
  }
  return current;
}

function applyToDocument(level: MotionLevel): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.motion = level;
}

export function setMotion(level: MotionLevel): void {
  current = level;
  try {
    localStorage.setItem(KEY, level);
  } catch {
    // depolama kapalıysa yalnızca bu oturum için geçerli
  }
  applyToDocument(level);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useMotion(): MotionLevel {
  return useSyncExternalStore(subscribe, getMotion, () => 'full');
}
