// Arayüz sesleri: dosya indirmeden Web Audio ile üretilen kısa, kuru sesler.
// Karakalem/kuşatma havasına uysun diye "dijital bip" yerine kâğıt tıkı, ahşap
// tok sesi ve alçak çan tınısı kullanılır. Ayar localStorage'da saklanır.

export type SoundCue = 'tick' | 'confirm' | 'toggle' | 'error' | 'night' | 'dawn' | 'open';

const KEY = 'kusatma/sound';
let ctx: AudioContext | null = null;
let enabled = readEnabled();
const listeners = new Set<(on: boolean) => void>();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function soundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* gizli sekme: ayar yalnızca bu oturumda kalır */
  }
  listeners.forEach((l) => l(on));
  if (on) play('toggle');
}

export function onSoundChange(l: (on: boolean) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Kısa gürültü patlaması: kâğıt / ahşap tıkı */
function noiseBurst(ac: AudioContext, at: number, dur: number, freq: number, gain: number): void {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 1.4;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(ac.destination);
  src.start(at);
}

/** Yumuşak sönümlü ton: çan / tok vuruş */
function tone(ac: AudioContext, at: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', glideTo?: number): void {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

export function play(cue: SoundCue): void {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  switch (cue) {
    case 'tick':
      noiseBurst(ac, t, 0.035, 2400, 0.16);
      break;
    case 'toggle':
      noiseBurst(ac, t, 0.03, 1800, 0.14);
      tone(ac, t, 520, 0.08, 0.035, 'triangle');
      break;
    case 'open':
      noiseBurst(ac, t, 0.09, 900, 0.08);
      break;
    case 'confirm':
      noiseBurst(ac, t, 0.04, 1200, 0.18);
      tone(ac, t, 196, 0.22, 0.09, 'triangle', 180);
      break;
    case 'error':
      tone(ac, t, 155, 0.18, 0.08, 'square', 120);
      break;
    case 'night':
      // Uzak, alçak çan: geceye geçiş
      tone(ac, t, 110, 1.6, 0.08, 'sine');
      tone(ac, t, 165, 1.3, 0.035, 'sine');
      tone(ac, t + 0.02, 262, 0.9, 0.015, 'triangle');
      break;
    case 'dawn':
      tone(ac, t, 392, 0.9, 0.04, 'sine');
      tone(ac, t + 0.14, 523, 1.1, 0.035, 'sine');
      break;
  }
}

/** Kısa titreşim (destekleyen telefonlarda): yalnızca önemli eylemlerde */
export function buzz(ms = 12): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* desteklenmiyor */
  }
}

/** Tüm düğmeler için tek dinleyici: tık sesini bileşenlere dokunmadan ekler */
export function installUiSounds(): () => void {
  const onClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement | null)?.closest('button, [role="tab"], summary');
    if (!el || (el as HTMLButtonElement).disabled) return;
    if (el.matches('.tb-end')) {
      buzz(18);
      return; // gece sesi NightSequence açılınca çalar
    }
    if (el.matches('.primary, .ns-start')) play('confirm');
    else if (el.matches('[aria-pressed], .toggle, summary')) play('toggle');
    else play('tick');
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
