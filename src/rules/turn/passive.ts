import { SCARCITY } from '../content';
import { count } from '../helpers';
import { weatherOn } from '../scarcity';
import { roomClimate } from '../climate';
import { filterPassive, structureLevel } from '../upgrades';
import { addItem, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 3. Pasif üretim: yağmur toplayıcı, damıtma kazanı, bahçe. */
export function passiveProductionPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, structures } = ctx;
  const { gardenersWorking } = ctx;

  // 3. PASİF ÜRETİM (Yağmur Toplayıcı, Buharlı Damıtma Kazanı & Sebze Bahçesi)
  const collectors = structures.rainCollector ?? 0;
  if (collectors > 0) {
    const weather = weatherOn(prevState, day);
    const levels = { structures, structureLevels: prevState.structureLevels };
    const heaterLit = roomClimate({ ...prevState, ...(ctx.heaterModeOverride ? { heaterMode: ctx.heaterModeOverride } : {}), structures, inventory: inv, characters: ctx.characters }).burn > 0;
    const collectorLevel = structureLevel(levels, 'rainCollector');
    const extra = collectorLevel >= 2 ? 1 : 0;
    let collected = 0;
    if (weather === 'rain') {
      for (let i = 0; i < collectors; i++) collected += rng.int(SCARCITY.rainYield.rain[0], SCARCITY.rainYield.rain[1]) + extra;
    } else if (weather === 'overcast') {
      const p = collectorLevel >= 2 ? 0.8 : SCARCITY.rainYield.overcastChance;
      for (let i = 0; i < collectors; i++) if (rng.chance(p)) collected += 1;
    } else if (weather === 'snow' && heaterLit) {
      collected = collectors * SCARCITY.rainYield.snowmelt;
    } else if (weather === 'dry' && collectorLevel >= 3) {
      collected = collectors;
    }
    if (collected > 0) {
      addItem(inv, 'dirtyWater', collected);
      entries.push({
        tone: 'neutral',
        text:
          weather === 'snow'
            ? `Sobanın yanında eritilen kar ${collected} birim ham su verdi.`
            : weather === 'dry'
              ? `Çiy tuzağı kuru gecede ${collected} birim su yoğuşturdu.`
              : `Yağmur toplayıcı gece boyunca ${collected} birim ham su biriktirdi.`,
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
  // Yükseltilmiş su filtresi gece kendiliğinden arıtır
  const filtered = Math.min(filterPassive({ structures, structureLevels: prevState.structureLevels }), count(inv, 'dirtyWater'));
  if (filtered > 0) {
    removeItem(inv, 'dirtyWater', filtered);
    addItem(inv, 'cleanWater', filtered);
    entries.push({ tone: 'good', text: `Su filtresi gece boyunca ${filtered} birim ham suyu arıttı.` });
  }
  if ((structures.distiller ?? 0) > 0) {
    const dirtyHave = count(inv, 'dirtyWater');
    const converted = Math.min(2, dirtyHave);
    if (converted > 0) {
      removeItem(inv, 'dirtyWater', converted);
      addItem(inv, 'cleanWater', converted);
      entries.push({
        tone: 'good',
        text: `Buharlı Damıtma Kazanı gece boyunca ${converted} birim ham suyu kaynatarak steril İçme Suyuna dönüştürdü.`,
      });
    } else {
      addItem(inv, 'cleanWater', 1);
      entries.push({
        tone: 'good',
        text: 'Buharlı Damıtma Kazanı yoğuşma haznesinden 1 birim İçme Suyu üretti.',
      });
    }
  }
  // Avlu naylon kasaları ve bodrum filiz/mantar sandıkları: bakımcı yokken de kurulu bahçe başına ürün verir;
  // kışın soba yanıyorsa bodrumdaki mantar/filiz kasaları üretime devam eder.
  const gardens = structures.garden ?? 0;
  const gardenWeather = weatherOn(prevState, day);
  const coldGarden = gardenWeather === 'frost' || gardenWeather === 'snow';
  const warmCellar = roomClimate({ ...prevState, ...(ctx.heaterModeOverride ? { heaterMode: ctx.heaterModeOverride } : {}), structures, inventory: inv, characters: ctx.characters }).burn > 0;
  if (gardens > 0) {
    let passiveVeg = 0;
    for (let i = 0; i < gardens; i++) {
      const p = coldGarden ? (warmCellar ? 0.6 : 0.25) : gardenersWorking > 0 ? 0.55 : 0.85;
      if (rng.chance(p)) passiveVeg += 1;
    }
    if (passiveVeg > 0) {
      addItem(inv, 'vegetables', passiveVeg);
      entries.push({
        tone: 'good',
        text: coldGarden
          ? `Bodrumdaki sıcak mantar ve filiz kasalarından ${passiveVeg} adet taze sebze toplandı.`
          : `Avludaki naylon örtülü kasalardan ${passiveVeg} taze sebze toplandı.`,
      });
    }
  }
}
