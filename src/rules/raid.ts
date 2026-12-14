/**
 * Gece baskını: saldırı ekibi ile bir sığınağın anlık görüntüsü karşılaşır.
 *
 * Bu modül saf ve deterministiktir: aynı ekip, aynı sığınak ve aynı tohumla her zaman aynı sonucu verir.
 * Tek oyunculuda bot sığınaklara yapılan baskınlar ve eve gelen yağmacılar buradan geçer; çok oyunculu
 * sunucu da iki oyuncunun anlık görüntüsüyle aynı fonksiyonu çalıştırır (istemcinin hesapladığı
 * bir "güç" sayısına güvenmez).
 *
 * Aşamalar:
 *  1. Yaklaşma: ekibin gürültüsü ve gizliliği, nöbetçi/alarm/projektörün fark etme şansına karşı.
 *  2. Giriş: kırma gücü (alet, patlayıcı, molotof) kapı + barikat dayanıklılığına karşı. Zorlanan kapı ses yapar.
 *  3. Tuzaklar: ayı kapanı, dikenli tel ve şok modülü saldırganları yaralar, güçlerini düşürür.
 *  4. Çatışma: saldırı gücü ile savunma gücünden kazanma olasılığı; iki tarafta da yaralanma.
 *  5. Ganimet: taşıma kapasitesi kadar; her yığının bir kısmı zulada kalır.
 */
import { MASTERY, skillRank } from './mastery';
import { raiderExtra } from './nightThreat';
import { difficultyProfile, lateSiegeFactor } from './difficulty';
import { ARMORS, ITEMS, ITEM_IDS, ITEM_ROLES, RAID, RAID_GRACE_DAYS, RAID_UNSTEALABLE, WEAPONS } from './content';
import { carryCapacity, combatPower, doctrineBonus, isBroken } from './helpers';
import type { Rng } from './rng';
import type { Character, DifficultyMode, GameState, Inventory, ItemId, RivalShelter, WeaponAllocation, WeaponChoice } from './types';

export interface RaidFighter {
  id: string;
  name: string;
  /** Savaş gücü (silah, zırh, yorgunluk dahil). */
  power: number;
  /** Kapıyı kırmaya katkısı. */
  breach: number;
  /** Gürültü (silah ve zırhtan). */
  noise: number;
  /** Fark edilme olasılığını düşüren gizlilik. */
  stealth: number;
  /** Alınan hasar çarpanı (zırh). */
  mitigation: number;
  /** Taşıyabileceği ganimet. */
  carry: number;
}

export interface AttackSquad {
  name: string;
  fighters: RaidFighter[];
  molotov: number;
  breachCharge: number;
}

export interface ShelterDefender {
  id: string;
  name: string;
  /** Evde savunma gücü (silahın ev çarpanı dahil). */
  power: number;
  /** Nöbette mi (uyanık). */
  awake: boolean;
  /** Nöbet ustalığından gelen ek fark etme olasılığı (yalnız uyanıkken). */
  vigilance?: number;
  mitigation: number;
  /** Kullandığı silahın cephanesi (çatışmaya girerse 1 harcanır). */
  ammo?: ItemId;
}

/** Bir sığınağın baskın anındaki durumu. Sunucu ve istemci aynı yapıyı kullanır. */
export interface ShelterSnapshot {
  id: string;
  name: string;
  defenders: ShelterDefender[];
  steelDoor: number;
  barricade: number;
  trapAlarm: number;
  /** Alarm enerjiyle çalışıyor mu. */
  alarmOnline: boolean;
  floodlight: boolean;
  hiddenStash: number;
  bearTrap: number;
  barbedWire: number;
  shock: number;
  molotov: number;
  stash: Inventory;
  /** Yağmalanamayan adetler (savunanların elindeki silahlar, giyili zırhlar). */
  reserved: Inventory;
}

export interface RaidInjury {
  id: string;
  name: string;
  damage: number;
}

export interface RaidOutcome {
  detected: boolean;
  /** Kapı aşıldı mı (aşılamazsa çatışma olmaz). */
  breached: boolean;
  success: boolean;
  entry: number;
  breachPower: number;
  attackPower: number;
  defensePower: number;
  /** Çatışmadan önceki kazanma olasılığı (kapı aşılamadıysa 0). */
  winChance: number;
  attackerHurt: RaidInjury[];
  defenderHurt: RaidInjury[];
  loot: Inventory;
  /** Zuladan dolayı bulunamayan adet. */
  hiddenSaved: number;
  /** Savunma puanı sayesinde yağmacıların taşıyamadığı/çalamadığı eşya adedi. */
  savedByDefense: number;
  /** Tuzak olayları. */
  trapped: { bearTrap: number; wire: number; shock: number };
  spent: {
    attacker: { molotov: number; breachCharge: number };
    defender: { molotov: number; bearTrap: number; ammo: Inventory };
  };
  /** Saldırganlar tanındı mı (alarm ya da tanık). */
  identified: boolean;
}

// ---------------------------------------------------------------------------
// Türetilmiş değerler (arayüz ve önizleme de kullanır)
// ---------------------------------------------------------------------------

/** Kapı + barikat: saldırganın kırması gereken giriş dayanıklılığı. */
export function entryStrength(s: Pick<ShelterSnapshot, 'steelDoor' | 'barricade'>): number {
  const door = RAID.doorByLevel[Math.max(0, Math.min(3, s.steelDoor))]!;
  return door + s.barricade * RAID.barricadePerLevel;
}

export function hiddenShare(level: number): number {
  return RAID.hiddenShare[Math.max(0, Math.min(3, level))]!;
}

export function squadNoise(squad: AttackSquad): number {
  return squad.fighters.reduce((s, f) => s + f.noise, 0);
}

/** Fark edilme olasılığı (kapı zorlanmadan önce). */
export function detectionChance(squad: AttackSquad, s: ShelterSnapshot): number {
  const guards = s.defenders.filter((d) => d.awake).length;
  const alarm = s.trapAlarm * RAID.detect.perAlarm * (s.alarmOnline ? 1 : 0.4);
  const stealth = squad.fighters.length > 0 ? squad.fighters.reduce((sum, f) => sum + f.stealth, 0) / squad.fighters.length : 0;
  const p =
    RAID.detect.base +
    guards * RAID.detect.perGuard +
    s.defenders.reduce((sum, d) => sum + (d.awake ? (d.vigilance ?? 0) : 0), 0) +
    alarm +
    (s.floodlight ? RAID.detect.floodlight : 0) +
    (squadNoise(squad) + Math.max(0, squad.fighters.length - 2)) * RAID.detect.perNoise -
    stealth;
  return Math.max(0.05, Math.min(0.95, p));
}

export function baseBreach(squad: AttackSquad): number {
  return squad.fighters.reduce((s, f) => s + f.breach, 0);
}

function chargeValue(s: ShelterSnapshot): number {
  return RAID.breach.charge * (s.steelDoor >= 3 ? RAID.vaultChargeMult : 1);
}

/** Sabit (insansız) savunma gücü: projektör, alarm. */
export function fixedDefense(s: ShelterSnapshot): number {
  return (s.floodlight ? RAID.floodlightPower : 0) + (s.alarmOnline ? s.trapAlarm * RAID.alarmPower : 0);
}

/** Savunma gücü: fark edildiyse uyuyanlar da uyanır. */
export function defensePower(s: ShelterSnapshot, detected: boolean): number {
  const share = detected ? RAID.sleeperShare.alerted : RAID.sleeperShare.surprised;
  return s.defenders.reduce((sum, d) => sum + d.power * (d.awake ? 1 : share), 0) + fixedDefense(s);
}

export function winChanceOf(attack: number, defense: number): number {
  const k = RAID.sharpness;
  const a = Math.max(0.1, attack) ** k;
  const d = Math.max(0.1, defense) ** k;
  return Math.max(RAID.winClamp[0], Math.min(RAID.winClamp[1], a / (a + d)));
}

/** Tam savunma eşiği: bu savunma puanına ulaşıldığında yağmacılar eşya çalamaz (0 kayıp). */
export const FULL_DEFENSE_SCORE = 18;

/**
 * Yağmacıların sığınaktan çalabileceği eşya kapasitesini savunma puanıyla ters orantılı hesaplar.
 * Savunma puanı =0 iken tam kapasite çalarlar; savunma arttıkça çalınan eşya azalır;
 * tam savunma eşiğinde (FULL_DEFENSE_SCORE) çalınan eşya 0'a iner.
 */
export function raidStealCapacity(
  rawCarry: number,
  defenseScore: number,
  entryScore: number,
): { capacity: number; savedByDefense: number; reductionPct: number; effectiveDefense: number } {
  const baseDoor = RAID.doorByLevel[0]!;
  const effectiveDefense = Math.max(0, defenseScore + Math.max(0, entryScore - baseDoor) * 0.5);
  if (rawCarry <= 0) {
    return { capacity: 0, savedByDefense: 0, reductionPct: 100, effectiveDefense: round1(effectiveDefense) };
  }
  if (effectiveDefense >= FULL_DEFENSE_SCORE) {
    return { capacity: 0, savedByDefense: rawCarry, reductionPct: 100, effectiveDefense: round1(effectiveDefense) };
  }
  const factor = Math.max(0, 1 - effectiveDefense / FULL_DEFENSE_SCORE);
  const capacity = effectiveDefense <= 0 ? rawCarry : Math.max(1, Math.min(rawCarry, Math.round(rawCarry * factor)));
  const savedByDefense = Math.max(0, rawCarry - capacity);
  const reductionPct = Math.round(((rawCarry - capacity) / rawCarry) * 100);
  return { capacity, savedByDefense, reductionPct, effectiveDefense: round1(effectiveDefense) };
}

export interface RaidPreview {
  detectPct: number;
  entry: number;
  breach: number;
  /** Kapı aşılamazsa geri çekilecekler mi. */
  blocked: boolean;
  attack: number;
  defenseQuiet: number;
  defenseAlert: number;
  /** Ortalama kazanma olasılığı (tuzaklar beklenen değerle). */
  winPct: number;
  capacity: number;
}

/** Rastgelelik olmadan beklenen değerlerle baskın önizlemesi (arayüz için). */
export function previewRaid(squad: AttackSquad, s: ShelterSnapshot): RaidPreview {
  const entry = entryStrength(s);
  let breach = baseBreach(squad);
  let molotov = squad.molotov;
  breach += squad.breachCharge * chargeValue(s);
  while (breach < entry && molotov > 0) {
    breach += RAID.breach.molotov;
    molotov--;
  }
  const shortfall = Math.max(0, entry - breach);
  const blocked = shortfall >= RAID.breachGiveUp || squad.fighters.length === 0;
  const detect = shortfall > 0 ? 1 : detectionChance(squad, s);
  const trapLoss =
    Math.min(s.bearTrap, squad.fighters.length) * RAID.bearTrap.chance * RAID.bearTrap.power +
    Math.min(s.barbedWire, RAID.barbedWire.max) * RAID.barbedWire.power +
    s.shock * RAID.shock.chance * RAID.shock.power;
  const raw = squad.fighters.reduce((sum, f) => sum + f.power, 0) - trapLoss - shortfall * RAID.breachShortfallPenalty;
  const attackQuiet = Math.max(0.5, raw * RAID.surpriseBonus + molotov * RAID.molotov.attack);
  const attackAlert = Math.max(0.5, raw + molotov * RAID.molotov.attack);
  const defenseQuiet = defensePower(s, false);
  const awake = s.defenders.length;
  const defenseAlert = defensePower(s, true) + Math.min(s.molotov, awake) * RAID.molotov.defense;
  const win = blocked ? 0 : (1 - detect) * winChanceOf(attackQuiet, defenseQuiet) + detect * winChanceOf(attackAlert, defenseAlert);
  return {
    detectPct: Math.round(detect * 100),
    entry: round1(entry),
    breach: round1(breach),
    blocked,
    attack: round1(raw + molotov * RAID.molotov.attack),
    defenseQuiet: round1(defenseQuiet),
    defenseAlert: round1(defenseAlert),
    winPct: Math.round(win * 100),
    capacity: squad.fighters.reduce((sum, f) => sum + f.carry, 0),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ---------------------------------------------------------------------------
// Çözümleme
// ---------------------------------------------------------------------------

/** Oyuncular arası baskına özgü katlar (tek oyunculu baskınlar varsayılanla değişmez). */
export interface RaidOptions {
  /** Savunanın evinde olmanın getirdiği güç katı. */
  defenseMult?: number;
  /** Taşınabilecek ganimetin katı (aynı sığınağa üst üste baskında azalır). */
  lootMult?: number;
  /**
   * Savunma puanı ganimeti kıssın mı (oyuncunun kendi evi için; varsayılan açık).
   * Bot sığınaklar yenildiğinde kapalıdır: savunmaları zaten aşılmıştır ve kademe 2-3 sığınakların
   * yüksek savunma puanı kazanılan baskını her seferinde eli boş bırakıyordu.
   */
  defenseLootCap?: boolean;
}

export function resolveRaid(squad: AttackSquad, s: ShelterSnapshot, rng: Rng, opts: RaidOptions = {}): RaidOutcome {
  const out: RaidOutcome = {
    detected: false,
    breached: false,
    success: false,
    entry: entryStrength(s),
    breachPower: 0,
    attackPower: 0,
    defensePower: 0,
    winChance: 0,
    attackerHurt: [],
    defenderHurt: [],
    loot: {},
    hiddenSaved: 0,
    savedByDefense: 0,
    trapped: { bearTrap: 0, wire: 0, shock: 0 },
    spent: { attacker: { molotov: 0, breachCharge: 0 }, defender: { molotov: 0, bearTrap: 0, ammo: {} } },
    identified: false,
  };
  if (squad.fighters.length === 0) return out;

  const power = new Map(squad.fighters.map((f) => [f.id, f.power]));
  const hurt = new Map<string, number>();
  const hit = (f: RaidFighter, range: readonly [number, number]) => {
    const dmg = Math.max(1, Math.round(rng.int(range[0], range[1]) * f.mitigation));
    hurt.set(f.id, (hurt.get(f.id) ?? 0) + dmg);
  };

  // 1. Yaklaşma
  out.detected = rng.chance(detectionChance(squad, s));

  // 2. Giriş: önce aletler, yetmezse patlayıcı, sonra molotof
  let breach = baseBreach(squad);
  let charges = squad.breachCharge;
  let molotov = squad.molotov;
  while (breach < out.entry && charges > 0) {
    breach += chargeValue(s);
    charges--;
    out.spent.attacker.breachCharge++;
    out.detected = true; // patlama sessiz olmaz
  }
  while (breach < out.entry && molotov > 0) {
    breach += RAID.breach.molotov;
    molotov--;
    out.spent.attacker.molotov++;
  }
  out.breachPower = breach;
  const shortfall = Math.max(0, out.entry - breach);
  if (shortfall > 0) out.detected = true; // kapıyı zorlamak gürültü yapar

  // 3. Tuzaklar (kapıya kadar gelen herkes tuzaklardan geçer)
  let trapLoss = 0;
  const bearTraps = Math.min(s.bearTrap, squad.fighters.length);
  for (let i = 0; i < bearTraps; i++) {
    if (!rng.chance(RAID.bearTrap.chance)) continue;
    const f = rng.pick(squad.fighters);
    hit(f, RAID.bearTrap.damage);
    power.set(f.id, Math.max(0.5, (power.get(f.id) ?? 0) - RAID.bearTrap.power));
    out.trapped.bearTrap++;
    out.spent.defender.bearTrap++;
  }
  const wires = Math.min(s.barbedWire, RAID.barbedWire.max);
  for (let i = 0; i < wires; i++) {
    const f = rng.pick(squad.fighters);
    hit(f, RAID.barbedWire.damage);
    trapLoss += RAID.barbedWire.power;
    out.trapped.wire++;
  }
  for (let i = 0; i < s.shock; i++) {
    if (!rng.chance(RAID.shock.chance)) continue;
    trapLoss += RAID.shock.power;
    out.trapped.shock++;
  }

  if (shortfall >= RAID.breachGiveUp) {
    // Kapı dayandı: geri çekildiler.
    out.attackerHurt = squad.fighters
      .filter((f) => hurt.has(f.id))
      .map((f) => ({ id: f.id, name: f.name, damage: hurt.get(f.id)! }));
    out.identified = s.trapAlarm > 0 || rng.chance(0.35);
    return out;
  }
  out.breached = true;

  // 4. Çatışma
  const raw = [...power.values()].reduce((a, b) => a + b, 0) - trapLoss - shortfall * RAID.breachShortfallPenalty;
  out.spent.attacker.molotov += molotov;
  out.attackPower = Math.max(0.5, raw * (out.detected ? 1 : RAID.surpriseBonus) + molotov * RAID.molotov.attack);

  let defense = defensePower(s, out.detected);
  const fighting = s.defenders.filter((d) => d.awake || out.detected);
  if (out.detected && s.molotov > 0) {
    const thrown = Math.min(s.molotov, fighting.length);
    defense += thrown * RAID.molotov.defense;
    out.spent.defender.molotov = thrown;
  }
  for (const d of fighting) {
    if (d.ammo) out.spent.defender.ammo[d.ammo] = (out.spent.defender.ammo[d.ammo] ?? 0) + 1;
  }
  defense *= opts.defenseMult ?? 1;
  out.defensePower = defense;
  out.winChance = winChanceOf(out.attackPower, defense);
  out.success = rng.chance(out.winChance);

  // Yaralanmalar
  const attackerP = out.success ? RAID.injury.winner : RAID.injury.loser;
  for (const f of squad.fighters) {
    if (rng.chance(attackerP)) hit(f, RAID.injury.damage);
  }
  out.attackerHurt = squad.fighters
    .filter((f) => hurt.has(f.id))
    .map((f) => ({ id: f.id, name: f.name, damage: hurt.get(f.id)! }));
  const defenderP = out.success ? RAID.injury.loser : RAID.injury.winner;
  for (const d of fighting) {
    if (rng.chance(defenderP)) {
      out.defenderHurt.push({
        id: d.id,
        name: d.name,
        damage: Math.max(1, Math.round(rng.int(RAID.injury.damage[0], RAID.injury.damage[1]) * d.mitigation)),
      });
    }
  }

  out.identified = (s.alarmOnline && s.trapAlarm > 0) || (out.detected && rng.chance(0.6)) || (!out.success && rng.chance(0.5));

  // 5. Ganimet (Savunma puanı ile ters orantılı soygun kapasitesi; tam savunmada sıfırlanır)
  if (out.success) {
    const capacityShare = out.winChance >= 0.75 ? 1 : 0.75;
    const rawCarry = Math.floor(squad.fighters.reduce((sum, f) => sum + f.carry, 0) * capacityShare);
    const stealInfo =
      opts.defenseLootCap === false
        ? { capacity: rawCarry, savedByDefense: 0 }
        : raidStealCapacity(rawCarry, out.defensePower, out.entry);
    let capacity = Math.floor(stealInfo.capacity * (opts.lootMult ?? 1));
    out.savedByDefense = stealInfo.savedByDefense;
    const share = hiddenShare(s.hiddenStash);
    const open: Partial<Record<ItemId, number>> = {};
    for (const id of ITEM_IDS) {
      const qty = s.stash[id] ?? 0;
      if (qty <= 0 || RAID_UNSTEALABLE.includes(id)) continue;
      const hidden = Math.floor(qty * share);
      const free = qty - hidden - (s.reserved[id] ?? 0);
      if (free <= 0) continue;
      out.hiddenSaved += hidden;
      open[id] = Math.min(free, Math.max(1, Math.ceil(qty * RAID.maxStackShare)));
    }
    while (capacity > 0) {
      const pool = (Object.keys(open) as ItemId[]).filter((id) => (open[id] ?? 0) > 0);
      if (pool.length === 0) break;
      // Değerli eşyaya yönelirler: değer ağırlıklı seçim.
      const total = pool.reduce((sum, id) => sum + ITEMS[id].baseValue, 0);
      let r = rng.next() * total;
      let picked = pool[pool.length - 1]!;
      for (const id of pool) {
        r -= ITEMS[id].baseValue;
        if (r <= 0) {
          picked = id;
          break;
        }
      }
      open[picked] = (open[picked] ?? 1) - 1;
      out.loot[picked] = (out.loot[picked] ?? 0) + 1;
      capacity--;
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Anlık görüntü kurucuları
// ---------------------------------------------------------------------------

type CombatState = Pick<GameState, 'inventory' | 'weaponUpgrades'> & Partial<GameState>;

function mitigationOf(c: Pick<Character, 'equipment'>): number {
  const a = c.equipment?.armor;
  return a && a !== 'none' ? ARMORS[a].mitigation : 1;
}

/** Baskına giden bir karakter. */
export function fighterFromCharacter(c: Character, weapon: WeaponChoice, hasAmmo: boolean, state: CombatState): RaidFighter {
  const tool = c.equipment.tool;
  const armor = c.equipment.armor;
  const doc = doctrineBonus(state);
  let stealth = doc.stealthBonus;
  if (tool === 'nightScope') stealth += RAID.detect.scope;
  if (c.traits.includes('silentStep') || c.archetype === 'student') stealth += RAID.detect.silentStep;
  let breach = RAID.breach.base + doc.breachBonus;
  if (tool === 'crowbar') breach += RAID.breach.crowbar;
  else if (tool === 'shovel') breach += RAID.breach.shovel;
  else if (tool === 'lockpick') breach += RAID.breach.lockpick;
  if (c.archetype === 'mechanic' || c.archetype === 'engineer') breach += 0.5;
  return {
    id: c.id,
    name: c.name,
    power: combatPower(c, weapon, hasAmmo, state as GameState),
    breach,
    noise: (weapon === 'none' ? 0 : WEAPONS[weapon].noise) + (armor && armor !== 'none' ? ARMORS[armor].noise : 0),
    stealth,
    mitigation: mitigationOf(c),
    carry: carryCapacity(c, state as GameState),
  };
}

/** Evde kalan bir karakter (nöbetçi ya da uyuyan). */
export function defenderFromCharacter(
  c: Character,
  weapon: WeaponChoice,
  hasAmmo: boolean,
  awake: boolean,
  state: CombatState,
): ShelterDefender {
  const mult = weapon === 'none' ? 1 : WEAPONS[weapon].homeMult;
  const guardRank = awake ? skillRank(c, 'guard') : 0;
  const doc = doctrineBonus(state);
  // Nöbetçi kahveyle uyanık kalır (depoda kahve varsa).
  const coffee = awake && ((state as GameState).inventory?.coffee ?? 0) > 0 ? ITEM_ROLES.coffeeGuard.detect : 0;
  const counterIntel = awake && state.doctrine === 'shadow' && (state.doctrineLevel ?? 1) >= 2 ? 0.12 : 0;
  const vigilance = (guardRank > 0 ? MASTERY.guardDetect[guardRank] : 0) + coffee + counterIntel;
  return {
    id: c.id,
    name: c.name,
    power:
      combatPower(c, weapon, hasAmmo, state as GameState) *
      (weapon === 'none' ? 1 : hasAmmo || !WEAPONS[weapon].ammo ? mult : 1) *
      (1 + MASTERY.guardPower[guardRank]) *
      doc.defenseMult,
    awake,
    ...(vigilance > 0 ? { vigilance } : {}),
    mitigation: mitigationOf(c),
    ammo: hasAmmo && weapon !== 'none' ? WEAPONS[weapon].ammo : undefined,
  };
}

/** Oyuncunun kendi sığınağının bu geceki anlık görüntüsü. */
export function homeSnapshot(
  state: GameState,
  alloc: WeaponAllocation,
  name = 'Sığınağın',
  allyDefenders: ShelterDefender[] = [],
): ShelterSnapshot {
  const active = state.characters.filter((c) => c.status === 'active');
  const home = active.filter((c) => !(c.id in alloc.scavengers) && !isBroken(c));
  const defenders = [
    ...home.map((c) => {
      const w = alloc.defenders[c.id] ?? { weapon: 'none' as WeaponChoice, hasAmmo: false };
      return defenderFromCharacter(c, w.weapon, w.hasAmmo, c.orders.night.kind === 'guard', state);
    }),
    ...allyDefenders,
  ];
  const reserved: Inventory = {};
  for (const c of home) {
    const w = alloc.defenders[c.id]?.weapon;
    if (w && w !== 'none') reserved[w] = (reserved[w] ?? 0) + 1;
  }
  for (const c of active) {
    const a = c.equipment.armor;
    if (a && a !== 'none') reserved[a] = Math.min(state.inventory[a] ?? 0, (reserved[a] ?? 0) + 1);
  }
  const alarmOnline =
    (state.structures.trapAlarm ?? 0) > 0 &&
    (state.powerSwitches?.trapAlarm ?? true) &&
    state.powerStorage >= 5;
  const floodlightOnline =
    (state.structures.floodlight ?? 0) > 0 &&
    (state.powerSwitches?.floodlight ?? true) &&
    state.powerStorage >= 5;
  const level = (id: 'steelDoor' | 'hiddenStash') => ((state.structures[id] ?? 0) > 0 ? (state.structureLevels?.[id] ?? 1) : 0);
  return {
    id: 'home',
    name,
    defenders,
    steelDoor: level('steelDoor'),
    barricade: state.structures.barricade ?? 0,
    trapAlarm: state.structures.trapAlarm ?? 0,
    alarmOnline,
    floodlight: floodlightOnline,
    hiddenStash: level('hiddenStash'),
    bearTrap: state.inventory.bearTrap ?? 0,
    barbedWire: state.inventory.barbedWire ?? 0,
    shock: (state.powerSwitches?.trapAlarm ?? true) && state.powerStorage > 0 ? (state.inventory.shockTrapMod ?? 0) : 0,
    molotov: state.inventory.molotov ?? 0,
    stash: state.inventory,
    reserved,
  };
}

/** Bot sığınağın gece savunması. Gün ilerledikçe biraz güçlenir. */
export function rivalSnapshot(r: RivalShelter, day: number): ShelterSnapshot {
  const growth = Math.floor(day / 12) * 0.4;
  const defenders: ShelterDefender[] = [];
  for (let i = 0; i < r.crew; i++) {
    const weapon: WeaponChoice = r.defense.arms[i] ?? 'none';
    const w = weapon === 'none' ? null : WEAPONS[weapon];
    const hasAmmo = !w?.ammo || (r.stash[w.ammo] ?? 0) > 0;
    const base = 1.2 + r.tier * 0.3 + growth;
    const wp = w ? (hasAmmo ? w.power : w.dryPower) * (hasAmmo ? w.homeMult : 1) : 0;
    const armored = i < r.defense.armor;
    defenders.push({
      id: `${r.id}_${i}`,
      name: i === 0 ? r.leader : `${r.name} sakini`,
      power: base + wp + (armored ? ARMORS.armorVest.power : 0),
      awake: i < Math.ceil(r.tier / 2),
      mitigation: armored ? ARMORS.armorVest.mitigation : 1,
      ammo: w?.ammo && hasAmmo ? w.ammo : undefined,
    });
  }
  const reserved: Inventory = {};
  for (const w of r.defense.arms) if (w !== 'none') reserved[w] = (reserved[w] ?? 0) + 1;
  return {
    id: r.id,
    name: r.name,
    defenders,
    steelDoor: r.defense.steelDoor,
    barricade: r.defense.barricade,
    trapAlarm: r.defense.trapAlarm,
    alarmOnline: r.defense.trapAlarm > 0,
    floodlight: r.defense.floodlight,
    hiddenStash: r.defense.hiddenStash,
    bearTrap: r.defense.bearTrap,
    barbedWire: r.defense.barbedWire,
    shock: 0,
    molotov: r.defense.molotov,
    stash: r.stash,
    reserved,
  };
}

/** Bot sığınağın misilleme ekibi. */
export function rivalSquad(r: RivalShelter, day: number): AttackSquad {
  const size = Math.max(2, Math.min(r.crew - 1, 1 + r.tier));
  const growth = Math.floor(day / 12) * 0.4;
  const fighters: RaidFighter[] = [];
  for (let i = 0; i < size; i++) {
    const weapon: WeaponChoice = r.defense.arms[i] ?? 'none';
    const w = weapon === 'none' ? null : WEAPONS[weapon];
    fighters.push({
      id: `${r.id}_raider_${i}`,
      name: i === 0 ? r.leader : `${r.name} adamı`,
      power: 1.8 + r.tier * 0.35 + growth + (w ? w.power : 0),
      breach: RAID.breach.base + r.tier * 0.8,
      noise: w?.noise ?? 0,
      stealth: 0,
      mitigation: i < r.defense.armor ? ARMORS.armorVest.mitigation : 1,
      carry: 6,
    });
  }
  return { name: r.name, fighters, molotov: Math.min(1, r.defense.molotov), breachCharge: r.tier >= 3 ? 1 : 0 };
}

/** Kimliği belirsiz şehir yağmacıları: sayı, teçhizat ve güç gün ilerledikçe ve zorluğa göre sertleşir. */
export function npcRaiders(day: number, rng: Rng, difficulty: DifficultyMode = 'standard'): AttackSquad {
  const profile = difficultyProfile(difficulty);
  const late = lateSiegeFactor(day);
  // Gece tehdidi arttıkça yağmacı ekibi büyür; son kuşatma haftalarında organize çeteler gelir.
  const lateBonus = day >= 32 && difficulty === 'hardcore' ? 1 : 0;
  const size = 2 + raiderExtra(day, rng.next()) + lateBonus;
  const armedP = Math.min(0.92, 0.22 + day * 0.018 + (difficulty === 'hardcore' ? 0.14 : 0));
  const fighters: RaidFighter[] = [];
  for (let i = 0; i < size; i++) {
    fighters.push(npcRaider(i, day, rng.next(), rng.chance(armedP), rng.chance(0.5 + late * 0.25), profile.raiderPowerMult));
  }
  const molotovChance = (day >= 14 ? 0.3 + late * 0.35 : 0) + (difficulty === 'hardcore' ? 0.12 : 0);
  const breachChance = (day >= 18 ? 0.24 + late * 0.36 : 0) + (difficulty === 'hardcore' ? 0.12 : 0);
  return {
    name: day >= 30 ? 'Kuşatma Yağma Çetesi' : 'Yağmacılar',
    fighters,
    molotov: day >= 14 && rng.chance(Math.min(0.85, molotovChance)) ? (day >= 34 && difficulty === 'hardcore' ? 2 : 1) : 0,
    breachCharge: day >= 18 && rng.chance(Math.min(0.8, breachChance)) ? 1 : 0,
  };
}

/** Bugün kapıya gelebilecek ortalama yağmacı ekibi (önizleme için, rastgelelik yok). */
export function typicalRaiders(day: number, difficulty: DifficultyMode = 'standard'): AttackSquad {
  const profile = difficultyProfile(difficulty);
  const lateBonus = day >= 32 && difficulty === 'hardcore' ? 1 : 0;
  const size = 2 + raiderExtra(day, 0.5) + lateBonus;
  const armedP = Math.min(0.92, 0.22 + day * 0.018 + (difficulty === 'hardcore' ? 0.14 : 0));
  const fighters = Array.from({ length: size }, (_, i) =>
    npcRaider(i, day, 0.5, armedP >= 0.45, i % 2 === 0, profile.raiderPowerMult),
  );
  return {
    name: day >= 30 ? 'Kuşatma Yağma Çetesi' : 'Yağmacılar',
    fighters,
    molotov: day >= 26 ? 1 : 0,
    breachCharge: day >= 30 ? 1 : 0,
  };
}

function npcRaider(
  i: number,
  day: number,
  roll: number,
  armed: boolean,
  crowbar: boolean,
  powerMult = 1,
): RaidFighter {
  const late = lateSiegeFactor(day);
  return {
    id: `npc_${i}`,
    name: 'yağmacı',
    power: (0.75 + roll * 1.0 + day * 0.025 + late * 0.7 + (armed ? 1.25 : 0.6)) * powerMult,
    breach: RAID.breach.base + (crowbar ? RAID.breach.crowbar : 0.5) + late * 0.45,
    noise: armed ? 1 : 0,
    stealth: 0.05,
    mitigation: day >= 32 && armed ? 0.85 : 1,
    carry: day >= 25 ? 4 : 3,
  };
}

/** Bot sığınağa neden baskın yapılamayacağı; yapılabiliyorsa null. */
export function rivalRaidBlocker(r: RivalShelter | undefined, day: number): string | null {
  if (!r) return 'hedef sığınak bulunamadı';
  if (day <= RAID_GRACE_DAYS) return `ilk ${RAID_GRACE_DAYS} gün şehirde kimse kimsenin kapısına dayanmıyor`;
  if (r.shieldUntil >= day) return `geçen baskından sonra nöbeti ikiye katlamışlar (${r.shieldUntil - day + 1} gece daha)`;
  return null;
}

/** Gözcü notları geçerli mi (savunması görünür). */
export function hasRivalIntel(r: RivalShelter, day: number): boolean {
  return (r.intelUntil ?? -1) >= day;
}

/** Arayüzün kaba savunma etiketi. */
export function defenseTier(s: ShelterSnapshot): 'Düşük' | 'Orta' | 'Yüksek' | 'Tahkimatlı' {
  const score = defensePower(s, true) + entryStrength(s) * 0.5 + s.bearTrap + s.barbedWire * 0.5;
  if (score >= 26) return 'Tahkimatlı';
  if (score >= 16) return 'Yüksek';
  if (score >= 9) return 'Orta';
  return 'Düşük';
}


/**
 * Seçilen kişilerle bir bot sığınağa baskının önizlemesi. Silah, kişinin gece emrindeki (yoksa kuşandığı)
 * silahtır; cephane depoda varsa dolu sayılır.
 */
export function previewRivalRaid(
  state: GameState,
  rivalId: string,
  charIds: string[],
  kit: { molotov?: number; breachCharge?: number } = {},
): RaidPreview | null {
  const rival = (state.rivals ?? []).find((r) => r.id === rivalId);
  if (!rival) return null;
  const fighters = state.characters
    .filter((c) => charIds.includes(c.id) && c.status === 'active')
    .map((c) => {
      const night = c.orders.night;
      const weapon: WeaponChoice =
        night.kind === 'raidPlayer' || night.kind === 'scavenge' ? night.weapon : c.equipment.weapon;
      const usable: WeaponChoice = weapon !== 'none' && (state.inventory[weapon] ?? 0) > 0 ? weapon : 'none';
      const ammo = usable === 'none' ? undefined : WEAPONS[usable].ammo;
      return fighterFromCharacter(c, usable, !ammo || (state.inventory[ammo] ?? 0) > 0, state);
    });
  const squad: AttackSquad = {
    name: 'Ekibin',
    fighters,
    molotov: Math.min(kit.molotov ?? 0, state.inventory.molotov ?? 0),
    breachCharge: Math.min(kit.breachCharge ?? 0, state.inventory.breachCharge ?? 0),
  };
  return previewRaid(squad, rivalSnapshot(rival, state.day));
}

// ---------------------------------------------------------------------------
// Çok oyunculu sunucu yardımcıları
// ---------------------------------------------------------------------------

const clampNum = (v: unknown, lo: number, hi: number, dflt: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : dflt;
  return Math.max(lo, Math.min(hi, n));
};

/**
 * İstemciden gelen saldırı ekibini sınırlar içine çeker. Sunucu, oyuncunun tam durumunu tutana kadar
 * ekip istemciden gelir; bu yüzden olanaksız değerler (dev güç, 20 kişilik ekip) burada kırpılır.
 */
export function sanitizeSquad(input: unknown): AttackSquad | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Partial<AttackSquad>;
  if (!Array.isArray(raw.fighters) || raw.fighters.length === 0) return null;
  const fighters: RaidFighter[] = raw.fighters.slice(0, 6).map((f, i) => ({
    id: String(f?.id ?? `f${i}`).slice(0, 40),
    name: String(f?.name ?? 'Baskıncı').slice(0, 40),
    power: clampNum(f?.power, 0.5, 14, 2),
    breach: clampNum(f?.breach, 0, 4, RAID.breach.base),
    noise: clampNum(f?.noise, 0, 4, 1),
    stealth: clampNum(f?.stealth, 0, RAID.detect.scope + RAID.detect.silentStep, 0),
    mitigation: clampNum(f?.mitigation, ARMORS.riotGear.mitigation, 1, 1),
    carry: Math.round(clampNum(f?.carry, 1, 20, 8)),
  }));
  return {
    name: String(raw.name ?? 'Baskıncılar').slice(0, 60),
    fighters,
    molotov: Math.round(clampNum(raw.molotov, 0, 4, 0)),
    breachCharge: Math.round(clampNum(raw.breachCharge, 0, 3, 0)),
  };
}

/** Anlık görüntüsü olmayan (eski istemci ya da sahte) sığınak için savunma puanından türetilmiş görüntü. */
export function syntheticSnapshot(id: string, name: string, survivors: number, defenseScore: number, stash: Inventory, hasAlarm: boolean): ShelterSnapshot {
  const n = Math.max(1, Math.min(8, Math.round(survivors)));
  const per = Math.max(1, defenseScore) / Math.max(1, n * 0.7);
  return {
    id,
    name,
    defenders: Array.from({ length: n }, (_, i) => ({ id: `${id}_${i}`, name: `${name} sakini`, power: per, awake: i === 0, mitigation: 1 })),
    steelDoor: 0,
    barricade: Math.min(3, Math.floor(defenseScore / 6)),
    trapAlarm: hasAlarm ? 1 : 0,
    alarmOnline: hasAlarm,
    floodlight: false,
    hiddenStash: 0,
    bearTrap: 0,
    barbedWire: 0,
    shock: 0,
    molotov: 0,
    stash: { ...stash },
    reserved: {},
  };
}
