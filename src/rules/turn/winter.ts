import { count, isWinter } from '../helpers';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 5. Kış soğuğu ve salgın. */
export function winterPhase(ctx: TurnContext): void {
  const { rng, prevState, entries, inv, structures, active } = ctx;
  const { hasEpidemicEvent } = ctx;

  // 5. KIŞ SOĞUĞU VE SALGIN ETKİSİ
  if (isWinter(prevState)) {
    const hasHeater = (structures.heater ?? 0) > 0;
    if (hasHeater && count(inv, 'wood') >= 2) {
      removeItem(inv, 'wood', 2);
      entries.push({ tone: 'neutral', text: 'Kış gecesinde soba 2 odun yakarak bodrumu ısıttı.' });
    } else {
      for (const c of active()) {
        const coldRisk = c.traits.includes('asthma') || c.archetype === 'retiree' ? 0.45 : 0.26;
        c.morale = clamp(c.morale - 6);
        c.health = clamp(c.health - 5);
        if (rng.chance(coldRisk)) {
          c.illness = Math.min(2, c.illness + 1) as 0 | 1 | 2;
          if (c.illness === 2) c.specialCondition = 'hypothermia';
        }
      }
      entries.push({
        tone: 'bad',
        text: hasHeater
          ? 'Odun yetmediği için soba söndü; dondurucu soğuk sığınaktakileri sarstı.'
          : 'Soba olmadığı için bodrum buz kesti; soğuk herkesi hasta ediyor.',
      });
    }
  }

  if (hasEpidemicEvent) {
    for (const c of active()) {
      if (rng.chance(0.2)) {
        c.illness = Math.max(1, c.illness) as 0 | 1 | 2;
        entries.push({ tone: 'bad', text: `${c.name}, şehirdeki salgın dalgasından etkilendi.` });
      }
    }
  }
}
