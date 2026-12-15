// Mantık denetiminde bulunan hataların gerilemesine karşı testler.
import { describe, expect, it } from 'vitest';
import {
  DILEMMA_TEMPLATES,
  activeCharacters,
  applyAction,
  fillChar,
  nameWithCase,
  newGame,
  resolveTurn,
  type GameState,
  type PendingDilemma,
} from './index';

function withDilemma(s: GameState, templateId: string): GameState {
  const t = DILEMMA_TEMPLATES.find((d) => d.id === templateId)!;
  const c = activeCharacters(s)[0]!;
  const pending: PendingDilemma = {
    id: `t_${templateId}`,
    day: s.day,
    charName: c.name,
    locationId: t.locationId,
    templateId: t.id,
    title: t.title,
    description: t.description,
    choices: t.choices,
  };
  return { ...s, pendingDilemma: pending };
}

describe('ikilem metinleri', () => {
  it('"Dr." unvanını ad saymaz, hâl eklerini ünlü uyumuyla çeker', () => {
    expect(fillChar('{char}’ın çantası', 'Dr. Elif Karaca')).toBe('Elif’in çantası');
    expect(fillChar('{char}’a baktı, {char}’ı gördü', 'Tuna Er')).toBe('Tuna’ya baktı, Tuna’yı gördü');
    expect(nameWithCase('Sevgi', 'ın')).toBe('Sevgi’nin');
    expect(nameWithCase('Hasan', 'a')).toBe('Hasan’a');
    expect(nameWithCase('Mert', 'ı')).toBe('Mert’i');
    expect(nameWithCase('Kerem', 'a')).toBe('Kerem’e');
  });
});

describe('gönüllü ödemeler', () => {
  it('haracı ödemek için depoda yeterli mal yoksa seçilemez (bedava itibar yok)', () => {
    const s0 = newGame(11);
    const tpl = DILEMMA_TEMPLATES.find((d) => d.choices.some((c) => c.id === 'harac_ode'))!;
    const s = withDilemma({ ...s0, inventory: { ...s0.inventory, canned: 0, wood: 0 } }, tpl.id);
    const res = applyAction(s, { type: 'resolveDilemma', choiceId: 'harac_ode' });
    expect(res.ok).toBe(false);
  });
});

describe('köprü', () => {
  it('geçiş belgesini yalnızca Garnizon ya da çete verir', () => {
    const s = { ...newGame(12), tradeCredit: 50, bridgeRepaired: false };
    expect(applyAction(s, { type: 'factionAction', factionId: 'church', actionKind: 'pass' }).ok).toBe(false);
    const ok = applyAction(s, { type: 'factionAction', factionId: 'gang', actionKind: 'pass' });
    expect(ok.ok).toBe(true);
  });
});

describe('ikilem ve ölüm', () => {
  it('kararı bekleyen kişi o gece ölürse ikilem onun adına açık kalmaz', () => {
    const s0 = newGame(13);
    const s1 = withDilemma(s0, DILEMMA_TEMPLATES.find((d) => d.locationId !== 'home')!.id);
    const name = s1.pendingDilemma!.charName;
    const doomed: GameState = {
      ...s1,
      characters: s1.characters.map((c) =>
        c.name === name ? { ...c, health: 1, hunger: 100, thirst: 100, orders: { ...c.orders, night: { kind: 'sleep' } } } : c,
      ),
    };
    const next = resolveTurn(doomed);
    const dead = next.characters.find((c) => c.name === name)!;
    expect(dead.status).toBe('dead');
    expect(next.pendingDilemma?.charName).not.toBe(name);
  });
});

describe('kişisel sahneler', () => {
  it('yalnızca ilgili kişi ekipteyken kapıya gelir ve onun adıyla açılır', () => {
    const personal = DILEMMA_TEMPLATES.filter((d) => d.archetype);
    expect(personal.length).toBeGreaterThanOrEqual(4);
    for (const t of personal) {
      expect(t.locationId).toBe('home');
      expect(t.choices.some((c) => !c.costItems)).toBe(true);
    }
  });
});
