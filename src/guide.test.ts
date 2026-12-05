import { describe, expect, it } from 'vitest';
import { activeCharacters, applyAction, newGame, resolveTurn } from './rules';
import { GUIDE_STEPS, guideProgress } from './guide';

describe('oyuncu rehberi', () => {
  it('yeni oyunda ilk adım keşfe göndermek', () => {
    const p = guideProgress(newGame(4), new Set());
    expect(p.current?.id).toBe('scout');
    expect(p.doneCount).toBe(0);
  });

  it('keşif emri verilince sıradaki adıma geçer', () => {
    const s = newGame(4);
    const c = activeCharacters(s)[0]!;
    const res = applyAction(s, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'apartment', stance: 'cautious', weapon: 'none' },
    });
    if (!res.ok) throw new Error(res.error);
    expect(guideProgress(res.state, new Set()).current?.id).toBe('craft');
  });

  it('tamamlanan adımlar kalıcıdır ve gece sonrası gün adımı biter', () => {
    const next = resolveTurn(newGame(4));
    const p = guideProgress(next, new Set(['scout', 'craft']));
    expect(p.steps.find((x) => x.step.id === 'night')?.done).toBe(true);
    expect(p.current?.id).not.toBe('scout');
  });

  it('her adımın benzersiz kimliği ve hedefi var', () => {
    const ids = new Set(GUIDE_STEPS.map((s) => s.id));
    expect(ids.size).toBe(GUIDE_STEPS.length);
    for (const s of GUIDE_STEPS) expect(s.target.length).toBeGreaterThan(0);
  });
});
