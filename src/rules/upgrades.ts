import { BLUEPRINTS, BLUEPRINT_IDS, ITEMS, STRUCTURES, STRUCTURE_UPGRADES } from './content';
import { count } from './helpers';
import type { BlueprintId, GameState, LocationId, StructureId, StructureUpgradeLevel } from './types';

/** Yapı seviyeleri ve şemalar. Saf fonksiyonlar. */

export const UPGRADABLE = Object.keys(STRUCTURE_UPGRADES) as StructureId[];

/** Kurulu değilse 0, kuruluysa 1–3. */
export function structureLevel(state: Pick<GameState, 'structures' | 'structureLevels'>, id: StructureId): number {
  if ((state.structures[id] ?? 0) === 0) return 0;
  return state.structureLevels?.[id] ?? 1;
}

export function maxStructureLevel(id: StructureId): number {
  return 1 + (STRUCTURE_UPGRADES[id]?.length ?? 0);
}

export function nextUpgrade(state: Pick<GameState, 'structures' | 'structureLevels'>, id: StructureId): StructureUpgradeLevel | null {
  const level = structureLevel(state, id);
  return STRUCTURE_UPGRADES[id]?.find((u) => u.level === level + 1) ?? null;
}

export function hasBlueprint(state: Pick<GameState, 'blueprints'>, id: BlueprintId): boolean {
  return (state.blueprints ?? []).includes(id);
}

/** Yükseltmeyi engelleyen sebep; yapılabiliyorsa null. */
export function upgradeBlocker(state: GameState, id: StructureId): string | null {
  const name = STRUCTURES[id].name;
  if (!STRUCTURE_UPGRADES[id]) return `${name} yükseltilemez.`;
  if (structureLevel(state, id) === 0) return `Önce ${name} kurulmalı.`;
  const next = nextUpgrade(state, id);
  if (!next) return `${name} en üst seviyede.`;
  if ((state.structures.workbench ?? 0) === 0) return 'Yükseltme için Atölye Tezgahı gerekli.';
  if (next.blueprint && !hasBlueprint(state, next.blueprint)) {
    return `${BLUEPRINTS[next.blueprint].name} gerekli; şehirde keşifte bulunabilir.`;
  }
  const missing = Object.entries(next.cost).filter(([item, n]) => count(state.inventory, item as never) < (n ?? 0));
  if (missing.length > 0) {
    return `Eksik: ${missing.map(([item, n]) => `${n} ${ITEMS[item as keyof typeof ITEMS].name}`).join(', ')}`;
  }
  return null;
}

/** Bu mekânda henüz bulunmamış şemalar. */
export function blueprintsAt(state: Pick<GameState, 'blueprints'>, locationId: LocationId): BlueprintId[] {
  return BLUEPRINT_IDS.filter((b) => BLUEPRINTS[b].foundAt.includes(locationId) && !hasBlueprint(state, b));
}

/** Atölye iş puanı çarpanı. */
export function workbenchMultiplier(state: Pick<GameState, 'structures' | 'structureLevels'>): number {
  const level = structureLevel(state, 'workbench');
  return level >= 3 ? 1.5 : level === 2 ? 1.25 : 1;
}

/** Bir tarifin yükseltmeden gelen fazladan çıktısı. */
export function recipeBonus(state: Pick<GameState, 'structures' | 'structureLevels'>, recipeId: string): number {
  if (recipeId === 'cook_meal') return Math.max(0, structureLevel(state, 'stove') - 1);
  return 0;
}

/** Soba seviyesinin gecelik odun indirimi. */
export function heaterSaving(state: Pick<GameState, 'structures' | 'structureLevels'>): number {
  return Math.max(0, structureLevel(state, 'heater') - 1);
}

/** Su filtresinin gece kendiliğinden arıttığı kirli su. */
export function filterPassive(state: Pick<GameState, 'structures' | 'structureLevels'>): number {
  return Math.max(0, structureLevel(state, 'waterFilter') - 1);
}
