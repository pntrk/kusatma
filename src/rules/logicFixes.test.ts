import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn, type GameAction, type GameState } from './index';
import { computeBranchingEnding, detectStoryChapter } from './narrative';

function ok(s: GameState, a: GameAction): GameState {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function calm(seed = 5): GameState {
  return { ...newGame(seed), pendingDilemma: null, cityEvents: [], upcomingEvents: [] };
}

describe('fraksiyon hamleleri', () => {
  it('aynı fraksiyonla günde yalnızca bir hamle yapılır, ertesi gün yeniden açılır', () => {
    let s: GameState = { ...calm(), inventory: { ...calm().inventory, canned: 5, bandage: 5 } };
    s = ok(s, { type: 'factionAction', factionId: 'church', actionKind: 'aid' });
    const again = applyAction(s, { type: 'factionAction', factionId: 'church', actionKind: 'aid' });
    expect(again.ok).toBe(false);
    // Başka bir fraksiyon aynı gün hâlâ açık.
    const other = applyAction({ ...s, inventory: { ...s.inventory, cigarettes: 2 } }, { type: 'factionAction', factionId: 'trader', actionKind: 'bribe' });
    expect(other.ok).toBe(true);
    const next = resolveTurn({ ...s, pendingDilemma: null });
    expect(next.factionContactToday ?? []).toEqual([]);
  });
});

describe('bağış', () => {
  it('vicdan kaydı ve yardım sayısı günde bir kez işler', () => {
    let s: GameState = { ...calm(), inventory: { ...calm().inventory, canned: 6 } };
    const before = { moral: s.moralRecord, helped: s.helped, rep: s.factions.church.reputation };
    for (let i = 0; i < 4; i++) s = ok(s, { type: 'donate', item: 'canned' });
    expect(s.moralRecord).toBe(before.moral + 1);
    expect(s.helped).toBe(before.helped + 1);
    expect(s.factions.church.reputation).toBe(before.rep + 16);
  });
});

describe('tedavi', () => {
  it('antibiyotik diyabet krizini ya da travmayı silmez', () => {
    const s = calm();
    const c0 = s.characters[0]!;
    const state: GameState = {
      ...s,
      inventory: { ...s.inventory, antibiotics: 3, insulin: 0, sterileKit: 0, painkillers: 0 },
      characters: s.characters.map((c) =>
        c.id === c0.id ? { ...c, illness: 2, specialCondition: 'trauma', orders: { ...c.orders, medicine: 'auto' } } : c,
      ),
    };
    const next = resolveTurn(state);
    const c = next.characters.find((x) => x.id === c0.id)!;
    expect(c.illness).toBe(0);
    expect(c.specialCondition).toBe('trauma');
  });
});

describe('hikâye bölümleri', () => {
  it('başka sığınağın yağmalandığı haber ilk baskın bölümünü açmaz; eve baskın açar', () => {
    const s = calm();
    const rumor: GameState = { ...s, day: 8, reports: [{ day: 7, entries: [{ tone: 'event', text: 'Gece silah sesleri geldi.', tag: 'raid' }] }] };
    expect(detectStoryChapter(s, rumor, [])).not.toBe('firstRaid');
    const home: GameState = { ...s, day: 8, reports: [{ day: 7, entries: [{ tone: 'good', text: 'Yağmacılar gece kapını zorladı ama giremedi.', tag: 'defense' }] }] };
    expect(detectStoryChapter(s, home, [])).toBe('firstRaid');
  });

  it('ilk kayıp, çözülme ve son günler bölümleri tetiklenir', () => {
    const s = calm();
    const dead: GameState = { ...s, day: 5, characters: s.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead', endedDay: 4 } : c)) };
    expect(detectStoryChapter(s, dead, [])).toBe('firstLoss');
    const thaw: GameState = { ...s, day: s.winterEnd + 1 };
    expect(detectStoryChapter({ ...s, day: s.winterEnd }, thaw, ['winterArrives', 'firstLoss'])).toBe('thaw');
    const last: GameState = { ...s, day: s.seasonLength - 2 };
    expect(detectStoryChapter(s, last, ['winterArrives', 'thaw', 'frontlineClose'])).toBe('lastDays');
  });
});

describe('dallanan son', () => {
  it('ölenleri adıyla anar ve süre sabit "kırk beş" yazmaz', () => {
    const s = calm();
    const fallen = s.characters[0]!;
    const state: GameState = {
      ...s,
      day: 31,
      seasonLength: 30,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead', endedDay: 12 } : c)),
      gameOver: { reason: 'ceasefire', score: 100 },
    };
    const ending = computeBranchingEnding(state);
    expect(ending.paragraphs.join(' ')).toContain(fallen.name);
    expect(JSON.stringify(ending)).not.toMatch(/kırk beş/i);
    const ep = ending.epilogues.find((e) => e.charId === fallen.id)!;
    expect(ep.line).toContain('12. günde');
  });
});
