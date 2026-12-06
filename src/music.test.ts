import { describe, expect, it } from 'vitest';
import {
  BARS,
  BEATS_PER_BAR,
  CHORDS,
  COUNTER,
  DAY_BARS,
  DAY_CHORDS,
  DAY_MOTIF_A,
  DAY_MOTIF_B,
  MELODY,
  SCALE_PCS,
  mtof,
  pickMood,
} from './music';

describe('tema müziği', () => {
  it('sahneye göre doğru varyasyonu seçer', () => {
    const base = { prologue: false, welcome: false, night: false, gameOver: false };
    expect(pickMood(base)).toBe('day');
    expect(pickMood({ ...base, welcome: true })).toBe('theme');
    expect(pickMood({ ...base, gameOver: true })).toBe('theme');
    expect(pickMood({ ...base, prologue: true, welcome: true })).toBe('prologue');
    expect(pickMood({ ...base, night: true })).toBe('night');
  });

  it('notalar döngü içinde kalır ve üst üste binmez', () => {
    for (const [line, bars] of [
      [MELODY, BARS],
      [COUNTER, BARS],
      [DAY_MOTIF_A, DAY_BARS],
      [DAY_MOTIF_B, DAY_BARS],
    ] as const) {
      let end = 0;
      for (const [bar, beat, , dur] of line) {
        const start = bar * BEATS_PER_BAR + beat;
        expect(start).toBeGreaterThanOrEqual(end);
        expect(Number.isInteger(beat * 2)).toBe(true);
        end = start + dur;
      }
      expect(end).toBeLessThanOrEqual(bars * BEATS_PER_BAR);
    }
    expect(CHORDS).toHaveLength(BARS);
    expect(DAY_CHORDS).toHaveLength(DAY_BARS);
  });

  it('melodi re minör dizisinde kalır', () => {
    for (const [, , midi] of [...MELODY, ...COUNTER, ...DAY_MOTIF_A, ...DAY_MOTIF_B]) expect(SCALE_PCS).toContain(((midi % 12) + 12) % 12);
  });

  it('alt tema motifi her ölçüde akorla uyumlu başlar', () => {
    for (const [bar, beat, midi] of [...DAY_MOTIF_A, ...DAY_MOTIF_B]) {
      if (beat !== 0) continue;
      const pcs = DAY_CHORDS[bar]!.notes.map((n) => n % 12);
      expect(pcs).toContain(midi % 12);
    }
  });

  it('MIDI → frekans', () => {
    expect(mtof(69)).toBeCloseTo(440);
    expect(mtof(57)).toBeCloseTo(220);
  });
});
