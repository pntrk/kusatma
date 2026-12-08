// Kurallar motorunun iç yardımcıları. Dışa açık API değildir (index.ts bunları dışa aktarmaz).
import { ARCHETYPES } from './content';
import { activeCharacters, levelForXp } from './helpers';
import type { ArchetypeId, Character, CharacterRelationship, GameState, Inventory, ItemId, Newcomer, TraitId } from './types';
import { Rng } from './rng';

export function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function addItem(inv: Inventory, item: ItemId, qty = 1): void {
  inv[item] = (inv[item] ?? 0) + qty;
}

export function removeItem(inv: Inventory, item: ItemId, qty = 1): boolean {
  const have = inv[item] ?? 0;
  if (have < qty) return false;
  const next = have - qty;
  if (next <= 0) {
    delete inv[item];
  } else {
    inv[item] = next;
  }
  return true;
}

/**
 * Zırh, alet ve çanta kişiye takılı tek bir eşyadır: stokta kalandan fazla kişide takılı olamaz.
 * Satış, baskın ya da ikilemde eşya giderse fazlası (listenin sonundakilerden başlayarak) çıkarılır.
 * Silahlar burada değil, gece silah dağıtımında stoka göre paylaştırılır.
 */
export function releaseMissingEquipment(characters: Character[], inv: Inventory): Character[] {
  const used: Partial<Record<ItemId, number>> = {};
  return characters.map((c) => {
    if (c.status !== 'active') return c;
    let equipment = c.equipment;
    for (const slot of ['armor', 'tool', 'pack'] as const) {
      const item = equipment[slot];
      if (!item || item === 'none') continue;
      const id = item as ItemId;
      const n = (used[id] ?? 0) + 1;
      if (n > (inv[id] ?? 0)) {
        equipment = { ...equipment, [slot]: 'none' };
      } else {
        used[id] = n;
      }
    }
    return equipment === c.equipment ? c : { ...c, equipment };
  });
}

export function generateTraderStock(rng: Rng, day: number): Inventory {
  const stock: Inventory = {
    canned: rng.int(2, 4),
    rawFood: rng.int(2, 5),
    cleanWater: rng.int(2, 5),
    wood: rng.int(3, 6),
    scrap: rng.int(3, 6),
    parts: rng.int(1, 3),
    cloth: rng.int(2, 4),
    bandage: rng.int(1, 3),
    meds: rng.int(1, 2),
    cigarettes: rng.int(1, 3),
    coffee: rng.int(1, 3),
    seeds: rng.int(1, 3),
    fuel: rng.int(1, 2),
  };
  if (day >= 3 || rng.chance(0.5)) {
    stock.ammo = rng.int(2, 5);
    stock.antibiotics = rng.int(1, 2);
  }
  if (rng.chance(0.45)) {
    stock.insulin = 1;
    stock.painkillers = rng.int(1, 2);
  }
  if (rng.chance(0.4)) {
    stock.battery = rng.int(1, 2);
    stock.weaponParts = 1;
  }
  if (day >= 6 && rng.chance(0.3)) {
    stock.pistol = 1;
  }
  if (rng.chance(0.35)) {
    stock.shells = rng.int(2, 4);
    stock.bolts = rng.int(3, 6);
  }
  if (day >= 4 && rng.chance(0.25)) {
    stock.machete = 1;
  }
  if (day >= 8 && rng.chance(0.2)) {
    stock.crossbow = 1;
  }
  return stock;
}

export function createCharacter(
  rng: Rng,
  id: string,
  joinedDay: number,
  forcedArchetype?: ArchetypeId,
  usedArchetypes: Set<ArchetypeId> = new Set(),
): Character {
  const allArchetypes = Object.keys(ARCHETYPES) as ArchetypeId[];
  const availableArchs = allArchetypes.filter((a) => !usedArchetypes.has(a));
  const archetype = forcedArchetype ?? rng.pick(availableArchs.length > 0 ? availableArchs : allArchetypes);
  const archDef = ARCHETYPES[archetype];

  const positiveTraits: TraitId[] = ['brave', 'empathetic', 'silentStep', 'strongBack', 'resourceful', 'optimist'];
  const negativeTraits: TraitId[] = ['coward', 'selfish', 'cynic', 'insomniac', 'asthma', 'diabetic'];
  const addictionTraits: TraitId[] = ['smoker', 'coffeeAddict'];

  const traits: TraitId[] = [rng.pick(positiveTraits)];
  if (rng.chance(0.65)) {
    traits.push(rng.pick(rng.chance(0.38) ? addictionTraits : negativeTraits));
  }

  return {
    id,
    name: archDef.canonicalName,
    archetype,
    age: archDef.canonicalAge,
    joinedDay,
    status: 'active',
    traits,
    backstory: archDef.canonicalBackstory,
    hunger: rng.int(12, 24),
    thirst: 15,
    fatigue: rng.int(8, 20),
    health: rng.int(88, 100),
    morale: rng.int(68, 84),
    wound: 0,
    illness: 0,
    specialCondition: 'none',
    brokenDays: 0,
    equipment: {
      weapon: 'none',
      armor: 'none',
      tool: 'none',
      pack: 'none',
    },
    orders: {
      day: { kind: 'rest' },
      night: { kind: 'sleep' },
      eat: 'auto',
      medicine: 'auto',
    },
  };
}

export function createNewcomer(rng: Rng, state: GameState): Newcomer {
  const usedArchs = new Set(state.characters.map((c) => c.archetype));
  const allArchs = Object.keys(ARCHETYPES) as ArchetypeId[];
  const preferred = allArchs.filter((a) => !usedArchs.has(a));
  const chosenArch = rng.pick(preferred.length > 0 ? preferred : allArchs);
  const c = createCharacter(rng, 'tmp', state.day, chosenArch, usedArchs);
  return {
    name: c.name,
    age: c.age,
    archetype: c.archetype,
    traits: c.traits,
    backstory: c.backstory,
  };
}

export function syncRelationships(
  rng: Rng,
  characters: Character[],
  existing: CharacterRelationship[],
  moralDeltaToday: number,
): CharacterRelationship[] {
  const active = characters.filter((c) => c.status === 'active');
  const byKey = new Map(existing.map((r) => [r.pairKey, r]));
  const result: CharacterRelationship[] = [];

  const dialoguesBonded = [
    'Gece nöbetinde eski günlerden konuşup birbirlerine moral verdiler.',
    'Sıcak çorbayı paylaşırken kuşatma bitince yeniden buluşmaya söz verdiler.',
    'Yaraları sararken sessiz bir dayanışma kurdular.',
  ];
  const dialoguesNeutral = [
    'Bodrumdaki iş bölümünü sakin bir şekilde yürüttüler.',
    'Az konuşup eldeki erzağı idareli kullanmaya odaklandılar.',
  ];
  const dialoguesTense = [
    'Azalan tayın ve gece riski yüzünden aralarında soğuk bir tartışma geçti.',
    'Gece keşfinde verilen kararlar yüzünden birbirlerine mesafeliler.',
  ];

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]!;
      const b = active[j]!;
      const pairKey = [a.id, b.id].sort().join(':');
      const prev = byKey.get(pairKey);
      let affinity = prev ? prev.affinity : 10;

      // Aynı gündüz veya gece görevinde birlikte çalışma bağı artırır
      if (a.orders.day.kind === b.orders.day.kind && a.orders.day.kind !== 'rest') {
        affinity += 4;
      }
      if (a.orders.night.kind === 'guard' && b.orders.night.kind === 'guard') {
        affinity += 5;
      }
      if (a.traits.includes('optimist') || b.traits.includes('optimist')) {
        affinity += 2;
      }
      if ((a.traits.includes('empathetic') || b.traits.includes('empathetic')) && moralDeltaToday < 0) {
        affinity -= 6;
      }
      if ((a.traits.includes('selfish') || b.traits.includes('selfish')) && (a.hunger >= 60 || b.hunger >= 60)) {
        affinity -= 5;
      }

      affinity = clamp(affinity, -100, 100);
      const status: CharacterRelationship['status'] =
        affinity >= 35 ? 'bonded' : affinity >= -10 ? 'neutral' : affinity >= -45 ? 'tense' : 'conflicted';

      const lastDialogue =
        prev && !rng.chance(0.35)
          ? prev.lastDialogue
          : status === 'bonded'
            ? rng.pick(dialoguesBonded)
            : status === 'neutral'
              ? rng.pick(dialoguesNeutral)
              : rng.pick(dialoguesTense);

      result.push({
        pairKey,
        charA: a.id,
        charB: b.id,
        affinity,
        status,
        lastDialogue,
      });
    }
  }

  return result;
}

export function computeSeasonScore(state: GameState): number {
  const active = activeCharacters(state);
  const lvl = levelForXp(state.xp);
  const factionBonus = Object.values(state.factions ?? {}).reduce((s, f) => s + Math.max(0, f.reputation), 0);
  return active.length * 100 + state.moralRecord * 15 + state.helped * 20 + lvl * 10 + factionBonus;
}
