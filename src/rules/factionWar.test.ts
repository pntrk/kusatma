import { describe, expect, it } from 'vitest';
import { playSeason } from '../sim/bot';
import {
  DISTRICT_IDS,
  RIVALS,
  SUPPLY_REQUESTS,
  applyAction,
  newGame,
  raidChance,
  resolveTurn,
  type FactionOffensive,
  type FactionRequest,
  type GameState,
} from './index';

/** Herkes uyur: keşif yok, gece ikilem çıkmaz. */
function allSleep(s: GameState): GameState {
  return {
    ...s,
    pendingDilemma: null,
    characters: s.characters.map((c) => ({ ...c, orders: { ...c.orders, night: { kind: 'sleep' } } })),
  };
}

const supply = (s: GameState, over: Partial<FactionRequest> = {}): FactionRequest => ({
  id: 'req_test',
  faction: 'military',
  kind: 'supply',
  title: 'Test isteği',
  text: '',
  items: { bandage: 2 },
  reward: { rep: 12, credit: 5, items: { ammo: 3 } },
  postedDay: s.day,
  dueDay: s.day + 2,
  ...over,
});

describe('fraksiyon istekleri', () => {
  it('teslim edilince malzeme düşer, ödül gelir, rakip fraksiyon kızar', () => {
    const base = newGame(7);
    const s: GameState = { ...base, inventory: { ...base.inventory, bandage: 3 }, factionRequests: [supply(base)] };
    const r = applyAction(s, { type: 'fulfillRequest', requestId: 'req_test' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.inventory.bandage).toBe(1);
    expect(r.state.inventory.ammo ?? 0).toBe((s.inventory.ammo ?? 0) + 3);
    expect(r.state.tradeCredit).toBe(s.tradeCredit + 5);
    expect(r.state.factions.military.reputation).toBe(s.factions.military.reputation + 12);
    expect(r.state.factions.gang.reputation).toBe(s.factions.gang.reputation - RIVALS.military.gang!);
    expect(r.state.factionRequests).toHaveLength(0);
  });

  it('malzeme eksikse reddedilir ve hiçbir şey değişmez', () => {
    const base = newGame(7);
    const s: GameState = { ...base, inventory: { ...base.inventory, bandage: 1 }, factionRequests: [supply(base)] };
    const r = applyAction(s, { type: 'fulfillRequest', requestId: 'req_test' });
    expect(r.ok).toBe(false);
  });

  it('süresi geçen istek itibar kaybettirir ve kapanır', () => {
    const base = allSleep(newGame(7));
    const s: GameState = { ...base, factionRequests: [supply(base, { dueDay: base.day })] };
    const next = resolveTurn(s);
    expect(next.factionRequests.some((r) => r.id === 'req_test')).toBe(false);
    expect(next.factions.military.reputation).toBeLessThan(s.factions.military.reputation);
  });

  it('çete koruması sürerken baskın olasılığı sıfır', () => {
    const base = newGame(7);
    const s: GameState = { ...base, day: 12, raidShieldUntil: 13 };
    expect(raidChance(s, true)).toBe(0);
    expect(raidChance({ ...s, raidShieldUntil: 11 }, true)).toBeGreaterThan(0);
  });

  it('istek şablonları ödülsüz değil ve mal istiyor', () => {
    for (const t of SUPPLY_REQUESTS) {
      expect(Object.keys(t.items).length).toBeGreaterThan(0);
      expect(t.reward.rep).toBeGreaterThan(0);
    }
  });
});

describe('fraksiyon saldırıları', () => {
  it('saldırı başlamadan hasar vermez, başlayınca hakimiyeti düşürür', () => {
    const base = allSleep(newGame(11));
    const off: FactionOffensive = { id: 'o1', attacker: 'gang', target: 'centralBlvd', startDay: base.day + 1, endDay: base.day + 2 };
    const s: GameState = { ...base, offensives: [off] };
    const d1 = allSleep(resolveTurn(s));
    // ilk gün yalnızca yenilenme (+1) olur
    expect(d1.districts.centralBlvd.hold).toBeGreaterThanOrEqual(s.districts.centralBlvd.hold);
    const d2 = resolveTurn(d1);
    expect(d2.districts.centralBlvd.hold).toBeLessThan(d1.districts.centralBlvd.hold);
  });

  it('savunma desteği mahallenin hakimiyetini artırır, saldırganı kızdırır', () => {
    const base = newGame(11);
    const off: FactionOffensive = { id: 'o1', attacker: 'gang', target: 'deadEnd', startDay: base.day + 1, endDay: base.day + 2 };
    const req: FactionRequest = {
      id: 'req_def_o1',
      faction: 'church',
      kind: 'defend',
      district: 'deadEnd',
      title: 'Barikat',
      text: '',
      items: { wood: 3, scrap: 3 },
      reward: { rep: 12, hold: 25 },
      postedDay: base.day,
      dueDay: base.day + 2,
    };
    const s: GameState = { ...base, inventory: { ...base.inventory, wood: 5, scrap: 5 }, offensives: [off], factionRequests: [req] };
    const r = applyAction(s, { type: 'fulfillRequest', requestId: 'req_def_o1' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.districts.deadEnd.hold).toBeGreaterThan(s.districts.deadEnd.hold);
    expect(r.state.factions.gang.reputation).toBeLessThan(s.factions.gang.reputation);
  });

  it('bot sezonlarında şehir yaşıyor: bölgeler el değiştiriyor, istekler geliyor', () => {
    let captured = 0;
    let requests = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const start = newGame(seed);
      const end = playSeason(start);
      captured += DISTRICT_IDS.filter((id) => end.districts[id].controller !== start.districts[id].controller).length;
      requests += end.reports.filter((r) => r.entries.some((e) => e.text.includes('haber gönderdi'))).length;
    }
    expect(captured).toBeGreaterThan(3);
    expect(requests).toBeGreaterThan(6);
  });
});
