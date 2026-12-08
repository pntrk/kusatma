import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import { simulateScavenge } from './helpers';
import { NIGHT_THREAT, gearReadiness, nightThreat, raiderExtra } from './nightThreat';
import { npcRaiders } from './raid';
import { Rng } from './rng';
import type { Character, GameState } from './types';

function nightAt(seed: number, day: number): GameState {
  const s = newGame(seed);
  return { ...s, day, pendingDilemma: null, pendingNewcomer: null, cityEvents: [] };
}

describe('gece tehdidi', () => {
  it('günler ilerledikçe seviye yalnızca artar ve her şey sertleşir', () => {
    let prev = nightThreat(1);
    expect(prev.level).toBe(1);
    for (let d = 2; d <= 45; d++) {
      const t = nightThreat(d);
      expect(t.level).toBeGreaterThanOrEqual(prev.level);
      expect(t.risk).toBeGreaterThanOrEqual(prev.risk);
      expect(t.enemy).toBeGreaterThanOrEqual(prev.enemy);
      expect(t.weaponPower).toBeGreaterThanOrEqual(prev.weaponPower);
      expect(t.armorMitigation).toBeLessThanOrEqual(prev.armorMitigation);
      prev = t;
    }
    expect(nightThreat(45).level).toBe(5);
    expect(NIGHT_THREAT.levels).toHaveLength(5);
  });

  it('geç gecelerde silah ve zırh önerilir; çelik yelek ve tabanca yeter', () => {
    const bare = { equipment: { weapon: 'none', armor: 'none', tool: 'none', pack: 'none' } } as unknown as Character;
    const early = gearReadiness(3, bare);
    expect(early.weaponOk && early.armorOk).toBe(true);
    const late = gearReadiness(40, bare);
    expect(late.weaponOk).toBe(false);
    expect(late.armorOk).toBe(false);
    expect(late.needWeapon).toBe('Tabanca');
    expect(late.needArmor).toBe('Çelik Yelek');
    const geared = { equipment: { ...bare.equipment, armor: 'armorVest' } } as unknown as Character;
    expect(gearReadiness(40, geared, 'pistol').weaponOk).toBe(true);
    expect(gearReadiness(40, geared, 'pistol').armorOk).toBe(true);
    // Motor montu 4. seviyeye yeter, 5.'ye yetmez
    const jacket = { equipment: { ...bare.equipment, armor: 'motoJacket' } } as unknown as Character;
    expect(gearReadiness(28, jacket).armorOk).toBe(true);
    expect(gearReadiness(40, jacket).armorOk).toBe(false);
  });

  it('aynı keşif geç gecede daha riskli; donanım riski düşürür', () => {
    const early = nightAt(3, 4);
    const late = nightAt(3, 38);
    const c = early.characters[0]!;
    const a = simulateScavenge(early, c, 'supermarket', 'aggressive', 'none');
    const b = simulateScavenge(late, c, 'supermarket', 'aggressive', 'none');
    expect(b.enemyThreatScore).toBeGreaterThan(a.enemyThreatScore);
    expect(b.encounterRiskPct).toBeGreaterThan(a.encounterRiskPct);
    expect(b.weaponOk).toBe(false);
    const armed = { ...c, equipment: { ...c.equipment, armor: 'armorVest' as const } };
    const withGear = simulateScavenge({ ...late, inventory: { ...late.inventory, ammo: 5 } }, armed, 'supermarket', 'aggressive', 'pistol');
    expect(withGear.weaponOk && withGear.armorOk).toBe(true);
    expect(withGear.encounterRiskPct).toBeLessThan(b.encounterRiskPct);
  });

  it('yağmacı ekibi kuşatma uzadıkça büyür', () => {
    expect(raiderExtra(5, 0)).toBe(0);
    expect(raiderExtra(40, 0.99)).toBeGreaterThanOrEqual(1);
    const avg = (day: number) => {
      const rng = new Rng(7);
      let n = 0;
      for (let i = 0; i < 200; i++) n += npcRaiders(day, rng).fighters.length;
      return n / 200;
    };
    expect(avg(40)).toBeGreaterThan(avg(8) + 0.8);
  });
});

describe('gece özeti', () => {
  it('her tur gecenin özetini yazar; sığınaklar arası baskınlar ara sıra olur', () => {
    let rivalRaids = 0;
    let homeRaids = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = nightAt(seed, 30);
      const next = resolveTurn(s);
      expect(next.nightLog?.day).toBe(30);
      expect(next.nightLog?.threat).toBe(nightThreat(30).level);
      rivalRaids += next.nightLog!.rivalRaids.length;
      if (next.nightLog!.homeRaid) {
        homeRaids++;
        const raid = next.nightLog!.homeRaid;
        expect(raid.size).toBeGreaterThanOrEqual(2);
        if (!raid.breached) expect(raid.success).toBe(false);
        expect(next.reports[0]!.entries.some((e) => e.tag === 'defense')).toBe(true);
      }
    }
    expect(rivalRaids).toBeGreaterThan(3);
    expect(rivalRaids).toBeLessThan(40);
    expect(homeRaids).toBeGreaterThan(3);
  });
});
