// Faz 1 genişleme testleri: ortak şehir diplomasisi, etkileşimli gece keşfi, yapı Sv.2/hasar ve bireysel ihtiyaçlar.
import { describe, expect, it } from 'vitest';
import { BLIZZARD_DAYS, MAX_WARM_BEDS, fuelNeed, isBlizzardDay } from './content';
import { act, newGame, personRation } from './engine';
import {
  bagUsed,
  createNightSession,
  raidEncounter,
  raidExtract,
  raidListen,
  raidMove,
  raidSearch,
  raidTake,
  toInteractiveResult,
} from './nightRaid';
import { reputationOf } from './diplomacy';

describe('Faz 1 — Ortak şehir ve diplomasi', () => {
  it('4 rakip sığınakla başlar ve gözetle görevi istihbarat üretir', () => {
    let s = newGame(101, 'normal');
    expect(s.neighbors).toHaveLength(4);
    expect(s.neighbors.map((n) => n.id)).toContain('demirhane');

    const who = s.people[0]!.id;
    s = act(s, { type: 'assign', person: who, job: { kind: 'spy', target: 'demirhane' } });
    s = act(s, { type: 'endDay' });
    const demir = s.neighbors.find((n) => n.id === 'demirhane')!;
    expect(demir.intel).not.toBeNull();
    expect(demir.intel!.day).toBe(1);
    expect(demir.intel!.defense).toBeGreaterThan(0);
  });

  it('anlaşma önerisi kabul edilir ve anlaşmayı bozmak ihanet damgası bırakır', () => {
    let s = newGame(202, 'normal');
    // Hilal apartmanı işbirlikçi ve +1 tutumla başlar; saldırmazlık kabul edilmeli
    s = act(s, { type: 'proposePact', neighbor: 'hilal', pact: 'truce' });
    const hilalAfter = s.neighbors.find((n) => n.id === 'hilal')!;
    expect(hilalAfter.pact).toBe('truce');
    expect(s.betrayals).toBe(0);

    const moraleBefore = s.people.reduce((a, p) => a + p.morale, 0);
    s = act(s, { type: 'breakPact', neighbor: 'hilal' });
    const hilalBroken = s.neighbors.find((n) => n.id === 'hilal')!;
    expect(hilalBroken.pact).toBeNull();
    expect(hilalBroken.betrayed).toBe(true);
    expect(s.betrayals).toBe(1);
    expect(reputationOf(s).id).toBe('betrayer');
    expect(s.people.reduce((a, p) => a + p.morale, 0)).toBeLessThan(moraleBefore);
  });

  it('telsiz kurulduğunda günde bir kez şehir yayını yapılabilir', () => {
    let s = newGame(303, 'normal');
    s.structures.radio = 1;
    const feedBefore = (s.radioFeed ?? []).length;
    s = act(s, { type: 'broadcastRadio', kind: 'truce' });
    expect(s.radioUsedDay).toBe(s.day);
    expect((s.radioFeed ?? []).length).toBeGreaterThan(feedBefore);
    expect(() => act(s, { type: 'broadcastRadio', kind: 'trade' })).toThrow();
  });
});

describe('Faz 1 — Etkileşimli oda oda gece keşfi', () => {
  it('oda gezme, dinleme, arama, çanta seçimi ve ana motora aktarım çalışır', () => {
    let s = newGame(404, 'normal');
    const scout = s.people[0]!.id;
    s = act(s, {
      type: 'planNight',
      plan: { target: { kind: 'loc', id: 'bakery' }, team: [scout], approach: 'quiet', focus: 'food' },
    });

    let sess = createNightSession(s);
    expect(sess).not.toBeNull();
    sess = raidListen(sess!);
    expect(sess.rooms[0]!.listened).toBe(true);
    sess = raidSearch(sess, 'quiet');
    expect(sess.rooms[0]!.searched).toBe(true);

    // Eğer ilk odada rakip çıktıysa barışçıl çöz
    if (sess.encounterOpen) {
      sess = raidEncounter(sess, 'share');
      expect(sess.encounterOpen).toBe(false);
    }

    // İkinci odaya geç ve ara
    if (!sess.done && sess.rooms.length > 1) {
      sess = raidMove(sess, 1);
      sess = raidSearch(sess, 'quiet');
      if (sess.encounterOpen) sess = raidEncounter(sess, 'hide');
    }

    // Odadaki ganimetten çantaya al
    if (!sess.done) {
      const rm = sess.rooms[sess.activeRoom]!;
      const available = (['food', 'water', 'fuel', 'meds', 'parts'] as const).find((r) => rm.loot[r] >= 1);
      if (available) {
        sess = raidTake(sess, available, 1);
        expect(bagUsed(sess.bag)).toBe(1);
      }
      sess = raidExtract(sess);
    }

    const res = toInteractiveResult(sess);
    const next = act(s, { type: 'endDay', interactive: res });
    expect(next.day).toBe(2);
    expect(next.locations.bakery.knownDay).toBe(1);
  });
});

describe('Faz 1 — İklim (tipi), yapı Sv.2/tamir ve bireysel ihtiyaçlar', () => {
  it('tipi günleri yakıt ihtiyacını artırır ve Sv.2 soba tasarruf sağlar', () => {
    const blizzardDay = BLIZZARD_DAYS[0]!;
    expect(isBlizzardDay(blizzardDay)).toBe(true);
    const baseWinter = fuelNeed(blizzardDay, false, 1, false);
    const stormWinter = fuelNeed(blizzardDay, false, 1, true);
    const sv2Stove = fuelNeed(blizzardDay, false, 2, true);
    expect(stormWinter).toBeGreaterThan(baseWinter);
    expect(sv2Stove).toBeLessThan(stormWinter);
  });

  it('kişisel tayın, sıcak yatak sınırı ve acil parça yakma kurallara uyar', () => {
    let s = newGame(505, 'normal');
    const [p0, p1, p2] = s.people;
    s = act(s, { type: 'setPersonRation', person: p0!.id, level: 1 });
    expect(personRation(s, s.people[0]!)).toBe(1);
    expect(personRation(s, s.people[1]!)).toBe(s.ration);

    // En fazla MAX_WARM_BEDS kişi sıcak yatak alabilir
    s = act(s, { type: 'toggleWarmBed', person: p0!.id });
    s = act(s, { type: 'toggleWarmBed', person: p1!.id });
    expect(s.people.filter((p) => p.warmBed)).toHaveLength(MAX_WARM_BEDS);
    expect(() => act(s, { type: 'toggleWarmBed', person: p2!.id })).toThrow();

    // Kış/soğuk dönemde acil parça yakma çalışır
    s.day = 12;
    s.stock.parts = 4;
    const fuelBefore = s.stock.fuel;
    s = act(s, { type: 'burnParts' });
    expect(s.stock.parts).toBe(2);
    expect(s.stock.fuel).toBeGreaterThan(fuelBefore);
  });
});
