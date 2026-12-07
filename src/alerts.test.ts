import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './rules';
import { computeAlerts } from './alerts';

const ids = (s: GameState) => computeAlerts(s).map((a) => a.id);

describe('computeAlerts', () => {
  it('yeni oyunda acil uyarı yok', () => {
    expect(computeAlerts(newGame(1)).filter((a) => a.tone === 'bad')).toEqual([]);
  });

  it('yiyecek ve su bitince kırmızı uyarı verir', () => {
    const s: GameState = { ...newGame(1), inventory: {} };
    const alerts = computeAlerts(s);
    expect(alerts.find((a) => a.id === 'food')?.tone).toBe('bad');
    expect(alerts.find((a) => a.id === 'water')?.tone).toBe('bad');
  });

  it('kış yaklaşırken soba yoksa uyarır', () => {
    const base = newGame(1);
    expect(ids({ ...base, day: base.winterStart - 3 })).toContain('cold');
    expect(ids({ ...base, day: base.winterStart - 3, structures: { ...base.structures, heater: 1 } })).not.toContain(
      'cold',
    );
  });

  it('kırmızı uyarılar önce gelir', () => {
    const s: GameState = { ...newGame(1), inventory: {}, pendingNewcomer: newGame(2).pendingNewcomer };
    const tones = computeAlerts(s).map((a) => a.tone);
    expect(tones).toEqual([...tones].sort((a, b) => ['bad', 'warn', 'info'].indexOf(a) - ['bad', 'warn', 'info'].indexOf(b)));
  });

  it('herkes keşfe çıkınca boş sığınak uyarısı verir', () => {
    const base = newGame(1);
    const s: GameState = {
      ...base,
      characters: base.characters.map((c) => ({
        ...c,
        orders: {
          ...c.orders,
          night: { kind: 'scavenge' as const, locationId: 'apartment' as const, stance: 'cautious' as const, weapon: 'none' as const },
        },
      })),
    };
    expect(ids(s)).toContain('empty');
  });

  it('bitmiş oyunda uyarı yok', () => {
    expect(computeAlerts({ ...newGame(1), inventory: {}, gameOver: { reason: 'allDead', score: 0 } })).toEqual([]);
  });
});

describe('bölge uyarıları', () => {
  it('ev mahallesi düşman fraksiyonun elindeyse kırmızı uyarı verir', () => {
    const s = newGame(3);
    const taken = {
      ...s,
      districts: { ...s.districts, oldQuarter: { ...s.districts.oldQuarter, controller: 'gang' as const } },
      factions: { ...s.factions, gang: { ...s.factions.gang, reputation: -40 } },
    };
    const a = computeAlerts(taken).find((x) => x.id === 'territory');
    expect(a?.tone).toBe('bad');
    expect(computeAlerts(s).some((x) => x.id === 'territory')).toBe(false);
  });
});
