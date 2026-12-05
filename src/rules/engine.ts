import {
  ARCHETYPES,
  DILEMMA_TEMPLATES,
  INITIAL_FACTIONS,
  ITEMS,
  ITEM_IDS,
  LOCATIONS,
  LOCATION_IDS,
  RAID_GRACE_DAYS,
  RECIPES_BY_ID,
  STRUCTURES,
} from './content';
import {
  activeCharacters,
  allocateWeapons,
  buyPrice,
  carryCapacity,
  combatPower,
  computeAbundance,
  count,
  craftBlocker,
  dailyPowerBalance,
  hasActiveArchetype,
  homeDefense,
  isBridgeAccessible,
  isBroken,
  isWinter,
  levelForXp,
  maxCharacters,
  raidChance,
  sellPrice,
} from './helpers';
import { Rng } from './rng';
import type {
  ActionResult,
  ArchetypeId,
  ArmorChoice,
  Character,
  CharacterRelationship,
  CityEvent,
  EquipmentDurability,
  GameAction,
  GameState,
  Inventory,
  ItemId,
  Newcomer,
  PackChoice,
  PendingDilemma,
  ReportEntry,
  ToolChoice,
  TraitId,
  WeaponChoice,
} from './types';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function addItem(inv: Inventory, item: ItemId, qty = 1): void {
  inv[item] = (inv[item] ?? 0) + qty;
}

function removeItem(inv: Inventory, item: ItemId, qty = 1): boolean {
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

function generateTraderStock(rng: Rng, day: number): Inventory {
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
  return stock;
}

function createCharacter(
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

function createNewcomer(rng: Rng, state: GameState): Newcomer {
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

function syncRelationships(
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

function computeSeasonScore(state: GameState): number {
  const active = activeCharacters(state);
  const lvl = levelForXp(state.xp);
  const factionBonus = Object.values(state.factions ?? {}).reduce((s, f) => s + Math.max(0, f.reputation), 0);
  return active.length * 100 + state.moralRecord * 15 + state.helped * 20 + lvl * 10 + factionBonus;
}

export function newGame(seed: number): GameState {
  const rng = new Rng(seed);
  const starterArchetypes: ArchetypeId[] = ['mechanic', 'cook', 'doctor', 'journalist', 'veteran'];
  const secondArchetypes: ArchetypeId[] = ['engineer', 'student', 'athlete', 'retiree'];
  const firstArch = rng.pick(starterArchetypes);
  const starter1 = createCharacter(rng, 'c1', 1, firstArch);
  starter1.equipment.weapon = 'knife';
  starter1.equipment.tool = 'crowbar';

  const used = new Set<ArchetypeId>([starter1.archetype]);
  const secondArch = rng.pick(secondArchetypes);
  const starter2 = createCharacter(rng, 'c2', 1, secondArch, used);
  starter2.orders.day = { kind: 'craft' };
  starter2.orders.night = { kind: 'guard' };

  const hasJourno = firstArch === 'journalist' || secondArch === 'journalist';

  const locations = LOCATION_IDS.map((id) => ({
    id,
    stock: { ...LOCATIONS[id].stock },
    lastSeenAbundance: hasJourno ? computeAbundance(id, LOCATIONS[id].stock) : null,
    lastVisitDay: null,
    bridgeCleared: !LOCATIONS[id].acrossBridge,
  }));

  const initialRelationships = syncRelationships(rng, [starter1, starter2], [], 0);

  const state: GameState = {
    version: 2,
    seed,
    rngState: rng.currentState,
    day: 1,
    seasonLength: 45,
    winterStart: 18,
    winterEnd: 30,
    xp: 0,
    moralRecord: 0,
    helped: 0,
    tradeCredit: 10,
    donatedToday: false,
    powerStorage: 32,
    maxPowerStorage: 100,
    bridgeRepaired: false,
    weaponUpgrades: {},
    inventory: {
      canned: 3,
      rawFood: 2,
      vegetables: 1,
      cleanWater: 4,
      wood: 6,
      scrap: 6,
      parts: 3,
      electronics: 2,
      cloth: 3,
      seeds: 2,
      bandage: 2,
      meds: 1,
      antibiotics: 1,
      insulin: 1,
      battery: 2,
      knife: 1,
      crowbar: 1,
      flashlight: 1,
    },
    durability: {
      knife: 100,
      crowbar: 100,
      flashlight: 100,
      pistol: 100,
      rifle: 100,
      armorVest: 100,
      lockpick: 100,
      shovel: 100,
      tacticalPack: 100,
    },
    structures: {
      workbench: 1,
      bed: 1,
      radio: 1,
      solarPanel: 1,
    },
    craftQueue: [],
    characters: [starter1, starter2],
    relationships: initialRelationships,
    pendingNewcomer: null,
    pendingDilemma: null,
    cityEvents: [
      {
        id: 'ev_init_convoy',
        kind: 'convoy',
        title: 'Süpermarket Önünde Dağılmış İkmal',
        description: 'Merkez Bulvar yakınında terk edilmiş bir ikmal römorku görüldü; gıda ve tohum stoğu geçici olarak arttı.',
        targetLocation: 'supermarket',
        daysRemaining: 2,
      },
    ],
    factions: structuredClone(INITIAL_FACTIONS),
    locations,
    trader: {
      stock: generateTraderStock(rng, 1),
      restockDay: 5,
    },
    reports: [
      {
        day: 0,
        entries: [
          {
            tone: 'event',
            text: `${starter1.name} ve ${starter2.name}, eski mahalledeki apartmanın bodrumuna sığındı. Çatıdaki güneş paneli telsizi besliyor; şehirdeki diğer sığınakların sinyalleri duyuluyor.`,
          },
          {
            tone: 'neutral',
            text: 'Nehrin doğu yakasındaki Hastane, Fabrika, AVM ve Kontrol Noktasına geçmek için Yıkık Köprü’nün açılması veya kürek/levye/fraksiyon geçiş izni gerekiyor.',
          },
        ],
      },
    ],
    gameOver: null,
    nextCharSeq: 3,
  };

  state.rngState = rng.currentState;
  return state;
}

export function applyAction(state: GameState, action: GameAction): ActionResult {
  if (state.gameOver) {
    return { ok: false, error: 'Sezon sona erdi. Yeni sezon başlatabilirsin.' };
  }

  switch (action.type) {
    case 'setDayTask': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      if (action.task.kind === 'garden' && (state.structures.garden ?? 0) === 0) {
        return { ok: false, error: 'Önce atölyeden Sebze Bahçesi kurmalısın.' };
      }
      if (action.task.kind === 'radio' && (state.structures.radio ?? 0) === 0) {
        return { ok: false, error: 'Önce Telsiz İstasyonu kurmalısın.' };
      }
      const characters = state.characters.map((c, i) =>
        i === idx ? { ...c, orders: { ...c.orders, day: action.task } } : c,
      );
      return { ok: true, state: { ...state, characters } };
    }

    case 'setNightTask': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      const char = state.characters[idx]!;
      if ((action.task.kind === 'scavenge' || action.task.kind === 'raidPlayer') && isBroken(char)) {
        return { ok: false, error: `${char.name} morali çöktüğü için gece operasyonuna çıkamaz.` };
      }
      if (action.task.kind === 'scavenge' && !isBridgeAccessible(state, action.task.locationId)) {
        return {
          ok: false,
          error: `${LOCATIONS[action.task.locationId].name} Yıkık Köprü'nün öte yakasında. Köprüyü onarmalı, kürek+levye bulundurmalı veya Askerî/Çete geçiş izni almalısın.`,
        };
      }
      const characters = state.characters.map((c, i) =>
        i === idx ? { ...c, orders: { ...c.orders, night: action.task } } : c,
      );
      return { ok: true, state: { ...state, characters } };
    }

    case 'setEat': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      const characters = state.characters.map((c, i) =>
        i === idx ? { ...c, orders: { ...c.orders, eat: action.eat } } : c,
      );
      return { ok: true, state: { ...state, characters } };
    }

    case 'setMedicine': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      const characters = state.characters.map((c, i) =>
        i === idx ? { ...c, orders: { ...c.orders, medicine: action.medicine } } : c,
      );
      return { ok: true, state: { ...state, characters } };
    }

    case 'setEquipment': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      if (action.value !== 'none' && count(state.inventory, action.value as ItemId) <= 0) {
        return { ok: false, error: `Depoda ${ITEMS[action.value as ItemId]?.name ?? action.value} yok.` };
      }
      const characters = state.characters.map((c, i) => {
        if (i !== idx) return c;
        const equipment = { ...c.equipment };
        if (action.slot === 'weapon') {
          equipment.weapon = action.value as WeaponChoice;
          if (c.orders.night.kind === 'scavenge') {
            return {
              ...c,
              equipment,
              orders: { ...c.orders, night: { ...c.orders.night, weapon: action.value as WeaponChoice } },
            };
          }
        } else if (action.slot === 'armor') {
          equipment.armor = action.value as ArmorChoice;
        } else if (action.slot === 'tool') {
          equipment.tool = action.value as ToolChoice;
        } else if (action.slot === 'pack') {
          equipment.pack = action.value as PackChoice;
        }
        return { ...c, equipment };
      });
      return { ok: true, state: { ...state, characters } };
    }

    case 'repairEquipment': {
      const curDur = state.durability[action.item] ?? 100;
      if (curDur >= 100) return { ok: false, error: 'Bu ekipman zaten tam sağlamlıkta.' };
      const hasMechanic = hasActiveArchetype(state, 'mechanic');
      const costScrap = 1;
      const costParts = hasMechanic ? 0 : 1;
      if (count(state.inventory, 'scrap') < costScrap || count(state.inventory, 'parts') < costParts) {
        return { ok: false, error: `Onarım için ${costScrap} Hurda Metal${costParts ? ' ve 1 Mekanik Parça' : ''} gerekli.` };
      }
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, 'scrap', costScrap);
      if (costParts > 0) removeItem(inv, 'parts', costParts);
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          durability: { ...state.durability, [action.item]: 100 },
          xp: state.xp + 3,
        },
      };
    }

    case 'upgradeWeapon': {
      if (state.weaponUpgrades[action.weapon]) {
        return { ok: false, error: 'Bu silah zaten modifiye edildi.' };
      }
      if ((state.structures.workbench ?? 0) === 0) {
        return { ok: false, error: 'Silah modifikasyonu için Atölye Tezgahı gerekli.' };
      }
      if (count(state.inventory, 'weaponParts') < 1 || count(state.inventory, 'parts') < 1) {
        return { ok: false, error: 'Modifikasyon için 1 Silah Parçası ve 1 Mekanik Parça gerekli.' };
      }
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, 'weaponParts', 1);
      removeItem(inv, 'parts', 1);
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          weaponUpgrades: { ...state.weaponUpgrades, [action.weapon]: true },
          xp: state.xp + 6,
        },
      };
    }

    case 'clearBridge': {
      if (state.bridgeRepaired) return { ok: false, error: 'Yıkık Köprü geçidi zaten açıldı.' };
      if (count(state.inventory, 'wood') < 3 || count(state.inventory, 'scrap') < 3) {
        return { ok: false, error: 'Köprü iskelesini onarmak için 3 Odun ve 3 Hurda Metal gerekli.' };
      }
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, 'wood', 3);
      removeItem(inv, 'scrap', 3);
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          bridgeRepaired: true,
          xp: state.xp + 10,
          locations: state.locations.map((l) => ({ ...l, bridgeCleared: true })),
        },
      };
    }

    case 'resolveDilemma': {
      const dilemma = state.pendingDilemma;
      if (!dilemma) return { ok: false, error: 'Aktif bir ikilem bulunmuyor.' };
      const choice = dilemma.choices.find((c) => c.id === action.choiceId);
      if (!choice) return { ok: false, error: 'Geçersiz seçim.' };

      const inv: Inventory = { ...state.inventory };
      if (choice.costItems) {
        for (const [itemId, need] of Object.entries(choice.costItems) as [ItemId, number][]) {
          if (count(inv, itemId) < need) {
            return { ok: false, error: `Bu seçim için depoda yeterli ${ITEMS[itemId].name} yok.` };
          }
        }
        for (const [itemId, need] of Object.entries(choice.costItems) as [ItemId, number][]) {
          removeItem(inv, itemId, need);
        }
      }
      if (choice.rewardItems) {
        for (const [itemId, qty] of Object.entries(choice.rewardItems) as [ItemId, number][]) {
          addItem(inv, itemId, qty);
        }
      }

      const characters = state.characters.map((c) => {
        if (c.status !== 'active') return c;
        let morale = clamp(c.morale + choice.moraleDelta);
        let health = c.health;
        if (c.name === dilemma.charName && choice.healthDelta) {
          health = clamp(c.health + choice.healthDelta, 1, 100);
        }
        return { ...c, morale, health };
      });

      const factions = { ...state.factions };
      if (choice.factionId && choice.factionDelta) {
        const cur = factions[choice.factionId];
        factions[choice.factionId] = {
          ...cur,
          reputation: clamp(cur.reputation + choice.factionDelta, -100, 100),
        };
      }

      const latestReport = state.reports[0];
      const updatedReports = latestReport
        ? [
            {
              ...latestReport,
              entries: [
                {
                  tone: choice.moralDelta >= 0 ? ('good' as const) : ('bad' as const),
                  text: `[${dilemma.title}] ${choice.summary}`,
                },
                ...latestReport.entries,
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;

      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          characters,
          factions,
          moralRecord: state.moralRecord + choice.moralDelta,
          helped: choice.moralDelta > 0 ? state.helped + 1 : state.helped,
          xp: state.xp + 6,
          pendingDilemma: null,
          reports: updatedReports,
        },
      };
    }

    case 'factionAction': {
      const faction = state.factions[action.factionId];
      if (!faction) return { ok: false, error: 'Fraksiyon bulunamadı.' };
      const inv: Inventory = { ...state.inventory };
      const factions = { ...state.factions };
      let powerStorage = state.powerStorage;
      let moralRecord = state.moralRecord;
      let helped = state.helped;

      if (action.actionKind === 'bribe') {
        if (count(inv, 'cigarettes') < 2 && count(inv, 'coffee') < 2) {
          return { ok: false, error: 'Haraç/hediye için en az 2 Sigara veya 2 Kahve gerekli.' };
        }
        if (count(inv, 'cigarettes') >= 2) removeItem(inv, 'cigarettes', 2);
        else removeItem(inv, 'coffee', 2);
        factions[action.factionId] = {
          ...faction,
          reputation: clamp(faction.reputation + 15, -100, 100),
        };
      } else if (action.actionKind === 'aid') {
        if (count(inv, 'bandage') < 1 && count(inv, 'canned') < 1) {
          return { ok: false, error: 'Yardım paketi için 1 Bandaj veya 1 Konserve gerekli.' };
        }
        if (count(inv, 'bandage') >= 1) removeItem(inv, 'bandage', 1);
        else removeItem(inv, 'canned', 1);
        addItem(inv, 'seeds', 2);
        factions[action.factionId] = {
          ...faction,
          reputation: clamp(faction.reputation + 15, -100, 100),
        };
        moralRecord += 1;
        helped += 1;
      } else if (action.actionKind === 'intel') {
        if ((state.structures.radio ?? 0) === 0 || powerStorage < 10) {
          return { ok: false, error: 'İstihbarat yayını için Telsiz İstasyonu ve en az 10 kWh şarj gerekli.' };
        }
        powerStorage -= 10;
        addItem(inv, 'ammo', 3);
        factions[action.factionId] = {
          ...faction,
          reputation: clamp(faction.reputation + 14, -100, 100),
        };
      } else if (action.actionKind === 'pass') {
        if (state.tradeCredit < 18) {
          return { ok: false, error: 'Köprü geçiş belgesi için 18 kr takas bakiyesi gerekli.' };
        }
        factions[action.factionId] = {
          ...faction,
          reputation: Math.max(25, faction.reputation + 10),
          bridgePassGranted: true,
        };
        return {
          ok: true,
          state: {
            ...state,
            tradeCredit: state.tradeCredit - 18,
            bridgeRepaired: true,
            factions,
          },
        };
      }

      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          factions,
          powerStorage,
          moralRecord,
          helped,
          xp: state.xp + 5,
        },
      };
    }

    case 'enqueueCraft': {
      const blocker = craftBlocker(state, action.recipeId);
      if (blocker) return { ok: false, error: blocker };
      const recipe = RECIPES_BY_ID[action.recipeId]!;
      const inv: Inventory = { ...state.inventory };
      for (const [id, need] of Object.entries(recipe.inputs) as [ItemId, number][]) {
        removeItem(inv, id, need);
      }
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          craftQueue: [...state.craftQueue, { recipeId: recipe.id, progress: 0 }],
        },
      };
    }

    case 'cancelCraft': {
      const job = state.craftQueue[action.index];
      if (!job) return { ok: false, error: 'İş kuyrukta bulunamadı.' };
      const recipe = RECIPES_BY_ID[job.recipeId];
      const inv: Inventory = { ...state.inventory };
      if (recipe) {
        for (const [id, qty] of Object.entries(recipe.inputs) as [ItemId, number][]) {
          addItem(inv, id, qty);
        }
      }
      const craftQueue = state.craftQueue.filter((_, i) => i !== action.index);
      return { ok: true, state: { ...state, inventory: inv, craftQueue } };
    }

    case 'buy': {
      const haveTrader = count(state.trader.stock, action.item);
      if (haveTrader <= 0) return { ok: false, error: 'Tüccarda bu mal kalmadı.' };
      const price = buyPrice(state, action.item);
      if (state.tradeCredit < price) return { ok: false, error: 'Takas bakiyesi yetersiz.' };
      const traderStock: Inventory = { ...state.trader.stock };
      const inv: Inventory = { ...state.inventory };
      removeItem(traderStock, action.item, 1);
      addItem(inv, action.item, 1);
      return {
        ok: true,
        state: {
          ...state,
          tradeCredit: state.tradeCredit - price,
          inventory: inv,
          durability:
            ITEMS[action.item].equippable && !(action.item in state.durability)
              ? { ...state.durability, [action.item]: 100 }
              : state.durability,
          trader: { ...state.trader, stock: traderStock },
          xp: state.xp + 2,
        },
      };
    }

    case 'sell': {
      if (count(state.inventory, action.item) <= 0) {
        return { ok: false, error: 'Depoda bu eşyadan yok.' };
      }
      const price = sellPrice(state, action.item);
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, action.item, 1);
      return {
        ok: true,
        state: {
          ...state,
          tradeCredit: state.tradeCredit + price,
          inventory: inv,
          xp: state.xp + 1,
        },
      };
    }

    case 'donate': {
      const def = ITEMS[action.item];
      if (def.category !== 'food' && def.category !== 'medical') {
        return { ok: false, error: 'Yalnızca gıda veya tıbbi malzeme bağışlanabilir.' };
      }
      if (count(state.inventory, action.item) <= 0) {
        return { ok: false, error: 'Depoda bu malzemeden kalmadı.' };
      }
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, action.item, 1);

      let characters = state.characters;
      if (!state.donatedToday) {
        characters = state.characters.map((c) => {
          if (c.status !== 'active') return c;
          const bonus = c.traits.includes('empathetic') ? 10 : c.traits.includes('cynic') ? 3 : 6;
          return { ...c, morale: clamp(c.morale + bonus) };
        });
      }

      const factions = {
        ...state.factions,
        church: {
          ...state.factions.church,
          reputation: clamp(state.factions.church.reputation + 4, -100, 100),
        },
      };

      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          factions,
          helped: state.helped + 1,
          moralRecord: state.moralRecord + 1,
          xp: state.xp + 4,
          donatedToday: true,
          characters,
        },
      };
    }

    case 'acceptNewcomer': {
      const newcomer = state.pendingNewcomer;
      if (!newcomer) return { ok: false, error: 'Kapıda bekleyen kimse yok.' };
      const active = activeCharacters(state);
      if (active.length >= maxCharacters(state.xp)) {
        return { ok: false, error: 'Sığınak kapasitesi dolu.' };
      }
      const char: Character = {
        id: `c${state.nextCharSeq}`,
        name: newcomer.name,
        archetype: newcomer.archetype,
        age: newcomer.age,
        joinedDay: state.day,
        status: 'active',
        traits: newcomer.traits,
        backstory: newcomer.backstory,
        hunger: 35,
        fatigue: 30,
        health: 85,
        morale: 62,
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
      const rng = new Rng(state.rngState);
      const nextCharacters = [...state.characters, char];
      const relationships = syncRelationships(rng, nextCharacters, state.relationships, 1);

      const latestReport = state.reports[0];
      const updatedReports = latestReport
        ? [
            {
              ...latestReport,
              entries: [
                ...latestReport.entries,
                { tone: 'good' as const, text: `${newcomer.name} (${ARCHETYPES[newcomer.archetype].name}) sığınağa kabul edildi.` },
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;

      return {
        ok: true,
        state: {
          ...state,
          characters: nextCharacters,
          relationships,
          pendingNewcomer: null,
          nextCharSeq: state.nextCharSeq + 1,
          moralRecord: state.moralRecord + 1,
          xp: state.xp + 6,
          reports: updatedReports,
        },
      };
    }

    case 'rejectNewcomer': {
      const newcomer = state.pendingNewcomer;
      if (!newcomer) return { ok: false, error: 'Kapıda bekleyen kimse yok.' };
      const characters = state.characters.map((c) => {
        if (c.status !== 'active') return c;
        if (c.traits.includes('empathetic')) {
          return { ...c, morale: clamp(c.morale - 10) };
        }
        return c;
      });
      const latestReport = state.reports[0];
      const updatedReports = latestReport
        ? [
            {
              ...latestReport,
              entries: [
                ...latestReport.entries,
                { tone: 'neutral' as const, text: `${newcomer.name} kapıdan geri çevrildi ve karanlığa karıştı.` },
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;

      return {
        ok: true,
        state: {
          ...state,
          pendingNewcomer: null,
          characters,
          reports: updatedReports,
        },
      };
    }
  }
}

export function resolveTurn(prevState: GameState): GameState {
  if (prevState.gameOver) return prevState;

  const rng = new Rng(prevState.rngState);
  const day = prevState.day;
  const entries: ReportEntry[] = [];
  const inv: Inventory = { ...prevState.inventory };
  const durability: EquipmentDurability = { ...prevState.durability };
  const structures = { ...prevState.structures };
  let craftQueue = prevState.craftQueue.map((j) => ({ ...j }));
  let xp = prevState.xp;
  let moralRecord = prevState.moralRecord;
  let helped = prevState.helped;
  let moralDeltaToday = 0;

  const characters: Character[] = prevState.characters.map((c) => ({
    ...c,
    traits: [...c.traits],
    equipment: { ...c.equipment },
    orders: {
      ...c.orders,
      day: { ...c.orders.day },
      night: { ...c.orders.night },
    },
  }));

  const locations = prevState.locations.map((l) => ({
    ...l,
    stock: { ...l.stock },
  }));

  const active = () => characters.filter((c) => c.status === 'active');
  const xpGain = (base: number) => {
    const hasStudent = active().some((c) => c.archetype === 'student');
    xp += hasStudent ? Math.ceil(base * 1.25) : base;
  };

  // 0. ELEKTRİK ŞEBEKESİ VE JENERATÖR HESABI
  const pBal = dailyPowerBalance(prevState);
  if ((structures.generator ?? 0) > 0 && count(inv, 'fuel') > 0) {
    removeItem(inv, 'fuel', 1);
    entries.push({ tone: 'neutral', text: 'Jeneratör 1 birim yakıt yakarak sığınak akülerini şarj etti.' });
  }
  let powerStorage = clamp(prevState.powerStorage + pBal.net, 0, prevState.maxPowerStorage);
  if (powerStorage < 10 && count(inv, 'powerbank') > 0) {
    removeItem(inv, 'powerbank', 1);
    powerStorage = clamp(powerStorage + 30, 0, prevState.maxPowerStorage);
    entries.push({ tone: 'neutral', text: 'Akü kritik seviyeye düşünce yedek Powerbank devreye alındı (+30 kWh).' });
  }

  // 1. GÜNDÜZ İŞLERİ (Üretim, Tedavi, Bahçe, Telsiz, Dinlenme)
  let workPoints = 0;
  let doctorsTreating = 0;
  let gardenersWorking = 0;
  let radioOperators = 0;

  for (const c of active()) {
    if (isBroken(c)) continue;
    if (c.orders.day.kind === 'craft') {
      const pts = 2 + (c.archetype === 'mechanic' ? 1 : 0) - (c.fatigue >= 70 ? 1 : 0);
      workPoints += Math.max(1, pts);
      c.fatigue = clamp(c.fatigue + 10);
    } else if (c.orders.day.kind === 'treat') {
      doctorsTreating += c.archetype === 'doctor' ? 2 : 1;
      c.fatigue = clamp(c.fatigue + 6);
    } else if (c.orders.day.kind === 'garden') {
      gardenersWorking += c.archetype === 'retiree' || c.archetype === 'cook' ? 2 : 1;
      c.fatigue = clamp(c.fatigue + 8);
    } else if (c.orders.day.kind === 'radio') {
      radioOperators += c.archetype === 'journalist' || c.archetype === 'engineer' ? 2 : 1;
      c.fatigue = clamp(c.fatigue + 5);
    } else {
      c.fatigue = clamp(c.fatigue - 16);
      c.health = clamp(c.health + 3);
    }
  }

  if (gardenersWorking > 0 && (structures.garden ?? 0) > 0) {
    const harvest = Math.min(3, gardenersWorking + (structures.garden ?? 1));
    addItem(inv, 'vegetables', harvest);
    entries.push({ tone: 'good', text: `Sebze bahçesinde yapılan bakımla ${harvest} adet Taze Sebze hasat edildi.` });
    xpGain(4);
  }

  if (radioOperators > 0 && (structures.radio ?? 0) > 0 && powerStorage >= 4) {
    for (const loc of locations) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
    entries.push({
      tone: 'event',
      text: 'Telsiz nöbetinde şehir frekansları tarandı; tüm bölgelerin güncel stok yoğunluğu haritaya işlendi.',
    });
    xpGain(4);
  }

  // Üretim kuyruğu ilerlemesi
  if (workPoints > 0 && craftQueue.length > 0) {
    let remainingWork = workPoints;
    const nextQueue = [];
    for (const job of craftQueue) {
      const recipe = RECIPES_BY_ID[job.recipeId];
      if (!recipe) continue;
      if (remainingWork <= 0) {
        nextQueue.push(job);
        continue;
      }
      const needed = recipe.work - job.progress;
      if (remainingWork >= needed) {
        remainingWork -= needed;
        if (recipe.output.kind === 'structure') {
          const sid = recipe.output.structure;
          structures[sid] = Math.min(STRUCTURES[sid].max, (structures[sid] ?? 0) + 1);
          entries.push({ tone: 'good', text: `Atölyede "${STRUCTURES[sid].name}" tamamlandı.` });
          xpGain(8);
        } else {
          addItem(inv, recipe.output.item, recipe.output.qty);
          if (ITEMS[recipe.output.item].equippable) {
            durability[recipe.output.item] = 100;
          }
          entries.push({
            tone: 'good',
            text: `Atölyede ${recipe.output.qty} adet ${ITEMS[recipe.output.item].name} üretildi.`,
          });
          xpGain(4);
        }
      } else {
        job.progress += remainingWork;
        remainingWork = 0;
        nextQueue.push(job);
      }
    }
    craftQueue = nextQueue;
  }

  // 2. YEMEK, İLAÇ, ÖZEL HASTALIKLAR VE BAĞIMLILIKLAR
  for (const c of active()) {
    let ateItem: 'meal' | 'canned' | 'vegetables' | 'rawFood' | null = null;
    if (c.orders.eat === 'auto') {
      if (c.hunger >= 20) {
        if (count(inv, 'meal') > 0) ateItem = 'meal';
        else if (count(inv, 'canned') > 0) ateItem = 'canned';
        else if (count(inv, 'vegetables') > 0) ateItem = 'vegetables';
        else if (count(inv, 'rawFood') > 0) ateItem = 'rawFood';
      }
    } else if (c.orders.eat !== 'none') {
      if (count(inv, c.orders.eat) > 0) {
        ateItem = c.orders.eat;
      }
    }

    if (ateItem) {
      removeItem(inv, ateItem, 1);
      const baseNutrition = ITEMS[ateItem].nutrition ?? 25;
      const coolerActive = (structures.cooler ?? 0) > 0 && powerStorage >= 4;
      const coolerBonus = coolerActive ? Math.round(baseNutrition * 0.25) : 0;
      const cookBonus = c.archetype === 'cook' ? 8 : 0;
      c.hunger = clamp(c.hunger - (baseNutrition + coolerBonus + cookBonus));
      if (ateItem === 'meal') {
        c.morale = clamp(c.morale + (c.archetype === 'cook' ? 5 : 3));
      } else if (ateItem === 'vegetables') {
        c.health = clamp(c.health + 3);
      } else if (ateItem === 'rawFood' && !coolerActive && rng.chance(0.18)) {
        c.illness = Math.max(c.illness, 1) as 0 | 1 | 2;
        entries.push({ tone: 'bad', text: `${c.name} çiğ yiyecekten midesini bozdu.` });
      }
    }

    // Diyabet kontrolü
    if (c.traits.includes('diabetic') && day % 2 === 0) {
      if (count(inv, 'insulin') > 0) {
        removeItem(inv, 'insulin', 1);
        c.specialCondition = 'none';
        entries.push({ tone: 'good', text: `${c.name} düzenli insülin dozunu aldı.` });
      } else {
        c.specialCondition = 'diabeticCrisis';
        c.health = clamp(c.health - 12);
        entries.push({
          tone: 'bad',
          text: `${c.name} için insülin bulunamadı; diyabet krizi sağlığını hızla düşürüyor!`,
        });
      }
    }

    // İlaç, steril müdahale kiti ve bandaj tüketimi
    if (c.orders.medicine === 'auto') {
      const doctorPresent = doctorsTreating > 0 || active().some((x) => x.archetype === 'doctor' && !isBroken(x));
      const purifierActive = (structures.airPurifier ?? 0) > 0 && powerStorage >= 3;

      if (c.specialCondition === 'diabeticCrisis' && count(inv, 'insulin') > 0) {
        removeItem(inv, 'insulin', 1);
        c.specialCondition = 'none';
        c.health = clamp(c.health + 15);
        entries.push({ tone: 'good', text: `${c.name} insülin alarak diyabet krizini atlattı.` });
      }

      if ((c.wound > 0 || c.specialCondition === 'infection' || c.illness >= 2) && count(inv, 'sterileKit') > 0) {
        removeItem(inv, 'sterileKit', 1);
        c.specialCondition = 'none';
        c.wound = 0;
        c.illness = Math.max(0, c.illness - 1) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 28 : 22));
        entries.push({
          tone: 'good',
          text: `${c.name} üzerinde Steril Cerrahi Müdahale Kiti kullanıldı; yarası ve enfeksiyonu hızla temizlendi.`,
        });
      }

      if ((c.specialCondition === 'infection' || c.illness >= 2) && count(inv, 'antibiotics') > 0) {
        removeItem(inv, 'antibiotics', 1);
        c.specialCondition = 'none';
        c.illness = 0;
        c.health = clamp(c.health + (doctorPresent ? 24 : 16));
        entries.push({ tone: 'good', text: `${c.name} antibiyotik tedavisiyle enfeksiyonu yendi.` });
      }

      if (c.wound > 0 && count(inv, 'bandage') > 0) {
        removeItem(inv, 'bandage', 1);
        c.wound = Math.max(0, c.wound - (doctorPresent ? 2 : 1)) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 18 : 10));
        entries.push({ tone: 'good', text: `${c.name} için bandaj kullanıldı.` });
      }

      if (c.illness > 0 && count(inv, 'meds') > 0) {
        removeItem(inv, 'meds', 1);
        c.illness = Math.max(0, c.illness - (doctorPresent || purifierActive ? 2 : 1)) as 0 | 1 | 2;
        c.health = clamp(c.health + (doctorPresent ? 18 : 12));
        entries.push({ tone: 'good', text: `${c.name} bitkisel ilaç alarak rahatladı.` });
      }

      if ((c.specialCondition === 'trauma' || c.morale < 35) && count(inv, 'painkillers') > 0) {
        removeItem(inv, 'painkillers', 1);
        if (c.specialCondition === 'trauma') c.specialCondition = 'none';
        c.morale = clamp(c.morale + 14);
        entries.push({ tone: 'good', text: `${c.name} ağrı kesici ve sakinleştirici alarak kendine geldi.` });
      }
    }

    if (doctorsTreating > 0 && (c.wound > 0 || c.illness > 0 || c.health < 75)) {
      c.health = clamp(c.health + 4 * doctorsTreating);
      if (c.wound > 0 && rng.chance(0.35 * doctorsTreating)) {
        c.wound = (c.wound - 1) as 0 | 1 | 2;
      }
      if (c.illness > 0 && rng.chance(0.35 * doctorsTreating)) {
        c.illness = (c.illness - 1) as 0 | 1 | 2;
      }
    }

    // Bağımlılıklar
    if (c.traits.includes('smoker')) {
      if (count(inv, 'cigarettes') > 0) {
        removeItem(inv, 'cigarettes', 1);
        c.morale = clamp(c.morale + 2);
      } else {
        c.morale = clamp(c.morale - 6);
      }
    }
    if (c.traits.includes('coffeeAddict')) {
      if (count(inv, 'coffee') > 0) {
        removeItem(inv, 'coffee', 1);
        c.fatigue = clamp(c.fatigue - 5);
        c.morale = clamp(c.morale + 2);
      } else {
        c.morale = clamp(c.morale - 4);
        c.fatigue = clamp(c.fatigue + 5);
      }
    }
  }

  // 3. PASİF ÜRETİM (Yağmur Toplayıcı, Buharlı Damıtma Kazanı & Sebze Bahçesi)
  const collectors = structures.rainCollector ?? 0;
  if (collectors > 0) {
    const collected = collectors * rng.int(1, 2);
    addItem(inv, 'dirtyWater', collected);
    entries.push({ tone: 'neutral', text: `Yağmur toplayıcı gece boyunca ${collected} birim kirli su biriktirdi.` });
  }
  if ((structures.distiller ?? 0) > 0) {
    const dirtyHave = count(inv, 'dirtyWater');
    const converted = Math.min(2, dirtyHave);
    if (converted > 0) {
      removeItem(inv, 'dirtyWater', converted);
      addItem(inv, 'cleanWater', converted);
      entries.push({
        tone: 'good',
        text: `Buharlı Damıtma Kazanı gece boyunca ${converted} birim kirli suyu kaynatarak steril Temiz Suya dönüştürdü.`,
      });
    } else {
      addItem(inv, 'cleanWater', 1);
      entries.push({
        tone: 'good',
        text: 'Buharlı Damıtma Kazanı yoğuşma haznesinden 1 birim Temiz Su üretti.',
      });
    }
  }
  if ((structures.garden ?? 0) > 0 && powerStorage >= 8 && gardenersWorking === 0 && rng.chance(0.5)) {
    addItem(inv, 'vegetables', 1);
    entries.push({ tone: 'good', text: 'UV lambalı sebze bahçesi gece 1 birim taze sebze verdi.' });
  }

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

    c.fatigue = clamp(c.fatigue + (task.stance === 'aggressive' ? 28 : 22));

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
      const matchingTemplates = DILEMMA_TEMPLATES.filter((d) => d.locationId === locDef.id);
      const template = matchingTemplates.length > 0 ? rng.pick(matchingTemplates) : rng.pick(DILEMMA_TEMPLATES);
      triggeredDilemma = {
        ...template,
        id: `dil_${day}_${c.id}`,
        day,
        charName: c.name,
      };
    }

    let encounterRisk = locDef.risk;
    if (c.traits.includes('silentStep') || c.archetype === 'student') encounterRisk *= 0.7;
    if (c.equipment.tool === 'flashlight') encounterRisk *= 0.85;
    if (c.archetype === 'journalist') encounterRisk *= 1.15;
    if (hasSniperEvent) encounterRisk *= 1.25;
    if (task.stance === 'aggressive') encounterRisk *= 1.35;
    if (task.stance === 'cautious') encounterRisk *= 0.75;

    // Fraksiyon dostluğu riski azaltır
    if (locDef.controllingFaction && (prevState.factions[locDef.controllingFaction]?.reputation ?? 0) >= 25) {
      encounterRisk *= 0.5;
    }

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

    if (carried > 0) {
      const lootSummary = (Object.entries(found) as [ItemId, number][])
        .map(([id, q]) => `${q} ${ITEMS[id].name}`)
        .join(', ');
      entries.push({
        tone: 'good',
        text: `${c.name}, ${locDef.name} keşfinden şunlarla döndü: ${lootSummary}.`,
      });
      xpGain(6);
    } else {
      entries.push({
        tone: 'neutral',
        text: `${c.name}, ${locDef.name} bölgesini aradı ancak kayda değer bir malzeme bulamadı.`,
      });
    }
  }

  if (hasActiveArchetype({ ...prevState, characters }, 'journalist')) {
    for (const loc of locations) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
  }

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

  // 5. KIŞ SOĞUĞU VE SALGIN ETKİSİ
  if (isWinter(prevState)) {
    const hasHeater = (structures.heater ?? 0) > 0;
    if (hasHeater && count(inv, 'wood') >= 2) {
      removeItem(inv, 'wood', 2);
      entries.push({ tone: 'neutral', text: 'Kış gecesinde soba 2 odun yakarak bodrumu ısıttı.' });
    } else {
      for (const c of active()) {
        const coldRisk = c.traits.includes('asthma') || c.archetype === 'retiree' ? 0.45 : 0.26;
        c.morale = clamp(c.morale - 6);
        c.health = clamp(c.health - 5);
        if (rng.chance(coldRisk)) {
          c.illness = Math.min(2, c.illness + 1) as 0 | 1 | 2;
          if (c.illness === 2) c.specialCondition = 'hypothermia';
        }
      }
      entries.push({
        tone: 'bad',
        text: hasHeater
          ? 'Odun yetmediği için soba söndü; dondurucu soğuk sığınaktakileri sarstı.'
          : 'Soba olmadığı için bodrum buz kesti; soğuk herkesi hasta ediyor.',
      });
    }
  }

  if (hasEpidemicEvent) {
    for (const c of active()) {
      if (rng.chance(0.2)) {
        c.illness = Math.max(1, c.illness) as 0 | 1 | 2;
        entries.push({ tone: 'bad', text: `${c.name}, şehirdeki salgın dalgasından etkilendi.` });
      }
    }
  }

  // 6. GÜNLÜK İHTİYAÇLAR, İLİŞKİLER, ÖLÜM & TERK
  const hasRetiree = active().some((c) => c.archetype === 'retiree' && !isBroken(c));
  const hasOptimist = active().some((c) => c.traits.includes('optimist') && !isBroken(c));

  for (const c of active()) {
    const hungerGain = c.archetype === 'athlete' ? 24 : c.archetype === 'retiree' ? 14 : 18;
    c.hunger = clamp(c.hunger + hungerGain);

    if (c.hunger >= 90) {
      c.health = clamp(c.health - 15);
      c.morale = clamp(c.morale - 10);
      entries.push({ tone: 'bad', text: `${c.name} açlıktan tükenmek üzere!` });
    } else if (c.hunger >= 65) {
      c.health = clamp(c.health - 4);
      c.morale = clamp(c.morale - (c.traits.includes('selfish') ? 8 : 4));
    }

    if (c.wound >= 2) c.health = clamp(c.health - 9);
    else if (c.wound === 1) c.health = clamp(c.health - 3);

    if (c.illness >= 2) c.health = clamp(c.health - 9);
    else if (c.illness === 1) c.health = clamp(c.health - 3);

    if (c.specialCondition === 'infection') c.health = clamp(c.health - 6);
    if (c.specialCondition === 'diabeticCrisis') c.health = clamp(c.health - 8);

    if (c.archetype === 'veteran' && rng.chance(0.14)) {
      c.morale = clamp(c.morale - 7);
      if (c.morale < 30) c.specialCondition = 'trauma';
    }
    if (hasRetiree && c.archetype !== 'retiree') {
      c.morale = clamp(c.morale + 2);
    }
    if (hasOptimist) {
      c.morale = clamp(c.morale + 2);
    }

    if (c.health <= 0) {
      c.status = 'dead';
      c.endedDay = day;
      entries.push({ tone: 'bad', text: `${c.name} aldığı yaralara ve hastalığa daha fazla dayanamayarak hayatını kaybetti.` });
      for (const other of active()) {
        other.morale = clamp(other.morale - 16);
      }
      continue;
    }

    if (isBroken(c)) {
      c.brokenDays += 1;
      if (c.brokenDays >= 3 && active().length > 1 && rng.chance(0.6)) {
        c.status = 'left';
        c.endedDay = day;
        entries.push({ tone: 'bad', text: `${c.name} umudunu tamamen yitirip gece karanlığında sığınağı terk etti.` });
      }
    } else {
      c.brokenDays = 0;
    }
  }

  const relationships = syncRelationships(rng, characters, prevState.relationships ?? [], moralDeltaToday);

  // 7. BÖLGE YENİLENMESİ, DİNAMİK ŞEHİR OLAYLARI VE TÜCCAR
  for (const loc of locations) {
    const def = LOCATIONS[loc.id];
    for (const [k, maxQty] of Object.entries(def.stock) as [ItemId, number][]) {
      const cur = loc.stock[k] ?? 0;
      if (cur < maxQty && rng.chance(0.18)) {
        loc.stock[k] = cur + 1;
      }
    }
    if (hasActiveArchetype({ ...prevState, characters }, 'journalist')) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
  }

  // Dinamik şehir olayları süresi ve yeni olay üretimi
  const nextEvents: CityEvent[] = activeEvents
    .map((e) => ({ ...e, daysRemaining: e.daysRemaining - 1 }))
    .filter((e) => e.daysRemaining > 0);

  if (nextEvents.length === 0 && rng.chance(0.45)) {
    const eventRoll = rng.int(1, 4);
    if (eventRoll === 1) {
      const targetLoc = rng.pick(['supermarket', 'checkpoint', 'hospital'] as const);
      const locObj = locations.find((l) => l.id === targetLoc);
      if (locObj) {
        locObj.stock.canned = (locObj.stock.canned ?? 0) + 4;
        locObj.stock.antibiotics = (locObj.stock.antibiotics ?? 0) + 2;
      }
      nextEvents.push({
        id: `ev_convoy_${day}`,
        kind: 'convoy',
        title: 'İnsani Yardım Konvoyu Paketi',
        description: `${LOCATIONS[targetLoc].name} yakınlarına havadan yardım sandıkları bırakıldı; erzak ve antibiyotik stoğu yükseldi!`,
        targetLocation: targetLoc,
        daysRemaining: 2,
      });
      entries.push({
        tone: 'event',
        text: `Şehir Haberi: ${LOCATIONS[targetLoc].name} bölgesine yardım sandıkları düştü! Tüm sığınaklar oraya yöneliyor.`,
      });
    } else if (eventRoll === 2) {
      powerStorage = clamp(powerStorage + 35, 0, prevState.maxPowerStorage);
      nextEvents.push({
        id: `ev_grid_${day}`,
        kind: 'gridSpark',
        title: 'Şehir Şebekesi Kısa Süreliğine Geldi',
        description: 'Yüksek gerilim hattına birkaç saatliğine akım verildi; sığınak bataryaları doldu ve telsiz sinyalleri güçlendi.',
        daysRemaining: 1,
      });
      entries.push({
        tone: 'good',
        text: 'Şehir şebekesine kısa süreliğine elektrik geldi! Sığınak bataryaları +35 kWh şarj oldu.',
      });
    } else if (eventRoll === 3) {
      nextEvents.push({
        id: `ev_epidemic_${day}`,
        kind: 'epidemic',
        title: 'Kirli Su ve Ateşli Salgın Dalgası',
        description: 'Şehir genelinde salgın hastalık yayılıyor. Antibiyotik ve temiz su ihtiyacı kritik seviyede.',
        daysRemaining: 2,
      });
      entries.push({
        tone: 'bad',
        text: 'Şehir Haberi: Mahallelerde ateşli salgın hastalık başladı. Önümüzdeki 2 gün enfeksiyon riski yüksek.',
      });
    } else {
      nextEvents.push({
        id: `ev_sniper_${day}`,
        kind: 'sniperCurfew',
        title: 'Keskin Nişancı Ablukası',
        description: 'Ana bulvarlarda keskin nişancı ateşi yoğunlaştı. Gece keşiflerinde temkinli duruş hayati önem taşıyor.',
        daysRemaining: 2,
      });
      entries.push({
        tone: 'event',
        text: 'Şehir Haberi: Bulvarlarda keskin nişancı aktivitesi arttı; gece keşiflerinde risk yükseldi.',
      });
    }
  }

  const nextDay = day + 1;
  let trader = prevState.trader;
  if (nextDay >= trader.restockDay) {
    trader = {
      stock: generateTraderStock(rng, nextDay),
      restockDay: nextDay + 4,
    };
    entries.push({ tone: 'event', text: 'Kara borsa tüccarı şehre sızan yeni mallarla tezgâhını yeniledi.' });
  }

  // 8. YENİ GELEN KONTROLÜ & ATEŞKES / OYUN SONU
  const survivors = active();
  let pendingNewcomer = prevState.pendingNewcomer;
  if (!pendingNewcomer && survivors.length > 0 && nextDay <= prevState.seasonLength) {
    const roomAvailable = survivors.length < maxCharacters(xp);
    if ((roomAvailable && rng.chance(0.32)) || (nextDay % 5 === 0 && rng.chance(0.65))) {
      pendingNewcomer = createNewcomer(rng, { ...prevState, day: nextDay, characters });
      entries.push({
        tone: 'event',
        text: `Sabah karanlığında sığınak kapısı çalındı: ${pendingNewcomer.name} içeri girmek istiyor.`,
      });
    }
  }

  const nextState: GameState = {
    ...prevState,
    rngState: rng.currentState,
    day: nextDay,
    xp,
    moralRecord,
    helped,
    donatedToday: false,
    powerStorage,
    inventory: inv,
    durability,
    structures,
    craftQueue,
    characters,
    relationships,
    pendingNewcomer,
    pendingDilemma: triggeredDilemma,
    cityEvents: nextEvents,
    locations,
    trader,
    reports: [{ day, entries }, ...prevState.reports],
    gameOver: null,
  };

  if (survivors.length === 0) {
    nextState.gameOver = {
      reason: 'allDead',
      score: computeSeasonScore(nextState),
    };
  } else if (nextDay > prevState.seasonLength) {
    nextState.gameOver = {
      reason: 'ceasefire',
      score: computeSeasonScore(nextState),
    };
  }

  return nextState;
}
