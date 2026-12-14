import { describe, expect, it } from 'vitest';
import { newGame, resolveTurn } from './engine';
import type { GameState } from './types';

/** Çift günde diyabetik, enfeksiyonlu bir karakter; ilaç kuralı elle (antibiyotik otomatik kullanılmasın). */
function diabeticWithInfection(insulin: number): GameState {
  const s = newGame(5);
  const day = s.day % 2 === 0 ? s.day : s.day + 1;
  return {
    ...s,
    day,
    inventory: { ...s.inventory, insulin, antibiotics: 0, sterileKit: 0 },
    characters: s.characters.map((c, i) =>
      i === 0
        ? { ...c, traits: ['diabetic'], specialCondition: 'infection' as const, orders: { ...c.orders, medicine: 'none' as const } }
        : c,
    ),
  };
}

describe('insülin', () => {
  it('düzenli doz enfeksiyonu iyileştirmez', () => {
    const next = resolveTurn(diabeticWithInfection(3));
    expect(next.characters[0]!.specialCondition).toBe('infection');
  });

  it('insülin yokken diyabet krizi var olan enfeksiyonun üzerine yazılmaz', () => {
    const next = resolveTurn(diabeticWithInfection(0));
    expect(next.characters[0]!.specialCondition).toBe('infection');
  });
});
