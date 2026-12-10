import { SURVIVAL } from '../content';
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

  const ration = SURVIVAL.rations[prevState.rationPolicy ?? 'measured'];
  for (const c of active()) {
    const H = SURVIVAL.hunger;
    const baseGain = c.archetype === 'athlete' ? H.athleteGain : c.archetype === 'retiree' ? H.retireeGain : H.dailyGain;
    // Tayın düzeni otomatik yiyenlere uygulanır; kendi tayınını seçen kişi düzenin dışındadır.
    const onPolicy = c.orders.eat === 'auto';
    const hungerGain = onPolicy ? Math.round(baseGain * ration.hungerGainMult) : baseGain;
    c.hunger = clamp(c.hunger + hungerGain);
    if (onPolicy && ration.dailyMorale) c.morale = clamp(c.morale + ration.dailyMorale);
    if (onPolicy && ration.dailyFatigue) c.fatigue = clamp(c.fatigue + ration.dailyFatigue);

    if (c.hunger >= H.severe) {
      c.health = clamp(c.health - H.severeHealthLoss);
      c.morale = clamp(c.morale - H.severeMoraleLoss);
      entries.push({ tone: 'bad', text: `${c.name} açlıktan tükenmek üzere!` });
    } else if (c.hunger >= H.moderate) {
      c.health = clamp(c.health - H.moderateHealthLoss);
      c.morale = clamp(c.morale - (c.traits.includes('selfish') ? 8 : 4));
    }

    const T = SURVIVAL.thirst;
    c.thirst = clamp(c.thirst + (c.archetype === 'athlete' ? T.athleteGain : T.dailyGain));
    if (c.thirst >= T.severe) {
      c.health = clamp(c.health - T.severeHealthLoss);
      c.morale = clamp(c.morale - T.severeMoraleLoss);
      entries.push({ tone: 'bad', text: `${c.name} susuzluktan bitap düştü!` });
    } else if (c.thirst >= T.moderate) {
      c.health = clamp(c.health - T.moderateHealthLoss);
      c.fatigue = clamp(c.fatigue + T.moderateFatigueGain);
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
      const cause =
        c.thirst >= SURVIVAL.thirst.severe
          ? 'susuzluğa'
          : c.hunger >= SURVIVAL.hunger.severe
            ? 'açlığa'
            : 'aldığı yaralara ve hastalığa';
      entries.push({ tone: 'bad', text: `${c.name} ${cause} daha fazla dayanamayarak hayatını kaybetti.` });
      for (const other of active()) {
        other.morale = clamp(other.morale - 16);
      }
      grieve(ctx, c, 'dead');
      continue;
    }

    if (isBroken(c)) {
      c.brokenDays += 1;
      if (c.brokenDays >= 3 && active().length > 1 && rng.chance(0.6)) {
        c.status = 'left';
        c.endedDay = day;
        entries.push({ tone: 'bad', text: `${c.name} umudunu tamamen yitirip gece karanlığında sığınağı terk etti.` });
        grieve(ctx, c, 'left');
      }
    } else {
      c.brokenDays = 0;
    }
  }

  const relationships = syncRelationships(rng, characters, prevState.relationships ?? [], moralDeltaToday);

  ctx.relationships = relationships;
}

/** Bağ kurduğu biri ölen ya da giden karakter yası ayrıca taşır; rapora kısa bir sahne düşer. */
function grieve(ctx: TurnContext, gone: { id: string; name: string }, how: 'dead' | 'left'): void {
  for (const r of ctx.prevState.relationships ?? []) {
    if (r.status !== 'bonded' || (r.charA !== gone.id && r.charB !== gone.id)) continue;
    const otherId = r.charA === gone.id ? r.charB : r.charA;
    const friend = ctx.active().find((x) => x.id === otherId);
    if (!friend) continue;
    friend.morale = clamp(friend.morale - (how === 'dead' ? 10 : 6));
    ctx.entries.push({
      tone: 'bad',
      text:
        how === 'dead'
          ? `${friend.name} bütün gece ${gone.name} için başında bekledi; sabah kimseyle konuşmadı.`
          : `${friend.name}, ${gone.name} ile paylaştığı köşeye bakıp duruyor; giderken onu uyandırmamıştı.`,
    });
  }
}
