/**
 * Eşya ağı: her eşyanın nereden geldiği (mekân, tarif, söküm) ve neye dönüştüğü (tarif, söküm,
 * doğrudan kullanım). Envanterdeki "Üretim zinciri" bölümü ve atölye tarif kartları buradan okur;
 * content.test benzeri "ölü eşya yok" denetimi de (itemGraph.test.ts).
 */
import {
  HEAT_FUEL,
  ITEMS,
  ITEM_IDS,
  LOCATIONS,
  LOCATION_IDS,
  RECIPES,
  SALVAGE,
  STRUCTURES,
  type ItemId,
  type LocationDef,
  type Recipe,
} from '@kusatma/rules';

export interface ItemLinks {
  /** Bu eşyanın bulunduğu mekânlar. */
  foundAt: LocationDef[];
  /** Bu eşyayı üreten tarifler. */
  madeBy: Recipe[];
  /** Bu eşyayı girdi olarak kullanan tarifler. */
  usedIn: Recipe[];
  /** Sökülünce verdikleri. */
  salvage: [ItemId, number][];
  /** Sökülünce bu eşyayı veren eşyalar. */
  salvagedFrom: ItemId[];
}

const linkCache = new Map<ItemId, ItemLinks>();

export function itemLinks(item: ItemId): ItemLinks {
  const hit = linkCache.get(item);
  if (hit) return hit;
  const links: ItemLinks = {
    foundAt: LOCATION_IDS.map((id) => LOCATIONS[id]).filter((loc) => (loc.stock[item] ?? 0) > 0),
    madeBy: RECIPES.filter((r) => r.output.kind === 'item' && r.output.item === item),
    usedIn: RECIPES.filter((r) => (r.inputs[item] ?? 0) > 0),
    salvage: Object.entries(SALVAGE[item] ?? {}) as [ItemId, number][],
    salvagedFrom: ITEM_IDS.filter((id) => (SALVAGE[id]?.[item] ?? 0) > 0),
  };
  linkCache.set(item, links);
  return links;
}

export type ItemTier = 'raw' | 'intermediate' | 'final';

/** Zincirdeki yeri: yalnızca girdi olan ham madde, hem üretilip hem girdi olan ara ürün, ya da son ürün. */
export function itemTier(item: ItemId): ItemTier {
  const { madeBy, usedIn } = itemLinks(item);
  if (madeBy.length > 0 && usedIn.length > 0) return 'intermediate';
  if (usedIn.length > 0) return 'raw';
  return 'final';
}

export const TIER_LABELS: Record<ItemTier, string> = {
  raw: 'Ham madde',
  intermediate: 'Ara ürün',
  final: 'Son ürün',
};

/** Bir tarifin çıktısının adı ve görsel anahtarı. */
export function recipeOutputName(r: Recipe): string {
  return r.output.kind === 'structure' ? STRUCTURES[r.output.structure].name : ITEMS[r.output.item].name;
}

/**
 * Kaç farklı şeyin bu eşyayı istediği (tarif çıktıları tekilleştirilir).
 * 3 ve üstü "rekabetli": aynı birim için oyuncu seçim yapmak zorunda.
 */
export function demandCount(item: ItemId): number {
  const outs = new Set(
    itemLinks(item).usedIn.map((r) => (r.output.kind === 'structure' ? `s:${r.output.structure}` : `i:${r.output.item}`)),
  );
  return outs.size;
}

export const CONTESTED_AT = 3;

/** Bu eşyaya en çok rakip olan diğer çıktılar ("Barut mu, Mermi mi?") — arayüz ipucu. */
export function competingOutputs(item: ItemId, limit = 4): string[] {
  const names: string[] = [];
  for (const r of itemLinks(item).usedIn) {
    const n = recipeOutputName(r);
    if (!names.includes(n)) names.push(n);
    if (names.length >= limit) break;
  }
  return names;
}

/**
 * Ganimet kartlarının altındaki tek satırlık "ne işe yarar": yenir, içilir, kuşanılır
 * ya da hangi yapı/eşyaya dönüşür. Oyuncu bulduğu şeyin değerini hemen görsün diye.
 */
export function itemShortUse(item: ItemId): string {
  const def = ITEMS[item];
  if (def.nutrition) return 'Yenir';
  if (item === 'cleanWater') return 'İçilir';
  if (item === 'dirtyWater') return 'Kaynatılınca içilir';
  if (def.equippable === 'weapon') return 'Silah olarak kuşanılır';
  if (def.equippable === 'armor') return 'Zırh olarak giyilir';
  if (def.equippable === 'pack') return 'Çanta: daha çok taşır';
  if (def.equippable === 'tool') return 'Alet olarak kuşanılır';
  const burns = HEAT_FUEL.some((f) => f.item === item);
  const outs = competingOutputs(item, burns ? 1 : 2);
  if (burns) return outs.length > 0 ? `Sobada yanar · → ${outs[0]}` : 'Sobada yanar';
  if (outs.length > 0) return `→ ${outs.join(', ')}`;
  if (def.category === 'medical') return 'Tedavide kullanılır';
  if (def.powerCharge) return 'Aküyü doldurur';
  if (def.category === 'luxury') return 'Moral ve takas';
  return 'Takasta değerli';
}
