import { RIVAL_SHELTERS } from './content';
import type { RivalShelter } from './types';

/** Sezon başındaki bot sığınaklar (şablonların kopyası). */
export function initialRivals(): RivalShelter[] {
  return RIVAL_SHELTERS.map((t) => cloneRival({ ...t, shieldUntil: 0, grudge: 0, knowsYou: false, lastRaidedDay: null }));
}

export function cloneRival(r: RivalShelter): RivalShelter {
  return { ...r, stash: { ...r.stash }, defense: { ...r.defense, arms: [...r.defense.arms] } };
}
