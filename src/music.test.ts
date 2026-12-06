import { describe, expect, it } from 'vitest';
import { BARS, BEATS_PER_BAR, CHORDS, COUNTER, MELODY, SCALE_PCS, mtof, pickMood } from './music';

describe('tema müziği', () => {
  it('sahneye göre doğru varyasyonu seçer', () => {
    const base = { prologue: false, welcome: false, night: false, gameOver: false };
    expect(pickMood(base)).toBe('silence');
    expect(pickMood({ ...base, welcome: true })).toBe('theme');
    expect(pickMood({ ...base, gameOver: true })).toBe('theme');
    expect(pickMood({ ...base, prologue: true, welcome: true })).toBe('prologue');
    expect(pickMood({ ...base, night: true })).toBe('night');
  });

  it('notalar döngü içinde kalır ve üst üste binmez', () => {
    for (const line of [MELODY, COUNTER]) {
      let end = 0;
      for (const [bar, beat, , dur] of line) {
        const start = bar * BEATS_PER_BAR + beat;
        expect(start).toBeGreaterThanOrEqual(end);
        expect(Number.isInteger(beat * 2)).toBe(true);
        end = start + dur;
      }
      expect(end).toBeLessThanOrEqual(BARS * BEATS_PER_BAR);
    }
    expect(CHORDS).toHaveLength(BARS);
  });

  it('melodi re minör dizisinde kalır', () => {
    for (const [, , midi] of [...MELODY, ...COUNTER]) expect(SCALE_PCS).toContain(((midi % 12) + 12) % 12);
  });

  it('MIDI → frekans', () => {
    expect(mtof(69)).toBeCloseTo(440);
    expect(mtof(57)).toBeCloseTo(220);
  });
});
