// Uyku yerleri: kim nerede uyur? Yatak > çekyat > masa başı > yer.
// Kurallar (gece aşaması) ve arayüz (gece sahnesi, karakter kartı) aynı dağıtımı kullanır.
import { SLEEP } from './content';
import { isBroken } from './helpers';
import type { Character, GameState } from './types';

export type SleepSpot = keyof typeof SLEEP.spots;
export const SLEEP_SPOT_ORDER: readonly SleepSpot[] = ['bed', 'sofa', 'table', 'floor'];

/**
 * Gece sığınakta uyuyacaklar: uyku emri olanlar ve morali çökmüş olduğu için nöbet tutamayan,
 * dışarı da çıkamayan herkes (emri ne olursa olsun yatağa düşer).
 */
export function sleepersOf(characters: readonly Character[]): Character[] {
  return characters.filter((c) => c.status === 'active' && (c.orders.night.kind === 'sleep' || isBroken(c)));
}

/** Her uyku yeri türünden kaç kişilik yer var. Yer sınırsızdır. */
export function sleepCapacity(structures: GameState['structures']): Record<SleepSpot, number> {
  return {
    bed: structures.bed ?? 0,
    sofa: structures.sofa ?? 0,
    table: (structures.tableChairs ?? 0) * SLEEP.tableSeats,
    floor: Infinity,
  };
}

/** İyi yer kime önce verilir: yaralı, hasta, yaşlı ve en yorgun olan. */
function sleepNeed(c: Character): number {
  return (100 - c.health) + c.wound * 6 + c.illness * 8 + c.fatigue * 0.5 + (c.archetype === 'retiree' ? 10 : 0);
}

/** Verilen kişileri en iyi boş yerlere dağıtır. Kararlı: eşit ihtiyaçta karakter sırası korunur. */
export function assignSpots(people: readonly Character[], structures: GameState['structures']): Record<string, SleepSpot> {
  const cap = sleepCapacity(structures);
  const order = people
    .map((c, i) => ({ c, i, need: sleepNeed(c) }))
    .sort((a, b) => b.need - a.need || a.i - b.i);
  const out: Record<string, SleepSpot> = {};
  for (const { c } of order) {
    const spot = SLEEP_SPOT_ORDER.find((s) => cap[s] > 0) ?? 'floor';
    cap[spot] -= 1;
    out[c.id] = spot;
  }
  return out;
}

/** Bu gece kim nerede uyuyacak. */
export function assignSleepSpots(
  characters: readonly Character[],
  structures: GameState['structures'],
): Record<string, SleepSpot> {
  return assignSpots(sleepersOf(characters), structures);
}

/** Gündüz dinlenen: yataklar boştur, dinlenenler en iyi yerlere uzanır. */
export function dayRestRecovery(spot: SleepSpot): { fatigue: number; health: number } {
  return SLEEP.dayRest[spot];
}

/** Bir uyku yerinin bu gecelik dinlendirmesi (karakter ve oda soğuğu dahil). */
export function sleepRecovery(c: Character, spot: SleepSpot, coldRoom: boolean): { fatigue: number; health: number } {
  const s = SLEEP.spots[spot];
  let fatigue: number = s.recovery;
  if (c.traits.includes('insomniac')) fatigue += SLEEP.insomniac;
  if (c.archetype === 'retiree') fatigue += SLEEP.retiree;
  if (coldRoom && spot === 'floor') fatigue -= SLEEP.coldFloorPenalty;
  return { fatigue: Math.max(0, fatigue), health: s.health };
}
