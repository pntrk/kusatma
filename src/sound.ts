// Arayüz sesleri: dosya indirmeden Web Audio ile üretilen kısa, kuru sesler.
// Karakalem/kuşatma havasına uysun diye "dijital bip" yerine kâğıt tıkı, ahşap
// tok sesi ve alçak çan tınısı kullanılır. Ayar localStorage'da saklanır.

export type SoundCue =
  | 'tick'
  | 'confirm'
  | 'toggle'
  | 'error'
  | 'night'
  | 'dawn'
  | 'open'
  | 'bang'
  | 'shots'
  | 'distant'
  | 'knock'
  | 'step'
  | 'lockpick'
  | 'console';

const KEY = 'kusatma/sound';
const VOLUME_KEY = 'kusatma/sound-volume';
let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let enabled = readEnabled();
let volume = readVolume(VOLUME_KEY, 0.8);
const listeners = new Set<(on: boolean) => void>();
const unlockListeners = new Set<(ac: AudioContext) => void>();

/** 0..1 arası ses düzeyini okur; bozuk değerde varsayılana döner. */
export function readVolume(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const v = Number(raw);
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  } catch {
    return fallback;
  }
}

export function writeSetting(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* gizli sekme: ayar yalnızca bu oturumda kalır */
  }
}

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
  writeSetting(KEY, on ? 'on' : 'off');
  if (sfxBus && ctx) {
    const now = ctx.currentTime;
    sfxBus.gain.cancelScheduledValues(now);
    sfxBus.gain.setValueAtTime(sfxBus.gain.value, now);
    sfxBus.gain.linearRampToValueAtTime(on ? volume : 0, now + 0.025);
  }
  listeners.forEach((l) => l(on));
  if (on) play('toggle');
}

export function soundVolume(): number {
  return volume;
}

export function setSoundVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  writeSetting(VOLUME_KEY, String(Math.round(volume * 100) / 100));
  if (sfxBus && ctx) {
    const now = ctx.currentTime;
    sfxBus.gain.cancelScheduledValues(now);
    sfxBus.gain.setValueAtTime(sfxBus.gain.value, now);
    sfxBus.gain.linearRampToValueAtTime(enabled ? volume : 0, now + 0.04);
  }
  listeners.forEach((l) => l(enabled));
}

export function onSoundChange(l: (on: boolean) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * Ortak ses bağlamı (efektler). Tarayıcılar otomatik oynatmayı
 * engellediği için yalnızca bir kullanıcı etkileşiminden sonra oluşturulur.
 */
export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    sfxBus = ctx.createGain();
    sfxBus.gain.value = enabled ? volume : 0;
    sfxBus.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  return ctx;
}

/** Bağlam hazır olduğunda (ilk etkileşim) çağrılır; hazırsa hemen çağrılır. */
export function onAudioUnlock(l: (ac: AudioContext) => void): () => void {
  if (ctx) l(ctx);
  unlockListeners.add(l);
  return () => unlockListeners.delete(l);
}

let unlocked = false;
/** İlk dokunuş/tıklama/tuşta ses bağlamını açar; askıda kalırsa sonraki etkileşimde yeniden dener. */
export function installAudioUnlock(): () => void {
  const unlock = () => {
    const ac = audioContext();
    if (!ac) return;
    if (ac.state === 'suspended' && !document.hidden) {
      void ac.resume().then(() => {
        unlocked = ac.state === 'running';
        unlockListeners.forEach((l) => l(ac));
      });
    }
    if (!unlocked || ac.state !== 'running') {
      if (ac.state === 'running') unlocked = true;
      unlockListeners.forEach((l) => l(ac));
    }
  };
  const onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (enabled) void ctx.resume();
  };
  const opts = { capture: true } as const;
  window.addEventListener('pointerdown', unlock, opts);
  window.addEventListener('click', unlock, opts);
  window.addEventListener('touchend', unlock, opts);
  window.addEventListener('keydown', unlock, opts);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    window.removeEventListener('pointerdown', unlock, opts);
    window.removeEventListener('click', unlock, opts);
    window.removeEventListener('touchend', unlock, opts);
    window.removeEventListener('keydown', unlock, opts);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

function audio(): AudioContext | null {
  return audioContext();
}

function out(ac: AudioContext): AudioNode {
  return sfxBus ?? ac.destination;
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
  src.connect(bp).connect(g).connect(out(ac));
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
  osc.connect(g).connect(out(ac));
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function playNow(ac: AudioContext, cue: SoundCue): void {
  if (!enabled || volume <= 0) return;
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
    case 'bang':
      // Kapıya vurulan levye: üç tok darbe
      for (let i = 0; i < 3; i++) {
        noiseBurst(ac, t + i * 0.22, 0.12, 180, 0.32);
        tone(ac, t + i * 0.22, 70, 0.18, 0.09, 'sine', 50);
      }
      break;
    case 'shots':
      // Yakın atışlar: kuru, kısa patlamalar
      for (const d of [0, 0.16, 0.5, 0.62, 0.95]) noiseBurst(ac, t + d, 0.07, 1400, 0.3);
      break;
    case 'distant':
      // Uzak mahallede çatışma
      for (const d of [0, 0.35, 0.48, 1.1]) noiseBurst(ac, t + d, 0.1, 600, 0.06);
      break;
    case 'knock':
      // Kapı tıklatma: üç kuru ahşap/çelik vuruşu
      for (let i = 0; i < 3; i++) {
        noiseBurst(ac, t + i * 0.18, 0.06, 420, 0.22);
        tone(ac, t + i * 0.18, 118, 0.09, 0.06, 'triangle', 86);
      }
      break;
    case 'step':
      // Karanlıkta iki hafif ayak sesi
      noiseBurst(ac, t, 0.045, 520, 0.12);
      noiseBurst(ac, t + 0.16, 0.045, 480, 0.1);
      break;
    case 'lockpick':
      // Metal kilit çıtırtısı
      noiseBurst(ac, t, 0.03, 3200, 0.16);
      tone(ac, t + 0.05, 880, 0.06, 0.03, 'triangle', 1240);
      noiseBurst(ac, t + 0.12, 0.04, 2600, 0.14);
      break;
    case 'console':
      // Sakin teselli tınısı: sıcak alçak akor
      tone(ac, t, 261.6, 0.55, 0.045, 'sine');
      tone(ac, t + 0.08, 329.6, 0.65, 0.04, 'sine');
      break;
  }
}

export function play(cue: SoundCue): void {
  if (!enabled || volume <= 0) return;
  const ac = audio();
  if (!ac) return;
  if (ac.state === 'suspended') {
    void ac.resume().then(() => {
      if (ac.state === 'running') playNow(ac, cue);
    });
    return;
  }
  playNow(ac, cue);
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
    if (el.matches('[data-audio-toggle="sound"]')) return; // ses anahtarı kendi açılış sesini çalar, kapatırken susar
    if (el.matches('.tb-end')) {
      buzz(18);
      return; // gece sesi NightSequence açılınca çalar
    }
    if (el.matches('.primary, .is-primary, .ns-start')) play('confirm');
    else if (el.matches('[aria-pressed], .toggle, summary')) play('toggle');
    else play('tick');
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
