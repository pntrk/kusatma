import { ITEMS, ITEM_ROLES, SURVIVAL } from '../content';
import { difficultyProfile } from '../difficulty';
import { count, isBroken, isWeak } from '../helpers';
import { clamp, removeItem, syncRelationships } from '../internal';
import type { TurnContext } from './context';

/** 6. Günlük ihtiyaçlar, ilişkiler, ölüm ve terk. */
export function needsPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, characters, active } = ctx;
  const { moralDeltaToday } = ctx;

  // 6. GÜNLÜK İHTİYAÇLAR, İLİŞKİLER, ÖLÜM & TERK
  const hasRetiree = active().some((c) => c.archetype === 'retiree' && !isBroken(c));
  const hasOptimist = active().some((c) => c.traits.includes('optimist') && !isBroken(c));

  pilferPhase(ctx);
  guardCoffee(ctx);

  const profile = difficultyProfile(prevState);
  const rationPolicy = prevState.rationPolicy ?? 'measured';
  const ration = SURVIVAL.rations[rationPolicy];
  for (const c of active()) {
    const H = SURVIVAL.hunger;
    const baseGain =
      (c.archetype === 'athlete' ? H.athleteGain : c.archetype === 'retiree' ? H.retireeGain : H.dailyGain) *
      profile.hungerMult;
    // Tayın düzeni otomatik yiyenlere uygulanır; kendi tayınını seçen kişi düzenin dışındadır.
    const onPolicy = c.orders.eat === 'auto';
    const hungerGain = Math.round(onPolicy ? baseGain * ration.hungerGainMult : baseGain);
    c.hunger = clamp(c.hunger + hungerGain);
    if (onPolicy && ration.dailyMorale) {
      const mDelta = rationPolicy === 'strict' ? Math.round(ration.dailyMorale * profile.strictRationPenaltyMult) : ration.dailyMorale;
      c.morale = clamp(c.morale + mDelta);
    }
    if (onPolicy && ration.dailyFatigue) {
      const fDelta = rationPolicy === 'strict' ? Math.round(ration.dailyFatigue * profile.strictRationPenaltyMult) : ration.dailyFatigue;
      c.fatigue = clamp(c.fatigue + fDelta);
    }

    // Açlıktan bitkinlik: günlerce aç kalan zayıf düşer, toparlanması da günler sürer.
    const Wk = SURVIVAL.weakness;
    const wasWeak = isWeak(c);
    if (c.hunger >= H.moderate) c.weakDays = Math.min(Wk.max, (c.weakDays ?? 0) + 1);
    else if (c.hunger < Wk.recoverBelow && (c.weakDays ?? 0) > 0) c.weakDays = (c.weakDays ?? 0) - 1 || undefined;
    if (!wasWeak && isWeak(c)) {
      entries.push({ tone: 'bad', text: `${c.name} günlerdir aç; bitkin düştü. Daha az taşır, zor dövüşür, işte yavaş.` });
    } else if (wasWeak && !isWeak(c)) {
      entries.push({ tone: 'good', text: `${c.name} birkaç gün doyunca toparlandı; bitkinliği geçti.` });
    }

    if (c.hunger >= H.severe) {
      c.health = clamp(c.health - H.severeHealthLoss);
      c.morale = clamp(c.morale - H.severeMoraleLoss);
      entries.push({ tone: 'bad', text: `${c.name} açlıktan tükenmek üzere!` });
    } else if (c.hunger >= H.moderate) {
      c.health = clamp(c.health - H.moderateHealthLoss);
      c.morale = clamp(c.morale - (c.traits.includes('selfish') ? 8 : 4));
    }

    const T = SURVIVAL.thirst;
    const thirstGain = Math.round((c.archetype === 'athlete' ? T.athleteGain : T.dailyGain) * profile.thirstMult);
    c.thirst = clamp(c.thirst + thirstGain);
    if (c.thirst >= T.severe) {
      c.health = clamp(c.health - T.severeHealthLoss);
      c.morale = clamp(c.morale - T.severeMoraleLoss);
      entries.push({ tone: 'bad', text: `${c.name} susuzluktan bitap düştü!` });
    } else if (c.thirst >= T.moderate) {
      c.health = clamp(c.health - T.moderateHealthLoss);
      c.fatigue = clamp(c.fatigue + T.moderateFatigueGain);
    }

    const harsh = profile.id === 'hardcore';
    if (c.wound >= 2) c.health = clamp(c.health - (harsh ? 11 : 9));
    else if (c.wound === 1) c.health = clamp(c.health - (harsh ? 4 : 3));

    if (c.illness >= 2) c.health = clamp(c.health - (harsh ? 11 : 9));
    else if (c.illness === 1) c.health = clamp(c.health - (harsh ? 4 : 3));

    if (c.specialCondition === 'infection') c.health = clamp(c.health - (harsh ? 8 : 6));
    if (c.specialCondition === 'diabeticCrisis') c.health = clamp(c.health - (harsh ? 10 : 8));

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

const PILFER_FOOD = ['meal', 'vegetables', 'canned', 'rawFood'] as const;

/**
 * Gece kilerden gizlice yemek: morali çökmek üzere olan ya da bencil ve aç biri, kimse görmezse
 * bir porsiyon yer. Uyanık nöbetçi çoğu zaman yakalar. Sabah eksik fark edilir, ekibin morali düşer.
 */
function pilferPhase(ctx: TurnContext): void {
  const { rng, entries, inv, active } = ctx;
  const P = SURVIVAL.pilfer;
  const home = active().filter((c) => c.orders.night.kind !== 'scavenge' && c.orders.night.kind !== 'raidPlayer');
  const guards = home.filter((c) => c.orders.night.kind === 'guard' && !isBroken(c));
  for (const c of home) {
    const tempted = c.morale < P.moraleBelow || (c.traits.includes('selfish') && c.hunger >= P.hungerAbove);
    if (!tempted || guards.some((g) => g.id === c.id)) continue;
    const food = PILFER_FOOD.find((f) => (inv[f] ?? 0) > 0);
    if (!food || !rng.chance(P.chance)) continue;
    const guard = guards[0];
    if (guard && rng.chance(P.guardStops)) {
      c.morale = clamp(c.morale - 3);
      entries.push({
        tone: 'neutral',
        text: `${guard.name} nöbette, gece kilere uzanan ${c.name}'i gördü; bir şey almadan yatağına döndü.`,
      });
      continue;
    }
    removeItem(inv, food, 1);
    c.hunger = clamp(c.hunger - (ITEMS[food].nutrition ?? 25));
    for (const o of active()) if (o.id !== c.id) o.morale = clamp(o.morale + P.othersMorale);
    entries.push({
      tone: 'bad',
      text: `Sabah kilerde bir ${ITEMS[food].name.toLocaleLowerCase('tr')} eksikti; ${c.name} gece gizlice yemiş. Ekipte güven sarsıldı.`,
    });
    break; // bir gecede tek olay
  }
}

/** Nöbetçi gece kahveyle uyanık kalır: fark etme şansı (raid.ts) ve daha az yorgunluk; nöbetçi başı 1 kahve. */
function guardCoffee(ctx: TurnContext): void {
  const { inv, entries, active } = ctx;
  const drank: string[] = [];
  for (const c of active()) {
    if (c.orders.night.kind !== 'guard' || isBroken(c) || count(inv, 'coffee') === 0) continue;
    removeItem(inv, 'coffee', 1);
    c.fatigue = clamp(c.fatigue + ITEM_ROLES.coffeeGuard.fatigue);
    drank.push(c.name);
  }
  if (drank.length > 0) entries.push({ tone: 'neutral', text: `${drank.join(' ve ')} nöbette kahveyle uyanık kaldı.` });
}
