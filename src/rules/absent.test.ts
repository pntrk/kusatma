import { describe, expect, it } from 'vitest';
import { applyAction, newGame, resolveTurn } from './engine';
import { TRAITS } from './content';
import type { Character, GameState, TraitId } from './types';
import { createTurnContext } from './turn/context';
import { absentPhase } from './turn/absent';
import { scavengePhase } from './turn/night';
import { passiveProductionPhase } from './turn/passive';
import { weatherOn } from './scarcity';

function withTrait(seed: number, trait: TraitId, patch: Partial<Character> = {}, night?: Character['orders']['night']): GameState {
  const s = newGame(seed);
  const [a, ...rest] = s.characters;
  const c: Character = {
    ...a!,
    traits: [trait],
    ...patch,
    orders: { ...a!.orders, ...(night ? { night } : {}) },
  };
  return { ...s, pendingDilemma: null, characters: [c, ...rest.map((r) => ({ ...r, traits: [] }))] };
}

const absentEntry = (s: GameState) => s.reports[0]!.entries.find((e) => e.tag === 'absent');

describe('sen yokken', () => {
  it('her özelliğin yokluk açıklaması var', () => {
    for (const t of Object.values(TRAITS)) expect(t.absent.length).toBeGreaterThan(10);
  });

  it('oyuncu buradaysa hiçbir şey değişmez ve rapor bölümü yok', () => {
    const s = withTrait(3, 'insomniac');
    const next = resolveTurn(s);
    expect(absentEntry(next)).toBeUndefined();
    expect(next.absentDays).toBeUndefined();
  });

  it('yoklukta rapora "Sen yokken" bölümü düşer', () => {
    const next = resolveTurn({ ...withTrait(3, 'insomniac'), absentDays: 2 });
    expect(absentEntry(next)?.text).toMatch(/^Sen yokken \(2 gün\)/);
  });

  it('uykusuz, kimse nöbette değilse nöbet alır; ertesi gün emri yine uyku (düzen bozulmaz)', () => {
    let hits = 0;
    for (let i = 0; i < 30; i++) {
      const s = withTrait(100 + i, 'insomniac', {}, { kind: 'sleep' });
      const noGuard: GameState = {
        ...s,
        absentDays: 5,
        characters: s.characters.map((c, k) => (k === 0 ? c : { ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
      };
      const next = resolveTurn(noGuard);
      if (absentEntry(next)?.text.includes('nöbette')) hits++;
      expect(next.characters[0]!.orders.night.kind).toBe('sleep');
    }
    expect(hits).toBeGreaterThan(15);
  });

  it('yaralı ve cesur olmayan aramaya çıkmaz; cesur yine çıkar', () => {
    const night: Character['orders']['night'] = { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none' };
    let calmStayed = 0;
    let braveWent = 0;
    for (let i = 0; i < 30; i++) {
      const calm = resolveTurn({ ...withTrait(200 + i, 'optimist', { health: 30 }, night), absentDays: 4 });
      if (absentEntry(calm)?.text.includes('yarası yüzünden')) calmStayed++;
      const brave = resolveTurn({ ...withTrait(200 + i, 'brave', { health: 30 }, night), absentDays: 4 });
      if (absentEntry(brave)?.text.includes('yaralı haliyle yine')) braveWent++;
      // Emir kalıcı düzende kalır.
      expect(calm.characters[0]!.orders.night.kind).toBe('scavenge');
    }
    expect(calmStayed).toBeGreaterThan(15);
    expect(braveWent).toBe(30);
  });

  it('bencil kıtlıkta gizlice fazladan yer', () => {
    let hits = 0;
    for (let i = 0; i < 30; i++) {
      const s = withTrait(300 + i, 'selfish');
      const next = resolveTurn({ ...s, absentDays: 6, inventory: { ...s.inventory, canned: 1, rawFood: 0, vegetables: 0 } });
      if (absentEntry(next)?.text.includes('fazladan yedi')) hits++;
    }
    expect(hits).toBeGreaterThan(15);
  });

  it('otomatik idare kuralları: açılıp kapanır ve yoklukta kalıcı düzeni bozmadan devreye girer', () => {
    let s = newGame(42);
    const r1 = applyAction(s, { type: 'toggleAutoRule', rule: 'lowFuelHeaterOff', enabled: true });
    expect(r1.ok).toBe(true);
    s = r1.ok ? r1.state : s;
    const r2 = applyAction(s, { type: 'toggleAutoRule', rule: 'lowHealthRest', enabled: true });
    s = r2.ok ? r2.state : s;
    const r3 = applyAction(s, { type: 'toggleAutoRule', rule: 'lowFoodScavenge', enabled: true });
    s = r3.ok ? r3.state : s;
    expect(s.autoRules).toEqual(['lowFuelHeaterOff', 'lowHealthRest', 'lowFoodScavenge']);

    // Kış günü, yakıt <= 1, yiyecek < 3, bir kişi ağır yaralı aramada, diğeri sağlıklı uykuda:
    const [injured, healthy, ...others] = s.characters;
    const winterAbsent: GameState = {
      ...s,
      day: 20,
      absentDays: 2,
      pendingDilemma: null,
      structures: { ...s.structures, heater: 1 },
      heaterMode: 'save',
      inventory: { ...s.inventory, wood: 1, charcoal: 0, fuel: 0, canned: 1, rawFood: 0, vegetables: 0 },
      characters: [
        {
          ...injured!,
          traits: [],
          health: 32,
          orders: { ...injured!.orders, day: { kind: 'craft' }, night: { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'none' } },
        },
        {
          ...healthy!,
          traits: [],
          health: 95,
          fatigue: 10,
          orders: { ...healthy!.orders, day: { kind: 'rest' }, night: { kind: 'sleep' } },
        },
        ...others.map((o) => ({
          ...o,
          traits: [],
          orders: { ...o.orders, day: { kind: 'rest' as const }, night: { kind: 'guard' as const } },
        })),
      ],
    };

    const next = resolveTurn(winterAbsent);
    const text = absentEntry(next)?.text ?? '';
    expect(text).toContain('son yakıt tükenmesin diye soba bu gece kapatıldı');
    expect(text).toContain('dinlenmeye çekildi');
    expect(text).toContain('gece erzak aramaya çıktı');
    // Kalıcı soba ayarı ve kalıcı karakter emirleri bozulmaz:
    expect(next.heaterMode).toBe('save');
    expect(next.inventory.wood).toBe(1);
    expect(next.characters[0]!.orders.night.kind).toBe('scavenge');
    expect(next.characters[1]!.orders.night.kind).toBe('sleep');
  });
});

describe('sen yokken: bu gecenin emirleri ve soba kipi tüm aşamalara yansır', () => {
  function absentSetup(extra: Partial<GameState> = {}): GameState {
    const s = { ...newGame(42), autoRules: ['lowFuelHeaterOff', 'lowHealthRest', 'lowFoodScavenge'] } as GameState;
    const [injured, healthy, ...others] = s.characters;
    return {
      ...s,
      day: 20,
      absentDays: 2,
      pendingDilemma: null,
      structures: { ...s.structures, heater: 1 },
      heaterMode: 'save',
      inventory: { ...s.inventory, wood: 1, charcoal: 0, fuel: 0, canned: 1, rawFood: 0, vegetables: 0 },
      characters: [
        {
          ...injured!,
          traits: [],
          health: 32,
          orders: { ...injured!.orders, day: { kind: 'craft' }, night: { kind: 'scavenge', locationId: 'school', stance: 'cautious', weapon: 'knife' } },
        },
        { ...healthy!, traits: [], health: 95, fatigue: 10, orders: { ...healthy!.orders, day: { kind: 'rest' }, night: { kind: 'sleep' } } },
        ...others.map((o) => ({ ...o, traits: [], orders: { ...o.orders, day: { kind: 'rest' as const }, night: { kind: 'guard' as const } } })),
      ],
      ...extra,
    };
  }

  it('silah tahsisi değişen emirlerle yapılır: eve çekilen evde, aramaya çıkan dışarıda sayılır', () => {
    const s = absentSetup();
    const ctx = createTurnContext(s);
    absentPhase(ctx);
    scavengePhase(ctx);
    const [injured, healthy] = s.characters;
    expect(ctx.characters[0]!.orders.night.kind).toBe('sleep');
    expect(ctx.characters[1]!.orders.night.kind).toBe('scavenge');
    expect(injured!.id in ctx.alloc.scavengers).toBe(false);
    expect(healthy!.id in ctx.alloc.scavengers).toBe(true);
  });

  it('kural sobayı kapattıysa pasif üretim de sobayı sönük sayar (kar eritme yok)', () => {
    const probe = absentSetup();
    const snowDay = Array.from({ length: probe.winterEnd - probe.winterStart + 1 }, (_, i) => probe.winterStart + i).find(
      (d) => weatherOn(probe, d) === 'snow',
    );
    expect(snowDay).toBeDefined();
    const base = absentSetup({ day: snowDay!, structures: { ...probe.structures, rainCollector: 1 } });

    // Kontrol: kural yokken soba yanar ve kar erir.
    const lit = createTurnContext({ ...base, absentDays: 0 });
    passiveProductionPhase(lit);
    expect(lit.inv.dirtyWater ?? 0).toBeGreaterThan(base.inventory.dirtyWater ?? 0);

    const off = createTurnContext(base);
    absentPhase(off);
    expect(off.heaterModeOverride).toBe('off');
    passiveProductionPhase(off);
    expect(off.inv.dirtyWater ?? 0).toBe(base.inventory.dirtyWater ?? 0);
  });
});
