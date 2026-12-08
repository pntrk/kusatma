import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn, activeCharacters, isBroken } from './index';
import { MASTERY, gainMastery, rankForXp, skillRank, topSkill } from './mastery';
import type { Character, ReportEntry } from './types';

function crew(): Character[] {
  return activeCharacters(newGame(7)).map((c) => ({ ...c, orders: { ...c.orders } }));
}

describe('ekip ustalığı', () => {
  it('basamaklar eşiklerle hesaplanır', () => {
    expect(rankForXp(0)).toBe(0);
    expect(rankForXp(MASTERY.thresholds[1])).toBe(1);
    expect(rankForXp(MASTERY.thresholds[3] + 5)).toBe(3);
  });

  it('aynı işi yapan karakter deneyim kazanır, basamak atlayınca rapora yazılır', () => {
    const [a] = crew();
    a!.orders = { ...a!.orders, day: { kind: 'craft' }, night: { kind: 'guard' } };
    a!.skills = { craft: MASTERY.thresholds[1] - 1 };
    const entries: ReportEntry[] = [];
    gainMastery([a!], () => false, entries);
    expect(a!.skills?.craft).toBe(MASTERY.thresholds[1]);
    expect(a!.skills?.guard).toBe(1);
    expect(skillRank(a!, 'craft')).toBe(1);
    expect(entries.some((e) => e.text.includes(a!.name))).toBe(true);
  });

  it('usta ile aynı işi yapan acemi daha hızlı öğrenir', () => {
    const [a, b] = crew();
    a!.orders = { ...a!.orders, day: { kind: 'garden' }, night: { kind: 'sleep' } };
    b!.orders = { ...b!.orders, day: { kind: 'garden' }, night: { kind: 'sleep' } };
    a!.skills = { garden: MASTERY.thresholds[2] };
    b!.skills = {};
    gainMastery([a!, b!], () => false, []);
    expect(b!.skills?.garden).toBe(1 + MASTERY.mentorBonus);
    expect(a!.skills?.garden).toBe(MASTERY.thresholds[2] + 1);
  });

  it('çökmüş karakter öğrenmez', () => {
    const [a] = crew();
    a!.orders = { ...a!.orders, day: { kind: 'craft' } };
    gainMastery([a!], () => true, []);
    expect(a!.skills?.craft ?? 0).toBe(0);
  });

  it('atölye ustalığı günlük iş puanını artırır', () => {
    const base = newGame(11);
    const crafter = activeCharacters(base)[0]!;
    const setup = (xp: number) => ({
      ...base,
      craftQueue: [{ recipeId: 'craft_riotGear', progress: 0 }],
      characters: base.characters.map((c) =>
        c.id === crafter.id
          ? { ...c, skills: { craft: xp }, orders: { ...c.orders, day: { kind: 'craft' as const } } }
          : { ...c, orders: { ...c.orders, day: { kind: 'rest' as const } } },
      ),
    });
    const novice = resolveTurn(setup(0));
    const expert = resolveTurn(setup(MASTERY.thresholds[3]));
    const prog = (s: typeof novice) => s.craftQueue.find((j) => j.recipeId === 'craft_riotGear')?.progress ?? 999;
    expect(prog(expert)).toBeGreaterThan(prog(novice));
    expect(isBroken(crafter)).toBe(false);
  });

  it('en yüksek ustalık rozeti', () => {
    expect(topSkill({ skills: { scout: 9, craft: 2 } })).toEqual({ id: 'scout', rank: 2 });
    expect(topSkill({ skills: { craft: 1 } })).toBeNull();
  });
});
