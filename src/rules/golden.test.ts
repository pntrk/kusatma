// Altın test: botun oynadığı sezonların tam sonucunu özetleyen bir parmak izi.
// Kuralları BİLEREK değiştirdiğinde `npx vitest run -u` ile güncelle.
// Yeniden düzenleme (refactor) sırasında bu testin değişmemesi davranışın aynı kaldığını kanıtlar.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { playSeason } from '../sim/bot';
import { newGame } from './index';

describe('altın sezonlar', () => {
  it('20 tohumun sezon sonu durumu değişmedi', () => {
    const fingerprints = Array.from({ length: 20 }, (_, i) => {
      const end = playSeason(newGame(500 + i));
      const hash = createHash('sha256').update(JSON.stringify(end)).digest('hex').slice(0, 16);
      return `${500 + i}: gün ${end.day} ${end.gameOver?.reason} puan ${end.gameOver?.score} ${hash}`;
    });
    expect(fingerprints).toMatchSnapshot();
  });
});
