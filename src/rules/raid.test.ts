import { describe, expect, it } from 'vitest';
import { RAID } from './content';
import { allocateWeapons } from './helpers';
import { applyAction, newGame, resolveTurn } from './engine';
import {
  entryStrength,
  homeSnapshot,
  npcRaiders,
  previewRaid,
  resolveRaid,
  rivalSnapshot,
  sanitizeSquad,
  typicalRaiders,
  type AttackSquad,
  type ShelterSnapshot,
} from './raid';
import { Rng } from './rng';
import type { GameState } from './types';

function shelter(over: Partial<ShelterSnapshot> = {}): ShelterSnapshot {
  return {
    id: 's',
    name: 'Test',
    defenders: [
      { id: 'd1', name: 'Nöbetçi', power: 4, awake: true, mitigation: 1 },
      { id: 'd2', name: 'Uyuyan', power: 3, awake: false, mitigation: 1 },
    ],
    steelDoor: 0,
    barricade: 0,
    trapAlarm: 0,
    alarmOnline: false,
    floodlight: false,
    hiddenStash: 0,
    bearTrap: 0,
    barbedWire: 0,
    shock: 0,
    molotov: 0,
    stash: { canned: 10, cleanWater: 10, wood: 10, meds: 4 },
    reserved: {},
    ...over,
  };
}

function squad(power = 4, n = 2, over: Partial<AttackSquad> = {}): AttackSquad {
  return {
    name: 'Ekip',
    fighters: Array.from({ length: n }, (_, i) => ({
      id: `f${i}`,
      name: `F${i}`,
      power,
      breach: 2.6,
      noise: 0,
      stealth: 0,
      mitigation: 1,
      carry: 8,
    })),
    molotov: 0,
    breachCharge: 0,
    ...over,
  };
}

function lossRate(sq: AttackSquad, s: ShelterSnapshot, n = 400): number {
  let lost = 0;
  for (let i = 1; i <= n; i++) if (resolveRaid(sq, s, new Rng(i)).success) lost++;
  return lost / n;
}

/** Gürültüsüz, 6. günden sonra bir sabah. */
function quietDay(seed: number, day = 10): GameState {
  const s = newGame(seed);
  return {
    ...s,
    day,
    pendingDilemma: null,
    pendingNewcomer: null,
    cityEvents: [],
    raidShieldUntil: 999,
    characters: s.characters.map((c) => ({ ...c, health: 100, fatigue: 0, morale: 80, orders: { ...c.orders, night: { kind: 'sleep' } } })),
  };
}

describe('baskın çözümü', () => {
  it('aynı tohumla aynı sonucu verir', () => {
    const a = resolveRaid(squad(), shelter(), new Rng(42));
    const b = resolveRaid(squad(), shelter(), new Rng(42));
    expect(a).toEqual(b);
  });

  it('kapı ve barikat yeterince sağlamsa yağmacılar içeri giremez', () => {
    const fortress = shelter({ steelDoor: 2, barricade: 2 });
    expect(entryStrength(fortress)).toBe(12);
    for (let i = 1; i <= 50; i++) {
      const out = resolveRaid(typicalRaiders(10), fortress, new Rng(i));
      expect(out.breached).toBe(false);
      expect(out.success).toBe(false);
      expect(out.loot).toEqual({});
    }
  });

  it('patlayıcı kapıyı açar, gerektiği kadar harcanır ve herkesi uyandırır', () => {
    const s = shelter({ steelDoor: 2, barricade: 1 });
    const out = resolveRaid(squad(4, 2, { breachCharge: 3 }), s, new Rng(7));
    expect(out.spent.attacker.breachCharge).toBe(1);
    expect(out.detected).toBe(true);
    expect(out.breached).toBe(true);
  });

  it('kasa kapısında patlayıcı yarı etkilidir', () => {
    const vault = shelter({ steelDoor: 3, barricade: 0 });
    const out = resolveRaid(squad(4, 1, { breachCharge: 1 }), vault, new Rng(3));
    expect(out.breachPower).toBeCloseTo(2.6 + RAID.breach.charge * RAID.vaultChargeMult);
  });

  it('gizli zuladaki pay ve savunanların silahları asla çalınmaz', () => {
    const s = shelter({ hiddenStash: 3, defenders: [], stash: { canned: 10, meds: 4, shotgun: 1 }, reserved: { shotgun: 1 } });
    for (let i = 1; i <= 60; i++) {
      const out = resolveRaid(squad(8, 3), s, new Rng(i));
      if (!out.success) continue; // savunmasız evde bile %4 şans kalır
      expect(out.loot.canned ?? 0).toBeLessThanOrEqual(4); // %40 sınırı, %50 zula
      expect(out.loot.meds ?? 0).toBeLessThanOrEqual(2);
      expect(out.loot.shotgun ?? 0).toBe(0);
      expect(out.hiddenSaved).toBe(7);
    }
  });

  it('tuzaklar saldırganı yaralar; ayı kapanı tetiklenince harcanır', () => {
    let trapped = 0;
    for (let i = 1; i <= 40; i++) {
      const out = resolveRaid(squad(), shelter({ bearTrap: 2, barbedWire: 2 }), new Rng(i));
      expect(out.spent.defender.bearTrap).toBe(out.trapped.bearTrap);
      expect(out.trapped.wire).toBe(2);
      expect(out.attackerHurt.length).toBeGreaterThan(0);
      trapped += out.trapped.bearTrap;
    }
    expect(trapped).toBeGreaterThan(20);
  });

  it('savunma yatırımı soyulma oranını belirgin düşürür', () => {
    const raiders = typicalRaiders(20);
    const bare = lossRate(raiders, shelter({ defenders: [{ id: 'g', name: 'G', power: 3.8, awake: true, mitigation: 1 }] }));
    const fortified = lossRate(
      raiders,
      shelter({
        defenders: [{ id: 'g', name: 'G', power: 3.8, awake: true, mitigation: 1 }],
        steelDoor: 1,
        barricade: 1,
        barbedWire: 2,
        bearTrap: 1,
      }),
    );
    expect(bare).toBeGreaterThan(0.4);
    expect(fortified).toBeLessThan(bare - 0.2);
  });

  it('çalınabilecek eşya miktarı savunma puanı ile ters orantılıdır ve tam savunmada sıfırlanır', () => {
    const lowDef = shelter({
      defenders: [{ id: 'd1', name: 'Gözcü', power: 2, awake: true, mitigation: 1 }],
      stash: { canned: 20, cleanWater: 20, wood: 20, meds: 10 },
    });
    const midDef = shelter({
      defenders: [
        { id: 'd1', name: 'Nöbetçi 1', power: 4.5, awake: true, mitigation: 1 },
        { id: 'd2', name: 'Nöbetçi 2', power: 4.5, awake: true, mitigation: 1 },
      ],
      steelDoor: 1,
      barricade: 1,
      stash: { canned: 20, cleanWater: 20, wood: 20, meds: 10 },
    });
    const fullDef = shelter({
      defenders: [
        { id: 'd1', name: 'Nöbetçi 1', power: 6.5, awake: true, mitigation: 1 },
        { id: 'd2', name: 'Nöbetçi 2', power: 6.5, awake: true, mitigation: 1 },
        { id: 'd3', name: 'Nöbetçi 3', power: 6.0, awake: true, mitigation: 1 },
      ],
      steelDoor: 2,
      barricade: 2,
      stash: { canned: 20, cleanWater: 20, wood: 20, meds: 10 },
    });

    const heavyAttackers = squad(12, 4, { breachCharge: 2 });
    const countLoot = (l: Partial<Record<string, number>>): number =>
      Object.values(l).reduce<number>((a, b) => a + (b ?? 0), 0);

    let lowStolen = 0;
    let midStolen = 0;
    let fullStolen = 0;
    for (let i = 1; i <= 40; i++) {
      const outLow = resolveRaid(heavyAttackers, lowDef, new Rng(i));
      const outMid = resolveRaid(heavyAttackers, midDef, new Rng(i));
      const outFull = resolveRaid(heavyAttackers, fullDef, new Rng(i));
      lowStolen += countLoot(outLow.loot);
      midStolen += countLoot(outMid.loot);
      fullStolen += countLoot(outFull.loot);
      if (outMid.breached && outMid.success && outMid.defensePower > 0) {
        expect(outMid.savedByDefense).toBeGreaterThan(0);
      }
      expect(countLoot(outFull.loot)).toBe(0);
    }
    expect(lowStolen).toBeGreaterThan(midStolen);
    expect(midStolen).toBeGreaterThan(0);
    expect(fullStolen).toBe(0);
  });

  it('önizleme, ortalama sonuçla tutarlıdır', () => {
    const s = shelter();
    const sq = squad(3.5, 2);
    const p = previewRaid(sq, s);
    const real = lossRate(sq, s, 600);
    expect(Math.abs(p.winPct / 100 - real)).toBeLessThan(0.15);
  });

  it('yağmacılar gün ilerledikçe güçlenir ama sayıları sınırlı kalır', () => {
    const early = npcRaiders(8, new Rng(1));
    const late = npcRaiders(40, new Rng(1));
    expect(late.fighters[0]!.power).toBeGreaterThan(early.fighters[0]!.power);
    expect(late.fighters.length).toBeLessThanOrEqual(3);
  });
});

describe('evdeki savunma', () => {
  it('evde kalanlara en güçlü silah verilir; pompalı evde tabancadan güçlüdür', () => {
    const s = quietDay(5);
    const st: GameState = {
      ...s,
      inventory: { ...s.inventory, knife: 0, pistol: 1, ammo: 2, shotgun: 1, shells: 2 },
      characters: s.characters.map((c, i) => ({ ...c, orders: { ...c.orders, night: i === 0 ? { kind: 'guard' } : { kind: 'sleep' } } })),
    };
    const alloc = allocateWeapons(st);
    const guard = st.characters[0]!;
    expect(alloc.defenders[guard.id]?.weapon).toBe('shotgun');
    expect(alloc.defenders[guard.id]?.hasAmmo).toBe(true);
    const snap = homeSnapshot(st, alloc);
    expect(snap.reserved.shotgun).toBe(1);
  });

  it('çelik kapı seviyesi ve zula anlık görüntüye yansır', () => {
    const s = quietDay(6);
    const st: GameState = {
      ...s,
      structures: { ...s.structures, steelDoor: 1, hiddenStash: 1, barricade: 1 },
      structureLevels: { steelDoor: 2, hiddenStash: 3 },
      inventory: { ...s.inventory, bearTrap: 2, molotov: 1 },
    };
    const snap = homeSnapshot(st, allocateWeapons(st));
    expect(snap.steelDoor).toBe(2);
    expect(snap.hiddenStash).toBe(3);
    expect(entryStrength(snap)).toBe(RAID.doorByLevel[2]! + RAID.barricadePerLevel);
    expect(snap.bearTrap).toBe(2);
  });
});

describe('bot sığınaklara baskın', () => {
  it('ilk günlerde ve koruma altındaki sığınağa baskın emri verilemez; gözetleme verilebilir', () => {
    const s = newGame(9);
    const c = s.characters[0]!;
    const early = applyAction(s, { type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: 'rv_bakery', weapon: 'knife' } });
    expect(early.ok).toBe(false);
    const later = { ...s, day: 10, rivals: s.rivals.map((r) => (r.id === 'rv_bakery' ? { ...r, shieldUntil: 11 } : r)) };
    expect(applyAction(later, { type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: 'rv_bakery', weapon: 'knife' } }).ok).toBe(false);
    expect(
      applyAction(later, { type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: 'rv_bakery', weapon: 'knife', mode: 'scout' } }).ok,
    ).toBe(true);
    expect(applyAction(later, { type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: 'yok', weapon: 'knife' } }).ok).toBe(false);
  });

  it('baskın gece çözülür: rapor, kin, koruma ve ganimet işlenir', () => {
    let wins = 0;
    let losses = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const base = quietDay(seed);
      let s: GameState = { ...base, inventory: { ...base.inventory, pistol: 2, ammo: 6, molotov: 2 } };
      for (const c of s.characters) {
        const res = applyAction(s, {
          type: 'setNightTask',
          charId: c.id,
          task: { kind: 'raidPlayer', targetPlayerId: 'rv_bakery', weapon: 'pistol', kit: { molotov: 1 } },
        });
        expect(res.ok).toBe(true);
        if (res.ok) s = res.state;
      }
      const next = resolveTurn(s);
      const raidLines = next.reports[0]!.entries.filter((e) => e.tag === 'raid');
      expect(raidLines.length).toBeGreaterThan(0);
      const bakery = next.rivals.find((r) => r.id === 'rv_bakery')!;
      expect(bakery.grudge).toBeGreaterThan(0);
      if (raidLines.some((e) => e.text.includes('baskınını kazandı'))) {
        wins++;
        expect(bakery.shieldUntil).toBe(s.day + RAID.shieldDays);
        expect(next.moralRecord).toBeLessThan(s.moralRecord);
      } else {
        losses++;
      }
      // Fişek/mermi harcandıysa en fazla kişi başı 1.
      expect((s.inventory.ammo ?? 0) - (next.inventory.ammo ?? 0)).toBeLessThanOrEqual(2);
    }
    expect(wins).toBeGreaterThan(5);
    expect(losses).toBeGreaterThan(0);
  });

  it('gözetleme savunmayı görünür kılar ya da yakalanınca seni tanıtır', () => {
    let seen = 0;
    let intel = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = quietDay(seed);
      const c = s.characters[0]!;
      const res = applyAction(s, { type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: 'rv_depot', weapon: 'none', mode: 'scout' } });
      if (res.ok) s = res.state;
      const next = resolveTurn(s);
      const r = next.rivals.find((x) => x.id === 'rv_depot')!;
      if ((r.intelUntil ?? 0) >= s.day) intel++;
      if (r.knowsYou) seen++;
      // Gözetleme baskın değildir (o gece başka biri basmadıysa depo yağmalanmamış olmalı).
      const hitByOthers = next.nightLog?.rivalRaids.some((x) => x.targetId === 'rv_depot' && x.success);
      if (!hitByOthers) expect(r.lastRaidedDay).toBeNull();
    }
    expect(intel + seen).toBe(20);
    expect(intel).toBeGreaterThan(seen);
  });

  it('kin besleyen sığınak misillemeye gelir', () => {
    let revenge = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = quietDay(seed, 15);
      const angry: GameState = {
        ...s,
        raidShieldUntil: 0,
        rivals: s.rivals.map((r) => (r.id === 'rv_depot' ? { ...r, knowsYou: true, grudge: 90 } : r)),
      };
      const next = resolveTurn(angry);
      if (next.reports[0]!.entries.some((e) => e.tag === 'defense' && e.text.startsWith('Demiryolu Deposu'))) revenge++;
    }
    expect(revenge).toBeGreaterThan(5);
  });

  it('bot sığınağın savunması kademesiyle artar', () => {
    const s = newGame(1);
    const [bakery, , , precinct] = s.rivals;
    const def = (x: ShelterSnapshot) => x.defenders.reduce((a, d) => a + d.power, 0);
    expect(def(rivalSnapshot(precinct!, 10))).toBeGreaterThan(def(rivalSnapshot(bakery!, 10)) * 2);
  });
});

describe('sunucu ekibi doğrulaması', () => {
  it('olanaksız değerleri kırpar, bozuk girdiyi reddeder', () => {
    expect(sanitizeSquad(null)).toBeNull();
    expect(sanitizeSquad({ fighters: [] })).toBeNull();
    const sq = sanitizeSquad({
      fighters: Array.from({ length: 12 }, () => ({ power: 999, breach: 50, carry: 1e6, mitigation: 0, stealth: 5 })),
      molotov: 99,
      breachCharge: -3,
    })!;
    expect(sq.fighters).toHaveLength(6);
    expect(Math.max(...sq.fighters.map((f) => f.power))).toBeLessThanOrEqual(14);
    expect(sq.fighters[0]!.carry).toBe(20);
    expect(sq.fighters[0]!.mitigation).toBeGreaterThanOrEqual(0.4);
    expect(sq.molotov).toBe(4);
    expect(sq.breachCharge).toBe(0);
  });
});
