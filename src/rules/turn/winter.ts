import { SCARCITY } from '../content';
import { count, isWinter } from '../helpers';
import { heatNeed, weatherOn } from '../scarcity';
import { heaterSaving } from '../upgrades';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 5. Kış soğuğu ve salgın. */
export function winterPhase(ctx: TurnContext): void {
  const { rng, prevState, entries, inv, structures, active } = ctx;
  const { hasEpidemicEvent } = ctx;

  // 5. KIŞ SOĞUĞU VE SALGIN ETKİSİ
  const crew = active();
  const hasHeater = (structures.heater ?? 0) > 0;
  if (isWinter(prevState) && crew.length > 0) {
    const need = heatNeed(crew.length, heaterSaving({ structures, structureLevels: prevState.structureLevels }));
    const wood = count(inv, 'wood');
    if (hasHeater && wood >= need) {
      removeItem(inv, 'wood', need);
      entries.push({ tone: 'neutral', text: `Kış gecesinde soba ${need} odun yakarak bodrumu ısıttı.` });
    } else if (hasHeater && wood > 0 && wood * 2 >= need) {
      // Yarım güç: odun yetmedi ama soba tamamen sönmedi
      removeItem(inv, 'wood', wood);
      const H = SCARCITY.heat;
      for (const c of crew) {
        const coldRisk = (c.traits.includes('asthma') || c.archetype === 'retiree' ? 0.45 : 0.26) * H.partialColdRiskMult;
        c.morale = clamp(c.morale - H.partialMoraleLoss);
        c.health = clamp(c.health - H.partialHealthLoss);
        if (rng.chance(coldRisk)) c.illness = Math.max(c.illness, 1) as 0 | 1 | 2;
      }
      entries.push({
        tone: 'bad',
        text: `Odun yetmedi (${wood}/${need}); soba yarım güçte yandı ve herkes titreyerek uyudu.`,
      });
    } else {
      for (const c of crew) {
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
  } else if (weatherOn(prevState, prevState.day) === 'frost' && crew.length > 0) {
    // Kış öncesi ayaz: soba varsa 1 odunla geçiştirilir
    if (hasHeater && count(inv, 'wood') >= 1) {
      removeItem(inv, 'wood', 1);
      entries.push({ tone: 'neutral', text: 'Ayaz bastırdı; soba 1 odunla geceyi ılık tuttu.' });
    } else {
      for (const c of crew) c.morale = clamp(c.morale - SCARCITY.heat.frostMoraleLoss);
      entries.push({ tone: 'bad', text: 'Kış öncesi ayaz bastırdı; ısınamayan sığınakta kimse gözünü kırpmadı.' });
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
