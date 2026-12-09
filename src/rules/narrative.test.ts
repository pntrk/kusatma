import { describe, expect, it } from 'vitest';
import {
  ENDING_THRESHOLDS,
  applyAction,
  computeBranchingEnding,
  cureCondition,
  detectStoryChapter,
  endingIdFor,
  inflictCondition,
  newGame,
  type Character,
  type GameState,
} from './index';

const base = (patch: Partial<GameState> = {}): GameState => ({ ...newGame(11), ...patch });

describe('bölüm sinematikleri', () => {
  it('başka sığınakların çatışması ilk baskın sayılmaz; yalnızca kendi kapımıza gelen baskın sayılır', () => {
    const before = base({ day: 8 });
    const rivalFight = base({
      day: 9,
      reports: [{ day: 8, entries: [{ tone: 'event', tag: 'raid', text: 'Yağmacılar, X sığınağını yağmaladı.' }] }],
    });
    expect(detectStoryChapter(before, rivalFight, [])).not.toBe('firstRaid');

    const homeRaid = base({
      day: 9,
      nightLog: {
        day: 8,
        threat: 2,
        encounters: [],
        rivalRaids: [],
        scoutLoot: [],
        homeRaid: {
          attackers: 'Yağmacılar',
          revenge: false,
          size: 2,
          detected: true,
          breached: false,
          success: false,
          molotov: 0,
          charge: 0,
          trapped: 0,
          hurt: [],
          stolen: 0,
          stolenItems: {},
          savedByDefense: 0,
          hiddenSaved: 0,
        },
      },
    });
    expect(detectStoryChapter(before, homeRaid, [])).toBe('firstRaid');
  });

  it('gündüz onarılan köprünün sinematiği gece sonunda da gösterilir', () => {
    const before = base({ day: 10, bridgeRepaired: true });
    const after = base({ day: 11, bridgeRepaired: true });
    expect(detectStoryChapter(before, after, [])).toBe('bridgeRestored');
    expect(detectStoryChapter(before, after, ['bridgeRestored'])).toBeNull();
  });

  it('ilk kayıp, kış sonu ve son hafta bölümleri tetiklenir', () => {
    const before = base({ day: 7 });
    const lost = base({
      day: 8,
      characters: before.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 7 } : c)),
    });
    expect(detectStoryChapter(before, lost, [])).toBe('firstLoss');

    const seenEarly = ['firstLoss', 'winterArrives', 'firstRaid', 'frontlineClose', 'bridgeRestored'] as const;
    const thaw = base({ day: 31, offensives: [] });
    expect(detectStoryChapter(base({ day: 30 }), thaw, [...seenEarly])).toBe('thaw');
    const last = base({ day: 40, offensives: [] });
    expect(detectStoryChapter(base({ day: 39 }), last, [...seenEarly, 'thaw'])).toBe('lastWeek');
  });
});

describe('dallanan sonlar', () => {
  const ended = (patch: Partial<GameState>): GameState =>
    base({ day: 46, gameOver: { reason: 'ceasefire', score: 0 }, ...patch });

  it('birkaç iyi karar umut sonu için yetmez; eşikler sicile göre ayarlı', () => {
    expect(endingIdFor(ended({ moralRecord: 2, helped: 2 }))).toBe('ashes');
    expect(endingIdFor(ended({ moralRecord: ENDING_THRESHOLDS.hopeMoral, helped: ENDING_THRESHOLDS.hopeHelped }))).toBe('hope');
    expect(endingIdFor(ended({ moralRecord: -2 }))).toBe('ashes');
    expect(endingIdFor(ended({ moralRecord: ENDING_THRESHOLDS.ironFistMoral }))).toBe('ironFist');
  });

  it('son metinleri sezon uzunluğunu kullanır ve kaybedilenleri anar', () => {
    const s = ended({ seasonLength: 50, moralRecord: 0 });
    s.characters = s.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 12 } : c));
    const e = computeBranchingEnding(s);
    expect(e.title).toBe('50 Günün Ardından');
    expect(e.paragraphs.join(' ')).toContain(s.characters[0]!.name);
    expect(e.epilogues[0]!.line).toContain('12. günde');
    expect(e.epilogues.every((x) => !x.line.includes('{gün}'))).toBe(true);
  });
});

describe('özel durumlar', () => {
  it('ağır bir durum başka bir durumla ezilmez, ilaç yalnızca kendi durumunu iyileştirir', () => {
    const c: Character = { ...newGame(3).characters[0]!, specialCondition: 'infection' };
    expect(inflictCondition(c, 'diabeticCrisis')).toBe(false);
    expect(c.specialCondition).toBe('infection');
    cureCondition(c, 'diabeticCrisis');
    expect(c.specialCondition).toBe('infection');
    cureCondition(c, 'infection');
    expect(c.specialCondition).toBe('none');
    c.specialCondition = 'trauma';
    expect(inflictCondition(c, 'infection')).toBe(true);
    expect(c.specialCondition).toBe('infection');
  });
});

describe('kişisel ekipman', () => {
  it('tek çelik yelek iki kişiye birden giydirilemez', () => {
    let s = newGame(5);
    s = { ...s, characters: [...s.characters, { ...s.characters[0]!, id: 'ikinci', name: 'İkinci Kişi' }], inventory: { ...s.inventory, armorVest: 1 } };
    const a = applyAction(s, { type: 'setEquipment', charId: s.characters[0]!.id, slot: 'armor', value: 'armorVest' });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const b = applyAction(a.state, { type: 'setEquipment', charId: 'ikinci', slot: 'armor', value: 'armorVest' });
    expect(b.ok).toBe(false);
    // Aynı kişi yeleği yeniden seçebilir.
    const again = applyAction(a.state, { type: 'setEquipment', charId: s.characters[0]!.id, slot: 'armor', value: 'armorVest' });
    expect(again.ok).toBe(true);
  });
});
