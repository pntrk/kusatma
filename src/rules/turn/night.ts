import { DISTRICTS, ITEMS, ITEM_IDS, LOCATIONS, RAID_GRACE_DAYS, TERRITORY } from '../content';
import { planRoute, revealDistrict, territoryRiskFactor } from '../territory';
import { allocateWeapons, carryCapacity, combatPower, computeAbundance, count, hasActiveArchetype, homeDefense, isBroken, raidChance } from '../helpers';
import { clamp, addItem, removeItem } from '../internal';
import { DILEMMA_TEMPLATES, fillChar } from '../dilemmas';
import type { ItemId, PendingDilemma } from '../types';
import type { TurnContext } from './context';

/** 4a. Gece keşfi, ikilemler ve çatışmalar. */
export function scavengePhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, durability, characters, locations, districts, factions, active, xpGain } = ctx;
  let { moralRecord, moralDeltaToday } = ctx;

  // 4. GECE: SİLAH TAHSİSİ, KEŞİF, İKİLEMLER, NÖBET VE BASKIN
  const alloc = allocateWeapons(prevState);
  let triggeredDilemma: PendingDilemma | null = prevState.pendingDilemma;

  const activeEvents = prevState.cityEvents ?? [];
  const hasSniperEvent = activeEvents.some((e) => e.kind === 'sniperCurfew');
  const hasEpidemicEvent = activeEvents.some((e) => e.kind === 'epidemic');

  for (const c of active()) {
    if (c.orders.night.kind !== 'scavenge' || isBroken(c)) continue;
    const task = c.orders.night;
    const locState = locations.find((l) => l.id === task.locationId)!;
    const locDef = LOCATIONS[task.locationId];
    const weaponInfo = alloc.scavengers[c.id] ?? { weapon: 'none' as const, hasAmmo: false };

    if ((weaponInfo.weapon === 'pistol' || weaponInfo.weapon === 'rifle') && weaponInfo.hasAmmo) {
      removeItem(inv, 'ammo', 1);
    }

    // Ekipman dayanıklılığı aşınması
    if (weaponInfo.weapon !== 'none') {
      durability[weaponInfo.weapon] = Math.max(10, (durability[weaponInfo.weapon] ?? 100) - rng.int(6, 12));
    }
    if (c.equipment.tool !== 'none') {
      durability[c.equipment.tool] = Math.max(10, (durability[c.equipment.tool] ?? 100) - rng.int(8, 15));
    }
    if (c.equipment.armor === 'armorVest') {
      durability.armorVest = Math.max(10, (durability.armorVest ?? 100) - rng.int(5, 10));
    }

    const route = planRoute(prevState, task.locationId);
    c.fatigue = clamp(c.fatigue + (task.stance === 'aggressive' ? 28 : 22) + route.fatigue);

    const toolMatchBonus = locDef.recommendedTool && c.equipment.tool === locDef.recommendedTool ? 2 : 0;
    const cap = carryCapacity(c, prevState) + toolMatchBonus;
    const targetLootCount =
      task.stance === 'aggressive' ? Math.min(cap, rng.int(4, cap)) : Math.min(cap, rng.int(2, Math.max(2, cap - 2)));

    const availableIds = (Object.keys(locState.stock) as ItemId[]).filter((id) => (locState.stock[id] ?? 0) > 0);
    const found: Partial<Record<ItemId, number>> = {};
    let carried = 0;

    if (availableIds.length > 0) {
      let guard = 0;
      while (carried < targetLootCount && guard < 40) {
        guard++;
        const pickPool = availableIds.filter((id) => (locState.stock[id] ?? 0) > 0);
        if (pickPool.length === 0) break;
        const item = rng.pick(pickPool);
        locState.stock[item] = (locState.stock[item] ?? 1) - 1;
        addItem(inv, item, 1);
        found[item] = (found[item] ?? 0) + 1;
        carried++;
      }
    }

    if (c.traits.includes('resourceful') && carried > 0 && rng.chance(0.45)) {
      const bonusItem = rng.pick(['wood', 'scrap', 'cloth', 'parts', 'seeds'] as ItemId[]);
      addItem(inv, bonusItem, 1);
      found[bonusItem] = (found[bonusItem] ?? 0) + 1;
      carried++;
    }

    locState.lastSeenAbundance = computeAbundance(locState.id, locState.stock);
    locState.lastVisitDay = day;

    // Etkileşimli ikilem tetikleme
    if (!triggeredDilemma && rng.chance(0.42)) {
      // Önce bu mekânın görülmemiş ikilemleri; hepsi görüldüyse herhangi biri tekrar edebilir.
      const seen = prevState.seenDilemmas ?? [];
      const here = DILEMMA_TEMPLATES.filter((d) => d.locationId === locDef.id && (d.minDay ?? 0) <= day);
      const fresh = here.filter((d) => !seen.includes(d.id));
      const pool = fresh.length > 0 ? fresh : here;
      if (pool.length > 0) {
        const template = rng.pick(pool);
        triggeredDilemma = {
          id: `dil_${day}_${c.id}`,
          day,
          charName: c.name,
          locationId: template.locationId,
          templateId: template.id,
          title: template.title,
          description: fillChar(template.description, c.name),
          choices: template.choices,
        };
      }
    }

    let encounterRisk = locDef.risk;
    if (c.traits.includes('silentStep') || c.archetype === 'student') encounterRisk *= 0.7;
    if (c.equipment.tool === 'flashlight') encounterRisk *= 0.85;
    if (c.archetype === 'journalist') encounterRisk *= 1.15;
    if (hasSniperEvent) encounterRisk *= 1.25;
    if (task.stance === 'aggressive') encounterRisk *= 1.35;
    if (task.stance === 'cautious') encounterRisk *= 0.75;

    // Bölgeyi tutan fraksiyon, çekişme ve sis riski değiştirir
    encounterRisk *= territoryRiskFactor(prevState, task.locationId);

    if (locDef.hostility === 'vulnerable' && carried > 0 && task.stance === 'aggressive') {
      moralRecord -= 2;
      moralDeltaToday -= 2;
      for (const member of active()) {
        const penalty = member.archetype === 'doctor' || member.traits.includes('empathetic') ? 16 : 9;
        member.morale = clamp(member.morale - penalty);
      }
      entries.push({
        tone: 'bad',
        text: `${c.name}, ${locDef.name} sakinlerinin yalvarışlarına rağmen erzakları zorla aldı. Sığınakta ağır bir sessizlik çöktü.`,
      });
    }

    if (rng.chance(encounterRisk)) {
      const armorMitigation = c.equipment.armor === 'armorVest' ? 0.55 : 1;
      if (locDef.hostility === 'safe' || locDef.hostility === 'vulnerable') {
        const dmg = Math.max(3, Math.round(rng.int(6, 12) * armorMitigation));
        c.health = clamp(c.health - dmg);
        if (rng.chance(0.4)) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
        entries.push({
          tone: 'bad',
          text: `${c.name}, ${locDef.name} harabesinde çöken molozlardan sıyrılırken yaralandı.`,
        });
      } else if (task.stance === 'cautious') {
        const escapeChance = c.archetype === 'athlete' ? 0.85 : 0.68;
        if (rng.chance(escapeChance)) {
          entries.push({
            tone: 'neutral',
            text: `${c.name}, ${locDef.name} içinde ayak sesleri duyunca çatışmaya girmeden gölgelere çekildi.`,
          });
        } else {
          const dmg = Math.max(5, Math.round(rng.int(10, 18) * armorMitigation));
          c.health = clamp(c.health - dmg);
          c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
          if (rng.chance(0.35)) c.specialCondition = 'infection';
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${locDef.name} çıkışında pusuya düştü; yaralı halde kaçmayı başardı.`,
          });
        }
      } else {
        const myPower = combatPower(c, weaponInfo.weapon, weaponInfo.hasAmmo, prevState);
        const enemyPower = 2.2 + locDef.risk * 5;
        if (myPower + rng.next() * 1.4 >= enemyPower) {
          const dmg = Math.max(2, Math.round(rng.int(4, 12) * armorMitigation));
          c.health = clamp(c.health - dmg);
          if (locDef.hostility === 'cautious') {
            moralRecord -= 1;
            moralDeltaToday -= 1;
            for (const member of active()) {
              const drop = member.archetype === 'doctor' ? 14 : 6;
              member.morale = clamp(member.morale - drop);
            }
          }
          entries.push({
            tone: 'event',
            text: `${c.name}, ${locDef.name} bölgesindeki silahlı direnişi bastırıp ganimetle döndü.`,
          });
          xpGain(8);
        } else {
          const dmg = Math.max(8, Math.round(rng.int(16, 30) * armorMitigation));
          c.health = clamp(c.health - dmg);
          c.wound = Math.min(2, c.wound + 1) as 0 | 1 | 2;
          if (rng.chance(0.4)) c.specialCondition = 'infection';
          c.morale = clamp(c.morale - 10);
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${locDef.name} çatışmasında ağır darbe aldı ve yaralı halde sığınağa döndü.`,
          });
        }
      }
    }

    // Dönüş yolu: mesafe ve rota riski
    if (route.hops > 0 && rng.chance(route.danger)) {
      const edge = rng.pick(route.edges);
      const foundIds = (Object.keys(found) as ItemId[]).filter((id) => (found[id] ?? 0) > 0);
      if (foundIds.length > 0 && (task.stance === 'cautious' || rng.chance(0.5))) {
        const dropCount = Math.max(1, Math.floor(carried / 3));
        const dropped: Partial<Record<ItemId, number>> = {};
        for (let i = 0; i < dropCount; i++) {
          const pool = foundIds.filter((id) => (found[id] ?? 0) > 0 && count(inv, id) > 0);
          if (pool.length === 0) break;
          const item = rng.pick(pool);
          removeItem(inv, item, 1);
          found[item] = (found[item] ?? 1) - 1;
          dropped[item] = (dropped[item] ?? 0) + 1;
        }
        const droppedText = (Object.entries(dropped) as [ItemId, number][])
          .map(([id, q]) => `${q} ${ITEMS[id].name}`)
          .join(', ');
        entries.push({
          tone: 'bad',
          text: `${c.name} dönüşte ${edge.name} üzerinde takip edildi; kurtulmak için yükün bir kısmını bıraktı: ${droppedText}.`,
        });
      } else {
        const armorMitigation = c.equipment.armor === 'armorVest' ? 0.55 : 1;
        const dmg = Math.max(2, Math.round(rng.int(4, 10) * armorMitigation));
        c.health = clamp(c.health - dmg);
        entries.push({
          tone: 'bad',
          text: edge.boulevard
            ? `${c.name}, ${edge.name} üzerinde keskin nişancı ateşine yakalandı ve sıyrık aldı.`
            : `${c.name}, ${edge.name} üzerinde devriyeye yakalandı; hafif yaralı kurtuldu.`,
        });
      }
    }

    if (carried > 0) {
      const lootSummary = (Object.entries(found) as [ItemId, number][])
        .filter(([, q]) => q > 0)
        .map(([id, q]) => `${q} ${ITEMS[id].name}`)
        .join(', ');
      entries.push(
        lootSummary
          ? { tone: 'good', text: `${c.name}, ${locDef.name} keşfinden şunlarla döndü: ${lootSummary}.` }
          : { tone: 'neutral', text: `${c.name}, ${locDef.name} dönüşünde elleri boş kaldı.` },
      );
      xpGain(6);
    } else {
      entries.push({
        tone: 'neutral',
        text: `${c.name}, ${locDef.name} bölgesini aradı ancak kayda değer bir malzeme bulamadı.`,
      });
    }

    // Sis: ilk ziyaret bölgeyi ve komşu yolları haritaya işler
    const districtId = locDef.district;
    if (districts[districtId].fog !== 'scouted') {
      const newly = revealDistrict(districts, districtId);
      entries.push({
        tone: 'event',
        text:
          newly.length > 0
            ? `${c.name}, ${DISTRICTS[districtId].name} haritasını çıkardı. Yeni yollar açıldı: ${newly.map((d) => DISTRICTS[d].name).join(', ')}.`
            : `${c.name}, ${DISTRICTS[districtId].name} haritasını çıkardı.`,
      });
      xpGain(4);
    }

    // Saldırgan yağma, bölgeyi tutan fraksiyonu kızdırır ve hakimiyetini sarsar
    const controller = districts[districtId].controller;
    if (controller && task.stance === 'aggressive') {
      const f = factions[controller];
      f.reputation = clamp(f.reputation - TERRITORY.aggressiveRepLoss, -100, 100);
      districts[districtId].hold = Math.max(1, districts[districtId].hold - TERRITORY.aggressiveHoldLoss);
    }
  }

  if (hasActiveArchetype({ ...prevState, characters }, 'journalist')) {
    for (const loc of locations) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
  }

  ctx.moralRecord = moralRecord;
  ctx.moralDeltaToday = moralDeltaToday;
  ctx.alloc = alloc;
  ctx.triggeredDilemma = triggeredDilemma;
  ctx.activeEvents = activeEvents;
  ctx.hasSniperEvent = hasSniperEvent;
  ctx.hasEpidemicEvent = hasEpidemicEvent;
}

/** 4b. Uyku ve nöbetin yorgunluğa etkisi. */
export function sleepPhase(ctx: TurnContext): void {
  const { structures, active } = ctx;

  // Uyku ve nöbet yorgunluk etkisi
  const beds = structures.bed ?? 0;
  let bedsUsed = 0;
  for (const c of active()) {
    if (c.orders.night.kind === 'guard') {
      c.fatigue = clamp(c.fatigue + 18);
    } else if (c.orders.night.kind === 'sleep') {
      const gotBed = bedsUsed < beds;
      if (gotBed) bedsUsed++;
      let recovery = gotBed ? 32 : 20;
      if (c.traits.includes('insomniac')) recovery -= 8;
      if (c.archetype === 'retiree') recovery += 4;
      c.fatigue = clamp(c.fatigue - recovery);
      c.health = clamp(c.health + (gotBed ? 5 : 2));
    }
  }
}

/** 4c. NPC yağmacıların sığınağa baskını. */
export function homeRaidPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, structures, characters, xpGain } = ctx;
  const { powerStorage, alloc } = ctx;

  // Ev baskını kontrolü
  const defense = homeDefense({ ...prevState, characters, structures, powerStorage }, alloc);
  const nobodyHome = defense.guards.length + defense.sleepers.length === 0;
  const rChance = raidChance(prevState, nobodyHome);

  if (day > RAID_GRACE_DAYS && rng.chance(rChance)) {
    const raiderMax = 5 + Math.floor(day / 8);
    const raiderPower = rng.int(2, raiderMax) + rng.next();

    for (const g of defense.guards) {
      const d = alloc.defenders[g.id];
      if ((d?.weapon === 'pistol' || d?.weapon === 'rifle') && d.hasAmmo) {
        removeItem(inv, 'ammo', 1);
      }
    }

    if (defense.total >= raiderPower) {
      const alarmBonusText =
        (structures.trapAlarm ?? 0) > 0 ? ' Erken uyarı alarmı saldırganların kimliğini ve izini açığa çıkardı!' : '';
      entries.push({
        tone: 'good',
        text: `Gece sığınağa yaklaşan yağmacılar (${raiderPower.toFixed(1)} güç) ev savunmasıyla (${defense.total.toFixed(1)}) püskürtüldü!${alarmBonusText}`,
      });
      xpGain(8);
    } else {
      const stealable = ITEM_IDS.filter(
        (id) => count(inv, id) > 0 && id !== 'knife' && id !== 'pistol' && id !== 'rifle' && id !== 'armorVest',
      );
      const stolenSummary: string[] = [];
      for (let i = 0; i < 3 && stealable.length > 0; i++) {
        const picked = rng.pick(stealable);
        const qty = Math.max(1, Math.floor(count(inv, picked) * 0.25));
        if (removeItem(inv, picked, qty)) {
          stolenSummary.push(`${qty} ${ITEMS[picked].name}`);
        }
      }
      for (const m of [...defense.guards, ...defense.sleepers]) {
        m.morale = clamp(m.morale - (m.traits.includes('coward') ? 14 : 8));
        if (rng.chance(0.35)) {
          m.health = clamp(m.health - rng.int(6, 14));
          m.wound = Math.max(m.wound, 1) as 0 | 1 | 2;
        }
      }
      entries.push({
        tone: 'bad',
        text:
          stolenSummary.length > 0
            ? `Yağmacılar gece savunmayı aştı! Depodan çalınanlar: ${stolenSummary.join(', ')}.`
            : 'Yağmacılar gece bodruma sızdı ancak depoda kayda değer bir şey bulamadan kaçtı.',
      });
    }
  }
}
