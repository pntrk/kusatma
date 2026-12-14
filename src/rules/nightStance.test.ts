import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn } from './engine';
import { capLoot, nightStanceMods } from './helpers';
import { sanitizeAction } from './actionGuard';
import { NIGHT_STANCE, PVP_RAID } from './content';
import { resolvePvpNightRaid } from './pvp';
import { Rng } from './rng';
import { publicDefenseScore, defenseScore } from './score';
import type { GameState } from './types';

function raider(seed: number): GameState {
  const s = newGame(seed);
  const [c] = s.characters;
  return {
    ...s,
    characters: s.characters.map((x) =>
      x.id === c!.id ? { ...x, orders: { ...x.orders, night: { kind: 'raidPlayer', targetPlayerId: 'D', weapon: 'knife' } } } : x,
    ),
  };
}

/** Herkes dışarıda arıyormuş gibi zayıf bir ev (baskın büyük olasılıkla başarılı). */
function weakHome(seed: number, stance?: GameState['nightStance']): GameState {
  const s = newGame(seed);
  return {
    ...s,
    inventory: { ...s.inventory, canned: 20, wood: 20, scrap: 20 },
    ...(stance ? { nightStance: stance } : {}),
  };
}

describe('gece duruşu', () => {
  it('eylem ve denetim: geçerli duruş kaydedilir, olağan seçilince alan kalkar', () => {
    const s = newGame(1);
    const w = applyAction(s, { type: 'setNightStance', stance: 'watch' });
    expect(w.ok && w.state.nightStance).toBe('watch');
    const n = applyAction(w.ok ? w.state : s, { type: 'setNightStance', stance: 'none' });
    expect(n.ok && n.state.nightStance).toBeUndefined();
    expect(sanitizeAction({ type: 'setNightStance', stance: 'ambush' })).toEqual({ type: 'setNightStance', stance: 'ambush' });
    expect(sanitizeAction({ type: 'setNightStance', stance: 'kale' })).toBeNull();
  });

  it('katlar: olağanda 1, nöbette savunma, saklamada ganimet ve iş', () => {
    expect(nightStanceMods({})).toEqual({ defenseMult: 1, lootMult: 1, homeFatigue: 0, workMult: 1 });
    expect(nightStanceMods({ nightStance: 'watch' }).defenseMult).toBe(NIGHT_STANCE.watch.defenseMult);
    expect(nightStanceMods({ nightStance: 'hide' }).lootMult).toBe(NIGHT_STANCE.hide.lootMult);
    expect(nightStanceMods({ nightStance: 'hide' }).workMult).toBeLessThan(1);
  });

  it('saklamak çalınanı azaltır, pusu saldıranı yaralar (aynı zarlarla)', () => {
    let lootNone = 0;
    let lootHide = 0;
    let hpNone = 0;
    let hpAmbush = 0;
    for (let i = 0; i < 40; i++) {
      const a = raider(100 + i);
      const run = (d: GameState) => resolvePvpNightRaid(a, 'A', d, 'D', 'D', new Rng(900 + i));
      const none = run(weakHome(300 + i));
      const hide = run(weakHome(300 + i, 'hide'));
      const amb = run(weakHome(300 + i, 'ambush'));
      const sum = (r: ReturnType<typeof run>) => Object.values(r.loot).reduce((x, q) => x + (q ?? 0), 0);
      lootNone += sum(none);
      lootHide += sum(hide);
      const hp = (r: ReturnType<typeof run>) => r.attacker.characters.find((c) => r.members.includes(c.id))?.health ?? 0;
      hpNone += hp(none);
      hpAmbush += hp(amb);
      if (amb.outcome) expect(amb.ambushed).toBe(true);
    }
    expect(lootHide).toBeLessThan(lootNone);
    expect(hpAmbush).toBeLessThan(hpNone);
  });

  it('pusu kurulup kimse gelmezse evdekiler yorulur', () => {
    const base = newGame(7);
    const calm = resolveTurn({ ...base, pendingDilemma: null });
    const ambush = resolveTurn({ ...base, pendingDilemma: null, nightStance: 'ambush' });
    const tired = (s: GameState) => s.characters.reduce((x, c) => x + c.fatigue, 0);
    expect(tired(ambush)).toBeGreaterThan(tired(calm));
  });
});

describe('ganimet tavanı ve gizli emirler', () => {
  it('tek baskında deponun en çok %30u gider (en az 3 parça)', () => {
    const loot = { canned: 10, wood: 5 };
    capLoot(loot, { canned: 20, wood: 10, scrap: 10 });
    expect(loot.canned + loot.wood).toBe(Math.floor(40 * PVP_RAID.lootCapShare));
    const small: Record<string, number> = { canned: 5 };
    capLoot(small, { canned: 5 });
    expect(small.canned).toBe(PVP_RAID.lootCapMin);
  });

  it('rakiplerin gördüğü savunma bu gecenin emirlerini göstermez', () => {
    const s = newGame(3);
    const out: GameState = {
      ...s,
      characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none' } } })),
    };
    expect(defenseScore(out)).toBeLessThan(defenseScore(s));
    expect(publicDefenseScore(out)).toBe(publicDefenseScore(s));
  });
});
