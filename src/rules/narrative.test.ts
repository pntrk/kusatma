import { describe, expect, it } from 'vitest';
import { DILEMMA_TEMPLATES, ECHO_SCENES, LOCATIONS, computeBranchingEnding, detectStoryChapter, newGame, type GameState } from './index';

function withReport(s: GameState, entries: GameState['reports'][number]['entries']): GameState {
  return { ...s, reports: [{ ...(s.reports[0] ?? { day: s.day, entries: [] }), entries }, ...s.reports.slice(1)] } as GameState;
}

describe('hikâye bölümleri', () => {
  it('oyuncunun kendi baskını ya da keşifteki "yağmacı" sözü ilk baskın bölümünü açmaz', () => {
    const before = newGame(11);
    const after = withReport({ ...before, day: before.day + 1 }, [
      { tone: 'neutral', tag: 'raid', text: 'Ekip rakip sığınağa baskına çıktı ama eli boş döndü.' },
      { tone: 'bad', text: 'Süpermarkette yağmacılarla karşılaşıldı.' },
    ]);
    expect(detectStoryChapter(before, after, ['winterArrives', 'frontlineClose'])).not.toBe('firstRaid');
  });

  it('sığınak basıldığında ilk baskın bölümü açılır', () => {
    const before = newGame(11);
    const after = withReport({ ...before, day: before.day + 1 }, [
      { tone: 'bad', tag: 'defense', text: 'Kimliği belirsiz bir grup gece sığınağına baskın yaptı ve savunmayı aştı.' },
    ]);
    expect(detectStoryChapter(before, after, [])).toBe('firstRaid');
  });

  it('ilk kayıpta ve ateşkese bir hafta kala bölüm açılır', () => {
    const before = newGame(12);
    const lost = {
      ...before,
      day: before.day + 1,
      characters: before.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const } : c)),
    };
    expect(detectStoryChapter(before, lost, [])).toBe('firstLoss');
    expect(detectStoryChapter(lost, { ...lost, day: lost.day + 1 }, ['firstLoss'])).toBeNull();

    const week = before.seasonLength - 6;
    const pre = { ...before, day: week - 1 };
    expect(detectStoryChapter(pre, { ...pre, day: week }, ['frontlineClose'])).toBe('ceasefireNear');
  });

  it('son başlığı sezon uzunluğunu kullanır, sabit "Kırk Beş" yazmaz', () => {
    const s = { ...newGame(13), seasonLength: 50, moralRecord: 0 };
    const end = computeBranchingEnding(s);
    expect(end.id).toBe('ashes');
    expect(end.title).toContain('50');
    expect(JSON.stringify(end)).not.toMatch(/kırk beş/i);
  });
});

describe('mekân ikilemleri', () => {
  it('her keşif mekânında en az bir ikilem var', () => {
    for (const id of Object.keys(LOCATIONS)) {
      expect(DILEMMA_TEMPLATES.some((d) => d.locationId === id), id).toBe(true);
    }
    for (const d of DILEMMA_TEMPLATES) {
      for (const c of d.choices) if (c.echo) expect(ECHO_SCENES[c.echo.scene], c.echo.scene).toBeDefined();
    }
  });
});
