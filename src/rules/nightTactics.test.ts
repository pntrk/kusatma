import { describe, expect, it } from 'vitest';
import { applyAction, buildNightTactic, newGame, resolveTurn, type GameState, type NightTacticEvent } from './index';

/** Bir gece geçirip o geceye ait sahte bir taktik olayı kurar. */
function afterNight(): { before: GameState; after: GameState; event: NightTacticEvent } {
  const before = newGame(7);
  const after = resolveTurn(before);
  const event: NightTacticEvent = buildNightTactic(before, after) ?? {
    id: `nt_test_${before.day}`,
    day: before.day,
    kind: 'frontlineFlare',
    triggerHour: 3,
    title: 'Deneme',
    subtitle: '',
    description: '',
    locationId: 'home',
    choices: [
      {
        id: 'stay_dark',
        label: 'Karartmayı Bozma',
        detail: '',
        moraleAll: 2,
        xp: 3,
        resultTone: 'neutral',
        resultText: 'Deneme',
        visualCue: 'retreat',
      },
    ],
  };
  return { before, after, event };
}

describe('gece taktik müdahalesi', () => {
  it('bir kez uygulanır, ikinci kez reddedilir', () => {
    const { after, event } = afterNight();
    const free = event.choices.find((c) => !c.costPower && !c.costItems)!;
    const first = applyAction(after, { type: 'resolveNightTactic', event, choiceId: free.id });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.state.xp).toBeGreaterThan(after.xp);
    const again = applyAction(first.state, { type: 'resolveNightTactic', event, choiceId: free.id });
    expect(again.ok).toBe(false);
  });

  it('geçmiş bir gecenin müdahalesi sonradan uygulanamaz', () => {
    const { after, event } = afterNight();
    const later = resolveTurn(after);
    const free = event.choices.find((c) => !c.costPower && !c.costItems)!;
    const res = applyAction(later, { type: 'resolveNightTactic', event, choiceId: free.id });
    expect(res.ok).toBe(false);
  });
});
