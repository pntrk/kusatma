import { describe, expect, it } from 'vitest';
import { playSeason } from '../sim/bot';
import {
  DILEMMA_TEMPLATES,
  ECHO_SCENES,
  activeCharacters,
  applyAction,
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

/** Herkes uyur: keşif yok, gece başka ikilem çıkmaz. */
function allSleep(s: GameState): GameState {
  return {
    ...s,
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
  };
}

describe('ikilem içeriği', () => {
  it('her sahnenin en az bir bedelsiz seçeneği var ve geri dönüşler tanımlı', () => {
    const all = [...DILEMMA_TEMPLATES, ...Object.values(ECHO_SCENES)];
    for (const t of all) {
      expect(t.choices.some((c) => !c.costItems), t.title).toBe(true);
      for (const c of t.choices) {
        if (c.echo) expect(ECHO_SCENES[c.echo.scene], `${t.title} → ${c.echo.scene}`).toBeDefined();
      }
    }
    expect(DILEMMA_TEMPLATES.length).toBeGreaterThanOrEqual(20);
    const ids = DILEMMA_TEMPLATES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('geri dönen sonuçlar', () => {
  it('karar hafızaya yazılır, vadesi gelince kapıya döner ve sonucu işlenir', () => {
    let s = withDilemma(newGame(7), 'kapi_haraci');
    // "Reddet" çete baskınını geri getirir (ihtimal karma ile belirlenir: bu tohumda geliyorsa test edilir)
    const r = applyAction(s, { type: 'resolveDilemma', choiceId: 'reddet' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    s = r.state;
    const mem = s.memories.at(-1)!;
    expect(mem.text).toContain('haraç');
    expect(mem.tone).toBe('neutral');
    expect(s.seenDilemmas).toContain('kapi_haraci');

    // Vadeyi zorla yarına çek ki test tohumdan bağımsız olsun
    s = { ...s, memories: s.memories.map((m) => ({ ...m, echoScene: 'cete_baskini', dueDay: s.day + 1 })) };
    s = resolveTurn(allSleep(s));
    expect(s.pendingDilemma?.templateId).toBe('cete_baskini');
    expect(s.pendingDilemma?.locationId).toBe('home');
    expect(s.pendingDilemma?.recall).toBe(mem.text);
    expect(s.memories.at(-1)!.returnedDay).toBe(s.day);

    const before = s.inventory.canned ?? 0;
    const r2 = applyAction(s, { type: 'resolveDilemma', choiceId: 'erzagi_ver' });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.inventory.canned ?? 0).toBe(Math.max(0, before - 3));
    expect(r2.state.memories.at(-1)!.outcome).toMatch(/Torbayı/);
  });

  it('zorla alınanlar seçimi engellemez ve depoyu eksiye düşürmez', () => {
    let s = withDilemma(newGame(3), 'kapi_haraci');
    s = { ...s, inventory: { ...s.inventory, canned: 1, rawFood: 0 } };
    const scene = ECHO_SCENES.cete_baskini!;
    s = {
      ...s,
      pendingDilemma: { ...s.pendingDilemma!, templateId: 'cete_baskini', choices: scene.choices },
    };
    const r = applyAction(s, { type: 'resolveDilemma', choiceId: 'erzagi_ver' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.inventory.canned ?? 0).toBe(0);
      expect(r.state.inventory.rawFood ?? 0).toBe(0);
    }
  });

  it('bir sezon boyunca kararlar birikir ve bazıları geri döner', () => {
    let returned = 0;
    let remembered = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const end = playSeason(newGame(seed));
      remembered += end.memories.length;
      returned += end.memories.filter((m) => m.returnedDay !== undefined).length;
    }
    expect(remembered).toBeGreaterThan(6);
    expect(returned).toBeGreaterThan(0);
  });
});
