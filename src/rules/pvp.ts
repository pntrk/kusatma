/**
 * Oyuncular arası gece baskını: gece emriyle verilir, bütün gecelerle birlikte sunucuda çözülür ve
 * iki tarafın gerçek durumunu birlikte değiştirir. Saldıranın aldığı her eşya savunanın deposundan
 * düşer (eşya yoktan var olmaz). Savunan evinde olduğu için güçlüdür (PVP_RAID.homeAdvantage).
 * Saf ve tohumlu; sunucu çağırır, istemci yalnızca sonucu (sabah raporunda) görür.
 */
import { PVP_RAID, RAID } from './content';
import { activeCharacters, allocateWeapons, ammoOf, count, isBroken } from './helpers';
import { clamp, reconcileEquipment, removeItem, addItem } from './internal';
import { detectionChance, fighterFromCharacter, homeSnapshot, resolveRaid, type AttackSquad, type RaidOutcome } from './raid';
import { raidBeats } from './turn/raid';
import type { Rng } from './rng';
import type { Character, GameState, Inventory, ItemId, ReportEntry } from './types';

/** Baskına çıkacak kişinin bu baskına uygun olmaması için neden; uygunsa null. */
export function pvpRaiderBlocker(state: GameState, charId: string): string | null {
  if (state.gameOver) return 'Sezon bitti.';
  const c = activeCharacters(state).find((x) => x.id === charId);
  if (!c) return 'Baskın için geçerli bir karakter seçilmeli.';
  if (c.health <= 25) return `${c.name} baskına çıkamayacak kadar yaralı.`;
  if (c.fatigue >= 75) return `${c.name} baskına çıkamayacak kadar yorgun.`;
  return null;
}

export interface PvpNightRaidOptions {
  /** Bu hedefin yakın zamanda kaç kez başarıyla soyulduğu (ganimet azalır). */
  recentRaids?: number;
  itemName?: (id: ItemId) => string;
}

export interface PvpNightRaidResult {
  attacker: GameState;
  defender: GameState;
  /** Baskına gerçekten çıkan (ya da gözetlemeye giden) kişiler. */
  members: string[];
  mode: 'raid' | 'scout' | 'none';
  outcome: RaidOutcome | null;
  /** Savunanın deposundan gerçekten çıkıp saldırana geçen eşyalar. */
  loot: Inventory;
  /** Saldıranın yaşayan kişi sayısı savunanın PVP_RAID.bullyRatio katı ya da fazlası. */
  bully: boolean;
  /** Gözcüler fark edildi mi. */
  seen: boolean;
  attackerEntries: ReportEntry[];
  defenderEntries: ReportEntry[];
}

/** Saldıranın bu hedefe gece emri verilmiş, gidebilecek durumdaki kişileri. */
export function pvpRaidMembers(state: GameState, targetId: string): Character[] {
  return activeCharacters(state).filter(
    (c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === targetId && !isBroken(c),
  );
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

/**
 * Saldıranın bu hedefe emir verilmiş ekibi savunanın o geceki evine (nöbetçiler, uyuyanlar,
 * kapı, tuzaklar; dışarıdakiler evde değil) karşı çıkar. Herkes gözcüyse yalnızca gözetlenir.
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
  const itemName = opts.itemName ?? ((id: ItemId) => id);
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

  const ordered = pvpRaidMembers(attacker, defenderId);
  const members = ordered.filter((c) => !pvpRaiderBlocker(attacker, c.id));
  for (const c of ordered) {
    const why = pvpRaiderBlocker(attacker, c.id);
    if (why) res.attackerEntries.push({ tone: 'neutral', tag: 'raid', text: `${why.replace(/\.$/, '')}; ${defenderName} baskınına katılmadı.` });
  }
  if (members.length === 0) return res;
  res.members = members.map((m) => m.id);
  const who = names(members);

  const aAlloc = allocateWeapons(attacker);
  const fighters = members.map((m) => {
    const w = aAlloc.scavengers[m.id] ?? { weapon: 'none' as const, hasAmmo: false };
    return fighterFromCharacter(m, w.weapon, w.hasAmmo, attacker);
  });
  const snap = homeSnapshot(defender, allocateWeapons(defender), defenderName);
  const scoutOnly = members.every((m) => m.orders.night.kind === 'raidPlayer' && m.orders.night.mode === 'scout');

  if (scoutOnly) {
    res.mode = 'scout';
    for (const m of members) m.fatigue = clamp(m.fatigue + RAID.scoutFatigue);
    const squad: AttackSquad = { name: attackerName, fighters, molotov: 0, breachCharge: 0 };
    res.seen = rng.chance(detectionChance(squad, snap) * 0.5);
    if (res.seen) {
      res.attackerEntries.push({ tone: 'bad', tag: 'raid', text: `${who}, ${defenderName} çevresinde fark edildi ve geri çekildi.` });
      res.defenderEntries.push({
        tone: 'event',
        tag: 'defense',
        text: `Gece ${attackerName} sığınağından birileri kapının çevresinde dolaştı; nöbetçiler görünce kaçtılar.`,
      });
    } else {
      const guards = snap.defenders.filter((d) => d.awake).length;
      const armed = snap.defenders.filter((d) => d.ammo).length;
      const traps = snap.bearTrap + snap.barbedWire;
      res.attackerEntries.push({
        tone: 'good',
        tag: 'raid',
        text: `${who}, ${defenderName} sığınağını gözetledi: evde ${snap.defenders.length} kişi, ${guards} nöbetçi, ${armed} ateşli silahlı; kapı ${snap.steelDoor > 0 ? `çelik (seviye ${snap.steelDoor})` : 'ahşap'}, barikat ${snap.barricade}, ${traps > 0 ? `${traps} tuzak` : 'tuzak görülmedi'}${snap.trapAlarm > 0 ? ', alarm var' : ''}.`,
      });
      attacker.xp += 5;
    }
    attacker.characters = reconcileEquipment(attacker.characters, attacker.inventory);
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
  const lootMult = Math.pow(PVP_RAID.repeatLootDecay, Math.max(0, opts.recentRaids ?? 0));
  const outcome = resolveRaid(squad, snap, rng, { defenseMult: PVP_RAID.homeAdvantage, lootMult });
  res.outcome = outcome;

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
      ? `${who}, ${defenderName} baskınını kazandı (%${pct}). ${beats.join(' ')} Getirilen: ${lootLine || 'kayda değer bir şey yok'}.${repeat}${aHurt}`
      : outcome.breached
        ? `${who}, ${defenderName} baskınında püskürtüldü (%${pct} şansla girdiler). ${beats.join(' ')}${aHurt}`
        : `${who}, ${defenderName} kapısını aşamadan geri çekildi. ${beats.join(' ')}${aHurt}`,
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
    text: outcome.success
      ? `${whoD} gece sığınağına baskın yaptı ve savunmayı aştı.${lootLine ? ` Depodan çalınanlar: ${lootLine}.` : ' Depodan bir şey alamadan kaçtılar.'}${dHurt}`
      : `${whoD} gece sığınağına baskın yaptı ama ${outcome.breached ? 'evdekiler onları püskürttü' : 'kapıyı aşamadı'}.${dHurt}`,
    ...(Object.keys(res.loot).length > 0 ? { items: { ...res.loot }, itemKind: 'stolen' as const } : {}),
  });
  return res;
}
