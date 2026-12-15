import { describe, expect, it } from 'vitest';
import { fillChar } from './dilemmas';
import { newGame } from './engine';
import { chapterNumber, chapterView, computeBranchingEnding, detectStoryChapter, genitive, toRoman } from './narrative';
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

function nightLogged(base: GameState, homeRaid: NightLogRaid | null): GameState {
  return {
    ...base,
    day: base.day + 1,
    nightLog: { day: base.day, threat: 1, encounters: [], homeRaid, rivalRaids: [], scoutLoot: [] },
  };
}

describe('hikâye bölümleri', () => {
  it('ilk baskın yalnızca sığınağa gelen baskında tetiklenir, bizim rakibe yaptığımız baskında değil', () => {
    const before = { ...newGame(3), day: 4 };
    const ownRaid: GameState = {
      ...nightLogged(before, null),
      reports: [{ day: 4, entries: [{ tone: 'good', tag: 'raid', text: 'Mert, Kuzey Sığınağı baskınını kazandı.' }] }],
    };
    expect(detectStoryChapter(before, ownRaid, [])).toBeNull();
    expect(detectStoryChapter(before, nightLogged(before, raid), [])).toBe('firstRaid');
  });

  it('aynı gece çakışan kalıcı dönüm noktaları kaybolmaz, sonraki gece gösterilir', () => {
    const before = { ...newGame(5) };
    const winterDay = before.winterStart;
    const b = { ...before, day: winterDay - 1 };
    const after = nightLogged(b, raid);
    expect(after.day).toBe(winterDay);
    expect(detectStoryChapter(b, after, [])).toBe('firstRaid');
    // Kış bu gece gösterilmedi; ertesi gece hâlâ tetiklenir.
    const nextAfter = nightLogged(after, null);
    expect(detectStoryChapter(after, nextAfter, ['firstRaid'])).toBe('winterArrives');
  });

  it('köprü, ilk kayıp, çözülme ve ateşkes arifesi bölümleri tetiklenir', () => {
    const g = newGame(8);
    const day10 = { ...g, day: 10 };
    expect(detectStoryChapter(day10, { ...day10, day: 11, bridgeRepaired: true }, [])).toBe('bridgeRestored');

    const lost = {
      ...day10,
      day: 11,
      characters: g.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 10 } : c)),
    };
    expect(detectStoryChapter(day10, lost, [])).toBe('firstLoss');
    expect(chapterView('firstLoss', lost, ['firstLoss']).lines[0]).toContain(g.characters[0]!.name);

    const allSeen = ['firstRaid', 'firstLoss', 'winterArrives', 'bridgeRestored', 'frontlineClose'] as const;
    const thawDay = { ...g, day: g.winterEnd + 1 };
    expect(detectStoryChapter({ ...g, day: g.winterEnd }, thawDay, allSeen)).toBe('thaw');
    const eve = { ...g, day: g.seasonLength - 3 };
    expect(detectStoryChapter({ ...g, day: g.seasonLength - 4 }, eve, [...allSeen, 'thaw'])).toBe('lastDays');
    expect(chapterView('lastDays', eve, ['lastDays']).lines.join(' ')).toContain('4 çentiklik');
  });

  it('bölüm numaraları görülme sırasına göre verilir; köprü numarasızdır', () => {
    const seen = ['winterArrives', 'bridgeRestored', 'firstRaid'] as const;
    expect(chapterNumber('winterArrives', seen)).toBe(2);
    expect(chapterNumber('firstRaid', seen)).toBe(3);
    expect(chapterNumber('bridgeRestored', seen)).toBeNull();
    expect(toRoman(4)).toBe('IV');
    expect(toRoman(9)).toBe('IX');
    const g = newGame(1);
    expect(chapterView('winterArrives', g, seen).eyebrow).toBe('BÖLÜM II · KIŞ BASTIRIYOR');
  });
});

describe('dallanan sonlar', () => {
  it('Türkçe ilgi eki ünlü uyumuna göre seçilir', () => {
    expect(genitive('Mert')).toBe("Mert'in");
    expect(genitive('Burak')).toBe("Burak'ın");
    expect(genitive('Tuna')).toBe("Tuna'nın");
    expect(genitive('Göksu')).toBe("Göksu'nun");
    expect(genitive('Hasan')).toBe("Hasan'ın");
    expect(genitive('Gül')).toBe("Gül'ün");
  });

  it('ikilem metinlerinde ad "Dr." unvanı olmadan ve ünlü uyumlu eklerle yazılır', () => {
    expect(fillChar('{char} kapıyı açtı.', 'Dr. Elif Karaca')).toBe('Elif kapıyı açtı.');
    expect(fillChar('Defterde {char}’ın adı yazıyor.', 'Dr. Elif Karaca')).toBe('Defterde Elif’in adı yazıyor.');
    expect(fillChar('Baba {char}’a yaklaşıyor.', 'Mert Ustaoğlu')).toBe('Baba Mert’e yaklaşıyor.');
    expect(fillChar('Baba {char}’a yaklaşıyor.', 'Tuna Bozkurt')).toBe('Baba Tuna’ya yaklaşıyor.');
    expect(fillChar('Herkes {char}’ı suçluyor.', 'Zeynep Aksoy')).toBe('Herkes Zeynep’i suçluyor.');
    expect(fillChar('{char}’ın çantası', 'Burak Kaya')).toBe('Burak’ın çantası');
  });

  it('tek kurtulan ve en az iki kayıp: Son Nöbetçi sonu', () => {
    const g = newGame(11);
    const extra = { ...g.characters[0]!, id: 'x3', name: 'Tuna Kaya' };
    const state: GameState = {
      ...g,
      day: 46,
      characters: [
        g.characters[0]!,
        { ...g.characters[1]!, status: 'dead', endedDay: 20 },
        { ...extra, status: 'dead', endedDay: 30 },
      ],
      relationships: [
        { pairKey: 'a:b', charA: g.characters[0]!.id, charB: g.characters[1]!.id, affinity: 80, status: 'bonded', lastDialogue: '' },
      ],
      gameOver: { reason: 'ceasefire', score: 100 },
    };
    const end = computeBranchingEnding(state);
    expect(end.id).toBe('lastWatch');
    expect(end.paragraphs.join(' ')).toContain('Tuna');
    const ep = end.epilogues.find((e) => e.charId === g.characters[0]!.id)!;
    expect(ep.line).toContain('ranzasına');
  });

  it('herkes öldüyse sessizlik sonu; vicdanlı ve yardımsever ekip umut sonu', () => {
    const g = newGame(12);
    const dead: GameState = {
      ...g,
      day: 20,
      characters: g.characters.map((c) => ({ ...c, status: 'dead' as const, endedDay: 20 })),
      gameOver: { reason: 'allDead', score: 0 },
    };
    expect(computeBranchingEnding(dead).id).toBe('silence');
    const hope: GameState = { ...g, day: 46, moralRecord: 3, helped: 5, bridgeRepaired: true, gameOver: { reason: 'ceasefire', score: 1 } };
    const end = computeBranchingEnding(hope);
    expect(end.id).toBe('hope');
    expect(end.paragraphs.some((p) => p.includes('Demir Köprü'))).toBe(true);
    expect(end.paragraphs.some((p) => p.includes('5 kişiye'))).toBe(true);
  });
});
