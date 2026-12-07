import { describe, expect, it } from 'vitest';
import {
  DILEMMA_TEMPLATES,
  ECHO_SCENES,
  ITEMS,
  activeCharacters,
  applyAction,
  buyPrice,
  computeBranchingEnding,
  detectStoryChapter,
  fillChar,
  firstName,
  newGame,
  resolveTurn,
  sellPrice,
  type GameState,
  type ItemId,
  type PendingDilemma,
} from './index';

function withDilemma(s: GameState, templateId: string): GameState {
  const t = DILEMMA_TEMPLATES.find((d) => d.id === templateId)!;
  const c = activeCharacters(s)[0]!;
  const pending: PendingDilemma = {
    id: `t_${templateId}`,
    day: s.day,
    charName: c.name,
    locationId: t.locationId,
    templateId: t.id,
    title: t.title,
    description: t.description,
    choices: t.choices,
  };
  return { ...s, pendingDilemma: pending };
}

function allSleep(s: GameState): GameState {
  return {
    ...s,
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
  };
}

describe('isim ve hal ekleri', () => {
  it('unvanı atlar', () => {
    expect(firstName('Dr. Elif Karaca')).toBe('Elif');
    expect(firstName('Mert Ustaoğlu')).toBe('Mert');
  });

  it('ünlü uyumuna göre ek getirir', () => {
    const t = '{char}’ın çantası, {char}’ı gördü, {char}’a baktı';
    expect(fillChar(t, 'Dr. Elif Karaca')).toBe('Elif’in çantası, Elif’i gördü, Elif’e baktı');
    expect(fillChar(t, 'Mert Ustaoğlu')).toBe('Mert’in çantası, Mert’i gördü, Mert’e baktı');
    expect(fillChar(t, 'Sevgi Demir')).toBe('Sevgi’nin çantası, Sevgi’yi gördü, Sevgi’ye baktı');
    expect(fillChar(t, 'Tuna Bozkurt')).toBe('Tuna’nın çantası, Tuna’yı gördü, Tuna’ya baktı');
    expect(fillChar(t, 'Burak Kaya')).toBe('Burak’ın çantası, Burak’ı gördü, Burak’a baktı');
    expect(fillChar(t, 'Hasan Erdem')).toBe('Hasan’ın çantası, Hasan’ı gördü, Hasan’a baktı');
  });

  it('hiçbir sahnede çekimsiz ek kalmaz', () => {
    const all = [...DILEMMA_TEMPLATES, ...Object.values(ECHO_SCENES)];
    for (const t of all) {
      const texts = [t.description, ...t.choices.flatMap((c) => [c.summary, c.memory ?? ''])];
      for (const x of texts) expect(fillChar(x, 'Mert Ustaoğlu'), t.title).not.toMatch(/Mert’(ın|ı|a)\b/);
    }
  });
});

describe('ikilem mantığı', () => {
  it('aynı sahne ikinci kez geri dönmez', () => {
    let s = withDilemma(newGame(7), 'kapi_haraci');
    let r = applyAction(s, { type: 'resolveDilemma', choiceId: 'reddet' });
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    const first = s.memories.filter((m) => m.echoScene === 'cete_baskini').length;
    r = applyAction(withDilemma(s, 'kapi_haraci'), { type: 'resolveDilemma', choiceId: 'reddet' });
    if (!r.ok) throw new Error(r.error);
    expect(r.state.memories.filter((m) => m.echoScene === 'cete_baskini').length).toBe(first);
  });

  it('kararı veren öldüyse sahneyi yaşayan biri karşılar', () => {
    let s = newGame(11);
    const [a, b] = activeCharacters(s);
    s = {
      ...s,
      characters: s.characters.map((c) => (c.id === a!.id ? { ...c, status: 'dead' as const, endedDay: 1 } : c)),
      memories: [
        { id: 'm_x', day: 1, text: 'eski karar', tone: 'cruel', charName: a!.name, echoScene: 'kabus', dueDay: s.day + 1 },
      ],
    };
    s = resolveTurn(allSleep(s));
    expect(s.pendingDilemma?.templateId).toBe('kabus');
    expect(s.pendingDilemma?.charName).toBe(b!.name);
  });

  it('yaşlı çiftin hikâyesi sırayla ilerler', () => {
    const tavuk = DILEMMA_TEMPLATES.find((d) => d.id === 'tavuklar')!;
    const piyano = DILEMMA_TEMPLATES.find((d) => d.id === 'piyano')!;
    expect(tavuk.notAfter).toContain('donmus_toprak');
    expect(piyano.notAfter).toContain('donmus_toprak');
  });
});

describe('ekonomi ve ekipman', () => {
  it('tek zırhı iki kişi aynı anda giyemez ve üstündeki satılamaz', () => {
    let s = newGame(5);
    s = { ...s, inventory: { ...s.inventory, armorVest: 1 } };
    const [a, b] = activeCharacters(s);
    const r1 = applyAction(s, { type: 'setEquipment', charId: a!.id, slot: 'armor', value: 'armorVest' });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const r2 = applyAction(r1.state, { type: 'setEquipment', charId: b!.id, slot: 'armor', value: 'armorVest' });
    expect(r2.ok).toBe(false);
    const r3 = applyAction(r1.state, { type: 'sell', item: 'armorVest' });
    expect(r3.ok).toBe(false);
    // Aynı kişi yeniden takabilir
    expect(applyAction(r1.state, { type: 'setEquipment', charId: a!.id, slot: 'armor', value: 'armorVest' }).ok).toBe(true);
  });

  it('tüccarda al-sat kâr üretmez', () => {
    let s = newGame(3);
    s = {
      ...s,
      factions: { ...s.factions, trader: { ...s.factions.trader, reputation: 60 } },
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, archetype: 'engineer' as const } : c)),
    };
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      expect(sellPrice(s, id), id).toBeLessThan(buyPrice(s, id));
    }
  });
});

describe('hikâye bölümleri ve son', () => {
  it('öbür sığınakların çatışması "ilk baskın" bölümünü açmaz', () => {
    const before = newGame(2);
    const after: GameState = {
      ...before,
      day: before.day + 1,
      nightLog: { day: before.day, threat: 1, encounters: [], homeRaid: null, rivalRaids: [{ targetId: 'r1', attacker: 'Yağmacılar', success: true }] },
      reports: [{ day: before.day, entries: [{ tone: 'event', text: 'Gece yağmacılar baskın yaptı.', tag: 'raid' }] }],
    };
    expect(detectStoryChapter(before, after, ['winterArrives', 'frontlineClose'])).toBeNull();
  });

  it('ilk kayıp ve son hafta bölümleri tetiklenir', () => {
    const before = newGame(2);
    const dead: GameState = {
      ...before,
      day: before.day + 1,
      characters: before.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 1 } : c)),
    };
    expect(detectStoryChapter(before, dead, [])).toBe('firstLoss');
    const late: GameState = { ...before, day: before.seasonLength - 3 };
    expect(detectStoryChapter(late, late, ['firstRaid', 'winterArrives', 'frontlineClose', 'nightsHarden'])).toBe('lastWeek');
  });

  it('son, kaybedilenleri adıyla anar', () => {
    const s = newGame(4);
    const end: GameState = {
      ...s,
      characters: s.characters.map((c, i) => (i === 0 ? { ...c, status: 'dead' as const, endedDay: 9 } : c)),
      gameOver: { reason: 'ceasefire', score: 0 },
    };
    const ending = computeBranchingEnding(end);
    expect(ending.paragraphs.join(' ')).toContain(firstName(s.characters[0]!.name));
  });
});
