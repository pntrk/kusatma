// Altın test: botun oynadığı sezonların tam sonucunu özetleyen bir parmak izi.
// Kuralları BİLEREK değiştirdiğinde `npx vitest run -u` ile güncelle.
// Yeniden düzenleme (refactor) sırasında bu testin değişmemesi davranışın aynı kaldığını kanıtlar.
import { describe, expect, it } from 'vitest';
import { playChaosSeason, playSeason } from '../sim/bot';
import { newGame } from './index';

/** 64 bit FNV-1a; kriptografik değil, yalnızca değişiklik tespiti için. */
function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}

describe('altın sezonlar', () => {
  it('20 tohumun sezon sonu durumu değişmedi', () => {
    const fingerprints = Array.from({ length: 20 }, (_, i) => {
      const end = playSeason(newGame(500 + i));
      const hash = fingerprint(end);
      return `${500 + i}: gün ${end.day} ${end.gameOver?.reason} puan ${end.gameOver?.score} ${hash}`;
    });
    expect(fingerprints).toMatchSnapshot();
  });

  it('kaotik oyuncuyla 30 sezonun sonu değişmedi', () => {
    const fingerprints = Array.from({ length: 30 }, (_, i) => {
      const end = playChaosSeason(newGame(900 + i), 7000 + i);
      const hash = fingerprint(end);
      return `${900 + i}: gün ${end.day} ${end.gameOver?.reason} puan ${end.gameOver?.score} ${hash}`;
    });
    expect(fingerprints).toMatchSnapshot();
  });
});
