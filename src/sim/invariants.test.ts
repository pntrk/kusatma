import { describe, expect, it } from 'vitest';
import { Rng } from '../rules/rng';
import { ITEM_IDS, applyAction, buyPrice, newGame, resolveTurn, sellPrice, type GameState } from '../rules';
import { planDay, randomPlanDay } from './bot';
import { stateViolations, transitionViolations } from './invariants';

function playChecked(seed: number, chaos: boolean): string[] {
  const rng = new Rng(seed * 7);
  let s = newGame(seed);
  const problems: string[] = [];
  for (let i = 0; i < 200 && !s.gameOver && problems.length === 0; i++) {
    const planned = chaos ? randomPlanDay(s, rng) : planDay(s);
    problems.push(...stateViolations(planned));
    const next = resolveTurn(planned);
    problems.push(...stateViolations(next), ...transitionViolations(planned, next));
    s = next;
  }
  return problems;
}

describe('oyun mantığı tutarlılığı (bütün sezon)', () => {
  it.each(Array.from({ length: 16 }, (_, i) => 300 + i * 11))('tohum %i: bot oyununda tutarsızlık yok', (seed) => {
    expect(playChecked(seed, false)).toEqual([]);
  });
  it.each(Array.from({ length: 12 }, (_, i) => 500 + i * 13))('tohum %i: kaotik oyunda tutarsızlık yok', (seed) => {
    expect(playChecked(seed, true)).toEqual([]);
  });
});

function ok(state: GameState, action: Parameters<typeof applyAction>[1]): GameState {
  const res = applyAction(state, action);
  if (!res.ok) throw new Error(res.error);
  return res.state;
}

describe('kuşanılan eşya depoyla tutarlı', () => {
  const base = (): GameState => {
    const s = newGame(42);
    return { ...s, inventory: { ...s.inventory, warmCoat: 1 } };
  };

  it('tek palto iki kişiyi birden ısıtmaz: ikinci giyen paltoyu devralır', () => {
    let s = base();
    const [a, b] = s.characters;
    s = ok(s, { type: 'setEquipment', charId: a.id, slot: 'armor', value: 'warmCoat' });
    s = ok(s, { type: 'setEquipment', charId: b.id, slot: 'armor', value: 'warmCoat' });
    expect(s.characters.find((c) => c.id === b.id)!.equipment.armor).toBe('warmCoat');
    expect(s.characters.find((c) => c.id === a.id)!.equipment.armor).toBe('none');
    expect(stateViolations(s)).toEqual([]);
  });

  it('depodan çıkan eşya üstten de çıkar (keşfe hayalet levyeyle gidilmez)', () => {
    let s = newGame(42);
    const holder = s.characters.find((c) => c.equipment.tool === 'crowbar')!;
    expect(holder).toBeDefined();
    s = { ...s, inventory: { ...s.inventory, crowbar: 0 } };
    s = resolveTurn(s);
    expect(s.characters.find((c) => c.id === holder.id)!.equipment.tool).toBe('none');
  });
});

describe('ticaret', () => {
  it('tüccar hiçbir eşyayı sattığı fiyattan pahalıya almaz (al-sat döngüsü yok)', () => {
    let s = newGame(7);
    // En kârlı durum: mühendis + tüccar arketipi + yüksek itibar.
    s = {
      ...s,
      characters: s.characters.map((c, i) => ({ ...c, archetype: i === 0 ? 'engineer' : 'merchant' })),
      factions: { ...s.factions, trader: { ...s.factions.trader, reputation: 80 } },
    };
    for (const item of ITEM_IDS) expect(sellPrice(s, item), item).toBeLessThan(buyPrice(s, item));
  });

  it('köprü belgesi iki kez satın alınamaz', () => {
    let s = newGame(7);
    s = { ...s, tradeCredit: 60 };
    s = ok(s, { type: 'factionAction', factionId: 'military', actionKind: 'pass' });
    expect(applyAction(s, { type: 'factionAction', factionId: 'military', actionKind: 'pass' }).ok).toBe(false);
  });
});
