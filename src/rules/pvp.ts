/**
 * Oyuncular arası gece operasyonları (Baskın, Casusluk, Sabotaj ve Müttefik Savunma Desteği):
 * Gece emriyle verilir, bütün gecelerle birlikte sunucuda çözülür ve iki tarafın gerçek durumunu
 * birlikte değiştirir. Saldıranın aldığı her eşya savunanın deposundan düşer (eşya yoktan var olmaz).
 * Savunan evinde olduğu için güçlüdür (PVP_RAID.homeAdvantage).
 */
import { ITEMS, NIGHT_STANCE, NIGHT_STANCE_INFO, PVP_RAID, RAID } from './content';
import { activeCharacters, allocateWeapons, ammoOf, capLoot, count, isBroken, nightStanceMods } from './helpers';
import { clamp, reconcileEquipment, removeItem, addItem } from './internal';
import {
  defenderFromCharacter,
  detectionChance,
  fighterFromCharacter,
  homeSnapshot,
  resolveRaid,
  type AttackSquad,
  type RaidOutcome,
  type ShelterDefender,
} from './raid';
import { raidBeats } from './turn/raid';
import type { Rng } from './rng';
import type { Character, GameState, Inventory, ItemId, ReportEntry, RivalIntelReport, SabotageTarget } from './types';

/** Baskına/operasyona çıkacak kişinin uygun olmaması için neden; uygunsa null. */
export function pvpRaiderBlocker(state: GameState, charId: string): string | null {
  if (state.gameOver) return 'Sezon bitti.';
  const c = activeCharacters(state).find((x) => x.id === charId);
  if (!c) return 'Operasyon için geçerli bir karakter seçilmeli.';
  if (c.health <= 25) return `${c.name} operasyona çıkamayacak kadar yaralı.`;
  if (c.fatigue >= 75) return `${c.name} operasyona çıkamayacak kadar yorgun.`;
  return null;
}

export interface PvpNightRaidOptions {
  /** Bu hedefin yakın zamanda kaç kez başarıyla soyulduğu (ganimet azalır). */
  recentRaids?: number;
  itemName?: (id: ItemId) => string;
  /** Müttefik sığınaklardan bu gece savunmaya gönderilen destek muhafızları. */
  allyDefenders?: ShelterDefender[];
  /** Gözlem/rapor tur numarası. */
  turn?: number;
}

export interface PvpNightRaidResult {
  attacker: GameState;
  defender: GameState;
  /** Operasyona gerçekten çıkan kişiler. */
  members: string[];
  mode: 'raid' | 'scout' | 'sabotage' | 'support' | 'none';
  outcome: RaidOutcome | null;
  /** Savunanın deposundan gerçekten çıkıp saldırana geçen eşyalar. */
  loot: Inventory;
  /** Saldıranın yaşayan kişi sayısı savunanın PVP_RAID.bullyRatio katı ya da fazlası. */
  bully: boolean;
  /** Gözcüler veya sabotajcılar fark edildi mi. */
  /** Savunan pusu kurmuştu; saldıranlar yaralandı. */
  ambushed?: boolean;
  seen: boolean;
  /** Casusluk veya Gölge doktrini sabotajıyla elde edilen istihbarat dosyası. */
  intelReport?: RivalIntelReport;
  /** Sabotaj sonucu. */
  sabotaged?: { target: SabotageTarget; success: boolean; detail: string };
  attackerEntries: ReportEntry[];
  defenderEntries: ReportEntry[];
}

/** Saldıranın bu hedefe gece emri verilmiş, gidebilecek durumdaki kişileri. */
export function pvpRaidMembers(state: GameState, targetId: string): Character[] {
  return activeCharacters(state).filter(
    (c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === targetId && !isBroken(c),
  );
}

/**
 * Müttefik sığınağa `mode === 'support'` ile gönderilen karakterleri savunma birliğine dönüştürür
 * ve gönderen sığınakta nöbet yorgunluğu uygular.
 */
export function collectAllySupport(
  supporterState: GameState,
  supporterName: string,
  targetId: string,
  targetName: string,
): {
  nextState: GameState;
  defenders: ShelterDefender[];
  memberIds: string[];
  supporterEntry?: ReportEntry;
  receiverEntry?: ReportEntry;
} {
  const next: GameState = structuredClone(supporterState);
  const ordered = activeCharacters(next).filter(
    (c) =>
      c.orders.night.kind === 'raidPlayer' &&
      c.orders.night.targetPlayerId === targetId &&
      c.orders.night.mode === 'support' &&
      !isBroken(c) &&
      !pvpRaiderBlocker(next, c.id),
  );
  if (ordered.length === 0) {
    return { nextState: next, defenders: [], memberIds: [] };
  }
  const alloc = allocateWeapons(next);
  const defenders: ShelterDefender[] = [];
  for (const c of ordered) {
    c.fatigue = clamp(c.fatigue + RAID.scoutFatigue);
    const w = alloc.scavengers[c.id] ?? { weapon: c.equipment.weapon, hasAmmo: false };
    const def = defenderFromCharacter(c, w.weapon, w.hasAmmo, true, next);
    def.name = `${c.name} (${supporterName})`;
    defenders.push(def);
  }
  const who = names(ordered);
  return {
    nextState: next,
    defenders,
    memberIds: ordered.map((c) => c.id),
    supporterEntry: {
      tone: 'good',
      tag: 'defense',
      text: `${who}, müttefik ${targetName} sığınağında gece boyu ortak savunma nöbeti tuttu.`,
    },
    receiverEntry: {
      tone: 'good',
      tag: 'defense',
      text: `Müttefik ${supporterName} sığınağından ${who} gece savunmasına destek muhafızı olarak katıldı.`,
    },
  };
}

function applyDamage(c: Character, dmg: number): void {
  c.health = clamp(c.health - dmg);
  if (dmg >= 14) c.wound = 2;
  else if (dmg >= 7) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
}

function names(list: { name: string }[]): string {
  if (list.length <= 1) return list[0]?.name ?? '';
  return `${list
    .slice(0, -1)
    .map((c) => c.name)
    .join(', ')} ve ${list[list.length - 1]!.name}`;
}

export function buildIntelReport(
  defender: GameState,
  defenderId: string,
  snap: ReturnType<typeof homeSnapshot>,
  turn: number,
): RivalIntelReport {
  const guards = snap.defenders.filter((d) => d.awake).length;
  const armed = snap.defenders.filter((d) => d.ammo).length;
  const traps = snap.bearTrap + snap.barbedWire + snap.shock;
  const topItems = (Object.entries(defender.inventory) as [ItemId, number][])
    .filter(([id, qty]) => qty > 0 && ITEMS[id])
    .sort((a, b) => (ITEMS[b[0]]?.baseValue ?? 1) * b[1] - (ITEMS[a[0]]?.baseValue ?? 1) * a[1])
    .slice(0, 4)
    .map(([item, qty]) => ({ item, qty }));

  return {
    targetId: defenderId,
    observedTurn: turn,
    defendersCount: snap.defenders.length,
    guardsCount: guards,
    armedCount: armed,
    steelDoor: snap.steelDoor,
    barricade: snap.barricade,
    traps,
    alarmOnline: snap.trapAlarm > 0,
    powerStorage: Math.round(defender.powerStorage),
    ...(defender.doctrine ? { doctrine: defender.doctrine } : {}),
    ...(defender.nightStance && defender.nightStance !== 'none' ? { stance: defender.nightStance } : {}),
    topItems,
  };
}

/**
 * Saldıranın bu hedefe emir verilmiş ekibi savunanın o geceki evine (nöbetçiler, uyuyanlar,
 * müttefik muhafızlar, kapı, tuzaklar; dışarıdakiler evde değil) karşı çıkar.
 */
export function resolvePvpNightRaid(
  attackerState: GameState,
  attackerName: string,
  defenderState: GameState,
  defenderId: string,
  defenderName: string,
  rng: Rng,
  opts: PvpNightRaidOptions = {},
): PvpNightRaidResult {
  const itemName = opts.itemName ?? ((id: ItemId) => ITEMS[id]?.name ?? id);
  const attacker: GameState = structuredClone(attackerState);
  const defender: GameState = structuredClone(defenderState);
  const res: PvpNightRaidResult = {
    attacker,
    defender,
    members: [],
    mode: 'none',
    outcome: null,
    loot: {},
    bully: false,
    seen: false,
    attackerEntries: [],
    defenderEntries: [],
  };

  const ordered = pvpRaidMembers(attacker, defenderId).filter(
    (c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.mode !== 'support',
  );
  const members = ordered.filter((c) => !pvpRaiderBlocker(attacker, c.id));
  for (const c of ordered) {
    const why = pvpRaiderBlocker(attacker, c.id);
    if (why) res.attackerEntries.push({ tone: 'neutral', tag: 'raid', text: `${why.replace(/\.$/, '')}; ${defenderName} operasyonuna katılmadı.` });
  }
  if (members.length === 0) return res;
  res.members = members.map((m) => m.id);
  const who = names(members);

  const aAlloc = allocateWeapons(attacker);
  const fighters = members.map((m) => {
    const w = aAlloc.scavengers[m.id] ?? { weapon: 'none' as const, hasAmmo: false };
    return fighterFromCharacter(m, w.weapon, w.hasAmmo, attacker);
  });
  const snap = homeSnapshot(defender, allocateWeapons(defender), defenderName, opts.allyDefenders ?? []);
  const scoutOnly = members.every((m) => m.orders.night.kind === 'raidPlayer' && m.orders.night.mode === 'scout');
  const sabotageOnly = members.every((m) => m.orders.night.kind === 'raidPlayer' && m.orders.night.mode === 'sabotage');

  if (scoutOnly) {
    res.mode = 'scout';
    for (const m of members) m.fatigue = clamp(m.fatigue + RAID.scoutFatigue);
    const squad: AttackSquad = { name: attackerName, fighters, molotov: 0, breachCharge: 0 };
    const shadowMult = attacker.doctrine === 'shadow' ? 0.32 : 0.5;
    res.seen = rng.chance(detectionChance(squad, snap) * shadowMult);
    if (res.seen) {
      res.attackerEntries.push({ tone: 'bad', tag: 'raid', text: `${who}, ${defenderName} çevresinde fark edildi ve geri çekildi.` });
      res.defenderEntries.push({
        tone: 'event',
        tag: 'defense',
        text: `Gece ${attackerName} sığınağından gözcüler kapının çevresinde dolaştı; nöbetçiler fark edince geri çekildiler.`,
      });
    } else {
      const report = buildIntelReport(defender, defenderId, snap, opts.turn ?? attacker.day);
      res.intelReport = report;
      const topLine =
        report.topItems.length > 0
          ? ` Depo istihbaratı: ${report.topItems.map((x) => `${x.qty} ${itemName(x.item)}`).join(', ')}.`
          : '';
      res.attackerEntries.push({
        tone: 'good',
        tag: 'raid',
        text: `${who}, ${defenderName} sığınağını gözetledi ve istihbarat dosyasını çıkardı: içeride ${report.defendersCount} kişi, ${report.guardsCount} nöbetçi, ${report.armedCount} ateşli silahlı; kapı ${report.steelDoor > 0 ? `çelik (sv.${report.steelDoor})` : 'ahşap'}, barikat ${report.barricade}, ${report.traps > 0 ? `${report.traps} tuzak` : 'tuzak yok'}, akü ${report.powerStorage} Ah${report.stance ? `; gece duruşu: ${NIGHT_STANCE_INFO[report.stance].name.toLowerCase()}` : ''}.${topLine}`,
      });
      attacker.xp += 6;
    }
    attacker.characters = reconcileEquipment(attacker.characters, attacker.inventory);
    return res;
  }

  if (sabotageOnly) {
    res.mode = 'sabotage';
    for (const m of members) m.fatigue = clamp(m.fatigue + PVP_RAID.sabotage.fatigue);
    const firstOrder = members[0]!.orders.night;
    const sabTarget: SabotageTarget =
      firstOrder.kind === 'raidPlayer' && firstOrder.sabotageTarget ? firstOrder.sabotageTarget : 'power';
    const squad: AttackSquad = { name: attackerName, fighters, molotov: 0, breachCharge: 0 };
    const shadowLevel = attacker.doctrine === 'shadow' ? (attacker.doctrineLevel ?? 1) : 0;
    const detMult = shadowLevel > 0 ? Math.max(0.22, 0.45 - shadowLevel * 0.08) : 0.6;
    res.seen = rng.chance(detectionChance(squad, snap) * detMult);

    const baseSuccess = 0.65 + shadowLevel * 0.1 - (res.seen ? 0.3 : 0) - snap.trapAlarm * 0.1;
    const success = rng.chance(clamp(baseSuccess * 100, 18, 92) / 100);
    let detail = '';

    if (success) {
      if (sabTarget === 'power') {
        const drainAmt = PVP_RAID.sabotage.powerDrain + shadowLevel * 3;
        const drained = Math.min(defender.powerStorage, drainAmt);
        defender.powerStorage = Math.max(0, defender.powerStorage - drained);
        detail = `akü hattı kısa devre yaptırıldı (-${Math.round(drained)} Ah enerji boşaldı)`;
      } else if (sabTarget === 'traps') {
        const maxDisarm = PVP_RAID.sabotage.trapsDisarmed + (shadowLevel >= 2 ? 1 : 0);
        let left = maxDisarm;
        const bear = Math.min(left, count(defender.inventory, 'bearTrap'));
        if (bear > 0) {
          removeItem(defender.inventory, 'bearTrap', bear);
          left -= bear;
        }
        const wire = Math.min(left, count(defender.inventory, 'barbedWire'));
        if (wire > 0) {
          removeItem(defender.inventory, 'barbedWire', wire);
          left -= wire;
        }
        const totalDisarmed = bear + wire;
        detail =
          totalDisarmed > 0
            ? `${totalDisarmed} savunma tuzağı etkisiz hale getirildi`
            : 'çevrede kurulu tuzak bulunamadı ama alarm kabloları gevşetildi';
      } else {
        const curBar = defender.structures.barricade ?? 0;
        if (curBar > 0) {
          defender.structures = { ...defender.structures, barricade: Math.max(0, curBar - PVP_RAID.sabotage.barricadeDamage) };
          detail = `dış barikat tahrip edildi (seviye ${curBar} → ${Math.max(0, curBar - PVP_RAID.sabotage.barricadeDamage)})`;
        } else {
          const drained = Math.min(defender.powerStorage, 8);
          defender.powerStorage = Math.max(0, defender.powerStorage - drained);
          detail = `barikat yoktu; dış bağlantı kutusundan ${Math.round(drained)} Ah akü boşaltıldı`;
        }
      }
      if (shadowLevel > 0) {
        res.intelReport = buildIntelReport(defender, defenderId, snap, opts.turn ?? attacker.day);
      }
      attacker.xp += 8;
      res.attackerEntries.push({
        tone: 'good',
        tag: 'raid',
        text: `${who}, ${defenderName} sığınağına sızıp sabotaj düzenledi: ${detail}.${res.seen ? ' Çıkarken nöbetçiler karaltıyı fark etti.' : ' Kimseye görünmeden çekildiler.'}`,
      });
      res.defenderEntries.push({
        tone: 'bad',
        tag: 'defense',
        attack: true,
        text: `Gece ${res.seen ? attackerName : 'kimliği belirsiz sabotajcılar'} sığınağa sızdı: ${detail}!`,
      });
    } else {
      detail = 'nöbetçiler ve çevre güvenliği sızmayı engelledi';
      if (res.seen) {
        const victim = rng.pick(members);
        const dmg = rng.int(6, 12);
        applyDamage(victim, dmg);
        detail += `; ${victim.name} kaçarken yaralandı (-${dmg} sağlık)`;
      }
      attacker.xp += 2;
      res.attackerEntries.push({
        tone: 'bad',
        tag: 'raid',
        text: `${who}, ${defenderName} sabotajında başarısız oldu (${detail}).`,
      });
      res.defenderEntries.push({
        tone: 'good',
        tag: 'defense',
        attack: true,
        text: `Nöbetçiler gece ${res.seen ? `${attackerName} sığınağından gelen` : 'yaklaşan'} sabotajcıları zamanında fark edip püskürttü.`,
      });
    }
    res.sabotaged = { target: sabTarget, success, detail };
    attacker.characters = reconcileEquipment(attacker.characters, attacker.inventory);
    defender.characters = reconcileEquipment(defender.characters, defender.inventory);
    return res;
  }

  res.mode = 'raid';
  const aInv: Inventory = attacker.inventory;
  let wantMolotov = 0;
  let wantCharge = 0;
  for (const m of members) {
    if (m.orders.night.kind !== 'raidPlayer') continue;
    wantMolotov += m.orders.night.kit?.molotov ?? 0;
    wantCharge += m.orders.night.kit?.breachCharge ?? 0;
  }
  const squad: AttackSquad = {
    name: attackerName,
    fighters,
    molotov: Math.min(wantMolotov, count(aInv, 'molotov')),
    breachCharge: Math.min(wantCharge, count(aInv, 'breachCharge')),
  };
  const lootMult =
    1.25 *
    Math.pow(PVP_RAID.repeatLootDecay, Math.max(0, opts.recentRaids ?? 0)) *
    (attacker.doctrine === 'military' && (attacker.doctrineLevel ?? 1) >= 2 ? 1.15 : 1);
  const stance = nightStanceMods(defender);
  const outcome = resolveRaid(squad, snap, rng, {
    defenseMult: PVP_RAID.homeAdvantage * stance.defenseMult,
    lootMult: lootMult * stance.lootMult,
  });
  res.outcome = outcome;
  // Ganimet tavanı: tek baskında deponun en çok PVP_RAID.lootCapShare'i gider (en az lootCapMin parça).
  capLoot(outcome.loot, defender.inventory);

  // Savunan: harcanan tuzak/molotof/mermi, yaralar, çalınanlar.
  const dInv: Inventory = defender.inventory;
  removeItem(dInv, 'bearTrap', Math.min(count(dInv, 'bearTrap'), outcome.spent.defender.bearTrap));
  removeItem(dInv, 'molotov', Math.min(count(dInv, 'molotov'), outcome.spent.defender.molotov));
  for (const [id, q] of Object.entries(outcome.spent.defender.ammo) as [ItemId, number][]) {
    removeItem(dInv, id, Math.min(count(dInv, id), q));
  }
  for (const h of outcome.defenderHurt) {
    const c = defender.characters.find((x) => x.id === h.id);
    if (c) applyDamage(c, h.damage);
  }
  if (outcome.success) {
    for (const [id, q] of Object.entries(outcome.loot) as [ItemId, number][]) {
      const taken = Math.min(q, count(dInv, id));
      if (taken <= 0) continue;
      removeItem(dInv, id, taken);
      res.loot[id] = taken;
    }
    for (const c of defender.characters) {
      if (c.status !== 'active') continue;
      c.morale = clamp(c.morale - (c.traits.includes('coward') ? 14 : 8));
    }
  }
  defender.characters = reconcileEquipment(defender.characters, dInv);

  // Saldıran: tek kullanımlıklar, mermi, aşınma, yara, yorgunluk, ganimet, vicdan.
  removeItem(aInv, 'molotov', Math.min(count(aInv, 'molotov'), outcome.spent.attacker.molotov));
  removeItem(aInv, 'breachCharge', Math.min(count(aInv, 'breachCharge'), outcome.spent.attacker.breachCharge));
  for (const m of members) {
    m.fatigue = clamp(m.fatigue + RAID.fatigue);
    const w = aAlloc.scavengers[m.id];
    if (w && w.weapon !== 'none') {
      const ammo = ammoOf(w.weapon);
      if (outcome.breached && w.hasAmmo && ammo && count(aInv, ammo) > 0) removeItem(aInv, ammo, 1);
      attacker.durability[w.weapon] = Math.max(10, (attacker.durability[w.weapon] ?? 100) - rng.int(6, 12));
    }
  }
  for (const h of outcome.attackerHurt) {
    const c = attacker.characters.find((x) => x.id === h.id);
    if (c) applyDamage(c, h.damage);
  }
  // Pusu: kapıya yaklaşan herkes karşılanır.
  let ambushText = '';
  if (defender.nightStance === 'ambush') {
    const [lo, hi] = NIGHT_STANCE.ambush.attackerDamage;
    const hits = members.map((m) => {
      const dmg = rng.int(lo, hi);
      applyDamage(m, dmg);
      return `${m.name} (-${dmg})`;
    });
    ambushText = ` Kapıda pusuya düştüler: ${hits.join(', ')}.`;
    res.ambushed = true;
  }
  for (const [id, q] of Object.entries(res.loot) as [ItemId, number][]) addItem(aInv, id, q);

  const liveA = activeCharacters(attackerState).length;
  const liveD = Math.max(1, activeCharacters(defenderState).length);
  res.bully = liveA >= liveD * PVP_RAID.bullyRatio;
  for (const c of attacker.characters) {
    if (c.status !== 'active') continue;
    const inSquad = res.members.includes(c.id);
    let drop = inSquad ? 4 : 0;
    if (c.traits.includes('empathetic') || c.archetype === 'doctor') drop += 8;
    else if (!c.traits.includes('selfish') && !c.traits.includes('cynic')) drop += 2;
    if (!outcome.success && inSquad) drop += 6;
    if (res.bully) drop += PVP_RAID.bullyMorale;
    c.morale = clamp(c.morale - drop);
  }
  attacker.characters = reconcileEquipment(attacker.characters, aInv);
  attacker.moralRecord += RAID.moral.tier2 + (res.bully ? PVP_RAID.bullyMoral : 0);
  attacker.xp += outcome.success ? 10 : 3;

  const pct = Math.round(outcome.winChance * 100);
  const beats = raidBeats(outcome, who, defenderName);
  const lootLine = (Object.entries(res.loot) as [ItemId, number][]).map(([id, q]) => `${q} ${itemName(id)}`).join(', ');
  const aHurt =
    outcome.attackerHurt.length > 0 ? ` Yaralananlar: ${outcome.attackerHurt.map((h) => `${h.name} (-${h.damage})`).join(', ')}.` : '';
  const dHurt =
    outcome.defenderHurt.length > 0 ? ` Yaralananlar: ${outcome.defenderHurt.map((h) => `${h.name} (-${h.damage})`).join(', ')}.` : '';
  const repeat = (opts.recentRaids ?? 0) > 0 ? ' Bu ev yakın zamanda soyulmuştu; geride az şey kalmıştı.' : '';
  res.attackerEntries.push({
    tone: outcome.success ? 'good' : 'bad',
    tag: 'raid',
    text: outcome.success
      ? `${who}, ${defenderName} baskınını kazandı (%${pct}). ${beats.join(' ')} Getirilen: ${lootLine || 'kayda değer bir şey yok'}.${repeat}${aHurt}${ambushText}`
      : outcome.breached
        ? `${who}, ${defenderName} baskınında püskürtüldü (%${pct} şansla girdiler). ${beats.join(' ')}${aHurt}${ambushText}`
        : `${who}, ${defenderName} kapısını aşamadan geri çekildi. ${beats.join(' ')}${aHurt}${ambushText}`,
    ...(Object.keys(res.loot).length > 0 ? { items: { ...res.loot }, itemKind: 'loot' as const } : {}),
  });
  if (res.bully) {
    res.attackerEntries.push({
      tone: 'bad',
      tag: 'raid',
      text: `Kendinden çok daha küçük bir sığınağa saldırmak ekipte iz bıraktı; kimse gözünü kaldırıp konuşmuyor.`,
    });
  }
  const whoD = outcome.identified ? attackerName : 'Kimliği belirsiz bir grup';
  res.defenderEntries.push({
    tone: outcome.success ? 'bad' : 'good',
    tag: 'defense',
    attack: true,
    text: outcome.success
      ? `${whoD} gece sığınağına baskın yaptı ve savunmayı aştı.${lootLine ? ` Depodan çalınanlar: ${lootLine}.` : ' Depodan bir şey alamadan kaçtılar.'}${dHurt}${res.ambushed ? ' Kapıdaki pusu onları yaralı gönderdi.' : ''}`
      : `${whoD} gece sığınağına baskın yaptı ama ${outcome.breached ? 'evdekiler onları püskürttü' : 'kapıyı aşamadı'}.${dHurt}${res.ambushed ? ' Kapıdaki pusu onları yaralı gönderdi.' : ''}`,
    ...(Object.keys(res.loot).length > 0 ? { items: { ...res.loot }, itemKind: 'stolen' as const } : {}),
  });
  return res;
}
