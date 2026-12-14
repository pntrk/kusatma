import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { chapterEyebrow, computeBranchingEnding, detectStoryChapter, isChapterId, STORY_CHAPTERS } from './narrative';
import type { GameState, ReportEntry } from './types';

function withReport(state: GameState, entries: ReportEntry[]): GameState {
  return { ...state, day: state.day + 1, reports: [{ day: state.day, entries }, ...state.reports] };
}

describe('hikâye bölümleri', () => {
  it('şehrin başka yerindeki çatışma ya da boşalan mekân "İlk Baskın" bölümünü açmaz', () => {
    const before = newGame(7);
    const after = withReport(before, [
      { tone: 'event', tag: 'raid', text: 'Gece Liman tarafında çatışma vardı. Yağmacılar, Kuzey kapısına dayandı ama kapıyı aşamadı.' },
      { tone: 'bad', text: 'Süpermarket şehirdeki diğer yağmacılar tarafından tamamen boşaltıldı.' },
    ]);
    expect(detectStoryChapter(before, after, [])).not.toBe('firstRaid');
  });

  it('sığınağın kapısına gelen baskın "İlk Baskın" bölümünü açar, aynı gece başka bölüm olsa bile sonra gösterilir', () => {
    const before = newGame(7);
    const after = withReport(before, [
      { tone: 'good', tag: 'defense', text: 'Yağmacılar gece kapını zorladı ama giremedi.' },
    ]);
    expect(detectStoryChapter(before, after, [])).toBe('firstRaid');
    // Ertesi gece rapor artık en üstte değil ama bölüm hâlâ görülmedi.
    const later = withReport(after, [{ tone: 'neutral', text: 'Sakin bir gece.' }]);
    expect(detectStoryChapter(after, later, [])).toBe('firstRaid');
    expect(detectStoryChapter(after, later, ['firstRaid'])).toBeNull();
  });

  it('ilk ölüm "İlk Kayıp", son hafta "Son Hafta" bölümünü açar', () => {
    const before = newGame(3);
    const dead = { ...before, characters: before.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const } : c)) };
    expect(detectStoryChapter(before, dead, [])).toBe('firstLoss');
    const late = { ...before, day: before.seasonLength - 5 };
    expect(detectStoryChapter(before, late, [])).toBe('lastWeek');
  });

  it('bölüm numaraları görülme sırasına göre verilir', () => {
    expect(chapterEyebrow('winterArrives', ['winterArrives'])).toBe(`BÖLÜM II · ${STORY_CHAPTERS.winterArrives.eyebrow}`);
    expect(chapterEyebrow('firstRaid', ['winterArrives', 'bridgeRestored', 'firstRaid'])).toMatch(/^BÖLÜM III · /);
    expect(isChapterId('firstRaid')).toBe(true);
    expect(isChapterId('yokBöyleBölüm')).toBe(false);
  });
});

describe('dallanan sonlar', () => {
  it('ölenleri anar ve iyilik yapılmadıysa umut sonu dışında bunu söyler', () => {
    const s = newGame(11);
    const state: GameState = {
      ...s,
      day: s.seasonLength + 1,
      helped: 0,
      moralRecord: 0,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 12 } : c)),
      gameOver: { reason: 'ceasefire', score: 100 },
    };
    const ending = computeBranchingEnding(state);
    expect(ending.id).toBe('ashes');
    const text = ending.paragraphs.join(' ');
    expect(text).toContain(state.characters[0]!.name);
    expect(text).toContain('Kimseye kapı açılmadı');
  });
});
