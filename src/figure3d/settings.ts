// 3B figür ayarı ve motorun tembel yüklenmesi (three.js ana pakete girmez).
import { useSyncExternalStore } from 'react';

export type FigureMode = '3d' | '2d';
export type EngineStatus = 'idle' | 'loading' | 'ready' | 'failed';

const KEY = 'kusatma/figures';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function parseFigureMode(raw: string | null | undefined): FigureMode {
  return raw === '2d' ? '2d' : '3d';
}

let mode: FigureMode | null = null;
export function getFigureMode(): FigureMode {
  if (mode === null) {
    try {
      mode = parseFigureMode(typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null);
    } catch {
      mode = '3d';
    }
  }
  return mode;
}

export function setFigureMode(m: FigureMode): void {
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // depolama kapalı: yalnız bu oturum
  }
  emit();
}

export function useFigureMode(): FigureMode {
  return useSyncExternalStore(subscribe, getFigureMode, () => '3d');
}

let webgl: boolean | null = null;
export function supportsWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

type EngineModule = typeof import('./engine');
let status: EngineStatus = 'idle';
let mod: EngineModule | null = null;

export function engineStatus(): EngineStatus {
  return status;
}

export function useEngineStatus(): EngineStatus {
  return useSyncExternalStore(subscribe, engineStatus, () => 'idle');
}

export function engineModule(): EngineModule | null {
  return mod;
}

export function loadEngine(): void {
  if (status !== 'idle') return;
  if (!supportsWebGL()) {
    status = 'failed';
    emit();
    return;
  }
  status = 'loading';
  emit();
  import('./engine')
    .then((m) => {
      mod = m;
      status = 'ready';
      emit();
    })
    .catch(() => {
      status = 'failed';
      emit();
    });
}

/** GPU bağlamı kaybolursa tüm figürler SVG'ye döner. */
export function markEngineFailed(): void {
  status = 'failed';
  emit();
}
