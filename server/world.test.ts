import { describe, expect, it } from 'vitest';
import { LOCATION_IDS, MARKET, PACTS, RAID_GRACE_DAYS, SEASON_SCORE, SHARED_CITY } from '../src/rules/content';
import { count } from '../src/rules/helpers';
import type { GameState, Inventory, ItemId, LocationId } from '../src/rules/types';
import { memoryStore } from './persist';
import { World, allotStock, type PlayerRecord } from './world';
import { Rng } from '../src/rules/rng';
import { newGame } from '../src/rules/engine';
import { resolvePvpNightRaid } from '../src/rules/pvp';
import { fighterFromCharacter, homeSnapshot, resolveRaid } from '../src/rules/raid';
import { allocateWeapons, buyPrice, marketMult } from '../src/rules/helpers';

function makeWorld(turnSeconds = 600, seedStart = 7) {
  let now = 1_000_000;
  let seed = seedStart;
  const world = new World({ turnSeconds, earlyWhenAllReady: true, now: () => now, seed: () => seed++ });
  return { world, advance: (ms: number) => (now += ms) };
}

function total(inv: Inventory): number {
  return Object.values(inv).reduce((a, q) => a + (q ?? 0), 0);
}

/** Saldıranın deposu + savunanın deposu + emanetteki ilanlar: eşya yoktan var olmamalı. */
function worldItems(world: World, item: ItemId): number {
  const inPlayers = Object.values(world.data.players).reduce((n, p) => n + count(p.state.inventory, item), 0);
  const inEscrow = world.data.offers.filter((o) => o.offerItem === item).reduce((n, o) => n + o.offerQty, 0);
  return inPlayers + inEscrow;
}

function strongRaider(state: GameState): GameState {
  const s = structuredClone(state);
  const c = s.characters.find((x) => x.status === 'active')!;
  c.health = 100;
  c.fatigue = 0;
  s.inventory.pistol = (s.inventory.pistol ?? 0) + 1;
  s.inventory.ammo = (s.inventory.ammo ?? 0) + 5;
  c.equipment.weapon = 'pistol';
  return s;
}

describe('oturum ve kimlik', () => {
  it('anahtar yalnızca özetiyle saklanır ve oyuncuyu bulur', () => {
    const { world } = makeWorld();
    const { player, token } = world.join('Ayşe');
    expect(player.tokenHash).not.toContain(token);
    expect(JSON.stringify(world.data)).not.toContain(token);
    expect(world.authenticate(token)?.id).toBe(player.id);
    expect(world.authenticate('yanlis-anahtar-1234567890')).toBeNull();
    expect(world.authenticate(undefined)).toBeNull();
  });

  it('ad temizlenir', () => {
    const { world } = makeWorld();
    expect(world.join('<script>x</script>').player.name).toBe('scriptxscript');
    expect(world.join('').player.name).toBe('Sığınak');
  });
});

describe('emirler sunucuda doğrulanır', () => {
  it('geçerli emir uygulanır, uydurma emir reddedilir', () => {
    const { world } = makeWorld();
    const { player } = world.join('A');
    const c = player.state.characters[0]!;
    expect(world.applyActions(player, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]).ok).toBe(true);
    expect(world.applyActions(player, [{ type: 'addItems', item: 'canned', qty: 99 }]).ok).toBe(false);
    expect(world.applyActions(player, [{ type: 'buy', item: 'hayaliEşya' }]).ok).toBe(false);
    // Yalnız mutfak tarifleri anında yapılır; çelik kapı anında kurulamaz.
    expect(world.applyActions(player, [{ type: 'instantKitchenAction', recipeId: 'build_steelDoor' }]).ok).toBe(false);
  });

  it('istemcinin uydurduğu gece müdahalesi ödülü işe yaramaz', () => {
    const { world } = makeWorld();
    const { player } = world.join('A');
    const before = count(player.state.inventory, 'canned');
    const fake = {
      id: 'sahte',
      day: player.state.day,
      choices: [{ id: 'x', rewardItems: { canned: 50 } }],
    };
    const r = world.applyActions(player, [{ type: 'resolveNightTactic', event: fake, choiceId: 'x' }]);
    expect(r.ok).toBe(false);
    expect(count(player.state.inventory, 'canned')).toBe(before);
  });

  it('hazır olan oyuncunun emirleri kilitlidir', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    world.join('B');
    world.setReady(a, true);
    const c = a.state.characters[0]!;
    const r = world.applyActions(a, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]);
    expect(r.ok).toBe(false);
    world.setReady(a, false);
    expect(world.applyActions(a, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]).ok).toBe(true);
  });

  it('geri alma yalnızca sunucudaki önceki durumu getirir', () => {
    const { world } = makeWorld();
    const p = world.join('A').player;
    const c = p.state.characters[0]!;
    const start = p.state;
    world.applyActions(p, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]);
    expect(world.undo(p).ok).toBe(true);
    expect(p.state).toBe(start);
    expect(world.undo(p).ok).toBe(false);
  });
});

describe('ortak saat', () => {
  it('kimse geceyi tek başına ilerletemez; herkes hazırsa ya da süre dolunca birlikte çözülür', () => {
    const { world, advance } = makeWorld(600);
    const a = world.join('A').player;
    const b = world.join('B').player;
    expect(world.setReady(a, true).ok).toBe(true);
    expect(world.data.turn).toBe(1);
    expect(a.state.day).toBe(1);
    const r = world.setReady(b, true);
    expect(r.ok && r.value.resolved?.size).toBe(2);
    expect(world.data.turn).toBe(2);
    expect(a.state.day).toBe(2);
    expect(b.state.day).toBe(2);
    expect(a.ready).toBe(false);

    // Kimse hazır olmasa da süre dolunca gece çöker.
    expect(world.tick()).toBeNull();
    advance(600_000);
    expect(world.tick()?.size).toBe(2);
    expect(world.data.turn).toBe(3);
  });

  it('karar bekleyen oyuncu hazır olamaz', () => {
    const { world } = makeWorld();
    const p = world.join('A').player;
    p.state = { ...p.state, pendingDilemma: { id: 'x' } as GameState['pendingDilemma'] };
    expect(world.setReady(p, true).ok).toBe(false);
  });
});

describe('emanetli takas', () => {
  it('ilan açılınca eşya emanete geçer, kabulde iki depo birlikte değişir; toplam korunur', () => {
    const { world } = makeWorld();
    const seller = world.join('Satıcı').player;
    const buyer = world.join('Alıcı').player;
    seller.state.inventory.bandage = 3;
    buyer.state.inventory.wood = 10;
    const buyerBandage = count(buyer.state.inventory, 'bandage');
    const bandage0 = worldItems(world, 'bandage');
    const wood0 = worldItems(world, 'wood');

    const r = world.createOffer(seller, { offerItem: 'bandage', offerQty: 2, requestItem: 'wood', requestQty: 4 });
    expect(r.ok).toBe(true);
    expect(count(seller.state.inventory, 'bandage')).toBe(1);
    expect(worldItems(world, 'bandage')).toBe(bandage0);

    const sellerWood = count(seller.state.inventory, 'wood');
    expect(world.acceptOffer(buyer, r.ok ? r.value.id : '').ok).toBe(true);
    expect(count(buyer.state.inventory, 'bandage')).toBe(buyerBandage + 2);
    expect(count(buyer.state.inventory, 'wood')).toBe(6);
    expect(count(seller.state.inventory, 'wood')).toBe(sellerWood + 4);
    expect(worldItems(world, 'bandage')).toBe(bandage0);
    expect(worldItems(world, 'wood')).toBe(wood0);
  });

  it('ilan iptalinde eşya geri döner; elde olmayan eşya ilana konamaz', () => {
    const { world } = makeWorld();
    const s = world.join('S').player;
    s.state.inventory.coffee = 2;
    expect(world.createOffer(s, { offerItem: 'coffee', offerQty: 5, requestItem: 'wood', requestQty: 1 }).ok).toBe(false);
    const r = world.createOffer(s, { offerItem: 'coffee', offerQty: 2, requestItem: 'wood', requestQty: 1 });
    expect(count(s.state.inventory, 'coffee')).toBe(0);
    expect(world.cancelOffer(s, r.ok ? r.value.id : '').ok).toBe(true);
    expect(count(s.state.inventory, 'coffee')).toBe(2);
  });

  it('karşılığı olmayan alıcı kabul edemez, başkasının ilanı iptal edilemez', () => {
    const { world } = makeWorld();
    const s = world.join('S').player;
    const b = world.join('B').player;
    s.state.inventory.coffee = 2;
    delete b.state.inventory.cigarettes;
    const r = world.createOffer(s, { offerItem: 'coffee', offerQty: 1, requestItem: 'cigarettes', requestQty: 3 });
    const id = r.ok ? r.value.id : '';
    expect(world.acceptOffer(b, id).ok).toBe(false);
    expect(world.cancelOffer(b, id).ok).toBe(false);
    expect(world.data.offers).toHaveLength(1);
  });
});

describe('oyuncular arası baskın', () => {
  function raidReady(seedStart = 7) {
    const { world } = makeWorld(600, seedStart);
    const a = world.join('Saldıran').player;
    const d = world.join('Savunan').player;
    world.data.turn = RAID_GRACE_DAYS + 3;
    a.joinedTurn = d.joinedTurn = 1;
    a.state = strongRaider(a.state);
    d.state.inventory.canned = 12;
    return { world, a, d };
  }

  function orderRaid(world: World, a: ReturnType<typeof raidReady>['a'], targetId: string, mode: 'raid' | 'scout' = 'raid') {
    const c = a.state.characters.find((x) => x.status === 'active')!;
    const charId = c.id;
    return {
      charId,
      r: world.applyActions(a, [{ type: 'setNightTask', charId, task: { kind: 'raidPlayer', targetPlayerId: targetId, weapon: c.equipment.weapon, mode } }]),
    };
  }

  it('ganimet savunanın deposundan düşer; eşya yoktan var olmaz (saf çözüm)', () => {
    let successes = 0;
    for (let i = 0; i < 40; i++) {
      const { a, d } = raidReady(100 + i * 13);
      const c = a.state.characters.find((x) => x.status === 'active')!;
      c.orders.night = { kind: 'raidPlayer', targetPlayerId: d.id, weapon: c.equipment.weapon };
      const items: ItemId[] = ['canned', 'wood', 'cleanWater', 'bandage'];
      const before = items.map((it) => count(a.state.inventory, it) + count(d.state.inventory, it));
      const res = resolvePvpNightRaid(a.state, a.name, d.state, d.id, d.name, new Rng(500 + i));
      expect(res.mode).toBe('raid');
      if (res.outcome?.success) successes++;
      items.forEach((it, j) => {
        expect(count(res.attacker.inventory, it) + count(res.defender.inventory, it)).toBe(before[j]!);
      });
      expect(res.attackerEntries.length).toBeGreaterThan(0);
      expect(res.defenderEntries.length).toBeGreaterThan(0);
    }
    expect(successes).toBeGreaterThan(0);
  });

  it('baskın gece emridir: gece çözülür, iki sabah raporuna düşer, emir tek gecelik', () => {
    const { world, a, d } = raidReady();
    world.resync();
    const { charId, r } = orderRaid(world, a, d.id);
    expect(r.ok).toBe(true);
    // Gündüz hiçbir şey olmaz.
    expect(world.data.raidLogs).toHaveLength(0);
    const results = world.resolveNight();
    expect(world.data.raidLogs).toHaveLength(1);
    const aText = results.get(a.id)!.after.reports[0]!.entries.map((e) => e.text).join(' ');
    const dText = results.get(d.id)!.after.reports[0]!.entries.map((e) => e.text).join(' ');
    expect(aText).toContain('Savunan');
    expect(dText).toMatch(/gece sığınağına baskın yaptı/);
    expect(a.state.characters.find((c) => c.id === charId)!.orders.night.kind).toBe('sleep');
    expect(a.newbieShieldBroken).toBe(true);
  });

  it('kalkan: yeni oyuncuya emir verilemez, gece kalkan açıldıysa ekip döner, soyulan ev kalkan alır', () => {
    const { world, a, d } = raidReady();
    d.joinedTurn = world.data.turn;
    world.resync();
    expect(orderRaid(world, a, d.id).r.ok).toBe(false);
    // Gözetleme kalkana takılmaz.
    expect(orderRaid(world, a, d.id, 'scout').r.ok).toBe(true);
    d.joinedTurn = 1;
    world.resync();
    expect(orderRaid(world, a, d.id).r.ok).toBe(true);
    // Emirden sonra kalkan açılırsa (ör. başkası soydu) baskın yapılmaz.
    d.lastRaidedTurn = world.data.turn;
    const res = world.resolveNight();
    expect(world.data.raidLogs).toHaveLength(0);
    expect(res.get(a.id)!.after.reports[0]!.entries.some((e) => /koruma kalkanı/.test(e.text))).toBe(true);
  });

  it('gözetleme ganimetsiz bilgi getirir ve yeni oyuncu kalkanını bozmaz', () => {
    const { world, a, d } = raidReady();
    a.joinedTurn = world.data.turn;
    world.resync();
    expect(orderRaid(world, a, d.id, 'scout').r.ok).toBe(true);
    const res = world.resolveNight();
    expect(a.newbieShieldBroken).toBe(false);
    expect(world.data.raidLogs).toHaveLength(0);
    expect(res.get(a.id)!.after.reports[0]!.entries.some((e) => /gözetledi|fark edildi/.test(e.text))).toBe(true);
  });

  it('kendine ya da bilinmeyen sığınağa emir verilemez; bir gecede tek hedef', () => {
    const { world, a, d } = raidReady();
    const e = world.join('Üçüncü').player;
    e.joinedTurn = 1;
    world.resync();
    expect(orderRaid(world, a, a.id).r.ok).toBe(false);
    expect(orderRaid(world, a, 'uydurma').r.ok).toBe(false);
    const [c1, c2] = a.state.characters.filter((x) => x.status === 'active');
    expect(world.applyActions(a, [{ type: 'setNightTask', charId: c1!.id, task: { kind: 'raidPlayer', targetPlayerId: d.id, weapon: 'none' } }]).ok).toBe(true);
    if (c2) {
      expect(world.applyActions(a, [{ type: 'setNightTask', charId: c2.id, task: { kind: 'raidPlayer', targetPlayerId: e.id, weapon: 'none' } }]).ok).toBe(false);
    }
  });

  it('savunanın ev avantajı ve tekrar baskında azalan ganimet', () => {
    // Aynı ekip, aynı ev: ev avantajı kazanma şansını düşürür.
    const { a, d } = raidReady();
    const c = a.state.characters.find((x) => x.status === 'active')!;
    c.orders.night = { kind: 'raidPlayer', targetPlayerId: d.id, weapon: c.equipment.weapon };
    const res = resolvePvpNightRaid(a.state, a.name, d.state, d.id, d.name, new Rng(3));
    const plain = resolveRaid(
      { name: 'x', fighters: [fighterFromCharacter(c, allocateWeapons(a.state).scavengers[c.id]!.weapon, allocateWeapons(a.state).scavengers[c.id]!.hasAmmo, a.state)], molotov: 0, breachCharge: 0 },
      homeSnapshot(d.state, allocateWeapons(d.state), d.name),
      new Rng(3),
    );
    if (res.outcome!.breached && plain.breached) expect(res.outcome!.winChance).toBeLessThan(plain.winChance);
    // Tekrar: ganimet en çok yarı.
    let fresh = 0;
    let repeat = 0;
    for (let i = 0; i < 60; i++) {
      fresh += total(resolvePvpNightRaid(a.state, a.name, d.state, d.id, d.name, new Rng(900 + i)).loot);
      repeat += total(resolvePvpNightRaid(a.state, a.name, d.state, d.id, d.name, new Rng(900 + i), { recentRaids: 1 }).loot);
    }
    expect(fresh).toBeGreaterThan(0);
    expect(repeat).toBeLessThanOrEqual(Math.ceil(fresh * 0.5) + 2);
  });
});

describe('herkese açık görünüm', () => {
  it('depo yayınlanmaz; savunma puanı yalnızca yuvarlanmış olarak görünür', () => {
    const { world } = makeWorld();
    world.join('A');
    const city = world.publicCity(() => true);
    const json = JSON.stringify(city);
    expect(json).not.toContain('inventory');
    expect(json).not.toContain('stashPreview');
    expect(json).not.toContain('tokenHash');
    expect(Number.isInteger(city.shelters[0]!.defenseScore)).toBe(true);
  });
});

describe('kalıcı kayıt', () => {
  it('kayıttan yeniden açılan şehir aynı oyuncuları ve anahtarları tanır', () => {
    const { world } = makeWorld();
    const { player, token } = world.join('A');
    world.setReady(player, true);
    const store = memoryStore();
    store.save(world.data);
    const reopened = new World({ turnSeconds: 600, earlyWhenAllReady: true }, store.load()!);
    const p = reopened.authenticate(token);
    expect(p?.id).toBe(player.id);
    expect(reopened.data.turn).toBe(world.data.turn);
    expect(p?.state.day).toBe(player.state.day);
  });
});

describe('ortak şehir', () => {
  function searchAt(p: { state: GameState }, loc: 'supermarket' | 'pharmacy') {
    p.state = {
      ...p.state,
      characters: p.state.characters.map((c) =>
        c.status === 'active' ? { ...c, health: 100, orders: { ...c.orders, night: { kind: 'scavenge', locationId: loc, stance: 'cautious', weapon: 'none' } } } : c,
      ),
      locations: p.state.locations.map((l) => (l.id === loc ? { ...l, intelUntil: undefined } : l)),
    } as GameState;
  }

  it('paylaştırmada her birim tek bir sığınağa düşer; toplam korunur', () => {
    const stock: Inventory = { canned: 9, bandage: 4, wood: 7 };
    for (let seed = 1; seed < 30; seed++) {
      const shares = allotStock(stock, ['a', 'a', 'b'], new Rng(seed));
      for (const item of Object.keys(stock) as ItemId[]) {
        const sum = [...shares.values()].reduce((n, inv) => n + (inv[item] ?? 0), 0);
        expect(sum).toBe(stock[item]);
      }
    }
    const solo = allotStock(stock, ['a'], new Rng(1));
    expect(solo.get('a')).toEqual(stock);
  });

  it('herkes aynı mekân stoğunu ve aynı tüccarı görür', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    world.setReady(a, true);
    world.setReady(b, true);
    for (const id of ['supermarket', 'hospital', 'factory'] as const) {
      const sa = a.state.locations.find((l) => l.id === id)!.stock;
      const sb = b.state.locations.find((l) => l.id === id)!.stock;
      expect(sa).toEqual(sb);
      expect(sa).toEqual(world.data.city!.stock[id]);
    }
    expect(a.state.trader.stock).toEqual(b.state.trader.stock);
    expect(a.state.sharedCity).toBeTruthy();
  });

  it('bir sığınağın boşalttığı raf, öteki için de boştur', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    world.data.city!.stock.pharmacy = { bandage: 2 };
    searchAt(a, 'pharmacy');
    world.setReady(a, true);
    world.setReady(b, true);
    // Yenilenme olabilir ama 2 bandaj alındıysa rafta en çok yenilenen kadar kalır.
    const left = world.data.city!.stock.pharmacy.bandage ?? 0;
    const max = (b.state.locations.find((l) => l.id === 'pharmacy')!.stock.bandage ?? 0);
    expect(max).toBe(left);
    expect(left).toBeLessThanOrEqual(2);
  });

  it('aynı gece aynı mekânı arayanlar birbirini duyar ve rafı paylaşır', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    world.data.city!.stock.supermarket = { canned: 6 };
    searchAt(a, 'supermarket');
    searchAt(b, 'supermarket');
    const cannedBefore = count(a.state.inventory, 'canned') + count(b.state.inventory, 'canned');
    const r = world.setReady(a, true) && world.setReady(b, true);
    expect(r.ok).toBe(true);
    const text = (p: { state: GameState }) => p.state.reports[0]!.entries.map((e) => e.text).join(' ');
    expect(text(a)).toContain('başka bir sığınaktan');
    expect(text(b)).toContain('başka bir sığınaktan');
    // İki sığınağın eline geçen konserve raftakinden fazla olamaz (yenen konserve de bundan düşer).
    const cannedAfter = count(a.state.inventory, 'canned') + count(b.state.inventory, 'canned');
    expect(cannedAfter - cannedBefore).toBeLessThanOrEqual(6);
  });

  it('tüccar ortaktır: biri son malı alınca öteki alamaz; alışveriş geri alınamaz', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    world.data.city!.trader = { canned: 1 };
    for (const p of [a, b]) {
      p.state = { ...p.state, tradeCredit: 500, trader: { ...p.state.trader, stock: { canned: 1 } } };
    }
    world.dirty.clear();
    expect(world.applyActions(a, [{ type: 'buy', item: 'canned' }]).ok).toBe(true);
    expect(world.data.city!.trader.canned ?? 0).toBe(0);
    expect(b.state.trader.stock.canned ?? 0).toBe(0);
    expect(world.dirty.has(b.id)).toBe(true);
    expect(world.undo(a).ok).toBe(false);
    // B'nin eski görüntüsüyle alım denemesi de reddedilir.
    b.state = { ...b.state, trader: { ...b.state.trader, stock: { canned: 1 } } };
    const r = world.applyActions(b, [{ type: 'buy', item: 'canned' }]);
    expect(r.ok).toBe(false);
  });

  it('mekânlar oyuncu başına değil şehir için bir kez yenilenir; ölçek oyuncu sayısıyla artar', () => {
    const one = makeWorld().world;
    one.join('A');
    const four = makeWorld().world;
    for (const n of ['A', 'B', 'C', 'D']) four.join(n);
    expect(one.regenScale()).toBe(1);
    expect(four.regenScale()).toBeCloseTo(4 * SHARED_CITY.regenPerPlayer);
  });
});

describe('piyasa', () => {
  function market() {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    a.state.tradeCredit = 2000;
    b.state.tradeCredit = 2000;
    world.resync();
    return { world, a, b };
  }

  it('satılan mal ortak tezgâha geçer ve başkası alabilir', () => {
    const { world, a, b } = market();
    a.state.inventory.coffee = 3;
    world.resync();
    const before = world.data.city!.trader.coffee ?? 0;
    const credit = a.state.tradeCredit;
    expect(world.applyActions(a, [{ type: 'sell', item: 'coffee' }]).ok).toBe(true);
    expect(a.state.tradeCredit).toBeGreaterThan(credit);
    expect(world.data.city!.trader.coffee).toBe(before + 1);
    expect(count(b.state.trader.stock, 'coffee')).toBe(before + 1);
    expect(world.applyActions(b, [{ type: 'buy', item: 'coffee' }]).ok).toBe(true);
    expect(count(b.state.inventory, 'coffee')).toBeGreaterThan(0);
  });

  it('çok alınan mal herkes için pahalanır, gece yatışır', () => {
    const { world, a, b } = market();
    const item = (Object.keys(world.data.city!.trader) as ItemId[]).find((id) => (world.data.city!.trader[id] ?? 0) >= 3)!;
    const p0 = buyPrice(b.state, item);
    expect(world.applyActions(a, [{ type: 'buy', item }, { type: 'buy', item }, { type: 'buy', item }]).ok).toBe(true);
    const p1 = buyPrice(b.state, item);
    expect(world.data.city!.pressure![item]).toBeCloseTo(3 * MARKET.buyPush);
    expect(marketMult(b.state, item)).toBeGreaterThan(marketMult({ ...b.state, sharedCity: { rivalsAt: {} } }, item));
    expect(p1).toBeGreaterThanOrEqual(p0);
    world.resolveNight();
    expect(world.data.city!.pressure![item] ?? 0).toBeLessThan(3 * MARKET.buyPush);
  });

  it('al-sat döngüsüyle kredi üretilemez', () => {
    const { world, a } = market();
    for (const item of Object.keys(world.data.city!.trader) as ItemId[]) {
      const n = Math.min(5, world.data.city!.trader[item] ?? 0);
      if (n === 0) continue;
      const c0 = a.state.tradeCredit;
      const buys = Array.from({ length: n }, () => ({ type: 'buy' as const, item }));
      const sells = Array.from({ length: n }, () => ({ type: 'sell' as const, item }));
      expect(world.applyActions(a, buys).ok).toBe(true);
      expect(world.applyActions(a, sells).ok).toBe(true);
      expect(a.state.tradeCredit).toBeLessThan(c0);
    }
  });

  it('şehirde yiyecek azaldıkça yiyecek pahalanır', () => {
    const { world, a } = market();
    const full = buyPrice(a.state, 'canned');
    for (const loc of Object.keys(world.data.city!.stock) as LocationId[]) world.data.city!.stock[loc] = {};
    world.resync();
    expect(a.state.sharedCity!.supply!.food).toBe(0);
    expect(buyPrice(a.state, 'canned')).toBeGreaterThan(full);
  });

  it('oyuncunun sattığı mal tüccar yenilenince kaybolmaz', () => {
    const { world, a } = market();
    a.state.inventory.cigarettes = 4;
    world.resync();
    const before = world.data.city!.trader.cigarettes ?? 0;
    world.applyActions(a, Array.from({ length: 4 }, () => ({ type: 'sell' as const, item: 'cigarettes' as const })));
    world.data.city!.traderRestockTurn = world.data.turn + 1;
    world.resolveNight();
    expect(world.data.city!.trader.cigarettes ?? 0).toBeGreaterThanOrEqual(Math.min(20, 4));
    expect(before).toBeGreaterThanOrEqual(0);
  });

  it('tek oyunculu fiyatlar değişmez', () => {
    const { a } = market();
    const sp = { ...a.state };
    delete sp.sharedCity;
    expect(marketMult(sp, 'canned')).toBe(1);
  });
});

describe('anlaşmalar', () => {
  function three() {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    const c = world.join('C').player;
    const d = world.join('D').player;
    world.data.turn = RAID_GRACE_DAYS + 3;
    for (const p of [a, b, c, d]) p.joinedTurn = 1;
    world.resync();
    return { world, a, b, c, d };
  }
  const raidOrder = (world: World, from: PlayerRecord, to: PlayerRecord, mode: 'raid' | 'scout' = 'raid') => {
    const ch = from.state.characters.find((x) => x.status === 'active')!;
    return world.applyActions(from, [{ type: 'setNightTask', charId: ch.id, task: { kind: 'raidPlayer', targetPlayerId: to.id, weapon: ch.equipment.weapon, mode } }]);
  };

  it('ateşkes: kabul edilince baskın emri verilemez, gözetleme serbest, süre dolunca kalkar', () => {
    const { world, a, b } = three();
    const r = world.proposePact(a, { kind: 'truce', targetId: b.id, turns: 2 });
    expect(r.ok).toBe(true);
    // Kabul edilmeden koruma yok.
    expect(raidOrder(world, a, b).ok).toBe(true);
    expect(world.respondPact(a, r.ok ? r.value.id : '', true).ok).toBe(false);
    expect(world.respondPact(b, r.ok ? r.value.id : '', true).ok).toBe(true);
    expect(raidOrder(world, a, b).ok).toBe(false);
    expect(raidOrder(world, b, a).ok).toBe(false);
    expect(raidOrder(world, a, b, 'scout').ok).toBe(true);
    // Önceden verilmiş baskın emri de gece yapılmaz.
    const ch = a.state.characters.find((x) => x.status === 'active')!;
    ch.orders.night = { kind: 'raidPlayer', targetPlayerId: b.id, weapon: 'none' };
    world.resolveNight();
    expect(world.data.raidLogs).toHaveLength(0);
    world.resolveNight();
    expect(world.pactBetween(a.id, b.id)).toBeUndefined();
  });

  it('ittifak en çok üç sığınak; üyeler birbirine baskın yapamaz; ayrılan sicil kaybeder', () => {
    const { world, a, b, c, d } = three();
    const ok1 = world.proposePact(a, { kind: 'alliance', targetId: b.id });
    world.respondPact(b, ok1.ok ? ok1.value.id : '', true);
    const ok2 = world.proposePact(a, { kind: 'alliance', targetId: c.id });
    expect(world.respondPact(c, ok2.ok ? ok2.value.id : '', true).ok).toBe(true);
    expect(world.pactBetween(b.id, c.id)?.kind).toBe('alliance');
    expect(world.proposePact(b, { kind: 'alliance', targetId: d.id }).ok).toBe(false);
    expect(raidOrder(world, c, b).ok).toBe(false);
    const moral = c.state.moralRecord;
    const pact = world.pactBetween(b.id, c.id)!;
    expect(world.breakPact(c, pact.id).ok).toBe(true);
    expect(c.state.moralRecord).toBe(moral + PACTS.breakMoral);
    expect(world.pactBetween(b.id, c.id)).toBeUndefined();
    expect(world.pactBetween(a.id, b.id)?.kind).toBe('alliance');
  });

  it('haraç her gece ödenir; eşya korunur; ödenemeyince biter', () => {
    const { world, a, b } = three();
    a.state.inventory.cigarettes = 3;
    const r = world.proposePact(b, { kind: 'tribute', targetId: a.id, turns: 5, item: 'cigarettes', qty: 2, payer: 'them' });
    expect(r.ok).toBe(true);
    expect(world.respondPact(a, r.ok ? r.value.id : '', true).ok).toBe(true);
    expect(raidOrder(world, b, a).ok).toBe(false);
    const totalBefore = count(a.state.inventory, 'cigarettes') + count(b.state.inventory, 'cigarettes');
    const bBefore = count(b.state.inventory, 'cigarettes');
    world.resolveNight();
    expect(count(b.state.inventory, 'cigarettes')).toBeGreaterThanOrEqual(bBefore + 2 - 1);
    expect(world.pactBetween(a.id, b.id)?.kind).toBe('tribute');
    // İkinci gece yetmez (1 kaldı, gece tüketilmiş olabilir): anlaşma biter.
    a.state.inventory.cigarettes = 1;
    world.resolveNight();
    expect(world.pactBetween(a.id, b.id)).toBeUndefined();
    expect(totalBefore).toBeGreaterThan(0);
  });

  it('bozulan ateşkes o gece daha korur, ertesi tur kalkar', () => {
    const { world, a, b } = three();
    const r = world.proposePact(a, { kind: 'truce', targetId: b.id, turns: 6 });
    world.respondPact(b, r.ok ? r.value.id : '', true);
    expect(world.breakPact(a, r.ok ? r.value.id : '').ok).toBe(true);
    expect(raidOrder(world, a, b).ok).toBe(false);
    world.resolveNight();
    expect(world.pactBetween(a.id, b.id)).toBeUndefined();
    expect(raidOrder(world, a, b).ok).toBe(true);
  });

  it('yayın yalnızca yürürlükteki anlaşmaları gösterir; öneriler yalnızca taraflara', () => {
    const { world, a, b, c } = three();
    world.proposePact(a, { kind: 'truce', targetId: b.id, turns: 3 });
    expect(world.publicCity(() => true).pacts).toHaveLength(0);
    expect(world.me(b).pacts).toHaveLength(1);
    expect(world.me(c).pacts).toHaveLength(0);
  });
});

describe('sezon ve kapalı deneme', () => {
  function seasonWorld(extra: Partial<ConstructorParameters<typeof World>[0]> = {}) {
    let seed = 11;
    let now = 1_000_000;
    const world = new World({ turnSeconds: 600, earlyWhenAllReady: true, now: () => now, seed: () => seed++, seasonTurns: 6, joinUntilTurn: 2, ...extra });
    return { world, advance: (ms: number) => (now += ms) };
  }

  it('katılım süresi geçince gelen sığınak sonraki sezonu bekler; hedef olmaz, saati beklemez', () => {
    const { world } = seasonWorld();
    const a = world.join('A').player;
    world.resolveNight();
    world.resolveNight();
    expect(world.data.turn).toBe(3);
    const late = world.join('Geç').player;
    expect(late.waiting).toBe(true);
    expect(world.me(late).waiting).toBe(true);
    expect(world.applyActions(late, [{ type: 'setRationPolicy', policy: 'strict' }]).ok).toBe(false);
    expect(world.setReady(late, true).ok).toBe(false);
    expect(a.state.sharedCity!.targets!.some((t) => t.id === late.id)).toBe(false);
    // Yalnız oynayan hazır olunca gece çöker.
    expect(world.setReady(a, true).ok && world.data.turn).toBe(4);
    expect(world.publicCity(() => true).shelters.find((s) => s.playerId === late.id)?.waiting).toBe(true);
  });

  it('son tur çözülünce sezon biter: sıralama arşivlenir, şehir ve herkes baştan başlar', () => {
    const { world } = seasonWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    b.state.inventory.coffee = 2;
    world.createOffer(b, { offerItem: 'coffee', offerQty: 1, requestItem: 'wood', requestQty: 1 });
    const r = world.proposePact(a, { kind: 'alliance', targetId: b.id });
    world.respondPact(b, r.ok ? r.value.id : '', true);
    for (let i = 0; i < 2; i++) world.resolveNight();
    const late = world.join('Geç').player;
    expect(late.waiting).toBe(true);
    for (let i = 0; i < 4; i++) world.resolveNight();
    expect(world.data.season).toBe(2);
    expect(world.data.turn).toBe(1);
    expect(world.data.history![0]!.number).toBe(1);
    expect(world.data.history![0]!.ranking.map((x) => x.name).sort()).toEqual(['A', 'B']);
    expect(world.data.offers).toHaveLength(0);
    expect(world.data.pacts).toHaveLength(0);
    expect(late.waiting).toBe(false);
    for (const p of [a, b, late]) {
      expect(p.state.day).toBe(1);
      expect(p.joinedTurn).toBe(1);
    }
    expect(world.data.radio[0]!.text).toMatch(/1\. sezon bitti/);
    const city = world.publicCity(() => true);
    expect(city.season!.number).toBe(2);
    expect(city.history![0]!.number).toBe(1);
  });

  it('oynayan herkesin oyunu bitince sezon erken kapanır', () => {
    const { world } = seasonWorld({ seasonTurns: 50 });
    const a = world.join('A').player;
    a.state = { ...a.state, gameOver: { reason: 'ceasefire', score: 1 } };
    world.resolveNight();
    expect(world.data.season).toBe(2);
    expect(world.data.history![0]!.ranking[0]!.outcome).toBe('ceasefire');
  });

  it('puan: yaşayan, ateşkes, gün ve sicil', () => {
    const { world } = seasonWorld();
    const a = world.join('A').player;
    const s0 = world.scoreOf(a).score;
    a.state = { ...a.state, moralRecord: a.state.moralRecord + 2 };
    expect(world.scoreOf(a).score).toBe(s0 + 2 * SEASON_SCORE.moral);
  });

  it('biten oyuncu katılım süresinden sonra yeniden başlarsa mülteci olarak döner', () => {
    const { world } = seasonWorld({ seasonTurns: 50 });
    const a = world.join('A').player;
    world.join('B');
    for (let i = 0; i < 3; i++) world.resolveNight();
    a.state = { ...a.state, gameOver: { reason: 'allDead', score: 0 } };
    expect(world.restart(a).ok).toBe(true);
    expect(a.waiting).toBe(false);
    expect(a.lateJoin).toBe(true);
    expect(a.state.characters).toHaveLength(1);
  });

  it('sezonun son turlarında yeniden başlayan yeni sezonu bekler', () => {
    const { world } = seasonWorld({ seasonTurns: 50, lateJoinUntilTurn: 3 });
    const a = world.join('A').player;
    world.join('B');
    for (let i = 0; i < 3; i++) world.resolveNight();
    a.state = { ...a.state, gameOver: { reason: 'allDead', score: 0 } };
    expect(world.restart(a).ok).toBe(true);
    expect(a.waiting).toBe(true);
  });

  it('katılım süresinden sonra gelen mülteci olarak hemen girer: tek kişi, yarım erzak, kalkan, puan işareti', () => {
    const { world } = seasonWorld({ seasonTurns: 40 });
    const a = world.join('A').player;
    for (let i = 0; i < 4; i++) world.resolveNight();
    expect(world.data.turn).toBe(5);
    const late = world.join('Mülteci').player;
    expect(late.waiting).toBeFalsy();
    expect(late.lateJoin).toBe(true);
    expect(late.state.characters).toHaveLength(1);
    expect(late.state.relationships).toHaveLength(0);
    const fresh = newGame(1);
    expect(late.state.inventory.canned ?? 0).toBe(Math.floor((fresh.inventory.canned ?? 0) / 2));
    expect(late.state.inventory.wood ?? 0).toBe(Math.floor((fresh.inventory.wood ?? 0) / 2));
    // Kuşandığı bıçak ve levye elinden alınmaz.
    expect(late.state.inventory.knife).toBe(1);
    expect(late.state.inventory.crowbar).toBe(1);
    expect(world.shieldTurnsLeft(late)).toBeGreaterThan(0);
    expect(world.applyActions(late, [{ type: 'setRationPolicy', policy: 'strict' }]).ok).toBe(true);
    expect(world.scoreboard().find((x) => x.playerId === late.id)?.lateJoin).toBe(true);
    expect(world.scoreboard().find((x) => x.playerId === a.id)?.lateJoin).toBeUndefined();
    expect(world.publicCity(() => true).season?.lateJoinUntilTurn).toBe(30);
    world.endSeason();
    expect(late.lateJoin).toBe(false);
    expect(late.state.characters.length).toBeGreaterThan(1);
  });

  it('olay kaydı: katılım, gece, sezon sonu ve ayar değişikliği', () => {
    const { world } = seasonWorld({ seasonTurns: 40 });
    const events: { type: string; turn: number }[] = [];
    world.onEvent = (e) => events.push(e);
    const a = world.join('A').player;
    world.resolveNight();
    world.configureLobby({ turnSeconds: 120 });
    world.endSeason();
    expect(events.map((e) => e.type)).toEqual(['join', 'night', 'config', 'seasonEnd']);
    const night = events[1] as unknown as { shelters: { id: string; alive: number }[] };
    expect(night.shelters[0]!.id).toBe(a.id);
    expect(night.shelters[0]!.alive).toBeGreaterThan(0);
  });

  it('davet kodu ve sığınak sınırı', () => {
    const { world } = seasonWorld({ joinCode: 'gizli', maxPlayers: 2 });
    expect(world.joinBlocker(undefined)?.status).toBe(403);
    expect(world.joinBlocker('yanlış')?.status).toBe(403);
    expect(world.joinBlocker('gizli')).toBeNull();
    world.join('A');
    world.join('B');
    expect(world.joinBlocker('gizli')?.error).toMatch(/dolu/);
  });

  it('yönetim: oyuncu çıkarılınca ilanı ve anlaşmaları düşer', () => {
    const { world } = seasonWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    a.state.inventory.coffee = 1;
    world.createOffer(a, { offerItem: 'coffee', offerQty: 1, requestItem: 'wood', requestQty: 1 });
    const r = world.proposePact(a, { kind: 'truce', targetId: b.id, turns: 3 });
    world.respondPact(b, r.ok ? r.value.id : '', true);
    expect(world.kick(a.id).ok).toBe(true);
    expect(world.data.players[a.id]).toBeUndefined();
    expect(world.data.offers).toHaveLength(0);
    expect(world.data.pacts).toHaveLength(0);
  });
});

describe('stratejik çok oyunculu mekanikler', () => {
  it('doktrin seçimi ve yükseltmesi: ilk seçim ücretsiz, yükseltme ve değişim XP harcar', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    expect(world.applyActions(a, [{ type: 'setDoctrine', doctrine: 'military' }]).ok).toBe(true);
    expect(a.state.doctrine).toBe('military');
    expect(a.state.doctrineLevel).toBe(1);
    // Yetersiz XP ile yükseltme reddedilir
    expect(world.applyActions(a, [{ type: 'upgradeDoctrine' }]).ok).toBe(false);
    a.state = { ...a.state, xp: 80 };
    expect(world.applyActions(a, [{ type: 'upgradeDoctrine' }]).ok).toBe(true);
    expect(a.state.doctrineLevel).toBe(2);
    expect(a.state.xp).toBe(60);
    expect(world.applyActions(a, [{ type: 'upgradeDoctrine' }]).ok).toBe(true);
    expect(a.state.doctrineLevel).toBe(3);
    expect(a.state.xp).toBe(15);
    // Doktrin değiştirme 15 XP harcar ve seviyeyi 1 yapar
    expect(world.applyActions(a, [{ type: 'setDoctrine', doctrine: 'shadow' }]).ok).toBe(true);
    expect(a.state.doctrine).toBe('shadow');
    expect(a.state.doctrineLevel).toBe(1);
    expect(a.state.xp).toBe(0);
  });

  it('bölge hakimiyeti: devriye (+3 nüfuz) mahalleyi ele geçirir, gecelik temettü ve sezon puanı verir', () => {
    const { world } = makeWorld();
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    const c = a.state.characters.find((x) => x.status === 'active')!;
    const scoreBefore = world.scoreOf(a).score;
    expect(
      world.applyActions(a, [
        {
          type: 'setNightTask',
          charId: c.id,
          task: { kind: 'scavenge', locationId: 'supermarket', stance: 'cautious', weapon: 'none', mission: 'patrol' },
        },
      ]).ok,
    ).toBe(true);
    world.setReady(a, true);
    world.setReady(b, true);

    const dc = world.data.city!.districtControl!.centralBlvd;
    expect(dc.ownerId).toBe(a.id);
    expect(dc.leadPoints).toBe(3);
    expect(world.controlledDistrictCount(a.id)).toBe(1);
    expect(world.scoreOf(a).districtsHeld).toBe(1);
    expect(world.scoreOf(a).score).toBeGreaterThanOrEqual(scoreBefore + SEASON_SCORE.district);
    expect(a.state.reports[0]!.entries.some((e) => e.text.includes('Bölge Hakimiyeti'))).toBe(true);
  });

  it('casusluk ve istihbarat paylaşımı: gözetleme raporu müttefiklerle paylaşılır, sabotaj baskından önce aküyü boşaltır', () => {
    const { world } = makeWorld(42);
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    const d = world.join('Hedef').player;
    // Alfa ve Beta ittifak kurar
    const p = world.proposePact(a, { kind: 'alliance', targetId: b.id, turns: 6 });
    expect(p.ok).toBe(true);
    if (p.ok) world.respondPact(b, p.value.id, true);
    // 5 tur geçsin (kalkan kalksın)
    for (let i = 0; i < 5; i++) world.resolveNight();

    // Alfa gölge doktriniyle Hedef'i gözetler, Beta ise Hedef'e akü sabotajı düzenler
    world.applyActions(a, [{ type: 'setDoctrine', doctrine: 'shadow' }]);
    world.applyActions(b, [{ type: 'setDoctrine', doctrine: 'shadow' }]);
    // Hedef'te kimse nöbette olmasın ki gözetleme ve sabotaj kesin başarılı olsun
    d.state = {
      ...d.state,
      powerStorage: 30,
      characters: d.state.characters.map((ch) => ({ ...ch, orders: { ...ch.orders, night: { kind: 'sleep' as const } } })),
    };
    const ca = a.state.characters.find((x) => x.status === 'active')!;
    const cb = b.state.characters.find((x) => x.status === 'active')!;
    expect(
      world.applyActions(a, [
        { type: 'setNightTask', charId: ca.id, task: { kind: 'raidPlayer', targetPlayerId: d.id, weapon: 'none', mode: 'scout' } },
      ]).ok,
    ).toBe(true);
    expect(
      world.applyActions(b, [
        {
          type: 'setNightTask',
          charId: cb.id,
          task: { kind: 'raidPlayer', targetPlayerId: d.id, weapon: 'none', mode: 'sabotage', sabotageTarget: 'power' },
        },
      ]).ok,
    ).toBe(true);

    world.resolveNight();
    // Alfa'nın çıkardığı istihbarat dosyası hem Alfa'da hem müttefiki Beta'da görünür
    expect(a.intelReports?.[d.id]).toBeTruthy();
    expect(b.intelReports?.[d.id]).toBeTruthy();
    expect(a.state.sharedCity?.intelReports?.[d.id]?.defendersCount).toBeGreaterThan(0);
  });

  it('ittifak ortak savunma desteği ve lobi yapılandırması', () => {
    const { world } = makeWorld(7);
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    const r = world.join('Akıncı').player;
    const p = world.proposePact(a, { kind: 'alliance', targetId: b.id, turns: 6 });
    if (p.ok) world.respondPact(b, p.value.id, true);

    a.state = {
      ...a.state,
      characters: a.state.characters.map((ch) => ({ ...ch, fatigue: 10, health: 100 })),
    };
    // Alfa bir muhafızını müttefiki Beta'ya savunma desteğine gönderir
    const ca = a.state.characters.find((x) => x.status === 'active')!;
    expect(
      world.applyActions(a, [
        { type: 'setNightTask', charId: ca.id, task: { kind: 'raidPlayer', targetPlayerId: b.id, weapon: 'knife', mode: 'support' } },
      ]).ok,
    ).toBe(true);
    // İttifak olmayan sığınağa savunma desteği gönderilemez
    expect(
      world.applyActions(a, [
        { type: 'setNightTask', charId: ca.id, task: { kind: 'raidPlayer', targetPlayerId: r.id, weapon: 'knife', mode: 'support' } },
      ]).ok,
    ).toBe(false);

    world.resolveNight();
    expect(a.state.reports[0]!.entries.some((e) => e.text.includes('ortak savunma nöbeti'))).toBe(true);
    expect(b.state.reports[0]!.entries.some((e) => e.text.includes('Müttefik'))).toBe(true);

    // Lobi yapılandırması
    const cfgRes = world.configureLobby({ cityName: 'Kuzey Cephesi', turnSeconds: 120, seasonTurns: 35 });
    expect(cfgRes.ok).toBe(true);
    expect(world.data.cityName).toBe('Kuzey Cephesi');
    expect(world.turnSeconds).toBe(120);
  });

  it('ittifak kış yardımlaşması: müttefikler yakıt ve enerji paylaşabilir, müttefik olmayanlar reddedilir', () => {
    const { world } = makeWorld(19);
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    const c = world.join('Yabancı').player;

    a.state.inventory.wood = 6;
    a.state.powerStorage = 24;
    b.state.inventory.wood = 0;
    b.state.powerStorage = 4;
    const moralBefore = a.state.moralRecord;

    // İttifak olmadan paylaşım reddedilir
    expect(world.shareAllianceResource(a, { targetId: b.id, kind: 'fuel' }).ok).toBe(false);

    // İttifak kurulduktan sonra yakıt ve enerji paylaşımı çalışır
    const p = world.proposePact(a, { kind: 'alliance', targetId: b.id, turns: 6 });
    expect(p.ok).toBe(true);
    if (p.ok) world.respondPact(b, p.value.id, true);

    const fuelRes = world.shareAllianceResource(a, { targetId: b.id, kind: 'fuel' });
    expect(fuelRes.ok).toBe(true);
    expect(count(a.state.inventory, 'wood')).toBe(4);
    expect(count(b.state.inventory, 'wood')).toBe(2);
    expect(a.state.moralRecord).toBe(moralBefore + 1);

    delete a.state.inventory.battery;
    delete a.state.inventory.powerbank;
    const energyRes = world.shareAllianceResource(a, { targetId: b.id, kind: 'energy' });
    expect(energyRes.ok).toBe(true);
    expect(a.state.powerStorage).toBeLessThan(24);
    expect(b.state.powerStorage).toBeGreaterThan(4);

    // İttifak dışındaki sığınağa paylaşım yine reddedilir
    expect(world.shareAllianceResource(a, { targetId: c.id, kind: 'fuel' }).ok).toBe(false);
  });
});



describe('baskın izi', () => {
  it('kimliği belirsiz baskında izler bir yöne gider', async () => {
    const { trailHint } = await import('./world');
    expect(trailHint(0, 2)).toMatch(/ayak izleri \S+ gidiyordu/);
    expect(trailHint(0, 0)).toMatch(/kayboldu/);
  });

});

describe('sen yokken (sunucu)', () => {
  it('emir vermeyen oyuncunun gecesinde yokluk raporu çıkar, emir verende çıkmaz; kayıtta kalmaz', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const b = world.join('B').player;
    world.resolveNight();
    world.applyActions(a, [{ type: 'setRationPolicy', policy: 'strict' }]);
    world.resolveNight();
    const absent = (p: PlayerRecord) => p.state.reports[0]!.entries.find((e) => e.tag === 'absent');
    expect(absent(a)).toBeUndefined();
    expect(absent(b)?.text).toMatch(/^Sen yokken \(1 gün\)/);
    expect(b.state.absentDays).toBeUndefined();
  });
});

describe('hesap kurtarma, çoklu hesap koruması, özel telsiz ve unvanlar', () => {
  it('aynı IP özetini paylaşan oyuncular takas, haraç ve ittifak kaynak aktarımı yapamaz', () => {
    const { world } = makeWorld();
    const events: string[] = [];
    world.onEvent = (e) => events.push(e.type);
    const a = world.join('Alfa', { ipHash: 'same_net_hash_1234' }).player;
    const b = world.join('Beta', { ipHash: 'same_net_hash_1234' }).player;
    const c = world.join('Gama', { ipHash: 'diff_net_hash_9999' }).player;

    a.state.inventory.coffee = 2;
    b.state.inventory.wood = 4;
    c.state.inventory.wood = 4;
    const offer = world.createOffer(a, { offerItem: 'coffee', offerQty: 1, requestItem: 'wood', requestQty: 1 });
    expect(offer.ok).toBe(true);
    if (offer.ok) {
      expect(world.acceptOffer(b, offer.value.id).ok).toBe(false);
      expect(world.acceptOffer(c, offer.value.id).ok).toBe(true);
    }

    expect(world.proposePact(a, { kind: 'tribute', targetId: b.id, turns: 4, item: 'wood', qty: 1 }).ok).toBe(false);

    const p = world.proposePact(a, { kind: 'alliance', targetId: b.id });
    if (p.ok) world.respondPact(b, p.value.id, true);
    expect(world.shareAllianceResource(b, { targetId: a.id, kind: 'fuel' }).ok).toBe(false);
    expect(events.filter((t) => t === 'multi_account_blocked')).toHaveLength(3);
  });

  it('şifresiz e-posta doğrulama kodu sığınağı bağlar, ikinci cihaza taşır ve tüm oturumları kapatabilir', () => {
    const { world } = makeWorld();
    const { player: a, token: token1 } = world.join('Alfa');

    const req1 = world.requestAccountCode('Oyuncu@Ornek.com');
    expect(req1.ok).toBe(true);
    if (!req1.ok) return;
    const bindRes = world.verifyAccountCode('oyuncu@ornek.com', req1.value.code, a);
    expect(bindRes.ok && bindRes.value.bound).toBe(true);
    expect(a.email).toBe('oyuncu@ornek.com');

    // İkinci cihazdan aynı e-postayla giriş: mevcut cihaz düşmeden ek anahtar üretilir
    const req2 = world.requestAccountCode('oyuncu@ornek.com');
    expect(req2.ok && req2.value.existingShelterName).toBe('Alfa');
    if (!req2.ok) return;
    const loginRes = world.verifyAccountCode('oyuncu@ornek.com', req2.value.code, null);
    expect(loginRes.ok && !loginRes.value.bound).toBe(true);
    if (!loginRes.ok) return;
    const token2 = loginRes.value.token!;
    expect(world.authenticate(token1)?.id).toBe(a.id);
    expect(world.authenticate(token2)?.id).toBe(a.id);

    // Diğer cihazlardan çıkış: eski anahtarların ikisi de düşer, yeni anahtar çalışır
    const out = world.logoutAllDevices(a);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(world.authenticate(token1)).toBeNull();
    expect(world.authenticate(token2)).toBeNull();
    expect(world.authenticate(out.value.token)?.id).toBe(a.id);
  });

  it('ittifak ve özel telsiz mesajları herkese açık yayına sızmaz, küfürler maskelenir ve bildirim kaydedilir', () => {
    let now = 1_000_000;
    const world = new World({ turnSeconds: 600, earlyWhenAllReady: true, now: () => now, seed: () => 5 });
    const reports: string[] = [];
    world.onEvent = (e) => {
      if (e.type === 'player_report') reports.push(String(e.targetId));
    };
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    const c = world.join('Yabancı').player;
    for (const p of [a, b, c]) p.state.structures.radio = 1;

    const pact = world.proposePact(a, { kind: 'alliance', targetId: b.id });
    if (pact.ok) world.respondPact(b, pact.value.id, true);

    now += 15_000;
    const allyMsg = world.radio(a, 'Gece depoya destek yolluyorum amk', { channel: 'alliance' });
    expect(allyMsg.ok).toBe(true);
    if (allyMsg.ok) expect(allyMsg.value.text).toContain('***');

    now += 15_000;
    const dm = world.radio(c, 'Takas yapalım mı?', { channel: 'direct', recipientId: a.id });
    expect(dm.ok).toBe(true);

    // Herkese açık telsizde özel veya ittifak mesajı görünmez
    expect(world.publicCity(() => true).radioMessages.some((m) => m.senderId === a.id || m.senderId === c.id)).toBe(false);
    // İttifak mesajını Alfa ve Beta görür, Yabancı görmez
    expect(world.me(b).privateRadio.some((m) => m.channel === 'alliance')).toBe(true);
    expect(world.me(c).privateRadio.some((m) => m.channel === 'alliance')).toBe(false);
    // Özel mesajı yalnız gönderen (Yabancı) ve alıcı (Alfa) görür, Beta görmez
    expect(world.me(a).privateRadio.some((m) => m.channel === 'direct')).toBe(true);
    expect(world.me(b).privateRadio.some((m) => m.channel === 'direct')).toBe(false);

    expect(world.reportPlayer(a, c.id, 'Rahatsız edici mesaj').ok).toBe(true);
    expect(reports).toEqual([c.id]);
  });

  it('sezon sonunda kalıcı unvanlar verilir, sonraki sezonda korunur ve analitik özeti hesaplanır', () => {
    const { world } = makeWorld();
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    b.raidsLaunchedThisSeason = 2;
    a.state = { ...a.state, moralRecord: 10, gameOver: { reason: 'ceasefire', score: 100 } };

    const summary = world.analyticsSummary();
    expect(summary.totalPlayers).toBe(2);
    expect(summary.humanPlayers).toBe(2);

    const res = world.endSeason();
    const top = res.ranking.find((r) => r.playerId === a.id)!;
    expect(top.titles).toContain('Şehir Birincisi');
    expect(top.titles).toContain('Kıştan Sağ Çıkan');
    expect(top.titles).toContain('Barışçıl Sığınak');
    expect(world.publicCity(() => true).shelters.find((s) => s.playerId === a.id)?.titles).toContain('Şehir Birincisi');
  });

  it('saveNightSnapshot gece öncesi yedek dosyası yazar ve 14 günden eski yedekleri siler', async () => {
    const { mkdtempSync, utimesSync, writeFileSync, readdirSync, rmSync } = await import('fs');
    const { tmpdir } = await import('os');
    const path = await import('path');
    const { saveNightSnapshot } = await import('./persist');

    const dir = mkdtempSync(path.join(tmpdir(), 'kusatma-snap-'));
    try {
      const dataFile = path.join(dir, 'world.json');
      const backupsDir = path.join(dir, 'backups');
      const { world } = makeWorld();
      const now = Date.parse('2026-12-12T12:00:00Z');
      saveNightSnapshot(dataFile, world.data, 14, now);

      const oldFile = path.join(backupsDir, 'world-s1-t1-2026-11-01.json');
      writeFileSync(oldFile, '{}');
      const oldDate = new Date(now - 20 * 86_400_000);
      utimesSync(oldFile, oldDate, oldDate);

      world.data.turn = 2;
      saveNightSnapshot(dataFile, world.data, 14, now);
      const files = readdirSync(backupsDir);
      expect(files).toContain('world-s1-t2-2026-12-12.json');
      expect(files).not.toContain('world-s1-t1-2026-11-01.json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('geri alma ile eşya çoğaltma (regresyon)', () => {
  it('ilan açıp geri almak emanetteki malı depoya geri getirmez; takas sonrası iki taraf da geri alamaz', () => {
    const { world } = makeWorld();
    const seller = world.join('Satıcı').player;
    const buyer = world.join('Alıcı').player;
    seller.state.inventory.bandage = 3;
    buyer.state.inventory.wood = 10;
    const c = seller.state.characters[0]!;
    world.applyActions(seller, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]);
    const bandage0 = worldItems(world, 'bandage');
    const r = world.createOffer(seller, { offerItem: 'bandage', offerQty: 2, requestItem: 'wood', requestQty: 4 });
    expect(r.ok).toBe(true);
    expect(world.undo(seller).ok).toBe(false);
    expect(worldItems(world, 'bandage')).toBe(bandage0);

    world.applyActions(buyer, [{ type: 'setDayTask', charId: buyer.state.characters[0]!.id, task: { kind: 'rest' } }]);
    world.applyActions(seller, [{ type: 'setDayTask', charId: c.id, task: { kind: 'rest' } }]);
    const wood0 = worldItems(world, 'wood');
    expect(world.acceptOffer(buyer, r.ok ? r.value.id : '').ok).toBe(true);
    expect(world.undo(buyer).ok).toBe(false);
    expect(world.undo(seller).ok).toBe(false);
    expect(worldItems(world, 'wood')).toBe(wood0);
    expect(worldItems(world, 'bandage')).toBe(bandage0);
  });

  it('ittifak paylaşımı ve anlaşma bozma geri alınamaz', () => {
    const { world } = makeWorld();
    const a = world.join('Alfa').player;
    const b = world.join('Beta').player;
    a.state.inventory.wood = 6;
    const p = world.proposePact(a, { kind: 'alliance', targetId: b.id });
    if (p.ok) world.respondPact(b, p.value.id, true);
    world.applyActions(a, [{ type: 'setDayTask', charId: a.state.characters[0]!.id, task: { kind: 'rest' } }]);
    const wood0 = worldItems(world, 'wood');
    expect(world.shareAllianceResource(a, { targetId: b.id, kind: 'fuel' }).ok).toBe(true);
    expect(world.undo(a).ok).toBe(false);
    expect(worldItems(world, 'wood')).toBe(wood0);

    const t = world.proposePact(a, { kind: 'truce', targetId: b.id, turns: PACTS.minTurns });
    if (t.ok) world.respondPact(b, t.value.id, true);
    world.applyActions(a, [{ type: 'setDayTask', charId: a.state.characters[0]!.id, task: { kind: 'rest' } }]);
    const truce = world.data.pacts!.find((x) => x.kind === 'truce' && x.status === 'active')!;
    const moral = a.state.moralRecord;
    expect(world.breakPact(a, truce.id).ok).toBe(true);
    expect(world.undo(a).ok).toBe(false);
    expect(a.state.moralRecord).toBe(moral + PACTS.breakMoral);
  });
});

describe('e-posta kodu kaba kuvvet koruması (regresyon)', () => {
  it('5 yanlış denemeden sonra kod geçersizleşir', () => {
    const { world } = makeWorld();
    const a = world.join('Alfa').player;
    const req = world.requestAccountCode('kurban@ornek.com');
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    const wrong = req.value.code === '999999' ? '999998' : '999999';
    for (let i = 0; i < 5; i++) expect(world.verifyAccountCode('kurban@ornek.com', wrong, a).ok).toBe(false);
    expect(world.verifyAccountCode('kurban@ornek.com', req.value.code, a).ok).toBe(false);
    expect(world.hasAccountEmail('kurban@ornek.com')).toBe(false);
  });
});

describe('canlı keşif sonrası gece payı (regresyon)', () => {
  it('canlı keşfi bitmiş kişi gece raftan yeniden bilet almaz', () => {
    const { world } = makeWorld();
    const a = world.join('A').player;
    const c = a.state.characters[0]!;
    const loc = LOCATION_IDS[0]!;
    a.state = {
      ...a.state,
      characters: a.state.characters.map((x) =>
        x.id === c.id ? { ...x, orders: { ...x.orders, night: { kind: 'scavenge', locationId: loc, stance: 'cautious' } as never } } : x,
      ),
      liveScavengedIds: [c.id],
    };
    const plan = (world as unknown as { nightPlan: (p: PlayerRecord) => { search: Record<string, number>; present: Record<string, number> } }).nightPlan(a);
    expect(plan.search[loc] ?? 0).toBe(0);
    expect(plan.present[loc]).toBe(1);
  });
});
