import { describe, expect, it } from 'vitest';
import { pathCorners, planNightTrip, sampleTrip } from './nightTrip';
import type { Pt } from '../streets';

// Evden çıkıp iki köşe dönen bir sokak yolu
const PTS: Pt[] = [
  [0, 0],
  [100, 0],
  [100, 80],
  [220, 80],
  [260, 80],
];

describe('gece yolculuğu', () => {
  it('köşeleri bulur', () => {
    const c = pathCorners(PTS).filter((x) => x.turn > 0.6);
    expect(c).toHaveLength(2);
    expect(c[0]!.s).toBeCloseTo(100 / 340, 3);
  });

  it('evden çıkar, köşelerde durup kolaçan eder, eğilerek yaklaşır, arar ve döner', () => {
    const plan = planNightTrip(PTS, { index: 0, hurt: false, escaped: false, loaded: true });
    expect(sampleTrip(plan, 0).state).toBe('home');
    expect(plan.peeks).toHaveLength(2);
    const pk = plan.peeks[0]!;
    const a = sampleTrip(plan, pk.at + 0.05);
    const b = sampleTrip(plan, pk.at + pk.dur - 0.05);
    expect(a.state).toBe('peek');
    expect(a.s).toBeCloseTo(b.s, 6);
    expect(sampleTrip(plan, plan.arrive - 0.05).state).toBe('sneak');
    expect(sampleTrip(plan, (plan.arrive + plan.leave) / 2)).toEqual({ s: 1, dir: 1, state: 'search' });
    const back = sampleTrip(plan, (plan.leave + plan.home) / 2);
    expect(back.dir).toBe(-1);
    expect(back.state).toBe('laden');
    expect(sampleTrip(plan, 8).state).toBe('home');
    expect(plan.home).toBeLessThan(8);
  });

  it('gidişte yol hep ileri, dönüşte hep geri', () => {
    const plan = planNightTrip(PTS, { index: 1, hurt: false, escaped: false, loaded: false });
    let prev = -1;
    for (let h = 0; h <= plan.leave; h += 0.02) {
      const s = sampleTrip(plan, h).s;
      expect(s).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = s;
    }
    for (let h = plan.leave; h <= 8; h += 0.02) {
      const s = sampleTrip(plan, h).s;
      expect(s).toBeLessThanOrEqual(prev + 1e-9);
      prev = s;
    }
    expect(prev).toBe(0);
  });

  it('kaçan koşarak erken, yaralı topallayarak geç döner; ekip kademeli çıkar', () => {
    const run = planNightTrip(PTS, { index: 0, hurt: false, escaped: true, loaded: false });
    const limp = planNightTrip(PTS, { index: 0, hurt: true, escaped: false, loaded: false });
    expect(run.returnGait).toBe('run');
    expect(limp.returnGait).toBe('limp');
    expect(run.home).toBeLessThan(limp.home);
    const second = planNightTrip(PTS, { index: 1, hurt: false, escaped: false, loaded: false });
    expect(second.depart).toBeGreaterThan(run.depart);
  });
});
