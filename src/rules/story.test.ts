import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn } from './engine';
import { chapterView, computeBranchingEnding, detectStoryChapter } from './narrative';
import { createCharacter, releaseMissingEquipment } from './internal';
import { resolveRaid, homeSnapshot, npcRaiders } from './raid';
import { allocateWeapons } from './helpers';
import { Rng } from './rng';
import type { GameState, NightLog } from './types';

function withCrew(n: number, seed = 7): GameState {
  const s = newGame(seed);
  const rng = new Rng(3);
  const used = new Set(s.characters.map((c) => c.archetype));
  while (s.characters.length < n) {
    const c = createCharacter(rng, `t${s.characters.length}`, 1, undefined, used);
    used.add(c.archetype);
    s.characters.push(c);
  }
  return s;
}

const quietLog = (day: number): NightLog => ({ day, threat: 0, encounters: [], homeRaid: null, rivalRaids: [] });

describe('hikâye bölümleri', () => {
  it('ilk baskın bölümü yalnızca sığınağa gerçek bir baskın olduğunda açılır', () => {
    const before = { ...newGame(1), day: 8 };
    const elsewhere: GameState = {
      ...before,
      day: 9,
      nightLog: quietLog(8),
      reports: [{ day: 8, entries: [{ tone: 'event', text: 'Uzakta iki sığınak arasında baskın oldu.', tag: 'raid' }] }],
    };
    expect(detectStoryChapter(before, elsewhere, ['halfway'])).toBeNull();

    const home: GameState = {
      ...elsewhere,
      nightLog: {
        ...quietLog(8),
        homeRaid: { attackers: 'Yağmacılar', revenge: false, size: 3, detected: true, breached: false, success: false, molotov: 0, charge: 0, trapped: 0, hurt: [], stolen: 0 },
      },
    };
    expect(detectStoryChapter(before, home, [])).toBe('firstRaid');
  });

  it('ilk ölüm ve tek kalan kişi bölümleri kişisel bir satırla açılır', () => {
    const before = withCrew(3);
    const after: GameState = structuredClone(before);
    after.day = before.day + 1;
    after.characters[1]!.status = 'dead';
    after.characters[1]!.endedDay = before.day;
    expect(detectStoryChapter(before, after, [])).toBe('firstLoss');
    const view = chapterView('firstLoss', after);
    expect(view.lines.some((l) => l.includes(after.characters[1]!.name))).toBe(true);
    expect(view.eyebrow.startsWith(`${after.day}. GÜN`)).toBe(true);

    after.characters[2]!.status = 'dead';
    expect(detectStoryChapter(before, after, [])).toBe('lastStanding');
  });

  it('güne bağlı bölümler kaçırılırsa ertesi gece yine gelir, bir kez görülür', () => {
    const s = newGame(2);
    const mid = { ...s, day: 24 };
    expect(detectStoryChapter({ ...s, day: 23 }, mid, ['winterArrives', 'firstRaid'])).toBe('halfway');
    expect(detectStoryChapter({ ...s, day: 24 }, { ...s, day: 25 }, ['winterArrives', 'firstRaid'])).toBe('halfway');
    expect(detectStoryChapter({ ...s, day: 24 }, { ...s, day: 25 }, ['winterArrives', 'firstRaid', 'halfway'])).toBeNull();
    expect(detectStoryChapter({ ...s, day: 42 }, { ...s, day: 43 }, ['winterArrives', 'firstRaid', 'halfway', 'thaw'])).toBe('ceasefireEve');
  });
});

describe('sonlar', () => {
  it('kaybedilenleri ve akılda kalan kararları anlatır, sezon uzunluğunu sabit yazmaz', () => {
    const s = withCrew(2);
    s.seasonLength = 30;
    s.day = 31;
    s.moralRecord = 0;
    s.characters[1]!.status = 'dead';
    s.memories = [{ id: 'm1', day: 5, text: 'Elif, yaralı askeri içeri aldı.', tone: 'kind', charName: 'Dr. Elif Karaca' }];
    s.gameOver = { reason: 'ceasefire', score: 0 };
    const end = computeBranchingEnding(s);
    expect(end.id).toBe('ashes');
    expect(end.title).toContain('30');
    const text = end.paragraphs.join(' ');
    expect(text).toContain(s.characters[1]!.name);
    expect(text).toContain('5. gün');
  });
});

describe('oyun sonu ve ikilemler', () => {
  it('ateşkes gecesi açık ikilem ya da kapıda bekleyen bırakmaz', () => {
    let s: GameState = { ...newGame(3), day: 45, seasonLength: 45 };
    s = resolveTurn(s);
    expect(s.gameOver?.reason).toBe('ceasefire');
    expect(s.pendingDilemma).toBeNull();
    expect(s.pendingNewcomer).toBeNull();
  });

  it('kararı veren kişi artık yoksa geri dönen sahne kapıya gelmez', () => {
    const s = withCrew(2);
    s.day = 10;
    s.memories = [
      { id: 'm1', day: 6, text: 'x', tone: 'kind', charName: 'Yok Biri', echoScene: 'anne_doner', dueDay: 9 },
    ];
    const next = resolveTurn(s);
    expect(next.pendingDilemma?.templateId).not.toBe('anne_doner');
    expect(next.memories.find((m) => m.id === 'm1')?.returnedDay).toBe(11);
  });
});

describe('ekipman', () => {
  it('tek bir zırh iki kişiye takılamaz, takılıysa satılamaz', () => {
    const s = withCrew(2);
    s.inventory = { ...s.inventory, armorVest: 1 };
    const [a, b] = s.characters;
    const r1 = applyAction(s, { type: 'setEquipment', charId: a!.id, slot: 'armor', value: 'armorVest' });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const r2 = applyAction(r1.state, { type: 'setEquipment', charId: b!.id, slot: 'armor', value: 'armorVest' });
    expect(r2.ok).toBe(false);
    const sold = applyAction(r1.state, { type: 'sell', item: 'armorVest' });
    expect(sold.ok).toBe(false);
  });

  it('stoktan giden eşya üstten de çıkar', () => {
    const s = withCrew(2);
    for (const c of s.characters) c.equipment = { ...c.equipment, tool: 'crowbar' };
    const out = releaseMissingEquipment(s.characters, { crowbar: 1 });
    expect(out.filter((c) => c.equipment.tool === 'crowbar')).toHaveLength(1);
  });
});

describe('baskın ganimeti', () => {
  it('savunmada kullanılan kapan ve dışarıdakilerin silahı çalınamaz', () => {
    let robbed = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = withCrew(2, seed);
      s.day = 20;
      s.inventory = { ...s.inventory, bearTrap: 2, pistol: 1, ammo: 1 };
      const out = s.characters[0]!;
      out.orders.night = { kind: 'scavenge', locationId: 'apartment', stance: 'cautious', weapon: 'pistol' } as typeof out.orders.night;
      const alloc = allocateWeapons(s);
      const snap = homeSnapshot(s, alloc);
      expect(snap.reserved.pistol ?? 0).toBe(1);
      const rng = new Rng(seed);
      const squad = npcRaiders(30, rng);
      const res = resolveRaid(squad, snap, rng);
      if (res.success) robbed++;
      expect((res.loot.bearTrap ?? 0) + res.spent.defender.bearTrap).toBeLessThanOrEqual(2);
      expect(res.loot.pistol ?? 0).toBe(0);
    }
    expect(robbed).toBeGreaterThan(0);
  });
});
