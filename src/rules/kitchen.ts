/**
 * Mutfak iş bölümü: gündüz mutfağa verilen kişi, eldeki malzemeyle kendiliğinden yemek pişirir ve suyu
 * arıtır. Oyuncu tek tek tarif seçmek zorunda kalmaz; mutfakta kim varsa ocağı o yönetir.
 *
 * Sıra: içme suyu azsa önce su arıtılır, sonra sıcak yemek (sebze varsa yahni) pişer, iş kalırsa
 * yarınki su arıtılır. Ekibin birkaç günlük yemeği hazırsa fazlası pişirilmez (bozulmasın).
 */
import { ITEMS, KITCHEN, RECIPES_BY_ID } from './content';
import { isWeak } from './helpers';
import { addItem, removeItem } from './internal';
import { recipeBonus } from './upgrades';
import type { Character, GameState, Inventory, ItemId, StructureId } from './types';

type KitchenStructures = Pick<GameState, 'structures' | 'structureLevels'>;

/** Bir aşçının bugün mutfakta çıkarabileceği iş (tarif sayısı). */
export function kitchenRuns(c: Character): number {
  const base = KITCHEN.runs + (c.archetype === 'cook' ? 1 : 0) - (c.fatigue >= 70 ? 1 : 0) - (isWeak(c) ? 1 : 0);
  return Math.max(1, base);
}

/**
 * Mutfak işine engel var mı. Ocak yoksa da mutfağa girilir: açık ateşte (tenekede) pişirilir, fazladan
 * odun yanar ve yahni yapılamaz. Bu yüzden şimdilik engel yok; imza ileride (ör. yangın yasağı) için.
 */
export function kitchenBlocker(_state: Pick<GameState, 'structures'>): string | null {
  return null;
}

/** Ocak yokken açık ateşte sıcak yemek: fazladan odun yakar. */
export const OPEN_FIRE_MEAL: Partial<Record<ItemId, number>> = { rawFood: 1, cleanWater: 1, wood: 2 };

function has(inv: Inventory, inputs: Partial<Record<ItemId, number>>): boolean {
  return (Object.entries(inputs) as [ItemId, number][]).every(([id, n]) => (inv[id] ?? 0) >= n);
}

function built(s: KitchenStructures, id: StructureId): boolean {
  return (s.structures[id] ?? 0) > 0;
}

export interface KitchenResult {
  /** Çalışan tariflerin kimlikleri, sırasıyla. */
  done: string[];
  made: Inventory;
}

/**
 * Mutfakta bugün yapılanları envantere işler (inv yerinde değişir).
 * crew: sığınaktaki kişi sayısı; cookBonus: aşçı mesleğinden gelen ek porsiyon (yemek başına).
 */
export function runKitchen(inv: Inventory, s: KitchenStructures, crew: number, runs: number, cookBonus: number): KitchenResult {
  const done: string[] = [];
  const made: Inventory = {};
  const waterTarget = crew * KITCHEN.waterPerPerson;
  const mealCap = crew * KITCHEN.mealsPerPerson;
  const pick = (): string | null => {
    const filter = built(s, 'waterFilter') && has(inv, RECIPES_BY_ID.filter_water!.inputs) ? 'filter_water' : null;
    const charcoal = built(s, 'stove') && has(inv, RECIPES_BY_ID.filter_water_charcoal!.inputs) ? 'filter_water_charcoal' : null;
    const water = filter ?? charcoal;
    if (water && (inv.cleanWater ?? 0) < waterTarget) return water;
    if ((inv.meal ?? 0) < mealCap) {
      if (built(s, 'stove')) {
        if (has(inv, RECIPES_BY_ID.cook_veggie_stew!.inputs)) return 'cook_veggie_stew';
        if (has(inv, RECIPES_BY_ID.cook_meal!.inputs)) return 'cook_meal';
      } else if (has(inv, OPEN_FIRE_MEAL)) return 'open_fire_meal';
    }
    if (water && (inv.cleanWater ?? 0) < waterTarget * 2) return water;
    return null;
  };
  for (let i = 0; i < runs; i++) {
    const picked = pick();
    if (!picked) break;
    const openFire = picked === 'open_fire_meal';
    const id = openFire ? 'cook_meal' : picked;
    const r = openFire ? { ...RECIPES_BY_ID.cook_meal!, inputs: OPEN_FIRE_MEAL } : RECIPES_BY_ID[id]!;
    if (r.output.kind !== 'item') break;
    for (const [item, n] of Object.entries(r.inputs) as [ItemId, number][]) removeItem(inv, item, n);
    const meal = r.output.item === 'meal';
    const qty =
      r.output.qty +
      (id === 'cook_meal' && !openFire ? recipeBonus(s, id) : 0) +
      (id === 'cook_veggie_stew' ? Math.max(0, (s.structureLevels?.stove ?? 1) - 1) : 0) +
      (meal ? cookBonus : 0);
    addItem(inv, r.output.item, qty);
    made[r.output.item] = (made[r.output.item] ?? 0) + qty;
    done.push(picked);
  }
  return { done, made };
}

/** Rapor satırı: "3 sıcak yemek, 2 içme suyu". */
export function kitchenSummary(made: Inventory): string {
  return (Object.entries(made) as [ItemId, number][]).map(([id, q]) => `${q} ${ITEMS[id].name}`).join(', ');
}
