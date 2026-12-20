// Kuşatma müziği: ses dosyası olmadan Web Audio ile çalınan özgün parçalar.
// Melodiler bu oyun için yazıldı; bilinen bir eserden alınmadı.
//
// İki parça var:
//  - Jenerik teması (8 ölçü, re minör): açılış, önsöz, gece ve oyun sonu varyasyonları.
//  - Alt tema (16 ölçü): gün içinde kesintisiz çalan sakin fon müziği. Her turda
//    düzenleme değişir (arpej deseni, motifin hangi çalgıda olduğu), böylece
//    uzun oturumlarda tekrar hissi azalır.
//
// Ses zinciri (mastering): çalgılar → karışım → alçak kesici, EQ (çamur ve sertlik
// kesimi) → yapıştırıcı kompresör → limitör → yumuşak kırpıcı → ses düzeyi.
// Yankı ayrı bir gönderme yolunda süzülerek eklenir. Tüm zarflar rampa ile açılıp
// kapanır (ani değer sıçraması = tıkırtı), geç kalan notalar çalınmaz.
// Müzik, efektlerden ayrı ve tamponu geniş ('playback') bir ses bağlamında çalar.

import { onAudioUnlock, readVolume, writeSetting } from './sound';

export type MusicMood = 'silence' | 'theme' | 'prologue' | 'night' | 'day';
type PlayingMood = Exclude<MusicMood, 'silence'>;

const ON_KEY = 'kusatma/music';
const VOLUME_KEY = 'kusatma/music-volume';

export const TEMPO = 52;
export const BEAT = 60 / TEMPO;
export const BEATS_PER_BAR = 4;
export const BARS = 8;
export const DAY_BARS = 16;
/** Sekizlik adım: en kısa nota süresi yarım vuruş */
const STEP = BEAT / 2;
const STEPS_PER_BAR = BEATS_PER_BAR * 2;

/** [ölçü, vuruş, MIDI notası, süre (vuruş)] */
export type NoteEvent = readonly [bar: number, beat: number, midi: number, dur: number];
type Chord = { name: string; notes: readonly number[] };

const Dm: Chord = { name: 'Dm', notes: [38, 45, 50, 53, 57] };
const Bb: Chord = { name: 'B♭', notes: [34, 41, 46, 50, 53] };
const Gm: Chord = { name: 'Gm', notes: [31, 38, 43, 46, 50] };
const F: Chord = { name: 'F', notes: [29, 36, 41, 45, 48] };
const C: Chord = { name: 'C', notes: [36, 43, 48, 52, 55] };
const A: Chord = { name: 'A', notes: [33, 40, 45, 49, 52] };
const Asus: Chord = { name: 'Asus4', notes: [33, 40, 45, 50, 52] };

/** Jenerik: i – VI – iv – i – VI – III – iv – V */
export const CHORDS: readonly Chord[] = [Dm, Bb, Gm, Dm, Bb, F, Gm, A];

/** Jenerik ana melodisi (piyano; önsözde bir oktav aşağıda çello) */
export const MELODY: readonly NoteEvent[] = [
  [0, 0, 69, 2], [0, 2, 70, 0.5], [0, 2.5, 69, 0.5], [0, 3, 65, 1],
  [1, 0, 62, 1.5], [1, 1.5, 65, 0.5], [1, 2, 74, 2],
  [2, 0, 72, 1], [2, 1, 70, 1], [2, 2, 67, 1.5], [2, 3.5, 70, 0.5],
  [3, 0, 69, 3], [3, 3, 65, 0.5], [3, 3.5, 67, 0.5],
  [4, 0, 65, 1], [4, 1, 67, 0.5], [4, 1.5, 69, 0.5], [4, 2, 70, 2],
  [5, 0, 72, 1.5], [5, 1.5, 69, 0.5], [5, 2, 65, 1], [5, 3, 60, 1],
  [6, 0, 62, 1], [6, 1, 67, 1], [6, 2, 65, 1], [6, 3, 64, 1],
  [7, 0, 61, 2], [7, 2, 64, 1], [7, 3, 69, 1],
];

/** Jenerik çello karşı ezgisi */
export const COUNTER: readonly NoteEvent[] = [
  [0, 0, 50, 2], [0, 2, 53, 2],
  [1, 0, 46, 4],
  [2, 0, 43, 2], [2, 2, 46, 2],
  [3, 0, 45, 2], [3, 2, 50, 2],
  [4, 0, 53, 2], [4, 2, 55, 2],
  [5, 0, 57, 4],
  [6, 0, 55, 2], [6, 2, 50, 2],
  [7, 0, 49, 2], [7, 2, 45, 2],
];

/** Alt tema: A bölümü (ölçü 0–7) ve B bölümü (8–15) */
export const DAY_CHORDS: readonly Chord[] = [Dm, Bb, F, C, Dm, Gm, Bb, A, Gm, Dm, Bb, F, Gm, Bb, Asus, A];

/** Alt temanın A bölümü motifi: jeneriğin açılış jestinden türetilmiş, daha sakin */
export const DAY_MOTIF_A: readonly NoteEvent[] = [
  [0, 0, 69, 1.5], [0, 1.5, 70, 0.5], [0, 2, 69, 2],
  [1, 0, 65, 2], [1, 2, 62, 2],
  [2, 0, 65, 1], [2, 1, 67, 1], [2, 2, 69, 2],
  [3, 0, 67, 3], [3, 3, 64, 1],
  [4, 0, 65, 1.5], [4, 1.5, 64, 0.5], [4, 2, 62, 2],
  [5, 0, 67, 2], [5, 2, 70, 2],
  [6, 0, 70, 1], [6, 1, 65, 1], [6, 2, 62, 2],
  [7, 0, 64, 2], [7, 2, 61, 2],
];

/** Alt temanın B bölümü: uzun notalı çello çizgisi */
export const DAY_MOTIF_B: readonly NoteEvent[] = [
  [8, 0, 62, 2], [8, 2, 58, 2],
  [9, 0, 57, 4],
  [10, 0, 58, 2], [10, 2, 62, 2],
  [11, 0, 60, 4],
  [12, 0, 62, 2], [12, 2, 65, 2],
  [13, 0, 65, 2], [13, 2, 62, 2],
  [14, 0, 62, 4],
  [15, 0, 61, 4],
];

/** Gün arpej desenleri: akor notası dizini (1..4), -1 = sus */
const ARP_PATTERNS: readonly (readonly number[])[] = [
  [1, -1, 2, 3, -1, 2, -1, -1],
  [2, 3, 4, -1, 3, -1, 2, -1],
  [1, 2, -1, 4, -1, 3, 2, -1],
];

/** Re minör (armonik ve melodik: Si ve Do diyez dahil) ses sınıfları */
export const SCALE_PCS: readonly number[] = [2, 4, 5, 7, 9, 10, 11, 0, 1];

export const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

// ---- Ayarlar ----

let enabled = readEnabled();
let volume = readVolume(VOLUME_KEY, 0.6);
const listeners = new Set<() => void>();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ON_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function musicEnabled(): boolean {
  return enabled;
}
export function musicVolume(): number {
  return volume;
}
export function onMusicChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function setMusicEnabled(on: boolean): void {
  enabled = on;
  writeSetting(ON_KEY, on ? 'on' : 'off');
  if (on) {
    const ac = musicContext();
    if (ac) {
      if (ac.state === 'suspended' && !document.hidden) {
        void ac.resume().then(() => ensureRunning(true));
      }
      ensureRunning(true);
    }
  } else {
    applyLevel(0.08);
    stopPlayer(0.12);
    stopScheduler();
    const ac = ctx;
    if (ac && ac.state === 'running') {
      window.setTimeout(() => {
        if (!enabled && ctx === ac && ac.state === 'running') void ac.suspend();
      }, 180);
    }
  }
  listeners.forEach((l) => l());
}

export function setMusicVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  writeSetting(VOLUME_KEY, String(Math.round(volume * 100) / 100));
  applyLevel(0.08);
  listeners.forEach((l) => l());
}

/** Hangi sahnede hangi müzik: App durumundan saf seçim (test edilir). */
export function pickMood(s: { prologue: boolean; welcome: boolean; night: boolean; gameOver: boolean }): MusicMood {
  if (s.prologue) return 'prologue';
  if (s.night) return 'night';
  if (s.welcome || s.gameOver) return 'theme';
  return 'day';
}

// ---- Mastering zinciri ----

type Chain = {
  ac: BaseAudioContext;
  /** Çalgıların bağlandığı karışım girişi (yankıya da gider) */
  input: GainNode;
  /** Yalnızca yankıya giden yol (uzak sesler) */
  verbIn: GainNode;
  /** Kullanıcı ses düzeyi */
  output: GainNode;
};

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Geniş, karanlık bir oda yankısı: üretilmiş, yumuşak başlayan gürültü dürtüsü */
function impulse(ac: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const pre = Math.floor(ac.sampleRate * 0.012);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const fadeIn = i < pre ? i / pre : 1;
      d[i] = (Math.random() * 2 - 1) * fadeIn * (1 - i / len) ** decay * 0.6;
    }
  }
  return buf;
}

function noise(ac: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ac);
  if (!buf) {
    const len = ac.sampleRate * 4;
    buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ac, buf);
  }
  return buf;
}

function biquad(ac: BaseAudioContext, type: BiquadFilterType, freq: number, q = 0.707, gain = 0): BiquadFilterNode {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.gain.value = gain;
  return f;
}

/** Yumuşak kırpıcı eğrisi: ±0,7'ye kadar doğrusal, sonra tanh ile ±1'e yaklaşır */
function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const knee = 0.7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= knee ? a : knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

function buildChain(ac: BaseAudioContext): Chain {
  const input = ac.createGain();
  const mix = ac.createGain();
  input.connect(mix);

  // Yankı: önce alçak ve yüksek frekansları süz, böylece bas çamuru ve tıslama birikmez
  const verbIn = ac.createGain();
  input.connect(verbIn);
  const verbHp = biquad(ac, 'highpass', 220);
  const verbLp = biquad(ac, 'lowpass', 5200);
  const verb = ac.createConvolver();
  verb.normalize = true;
  verb.buffer = impulse(ac, 3.6, 2.8);
  const verbOut = ac.createGain();
  verbOut.gain.value = 0.32;
  verbIn.connect(verbHp).connect(verbLp).connect(verb).connect(verbOut).connect(mix);

  // EQ: alt gümbürtüyü kes, 300 Hz çamurunu ve 3 kHz testere sertliğini azalt
  const hp = biquad(ac, 'highpass', 38, 0.7);
  const mud = biquad(ac, 'peaking', 320, 1.1, -3);
  const harsh = biquad(ac, 'peaking', 3200, 1.0, -2.5);
  const air = biquad(ac, 'highshelf', 9000, 0.707, -3);

  // Yapıştırıcı kompresör: yumuşak, yavaş ataklı; dinamiği korur
  const glue = ac.createDynamicsCompressor();
  glue.threshold.value = -22;
  glue.knee.value = 12;
  glue.ratio.value = 2.2;
  glue.attack.value = 0.03;
  glue.release.value = 0.35;
  const makeup = ac.createGain();
  makeup.gain.value = 1.5;

  // Limitör: tepe -3 dBFS civarında tutulur
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 2;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;

  // Son emniyet: dijital kırpılma yerine yumuşak doyma
  const clip = ac.createWaveShaper();
  clip.curve = softClipCurve();
  clip.oversample = '4x';

  const output = ac.createGain();
  output.gain.value = 0;
  mix.connect(hp).connect(mud).connect(harsh).connect(air).connect(glue).connect(makeup).connect(limiter).connect(clip).connect(output);
  output.connect(ac.destination);
  return { ac, input, verbIn, output };
}

// ---- Çalgılar ----

/** Piyano benzeri: birkaç kısmi ton, kısa doğrusal atak, uzun sönüm */
function piano(ac: BaseAudioContext, out: AudioNode, at: number, midi: number, dur: number, vel: number): void {
  const f = mtof(midi);
  const tail = Math.min(5, 1.4 + dur * BEAT * 1.2);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vel, at + 0.006);
  g.gain.exponentialRampToValueAtTime(vel * 0.32, at + 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, at + tail);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(7000, f * 7), at);
  lp.frequency.exponentialRampToValueAtTime(Math.max(280, f * 1.6), at + tail);
  lp.connect(g).connect(out);
  const partials: [number, number, OscillatorType][] = [
    [1, 1, 'triangle'],
    [2.002, 0.28, 'sine'],
    [3.006, 0.08, 'sine'],
  ];
  for (const [mult, amp, type] of partials) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f * mult;
    const pg = ac.createGain();
    pg.gain.value = amp;
    o.connect(pg).connect(lp);
    o.start(at);
    o.stop(at + tail + 0.05);
  }
}

/** Çello benzeri: süzülmüş iki testere dişi, yavaş atak, gecikmeli vibrato; zarf yalnızca rampalarla */
function cello(ac: BaseAudioContext, out: AudioNode, at: number, midi: number, dur: number, vel: number): void {
  const f = mtof(midi);
  const len = dur * BEAT;
  const attack = Math.min(0.5, len * 0.45);
  const release = 1.0;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vel, at + attack);
  g.gain.linearRampToValueAtTime(vel * 0.82, at + Math.max(attack + 0.05, len));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len + release);
  const lp = biquad(ac, 'lowpass', Math.min(1800, f * 4.5), 0.6);
  lp.connect(g).connect(out);
  const vib = ac.createOscillator();
  vib.frequency.value = 5 + Math.random() * 0.6;
  const vibAmt = ac.createGain();
  vibAmt.gain.setValueAtTime(0, at);
  vibAmt.gain.linearRampToValueAtTime(f * 0.005, at + Math.min(1, len * 0.6));
  vib.connect(vibAmt);
  const end = at + len + release + 0.05;
  for (const det of [-5, 5]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = det;
    vibAmt.connect(o.frequency);
    const og = ac.createGain();
    og.gain.value = 0.5;
    o.connect(og).connect(lp);
    o.start(at);
    o.stop(end);
  }
  vib.start(at);
  vib.stop(end);
}

/** Ped / drone: akor seslerini yavaşça açılıp kapanan süzgeçle tutar */
function pad(ac: BaseAudioContext, out: AudioNode, at: number, notes: readonly number[], len: number, vel: number, cutoff: number): void {
  const lp = biquad(ac, 'lowpass', cutoff * 0.6, 0.5);
  lp.frequency.setValueAtTime(cutoff * 0.6, at);
  lp.frequency.linearRampToValueAtTime(cutoff, at + len * 0.5);
  lp.frequency.linearRampToValueAtTime(cutoff * 0.6, at + len + 1.8);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vel, at + 1.8);
  g.gain.linearRampToValueAtTime(vel, at + len);
  g.gain.linearRampToValueAtTime(0, at + len + 2.2);
  lp.connect(g).connect(out);
  const end = at + len + 2.3;
  const per = ac.createGain();
  per.gain.value = 1 / notes.length;
  per.connect(lp);
  for (const m of notes) {
    for (const det of [-6, 6]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      o.connect(per);
      o.start(at);
      o.stop(end);
    }
  }
}

/** Çok uzaktan top: boğuk gürleme, çoğu yankıdan gelir; ani tepe yok */
function distantRumble(ac: BaseAudioContext, chain: Chain, bus: AudioNode, at: number, vel: number): void {
  const dur = 3.4;
  const src = ac.createBufferSource();
  src.buffer = noise(ac);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.5;
  lp.frequency.setValueAtTime(220, at);
  lp.frequency.exponentialRampToValueAtTime(60, at + dur);
  const hp = biquad(ac, 'highpass', 45);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vel, at + 0.09);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  const pan = ac.createStereoPanner();
  pan.pan.value = Math.random() * 1.2 - 0.6;
  src.connect(lp).connect(hp).connect(g).connect(pan);
  // Az kuru ses, çok yankı: "uzakta" hissi
  const dry = ac.createGain();
  dry.gain.value = 0.35;
  pan.connect(dry).connect(bus);
  const wet = ac.createGain();
  wet.gain.value = 0.9;
  pan.connect(wet).connect(chain.verbIn);
  const offset = Math.random() * 0.5;
  src.start(at, offset, dur + 0.05);
}

// ---- Düzenleyici (scheduler) ----

type Player = {
  mood: PlayingMood;
  bus: GainNode;
  step: number;
  nextTime: number;
  nextRumble: number;
  loop: number;
  /** Giriş rampasının başı ve sonu: kesinti anındaki değeri hesaplamak için */
  fadeFrom: number;
  fadeTo: number;
};

const MOOD_GAIN: Record<PlayingMood, number> = { theme: 1, prologue: 0.95, night: 0.9, day: 0.72 };
const LOOP_BARS: Record<PlayingMood, number> = { theme: BARS, prologue: BARS, night: BARS, day: DAY_BARS };

function stepsOf(events: readonly NoteEvent[]): Map<number, NoteEvent[]> {
  const map = new Map<number, NoteEvent[]>();
  for (const e of events) {
    const step = (e[0] * BEATS_PER_BAR + e[1]) * 2;
    const list = map.get(step) ?? [];
    list.push(e);
    map.set(step, list);
  }
  return map;
}
const MELODY_STEPS = stepsOf(MELODY);
const COUNTER_STEPS = stepsOf(COUNTER);
const DAY_A_STEPS = stepsOf(DAY_MOTIF_A);
const DAY_B_STEPS = stepsOf(DAY_MOTIF_B);

/** Hafif insan dokunuşu: zamanlama ±8 ms, güç ±%15 */
const human = (at: number) => at + (Math.random() - 0.5) * 0.016;
const vary = (v: number) => v * (0.85 + Math.random() * 0.3);

function scheduleStep(ac: BaseAudioContext, chain: Chain, p: Player, at: number): void {
  const loopSteps = LOOP_BARS[p.mood] * STEPS_PER_BAR;
  const s = p.step % loopSteps;
  const bar = Math.floor(s / STEPS_PER_BAR);
  const inBar = s % STEPS_PER_BAR;
  const beat = inBar / 2;
  const out = p.bus;
  const barLen = BEAT * BEATS_PER_BAR;

  if (p.mood === 'theme') {
    const chord = CHORDS[bar]!;
    if (inBar === 0) pad(ac, out, at, chord.notes.slice(1, 4), barLen, 0.05, 900);
    if (inBar % 2 === 0) {
      const lh = [chord.notes[1]! + 12, chord.notes[2]! + 12, chord.notes[3]! + 12, chord.notes[2]! + 12][beat]!;
      piano(ac, out, human(at), lh, 1, vary(0.05));
    }
    for (const [, , midi, dur] of MELODY_STEPS.get(s) ?? []) piano(ac, out, human(at), midi, dur, vary(0.13));
    if (p.loop % 2 === 1) for (const [, , midi, dur] of COUNTER_STEPS.get(s) ?? []) cello(ac, out, at, midi, dur, 0.075);
  } else if (p.mood === 'prologue') {
    const chord = CHORDS[bar]!;
    if (inBar === 0) pad(ac, out, at, chord.notes.slice(0, 3), barLen, 0.06, 520);
    for (const [, , midi, dur] of MELODY_STEPS.get(s) ?? []) cello(ac, out, at, midi - 12, dur, 0.09);
    if (inBar === 0 || inBar === 5) piano(ac, out, human(at), chord.notes[3]! + 12, 2, vary(0.04));
  } else if (p.mood === 'night') {
    const chord = CHORDS[bar]!;
    if (inBar === 0 && bar % 2 === 0) pad(ac, out, at, [38, 45, chord.notes[2]!], barLen * 2, 0.08, 380);
    if (inBar % 2 === 0 && Math.random() < 0.22) {
      const pick = chord.notes[2 + Math.floor(Math.random() * 3)]! + 24;
      piano(ac, out, human(at), pick, 2, vary(0.045));
    }
  } else {
    // Alt tema: tur 0 sade giriş, sonra üç düzenleme sırayla döner
    const chord = DAY_CHORDS[bar]!;
    const variant = p.loop === 0 ? 0 : 1 + ((p.loop - 1) % 3);
    if (inBar === 0) pad(ac, out, at, chord.notes.slice(1, 4), barLen, 0.045, 700);
    if (variant > 0 && inBar === 0) cello(ac, out, at, chord.notes[0]! + 12, 4, 0.04);
    const pattern = ARP_PATTERNS[(p.loop + (bar >= 8 ? 1 : 0)) % ARP_PATTERNS.length]!;
    const idx = pattern[inBar]!;
    const density = variant === 0 ? 0.55 : variant === 2 ? 0.85 : 0.7;
    if (idx > 0 && Math.random() < density) piano(ac, out, human(at), chord.notes[idx]! + 12, 1.5, vary(0.04));
    if (variant === 1) {
      for (const [, , midi, dur] of DAY_A_STEPS.get(s) ?? []) piano(ac, out, human(at), midi, dur, vary(0.085));
      for (const [, , midi, dur] of DAY_B_STEPS.get(s) ?? []) cello(ac, out, at, midi, dur, 0.06);
    } else if (variant === 3) {
      for (const [, , midi, dur] of DAY_A_STEPS.get(s) ?? []) cello(ac, out, at, midi - 12, dur, 0.065);
      for (const [, , midi, dur] of DAY_B_STEPS.get(s) ?? []) piano(ac, out, human(at), midi + 12, dur, vary(0.07));
    }
  }

  // Uzak gürleme: gece arada bir, önsözde seyrek; gün ve jenerikte yok
  if ((p.mood === 'night' || p.mood === 'prologue') && at >= p.nextRumble) {
    distantRumble(ac, chain, out, at, p.mood === 'night' ? 0.16 + Math.random() * 0.1 : 0.12);
    p.nextRumble = at + (p.mood === 'night' ? 10 + Math.random() * 14 : 16 + Math.random() * 18);
  }

  p.step++;
  if (p.step % loopSteps === 0) p.loop++;
}

// ---- Canlı çalma ----

let ctx: AudioContext | null = null;
let chain: Chain | null = null;
let player: Player | null = null;
let currentMood: MusicMood = 'silence';
let timer: number | null = null;
let hooked = false;

/** Tanılama: zamanında çalınan ve geç kaldığı için atlanan adımlar */
export const musicStats = { scheduled: 0, skipped: 0 };

/** Ne kadar ileriyi şimdiden dizeriz: ana iş parçacığı takılsa bile ses kesilmesin */
const LOOKAHEAD = 1.6;
/** Bundan daha yakın bir adımı dizmek, atağı geçmişte bırakıp tıkırtı yapar: atla */
const MIN_LEAD = 0.04;

function level(): number {
  return enabled ? volume * 0.9 : 0;
}

function applyLevel(time: number): void {
  if (!chain || !ctx) return;
  const now = ctx.currentTime;
  const g = chain.output.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(level(), now + Math.max(0.02, time));
}

function stopScheduler(): void {
  if (timer != null) {
    window.clearInterval(timer);
    timer = null;
  }
}

function musicContext(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    // Geniş tampon: arayüz yoğunken bile ses sürücüsü aç kalmasın (çıtırtı olmasın)
    ctx = new Ctor({ latencyHint: 'playback' });
  } catch {
    ctx = new Ctor();
  }
  chain = buildChain(ctx);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (enabled && currentMood !== 'silence') {
      void ctx.resume().then(() => ensureRunning(false));
    }
  });
  return ctx;
}

function tick(): void {
  if (!ctx || !chain || !player || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  while (player.nextTime < now + LOOKAHEAD) {
    if (player.nextTime < now + MIN_LEAD) {
      // Geç kalındı (sekme askıdaydı ya da sayfa takıldı): notayı çalma, ilerle
      player.step++;
      const loopSteps = LOOP_BARS[player.mood] * STEPS_PER_BAR;
      if (player.step % loopSteps === 0) player.loop++;
      musicStats.skipped++;
    } else {
      scheduleStep(ctx, chain, player, player.nextTime);
      musicStats.scheduled++;
    }
    player.nextTime += STEP;
  }
}

function stopPlayer(fade: number): void {
  if (!player || !ctx) return;
  const { bus, fadeFrom, fadeTo, mood } = player;
  const now = ctx.currentTime;
  const g = bus.gain;
  // cancelAndHoldAtTime tarayıcılarda tutarsız (Chrome'da anlık düşüş ölçüldü):
  // o anki değeri kendimiz hesaplayıp oradan rampalarız.
  const target = MOOD_GAIN[mood];
  const v = now >= fadeTo ? target : target * Math.max(0, (now - fadeFrom) / (fadeTo - fadeFrom));
  g.cancelScheduledValues(now);
  g.setValueAtTime(v, now);
  g.linearRampToValueAtTime(0, now + fade);
  window.setTimeout(() => bus.disconnect(), (fade + LOOKAHEAD + 2) * 1000);
  player = null;
}

function startPlayer(mood: PlayingMood, fast = false): void {
  if (!ctx || !chain) return;
  const bus = ctx.createGain();
  const now = ctx.currentTime;
  const target = MOOD_GAIN[mood];
  const fadeDur = fast ? 0.45 : mood === 'night' ? 2.2 : 3.0;
  const fadeTo = now + fadeDur;
  bus.gain.setValueAtTime(0, now);
  bus.gain.linearRampToValueAtTime(target, fadeTo);
  bus.connect(chain.input);
  player = {
    mood,
    bus,
    step: 0,
    nextTime: now + (fast ? 0.08 : 0.18),
    nextRumble: now + 6,
    loop: 0,
    fadeFrom: now,
    fadeTo,
  };
  if (timer == null) timer = window.setInterval(tick, 100);
  tick();
}

function ensureRunning(fast = false): void {
  if (!ctx) return;
  if (!enabled || currentMood === 'silence') {
    applyLevel(0.12);
    stopPlayer(0.25);
    stopScheduler();
    return;
  }
  applyLevel(fast ? 0.12 : 0.4);
  if (player?.mood === currentMood) {
    if (timer == null) timer = window.setInterval(tick, 100);
    tick();
    return;
  }
  // Sahneler arası yumuşak geçiş: eski parça söner, yenisi girer
  stopPlayer(fast ? 0.2 : 2.4);
  startPlayer(currentMood, fast);
}

/**
 * Sahnenin müziğini seçer. Tarayıcı kuralı gereği müzik ilk dokunuşta başlar.
 * Aynı sahne tekrar istenirse müzik kesilmeden sürer.
 */
export function setMusicMood(mood: MusicMood): void {
  currentMood = mood;
  if (!hooked) {
    hooked = true;
    // Dokunuş/tıklama anında çağrılır: bağlam kullanıcı etkileşimiyle oluşturulup açılır
    onAudioUnlock(() => {
      if (!enabled || currentMood === 'silence') return;
      const ac = musicContext();
      if (!ac) return;
      if (ac.state === 'suspended' && !document.hidden) {
        void ac.resume().then(() => ensureRunning(false));
      } else if (ac.state === 'running') {
        ensureRunning(false);
      }
    });
  }
  ensureRunning(false);
}

/** Ayar menüsünden: müzik yeniden açılınca hemen duyulsun */
export function previewMusic(): void {
  if (!enabled) return;
  const ac = musicContext();
  if (!ac) return;
  if (ac.state === 'suspended' && !document.hidden) {
    void ac.resume().then(() => ensureRunning(true));
  }
  ensureRunning(true);
}

/** Tanılama ve kayıt testleri için son çıkış düğümü */
export function musicOutput(): AudioNode | null {
  return chain?.output ?? null;
}

/**
 * Bir varyasyonu verilen bağlama (ör. OfflineAudioContext) baştan sona dizer.
 * Önizleme dosyası üretmek ve tıkırtı/kırpılma ölçmek için kullanılır.
 */
export function renderMood(ac: BaseAudioContext, mood: PlayingMood, seconds: number, vol = 0.6): void {
  const c = buildChain(ac);
  c.output.gain.value = vol * 0.9;
  const bus = ac.createGain();
  const target = MOOD_GAIN[mood];
  bus.gain.setValueAtTime(0, 0);
  bus.gain.linearRampToValueAtTime(target, 3);
  bus.gain.setValueAtTime(target, Math.max(3, seconds - 4));
  bus.gain.linearRampToValueAtTime(0, seconds);
  bus.connect(c.input);
  const p: Player = { mood, bus, step: 0, nextTime: 0.2, nextRumble: 6, loop: 0, fadeFrom: 0, fadeTo: 3 };
  while (p.nextTime < seconds - 4) {
    scheduleStep(ac, c, p, p.nextTime);
    p.nextTime += STEP;
  }
}
