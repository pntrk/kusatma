// Kuşatma tema müziği: ses dosyası olmadan Web Audio ile çalınan özgün bir parça.
// Re minör, yavaş (52 vuruş/dk) 8 ölçülük bir döngü. Piyano benzeri sönümlü
// tonlar, çello benzeri yaylı ses, alçak bir drone ve uzaktan gelen top sesleri.
// Melodi bu oyun için yazıldı; bilinen bir eserden alınmadı.
//
// Sahneye göre üç varyasyon çalar:
//  - theme:    açılış/karşılama ve oyun sonu. Piyano melodisi, ikinci turda çello eşliği.
//  - prologue: önsöz. Melodiyi çello taşır, piyano seyrek, uzakta toplar.
//  - night:    gece sahnesi. Karanlık drone, dağınık yüksek piyano notaları, sık toplar.
//  - silence:  oyun sırasında müzik susar (yalnızca arayüz sesleri).

import { audioContext, onAudioUnlock, readVolume, writeSetting } from './sound';

export type MusicMood = 'silence' | 'theme' | 'prologue' | 'night';

const ON_KEY = 'kusatma/music';
const VOLUME_KEY = 'kusatma/music-volume';

export const TEMPO = 52;
export const BEAT = 60 / TEMPO;
export const BARS = 8;
export const BEATS_PER_BAR = 4;
/** Sekizlik adım: en kısa nota süresi yarım vuruş */
const STEP = BEAT / 2;
const STEPS_PER_LOOP = BARS * BEATS_PER_BAR * 2;

/** [ölçü, vuruş, MIDI notası, süre (vuruş)] */
export type NoteEvent = readonly [bar: number, beat: number, midi: number, dur: number];

/** Ölçü başına akor: kök ve akor sesleri (MIDI). i – VI – iv – i – VI – III – iv – V */
export const CHORDS: readonly { name: string; notes: readonly number[] }[] = [
  { name: 'Dm', notes: [38, 45, 50, 53, 57] },
  { name: 'B♭', notes: [34, 41, 46, 50, 53] },
  { name: 'Gm', notes: [31, 38, 43, 46, 50] },
  { name: 'Dm', notes: [38, 45, 50, 53, 57] },
  { name: 'B♭', notes: [34, 41, 46, 50, 53] },
  { name: 'F', notes: [29, 36, 41, 45, 48] },
  { name: 'Gm', notes: [31, 38, 43, 46, 50] },
  { name: 'A', notes: [33, 40, 45, 49, 52] },
];

/** Ana melodi (piyano; önsözde bir oktav aşağıda çello) */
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

/** Çello karşı ezgisi: yarım notalarla inen bir bas çizgisi */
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

/** Re minör (armonik: Do diyez dahil) ses sınıfları */
export const SCALE_PCS: readonly number[] = [2, 4, 5, 7, 9, 10, 0, 1];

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
  applyLevel(1.2);
  if (on) ensureRunning();
  else stopPlayer(1.2);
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
  return 'silence';
}

// ---- Ses zinciri ----

type Chain = { ac: BaseAudioContext; master: GainNode; dry: GainNode };
let chain: (Chain & { ac: AudioContext }) | null = null;

/** Geniş, karanlık bir oda yankısı: üretilmiş gürültü dürtüsü */
function impulse(ac: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

function getChain(ac: AudioContext): Chain {
  if (chain && chain.ac === ac) return chain;
  chain = { ...buildChain(ac), ac };
  return chain;
}

function buildChain(ac: BaseAudioContext): Chain {
  const master = ac.createGain();
  master.gain.value = 0;
  // Ani top sesleri ve üst üste binen notalar patlamasın diye yumuşak sınırlayıcı
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 10;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.01;
  limiter.release.value = 0.4;
  master.connect(limiter).connect(ac.destination);
  const verb = ac.createConvolver();
  verb.buffer = impulse(ac, 4.2, 2.6);
  const wet = ac.createGain();
  wet.gain.value = 0.55;
  verb.connect(wet).connect(master);
  const dry = ac.createGain();
  dry.connect(master);
  // Kuru sesin tamamı aynı zamanda yankıya da gider
  dry.connect(verb);
  return { ac, master, dry };
}

function level(): number {
  return enabled ? volume * MASTER : 0;
}

function applyLevel(time: number): void {
  if (!chain) return;
  chain.master.gain.setTargetAtTime(level(), chain.ac.currentTime, time);
}

// ---- Çalgılar ----

/** Piyano benzeri: birkaç kısmi ton, hızlı atak, uzun sönüm */
function piano(ac: BaseAudioContext, out: AudioNode, at: number, midi: number, dur: number, vel: number): void {
  const f = mtof(midi);
  const g = ac.createGain();
  const tail = Math.min(6, 1.6 + dur * BEAT * 1.4);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vel, at + 0.008);
  g.gain.exponentialRampToValueAtTime(vel * 0.35, at + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, at + tail);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(9000, f * 9), at);
  lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2), at + tail);
  lp.connect(g).connect(out);
  const partials: [number, number, OscillatorType][] = [
    [1, 1, 'triangle'],
    [2.003, 0.35, 'sine'],
    [3.01, 0.12, 'sine'],
  ];
  for (const [mult, amp, type] of partials) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f * mult;
    const pg = ac.createGain();
    pg.gain.value = amp;
    o.connect(pg).connect(lp);
    o.start(at);
    o.stop(at + tail + 0.1);
  }
}

/** Çello benzeri: süzülmüş testere dişi, yavaş atak, gecikmeli titreşim (vibrato) */
function cello(ac: BaseAudioContext, out: AudioNode, at: number, midi: number, dur: number, vel: number): void {
  const f = mtof(midi);
  const len = dur * BEAT;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = f;
  const o2 = ac.createOscillator();
  o2.type = 'sawtooth';
  o2.frequency.value = f;
  o2.detune.value = 7;
  const vib = ac.createOscillator();
  vib.frequency.value = 5.2;
  const vibAmt = ac.createGain();
  vibAmt.gain.setValueAtTime(0, at);
  vibAmt.gain.linearRampToValueAtTime(f * 0.006, at + Math.min(0.9, len * 0.6));
  vib.connect(vibAmt);
  vibAmt.connect(o.frequency);
  vibAmt.connect(o2.frequency);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(2400, f * 5);
  lp.Q.value = 0.8;
  const g = ac.createGain();
  const attack = Math.min(0.45, len * 0.4);
  const release = 0.9;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vel, at + attack);
  g.gain.setValueAtTime(vel * 0.85, at + Math.max(attack, len - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len + release);
  o.connect(lp);
  o2.connect(lp);
  lp.connect(g).connect(out);
  const end = at + len + release + 0.1;
  for (const n of [o, o2, vib]) {
    n.start(at);
    n.stop(end);
  }
}

/** Alçak drone / ped: akor seslerini yavaşça açılıp kapanan süzgeçle tutar */
function pad(ac: BaseAudioContext, out: AudioNode, at: number, notes: readonly number[], len: number, vel: number, cutoff: number): void {
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(cutoff * 0.6, at);
  lp.frequency.linearRampToValueAtTime(cutoff, at + len * 0.5);
  lp.frequency.linearRampToValueAtTime(cutoff * 0.6, at + len + 1.5);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vel, at + 1.6);
  g.gain.setValueAtTime(vel, at + len);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len + 2.2);
  lp.connect(g).connect(out);
  const end = at + len + 2.4;
  for (const m of notes) {
    for (const det of [-6, 6]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      const og = ac.createGain();
      og.gain.value = 1 / notes.length;
      o.connect(og).connect(lp);
      o.start(at);
      o.stop(end);
    }
  }
}

/** Uzaktan top / patlama: boğuk gümleme + alçak gürültü kuyruğu, rastgele yönden */
function cannon(ac: BaseAudioContext, out: AudioNode, at: number, vel: number): void {
  const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const dest: AudioNode = pan ?? out;
  if (pan) {
    pan.pan.value = Math.random() * 1.4 - 0.7;
    pan.connect(out);
  }
  const thump = ac.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(62, at);
  thump.frequency.exponentialRampToValueAtTime(26, at + 1.1);
  const tg = ac.createGain();
  tg.gain.setValueAtTime(0.0001, at);
  tg.gain.exponentialRampToValueAtTime(vel, at + 0.04);
  tg.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
  thump.connect(tg).connect(dest);
  thump.start(at);
  thump.stop(at + 1.5);

  const dur = 3.2;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(260, at);
  lp.frequency.exponentialRampToValueAtTime(70, at + dur);
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, at);
  ng.gain.exponentialRampToValueAtTime(vel * 0.9, at + 0.06);
  ng.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(lp).connect(ng).connect(dest);
  src.start(at);
}

// ---- Düzenleyici (scheduler) ----

type Player = { mood: MusicMood; bus: GainNode; step: number; nextTime: number; nextCannon: number; loop: number };
let player: Player | null = null;
let currentMood: MusicMood = 'silence';
let timer: number | null = null;
let unlockHooked = false;

const LOOKAHEAD = 0.7;
/** %100 ayarda tepe yaklaşık -6 dBFS; efektlerin altında kalır */
const MASTER = 1.15;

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

function scheduleStep(ac: BaseAudioContext, p: Player, at: number): void {
  const s = p.step % STEPS_PER_LOOP;
  const bar = Math.floor(s / (BEATS_PER_BAR * 2));
  const beatInBar = (s % (BEATS_PER_BAR * 2)) / 2;
  const chord = CHORDS[bar]!;
  const out = p.bus;
  const barLen = BEAT * BEATS_PER_BAR;

  if (p.mood === 'theme') {
    if (beatInBar === 0) pad(ac, out, at, chord.notes.slice(0, 3), barLen, 0.05, 700);
    // Sol el: yavaş kırık akor
    if (Number.isInteger(beatInBar)) {
      const lh = [chord.notes[1]! + 12, chord.notes[2]! + 12, chord.notes[3]! + 12, chord.notes[2]! + 12][beatInBar]!;
      piano(ac, out, at, lh, 1, 0.045);
    }
    for (const [, , midi, dur] of MELODY_STEPS.get(s) ?? []) piano(ac, out, at, midi, dur, 0.11);
    if (p.loop % 2 === 1) for (const [, , midi, dur] of COUNTER_STEPS.get(s) ?? []) cello(ac, out, at, midi, dur, 0.07);
  } else if (p.mood === 'prologue') {
    if (beatInBar === 0) pad(ac, out, at, chord.notes.slice(0, 2), barLen, 0.06, 420);
    for (const [, , midi, dur] of MELODY_STEPS.get(s) ?? []) cello(ac, out, at, midi - 12, dur, 0.085);
    if (beatInBar === 0 || beatInBar === 2.5) piano(ac, out, at, chord.notes[3]! + 12, 2, 0.035);
  } else if (p.mood === 'night') {
    if (beatInBar === 0 && bar % 2 === 0) {
      // Gece: Re pedalı üstünde yalnızca akorun gölgesi
      pad(ac, out, at, [26, 38, chord.notes[2]!], barLen * 2, 0.07, 260);
    }
    if (Number.isInteger(beatInBar) && Math.random() < 0.22) {
      const pick = chord.notes[2 + Math.floor(Math.random() * 3)]! + 24;
      piano(ac, out, at, pick, 2, 0.04 + Math.random() * 0.03);
    }
  }

  // Uzaktan toplar: önsözde seyrek, gecede daha sık; temada yalnızca ikinci turdan sonra çok seyrek
  if (at >= p.nextCannon) {
    if (p.mood !== 'theme' || p.loop >= 1) cannon(ac, out, at + Math.random() * STEP, 0.25 + Math.random() * 0.25);
    p.nextCannon = at + cannonGap(p.mood);
  }

  p.step++;
  if (p.step % STEPS_PER_LOOP === 0) p.loop++;
}

function cannonGap(mood: MusicMood): number {
  if (mood === 'night') return 7 + Math.random() * 12;
  if (mood === 'prologue') return 12 + Math.random() * 16;
  return 28 + Math.random() * 30;
}

function tick(): void {
  const ac = chain?.ac;
  if (!ac || !player) return;
  if (ac.state !== 'running') return;
  // Sekme uzun süre arka planda kaldıysa geri kalan adımları sıkıştırma: şimdiden devam et
  if (player.nextTime < ac.currentTime - 0.2) player.nextTime = ac.currentTime + 0.05;
  while (player.nextTime < ac.currentTime + LOOKAHEAD) {
    scheduleStep(ac, player, player.nextTime);
    player.nextTime += STEP;
  }
}

function stopPlayer(fade: number): void {
  if (!player || !chain) return;
  const { bus } = player;
  const now = chain.ac.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(bus.gain.value, now);
  bus.gain.linearRampToValueAtTime(0, now + fade);
  window.setTimeout(() => bus.disconnect(), (fade + 0.5) * 1000);
  player = null;
}

function startPlayer(ac: AudioContext, mood: MusicMood): void {
  const c = getChain(ac);
  const bus = ac.createGain();
  const now = ac.currentTime;
  bus.gain.setValueAtTime(0, now);
  bus.gain.linearRampToValueAtTime(1, now + (mood === 'night' ? 2.5 : 4));
  bus.connect(c.dry);
  player = { mood, bus, step: 0, nextTime: now + 0.15, nextCannon: now + (mood === 'night' ? 3 : 9), loop: 0 };
  if (timer == null) timer = window.setInterval(tick, 120);
  tick();
}

function ensureRunning(): void {
  const ac = chain?.ac ?? null;
  if (!ac) return;
  getChain(ac);
  applyLevel(0.6);
  if (!enabled || currentMood === 'silence') return;
  if (player?.mood === currentMood) return;
  stopPlayer(2.5);
  startPlayer(ac, currentMood);
}

/**
 * Sahnenin müziğini seçer. Ses bağlamı henüz açılmadıysa (otomatik oynatma kuralı)
 * ilk dokunuşta başlar. Aynı sahne tekrar istenirse müzik kesilmeden sürer.
 */
export function setMusicMood(mood: MusicMood): void {
  currentMood = mood;
  if (!unlockHooked) {
    unlockHooked = true;
    onAudioUnlock((ac) => {
      getChain(ac);
      ensureRunning();
    });
  }
  if (!chain) return;
  if (mood === 'silence' || !enabled) {
    stopPlayer(mood === 'silence' ? 3 : 1.2);
    return;
  }
  ensureRunning();
}

/** Ayar menüsünden önizleme: müzik açıksa ama sahne sessizse kısa bir tema parçası çalar */
export function previewMusic(): void {
  const ac = audioContext();
  if (!ac || !enabled) return;
  getChain(ac);
  applyLevel(0.3);
  if (player) return;
  startPlayer(ac, 'theme');
  window.setTimeout(() => {
    if (currentMood === 'silence') stopPlayer(3);
  }, 9000);
}

/**
 * Bir varyasyonu verilen bağlama (ör. OfflineAudioContext) baştan sona dizer.
 * Önizleme dosyası üretmek ve ses düzeyini ölçmek için kullanılır.
 */
export function renderMood(ac: BaseAudioContext, mood: Exclude<MusicMood, 'silence'>, seconds: number, vol = 0.6): void {
  const c = buildChain(ac);
  c.master.gain.value = vol * MASTER;
  const bus = ac.createGain();
  bus.gain.setValueAtTime(0, 0);
  bus.gain.linearRampToValueAtTime(1, mood === 'night' ? 2.5 : 4);
  bus.gain.setValueAtTime(1, Math.max(4, seconds - 4));
  bus.gain.linearRampToValueAtTime(0, seconds);
  bus.connect(c.dry);
  const p: Player = { mood, bus, step: 0, nextTime: 0.15, nextCannon: mood === 'night' ? 3 : 9, loop: 0 };
  while (p.nextTime < seconds - 3) {
    scheduleStep(ac, p, p.nextTime);
    p.nextTime += STEP;
  }
}
