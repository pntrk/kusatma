import { describe, expect, it } from 'vitest';
import { playSeason } from '../sim/bot';
import {
  DISTRICT_IDS,
  HOME_DISTRICT,
  TERRITORY,
  activeCharacters,
  applyAction,
  canTargetLocation,
  homeRaidModifier,
  newGame,
  normalizeGameState,
  planRoute,
  resolveTurn,
  territoryRiskFactor,
  type GameState,
} from './index';

function sendScout(state: GameState, locationId: 'supermarket' | 'hospital' | 'factory' | 'elderly'): GameState {
  const c = activeCharacters(state)[0]!;
  const res = applyAction(state, {
    type: 'setNightTask',
    charId: c.id,
    task: { kind: 'scavenge', locationId, stance: 'cautious', weapon: 'none' },
  });
  if (!res.ok) throw new Error(res.error);
  return res.state;
}

describe('derin şehir haritası', () => {
  it('yeni oyunda yalnızca ev mahallesi keşfedilmiş, komşuları duyulmuş, gerisi sisli', () => {
    const s = newGame(5);
    expect(s.districts.oldQuarter.fog).toBe('scouted');
    expect(s.districts.deadEnd.fog).toBe('rumored');
    expect(s.districts.centralBlvd.fog).toBe('rumored');
    for (const id of ['riverbank', 'marketSq', 'industrial', 'northFront'] as const) {
      expect(s.districts[id].fog).toBe('hidden');
    }
  });

  it('sisli bölgeye keşif emri verilemez, duyulan bölgeye verilebilir', () => {
    const s = { ...newGame(5), bridgeRepaired: true };
    expect(canTargetLocation(s, 'factory')).toBe(false);
    const c = activeCharacters(s)[0]!;
    const res = applyAction(s, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'factory', stance: 'cautious', weapon: 'none' },
    });
    expect(res.ok).toBe(false);
    expect(() => sendScout(s, 'supermarket')).not.toThrow();
  });

  it('ilk ziyaret bölgeyi keşfeder ve komşu yolları açar', () => {
    const s = resolveTurn(sendScout(newGame(5), 'supermarket'));
    expect(s.districts.centralBlvd.fog).toBe('scouted');
    expect(s.districts.riverbank.fog).not.toBe('hidden');
    expect(s.districts.marketSq.fog).not.toBe('hidden');
    expect(s.reports[0]!.entries.some((e) => e.text.includes('haritasını çıkardı'))).toBe(true);
  });

  it('rota uzaklığı, yorgunluk ve risk: ev mahallesi serbest, uzak bölgeler pahalı', () => {
    const s = newGame(5);
    const home = planRoute(s, 'apartment');
    expect(home.hops).toBe(0);
    expect(home.danger).toBe(0);
    const near = planRoute(s, 'elderly');
    expect(near.hops).toBe(1);
    expect(near.fatigue).toBe(0);
    const far = planRoute(s, 'factory');
    expect(far.districts).toEqual(['oldQuarter', 'centralBlvd', 'marketSq', 'industrial']);
    expect(far.fatigue).toBe(2 * TERRITORY.fatiguePerExtraHop);
    expect(far.danger).toBeGreaterThan(near.danger);
  });

  it('keskin nişancı ablukası bulvar yollarını, düşman bölgeden geçiş rotayı tehlikeli yapar', () => {
    const s = newGame(5);
    const base = planRoute(s, 'supermarket').danger;
    const sniper = planRoute(
      { ...s, cityEvents: [{ id: 'x', kind: 'sniperCurfew', title: '', description: '', daysRemaining: 2 }] },
      'supermarket',
    ).danger;
    expect(sniper).toBeCloseTo(base * 2, 5);

    const hostileGang = { ...s, factions: { ...s.factions, gang: { ...s.factions.gang, reputation: -40 } } };
    const viaMarket = planRoute(hostileGang, 'factory');
    expect(viaMarket.hostileTransit).toContain('marketSq');
    expect(viaMarket.danger).toBeGreaterThan(planRoute(s, 'factory').danger);
  });

  it('dost fraksiyon bölgesinde risk yarıya iner, keşfedilmemiş bölgede artar', () => {
    const s = newGame(5);
    const friendly = { ...s, factions: { ...s.factions, trader: { ...s.factions.trader, reputation: 40 } } };
    expect(territoryRiskFactor(friendly, 'supermarket')).toBeCloseTo(TERRITORY.friendlyRisk * TERRITORY.unscoutedRisk, 5);
    expect(territoryRiskFactor(s, 'apartment')).toBe(1);
  });

  it('istihbarat fraksiyonun bölgelerini haritaya ekler, yardım en zayıf bölgesini güçlendirir', () => {
    const s0 = newGame(5);
    const s = {
      ...s0,
      structures: { ...s0.structures, radio: 1 },
      powerStorage: 50,
    };
    const res = applyAction(s, { type: 'factionAction', factionId: 'military', actionKind: 'intel' });
    if (!res.ok) throw new Error(res.error);
    expect(res.state.districts.northFront.fog).toBe('rumored');

    const weak = { ...s0, districts: { ...s0.districts, deadEnd: { ...s0.districts.deadEnd, hold: 20 } }, inventory: { ...s0.inventory, bandage: 2 } };
    const aid = applyAction(weak, { type: 'factionAction', factionId: 'church', actionKind: 'aid' });
    if (!aid.ok) throw new Error(aid.error);
    expect(aid.state.districts.deadEnd.hold).toBe(20 + TERRITORY.supportHoldGain);
  });

  it('saldırgan yağma bölgeyi tutan fraksiyonun itibarını düşürür', () => {
    const s0 = newGame(5);
    const c = activeCharacters(s0)[0]!;
    const res = applyAction(s0, {
      type: 'setNightTask',
      charId: c.id,
      task: { kind: 'scavenge', locationId: 'supermarket', stance: 'aggressive', weapon: 'none' },
    });
    if (!res.ok) throw new Error(res.error);
    const next = resolveTurn(res.state);
    expect(next.factions.trader.reputation).toBe(s0.factions.trader.reputation - TERRITORY.aggressiveRepLoss);
  });

  it('ev mahallesini düşman tutarsa baskın riski artar', () => {
    const s = newGame(5);
    const taken = {
      ...s,
      districts: { ...s.districts, [HOME_DISTRICT]: { ...s.districts[HOME_DISTRICT], controller: 'gang' as const } },
      factions: { ...s.factions, gang: { ...s.factions.gang, reputation: -50 } },
    };
    expect(homeRaidModifier(s)).toBe(0);
    expect(homeRaidModifier(taken)).toBe(TERRITORY.homeRaid.hostile);
  });

  it('bölgeler sezon boyunca el değiştirebilir ve hakimiyet sınırlar içinde kalır', () => {
    let changed = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s0 = newGame(seed);
      const start = Object.fromEntries(DISTRICT_IDS.map((id) => [id, s0.districts[id].controller]));
      const s = playSeason(s0);
      for (const id of DISTRICT_IDS) {
        expect(s.districts[id].hold).toBeGreaterThan(0);
        expect(s.districts[id].hold).toBeLessThanOrEqual(TERRITORY.maxHold);
        if (s.districts[id].controller !== start[id]) changed++;
      }
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('eski kayıtlar haritasız yüklenince varsayılan bölgeler eklenir', () => {
    const { districts: _drop, ...old } = newGame(5);
    const s = normalizeGameState(old as GameState);
    expect(s.districts.oldQuarter.fog).toBe('scouted');
  });
});
