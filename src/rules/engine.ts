import { absentPhase } from './turn/absent';
import { ARCHETYPES, CLIMATE, DOCTRINES, DOCTRINE_COSTS, DOCTRINE_IDS, INITIAL_FACTIONS, ITEMS, LOCATIONS, MANUAL_POWER_ITEMS, MARKET, PERSONAL_USES, POWER, SALVAGE, LOCATION_IDS, RECIPES_BY_ID, STRUCTURES, SURVIVAL, TERRITORY } from './content';
import { activeCharacters, buyPrice, computeAbundance, count, craftBlocker, hasActiveArchetype, isBridgeAccessible, isBroken, isLocationKnown, maxCharacters, powerCapacity, salvageBlocker, sellPrice } from './helpers';
import { clamp, addItem, removeItem, generateTraderStock, createCharacter, syncRelationships, reconcileEquipment } from './internal';
import type { ActionResult, ArchetypeId, ArmorChoice, Character, DifficultyMode, DilemmaChoice, FactionId, FactionStanding, GameAction, GameState, Inventory, ItemId, PackChoice, PendingDilemma, ToolChoice, WeaponChoice } from './types';
import { difficultyProfile, scaleStartingInventory } from './difficulty';
import { ECHO_SCENES, fillChar, hashString, memoryTone } from './dilemmas';
import { Rng } from './rng';
import { meltSnowBlocker, meltSnowCost, routeOpenTo } from './climate';
import { burnHeat, heatStock } from './scarcity';
import { initialRivals } from './rivals';
import { rivalRaidBlocker } from './raid';
import { cloneDistricts, districtsOf, initialDistricts, neighbors, supportFaction } from './territory';
import { rivalPenalties } from './factionWar';
import { canSupportAt } from './nightMissions';
import { applyNightTacticChoice } from './nightTactics';
import { kitchenBlocker } from './kitchen';
import { nextUpgrade, recipeBonus, structureLevel, upgradeBlocker } from './upgrades';
import { territoryPhase } from './turn/territory';
import { createTurnContext } from './turn/context';
import { powerPhase } from './turn/power';
import { dayTasksPhase, craftingPhase } from './turn/day';
import { carePhase } from './turn/care';
import { passiveProductionPhase } from './turn/passive';
import { spoilagePhase } from './turn/spoilage';
import { scavengePhase, sleepPhase } from './turn/night';
import { gainMastery } from './mastery';
import { homeRaidPhase, raidOutPhase } from './turn/raid';
import { winterPhase } from './turn/winter';
import { needsPhase } from './turn/needs';
import { worldPhase } from './turn/world';
import { finishPhase } from './turn/finish';
import { applyDoorVisitorChoice } from './doorVisitors';

export function newGame(seed: number, difficulty: DifficultyMode = 'standard'): GameState {
  const profile = difficultyProfile(difficulty);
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
  const baseInventory: Inventory = {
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
  };

  const state: GameState = {
    version: 2,
    seed,
    rngState: rng.currentState,
    difficulty: profile.id,
    day: 1,
    seasonLength: 45,
    winterStart: profile.winterStart,
    winterEnd: profile.winterEnd,
    xp: 0,
    moralRecord: 0,
    helped: 0,
    tradeCredit: difficulty === 'hardcore' ? 6 : 10,
    donatedToday: false,
    powerStorage: difficulty === 'hardcore' ? 24 : 32,
    maxPowerStorage: 2 * POWER.batteryCapacity,
    bridgeRepaired: false,
    weaponUpgrades: {},
    inventory: scaleStartingInventory(baseInventory, profile.id),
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
      sofa: 1,
      tableChairs: 1,
      batteryBank: 2,
      radio: 1,
      solarPanel: 1,
    },
    craftQueue: [],
    characters: [starter1, starter2],
    relationships: initialRelationships,
    pendingNewcomer: null,
    pendingDilemma: null,
    memories: [],
    seenDilemmas: [],
    offensives: [],
    factionRequests: [],
    raidShieldUntil: 0,
    structureLevels: {},
    blueprints: [],
    rivals: initialRivals(),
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
    districts: initialDistricts(),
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

/** Ortak şehirde bir alım/satımın talep baskısına etkisi (tek oyunculuda değişmez). */
function pushMarket(state: GameState, item: ItemId, delta: number): GameState['sharedCity'] {
  const sc = state.sharedCity;
  if (!sc) return sc;
  return { ...sc, pressure: { ...sc.pressure, [item]: (sc.pressure?.[item] ?? 0) + delta } };
}

export function applyAction(state: GameState, action: GameAction): ActionResult {
  const res = applyActionInner(state, action);
  if (!res.ok) return res;
  // Eşya depodan çıktıysa (satış, bağış, söküm, kullanım) ya da biri başkasının eşyasını kuşandıysa
  // kuşanılanlar depoyla eşitlenir: aynı palto iki kişiyi ısıtmaz, satılan levye keşfe gitmez.
  const keepFirst = action.type === 'setEquipment' ? action.charId : undefined;
  const characters = reconcileEquipment(res.state.characters, res.state.inventory, keepFirst);
  return characters === res.state.characters ? res : { ...res, state: { ...res.state, characters } };
}

function applyActionInner(state: GameState, action: GameAction): ActionResult {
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
      if (action.task.kind === 'cook') {
        const blocked = kitchenBlocker(state);
        if (blocked) return { ok: false, error: blocked };
      }
      if (action.task.kind === 'clearPanels' && (state.structures.solarPanel ?? 0) === 0) {
        return { ok: false, error: 'Önce Güneş Paneli kurmalısın.' };
      }
      const characters = state.characters.map((c, i) =>
        i === idx ? { ...c, orders: { ...c.orders, day: action.task } } : c,
      );
      // Paneli temizleyen kişi başka işe alındıysa ve panelde kimse kalmadıysa temizlik bonusu da düşer.
      const stillClearing = characters.some((c) => c.status === 'active' && c.orders.day.kind === 'clearPanels');
      if (state.panelsClearedToday && !stillClearing) {
        return { ok: true, state: { ...state, characters, panelsClearedToday: undefined } };
      }
      return { ok: true, state: { ...state, characters } };
    }

    case 'setNightTask': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      const char = state.characters[idx]!;
      if ((action.task.kind === 'scavenge' || action.task.kind === 'raidPlayer') && isBroken(char)) {
        return { ok: false, error: `${char.name} morali çöktüğü için gece operasyonuna çıkamaz.` };
      }
      if (action.task.kind === 'scavenge' && !isLocationKnown(state, action.task.locationId)) {
        return {
          ok: false,
          error: 'Bu bölge henüz sisin içinde. Önce komşu mahalleyi keşfet, telsizden dinle ya da fraksiyonlardan istihbarat al.',
        };
      }
      if (action.task.kind === 'scavenge' && action.task.mission !== 'scout' && !isBridgeAccessible(state, action.task.locationId)) {
        return {
          ok: false,
          error: `${LOCATIONS[action.task.locationId].name} Yıkık Köprü'nün öte yakasında. Köprüyü onarmalı, kürek+levye bulundurmalı veya Askerî/Çete geçiş izni almalısın.`,
        };
      }
      if (action.task.kind === 'scavenge' && !routeOpenTo(state, action.task.locationId)) {
        return {
          ok: false,
          error: `${LOCATIONS[action.task.locationId].name} yolu karla kapandı. Kar oturunca ya da başka yoldan açılabilir.`,
        };
      }
      const playerTarget =
        action.task.kind === 'raidPlayer'
          ? (state.sharedCity?.targets ?? []).find((t) => t.id === (action.task as { targetPlayerId: string }).targetPlayerId)
          : undefined;
      if (action.task.kind === 'raidPlayer' && playerTarget) {
        const target = playerTarget;
        const mode = action.task.mode ?? 'raid';
        if (mode === 'support') {
          if (target.pact !== 'alliance') {
            return { ok: false, error: `Savunma desteği yalnızca ittifak kurduğun sığınaklara gönderilebilir (${target.name} ile ittifak yok).` };
          }
        } else if (mode !== 'scout') {
          if (target.pact) {
            const label = target.pact === 'alliance' ? 'ittifak' : target.pact === 'truce' ? 'ateşkes' : 'haraç anlaşması';
            return { ok: false, error: `Baskın/sabotaj yapılamaz: ${target.name} ile aranızda ${label} var.` };
          }
          if (target.shieldTurnsLeft > 0) {
            return { ok: false, error: `Baskın/sabotaj yapılamaz: ${target.name} koruma kalkanı altında (${target.shieldTurnsLeft} tur).` };
          }
        }
        const other = state.characters.find(
          (c) =>
            c.id !== char.id &&
            c.status === 'active' &&
            c.orders.night.kind === 'raidPlayer' &&
            c.orders.night.targetPlayerId !== target.id &&
            (state.sharedCity?.targets ?? []).some((t) => c.orders.night.kind === 'raidPlayer' && t.id === c.orders.night.targetPlayerId),
        );
        if (other) return { ok: false, error: 'Bir gecede yalnızca bir sığınağa operasyon düzenlenebilir.' };
      } else if (action.task.kind === 'raidPlayer') {
        const rival = (state.rivals ?? []).find((r) => r.id === (action.task as { targetPlayerId: string }).targetPlayerId);
        if (action.task.mode === 'support') {
          return { ok: false, error: 'Savunma desteği yalnızca çevrimiçi şehirdeki müttefik sığınaklara gönderilebilir.' };
        }
        const blocker = rivalRaidBlocker(rival, state.day);
        if (blocker && action.task.mode !== 'scout') return { ok: false, error: `Baskın yapılamaz: ${blocker}.` };
        if (!rival) return { ok: false, error: 'Hedef sığınak bulunamadı.' };
      }
      if (action.task.kind === 'scavenge' && action.task.mission === 'support' && !canSupportAt(state, action.task.locationId)) {
        return { ok: false, error: 'Bu mahallede süren ya da hazırlanan bir saldırı yok; cepheye destek gönderilemez.' };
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

    case 'setIsolation': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      const c = state.characters[idx];
      if (action.isolated && c.illness === 0 && c.specialCondition !== 'infection') {
        return { ok: false, error: `${c.name} hasta değil; ayrı yatırmaya gerek yok.` };
      }
      const characters = state.characters.map((x, i) => (i === idx ? { ...x, isolated: action.isolated || undefined } : x));
      return { ok: true, state: { ...state, characters } };
    }

    case 'setEquipment': {
      const idx = state.characters.findIndex((c) => c.id === action.charId && c.status === 'active');
      if (idx === -1) return { ok: false, error: 'Karakter bulunamadı.' };
      if (action.value !== 'none' && ITEMS[action.value as ItemId]?.equippable !== action.slot) {
        return { ok: false, error: 'Bu eşya o yuvaya takılamaz.' };
      }
      if (action.value !== 'none' && count(state.inventory, action.value as ItemId) <= 0) {
        return { ok: false, error: `Depoda ${ITEMS[action.value as ItemId]?.name ?? action.value} yok.` };
      }
      const characters = state.characters.map((c, i) => {
        if (i !== idx) return c;
        const equipment = { ...c.equipment };
        if (action.slot === 'weapon') {
          equipment.weapon = action.value as WeaponChoice;
          if (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer') {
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
      if (count(state.inventory, action.item) <= 0) return { ok: false, error: 'Depoda bu ekipman yok.' };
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

    case 'upgradeStructure': {
      const blocker = upgradeBlocker(state, action.structure);
      if (blocker) return { ok: false, error: blocker };
      const next = nextUpgrade(state, action.structure)!;
      const inv: Inventory = { ...state.inventory };
      for (const [item, n] of Object.entries(next.cost) as [ItemId, number][]) removeItem(inv, item, n);
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          structureLevels: { ...(state.structureLevels ?? {}), [action.structure]: next.level },
          xp: state.xp + 5 * next.level,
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
      const summary = fillChar(choice.summary, dilemma.charName);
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
      // Zorla alınanlar: depoda ne varsa gider, seçimi engellemez.
      if (choice.takeItems) {
        for (const [itemId, qty] of Object.entries(choice.takeItems) as [ItemId, number][]) {
          removeItem(inv, itemId, Math.min(qty, count(inv, itemId)));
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
                  text: `[${dilemma.title}] ${summary}`,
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
          ...rememberChoice(state, dilemma, choice, summary),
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
        const radioOnline =
          (state.structures.radio ?? 0) > 0 &&
          (state.powerSwitches?.radio ?? true) &&
          powerStorage >= 10;
        if (!radioOnline) {
          return { ok: false, error: 'İstihbarat yayını için Telsiz İstasyonu (şalteri açık) ve en az 10 Ah şarj gerekli.' };
        }
        powerStorage -= 10;
        addItem(inv, 'ammo', 3);
        factions[action.factionId] = {
          ...faction,
          reputation: clamp(faction.reputation + 14, -100, 100),
        };
      } else if (action.actionKind === 'pass') {
        if (state.bridgeRepaired) {
          return { ok: false, error: 'Köprüden zaten geçilebiliyor; belgeye gerek yok.' };
        }
        if (state.tradeCredit < 18) {
          return { ok: false, error: 'Köprü geçiş belgesi için 18 kr takas bakiyesi gerekli.' };
        }
        factions[action.factionId] = {
          ...faction,
          reputation: clamp(Math.max(25, faction.reputation + 10), -100, 100),
          bridgePassGranted: true,
        };
        applyRivalPenalties(factions, action.factionId, 0.5);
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

      applyRivalPenalties(factions, action.factionId, 0.5);

      // Fraksiyonu desteklemek en zayıf bölgesini güçlendirir; istihbarat bölgelerini haritaya ekler.
      const districts = cloneDistricts(state.districts);
      supportFaction(districts, action.factionId);
      if (action.actionKind === 'intel') {
        for (const id of districtsOf({ districts }, action.factionId)) {
          if (districts[id].fog === 'hidden') districts[id].fog = 'rumored';
          for (const n of neighbors(id)) {
            if (districts[n].fog === 'hidden' && districts[n].controller === action.factionId) districts[n].fog = 'rumored';
          }
        }
      }

      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          factions,
          districts,
          powerStorage,
          moralRecord,
          helped,
          xp: state.xp + 5,
        },
      };
    }

    case 'fulfillRequest': {
      const req = (state.factionRequests ?? []).find((r) => r.id === action.requestId);
      if (!req) return { ok: false, error: 'Bu istek artık geçerli değil.' };
      for (const [id, need] of Object.entries(req.items) as [ItemId, number][]) {
        if (count(state.inventory, id) < need) return { ok: false, error: `Yeterli ${ITEMS[id].name} yok (${count(state.inventory, id)}/${need}).` };
      }
      const inv: Inventory = { ...state.inventory };
      for (const [id, need] of Object.entries(req.items) as [ItemId, number][]) removeItem(inv, id, need);
      for (const [id, qty] of Object.entries(req.reward.items ?? {}) as [ItemId, number][]) addItem(inv, id, qty);

      const factions = { ...state.factions };
      const f = factions[req.faction] ?? INITIAL_FACTIONS[req.faction];
      factions[req.faction] = { ...f, reputation: clamp(f.reputation + req.reward.rep, -100, 100) };
      applyRivalPenalties(factions, req.faction, 1);
      if (req.kind === 'defend') {
        const off = (state.offensives ?? []).find((o) => req.id === `req_def_${o.id}`);
        if (off) applyRepLoss(factions, off.attacker, 6);
      }

      const districts = cloneDistricts(state.districts);
      if (req.reward.hold && req.district) {
        districts[req.district].hold = Math.min(TERRITORY.maxHold, districts[req.district].hold + req.reward.hold);
      }
      if (req.reward.intel) {
        for (const id of districtsOf({ districts }, req.faction)) {
          if (districts[id].fog === 'hidden') districts[id].fog = 'rumored';
        }
      }

      const characters = req.reward.morale
        ? state.characters.map((c) => (c.status === 'active' ? { ...c, morale: clamp(c.morale + req.reward.morale!) } : c))
        : state.characters;
      const charitable = req.faction === 'church' || req.kind === 'defend';
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          factions,
          districts,
          characters,
          tradeCredit: state.tradeCredit + (req.reward.credit ?? 0),
          raidShieldUntil: req.reward.raidShieldDays
            ? Math.max(state.raidShieldUntil ?? 0, state.day + req.reward.raidShieldDays - 1)
            : (state.raidShieldUntil ?? 0),
          factionRequests: state.factionRequests.filter((r) => r.id !== req.id),
          moralRecord: state.moralRecord + (charitable ? 1 : 0),
          helped: state.helped + (charitable ? 1 : 0),
          xp: state.xp + 6,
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
          ...(state.sharedCity ? { sharedCity: pushMarket(state, action.item, MARKET.buyPush) } : {}),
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
      // Son tanesi satıldıysa aşınma kaydı da gider; yoksa olmayan eşya onarılabiliyor,
      // yeniden alınan eşya da eskisinin aşınmasını devralıyordu.
      let durability = state.durability;
      if (count(inv, action.item) <= 0 && action.item in durability) {
        durability = { ...durability };
        delete durability[action.item];
      }
      // Ortak şehirde satılan mal tüccarın tezgâhına geçer; başka sığınak alabilir.
      const trader = state.sharedCity
        ? { ...state.trader, stock: { ...state.trader.stock, [action.item]: count(state.trader.stock, action.item) + 1 } }
        : state.trader;
      return {
        ok: true,
        state: {
          ...state,
          tradeCredit: state.tradeCredit + price,
          inventory: inv,
          durability,
          trader,
          ...(state.sharedCity ? { sharedCity: pushMarket(state, action.item, -MARKET.sellPush) } : {}),
          xp: state.xp + 1,
        },
      };
    }

    case 'setNightStance': {
      if (!['none', 'watch', 'hide', 'ambush'].includes(action.stance)) return { ok: false, error: 'Geçersiz gece duruşu.' };
      return { ok: true, state: { ...state, nightStance: action.stance === 'none' ? undefined : action.stance } };
    }

    case 'toggleAutoRule': {
      const valid = ['lowFoodScavenge', 'lowHealthRest', 'lowFuelHeaterOff'];
      if (!valid.includes(action.rule)) return { ok: false, error: 'Geçersiz otomatik idare koşulu.' };
      const cur = state.autoRules ?? [];
      const next = action.enabled
        ? cur.includes(action.rule)
          ? cur
          : [...cur, action.rule].slice(0, 3)
        : cur.filter((r) => r !== action.rule);
      return {
        ok: true,
        state: {
          ...state,
          autoRules: next.length > 0 ? next : undefined,
        },
      };
    }

    case 'setRationPolicy': {
      if (!['generous', 'measured', 'strict'].includes(action.policy)) return { ok: false, error: 'Geçersiz tayın düzeni.' };
      return { ok: true, state: { ...state, rationPolicy: action.policy } };
    }

    case 'setHeaterMode': {
      if (!['off', 'save', 'warm'].includes(action.mode)) return { ok: false, error: 'Geçersiz soba ayarı.' };
      return { ok: true, state: { ...state, heaterMode: action.mode } };
    }

    case 'setPowerSwitch': {
      const validDevices = ['nightLights', 'trapAlarm', 'floodlight', 'airPurifier', 'cooler', 'radio'];
      if (!validDevices.includes(action.device)) {
        return { ok: false, error: 'Geçersiz elektrik şalteri.' };
      }
      return {
        ok: true,
        state: {
          ...state,
          powerSwitches: {
            ...(state.powerSwitches ?? {}),
            [action.device]: action.enabled,
          },
        },
      };
    }

    case 'meltSnow': {
      const blocker = meltSnowBlocker(state, action.boil);
      if (blocker) return { ok: false, error: blocker };
      const inv: Inventory = { ...state.inventory };
      burnHeat(inv, meltSnowCost(action.boil));
      addItem(inv, action.boil ? 'cleanWater' : 'dirtyWater', CLIMATE.melt.water);
      return {
        ok: true,
        state: { ...state, inventory: inv, snowMeltedToday: (state.snowMeltedToday ?? 0) + 1 },
      };
    }

    case 'clearSolarPanels': {
      if ((state.structures.solarPanel ?? 0) === 0) {
        return { ok: false, error: 'Temizlenecek güneş paneli yok.' };
      }
      const active = activeCharacters(state).filter((c) => !isBroken(c));
      if (active.length === 0) {
        return { ok: false, error: 'Panel temizleyecek uygun karakter yok.' };
      }
      const target =
        (action.charId ? active.find((c) => c.id === action.charId) : null) ??
        active.find((c) => c.orders.day.kind === 'rest') ??
        active[0]!;
      const characters = state.characters.map((c) =>
        c.id === target.id ? { ...c, orders: { ...c.orders, day: { kind: 'clearPanels' as const } } } : c,
      );
      return {
        ok: true,
        state: {
          ...state,
          panelsClearedToday: true,
          characters,
        },
      };
    }

    case 'useItem': {
      const def = ITEMS[action.item];
      if (!def) return { ok: false, error: 'Bu eşya doğrudan kullanılamaz.' };
      if (count(state.inventory, action.item) <= 0) {
        return { ok: false, error: `Depoda ${def.name} kalmadı.` };
      }

      // 1) Anında Beslenme (Pişmiş Yemek, Konserve, Taze Sebze, Çiğ Yiyecek)
      if (action.item === 'meal' || action.item === 'canned' || action.item === 'vegetables' || action.item === 'rawFood') {
        const crew = activeCharacters(state);
        const target =
          (action.charId ? crew.find((c) => c.id === action.charId) : null) ??
          [...crew].sort((a, b) => b.hunger - a.hunger)[0];
        if (!target) return { ok: false, error: `${def.name} kime verilecek?` };
        const inv: Inventory = { ...state.inventory };
        removeItem(inv, action.item, 1);
        const baseNutrition = def.nutrition ?? 25;
        const coolerActive =
          (state.structures.cooler ?? 0) > 0 &&
          (state.powerSwitches?.cooler ?? true) &&
          state.powerStorage >= 4;
        const coolerBonus = coolerActive ? Math.round(baseNutrition * 0.25) : 0;
        const cookBonus = target.archetype === 'cook' ? 8 : 0;
        const relief = baseNutrition + coolerBonus + cookBonus;
        const moraleGain = action.item === 'meal' ? (target.archetype === 'cook' ? 5 : 3) : 0;
        const healthGain = action.item === 'vegetables' ? 3 : 0;
        const eatLine =
          action.item === 'meal'
            ? 'Bu sıcak yemek açlığımı biraz bastırdı, içim ısındı.'
            : action.item === 'canned'
              ? 'Konserve soğuk ama en azından açlığımı bastırdı.'
              : action.item === 'vegetables'
                ? 'Taze sebze iyi geldi, midem biraz yatıştı.'
                : 'Çiğ lokma zor geçiyor ama açlıktan iyidir.';
        return {
          ok: true,
          state: {
            ...state,
            inventory: inv,
            characters: state.characters.map((c) =>
              c.id === target.id
                ? {
                    ...c,
                    hunger: clamp(c.hunger - relief),
                    morale: clamp(c.morale + moraleGain),
                    health: clamp(c.health + healthGain),
                    lastPoseAction: {
                      pose: 'eat',
                      label: eatLine,
                    },
                  }
                : c,
            ),
          },
        };
      }

      // 2) Anında Su İçme (Temiz Su, Kirli Su)
      if (action.item === 'cleanWater' || action.item === 'dirtyWater') {
        const crew = activeCharacters(state);
        const target =
          (action.charId ? crew.find((c) => c.id === action.charId) : null) ??
          [...crew].sort((a, b) => b.thirst - a.thirst)[0];
        if (!target) return { ok: false, error: `${def.name} kime verilecek?` };
        const inv: Inventory = { ...state.inventory };
        // Kirli su hemen içilecekse önce kaynatılır: ocak/sobada 1, açık ateşte 2 odun değeri yakıt.
        if (action.item === 'dirtyWater') {
          const hasCooker = (state.structures.stove ?? 0) > 0 || (state.structures.heater ?? 0) > 0;
          const fuel = hasCooker ? SURVIVAL.thirst.boilFuel : SURVIVAL.thirst.boilFuelOpenFire;
          if (heatStock(inv) < fuel) {
            return { ok: false, error: `Suyu kaynatmak için ${fuel} odun değeri yakıt gerekli.` };
          }
          burnHeat(inv, fuel);
        }
        removeItem(inv, action.item, 1);
        const relief = SURVIVAL.thirst.cleanWaterRelief;
        const drinkLine =
          action.item === 'cleanWater'
            ? 'Temiz su gibisi yok, boğazımın kuruluğu geçti.'
            : 'Kaynayan suyu biraz soğutup içtim; boğazımın kuruluğu geçti.';
        return {
          ok: true,
          state: {
            ...state,
            inventory: inv,
            characters: state.characters.map((c) =>
              c.id === target.id
                ? {
                    ...c,
                    thirst: clamp(c.thirst - relief),
                    lastPoseAction: {
                      pose: 'drink',
                      label: drinkLine,
                    },
                  }
                : c,
            ),
          },
        };
      }

      const personal = PERSONAL_USES[action.item];
      if (personal) {
        const target = activeCharacters(state).find((c) => c.id === action.charId);
        if (!target) return { ok: false, error: `${def.name} kime verilecek?` };
        const inv: Inventory = { ...state.inventory };
        removeItem(inv, action.item, 1);
        return {
          ok: true,
          state: {
            ...state,
            inventory: inv,
            characters: state.characters.map((c) =>
              c.id === target.id
                ? {
                    ...c,
                    morale: clamp(c.morale + personal.morale),
                    fatigue: clamp(c.fatigue + personal.fatigue),
                    health: clamp(c.health + personal.health),
                  }
                : c,
            ),
          },
        };
      }
      if (!def.powerCharge || !MANUAL_POWER_ITEMS.includes(action.item)) {
        return { ok: false, error: 'Bu eşya doğrudan kullanılamaz.' };
      }
      if (powerCapacity(state) === 0) {
        return { ok: false, error: 'Bağlanacak akü yok: önce bir akü grubu kur.' };
      }
      if (state.powerStorage >= powerCapacity(state)) {
        return { ok: false, error: 'Akü zaten dolu.' };
      }
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, action.item, 1);
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          powerStorage: Math.min(powerCapacity(state), state.powerStorage + def.powerCharge),
        },
      };
    }

    case 'instantKitchenAction': {
      const blocker = craftBlocker(state, action.recipeId);
      if (blocker) return { ok: false, error: blocker };
      const recipe = RECIPES_BY_ID[action.recipeId];
      if (!recipe) return { ok: false, error: 'Tarif bulunamadı.' };
      const inv: Inventory = { ...state.inventory };
      for (const [id, need] of Object.entries(recipe.inputs) as [ItemId, number][]) {
        removeItem(inv, id, need);
      }
      const structures = { ...state.structures };
      let xpAdd = 4;
      let actionLabel = 'Elimdeki işi tamamladım.';
      if (recipe.output.kind === 'structure') {
        const sid = recipe.output.structure;
        structures[sid] = Math.min(STRUCTURES[sid].max, (structures[sid] ?? 0) + 1);
        xpAdd = 8;
        actionLabel =
          sid === 'stove'
            ? 'Ocağı yerine oturttum, artık sıcak yemek pişirebiliriz.'
            : sid === 'waterFilter'
              ? 'Su filtresini kurdum, bulanık suyu süzüp içebiliriz.'
              : sid === 'rainCollector'
                ? 'Yağmur oluğunu bağladım, yağışta fıçılar dolacak.'
                : `${STRUCTURES[sid].name} kurulumunu tamamladım.`;
      } else {
        const bonus =
          recipeBonus(state, recipe.id) ||
          (recipe.id === 'cook_veggie_stew' ? Math.max(0, structureLevel(state, 'stove') - 1) : 0);
        const qty = recipe.output.qty + bonus;
        addItem(inv, recipe.output.item, qty);
        actionLabel =
          action.recipeId === 'filter_water' || action.recipeId === 'filter_water_charcoal'
            ? 'Suyu filtreden geçirdim, artık gönül rahatlığıyla içilir.'
            : action.recipeId === 'can_food'
              ? 'Kavanozları sıkıca kapattım, zor günler için kenarda dursun.'
              : 'Ocakta sıcak yemek kaynıyor, kokusu bile içimi ısıttı.';
      }
      const crew = activeCharacters(state);
      const actor =
        (action.charId ? crew.find((c) => c.id === action.charId) : null) ??
        crew.find((c) => c.archetype === 'cook') ??
        crew[0];
      const isWaterFilter = action.recipeId === 'filter_water' || action.recipeId === 'filter_water_charcoal';
      const characters = actor
        ? state.characters.map((c) =>
            c.id === actor.id
              ? {
                  ...c,
                  lastPoseAction: {
                    pose: (isWaterFilter ? 'drink' : 'cook') as 'cook' | 'drink',
                    label: actionLabel,
                  },
                }
              : c,
          )
        : state.characters;
      return {
        ok: true,
        state: {
          ...state,
          inventory: inv,
          structures,
          characters,
          xp: state.xp + xpAdd,
        },
      };
    }

    case 'salvageItem': {
      const blocker = salvageBlocker(state, action.item);
      if (blocker) return { ok: false, error: blocker };
      const yields = SALVAGE[action.item]!;
      const inv: Inventory = { ...state.inventory };
      removeItem(inv, action.item, 1);
      for (const [id, n] of Object.entries(yields) as [ItemId, number][]) addItem(inv, id, n);
      const durability = { ...state.durability };
      if (count(inv, action.item) === 0) delete durability[action.item];
      return { ok: true, state: { ...state, inventory: inv, durability } };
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
        thirst: 40,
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
          rngState: rng.currentState,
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

    case 'resolveNightTactic': {
      return applyNightTacticChoice(state, action.event, action.choiceId);
    }

    case 'setDoctrine': {
      if (!DOCTRINE_IDS.includes(action.doctrine)) {
        return { ok: false, error: 'Geçersiz doktrin seçimi.' };
      }
      if (state.doctrine === action.doctrine) {
        return { ok: true, state };
      }
      const isSwitching = Boolean(state.doctrine);
      const cost = isSwitching ? DOCTRINE_COSTS.switchCost : 0;
      if (state.xp < cost) {
        return { ok: false, error: `Doktrin değiştirmek için ${cost} XP gerekli.` };
      }
      const docDef = DOCTRINES[action.doctrine];
      const latestReport = state.reports[0];
      const updatedReports = latestReport
        ? [
            {
              ...latestReport,
              entries: [
                ...latestReport.entries,
                {
                  tone: 'event' as const,
                  text: `Sığınak ${docDef.name} doktrinine geçti (Seviye 1: ${docDef.tiers[1].title}).`,
                },
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;
      return {
        ok: true,
        state: {
          ...state,
          xp: state.xp - cost,
          doctrine: action.doctrine,
          doctrineLevel: 1,
          reports: updatedReports,
        },
      };
    }

    case 'upgradeDoctrine': {
      if (!state.doctrine) {
        return { ok: false, error: 'Önce bir sığınak doktrini seçmelisin.' };
      }
      const curLevel = state.doctrineLevel ?? 1;
      if (curLevel >= 3) {
        return { ok: false, error: 'Sığınak doktrini zaten en üst seviyede (Seviye 3).' };
      }
      const nextLevel = (curLevel + 1) as 2 | 3;
      const cost = DOCTRINE_COSTS.upgrade[nextLevel];
      if (state.xp < cost) {
        return { ok: false, error: `Doktrini Seviye ${nextLevel} yapmak için ${cost} XP gerekli (mevcut: ${state.xp} XP).` };
      }
      const docDef = DOCTRINES[state.doctrine];
      const latestReport = state.reports[0];
      const updatedReports = latestReport
        ? [
            {
              ...latestReport,
              entries: [
                ...latestReport.entries,
                {
                  tone: 'good' as const,
                  text: `${docDef.name} doktrini Seviye ${nextLevel} (${docDef.tiers[nextLevel].title}) düzeyine yükseltildi!`,
                },
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;
      return {
        ok: true,
        state: {
          ...state,
          xp: state.xp - cost,
          doctrineLevel: nextLevel,
          reports: updatedReports,
        },
      };
    }

    case 'consoleCharacter': {
      const helper = state.characters.find((c) => c.id === action.helperId && c.status === 'active');
      const target = state.characters.find((c) => c.id === action.targetId && c.status === 'active');
      if (!helper || !target) return { ok: false, error: 'Karakter bulunamadı.' };
      if (helper.id === target.id) return { ok: false, error: 'Bir karakter kendini teselli edemez.' };
      if (isBroken(helper)) return { ok: false, error: `${helper.name} kendi morali çöktüğü için kimseyi teselli edemez.` };
      if (target.morale >= 68) return { ok: false, error: `${target.name} şu an teselliye ihtiyaç duymuyor (moral ${target.morale}).` };

      const used = state.consoledToday ?? [];
      if (used.includes(target.id)) return { ok: false, error: `${target.name} bugün zaten teselli edildi.` };
      if (used.includes(helper.id)) return { ok: false, error: `${helper.name} bugün zaten bir arkadaşını teselli etti.` };

      const rel = state.relationships.find(
        (r) => (r.charA === helper.id && r.charB === target.id) || (r.charA === target.id && r.charB === helper.id),
      );
      const empatheticBonus = helper.traits.includes('empathetic') || helper.traits.includes('optimist') ? 6 : 0;
      const bondBonus = rel?.status === 'bonded' ? 5 : 0;
      const moraleGain = 16 + empatheticBonus + bondBonus;
      const helperFirst = helper.name.replace(/^Dr\. /, '').split(' ')[0]!;
      const targetFirst = target.name.replace(/^Dr\. /, '').split(' ')[0]!;

      const characters = state.characters.map((c) => {
        if (c.id === target.id) {
          return {
            ...c,
            morale: clamp(c.morale + moraleGain),
            brokenDays: Math.max(0, c.brokenDays - 1),
            traumaNote: undefined,
            lastPoseAction: {
              pose: 'console' as const,
              label: `${helperFirst} yanıma oturdu, konuşmak iyi geldi…`,
            },
          };
        }
        if (c.id === helper.id) {
          return {
            ...c,
            fatigue: clamp(c.fatigue + 10),
            morale: clamp(c.morale + 3),
            lastPoseAction: {
              pose: 'console' as const,
              label: `${targetFirst} yalnız değil, birlikte atlatacağız.`,
            },
          };
        }
        return c;
      });

      const relationships = state.relationships.map((r) => {
        const match =
          (r.charA === helper.id && r.charB === target.id) ||
          (r.charA === target.id && r.charB === helper.id);
        if (!match) return r;
        const nextAff = clamp(r.affinity + 12, -100, 100);
        const status: 'bonded' | 'conflicted' | 'tense' | 'neutral' =
          nextAff >= 35 ? 'bonded' : nextAff <= -35 ? 'conflicted' : nextAff <= -10 ? 'tense' : 'neutral';
        return {
          ...r,
          affinity: nextAff,
          status,
          lastDialogue: `${helperFirst}, ${targetFirst}'in yanına oturup uzun uzun dertleşti.`,
        };
      });

      const latestReport = state.reports[0];
      const entry = {
        tone: 'good' as const,
        text: `${helper.name}, çökkün haldeki ${target.name} ile konuşup onu teselli etti (Moral +${moraleGain}).`,
      };
      const reports = latestReport
        ? [{ ...latestReport, entries: [...latestReport.entries, entry] }, ...state.reports.slice(1)]
        : [{ day: state.day, entries: [entry] }];

      return {
        ok: true,
        state: {
          ...state,
          characters,
          relationships,
          consoledToday: [...used, helper.id, target.id],
          reports,
        },
      };
    }

    case 'resolveDoorVisitor': {
      return applyDoorVisitorChoice(state, action.choiceId);
    }
  }
}

/**
 * Bir günü çözer. Aşamalar sırayla aynı bağlam (TurnContext) üzerinde çalışır;
 * RNG çağrılarının sırası kritik olduğundan aşamaların sırası değiştirilmemelidir.
 */
export function resolveTurn(prevState: GameState): GameState {
  if (prevState.gameOver) return prevState;
  const ctx = createTurnContext(prevState);
  absentPhase(ctx);
  powerPhase(ctx);
  dayTasksPhase(ctx);
  craftingPhase(ctx);
  carePhase(ctx);
  passiveProductionPhase(ctx);
  spoilagePhase(ctx);
  scavengePhase(ctx);
  raidOutPhase(ctx);
  sleepPhase(ctx);
  homeRaidPhase(ctx);
  gainMastery(ctx.characters, isBroken, ctx.entries);
  winterPhase(ctx);
  needsPhase(ctx);
  worldPhase(ctx);
  territoryPhase(ctx);
  return finishPhase(ctx);
}

/**
 * Kararı hafızaya yazar, geri dönecekse gününü belirler; çözülen sahne bir
 * geri dönüşse asıl kaydın sonucunu işler. Deterministiktir (karma ile).
 */
function rememberChoice(
  state: GameState,
  dilemma: PendingDilemma,
  choice: DilemmaChoice,
  summary: string,
): Pick<GameState, 'memories' | 'seenDilemmas'> {
  let memories = (state.memories ?? []).map((m) => ({ ...m }));
  const seenDilemmas = [...(state.seenDilemmas ?? [])];
  const tplId = dilemma.templateId;

  if (tplId && ECHO_SCENES[tplId]) {
    // Geri dönen sahne çözüldü: asıl kararın sonucunu yaz.
    const origin = memories.find((m) => m.echoScene === tplId && m.returnedDay !== undefined && !m.outcome);
    if (origin) origin.outcome = summary;
  } else if (tplId && !seenDilemmas.includes(tplId)) {
    seenDilemmas.push(tplId);
  }

  if (choice.memory || choice.echo) {
    const id = `m_${state.day}_${tplId ?? dilemma.id}_${choice.id}`;
    const h = hashString(`${state.seed}:${id}`);
    let echoScene: string | undefined;
    let dueDay: number | undefined;
    if (choice.echo && ECHO_SCENES[choice.echo.scene]) {
      const chance = choice.echo.chance ?? 1;
      if ((h % 1000) / 1000 < chance) {
        const span = Math.max(0, choice.echo.maxDays - choice.echo.minDays);
        echoScene = choice.echo.scene;
        dueDay = state.day + choice.echo.minDays + ((h >>> 10) % (span + 1));
      }
    }
    memories = [
      ...memories,
      {
        id,
        day: state.day,
        text: fillChar(choice.memory ?? summary, dilemma.charName),
        tone: memoryTone(choice.moralDelta),
        charName: dilemma.charName,
        echoScene,
        dueDay,
      },
    ];
  }
  return { memories, seenDilemmas };
}

function applyRepLoss(factions: Record<FactionId, FactionStanding>, f: FactionId, loss: number): void {
  const cur = factions[f] ?? INITIAL_FACTIONS[f];
  factions[f] = { ...cur, reputation: clamp(cur.reputation - loss, -100, 100) };
}

/** Bir fraksiyona yardım, rakiplerinin itibarını düşürür (factions yerinde güncellenir). */
function applyRivalPenalties(factions: Record<FactionId, FactionStanding>, helped: FactionId, scale: number): void {
  for (const { faction, loss } of rivalPenalties(helped, scale)) applyRepLoss(factions, faction, loss);
}
