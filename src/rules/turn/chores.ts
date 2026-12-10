import { ITEMS } from '../content';
import { CHORES, CHORE_INFO, boilFuelNeed, choreLabor, chorePlan, mostWorn } from '../chores';
import { count } from '../helpers';
import { addItem, clamp, removeItem } from '../internal';
import { burnHeat, heatStock } from '../scarcity';
import type { ChoreId } from '../types';
import type { TurnContext } from './context';

/** 1a'. Ev işleri: evde kalanların emeği, oyuncunun sırasıyla işlere dağılır. */
export function choresPhase(ctx: TurnContext): void {
  const { rng, entries, inv, durability, active, prevState } = ctx;
  const plan = chorePlan(prevState);
  const done: ChoreId[] = [];
  const notes: string[] = [];

  for (const c of active()) {
    if (c.orders.day.kind === 'chores' && choreLabor(c) > 0) c.fatigue = clamp(c.fatigue + CHORES.labor.workerFatigue);
  }

  for (const row of plan.rows) {
    if (!row.done) continue;
    switch (row.id) {
      case 'boil': {
        const fuel = boilFuelNeed(prevState);
        const n = Math.min(CHORES.boilBatch, count(inv, 'dirtyWater'));
        if (n === 0 || heatStock(inv) < fuel) continue;
        burnHeat(inv, fuel);
        removeItem(inv, 'dirtyWater', n);
        addItem(inv, 'cleanWater', n);
        notes.push(`${n} bidon su kaynatılıp saklandı`);
        break;
      }
      case 'nurse': {
        const patients = active().filter((c) => c.wound > 0 || c.illness > 0 || c.specialCondition === 'infection');
        if (patients.length === 0) continue;
        for (const c of patients) {
          c.health = clamp(c.health + CHORES.nurse.health);
          c.morale = clamp(c.morale + CHORES.nurse.morale);
        }
        notes.push('hastalara bakıldı');
        break;
      }
      case 'clean':
        ctx.grime = 0;
        notes.push('ortalık temizlendi, çamaşır yıkandı');
        break;
      case 'pantry':
        notes.push('kiler ayıklandı');
        break;
      case 'mend': {
        const it = mostWorn({ durability, inventory: inv });
        if (!it) continue;
        durability[it] = Math.min(100, (durability[it] ?? 100) + CHORES.mend.amount);
        notes.push(`${ITEMS[it].name.toLocaleLowerCase('tr')} onarıldı`);
        break;
      }
    }
    done.push(row.id);
  }
  ctx.choresDone = done;

  const missed = plan.rows.filter((r) => r.on && r.needed && !r.done).map((r) => CHORE_INFO[r.id].name.toLocaleLowerCase('tr'));
  if (notes.length > 0 || missed.length > 0) {
    const head = notes.length > 0 ? `Ev işleri: ${notes.join(', ')}.` : 'Ev işlerine kimse el atamadı.';
    entries.push({
      tone: missed.length > 0 ? 'neutral' : 'good',
      text: missed.length > 0 ? `${head} Emek yetmedi: ${missed.join(', ')}.` : head,
    });
  }

  // Kir: temizlik yapılmayan her gün birikir; pis odada moral düşer, hastalık çıkar.
  const G = CHORES.grime;
  const crew = active();
  if (!done.includes('clean') && crew.length >= G.minCrew) ctx.grime = Math.min(G.max, ctx.grime + 1);
  if (ctx.grime >= G.dirtyFrom) {
    const sick: string[] = [];
    for (const c of crew) {
      c.morale = clamp(c.morale + G.morale);
      if (c.illness === 0 && rng.chance(G.illnessChance)) {
        c.illness = 1;
        sick.push(c.name);
      }
    }
    entries.push({
      tone: 'bad',
      text: `Sığınak ${ctx.grime} gündür temizlenmedi; koku ve bit moral bozuyor.${
        sick.length > 0 ? ` ${sick.join(' ve ')} pislikten hastalandı.` : ''
      } Ev işlerinde temizliği öne al.`,
    });
  }
}
