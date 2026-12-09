// Mantık denetiminde bulunan hataların kalıcı testleri.
import { describe, expect, it } from 'vitest';
import {
  ALT_PEOPLE,
  ARCHETYPES,
  ECHO_SCENES,
  PERSONAL_SCENES,
  RAID,
  allocateWeapons,
  chapterEyebrow,
  computeBranchingEnding,
  dailyPowerBalance,
  detectStoryChapter,
  fillChar,
  homeSnapshot,
  newGame,
  powerDispatch,
  resolveRaid,
  resolveTurn,
  typicalRaiders,
  withSuffix,
  type GameState,
} from './index';
import { Rng } from './rng';
import { createNewcomer } from './internal';

function quiet(s: GameState): GameState {
  return { ...s, pendingDilemma: null, pendingNewcomer: null, cityEvents: [], craftQueue: [] };
}

describe('Türkçe ek uyumu', () => {
  it('ada göre ’ın/’ı/’a ekleri uyumlanır ve "Dr." atılır', () => {
    expect(fillChar('{char}’ın çantası', 'Dr. Elif Karaca')).toBe('Elif’in çantası');
    expect(fillChar('{char}’ı gördü', 'Defne Yalçın')).toBe('Defne’yi gördü');
    expect(fillChar('{char}’a dedi', 'Tuna Bozkurt')).toBe('Tuna’ya dedi');
    expect(fillChar('{char}’ın', 'Burak Kaya')).toBe('Burak’ın');
    expect(withSuffix(60, 'dat', "'")).toBe("60'a");
    expect(withSuffix('Eski Mahalle', 'loc', "'")).toBe("Eski Mahalle'de");
    expect(withSuffix('Merkez Bulvar', 'loc', "'")).toBe("Merkez Bulvar'da");
  });
});

describe('güç dağıtımı', () => {
  it('cihaz ancak bedeli karşılanırsa çalışır; ödenen alarm baskında da çevrimiçidir', () => {
    const base = newGame(3);
    // 10 Ah: ışık (2) + alarm (5) karşılanır, telsiz (6) karşılanamaz.
    const s: GameState = {
      ...base,
      powerStorage: 10,
      structures: { ...base.structures, solarPanel: 0, trapAlarm: 1, radio: 1 },
    };
    const on = powerDispatch(s, 0);
    expect(on.nightLights).toBe(true);
    expect(on.trapAlarm).toBe(true);
    expect(on.radio).toBe(false);
    const bal = dailyPowerBalance(s);
    expect(bal.consumed).toBe(7);
    expect(homeSnapshot(s, allocateWeapons(s)).alarmOnline).toBe(true);
  });

  it('akü yoksa hiçbir cihaz çalışmaz', () => {
    const base = newGame(3);
    const s: GameState = { ...base, structures: { ...base.structures, batteryBank: 0 } };
    expect(Object.values(powerDispatch(s, 50)).some(Boolean)).toBe(false);
  });
});

describe('baskın kuralları', () => {
  it('her yığının en fazla çeyreği gider; küçük yığınlar ve kuşanılmış ekipman çalınamaz', () => {
    const base = newGame(1);
    const st: GameState = {
      ...base,
      day: 12,
      inventory: { ...base.inventory, meds: 1, insulin: 1, canned: 3, scrap: 20, crowbar: 1 },
    };
    const snap = homeSnapshot(st, allocateWeapons(st));
    const squad = typicalRaiders(30);
    squad.fighters.forEach((f) => (f.power = 40));
    for (let seed = 1; seed < 200; seed++) {
      const out = resolveRaid(squad, snap, new Rng(seed));
      expect(out.loot.meds ?? 0).toBe(0);
      expect(out.loot.insulin ?? 0).toBe(0);
      expect(out.loot.canned ?? 0).toBe(0);
      expect(out.loot.crowbar ?? 0).toBe(0); // başlangıçtaki levye kuşanılmış
      expect(out.loot.scrap ?? 0).toBeLessThanOrEqual(Math.floor(20 * RAID.maxStackShare));
    }
  });

  it('soyulan sığınak sonraki iki gece korunur', () => {
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const base = quiet(newGame(seed));
      const s: GameState = {
        ...base,
        day: 20,
        seed,
        rngState: seed,
        characters: base.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
        inventory: { ...base.inventory, scrap: 30, wood: 30 },
      };
      const next = resolveTurn(s);
      if (next.nightLog?.homeRaid?.success) {
        found = true;
        expect(next.raidShieldUntil).toBe(20 + RAID.shieldDays);
      }
    }
    expect(found).toBe(true);
  });
});

describe('hikâye', () => {
  it('kişisel sahnelerin geri dönüşleri tanımlı ve her sahnede bedelsiz bir seçenek var', () => {
    for (const sc of PERSONAL_SCENES) {
      expect(sc.choices.some((c) => !c.costItems), sc.id).toBe(true);
      for (const ch of sc.choices) {
        if (ch.echo) expect(ECHO_SCENES[ch.echo.scene], `${sc.id} → ${ch.echo.scene}`).toBeDefined();
        expect(ch.label).not.toContain('{char}');
      }
    }
  });

  it('asıl karakter daha önce geldiyse aynı meslekten başka biri gelir; kopya karakter gelmez', () => {
    const base = newGame(2);
    const doctor = { ...base.characters[0]!, name: ARCHETYPES.doctor.canonicalName, archetype: 'doctor' as const, status: 'dead' as const };
    const everyone = (Object.keys(ARCHETYPES) as (keyof typeof ARCHETYPES)[]).map((a, i) => ({
      ...base.characters[0]!,
      id: `x${i}`,
      name: ARCHETYPES[a].canonicalName,
      archetype: a,
      status: 'dead' as const,
    }));
    for (let seed = 1; seed < 30; seed++) {
      const nc = createNewcomer(new Rng(seed), { ...base, characters: [doctor, ...everyone] });
      expect(nc).not.toBeNull();
      expect(Object.values(ALT_PEOPLE).map((p) => p.name)).toContain(nc!.name);
    }
    const all = [...everyone, ...Object.entries(ALT_PEOPLE).map(([a, p], i) => ({ ...everyone[0]!, id: `y${i}`, name: p.name, archetype: a as keyof typeof ARCHETYPES }))];
    expect(createNewcomer(new Rng(1), { ...base, characters: all })).toBeNull();
  });

  it('İlk Baskın bölümü kendi baskınımızda değil, sığınağa yapılan baskında açılır', () => {
    const before = newGame(4);
    const outgoing: GameState = {
      ...before,
      day: 9,
      nightLog: { day: 8, threat: 0, encounters: [], homeRaid: null, rivalRaids: [] },
      reports: [{ day: 8, entries: [{ tone: 'neutral', text: 'Burak baskına çıktı ama eli boş döndü.', tag: 'raid' }] }],
    };
    expect(detectStoryChapter({ ...before, day: 8 }, outgoing, [])).not.toBe('firstRaid');
    const raided: GameState = {
      ...outgoing,
      nightLog: {
        ...outgoing.nightLog!,
        homeRaid: { attackers: 'Yağmacılar', revenge: false, size: 3, detected: true, breached: false, success: false, molotov: 0, charge: 0, trapped: 0, hurt: [], stolen: 0 },
      },
    };
    expect(detectStoryChapter({ ...before, day: 8 }, raided, [])).toBe('firstRaid');
    expect(chapterEyebrow('winterArrives', [])).toBe('BÖLÜM II · KIŞ BASTIRIYOR');
    expect(chapterEyebrow('firstRaid', ['winterArrives', 'firstRaid'])).toBe('BÖLÜM III · İLK BASKIN');
  });

  it('son metinleri sezon uzunluğunu ve sonradan gelenleri doğru anar', () => {
    const base = newGame(5);
    const s: GameState = {
      ...base,
      day: 46,
      moralRecord: 0,
      gameOver: { reason: 'ceasefire', score: 100 },
      characters: [
        ...base.characters,
        { ...base.characters[0]!, id: 'alt', name: ALT_PEOPLE.student.name, archetype: 'student', joinedDay: 40 },
      ],
    };
    const end = computeBranchingEnding(s);
    expect(end.id).toBe('ashes');
    expect(end.title).toBe('45 Günün Ardından');
    const alt = end.epilogues.find((e) => e.charId === 'alt')!;
    expect(alt.line).not.toMatch(/mektub|Ece|kırk beş/);
  });
});
