import { describe, expect, it } from 'vitest';
import { newGame } from '../rules/engine';
import type { GameState } from '../rules/types';
import { keepGuard } from './cityBot';

describe('bot nöbeti', () => {
  it('bot kalkan bittikten sonra evi boş bırakmaz', () => {
    const s = newGame(5);
    const out: GameState = {
      ...s,
      day: 10,
      characters: s.characters.map((c) => ({
        ...c,
        orders: { ...c.orders, night: { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none' } },
      })),
    };
    expect(keepGuard(out).characters.filter((c) => c.orders.night.kind === 'guard')).toHaveLength(1);
    // Kalkan günlerinde dokunmaz.
    const early = { ...out, day: 2 };
    expect(keepGuard(early)).toBe(early);
  });
});
