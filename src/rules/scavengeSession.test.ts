import { describe, expect, it } from 'vitest';
import { Rng } from './rng';
import {
  applyAction,
  applyScavengeAction,
  bagCount,
  collectRemainingStock,
  createScavengeSession,
  doorVisitorForDay,
  joinScavengeSession,
  newGame,
  projectScavengeView,
  type ItemId,
} from './index';

describe('scavengeSession — This War of Mine oda oda canlı keşif ve PvP', () => {
  it('oda arama, dinleme, kilit açma ve sınırlı sırt çantası transferini doğru çalıştırır', () => {
    const rng = new Rng(42);
    const state = newGame(42);
    const char = {
      ...state.characters[0]!,
      equipment: { ...state.characters[0]!.equipment, tool: 'lockpick' as const },
    };

    const session = createScavengeSession(
      1,
      'apartment',
      { wood: 4, parts: 3, canned: 2, meds: 1 },
      rng,
      1000,
    );
    const actor = joinScavengeSession(session, {
      playerId: 'p1',
      playerName: 'Sığınak A',
      state,
      char,
      weapon: 'knife',
      hasAmmo: false,
      stance: 'cautious',
      bot: false,
      now: 1000,
    });
    actor.maxSlots = 3;

    // Giriş odasını ara
    const searchRes = applyScavengeAction(session, 'p1', { type: 'search', roomId: 'entry' }, rng, 2000);
    expect(searchRes.ok).toBe(true);
    expect(actor.searchedRooms).toContain('entry');

    // Komşu odaya geçmeden önce kapıyı dinle
    const nextRoomId = session.rooms.entry!.links[0]!;
    const listenRes = applyScavengeAction(session, 'p1', { type: 'listen', roomId: nextRoomId }, rng, 3000);
    expect(listenRes.ok).toBe(true);
    expect(actor.listenedRooms).toContain(nextRoomId);

    // Engel varsa aletle aç, sonra gir
    const nextRoom = session.rooms[nextRoomId]!;
    if (!nextRoom.obstacleCleared) {
      const unlockRes = applyScavengeAction(
        session,
        'p1',
        { type: 'unlock', roomId: nextRoomId, method: 'tool' },
        rng,
        4000,
      );
      expect(unlockRes.ok).toBe(true);
      expect(nextRoom.obstacleCleared).toBe(true);
    }

    const moveRes = applyScavengeAction(session, 'p1', { type: 'move', roomId: nextRoomId }, rng, 5000);
    expect(moveRes.ok).toBe(true);
    expect(actor.roomId).toBe(nextRoomId);

    // Odayı ara ve eşya al (çanta kapasitesini aşmadan)
    applyScavengeAction(session, 'p1', { type: 'search', roomId: nextRoomId }, rng, 6000);
    const itemsInRoom = Object.entries(nextRoom.stock).filter(([, q]) => (q ?? 0) > 0);
    if (itemsInRoom.length > 0) {
      const [item] = itemsInRoom[0]!;
      const takeRes = applyScavengeAction(
        session,
        'p1',
        { type: 'take', roomId: nextRoomId, item: item as ItemId, qty: 10 },
        rng,
        7000,
      );
      expect(takeRes.ok).toBe(true);
      expect(bagCount(actor.backpack)).toBeLessThanOrEqual(actor.maxSlots);

      // Eşya bırakınca odanın stoğuna geri döner
      const beforeRoomStock = collectRemainingStock(session);
      const dropRes = applyScavengeAction(
        session,
        'p1',
        { type: 'drop', roomId: nextRoomId, item: item as ItemId, qty: 1 },
        rng,
        8000,
      );
      expect(dropRes.ok).toBe(true);
      const afterRoomStock = collectRemainingStock(session);
      expect(afterRoomStock[item as ItemId] ?? 0).toBe((beforeRoomStock[item as ItemId] ?? 0) + 1);
    }
  });

  it('aynı odaya giren iki oyuncu arasında canlı karşılaşma ve çanta ganimeti tetikler', () => {
    const rng = new Rng(99);
    const state1 = newGame(101);
    const state2 = newGame(202);
    const session = createScavengeSession(3, 'hospital', { meds: 3, bandage: 3, parts: 4 }, rng, 1000);
    const targetRoom = session.rooms.hall!;
    targetRoom.obstacleCleared = true;

    const p1 = joinScavengeSession(session, {
      playerId: 'p1',
      playerName: 'Kuzey Sığınağı',
      state: state1,
      char: state1.characters[0]!,
      weapon: 'rifle',
      hasAmmo: true,
      stance: 'aggressive',
      bot: false,
      now: 1000,
    });
    p1.power = 32;
    p1.backpack = { wood: 1 };

    const p2 = joinScavengeSession(session, {
      playerId: 'p2',
      playerName: 'Güney Sığınağı',
      state: state2,
      char: state2.characters[1]!,
      weapon: 'none',
      hasAmmo: false,
      stance: 'cautious',
      bot: false,
      now: 1000,
    });
    p2.roomId = targetRoom.id;
    p2.visitedRooms.push(targetRoom.id);
    p2.power = 8;
    p2.backpack = { meds: 2, canned: 1 };

    // P1 henüz girişteyken binada başka biri olduğunu hisseder
    const preView = projectScavengeView(session, 'p1', 2000);
    expect(preView?.othersPresent).toBe(true);

    // P1, P2'nin olduğu odaya girer -> canlı karşılaşma açılır
    const moveRes = applyScavengeAction(session, 'p1', { type: 'move', roomId: targetRoom.id }, rng, 3000);
    expect(moveRes.ok).toBe(true);
    expect(session.encounters.length).toBe(1);

    const encId = session.encounters[0]!.id;
    const view1 = projectScavengeView(session, 'p1', 3500);
    expect(view1?.activeEncounter?.id).toBe(encId);

    // P1 saldırır, P2 ateşkes/paylaşım seçer -> P1 pusuyla kazanır ve P2'nin çantasından ganimet çalar
    applyScavengeAction(session, 'p1', { type: 'encounterChoice', encounterId: encId, tactic: 'attack' }, rng, 4000);
    applyScavengeAction(session, 'p2', { type: 'encounterChoice', encounterId: encId, tactic: 'share' }, rng, 4500);

    expect(session.encounters[0]!.resolved).toBe(true);
    expect(bagCount(p1.backpack)).toBeGreaterThan(1);
    expect(bagCount(p2.backpack)).toBeLessThan(3);
  });

  it('syncPose ile sürekli 2D konum günceller, gölgede saklanınca zorunlu karşılaşmayı engeller ve pusu saldırısı uygular', () => {
    const rng = new Rng(314);
    const state1 = newGame(314);
    const state2 = newGame(628);
    const session = createScavengeSession(2, 'supermarket', { canned: 4, parts: 3, meds: 2 }, rng, 1000);
    const hall = session.rooms.hall!;
    hall.obstacleCleared = true;
    hall.npc = {
      kind: 'bandit',
      name: 'Silahlı Yağmacı',
      hostile: true,
      power: 16,
      hp: 60,
      maxHp: 60,
      defeated: false,
    };

    const p1 = joinScavengeSession(session, {
      playerId: 'p1',
      playerName: 'Gölge Ekibi',
      state: state1,
      char: state1.characters[0]!,
      weapon: 'knife',
      hasAmmo: false,
      stance: 'cautious',
      bot: false,
      now: 1000,
    });
    const p2 = joinScavengeSession(session, {
      playerId: 'p2',
      playerName: 'Rakip Ekip',
      state: state2,
      char: state2.characters[0]!,
      weapon: 'none',
      hasAmmo: false,
      stance: 'cautious',
      bot: false,
      now: 1000,
    });
    p2.roomId = 'hall';
    p2.posX = 900;
    p2.posY = 375;
    p2.visitedRooms.push('hall');

    // Gölgede gizli olarak hall odasına geçiş -> karşılaşma tetiklenmemeli
    const stealthPose = applyScavengeAction(
      session,
      'p1',
      {
        type: 'syncPose',
        roomId: 'hall',
        posX: 675,
        posY: 375,
        facingLeft: false,
        posture: 'hidden',
        hidden: true,
        noise: 'none',
      },
      rng,
      2000,
    );
    expect(stealthPose.ok).toBe(true);
    expect(p1.roomId).toBe('hall');
    expect(p1.hidden).toBe(true);
    expect(session.encounters.length).toBe(0);

    // Gölgeden rakip görünümde gizli oyuncu görünmez ve koordinatı sızmaz
    const p2View = projectScavengeView(session, 'p2', 2100);
    const seenP1 = p2View?.otherActors.find((a) => a.playerId === 'p1');
    expect(seenP1?.visible).toBe(false);
    expect(seenP1?.posX).toBeUndefined();

    // Pusu saldırısı ile NPC'ye yüksek hasar vur
    const strike1 = applyScavengeAction(
      session,
      'p1',
      { type: 'strikeNpc', roomId: 'hall', ambush: true },
      rng,
      2500,
    );
    expect(strike1.ok).toBe(true);
    expect(hall.npc?.hp).toBeLessThan(60);
    expect(p1.hidden).toBe(false);

    // NPC karşı saldırısı hasar verir
    const hpBefore = p1.health;
    const hitRes = applyScavengeAction(
      session,
      'p1',
      { type: 'npcHitPlayer', roomId: 'hall', damage: 14 },
      rng,
      2800,
    );
    expect(hitRes.ok).toBe(true);
    expect(p1.health).toBeLessThan(hpBefore);

    // Gerekirse birkaç darbeyle NPC etkisiz hale getirilir
    for (let i = 0; i < 6 && hall.npc && !hall.npc.defeated; i++) {
      applyScavengeAction(session, 'p1', { type: 'strikeNpc', roomId: 'hall', ambush: false }, rng, 3000 + i * 400);
    }
    expect(hall.npc?.defeated).toBe(true);
    expect(hall.npc?.hp).toBe(0);
  });
});

describe('doorVisitors ve trauma consoling — This War of Mine sığınak yaşamı', () => {
  it('kapı ziyaretçisi belirler ve seçimi envanter/moral üzerinde uygular', () => {
    let state = newGame(12345);
    let visitor = null;
    for (let day = 2; day <= 15; day++) {
      state = { ...state, day };
      visitor = doorVisitorForDay(state);
      if (visitor) break;
    }
    expect(visitor).not.toBeNull();

    const fallbackChoice = visitor!.choices[visitor!.choices.length - 1]!;
    const res = applyAction(state, {
      type: 'resolveDoorVisitor',
      choiceId: fallbackChoice.id,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.doorVisitorResolvedDay).toBe(state.day);
      expect(doorVisitorForDay(res.state)).toBeNull();
    }
  });

  it('üzgün veya travmalı ekip arkadaşını teselli ederek moralini yükseltir', () => {
    const base = newGame(777);
    const [helper, target] = base.characters;
    expect(helper).toBeDefined();
    expect(target).toBeDefined();

    const sadState = {
      ...base,
      characters: base.characters.map((c) =>
        c.id === target!.id
          ? { ...c, morale: 32, traumaNote: 'Gece duyulan çığlıklar aklımdan çıkmıyor.' }
          : c,
      ),
    };

    const res = applyAction(sadState, {
      type: 'consoleCharacter',
      helperId: helper!.id,
      targetId: target!.id,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const updated = res.state.characters.find((c) => c.id === target!.id)!;
      expect(updated.morale).toBeGreaterThan(32);
      expect(updated.traumaNote).toBeUndefined();
      expect(res.state.consoledToday).toContain(target!.id);

      // Aynı gün ikinci kez teselli edilemez
      const again = applyAction(res.state, {
        type: 'consoleCharacter',
        helperId: helper!.id,
        targetId: target!.id,
      });
      expect(again.ok).toBe(false);
    }
  });
});

describe('scavengeSession — regresyonlar', () => {
  const setup = (seed: number) => {
    const rng = new Rng(seed);
    const state1 = newGame(seed);
    const state2 = newGame(seed + 1);
    const session = createScavengeSession(1, 'apartment', { canned: 3, wood: 2 }, rng, 1000);
    for (const r of Object.values(session.rooms)) r.npc = null;
    const join = (id: string, st: typeof state1, stance: 'cautious' | 'aggressive') =>
      joinScavengeSession(session, {
        playerId: id,
        playerName: id,
        state: st,
        char: st.characters[0]!,
        weapon: 'none',
        hasAmmo: false,
        stance,
        bot: false,
        now: 1000,
      });
    return { rng, session, join, state1, state2 };
  };

  it('Gölgelere Çekil ile Silah İndir buluşunca çatışma çıkmaz, çantalar korunur', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { rng, session, join, state1, state2 } = setup(seed);
      const p1 = join('p1', state1, 'cautious');
      const p2 = join('p2', state2, 'cautious');
      p1.backpack = { canned: 2 };
      p2.backpack = { wood: 2 };
      p2.roomId = 'hall';
      p2.visitedRooms.push('hall');
      const hp1 = p1.health;
      const hp2 = p2.health;
      applyScavengeAction(session, 'p1', { type: 'move', roomId: 'hall' }, rng, 2000);
      const enc = session.encounters[0]!;
      applyScavengeAction(session, 'p1', { type: 'encounterChoice', encounterId: enc.id, tactic: 'retreat' }, rng, 2100);
      applyScavengeAction(session, 'p2', { type: 'encounterChoice', encounterId: enc.id, tactic: 'share' }, rng, 2200);
      expect(enc.resolved).toBe(true);
      expect(enc.winnerId ?? null).toBeNull();
      expect(p1.backpack).toEqual({ canned: 2 });
      expect(p2.backpack).toEqual({ wood: 2 });
      expect(p1.health).toBe(hp1);
      expect(p2.health).toBe(hp2);
    }
  });

  it('istemciden gelen geçersiz adet/eşya çoğaltmaz veya NaN üretmez', () => {
    const { rng, session, join, state1 } = setup(7);
    const p1 = join('p1', state1, 'cautious');
    session.rooms.entry!.stock = { canned: 3 };
    applyScavengeAction(session, 'p1', { type: 'search', roomId: 'entry' }, rng, 2000);
    applyScavengeAction(session, 'p1', { type: 'take', roomId: 'entry', item: 'canned', qty: 1.5 }, rng, 2100);
    expect(p1.backpack.canned).toBe(1);
    applyScavengeAction(session, 'p1', { type: 'take', roomId: 'entry', item: 'canned', qty: NaN }, rng, 2200);
    expect(p1.backpack.canned).toBe(2);
    expect(session.rooms.entry!.stock.canned).toBe(1);
    const bad = applyScavengeAction(
      session,
      'p1',
      { type: 'take', roomId: 'entry', item: '__proto__' as ItemId },
      rng,
      2300,
    );
    expect(bad.ok).toBe(false);
    applyScavengeAction(session, 'p1', { type: 'drop', roomId: 'entry', item: 'canned', qty: 0.5 }, rng, 2400);
    expect(p1.backpack.canned).toBe(1);
    expect(session.rooms.entry!.stock.canned).toBe(2);

    session.rooms.entry!.npc = { kind: 'bandit', name: 'x', power: 10, hostile: true, hp: 50, maxHp: 50 };
    applyScavengeAction(session, 'p1', { type: 'npcHitPlayer', roomId: 'entry', damage: NaN }, rng, 2500);
    expect(Number.isFinite(p1.health)).toBe(true);
  });

  it('sivil odasından eşya almak önceki ahlak/moral cezalarını silmez', () => {
    const { rng, session, join, state1 } = setup(9);
    const p1 = join('p1', state1, 'cautious');
    session.rooms.entry!.stock = { canned: 3 };
    session.rooms.entry!.npc = { kind: 'civilian', name: 's', power: 5, hostile: false, hp: 40, maxHp: 40 };
    p1.moralDelta = -6;
    p1.moraleDelta = -20;
    applyScavengeAction(session, 'p1', { type: 'search', roomId: 'entry' }, rng, 2000);
    applyScavengeAction(session, 'p1', { type: 'take', roomId: 'entry', item: 'canned' }, rng, 2100);
    expect(p1.moralDelta).toBe(-6);
    expect(p1.moraleDelta).toBe(-20);
  });

  it('syncPose aynı tohumla deterministik (Math.random kullanılmaz)', () => {
    const run = () => {
      const { rng, session, join, state1 } = setup(11);
      joinScavengeSession(session, {
        playerId: 'bot',
        playerName: 'bot',
        state: state1,
        char: state1.characters[1]!,
        weapon: 'none',
        hasAmmo: false,
        stance: 'cautious',
        bot: true,
        now: 1000,
      });
      join('p1', state1, 'cautious');
      for (let i = 0; i < 30; i++) {
        applyScavengeAction(
          session,
          'p1',
          { type: 'syncPose', roomId: 'entry', posX: 100 + i, posY: 375, facingLeft: false, posture: 'walk', hidden: false },
          rng,
          2000 + i * 300,
        );
      }
      return JSON.stringify(session.actors.bot);
    };
    expect(run()).toBe(run());
  });
});
