// Gece hedef seçimi için sade özet: seçili kişi her mekânda ne bulur, ne riske girer.
// Saf fonksiyon: haritadaki pinler ve hedef kartı aynı sayıları gösterir.
import {
  ITEMS,
  ITEM_RARITY,
  LOCATIONS,
  LOCATION_IDS,
  canAssignMission,
  isBridgeAccessible,
  routeOpenTo,
  simulateScavenge,
  type Character,
  type Abundance,
  type GameState,
  type ItemCategory,
  type ItemId,
  type LocationId,
  type Rarity,
  type Stance,
  type WeaponChoice,
} from '@kusatma/rules';
import { defaultWeapon } from './plan';

export type TargetTone = 'good' | 'warn' | 'bad' | 'locked';

export interface TargetIntel {
  id: LocationId;
  /** Gidilemiyorsa nedeni (köprü, kar, sis). */
  blocker: string | null;
  rumored: boolean;
  successPct: number;
  injuryPct: number;
  routePct: number;
  /** Karşılaşırsa bile büyük olasılıkla getireceği. */
  lootMin: number;
  /** Beklenen (ortalama) ganimet adedi. */
  lootExp: number;
  /** Hiçbir şeyle karşılaşmazsa getirebileceği en çok (çanta ve raf sınırı). */
  lootMax: number;
  slots: number;
  tone: TargetTone;
  /** Bu kişi için en iyi seçenek. */
  best: boolean;
}

/** Kişinin bu gece kullanacağı duruş ve silah: zaten emri varsa onu, yoksa varsayılanı. */
export function scoutLoadout(state: GameState, c: Character): { stance: Stance; weapon: WeaponChoice } {
  const n = c.orders.night;
  if (n.kind === 'scavenge') return { stance: n.stance, weapon: n.weapon };
  return { stance: 'cautious', weapon: defaultWeapon(state, c) };
}

export function targetBlocker(state: GameState, id: LocationId): string | null {
  const fog = state.districts[LOCATIONS[id].district].fog;
  if (fog === 'hidden') return 'Bölge bilinmiyor';
  if (!isBridgeAccessible(state, id)) return 'Köprü kapalı';
  if (!routeOpenTo(state, id)) return 'Yol karla kapalı';
  if (!canAssignMission(state, id, 'search')) return 'Şu an gidilemez';
  return null;
}

const ABUNDANCE_SHARE: Record<Abundance, number> = { rich: 0.8, medium: 0.45, scarce: 0.15, empty: 0 };

/** Oyuncunun bildiği kadarıyla rafta kalan eşya: son görülen bolluk, yoksa başlangıç stoğu. */
export function knownStock(state: GameState, id: LocationId): number {
  const full = Object.values(LOCATIONS[id].stock).reduce((a, b) => a + (b ?? 0), 0);
  const seen = state.locations.find((l) => l.id === id)?.lastSeenAbundance;
  return seen ? Math.round(full * ABUNDANCE_SHARE[seen]) : full;
}

/**
 * Gece motorundaki ganimet kuralının beklenen değeri: karşılaşmayan çantayı doldurur,
 * karşılaşan aceleyle alır (agresif 4..çanta, temkinli 2..çanta−2); raf stoğu üst sınırdır.
 */
export function expectedLoot(
  slots: number,
  encounterPct: number,
  stance: Stance,
  stock: number,
): { min: number; exp: number; max: number } {
  const cap = Math.max(0, slots);
  const p = Math.max(0, Math.min(1, encounterPct / 100));
  const lo = stance === 'aggressive' ? Math.min(cap, 4) : Math.min(cap, 2);
  const hi = stance === 'aggressive' ? cap : Math.min(cap, Math.max(2, cap - 2));
  const hurried = (lo + hi) / 2;
  const exp = (1 - p) * cap + p * hurried;
  return {
    min: Math.min(lo, stock),
    exp: Math.round(Math.min(exp, stock)),
    max: Math.min(cap, stock),
  };
}

export function targetIntel(state: GameState, c: Character): Record<LocationId, TargetIntel> {
  const { stance, weapon } = scoutLoadout(state, c);
  const out = {} as Record<LocationId, TargetIntel>;
  let bestId: LocationId | null = null;
  let bestScore = -Infinity;
  for (const id of LOCATION_IDS) {
    const fog = state.districts[LOCATIONS[id].district].fog;
    const blocker = targetBlocker(state, id);
    const sim = simulateScavenge(state, c, id, stance, weapon, 'search');
    const loot = expectedLoot(sim.effectiveSlots, sim.encounterRiskPct, stance, knownStock(state, id));
    const tone: TargetTone = blocker
      ? 'locked'
      : sim.overallSuccessPct >= 75
        ? 'good'
        : sim.overallSuccessPct >= 50
          ? 'warn'
          : 'bad';
    out[id] = {
      id,
      blocker,
      rumored: fog === 'rumored',
      successPct: sim.overallSuccessPct,
      injuryPct: sim.injuryRiskPct,
      routePct: sim.routeRiskPct,
      lootMin: loot.min,
      lootExp: loot.exp,
      lootMax: loot.max,
      slots: sim.effectiveSlots,
      tone,
      best: false,
    };
    if (!blocker) {
      // Beklenen ganimet × başarı; bilinmeyen yerler biraz cazip (yeni yol ve harita açar)
      const score = loot.exp * (sim.overallSuccessPct / 100) * (fog === 'rumored' ? 0.9 : 1) - sim.injuryRiskPct * 0.03;
      if (score > bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
  }
  if (bestId) out[bestId].best = true;
  return out;
}

export const CATEGORY_ICONS: Record<ItemCategory, string> = {
  food: '🥫',
  medical: '💊',
  raw: '🔩',
  tool: '🧰',
  weapon: '🔪',
  luxury: '🔋',
};

const SHORT_CATEGORY: Record<ItemCategory, string> = {
  food: 'yiyecek',
  medical: 'ilaç',
  raw: 'malzeme',
  tool: 'alet',
  weapon: 'silah',
  luxury: 'takas',
};

/** Mekânın ağırlıklı ganimet türleri (başlangıç stoğuna göre), en bol olan önce. */
export function lootKinds(id: LocationId, limit = 2): { cat: ItemCategory; icon: string; label: string }[] {
  const by = new Map<ItemCategory, number>();
  for (const [item, qty] of Object.entries(LOCATIONS[id].stock) as [ItemId, number][]) {
    const cat = ITEMS[item].category;
    by.set(cat, (by.get(cat) ?? 0) + qty);
  }
  return [...by.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([cat]) => ({ cat, icon: CATEGORY_ICONS[cat], label: SHORT_CATEGORY[cat] }));
}

const RARITY_ORDER: Record<Rarity, number> = { rare: 0, uncommon: 1, common: 2 };

/** Mekânın tipik ganimeti: en bol olanlar önce, nadirler öne çekilir. */
export function typicalLoot(id: LocationId, limit = 8): ItemId[] {
  const stock = LOCATIONS[id].stock;
  return (Object.keys(stock) as ItemId[])
    .filter((k) => (stock[k] ?? 0) > 0)
    .sort((a, b) => {
      return (stock[b] ?? 0) - (stock[a] ?? 0) || RARITY_ORDER[ITEM_RARITY[a]] - RARITY_ORDER[ITEM_RARITY[b]];
    })
    .slice(0, limit);
}
