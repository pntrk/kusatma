import { SCARCITY } from '../content';
import { count } from '../helpers';
import { heatNeed, weatherOn } from '../scarcity';
import { addItem, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 3. Pasif üretim: yağmur toplayıcı, damıtma kazanı, bahçe. */
export function passiveProductionPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, structures } = ctx;
  const { powerStorage, gardenersWorking } = ctx;

  // 3. PASİF ÜRETİM (Yağmur Toplayıcı, Buharlı Damıtma Kazanı & Sebze Bahçesi)
  const collectors = structures.rainCollector ?? 0;
  if (collectors > 0) {
    const weather = weatherOn(prevState, day);
    const crew = ctx.active().length;
    const heaterLit = (structures.heater ?? 0) > 0 && count(inv, 'wood') >= heatNeed(crew);
    let collected = 0;
    if (weather === 'rain') {
      for (let i = 0; i < collectors; i++) collected += rng.int(SCARCITY.rainYield.rain[0], SCARCITY.rainYield.rain[1]);
    } else if (weather === 'overcast') {
      for (let i = 0; i < collectors; i++) if (rng.chance(SCARCITY.rainYield.overcastChance)) collected += 1;
    } else if (weather === 'snow' && heaterLit) {
      collected = collectors * SCARCITY.rainYield.snowmelt;
    }
    if (collected > 0) {
      addItem(inv, 'dirtyWater', collected);
      entries.push({
        tone: 'neutral',
        text:
          weather === 'snow'
            ? `Sobanın yanında eritilen kar ${collected} birim kirli su verdi.`
            : `Yağmur toplayıcı gece boyunca ${collected} birim kirli su biriktirdi.`,
      });
    } else {
      entries.push({
        tone: 'neutral',
        text:
          weather === 'frost'
            ? 'Ayazda yağmur toplayıcının ağzı buz tuttu; bu gece su gelmedi.'
            : weather === 'snow'
              ? 'Toplayıcıya kar birikti ama eritecek ateş yoktu.'
              : 'Kuru bir gece: yağmur toplayıcı boş kaldı.',
      });
    }
  }
  if ((structures.distiller ?? 0) > 0) {
    const dirtyHave = count(inv, 'dirtyWater');
    const converted = Math.min(2, dirtyHave);
    if (converted > 0) {
      removeItem(inv, 'dirtyWater', converted);
      addItem(inv, 'cleanWater', converted);
      entries.push({
        tone: 'good',
        text: `Buharlı Damıtma Kazanı gece boyunca ${converted} birim kirli suyu kaynatarak steril Temiz Suya dönüştürdü.`,
      });
    } else {
      addItem(inv, 'cleanWater', 1);
      entries.push({
        tone: 'good',
        text: 'Buharlı Damıtma Kazanı yoğuşma haznesinden 1 birim Temiz Su üretti.',
      });
    }
  }
  if ((structures.garden ?? 0) > 0 && powerStorage >= 8 && gardenersWorking === 0 && rng.chance(0.5)) {
    addItem(inv, 'vegetables', 1);
    entries.push({ tone: 'good', text: 'UV lambalı sebze bahçesi gece 1 birim taze sebze verdi.' });
  }
}
