/**
 * Oyuncular arası baskın: iki oyuncunun gerçek durumu üzerinden çözülür ve iki tarafın deposunu
 * aynı anda değiştirir. Saldıranın aldığı her eşya savunanın deposundan düşer (eşya yoktan var olmaz).
 * Saf ve tohumlu; sunucu çağırır, istemci yalnızca sonucu görür.
 */
import { RAID } from './content';
import { activeCharacters, allocateWeapons, ammoOf, count } from './helpers';
import { clamp, reconcileEquipment, removeItem, addItem } from './internal';
import { fighterFromCharacter, homeSnapshot, resolveRaid, type RaidOutcome } from './raid';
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

export interface PvpRaidResult {
  attacker: GameState;
  defender: GameState;
  outcome: RaidOutcome;
  /** Savunanın deposundan gerçekten çıkıp saldırana geçen eşyalar. */
  loot: Inventory;
}

function applyDamage(c: Character, dmg: number): void {
  c.health = clamp(c.health - dmg);
  if (dmg >= 14) c.wound = 2;
  else if (dmg >= 7) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
}

/** Son rapora (sabah raporu) bir satır ekler; hiç rapor yoksa yeni bir rapor açar. */
function pushReport(state: GameState, entry: ReportEntry): GameState['reports'] {
  const latest = state.reports[0];
  if (latest) {
    return [{ ...latest, entries: [entry, ...latest.entries] }, ...state.reports.slice(1)];
  }
  return [{ day: state.day, entries: [entry] }, ...state.reports];
}

/**
 * Bir oyuncunun bir karakteriyle başka bir oyuncunun sığınağına baskını.
 * Ekip sunucudaki gerçek karakter, silah ve mermiden kurulur; savunma savunanın gerçek durumundan.
 */
export function resolvePvpRaid(
  attackerState: GameState,
  attackerName: string,
  charId: string,
  defenderState: GameState,
  defenderName: string,
  rng: Rng,
  itemName: (id: ItemId) => string = (id) => id,
): PvpRaidResult {
  const blocker = pvpRaiderBlocker(attackerState, charId);
  if (blocker) throw new Error(blocker);
  const attacker: GameState = structuredClone(attackerState);
  const defender: GameState = structuredClone(defenderState);
  const raider = attacker.characters.find((c) => c.id === charId)!;

  const weapon = raider.equipment.weapon;
  const usable = weapon !== 'none' && count(attacker.inventory, weapon) > 0 ? weapon : 'none';
  const ammoItem = usable === 'none' ? undefined : ammoOf(usable);
  const hasAmmo = ammoItem ? count(attacker.inventory, ammoItem) > 0 : false;
  const squad = {
    name: attackerName,
    fighters: [fighterFromCharacter(raider, usable, hasAmmo, attacker)],
    molotov: 0,
    breachCharge: 0,
  };

  const snap = homeSnapshot(defender, allocateWeapons(defender), defenderName);
  const outcome = resolveRaid(squad, snap, rng);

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
  const loot: Inventory = {};
  if (outcome.success) {
    for (const [id, q] of Object.entries(outcome.loot) as [ItemId, number][]) {
      const taken = Math.min(q, count(dInv, id));
      if (taken <= 0) continue;
      removeItem(dInv, id, taken);
      loot[id] = taken;
    }
    for (const c of defender.characters) {
      if (c.status !== 'active') continue;
      c.morale = clamp(c.morale - (c.traits.includes('coward') ? 14 : 8));
    }
  }
  defender.characters = reconcileEquipment(defender.characters, dInv);
  const lootLine = (Object.entries(loot) as [ItemId, number][]).map(([id, q]) => `${q} ${itemName(id)}`).join(', ');
  const who = outcome.identified ? attackerName : 'Kimliği belirsiz bir grup';
  defender.reports = pushReport(defender, {
    tone: outcome.success ? 'bad' : 'good',
    tag: 'defense',
    text: outcome.success
      ? `${who} sığınağına baskın yaptı ve savunmayı aştı.${lootLine ? ` Depodan çalınanlar: ${lootLine}.` : ' Depodan bir şey alamadan kaçtılar.'}`
      : `${who} sığınağına baskın yaptı ama ${outcome.breached ? 'nöbetçiler onları püskürttü' : 'kapıyı aşamadı'}.`,
    ...(Object.keys(loot).length > 0 ? { items: { ...loot }, itemKind: 'stolen' as const } : {}),
  });

  // Saldıran: mermi, yara, yorgunluk, ganimet, vicdan.
  const aInv: Inventory = attacker.inventory;
  if (ammoItem && hasAmmo) removeItem(aInv, ammoItem, 1);
  for (const h of outcome.attackerHurt) {
    const c = attacker.characters.find((x) => x.id === h.id);
    if (c) applyDamage(c, h.damage);
  }
  for (const [id, q] of Object.entries(loot) as [ItemId, number][]) addItem(aInv, id, q);
  for (const c of attacker.characters) {
    if (c.status !== 'active') continue;
    const drop = c.id === charId ? 10 : c.traits.includes('empathetic') || c.archetype === 'doctor' ? 12 : 6;
    c.morale = clamp(c.morale - drop);
    if (c.id === charId) c.fatigue = clamp(c.fatigue + RAID.fatigue);
  }
  attacker.characters = reconcileEquipment(attacker.characters, aInv);
  attacker.moralRecord -= 2;
  attacker.xp += outcome.success ? 10 : 3;
  attacker.reports = pushReport(attacker, {
    tone: outcome.success ? 'event' : 'bad',
    tag: 'raid',
    text: outcome.success
      ? `${raider.name}, ${defenderName} sığınağına girdi.${lootLine ? ` Getirilenler: ${lootLine}.` : ' Eli boş döndü.'}`
      : `${raider.name}, ${defenderName} sığınağına giremedi${outcome.breached ? '; içeride püskürtüldü' : '; kapı dayandı'}.`,
    ...(Object.keys(loot).length > 0 ? { items: { ...loot }, itemKind: 'loot' as const } : {}),
  });

  return { attacker, defender, outcome, loot };
}
