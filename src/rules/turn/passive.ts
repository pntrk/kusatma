import { count } from '../helpers';
import { addItem, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 3. Pasif üretim: yağmur toplayıcı, damıtma kazanı, bahçe. */
export function passiveProductionPhase(ctx: TurnContext): void {
  const { rng, entries, inv, structures } = ctx;
  const { powerStorage, gardenersWorking } = ctx;

  // 3. PASİF ÜRETİM (Yağmur Toplayıcı, Buharlı Damıtma Kazanı & Sebze Bahçesi)
  const collectors = structures.rainCollector ?? 0;
  if (collectors > 0) {
    const collected = collectors * rng.int(1, 2);
    addItem(inv, 'dirtyWater', collected);
    entries.push({ tone: 'neutral', text: `Yağmur toplayıcı gece boyunca ${collected} birim kirli su biriktirdi.` });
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
