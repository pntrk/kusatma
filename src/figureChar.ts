// Sahnelerde oyuncunun ekibinden olmayan kişileri (yağmacı, rakip, kapıdaki ziyaretçi) 3B figürle
// çizmek için gereken asgari karakter kaydı.
import type { Character } from '@kusatma/rules';

export function fakeCharForFigure(
  archetype: Character['archetype'],
  name: string,
  weapon: Character['equipment']['weapon'],
  health = 100,
): Character {
  return {
    id: `fig_${name}`,
    name,
    age: 32,
    archetype,
    joinedDay: 1,
    status: 'active',
    traits: [],
    backstory: '',
    health,
    hunger: 10,
    thirst: 10,
    fatigue: 15,
    morale: 70,
    wound: health < 50 ? 1 : 0,
    illness: 0,
    weakDays: 0,
    brokenDays: 0,
    specialCondition: 'none',
    equipment: { weapon, armor: 'none', tool: 'none', pack: 'none' },
    orders: { day: { kind: 'rest' }, night: { kind: 'sleep' }, eat: 'auto', medicine: 'auto' },
  };
}
