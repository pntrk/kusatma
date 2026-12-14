/**
 * Ağdan gelen eylem doğrulaması. Çevrimiçi oyunda istemci yalnızca emir gönderir; sunucu emri
 * bilinen biçime göre baştan kurar. Tanınmayan alanlar atılır, geçersiz değerli eylem reddedilir.
 * Kuralların kendisi (kaynak yeter mi, yapı kurulu mu) applyAction'da denetlenir; burası yalnızca
 * biçimi ve izinli değerleri korur, böylece uydurulmuş bir nesne kural katmanına ulaşamaz.
 */
import { ARMORS, ITEM_IDS, LOCATION_IDS, RECIPES_BY_ID, STRUCTURES, WEAPONS } from './content';
import type {
  AutoRuleId,
  NightStance,
  ArmorChoice,
  DayTask,
  EatChoice,
  FactionId,
  GameAction,
  HeaterMode,
  ItemId,
  LocationId,
  NightMission,
  NightTask,
  PackChoice,
  PowerSwitchId,
  PvpNightMode,
  RationPolicy,
  SabotageTarget,
  SearchFocus,
  ShelterDoctrineId,
  Stance,
  StructureId,
  ToolChoice,
  WeaponChoice,
} from './types';

type Raw = Record<string, unknown>;

const ITEM_SET = new Set<string>(ITEM_IDS);
const LOCATION_SET = new Set<string>(LOCATION_IDS);
const STRUCTURE_SET = new Set<string>(Object.keys(STRUCTURES));
const WEAPON_SET = new Set<string>(['none', ...Object.keys(WEAPONS)]);
const ARMOR_SET = new Set<string>(['none', ...Object.keys(ARMORS)]);
const TOOL_SET = new Set<ToolChoice>(['none', 'crowbar', 'lockpick', 'flashlight', 'shovel', 'nightScope']);
const PACK_SET = new Set<PackChoice>(['none', 'tacticalPack']);
const DAY_KINDS = new Set<DayTask['kind']>(['rest', 'craft', 'cook', 'treat', 'garden', 'radio', 'water', 'clearPanels']);
const AUTO_RULE_SET = new Set<AutoRuleId>(['lowFoodScavenge', 'lowHealthRest', 'lowFuelHeaterOff']);
const EAT_SET = new Set<EatChoice>(['auto', 'none', 'meal', 'canned', 'rawFood', 'vegetables']);
const FACTION_SET = new Set<FactionId>(['trader', 'church', 'gang', 'military']);
const FACTION_ACTIONS = new Set(['bribe', 'aid', 'intel', 'pass'] as const);
const HEATER_SET = new Set<HeaterMode>(['off', 'save', 'warm']);
const RATION_SET = new Set<RationPolicy>(['generous', 'measured', 'strict']);
const NIGHT_STANCE_SET = new Set<NightStance>(['none', 'watch', 'hide', 'ambush']);
const POWER_SET = new Set<PowerSwitchId>(['nightLights', 'trapAlarm', 'floodlight', 'airPurifier', 'cooler', 'radio']);
const DOCTRINE_SET = new Set<ShelterDoctrineId>(['military', 'trade', 'engineering', 'shadow']);
const PVP_MODE_SET = new Set<PvpNightMode>(['raid', 'scout', 'sabotage', 'support']);
const SABOTAGE_SET = new Set<SabotageTarget>(['power', 'traps', 'barricade']);
const STANCE_SET = new Set<Stance>(['cautious', 'aggressive']);
const MISSION_SET = new Set<NightMission>(['search', 'scout', 'support', 'patrol']);
const FOCUS_SET = new Set<SearchFocus>(['any', 'food', 'medical', 'materials', 'gear']);
const WEAPON_UPGRADES = new Set(['knife', 'pistol', 'rifle'] as const);
const KITCHEN_RECIPES = new Set([
  'cook_meal',
  'cook_veggie_stew',
  'can_food',
  'filter_water',
  'filter_water_charcoal',
  'build_stove',
  'build_waterFilter',
  'build_rainCollector',
] as const);

function str(v: unknown, max = 80): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null;
}

function oneOf<T extends string>(v: unknown, set: ReadonlySet<T>): T | null {
  return typeof v === 'string' && set.has(v as T) ? (v as T) : null;
}

function int(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

function item(v: unknown): ItemId | null {
  return typeof v === 'string' && ITEM_SET.has(v) ? (v as ItemId) : null;
}

function dayTask(v: unknown): DayTask | null {
  if (!v || typeof v !== 'object') return null;
  const kind = oneOf((v as Raw).kind, DAY_KINDS);
  return kind ? { kind } : null;
}

function nightTask(v: unknown): NightTask | null {
  if (!v || typeof v !== 'object') return null;
  const t = v as Raw;
  if (t.kind === 'sleep') return { kind: 'sleep' };
  if (t.kind === 'guard') return { kind: 'guard' };
  const weapon = oneOf(t.weapon, WEAPON_SET as ReadonlySet<WeaponChoice>) ?? 'none';
  if (t.kind === 'scavenge') {
    const locationId = typeof t.locationId === 'string' && LOCATION_SET.has(t.locationId) ? (t.locationId as LocationId) : null;
    const stance = oneOf(t.stance, STANCE_SET);
    if (!locationId || !stance) return null;
    const task: NightTask = { kind: 'scavenge', locationId, stance, weapon };
    const mission = oneOf(t.mission, MISSION_SET);
    if (mission) task.mission = mission;
    const focus = oneOf(t.focus, FOCUS_SET);
    if (focus) task.focus = focus;
    return task;
  }
  if (t.kind === 'raidPlayer') {
    const targetPlayerId = str(t.targetPlayerId, 60);
    if (!targetPlayerId) return null;
    const task: NightTask = { kind: 'raidPlayer', targetPlayerId, weapon };
    const mode = oneOf(t.mode, PVP_MODE_SET);
    if (mode) task.mode = mode;
    const sabotageTarget = oneOf(t.sabotageTarget, SABOTAGE_SET);
    if (sabotageTarget) task.sabotageTarget = sabotageTarget;
    if (t.kit && typeof t.kit === 'object') {
      const k = t.kit as Raw;
      task.kit = { molotov: int(k.molotov, 0, 4) ?? 0, breachCharge: int(k.breachCharge, 0, 3) ?? 0 };
    }
    return task;
  }
  return null;
}

/**
 * Ağdan gelen ham eylemi güvenli bir GameAction'a çevirir; biçim tutmazsa null.
 * resolveNightTactic'in olay nesnesi burada geçirilir ama sunucu onu kendi ürettiği olayla değiştirir.
 */
export function sanitizeAction(input: unknown): GameAction | null {
  if (!input || typeof input !== 'object') return null;
  const a = input as Raw;
  const charId = str(a.charId, 60);
  switch (a.type) {
    case 'setDayTask': {
      const task = dayTask(a.task);
      return charId && task ? { type: 'setDayTask', charId, task } : null;
    }
    case 'setNightTask': {
      const task = nightTask(a.task);
      return charId && task ? { type: 'setNightTask', charId, task } : null;
    }
    case 'setEat': {
      const eat = oneOf(a.eat, EAT_SET);
      return charId && eat ? { type: 'setEat', charId, eat } : null;
    }
    case 'setMedicine':
      return charId && (a.medicine === 'auto' || a.medicine === 'none') ? { type: 'setMedicine', charId, medicine: a.medicine } : null;
    case 'setIsolation':
      return charId && typeof a.isolated === 'boolean' ? { type: 'setIsolation', charId, isolated: a.isolated } : null;
    case 'setEquipment': {
      const slot = a.slot;
      const value = a.value;
      const valid =
        (slot === 'weapon' && WEAPON_SET.has(value as string)) ||
        (slot === 'armor' && ARMOR_SET.has(value as ArmorChoice)) ||
        (slot === 'tool' && TOOL_SET.has(value as ToolChoice)) ||
        (slot === 'pack' && PACK_SET.has(value as PackChoice));
      return charId && valid ? { type: 'setEquipment', charId, slot, value: value as string } : null;
    }
    case 'repairEquipment':
    case 'buy':
    case 'sell':
    case 'donate':
    case 'salvageItem': {
      const it = item(a.item);
      return it ? ({ type: a.type, item: it } as GameAction) : null;
    }
    case 'useItem': {
      const it = item(a.item);
      if (!it) return null;
      return charId ? { type: 'useItem', item: it, charId } : { type: 'useItem', item: it };
    }
    case 'upgradeWeapon': {
      const weapon = oneOf(a.weapon, WEAPON_UPGRADES);
      return weapon ? { type: 'upgradeWeapon', weapon } : null;
    }
    case 'upgradeStructure': {
      const structure = typeof a.structure === 'string' && STRUCTURE_SET.has(a.structure) ? (a.structure as StructureId) : null;
      return structure ? { type: 'upgradeStructure', structure } : null;
    }
    case 'clearBridge':
    case 'acceptNewcomer':
    case 'rejectNewcomer':
      return { type: a.type } as GameAction;
    case 'resolveDilemma': {
      const choiceId = str(a.choiceId, 60);
      return choiceId ? { type: 'resolveDilemma', choiceId } : null;
    }
    case 'factionAction': {
      const factionId = oneOf(a.factionId, FACTION_SET);
      const actionKind = oneOf(a.actionKind, FACTION_ACTIONS);
      return factionId && actionKind ? { type: 'factionAction', factionId, actionKind } : null;
    }
    case 'fulfillRequest': {
      const requestId = str(a.requestId, 80);
      return requestId ? { type: 'fulfillRequest', requestId } : null;
    }
    case 'enqueueCraft': {
      const recipeId = typeof a.recipeId === 'string' && RECIPES_BY_ID[a.recipeId] ? a.recipeId : null;
      return recipeId ? { type: 'enqueueCraft', recipeId } : null;
    }
    case 'cancelCraft': {
      const index = int(a.index, 0, 99);
      return index === null ? null : { type: 'cancelCraft', index };
    }
    case 'setHeaterMode': {
      const mode = oneOf(a.mode, HEATER_SET);
      return mode ? { type: 'setHeaterMode', mode } : null;
    }
    case 'setRationPolicy': {
      const policy = oneOf(a.policy, RATION_SET);
      return policy ? { type: 'setRationPolicy', policy } : null;
    }
    case 'setNightStance': {
      const stance = oneOf(a.stance, NIGHT_STANCE_SET);
      return stance ? { type: 'setNightStance', stance } : null;
    }
    case 'toggleAutoRule': {
      const rule = oneOf(a.rule, AUTO_RULE_SET);
      return rule && typeof a.enabled === 'boolean' ? { type: 'toggleAutoRule', rule, enabled: a.enabled } : null;
    }
    case 'clearSolarPanels':
      return charId ? { type: 'clearSolarPanels', charId } : { type: 'clearSolarPanels' };
    case 'setPowerSwitch': {
      const device = oneOf(a.device, POWER_SET);
      return device && typeof a.enabled === 'boolean' ? { type: 'setPowerSwitch', device, enabled: a.enabled } : null;
    }
    case 'setDoctrine': {
      const doctrine = oneOf(a.doctrine, DOCTRINE_SET);
      return doctrine ? { type: 'setDoctrine', doctrine } : null;
    }
    case 'upgradeDoctrine':
      return { type: 'upgradeDoctrine' };
    case 'meltSnow':
      return typeof a.boil === 'boolean' ? { type: 'meltSnow', boil: a.boil } : null;
    case 'instantKitchenAction': {
      const recipeId = oneOf(a.recipeId, KITCHEN_RECIPES);
      if (!recipeId) return null;
      return charId ? { type: 'instantKitchenAction', recipeId, charId } : { type: 'instantKitchenAction', recipeId };
    }
    case 'resolveNightTactic': {
      const choiceId = str(a.choiceId, 60);
      const ev = a.event as Raw | undefined;
      const id = ev && str(ev.id, 120);
      // Olayın içeriği sunucuda yeniden kurulur; burada yalnızca kimliği taşınır.
      return choiceId && id ? ({ type: 'resolveNightTactic', event: { id } as never, choiceId } as GameAction) : null;
    }
    case 'consoleCharacter': {
      const helperId = str(a.helperId, 60);
      const targetId = str(a.targetId, 60);
      return helperId && targetId && helperId !== targetId
        ? { type: 'consoleCharacter', helperId, targetId }
        : null;
    }
    case 'resolveDoorVisitor': {
      const choiceId = str(a.choiceId, 60);
      return choiceId ? { type: 'resolveDoorVisitor', choiceId } : null;
    }
    default:
      return null;
  }
}
