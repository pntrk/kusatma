import { describe, expect, it } from 'vitest';
import { RAID_GRACE_DAYS, SHARED_CITY } from '../src/rules/content';
import { count } from '../src/rules/helpers';
import type { GameState, Inventory, ItemId } from '../src/rules/types';
import { memoryStore } from './persist';
import { World, allotStock } from './world';
import { Rng } from '../src/rules/rng';
import { resolvePvpNightRaid } from '../src/rules/pvp';
import { fighterFromCharacter, homeSnapshot, resolveRaid } from '../src/rules/raid';
import { allocateWeapons } from '../src/rules/helpers';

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
  it('depo ve kesin savunma puanı yayınlanmaz', () => {
    const { world } = makeWorld();
    world.join('A');
    const city = world.publicCity(() => true);
    const json = JSON.stringify(city);
    expect(json).not.toContain('inventory');
    expect(json).not.toContain('stashPreview');
    expect(json).not.toContain('tokenHash');
    expect(city.shelters[0]).not.toHaveProperty('defenseScore');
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
