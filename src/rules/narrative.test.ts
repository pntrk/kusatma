import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { computeBranchingEnding, detectStoryChapter } from './narrative';
import type { GameState, NightLogRaid } from './types';

const raid: NightLogRaid = {
  attackers: 'Yağmacılar',
  revenge: false,
  size: 3,
  detected: true,
  breached: false,
  success: false,
  molotov: 0,
  charge: 0,
  trapped: 0,
  hurt: [],
  stolen: 0,
};

function nightLog(day: number, homeRaid: NightLogRaid | null): GameState['nightLog'] {
  return { day, threat: 1, encounters: [], homeRaid, rivalRaids: [] };
}

describe('bölüm sinematikleri', () => {
  it('kendi ekibimizin başka sığınağa baskını "ilk baskın" bölümünü açmaz', () => {
    const before = { ...newGame(1), day: 8 };
    const after: GameState = {
      ...before,
      day: 9,
      nightLog: nightLog(8, null),
      reports: [{ day: 8, entries: [{ tone: 'neutral', tag: 'raid', text: 'Mert yola çıktı ama yağmacı izine takıldı; eli boş döndü.' }] }],
    };
    expect(detectStoryChapter(before, after, [])).toBeNull();
  });

  it('kapıya gelen baskın ilk baskın bölümünü açar', () => {
    const before = { ...newGame(1), day: 8 };
    const after: GameState = { ...before, day: 9, nightLog: nightLog(8, raid) };
    expect(detectStoryChapter(before, after, [])).toBe('firstRaid');
  });

  it('kışın ilk gecesi baskın da olursa kış bölümü kaybolmaz, ertesi gece gösterilir', () => {
    const base = newGame(2);
    const before = { ...base, day: base.winterStart - 1 };
    const after: GameState = { ...before, day: base.winterStart, nightLog: nightLog(before.day, raid) };
    expect(detectStoryChapter(before, after, [])).toBe('firstRaid');
    const nextDay: GameState = { ...after, day: base.winterStart + 1, nightLog: nightLog(after.day, null) };
    expect(detectStoryChapter(after, nextDay, ['firstRaid'])).toBe('winterArrives');
  });

  it('ekipten ilk ölen ya da giden ara bölümü açar, bir kez', () => {
    const before = { ...newGame(3), day: 12 };
    const [first, ...rest] = before.characters;
    const after: GameState = {
      ...before,
      day: 13,
      characters: [{ ...first!, status: 'dead', endedDay: 12 }, ...rest],
    };
    expect(detectStoryChapter(before, after, [])).toBe('firstLoss');
    expect(detectStoryChapter(before, after, ['firstLoss'])).not.toBe('firstLoss');
  });

  it('ateşkese bir hafta kala son hafta bölümü gelir', () => {
    const base = newGame(4);
    const before = { ...base, day: base.seasonLength - 7, winterStart: 99, winterEnd: 99, offensives: [] };
    const after = { ...before, day: base.seasonLength - 6 };
    expect(detectStoryChapter(before, after, [])).toBe('lastWeek');
  });
});

describe('dallanan sonlar', () => {
  it('kaybedilenleri ve akılda kalan kararları sonda anar', () => {
    const s0 = newGame(5);
    const [a, ...rest] = s0.characters;
    const state: GameState = {
      ...s0,
      day: 46,
      moralRecord: 0,
      characters: [{ ...a!, status: 'dead', endedDay: 20 }, ...rest],
      memories: [
        { id: 'm1', day: 5, text: 'Elif, yaralı bir babayla antibiyotiğini paylaştı.', tone: 'kind', charName: 'Elif' },
        { id: 'm2', day: 9, text: 'Mert, süpermarketteki iki genci kovdu.', tone: 'cruel', charName: 'Mert' },
      ],
      gameOver: { reason: 'ceasefire', score: 0 } as GameState['gameOver'],
    };
    const end = computeBranchingEnding(state);
    expect(end.id).toBe('ashes');
    const text = end.paragraphs.join(' ');
    expect(text).toContain(a!.name.replace(/^Dr\. /, '').split(' ')[0]!);
    expect(text).toContain('antibiyotiğini paylaştı');
    expect(text).toContain('iki genci kovdu');
  });
});
