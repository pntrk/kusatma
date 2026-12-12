import { describe, expect, it } from 'vitest';
import { newGame } from './engine';
import { computeBranchingEnding, detectStoryChapter, pickShelterBubble } from './narrative';
import type { GameState, NightLog } from './types';

function withReport(s: GameState, entries: GameState['reports'][number]['entries']): GameState {
  return { ...s, reports: [{ day: s.day, entries }, ...s.reports] };
}

const emptyLog = (day: number): NightLog => ({
  day,
  threat: 1,
  encounters: [],
  homeRaid: null,
  rivalRaids: [],
  scoutLoot: [],
});

describe('hikâye bölümleri', () => {
  it('ilk baskın bölümü uzaktaki sığınak çatışmasında ya da kendi operasyonunda açılmaz', () => {
    const before = { ...newGame(7), day: 8 };
    const after = withReport({ ...before, day: 9, nightLog: emptyLog(8) }, [
      { tone: 'event', tag: 'raid', text: 'Gece doğu tarafında çatışma vardı. Yağmacılar kapıya dayandı.' },
    ]);
    expect(detectStoryChapter(before, after, ['winterArrives', 'frontlineClose'])).not.toBe('firstRaid');
  });

  it('ilk baskın bölümü sığınağa yapılan baskında açılır', () => {
    const before = { ...newGame(7), day: 8 };
    const after = withReport({ ...before, day: 9, nightLog: emptyLog(8) }, [
      { tone: 'good', tag: 'defense', text: 'Yağmacılar gece kapını zorladı ama giremedi.' },
    ]);
    expect(detectStoryChapter(before, after, [])).toBe('firstRaid');
  });

  it('ilk kayıpta ara bölüm, son günlerde "Son Günler" bölümü açılır', () => {
    const base = newGame(11);
    const before = { ...base, day: 10 };
    const lost: GameState = {
      ...before,
      day: 11,
      characters: base.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 10 } : c)),
    };
    expect(detectStoryChapter(before, lost, ['frontlineClose'])).toBe('firstLoss');

    const late = { ...base, day: base.seasonLength - 1 };
    expect(detectStoryChapter({ ...late, day: late.day - 1 }, late, ['frontlineClose', 'firstLoss'])).toBe(
      'ceasefireNear',
    );
  });
});

describe('dallanan sonlar', () => {
  it('başlık ve metinler sezon uzunluğunu kullanır, kayıpları adlarıyla anar', () => {
    const base = newGame(3);
    const dead = base.characters[0]!;
    const s: GameState = {
      ...base,
      seasonLength: 30,
      day: 30,
      moralRecord: 0,
      gameOver: { reason: 'ceasefire', score: 0 },
      characters: base.characters.map((c) => (c.id === dead.id ? { ...c, status: 'dead' as const, endedDay: 12 } : c)),
    };
    const end = computeBranchingEnding(s);
    expect(end.id).toBe('ashes');
    expect(end.title).toBe('30 Günün Ardından');
    expect(end.paragraphs.join(' ')).toContain(dead.name);
    expect(JSON.stringify(end)).not.toMatch(/kırk beş/i);
    const ep = end.epilogues.find((e) => e.charId === dead.id)!;
    expect(ep.line.startsWith('12. günde')).toBe(true);
  });

  it('sessizlik sonu ateşkese kalan gün sayısını doğru söyler', () => {
    const base = newGame(5);
    const s: GameState = {
      ...base,
      day: base.seasonLength - 5,
      gameOver: { reason: 'allDead', score: 0 },
      characters: base.characters.map((c) => ({ ...c, status: 'dead' as const })),
    };
    const end = computeBranchingEnding(s);
    expect(end.id).toBe('silence');
    expect(end.paragraphs.join(' ')).toContain('5 gün sonra');
  });
});

describe('sığınak balonları', () => {
  it('her durumda boş olmayan bir cümle döner', () => {
    const s = newGame(9);
    for (let t = 0; t < 20; t++) {
      for (const c of s.characters) expect(pickShelterBubble(c, s, t).length).toBeGreaterThan(0);
    }
  });
});

describe('ikilem metinlerinde ad ekleri', () => {
  it('unvanı atlar ve eki ünlü uyumuna göre yazar', async () => {
    const { fillChar } = await import('./dilemmas');
    expect(fillChar('{char:gen} çantası', 'Dr. Elif Karaca')).toBe('Elif’in çantası');
    expect(fillChar('{char:gen} çantası', 'Sevgi Demir')).toBe('Sevgi’nin çantası');
    expect(fillChar('{char:gen} çantası', 'Burak Kaya')).toBe('Burak’ın çantası');
    expect(fillChar('{char:gen} çantası', 'Tuna Bozkurt')).toBe('Tuna’nın çantası');
    expect(fillChar('{char:dat} baktı', 'Mert Ustaoğlu')).toBe('Mert’e baktı');
    expect(fillChar('{char:dat} baktı', 'Tuna Bozkurt')).toBe('Tuna’ya baktı');
    expect(fillChar('{char:acc} gördü', 'İrem Sönmez')).toBe('İrem’i gördü');
    expect(fillChar('{char:acc} gördü', 'Zeynep Aksoy')).toBe('Zeynep’i gördü');
    expect(fillChar('{char:acc} gördü', 'Hasan Yıldız')).toBe('Hasan’ı gördü');
    expect(fillChar('{char:acc} gördü', 'Sevgi Demir')).toBe('Sevgi’yi gördü');
    expect(fillChar('{char} geldi', 'Kerem Aslan')).toBe('Kerem geldi');
  });
});
