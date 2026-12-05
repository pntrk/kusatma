import { isBroken } from '../helpers';
import { clamp, syncRelationships } from '../internal';
import type { TurnContext } from './context';

/** 6. Günlük ihtiyaçlar, ilişkiler, ölüm ve terk. */
export function needsPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, characters, active } = ctx;
  const { moralDeltaToday } = ctx;

  // 6. GÜNLÜK İHTİYAÇLAR, İLİŞKİLER, ÖLÜM & TERK
  const hasRetiree = active().some((c) => c.archetype === 'retiree' && !isBroken(c));
  const hasOptimist = active().some((c) => c.traits.includes('optimist') && !isBroken(c));

  for (const c of active()) {
    const hungerGain = c.archetype === 'athlete' ? 24 : c.archetype === 'retiree' ? 14 : 18;
    c.hunger = clamp(c.hunger + hungerGain);

    if (c.hunger >= 90) {
      c.health = clamp(c.health - 15);
      c.morale = clamp(c.morale - 10);
      entries.push({ tone: 'bad', text: `${c.name} açlıktan tükenmek üzere!` });
    } else if (c.hunger >= 65) {
      c.health = clamp(c.health - 4);
      c.morale = clamp(c.morale - (c.traits.includes('selfish') ? 8 : 4));
    }

    if (c.wound >= 2) c.health = clamp(c.health - 9);
    else if (c.wound === 1) c.health = clamp(c.health - 3);

    if (c.illness >= 2) c.health = clamp(c.health - 9);
    else if (c.illness === 1) c.health = clamp(c.health - 3);

    if (c.specialCondition === 'infection') c.health = clamp(c.health - 6);
    if (c.specialCondition === 'diabeticCrisis') c.health = clamp(c.health - 8);

    if (c.archetype === 'veteran' && rng.chance(0.14)) {
      c.morale = clamp(c.morale - 7);
      if (c.morale < 30) c.specialCondition = 'trauma';
    }
    if (hasRetiree && c.archetype !== 'retiree') {
      c.morale = clamp(c.morale + 2);
    }
    if (hasOptimist) {
      c.morale = clamp(c.morale + 2);
    }

    if (c.health <= 0) {
      c.status = 'dead';
      c.endedDay = day;
      entries.push({ tone: 'bad', text: `${c.name} aldığı yaralara ve hastalığa daha fazla dayanamayarak hayatını kaybetti.` });
      for (const other of active()) {
        other.morale = clamp(other.morale - 16);
      }
      continue;
    }

    if (isBroken(c)) {
      c.brokenDays += 1;
      if (c.brokenDays >= 3 && active().length > 1 && rng.chance(0.6)) {
        c.status = 'left';
        c.endedDay = day;
        entries.push({ tone: 'bad', text: `${c.name} umudunu tamamen yitirip gece karanlığında sığınağı terk etti.` });
      }
    } else {
      c.brokenDays = 0;
    }
  }

  const relationships = syncRelationships(rng, characters, prevState.relationships ?? [], moralDeltaToday);

  ctx.relationships = relationships;
}
