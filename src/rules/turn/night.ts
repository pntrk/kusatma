import {
  BLUEPRINTS,
  BLUEPRINT_FIND,
  DISTRICTS,
  ITEMS,
  ITEM_IDS,
  LOCATIONS,
  NIGHT_MISSIONS,
  RAID_GRACE_DAYS,
  STRUCTURES,
  TERRITORY,
} from '../content';
import { blueprintsAt } from '../upgrades';
import { factionName, neighbors, planRoute, revealDistrict, territoryRiskFactor } from '../territory';
import { allocateWeapons, carryCapacity, combatPower, computeAbundance, count, hasActiveArchetype, homeDefense, isBroken, raidChance } from '../helpers';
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
import type { Abundance, ItemId, NightMission, PendingDilemma } from '../types';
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

  for (const c of active()) {
    if (c.orders.night.kind !== 'scavenge' || isBroken(c)) continue;
    const task = c.orders.night;
    const locState = locations.find((l) => l.id === task.locationId)!;
    const locDef = LOCATIONS[task.locationId];
    const districtId = locDef.district;
    const weaponInfo = alloc.scavengers[c.id] ?? { weapon: 'none' as const, hasAmmo: false };

    // Cephe sustuysa destek görevi gözetlemeye döner (emirler günden güne kalır).
    const offensive = offensiveAgainst({ offensives: ctx.offensives, day }, districtId);
    let mission: NightMission = missionOf(task);
    if (mission === 'support' && !offensive) mission = 'scout';
    const stance = mission === 'scout' ? 'cautious' : task.stance;
    const partners = partnersAt(characters, c, task.locationId).filter((p) => !isBroken(p));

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
    const baseFatigue =
      mission === 'scout'
        ? NIGHT_MISSIONS.scout.fatigue
        : mission === 'support'
          ? NIGHT_MISSIONS.support.fatigue
          : stance === 'aggressive'
            ? 28
            : 22;
    c.fatigue = clamp(c.fatigue + baseFatigue + route.fatigue);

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

    if (mission === 'search') {
      const toolMatchBonus = locDef.recommendedTool && c.equipment.tool === locDef.recommendedTool ? 2 : 0;
      const cap = carryCapacity(c, prevState) + toolMatchBonus + (intel ? NIGHT_MISSIONS.intel.capBonus : 0);
      const targetLootCount =
        stance === 'aggressive' ? Math.min(cap, rng.int(4, cap)) : Math.min(cap, rng.int(2, Math.max(2, cap - 2)));

      const availableIds = (Object.keys(locState.stock) as ItemId[]).filter((id) => (locState.stock[id] ?? 0) > 0);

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
    }

    if (mission !== 'support') {
      locState.lastSeenAbundance = computeAbundance(locState.id, locState.stock);
      locState.lastVisitDay = day;
    }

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
    if (c.archetype === 'journalist') encounterRisk *= 1.15;
    if (hasSniperEvent) encounterRisk *= 1.25;
    if (stance === 'aggressive') encounterRisk *= 1.35;
    if (stance === 'cautious') encounterRisk *= 0.75;
    if (mission === 'scout') encounterRisk *= NIGHT_MISSIONS.scout.riskMult;
    if (intel) encounterRisk *= NIGHT_MISSIONS.intel.riskMult;
    if (partners.length > 0) encounterRisk *= NIGHT_MISSIONS.pair.riskMult;

    // Bölgeyi tutan fraksiyon, çekişme ve sis riski değiştirir
    encounterRisk *= territoryRiskFactor(prevState, task.locationId);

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

    if (rng.chance(encounterRisk)) {
      const armorMitigation = c.equipment.armor === 'armorVest' ? 0.55 : 1;
      if (mission === 'support') {
        const myPower = combatPower(c, weaponInfo.weapon, weaponInfo.hasAmmo, prevState) + partnerPower;
        const enemyPower = 2.7 + frontRisk * 5;
        const attackerName = offensive ? factionName(offensive.attacker) : 'saldırganlar';
        if (myPower + rng.next() * 1.4 >= enemyPower) {
          const dmg = Math.max(2, Math.round(rng.int(4, 10) * armorMitigation));
          c.health = clamp(c.health - dmg);
          entries.push({
            tone: 'event',
            text: `${c.name}, ${DISTRICTS[districtId].name} barikatında ${attackerName} öncü birliğini geri püskürttü.`,
            tag: 'support',
          });
          xpGain(8);
        } else {
          frontLost = true;
          const dmg = Math.max(8, Math.round(rng.int(14, 26) * armorMitigation));
          c.health = clamp(c.health - dmg);
          c.wound = Math.min(2, c.wound + 1) as 0 | 1 | 2;
          if (rng.chance(0.3)) c.specialCondition = 'infection';
          c.morale = clamp(c.morale - 8);
          entries.push({
            tone: 'bad',
            text: `${c.name}, ${DISTRICTS[districtId].name} cephesinde ${attackerName} ateşi altında kaldı ve yaralı geri çekildi.`,
            tag: 'support',
          });
        }
      } else if (locDef.hostility === 'safe' || locDef.hostility === 'vulnerable') {
        const dmg = Math.max(3, Math.round(rng.int(6, 12) * armorMitigation));
        c.health = clamp(c.health - dmg);
        if (rng.chance(0.4)) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
        entries.push({
          tone: 'bad',
          text: `${c.name}, ${locDef.name} harabesinde çöken molozlardan sıyrılırken yaralandı.`,
        });
      } else if (stance === 'cautious') {
        const escapeChance = (c.archetype === 'athlete' ? 0.85 : 0.68) + escapeBonus;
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
        const myPower = combatPower(c, weaponInfo.weapon, weaponInfo.hasAmmo, prevState) + partnerPower;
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
    const returnDanger = route.danger * (mission === 'scout' ? NIGHT_MISSIONS.scout.routeDangerMult : 1);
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
        if (rng.chance(NIGHT_MISSIONS.trail.followed)) ctx.trail += 1;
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

    if (mission === 'search') {
      if (carried > 0) {
        const lootSummary = (Object.entries(found) as [ItemId, number][])
          .filter(([, q]) => q > 0)
          .map(([id, q]) => `${q} ${ITEMS[id].name}`)
          .join(', ');
        const intelNote = intel ? ' Gözcü notları işe yaradı.' : '';
        entries.push(
          lootSummary
            ? { tone: 'good', text: `${c.name}, ${locDef.name} keşfinden şunlarla döndü: ${lootSummary}.${intelNote}` }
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
    if (mission !== 'support' && rng.chance(trailChance(c, stance, mission, carried))) {
      ctx.trail += 1;
      entries.push({
        tone: 'bad',
        text: `${c.name} dönüşte iz bıraktı; birileri sığınağa kadar takip etmiş olabilir. Bu gece nöbeti sıkı tutun.`,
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
  const baseChance = raidChance(prevState, nobodyHome);
  // İz bırakan dönüşler bu gecenin baskın olasılığını artırır (koruma varsa etkisiz).
  const trailBonus = baseChance > 0 ? ctx.trail * NIGHT_MISSIONS.trail.raidPerTrail : 0;
  const rChance = trailBonus > 0 ? Math.min(NIGHT_MISSIONS.trail.maxRaid, baseChance + trailBonus) : baseChance;
  const followed = trailBonus > 0;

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
        text: `${followed ? 'İzleri sürüp gelen' : 'Gece sığınağa yaklaşan'} yağmacılar (${raiderPower.toFixed(1)} güç) ev savunmasıyla (${defense.total.toFixed(1)}) püskürtüldü!${alarmBonusText}`,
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
            ? `${followed ? 'İzleri sürüp gelen yağmacılar' : 'Yağmacılar gece'} savunmayı aştı! Depodan çalınanlar: ${stolenSummary.join(', ')}.`
            : 'Yağmacılar gece bodruma sızdı ancak depoda kayda değer bir şey bulamadan kaçtı.',
      });
    }
  }
}
