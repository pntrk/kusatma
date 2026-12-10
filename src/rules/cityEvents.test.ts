import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn, type GameState } from './index';
import { CITY_EVENT_LEAD } from './turn/world';

/** Olay çıkana kadar oynar; telsiz istenirse biri her gün telsiz başındadır. */
function untilUpcoming(radio: boolean): { before: GameState; after: GameState } {
  let s: GameState = newGame(5);
  s = { ...s, cityEvents: [], upcomingEvents: [], structures: { ...s.structures, radio: radio ? 1 : 0 }, powerStorage: s.maxPowerStorage };
  for (let i = 0; i < 40; i++) {
    const planned: GameState = {
      ...s,
      pendingDilemma: null,
      powerStorage: s.maxPowerStorage,
      characters: s.characters.map((c, k) => (k === 0 && radio ? { ...c, orders: { ...c.orders, day: { kind: 'radio' } } } : c)),
    };
    const next = resolveTurn(planned);
    if ((next.upcomingEvents ?? []).length > 0 && (planned.upcomingEvents ?? []).length === 0) return { before: planned, after: next };
    s = next;
  }
  throw new Error('olay çıkmadı');
}

describe('yaklaşan şehir olayları', () => {
  it('yeni olay hemen değil CITY_EVENT_LEAD gün sonra başlar', () => {
    const { after } = untilUpcoming(false);
    const u = after.upcomingEvents![0];
    expect(u.startDay).toBe(after.day + CITY_EVENT_LEAD);
    expect(after.cityEvents.some((e) => e.id === u.event.id)).toBe(false);
    expect(u.heard).toBe(false);
  });

  it('telsiz başında biri varsa olay önceden duyulur ve rapora yazılır', () => {
    const { after } = untilUpcoming(true);
    expect(after.upcomingEvents![0].heard).toBe(true);
    expect(after.reports[0].entries.some((e) => e.text.startsWith('Telsiz:'))).toBe(true);
  });

  it('vakti gelince olay başlar ve etkisi o gün uygulanır', () => {
    let { after: s } = untilUpcoming(false);
    const u = s.upcomingEvents![0];
    while (s.day < u.startDay) s = resolveTurn({ ...s, pendingDilemma: null });
    expect(s.cityEvents.some((e) => e.id === u.event.id)).toBe(true);
    expect((s.upcomingEvents ?? []).some((x) => x.event.id === u.event.id)).toBe(false);
  });
});
