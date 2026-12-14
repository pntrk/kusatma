import { describe, expect, it } from 'vitest';
import {
  DILEMMA_TEMPLATES,
  DIFFICULTY_PROFILES,
  ECHO_SCENES,
  applyAction,
  count,
  difficultyOf,
  difficultyProfile,
  locationDepletionStatus,
  newGame,
  npcRaiders,
  outdoorTemp,
  raidChance,
  resolveTurn,
  typicalRaiders,
  warInflation,
} from './index';
import { Rng } from './rng';
import { worldPhase } from './turn/world';
import { createTurnContext } from './turn/context';

function squadPower(squad: ReturnType<typeof typicalRaiders>): number {
  return squad.fighters.reduce((s, f) => s + f.power, 0);
}

describe('difficulty profiles and 45-day siege depth', () => {
  it('initializes standard and hardcore games with distinct starting stocks and winter windows', () => {
    const std = newGame(42, 'standard');
    const hc = newGame(42, 'hardcore');

    expect(difficultyOf(std)).toBe('standard');
    expect(difficultyOf(hc)).toBe('hardcore');
    expect(hc.winterStart).toBeLessThan(std.winterStart);
    expect(hc.winterEnd).toBeGreaterThan(std.winterEnd);
    expect(count(hc.inventory, 'canned')).toBeLessThan(count(std.inventory, 'canned'));
    expect(count(hc.inventory, 'wood')).toBeLessThan(count(std.inventory, 'wood'));
    expect(hc.tradeCredit).toBeLessThan(std.tradeCredit);
    expect(hc.powerStorage).toBeLessThan(std.powerStorage);
  });

  it('makes deep winter meaningfully colder in hardcore than standard', () => {
    const std = newGame(101, 'standard');
    const hc = newGame(101, 'hardcore');

    const stdTemp = outdoorTemp(std, 25);
    const hcTemp = outdoorTemp(hc, 25);
    expect(hcTemp).toBeLessThan(stdTemp);
  });

  it('escalates night raids in late siege and scales with difficulty', () => {
    const std = newGame(77, 'standard');
    const hc = newGame(77, 'hardcore');

    const earlyStdChance = raidChance({ ...std, day: 10 }, false);
    const lateStdChance = raidChance({ ...std, day: 38 }, false);
    const lateHcChance = raidChance({ ...hc, day: 38 }, false);

    expect(lateStdChance).toBeGreaterThan(earlyStdChance);
    expect(lateHcChance).toBeGreaterThan(lateStdChance);

    const earlyRaiders = typicalRaiders(10, 'standard');
    const lateRaiders = typicalRaiders(38, 'standard');
    const lateHcRaiders = typicalRaiders(38, 'hardcore');

    expect(squadPower(lateRaiders)).toBeGreaterThan(squadPower(earlyRaiders));
    expect(squadPower(lateHcRaiders)).toBeGreaterThan(squadPower(lateRaiders));

    const rolled = npcRaiders(38, new Rng(12), 'hardcore');
    expect(rolled.fighters.length).toBeGreaterThanOrEqual(3);
    expect(squadPower(rolled)).toBeGreaterThan(squadPower(earlyRaiders));
    expect(warInflation(45, 'hardcore')).toBeGreaterThan(warInflation(45, 'standard'));
  });

  it('depletes inner-city locations over time and reports depletion status accurately', () => {
    const hc = newGame(55, 'hardcore');
    const initialStatus = locationDepletionStatus(hc, 'supermarket');
    expect(initialStatus.tier).toBe('full');
    expect(initialStatus.isInner).toBe(true);

    // Simulate 25 days of world depletion in hardcore
    let s = { ...hc, day: 14 };
    for (let i = 0; i < 25; i++) {
      s = { ...s, day: s.day + 1 };
      const ctx = createTurnContext(s);
      worldPhase(ctx);
      s = { ...s, locations: ctx.locations, rngState: ctx.rng.currentState };
    }

    const laterStatus = locationDepletionStatus(s, 'supermarket');
    expect(laterStatus.ratio).toBeLessThan(initialStatus.ratio);
    expect(['fading', 'scarce', 'stripped']).toContain(laterStatus.tier);
  });

  it('requires antibiotics or doctor+airPurifier to fully clear severe illness (herbal meds only downgrade 2 -> 1)', () => {
    let base = newGame(33, 'standard');
    const patient = base.characters[0]!;
    const nurse = base.characters[1]!;
    base = {
      ...base,
      day: 8,
      inventory: {
        ...base.inventory,
        meds: 2,
        antibiotics: 0,
        cleanWater: 10,
        meal: 10,
        wood: 20,
      },
      structures: { ...base.structures, heater: 1, airPurifier: 0 },
      characters: base.characters.map((c) =>
        c.id === patient.id
          ? {
              ...c,
              illness: 2,
              wound: 0,
              hunger: 10,
              thirst: 10,
              fatigue: 10,
              orders: { ...c.orders, day: { kind: 'rest' }, night: { kind: 'sleep' } },
            }
          : c.id === nurse.id
            ? {
                ...c,
                archetype: 'mechanic',
                orders: { ...c.orders, day: { kind: 'treat' }, night: { kind: 'sleep' } },
              }
            : { ...c, orders: { ...c.orders, day: { kind: 'rest' }, night: { kind: 'sleep' } } },
      ),
    };

    const next = resolveTurn(base);
    const updatedPatient = next.characters.find((c) => c.id === patient.id)!;
    // Herbal meds only stepped severe illness (2) down to mild (1), not 0
    expect(updatedPatient.illness).toBe(1);
    expect(count(next.inventory, 'meds')).toBe(1);
  });

  it('penalizes strict rationing harder in hardcore than standard', () => {
    const setup = (diff: 'standard' | 'hardcore') => {
      let s = newGame(19, diff);
      const res = applyAction(s, { type: 'setRationPolicy', policy: 'strict' });
      expect(res.ok).toBe(true);
      if (res.ok) s = res.state;
      s = {
        ...s,
        inventory: { ...s.inventory, meal: 12, cleanWater: 12, wood: 15 },
        characters: s.characters.map((c) => ({
          ...c,
          morale: 80,
          fatigue: 20,
          hunger: 20,
          thirst: 10,
          traits: [],
          orders: { ...c.orders, eat: 'auto', day: { kind: 'rest' }, night: { kind: 'sleep' } },
        })),
      };
      return resolveTurn(s);
    };

    const stdAfter = setup('standard');
    const hcAfter = setup('hardcore');

    const stdMorale = stdAfter.characters[0]!.morale;
    const hcMorale = hcAfter.characters[0]!.morale;
    expect(hcMorale).toBeLessThan(stdMorale);
  });

  it('includes late-siege dilemma chains and their returning echoes', () => {
    const ids = new Set(DILEMMA_TEMPLATES.map((d) => d.id));
    for (const expected of [
      'kis_multecileri',
      'kuyu_paylasimi',
      'karantina_krizi',
      'kusatma_ultimatomu',
      'son_hafta_konvoyu',
    ]) {
      expect(ids.has(expected)).toBe(true);
    }
    for (const echoId of [
      'multeci_minnet',
      'donmus_kapikolu',
      'mahalle_nobeti',
      'gece_sabotaj',
      'salgin_kuryesi',
      'ultimatom_saldirisi',
      'ateskes_sinyali',
    ]) {
      expect(ECHO_SCENES[echoId]).toBeDefined();
    }

    expect(DIFFICULTY_PROFILES.hardcore.dilemmaDoorChance).toBeGreaterThan(
      DIFFICULTY_PROFILES.standard.dilemmaDoorChance,
    );
    expect(difficultyProfile(newGame(1, 'hardcore')).id).toBe('hardcore');
  });
});
