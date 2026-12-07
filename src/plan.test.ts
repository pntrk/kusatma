import { describe, expect, it } from 'vitest';
import { activeCharacters, applyAction, newGame, type GameState } from './rules';
import { rankTargets, structureSlotInfo, suggestPlan } from './plan';

function applyAll(s: GameState) {
  let next = s;
  for (const a of suggestPlan(s)) {
    const res = applyAction(next, a);
    expect(res.ok, res.ok ? '' : res.error).toBe(true);
    if (res.ok) next = res.state;
  }
  return next;
}

describe('önerilen plan', () => {
  it('tüm eylemler geçerli; biri nöbet, biri keşifte', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = applyAll(newGame(seed));
      const crew = activeCharacters(s);
      expect(crew.some((c) => c.orders.night.kind === 'guard')).toBe(true);
      expect(crew.some((c) => c.orders.night.kind === 'scavenge')).toBe(true);
    }
  });

  it('yaralı karakteri keşfe göndermez, dinlendirir', () => {
    const s0 = newGame(2);
    const [a] = activeCharacters(s0);
    const hurt = { ...s0, characters: s0.characters.map((c) => (c.id === a!.id ? { ...c, wound: 2 as const, health: 30 } : c)) };
    const s = applyAll(hurt);
    const after = s.characters.find((c) => c.id === a!.id)!;
    expect(after.orders.night.kind).not.toBe('scavenge');
    expect(after.orders.day.kind === 'rest' || after.orders.day.kind === 'treat').toBe(true);
  });

  it('sisli bölgeyi hedef olarak önermez', () => {
    const s = { ...newGame(3), bridgeRepaired: true };
    const c = activeCharacters(s)[0]!;
    const ids = rankTargets(s, c).map((t) => t.id);
    expect(ids).not.toContain('factory');
    expect(ids).not.toContain('checkpoint');
    expect(ids.length).toBeGreaterThan(0);
  });
});

describe('sığınak yuvası bilgisi', () => {
  it('kuyruğa eklenen yapı yuvada "yapılıyor" görünür ve iptal edilebilir sırayı verir', () => {
    let s = newGame(1);
    const before = structureSlotInfo(s, 'stove');
    expect(before.recipe).not.toBeNull();
    expect(before.inputs.length).toBeGreaterThan(0);
    // Malzemeleri doldur ki inşa edilebilsin
    const inv = { ...s.inventory };
    for (const i of before.inputs) inv[i.item] = i.need;
    s = { ...s, inventory: inv };
    const ready = structureSlotInfo(s, 'stove');
    expect(ready.blocker).toBeNull();
    const r = applyAction(s, { type: 'enqueueCraft', recipeId: ready.recipe!.id });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const after = structureSlotInfo(r.state, 'stove');
    expect(after.queued).toHaveLength(1);
    expect(after.queued[0]!.index).toBe(r.state.craftQueue.length - 1);
    expect(after.canBuildMore).toBe(after.built + 1 < after.max);
  });

  it('kurulu yapının açtığı tarifler ve görevi listelenir', () => {
    const s = newGame(1);
    const wb = structureSlotInfo(s, 'workbench');
    expect(wb.linkedTask).toBe('craft');
    const radio = structureSlotInfo(s, 'radio');
    expect(radio.linkedTask).toBe('radio');
    const any = (['stove', 'workbench', 'distiller', 'waterFilter'] as const).some(
      (id) => structureSlotInfo(s, id).unlocks.length > 0,
    );
    expect(any).toBe(true);
  });
});
