/**
 * Envanter menüsünün saf yardımcıları: filtreler, "ne işe yarar" açıklaması ve
 * bir eşyayla yapılabilecek eylemler. Arayüz (components/InventoryMenu.tsx)
 * yalnızca bunları gösterir; kurallar değişirse burası güncellenir.
 */
import {
  ARMORS,
  CATEGORY_NAMES,
  ITEMS,
  ITEM_IDS,
  HEAT_FUEL,
  MANUAL_POWER_ITEMS,
  NIGHT_SCOPE_RISK,
  ITEM_ROLES,
  PERSONAL_USES,
  RECIPES,
  SALVAGE,
  SURVIVAL,
  WEAPONS,
  activeCharacters,
  count,
  salvageBlocker,
  type Character,
  type GameAction,
  type GameState,
  type ItemCategory,
  type ItemId,
} from '@kusatma/rules';

export type InventoryFilter = 'all' | 'catalog' | 'usable' | 'food' | 'medical' | 'weapon' | 'gear' | 'raw' | 'luxury';

export const INVENTORY_FILTERS: { id: InventoryFilter; label: string; categories?: ItemCategory[] }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'usable', label: 'Kullanılabilir' },
  { id: 'food', label: 'Yiyecek', categories: ['food'] },
  { id: 'medical', label: 'Tıbbi', categories: ['medical'] },
  { id: 'weapon', label: 'Silah', categories: ['weapon'] },
  { id: 'gear', label: 'Alet ve zırh', categories: ['tool'] },
  { id: 'raw', label: 'Ham madde', categories: ['raw'] },
  { id: 'luxury', label: 'Değerli', categories: ['luxury'] },
  { id: 'catalog', label: 'Katalog' },
];

export type EquipSlot = 'weapon' | 'armor' | 'tool' | 'pack';
export const EQUIP_SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: 'Silah',
  armor: 'Zırh',
  tool: 'Alet',
  pack: 'Çanta',
};

const EAT_ITEMS: ItemId[] = ['meal', 'canned', 'rawFood', 'vegetables'];
const DRINK_ITEMS: ItemId[] = ['cleanWater', 'dirtyWater'];

/** Tıbbi eşyanın kimin işine yarayacağı (turn/care.ts'teki koşulların aynısı). */
const MEDICAL_NEED: Partial<Record<ItemId, (c: Character) => string | null>> = {
  bandage: (c) => (c.wound > 0 ? 'yaralı' : null),
  meds: (c) => (c.illness > 0 ? 'hasta' : null),
  antibiotics: (c) =>
    c.specialCondition === 'infection' ? 'enfeksiyon' : c.illness >= 2 ? 'ağır hasta' : null,
  sterileKit: (c) =>
    c.specialCondition === 'infection' ? 'enfeksiyon' : c.wound > 0 ? 'yaralı' : c.illness >= 2 ? 'ağır hasta' : null,
  insulin: (c) =>
    c.specialCondition === 'diabeticCrisis' ? 'diyabet krizi' : c.traits.includes('diabetic') ? 'diyabetli' : null,
  painkillers: (c) => (c.specialCondition === 'trauma' ? 'travma' : c.morale < 35 ? 'morali çökük' : null),
};

/** Eşyanın oyundaki işlevi, kısa maddeler halinde. */
export function itemUses(item: ItemId): string[] {
  const def = ITEMS[item];
  const out: string[] = [];
  if (def.nutrition) out.push(`Yenir: açlığı ${def.nutrition} puan giderir. Aşağıdan bir kişiye tıklayarak anında yedirebilirsin.`);
  if (item === 'cleanWater') out.push('Susuzluğu 50 puan giderir; aşağıdan bir kişiye anında içirebilir ya da yemek/ilaç yapımında kullanabilirsin.');
  if (item === 'dirtyWater') out.push('Kaynatılınca içme suyu kadar iyidir (susuzluk −50): ocak ya da sobada 1, açık ateşte 2 odun değeri yakıt. Yakıt yoksa çiğ içilir ve hastalık yapabilir. Filtreden geçince yakıtsız içilir.');
  if (MEDICAL_NEED[item]) out.push('Tedavi listesindeki kişilere gece kendiliğinden uygulanır.');
  if (def.equippable === 'weapon') {
    const w = WEAPONS[item as keyof typeof WEAPONS];
    if (w) {
      out.push(`Silah yuvasına takılır: +${w.power} savaş gücü${w.ammo ? `, ${ITEMS[w.ammo].name} ister (yoksa +${w.dryPower})` : ', cephane istemez'}.`);
      if (w.homeMult > 1) out.push(`Sığınak savunmasında ×${w.homeMult} etkili.`);
    }
  }
  if (def.equippable === 'armor') {
    const a = ARMORS[item as keyof typeof ARMORS];
    if (a) out.push(`Zırh yuvasına takılır: +${a.power} güç, alınan hasar ×${a.mitigation}.`);
  }
  if (def.equippable === 'tool') out.push('Alet yuvasına takılır; gece keşfinde taşıyan kişiye yarar.');
  if (item === 'crowbar') out.push('Baskında kapıyı zorlar (kapı kırma +2); kürekle birlikte köprü enkazını açar.');
  if (item === 'shovel') out.push('Baskında kapıyı zorlar (kapı kırma +1); levyeyle birlikte köprü enkazını açar.');
  if (item === 'flashlight') out.push('Karanlıkta yolu görür: gece görevinde karşılaşma riski ×0.85.');
  if (item === 'warmCoat') out.push('Ayazda dışarı çıkan kişinin donma riski ×0.3. Kış keşfinin vazgeçilmezi.');
  if (item === 'motoJacket') out.push('Ayazda donma riski ×0.65; hem korur hem ısıtır.');
  if (item === 'plasticTank') out.push('Atölyede Su Deposu kurmak için gerekir: depo başına +25 su saklanır, fazlası dökülmez.');
  if (item === 'wood') out.push('Yatak, barikat, ocak gibi yapıların ve kömürün ham maddesi.');
  if (def.equippable === 'pack') out.push('Çanta yuvasına takılır; keşifte daha çok ganimet taşınır.');
  if (def.slotBonus) out.push(`+${def.slotBonus} çanta slotu.`);
  const ammoFor = Object.values(WEAPONS).filter((w) => w.ammo === item).map((w) => w.name);
  if (ammoFor.length) out.push(`Cephane: ${ammoFor.join(', ')}.`);
  if (MANUAL_POWER_ITEMS.includes(item)) out.push(`Aküye bağlanabilir: +${def.powerCharge} Ah.`);
  if (item === 'fuel') out.push('Jeneratör varsa her gün 1 bidon yakar ve aküyü doldurur.');
  if (item === 'molotov' || item === 'breachCharge') out.push('Baskın ekibine kit olarak verilir (Şehir › Baskın).');
  if (item === 'bearTrap' || item === 'barbedWire' || item === 'shockTrapMod')
    out.push('Depoda durdukça gece baskınlarında sığınağı korur.');
  if (item === 'cigarettes') out.push('Sigara tiryakileri her akşam 1 tane içer; bulamazsa morali düşer. Takasta çok geçer.');
  if (item === 'coffee') {
    out.push('Kahve tiryakileri her akşam 1 fincan içer: yorgunluk azalır; bulamazsa moral düşer.');
    out.push(`Nöbetçi gece 1 fincan içer: baskını fark etme +%${Math.round(ITEM_ROLES.coffeeGuard.detect * 100)}, yorgunluk ${ITEM_ROLES.coffeeGuard.fatigue}.`);
  }
  if (item === 'alcohol') out.push(`Bandaj yoksa yaralının yarası alkolle temizlenir: mikrop kapma olasılığı %${Math.round((1 - ITEM_ROLES.alcoholInfectionMult) * 100)} düşer.`);
  if (item === 'painkillers') out.push('Yaralı biri gece keşfe ya da baskına çıkarken 1 tane alır: yaranın güç cezası yarıya iner.');
  if (item === 'lockpick') out.push(`Kapıyı kırmadan açar: keşifte iz bırakma olasılığı %${Math.round((1 - ITEM_ROLES.lockpickTrailMult) * 100)} azalır; baskında kapıyı açmaya yardım eder.`);
  const personal = PERSONAL_USES[item];
  if (personal) out.push(`Bir kişiye elden verilebilir: ${personal.text}.`);
  const heat = HEAT_FUEL.find((f) => f.item === item);
  if (heat) out.push(`Kışın sobada yanar: 1 birimi ${heat.heat} odun değerinde ısı verir${heat.heat > 1 ? '; soba önce kömürü yakar' : ''}.`);
  if (item === 'nightScope') out.push(`Gece görevinde karşılaşma riski ×${NIGHT_SCOPE_RISK}.`);
  if (item === 'seeds') out.push('Sebze bahçesinde ekilir; sebzeden yeniden ayıklanabilir.');
  if (item === 'weaponParts') out.push('Atölye › Ekipman bölümünde silahı kalıcı güçlendirir.');
  if (SALVAGE[item]) out.push('Fazlası ya da aşınmışı sökülüp parçalarına ayrılabilir.');
  if (out.length === 0) {
    const n = RECIPES.filter((r) => (r.inputs[item] ?? 0) > 0).length;
    if (n) out.push(`${n} tarifte girdi; neye dönüştüğü aşağıdaki zincirde.`);
  }
  return out;
}

/** Bu eşyayı şu an kimler takıyor. */
export function equippedBy(state: GameState, item: ItemId): Character[] {
  const slot = ITEMS[item].equippable;
  if (!slot) return [];
  return activeCharacters(state).filter((c) => (c.equipment[slot] ?? 'none') === item);
}

export interface PersonAction {
  charId: string;
  name: string;
  /** Kişinin durumu: "aç 62", "yaralı", "şu an: Bıçak". */
  note: string;
  /** Bu eşya bu kişide zaten seçili/takılı mı? */
  active: boolean;
  label: string;
  action: GameAction | null;
  disabledReason?: string;
}

export interface ItemActions {
  kind: 'eat' | 'medicine' | 'equip' | 'power' | 'personal' | 'none';
  title: string;
  people: PersonAction[];
  /** Kişiye bağlı olmayan tek eylem (aküye bağla). */
  direct?: { label: string; action: GameAction; disabledReason?: string };
}

export function itemActions(state: GameState, item: ItemId): ItemActions {
  const def = ITEMS[item];
  const crew = activeCharacters(state);
  const qty = count(state.inventory, item);

  if (EAT_ITEMS.includes(item)) {
    return {
      kind: 'eat',
      title: `Kime hemen yedirilsin? (Açlık −${def.nutrition ?? 25})`,
      people: crew.map((c) => {
        const hungry = c.hunger >= SURVIVAL.hunger.eatThreshold;
        return {
          charId: c.id,
          name: c.name,
          note: `açlık ${Math.round(c.hunger)}${hungry ? '' : ' · tok'}`,
          active: false,
          label: 'Hemen Yedir',
          action: { type: 'useItem', item, charId: c.id },
          disabledReason: qty === 0 ? 'Stokta yok' : undefined,
        };
      }),
    };
  }

  if (DRINK_ITEMS.includes(item)) {
    const relief = SURVIVAL.thirst.cleanWaterRelief;
    return {
      kind: 'eat',
      title: `Kime su içirilsin? (Susuzluk −${relief})`,
      people: crew.map((c) => {
        const thirsty = c.thirst >= 20;
        return {
          charId: c.id,
          name: c.name,
          note: `susuzluk ${Math.round(c.thirst)}${thirsty ? '' : ' · suya doygun'}`,
          active: false,
          label: 'Su İçir',
          action: { type: 'useItem', item, charId: c.id },
          disabledReason: qty === 0 ? 'Stokta yok' : undefined,
        };
      }),
    };
  }

  const need = MEDICAL_NEED[item];
  if (need) {
    return {
      kind: 'medicine',
      title: 'Kimin tedavisi açık?',
      people: crew.map((c) => {
        const why = need(c);
        const active = c.orders.medicine === 'auto';
        return {
          charId: c.id,
          name: c.name,
          note: why ?? 'ihtiyacı yok',
          active,
          label: active ? 'Tedavi açık' : 'Tedaviyi aç',
          action: { type: 'setMedicine', charId: c.id, medicine: active ? 'none' : 'auto' },
        };
      }),
    };
  }

  if (def.equippable) {
    const slot = def.equippable;
    const wearing = equippedBy(state, item).length;
    return {
      kind: 'equip',
      title: `Kime verilsin? (${EQUIP_SLOT_NAMES[slot]} yuvası)`,
      people: crew.map((c) => {
        const cur = (c.equipment[slot] ?? 'none') as string;
        const active = cur === item;
        const free = qty - wearing;
        return {
          charId: c.id,
          name: c.name,
          note: cur === 'none' ? `${EQUIP_SLOT_NAMES[slot].toLowerCase()} yok` : `şu an: ${ITEMS[cur as ItemId]?.name ?? cur}`,
          active,
          label: active ? 'Çıkar' : 'Donat',
          action: { type: 'setEquipment', charId: c.id, slot, value: active ? 'none' : item },
          disabledReason: !active && free <= 0 ? (qty === 0 ? 'Stokta yok' : 'Hepsi kullanımda') : undefined,
        };
      }),
    };
  }

  const personal = PERSONAL_USES[item];
  if (personal) {
    return {
      kind: 'personal',
      title: `Kime verilsin? (${personal.text})`,
      people: crew.map((c) => ({
        charId: c.id,
        name: c.name,
        note: `moral ${Math.round(c.morale)} · yorgunluk ${Math.round(c.fatigue)}`,
        active: false,
        label: 'Ver',
        action: { type: 'useItem', item, charId: c.id },
        disabledReason: qty === 0 ? 'Stokta yok' : undefined,
      })),
    };
  }

  if (MANUAL_POWER_ITEMS.includes(item)) {
    const full = state.powerStorage >= state.maxPowerStorage;
    return {
      kind: 'power',
      title: `Akü: ${Math.round(state.powerStorage)}/${state.maxPowerStorage} Ah`,
      people: [],
      direct: {
        label: `Aküye bağla (+${def.powerCharge} Ah)`,
        action: { type: 'useItem', item },
        disabledReason: qty === 0 ? 'Stokta yok' : full ? 'Akü dolu' : undefined,
      },
    };
  }

  return { kind: 'none', title: '', people: [] };
}

export function isUsable(item: ItemId): boolean {
  return (
    EAT_ITEMS.includes(item) ||
    DRINK_ITEMS.includes(item) ||
    !!MEDICAL_NEED[item] ||
    !!ITEMS[item].equippable ||
    MANUAL_POWER_ITEMS.includes(item) ||
    !!PERSONAL_USES[item]
  );
}

export interface SalvageInfo {
  yields: [ItemId, number][];
  action: GameAction;
  disabledReason?: string;
}

/** Söküm düğmesi için: ne verir, yapılabilir mi. Sökülemeyen eşyada null. */
export function salvageInfo(state: GameState, item: ItemId): SalvageInfo | null {
  const table = SALVAGE[item];
  if (!table) return null;
  return {
    yields: Object.entries(table) as [ItemId, number][],
    action: { type: 'salvageItem', item },
    disabledReason: salvageBlocker(state, item) ?? undefined,
  };
}

/** Filtreye uyan, stokta olan (ya da takılı olan) eşyalar; önce kullanılabilirler değil, kategori sırası korunur. */
export function filterItems(state: GameState, filter: InventoryFilter): ItemId[] {
  const f = INVENTORY_FILTERS.find((x) => x.id === filter)!;
  if (filter === 'catalog') return [...ITEM_IDS];
  return ITEM_IDS.filter((id) => {
    if (count(state.inventory, id) <= 0) return false;
    if (filter === 'usable') return isUsable(id);
    return !f.categories || f.categories.includes(ITEMS[id].category);
  });
}

/** Aramada Türkçe harf ve büyük/küçük farkı önemsenmez: "su" "Su Filtresi"ni, "cakmak" "Çakmak"ı bulur. */
export function foldText(t: string): string {
  return t
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[ch] ?? ch);
}

/** Eşya adı ya da türü aramayla eşleşiyor mu. */
export function matchItemQuery(item: ItemId, query: string): boolean {
  const q = foldText(query.trim());
  if (!q) return true;
  const hay = foldText(`${ITEMS[item].name} ${CATEGORY_NAMES[ITEMS[item].category]}`);
  return q.split(/\s+/).every((part) => hay.includes(part));
}
