import { describe, expect, it } from 'vitest';
import { itemActions } from '../inventory';
import { suggestPlan } from '../plan';
import { planDay } from '../sim/bot';
import { sanitizeAction } from './actionGuard';
import { ITEM_IDS, RECIPES } from './content';
import { newGame, resolveTurn } from './engine';
import type { GameAction, GameState } from './types';

/** Arayüzün ve botun ürettiği gerçek eylemler. */
function realActions(state: GameState): GameAction[] {
  const out: GameAction[] = [...suggestPlan(state)];
  for (const item of ITEM_IDS) {
    const ia = itemActions(state, item);
    for (const p of ia.people) if (p.action) out.push(p.action);
    if (ia.direct) out.push(ia.direct.action);
  }
  for (const r of RECIPES.slice(0, 20)) out.push({ type: 'enqueueCraft', recipeId: r.id });
  out.push({ type: 'setHeaterMode', mode: 'save' }, { type: 'setRationPolicy', policy: 'strict' }, { type: 'meltSnow', boil: true });
  out.push({ type: 'factionAction', factionId: 'gang', actionKind: 'bribe' }, { type: 'cancelCraft', index: 0 });
  return out;
}

describe('ağdan gelen eylem doğrulaması', () => {
  it('arayüzün ve botun ürettiği her eylem olduğu gibi geçer', () => {
    let s = newGame(11);
    for (let day = 0; day < 12 && !s.gameOver; day++) {
      for (const a of realActions(s)) expect(sanitizeAction(a)).toEqual(a);
      s = resolveTurn(planDay({ ...s, pendingDilemma: null }));
    }
  });

  it('uydurma alanlar atılır, bilinmeyen değerler reddedilir', () => {
    const s = newGame(3);
    const id = s.characters[0]!.id;
    expect(sanitizeAction({ type: 'setDayTask', charId: id, task: { kind: 'rest', bonus: 99 } })).toEqual({
      type: 'setDayTask',
      charId: id,
      task: { kind: 'rest' },
    });
    expect(sanitizeAction({ type: 'setNightTask', charId: id, task: { kind: 'scavenge', locationId: 'ay', stance: 'cautious', weapon: 'none' } })).toBeNull();
    expect(sanitizeAction({ type: 'buy', item: '__proto__' })).toBeNull();
    expect(sanitizeAction({ type: 'setEquipment', charId: id, slot: 'weapon', value: 'roketatar' })).toBeNull();
    expect(sanitizeAction({ type: 'instantKitchenAction', recipeId: 'build_steelDoor' })).toBeNull();
    expect(sanitizeAction({ type: 'cancelCraft', index: -1 })).toBeNull();
    expect(sanitizeAction(null)).toBeNull();
    expect(sanitizeAction('buy')).toBeNull();
  });

  it('gece müdahalesinin içeriği taşınmaz, yalnızca kimliği', () => {
    const a = sanitizeAction({ type: 'resolveNightTactic', event: { id: 'e1', choices: [{ id: 'x', rewardItems: { canned: 99 } }] }, choiceId: 'x' });
    expect(a).toEqual({ type: 'resolveNightTactic', event: { id: 'e1' }, choiceId: 'x' });
  });
});
