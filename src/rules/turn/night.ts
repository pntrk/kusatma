import {
  BLUEPRINTS,
  BLUEPRINT_FIND,
  DISTRICTS,
  ITEMS,
  LOCATIONS,
  NIGHT_MISSIONS,
  STRUCTURES,
  TERRITORY,
  WEAPONS,
  CLIMATE,
  NIGHT_SCOPE_RISK,
  SCARCITY,
  SHARED_CITY,
} from '../content';
import { MASTERY, skillRank } from '../mastery';
import { threatModifiers } from '../nightThreat';
import { blueprintsAt } from '../upgrades';
import { pickLoot } from '../loot';
import { exposureChance, formatTemp, outdoorTemp, roomClimate, snowTrailDelta } from '../climate';
import { assignSleepSpots, sleepRecovery, type SleepSpot } from '../sleep';
import { factionName, neighbors, planRoute, revealDistrict, territoryRiskFactor } from '../territory';
import { allocateWeapons, ammoOf, armorMitigationOf, carryCapacity, combatPower, computeAbundance, count, doctrineBonus, hasActiveArchetype, isBroken } from '../helpers';
import { clamp, addItem, removeItem } from '../internal';
import { DILEMMA_TEMPLATES, fillChar } from '../dilemmas';
import {
  SUPPORT_REWARDS,
  hasIntel,
  missionOf,
  offensiveAgainst,
  partnersAt,
  rollRoadEvent,
  supportSides,
  trailChance,
} from '../nightMissions';
import type { Abundance, ItemId, NightEncounterKind, NightMission, PendingDilemma, WeaponChoice } from '../types';
import type { TurnContext } from './context';

/** 4a. Gece görevleri: arama, gözetleme, cepheye destek; ikilemler, çatışmalar, yol olayları ve iz. */
export function scavengePhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, durability, characters, locations, districts, factions, active, xpGain } = ctx;
  let { moralRecord, moralDeltaToday } = ctx;

  // 4. GECE: SİLAH TAHSİSİ, KEŞİF, İKİLEMLER, NÖBET VE BASKIN
  const alloc = allocateWeapons(prevState);
  let triggeredDilemma: PendingDilemma | null = prevState.pendingDilemma;

  const activeEvents = prevState.cityEvents ?? [];
  const hasSniperEvent = activeEvents.some((e) => e.kind === 'sniperCurfew');
  const hasEpidemicEvent = activeEvents.some((e) => e.kind === 'epidemic');
  const pairsAnnounced = new Set<string>();
  const outdoor = outdoorTemp(prevState, day);
  const snowTrail = snowTrailDelta(prevState, day);

  // Yaralı olup gece dışarı çıkan ağrı kesici alır (güç hesabı bunu varsayar).
  const numbed: string[] = [];
  for (const c of active()) {
    const out = c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer';
    if (out && c.wound > 0 && !isBroken(c) && count(inv, 'painkillers') > 0) {
      removeItem(inv, 'painkillers', 1);
      numbed.push(c.name);
    }
  }
  if (numbed.length > 0) {
    entries.push({ tone: 'neutral', text: `${numbed.join(' ve ')} yarasıyla çıkmadan önce ağrı kesici aldı.` });
  }

  for (const c of active()) {
    if (c.orders.night.kind !== 'scavenge' || isBroken(c)) continue;
    const task = c.orders.night;
    const locState = locations.find((l) => l.id === task.locationId)!;
    const locDef = LOCATIONS[task.locationId];
    const districtId = locDef.district;
    const weaponInfo = alloc.scavengers[c.id] ?? { weapon: 'none' as const, hasAmmo: false };

    const route = planRoute(prevState, task.locationId);
    if (route.closed) {
      // Emirler günden güne kalır: yol bu gece karla kapandıysa yarı yoldan döner.
      c.fatigue = clamp(c.fatigue + 8);
      entries.push({
        tone: 'neutral',
        text: `${c.name}, ${locDef.name} yolunu bele kadar karla kapalı buldu ve eli boş döndü.`,
        tag: 'snow',
      });
      continue;
    }

    // Cephe sustuysa destek görevi gözetlemeye döner (emirler günden güne kalır).
    const offensive = offensiveAgainst({ offensives: ctx.offensives, day }, districtId);
    let mission: NightMission = missionOf(task);
    if (mission === 'support' && !offensive) mission = 'scout';
    const stance = mission === 'scout' ? 'cautious' : task.stance;
    const partners = partnersAt(characters, c, task.locationId).filter((p) => !isBroken(p));

    spendAmmo(ctx, weaponInfo.weapon, weaponInfo.hasAmmo);

    // Ekipman dayanıklılığı aşınması
    if (weaponInfo.weapon !== 'none') {
      durability[weaponInfo.weapon] = Math.max(10, (durability[weaponInfo.weapon] ?? 100) - rng.int(6, 12));
    }
    if (c.equipment.tool !== 'none') {
      durability[c.equipment.tool] = Math.max(10, (durability[c.equipment.tool] ?? 100) - rng.int(8, 15));
    }
    if (c.equipment.armor !== 'none') {
      const a = c.equipment.armor;
      durability[a] = Math.max(10, (durability[a] ?? 100) - rng.int(5, 10));
    }

    const baseFatigue =
      mission === 'scout'
        ? NIGHT_MISSIONS.scout.fatigue
        : mission === 'patrol'
          ? NIGHT_MISSIONS.patrol.fatigue
          : mission === 'support'
            ? NIGHT_MISSIONS.support.fatigue
            : stance === 'aggressive'
              ? 28
              : 22;
    c.fatigue = clamp(c.fatigue + baseFatigue + route.fatigue);

    // Ayazda dışarıda geçen gece: palto yoksa donma
    const frost = exposureChance(outdoor, c);
    if (frost > 0 && rng.chance(frost)) {
      c.morale = clamp(c.morale - CLIMATE.exposure.moraleLoss);
      c.health = clamp(c.health - 6);
      if (c.specialCondition === 'none') c.specialCondition = 'frostbite';
      entries.push({
        tone: 'bad',
        text: `${c.name} ${formatTemp(outdoor)} ayazda parmaklarını dondurdu${c.equipment.armor === 'warmCoat' ? ', paltoya rağmen' : '; kalın bir palto bunu önlerdi'}.`,
      });
    }

    if (partners.length > 0) {
      const key = [c.id, ...partners.map((p) => p.id)].sort().join('|');
      if (!pairsAnnounced.has(key)) {
        pairsAnnounced.add(key);
        entries.push({
          tone: 'neutral',
          text: `${[c, ...partners].map((m) => m.name).join(' ve ')}, ${locDef.name} için birlikte yola çıktı; birbirlerini kolladılar.`,
        });
      }
    }

    const intel = mission === 'search' && hasIntel(locState, day);
    const found: Partial<Record<ItemId, number>> = {};
    let carried = 0;

    // Etkileşimli ikilem tetikleme (cephede ikilem yok)
    const dilemmaChance = mission === 'search' ? 0.42 : mission === 'scout' ? NIGHT_MISSIONS.scout.dilemmaChance : 0;
    if (!triggeredDilemma && dilemmaChance > 0 && rng.chance(dilemmaChance)) {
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

    const frontRisk = Math.max(locDef.risk, NIGHT_MISSIONS.support.minRisk);
    let encounterRisk = mission === 'support' ? frontRisk * NIGHT_MISSIONS.support.riskMult : locDef.risk;
    if (c.traits.includes('silentStep') || c.archetype === 'student') encounterRisk *= 0.7;
    if (c.equipment.tool === 'flashlight') encounterRisk *= 0.85;
    if (c.equipment.tool === 'nightScope') encounterRisk *= NIGHT_SCOPE_RISK;
    if (c.archetype === 'journalist') encounterRisk *= 1.15;
    encounterRisk *= MASTERY.scoutRisk[skillRank(c, 'scout')] ?? 1;
    if (hasSniperEvent) encounterRisk *= 1.25;
    if (activeEvents.some((e) => e.kind === 'shelling')) encounterRisk *= SCARCITY.shelling.encounterMult;
    if (stance === 'aggressive') encounterRisk *= 1.35;
    if (stance === 'cautious') encounterRisk *= 0.75;
    if (mission === 'scout') encounterRisk *= NIGHT_MISSIONS.scout.riskMult;
    if (mission === 'patrol') encounterRisk *= NIGHT_MISSIONS.patrol.riskMult;
    const docStealth = doctrineBonus(prevState).stealthBonus;
    if (docStealth > 0) encounterRisk *= Math.max(0.6, 1 - docStealth);
    if (intel) encounterRisk *= NIGHT_MISSIONS.intel.riskMult;
    if (partners.length > 0) encounterRisk *= NIGHT_MISSIONS.pair.riskMult;
    // Ortak şehir: aynı gece aynı mekânda başka sığınaklardan insanlar da var.
    const rivalsHere = Math.min(SHARED_CITY.rivalMax, prevState.sharedCity?.rivalsAt[task.locationId] ?? 0);
    if (mission !== 'support' && rivalsHere > 0) encounterRisk *= 1 + SHARED_CITY.rivalRisk * rivalsHere;

    // Bölgeyi tutan fraksiyon, çekişme ve sis riski değiştirir
    encounterRisk *= territoryRiskFactor(prevState, task.locationId);
    // Kuşatma uzadıkça gece sertleşir; önerilen silahı olmayan daha sık yakalanır.
    const tm = threatModifiers(day, c, weaponInfo.weapon);
    encounterRisk *= tm.risk;
    const log = (kind: NightEncounterKind) => ctx.nightLog.encounters.push({ charId: c.id, locationId: task.locationId, kind });
    const hit = (lo: number, hi: number, min: number, mitigation: number) => {
      if (tm.wound > 0 && rng.chance(tm.wound)) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
      return Math.max(min, Math.round(rng.int(lo, hi) * mitigation * tm.damage));
    };

    const encountered = rng.chance(encounterRisk);

    if (mission === 'search' || mission === 'patrol') {
      const toolMatchBonus = locDef.recommendedTool && c.equipment.tool === locDef.recommendedTool ? 2 : 0;
      const rawCap = carryCapacity(c, prevState) + toolMatchBonus + (intel ? NIGHT_MISSIONS.intel.capBonus : 0);
      const cap =
        mission === 'patrol' ? Math.max(2, Math.floor(rawCap * NIGHT_MISSIONS.patrol.lootShare)) : rawCap;
      // Tehlikeyle karşılaşmayan çantasını doldurup döner; karşılaşan aceleyle eline geçeni alır.
      const hurried =
        stance === 'aggressive' ? Math.min(cap, rng.int(4, cap)) : Math.min(cap, rng.int(2, Math.max(2, cap - 2)));
      const targetLootCount = encountered ? hurried : cap;

      const focus = task.focus ?? 'any';
      while (carried < targetLootCount) {
        const item = pickLoot(rng, locState.stock, focus, intel);
        if (!item) break;
        locState.stock[item] = (locState.stock[item] ?? 1) - 1;
        addItem(inv, item, 1);
        found[item] = (found[item] ?? 0) + 1;
        carried++;
      }

      if (mission === 'search' && c.traits.includes('resourceful') && carried > 0 && rng.chance(0.45)) {
        // Becerikli olan, mekânın kendine has eşyalarından gözden kaçanı bulur.
        // Ortak şehirde gözden kaçan da raftaki stoktan gelir (eşya yoktan var olmaz).
        const pool = prevState.sharedCity
          ? (Object.keys(locDef.stock) as ItemId[]).filter((k) => (locState.stock[k] ?? 0) > 0)
          : (Object.keys(locDef.stock) as ItemId[]);
        if (pool.length > 0) {
          const bonusItem = rng.pick(pool);
          if (prevState.sharedCity) locState.stock[bonusItem] = (locState.stock[bonusItem] ?? 1) - 1;
          addItem(inv, bonusItem, 1);
          found[bonusItem] = (found[bonusItem] ?? 0) + 1;
          carried++;
        }
      }

      if (rivalsHere > 0 && !pairsAnnounced.has(`rivals_${task.locationId}`)) {
        pairsAnnounced.add(`rivals_${task.locationId}`);
        entries.push({
          tone: 'event',
          text: `${locDef.name}: bu gece orada başka bir sığınaktan da insanlar vardı. Raflar paylaşıldı, karanlıkta birbirinizi kolladınız.`,
          tag: 'road',
        });
      }
    }

    if (mission !== 'support') {
      locState.lastSeenAbundance = computeAbundance(locState.id, locState.stock);
      locState.lastVisitDay = day;
    }

    if (mission === 'search' && locDef.hostility === 'vulnerable' && carried > 0 && stance === 'aggressive') {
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

    const partnerPower = Math.min(
      NIGHT_MISSIONS.pair.maxPowerBonus,
      partners.length * NIGHT_MISSIONS.pair.powerPerPartner,
    );
    const escapeBonus = partners.length > 0 ? NIGHT_MISSIONS.pair.escapeBonus : 0;
    let frontLost = false;

    if (encountered) {
      const armorMitigation = armorMitigationOf(c);
      if (mission === 'support') {
        const myPower = combatPower(c, weaponInfo.weapon, weaponInfo.hasAmmo, prevState) + partnerPower;
        const enemyPower = 2.7 + frontRisk * 5 + tm.enemy;
        const attackerName = offensive ? factionName(offensive.attacker) : 'saldırganlar';
        if (myPower + rng.next() * 1.4 >= enemyPower) {
          const dmg = hit(4, 10, 2, armorMitigation);
          c.health = clamp(c.health - dmg);
          log('won');
          entries.push({
            tone: 'event',
            text: `${c.name}, ${DISTRICTS[districtId].name} barikatında ${attackerName} öncü birliğini geri püskürttü.`,
            tag: 'support',
          });
          xpGain(8);
        } else {
          frontLost = true;
          log('lost');
          const dmg = hit(14, 26, 8, armorMitigation);
          c.health = clamp(c.health - dmg);
          c.wound = Math.min(2, c.wound + 1) as 0 | 1 | 2;
          if (c.specialCondition === 'none' && rng.chance(0.3)) c.specialCondition = 'infection';
          c.morale = clamp(c.morale - 8);
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${DISTRICTS[districtId].name} cephesinde ${attackerName} ateşi altında kaldı ve yaralı geri çekildi.`,
            tag: 'support',
          });
        }
      } else if (locDef.hostility === 'safe' || locDef.hostility === 'vulnerable') {
        const dmg = hit(6, 12, 3, armorMitigation);
        log('rubble');
        c.health = clamp(c.health - dmg);
        if (rng.chance(0.4)) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
        entries.push({
          tone: 'bad',
          text: `${c.name}, ${locDef.name} harabesinde çöken molozlardan sıyrılırken yaralandı.`,
        });
      } else if (stance === 'cautious') {
        const escapeChance = (c.archetype === 'athlete' ? 0.85 : 0.68) + escapeBonus - tm.escape;
        if (rng.chance(escapeChance)) {
          log('escaped');
          entries.push({
            tone: 'neutral',
            text: `${c.name}, ${locDef.name} içinde ayak sesleri duyunca çatışmaya girmeden gölgelere çekildi.`,
          });
        } else {
          log('ambushed');
          const dmg = hit(10, 18, 5, armorMitigation);
          c.health = clamp(c.health - dmg);
          c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
          if (c.specialCondition === 'none' && rng.chance(0.35)) c.specialCondition = 'infection';
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${locDef.name} çıkışında pusuya düştü; yaralı halde kaçmayı başardı.`,
          });
        }
      } else {
        const myPower = combatPower(c, weaponInfo.weapon, weaponInfo.hasAmmo, prevState) + partnerPower;
        const enemyPower = 2.2 + locDef.risk * 5 + tm.enemy;
        if (myPower + rng.next() * 1.4 >= enemyPower) {
          const dmg = hit(4, 12, 2, armorMitigation);
          log('won');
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
          log('lost');
          const dmg = hit(16, 30, 8, armorMitigation);
          c.health = clamp(c.health - dmg);
          c.wound = Math.min(2, c.wound + 1) as 0 | 1 | 2;
          if (c.specialCondition === 'none' && rng.chance(0.4)) c.specialCondition = 'infection';
          c.morale = clamp(c.morale - 10);
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${locDef.name} çatışmasında ağır darbe aldı ve yaralı halde sığınağa döndü.`,
          });
        }
      }
    }

    // Yol olayı: geçilen mahallelere ve onları tutan fraksiyonlara göre
    const road = rollRoadEvent({
      rng,
      day,
      c,
      crew: active(),
      inv,
      districts,
      factions,
      route,
      passed: route.districts.slice(1),
    });
    if (road) {
      entries.push(road.entry);
      if (road.moral) {
        moralRecord += road.moral;
        moralDeltaToday += road.moral;
      }
      if (road.helped) ctx.helped += road.helped;
      if (road.trail) ctx.trail += road.trail;
      if (road.xp) xpGain(road.xp);
    }

    // Dönüş yolu: mesafe ve rota riski
    const unarmed = weaponInfo.weapon === 'none';
    const U = NIGHT_MISSIONS.unarmed;
    const returnDanger =
      route.danger * (mission === 'scout' ? NIGHT_MISSIONS.scout.routeDangerMult : 1) * (unarmed ? U.roadMult : 1);
    if (route.hops > 0 && !road?.safeReturn && rng.chance(returnDanger)) {
      const edge = rng.pick(route.edges);
      const foundIds = (Object.keys(found) as ItemId[]).filter((id) => (found[id] ?? 0) > 0);
      if (foundIds.length > 0 && (stance === 'cautious' || rng.chance(0.5))) {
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
        log('followed');
        if (rng.chance(NIGHT_MISSIONS.trail.followed)) ctx.trail += 1;
      } else {
        const armorMitigation = armorMitigationOf(c);
        const dmg = Math.round(hit(4, 10, 2, armorMitigation) * (unarmed ? U.dmgMult : 1));
        log('shot');
        c.health = clamp(c.health - dmg);
        const hurt = unarmed && !edge.boulevard && rng.chance(U.woundChance);
        if (hurt) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
        entries.push({
          tone: 'bad',
          text: edge.boulevard
            ? `${c.name}, ${edge.name} üzerinde keskin nişancı ateşine yakalandı ve sıyrık aldı.`
            : hurt
              ? `${c.name}, ${edge.name} üzerinde devriyeye yakalandı; silahsız olduğu için karşılık veremedi, dövülüp yaralandı.`
              : `${c.name}, ${edge.name} üzerinde devriyeye yakalandı; hafif yaralı kurtuldu.`,
        });
      }
    }

    if (mission === 'search') {
      const cleanFound: Partial<Record<ItemId, number>> = {};
      for (const [id, q] of Object.entries(found) as [ItemId, number][]) {
        if (q > 0) cleanFound[id] = q;
      }
      (ctx.nightLog.scoutLoot ??= []).push({
        charId: c.id,
        locationId: task.locationId,
        mission,
        items: cleanFound,
      });
      if (carried > 0) {
        const lootSummary = (Object.entries(cleanFound) as [ItemId, number][])
          .map(([id, q]) => `${q} ${ITEMS[id].name}`)
          .join(', ');
        const intelNote = intel ? ' Gözcü notları işe yaradı.' : '';
        entries.push(
          lootSummary
            ? {
                tone: 'good',
                text: `${c.name}, ${locDef.name} keşfinden şunlarla döndü: ${lootSummary}.${intelNote}`,
                items: cleanFound,
                itemKind: 'loot',
              }
            : { tone: 'neutral', text: `${c.name}, ${locDef.name} dönüşünde elleri boş kaldı.` },
        );
        xpGain(6);
      } else {
        entries.push({
          tone: 'neutral',
          text: `${c.name}, ${locDef.name} bölgesini aradı ancak kayda değer bir malzeme bulamadı.`,
        });
      }
    } else if (mission === 'scout') {
      locState.intelUntil = day + NIGHT_MISSIONS.scout.intelDays;
      const abundance = ABUNDANCE_TEXT[locState.lastSeenAbundance ?? 'empty'];
      entries.push({
        tone: 'good',
        text: `${c.name}, ${locDef.name} çevresini gözetledi: ${abundance}. Devriye saatleri not edildi; ${NIGHT_MISSIONS.scout.intelDays} gün boyunca buradaki aramalar daha güvenli.`,
        tag: 'scout',
      });
      xpGain(NIGHT_MISSIONS.scout.xp);
    } else if (mission === 'patrol') {
      const d = districts[districtId];
      d.hold = Math.min(TERRITORY.maxHold, d.hold + NIGHT_MISSIONS.patrol.holdGain);
      locState.intelUntil = Math.max(locState.intelUntil ?? 0, day + 1);
      entries.push({
        tone: 'good',
        text: `${c.name}, ${DISTRICTS[districtId].name} sokaklarında stratejik hakimiyet devriyesi attı; mahalle üzerindeki nüfuzumuz güçlendi (+${NIGHT_MISSIONS.patrol.holdGain} hakimiyet).`,
        tag: 'support',
      });
      xpGain(NIGHT_MISSIONS.patrol.xp);
    } else if (offensive) {
      const sides = supportSides(districts, offensive);
      const holdGain = Math.round(NIGHT_MISSIONS.support.hold * (frontLost ? 0.5 : 1));
      const d = districts[districtId];
      d.hold = Math.min(TERRITORY.maxHold, d.hold + holdGain);
      if (sides.defender) {
        const f = factions[sides.defender];
        f.reputation = clamp(f.reputation + NIGHT_MISSIONS.support.defenderRep, -100, 100);
      } else {
        moralRecord += 1;
        moralDeltaToday += 1;
        ctx.helped += 1;
      }
      const a = factions[offensive.attacker];
      a.reputation = clamp(a.reputation - NIGHT_MISSIONS.support.attackerRep, -100, 100);
      let rewardText = '';
      if (sides.defender && !frontLost && rng.chance(NIGHT_MISSIONS.support.rewardChance)) {
        const item = rng.pick(SUPPORT_REWARDS);
        addItem(inv, item, 1);
        rewardText = ` Teşekkür olarak 1 ${ITEMS[item].name} verdiler.`;
      }
      entries.push({
        tone: 'event',
        text: `${c.name}, ${DISTRICTS[districtId].name} savunmasında ${sides.defenderName} ile omuz omuza durdu: hakimiyet +${holdGain}. ${sides.attackerName} bunu unutmayacak.${rewardText}`,
        tag: 'support',
      });
      xpGain(NIGHT_MISSIONS.support.xp);
    }

    // Şema: aranan ya da gözetlenen yerde eski bir çizim bulunabilir
    if (mission !== 'support') {
      const candidates = blueprintsAt({ blueprints: ctx.blueprints }, task.locationId);
      const p = mission === 'scout' ? BLUEPRINT_FIND.scout : BLUEPRINT_FIND.search;
      if (candidates.length > 0 && rng.chance(p)) {
        const b = rng.pick(candidates);
        ctx.blueprints.push(b);
        const unlock = STRUCTURES[BLUEPRINTS[b].unlocks].name;
        entries.push({
          tone: 'event',
          text: `${c.name}, ${locDef.name} içinde "${BLUEPRINTS[b].name}" buldu. ${unlock} artık 3. seviyeye yükseltilebilir.`,
          tag: 'blueprint',
        });
        xpGain(6);
      }
    }

    // Sis: ilk ziyaret bölgeyi ve komşu yolları haritaya işler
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

    // Gözcü, yüksek bir yerden komşu mahallelerden birini de haritaya işleyebilir
    if (mission === 'scout') {
      const peek = neighbors(districtId).filter((n) => districts[n].fog === 'rumored');
      if (peek.length > 0 && rng.chance(NIGHT_MISSIONS.scout.peekChance)) {
        const target = rng.pick(peek);
        revealDistrict(districts, target);
        entries.push({
          tone: 'event',
          text: `${c.name}, bir çatı katından ${DISTRICTS[target].name} sokaklarını da gözetleyip haritaya işledi.`,
          tag: 'scout',
        });
        xpGain(4);
      }
    }

    // Saldırgan yağma, bölgeyi tutan fraksiyonu kızdırır ve hakimiyetini sarsar
    const controller = districts[districtId].controller;
    if (mission === 'search' && controller && stance === 'aggressive') {
      const f = factions[controller];
      f.reputation = clamp(f.reputation - TERRITORY.aggressiveRepLoss, -100, 100);
      districts[districtId].hold = Math.max(1, districts[districtId].hold - TERRITORY.aggressiveHoldLoss);
    }

    // İz: ağır yük ve gürültü sığınağın yerini ele verebilir
    if (mission !== 'support' && rng.chance(Math.max(0, trailChance(c, stance, mission, carried) + snowTrail))) {
      ctx.trail += 1;
      entries.push({
        tone: 'bad',
        text:
          snowTrail > 0
            ? `${c.name} karda derin ayak izleri bıraktı; izler sığınağın kapısına kadar uzanıyor. Bu gece nöbeti sıkı tutun.`
            : `${c.name} dönüşte iz bıraktı; birileri sığınağa kadar takip etmiş olabilir. Bu gece nöbeti sıkı tutun.`,
        tag: 'trail',
      });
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

const ABUNDANCE_TEXT: Record<Abundance, string> = {
  rich: 'içerisi hâlâ dolu',
  medium: 'işe yarar malzeme var',
  scarce: 'çoğu yağmalanmış',
  empty: 'neredeyse boş',
};

/** 4b. Uyku ve nöbetin yorgunluğa etkisi. Herkes en iyi boş yerde uyur: yatak > çekyat > masa başı > yer. */
export function sleepPhase(ctx: TurnContext): void {
  const { structures, active, characters, entries, inv, prevState } = ctx;

  const spots = assignSleepSpots(characters, structures);
  const sleeperCount = Object.keys(spots).length;
  const room = sleeperCount > 0 ? roomClimate({ ...prevState, structures, inventory: inv, characters }, { people: sleeperCount }) : null;
  const coldRoom = !!room && room.band !== 'warm' && room.band !== 'cool';
  const rough: Partial<Record<SleepSpot, string[]>> = {};
  const stayedIn: string[] = [];
  for (const c of active()) {
    // Morali çökmüş biri dışarı emri olsa da yola çıkamaz (bkz. scavengePhase): gece bodrumda kalır, köşede uyur.
    const brokenStayer =
      isBroken(c) && (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');
    if (brokenStayer) stayedIn.push(c.name.replace(/^Dr\. /, '').split(' ')[0]!);
    if (c.orders.night.kind === 'guard') {
      c.fatigue = clamp(c.fatigue + 18);
    } else if (c.orders.night.kind === 'sleep' || brokenStayer) {
      const spot = spots[c.id] ?? 'floor';
      const r = sleepRecovery(c, spot, coldRoom);
      c.fatigue = clamp(c.fatigue - r.fatigue);
      c.health = clamp(c.health + r.health);
      if (spot === 'table' || spot === 'floor') (rough[spot] ??= []).push(c.name.replace(/^Dr\. /, '').split(' ')[0]!);
    }
  }
  if (stayedIn.length > 0) {
    entries.push({
      tone: 'bad',
      text: `${stayedIn.join(', ')} bu gece kapıdan çıkacak gücü bulamadı; görevi bırakıp bir köşede kıvrıldı.`,
    });
  }
  const parts: string[] = [];
  if (rough.table?.length) parts.push(`${rough.table.join(', ')} masa başında oturduğu yerde uyukladı`);
  if (rough.floor?.length) parts.push(`${rough.floor.join(', ')} yerde yattı${coldRoom ? '; beton soğuktu' : ''}`);
  if (parts.length > 0) {
    entries.push({ tone: 'neutral', text: `Yatak yetmedi: ${parts.join(', ')}. İyi dinlenemediler.` });
  }
}

/** Gece görevinde ateşlenen silahın cephanesi harcanır; cıvatalar çoğu zaman geri toplanır. */
export function spendAmmo(ctx: TurnContext, weapon: WeaponChoice, hasAmmo: boolean): void {
  const ammo = ammoOf(weapon);
  if (!ammo || !hasAmmo || weapon === 'none') return;
  const recover = WEAPONS[weapon].recover ?? 0;
  if (recover > 0 && ctx.rng.chance(recover)) return;
  removeItem(ctx.inv, ammo, 1);
}
