import { powerCapacity } from '../helpers';
import { ITEMS, LOCATIONS, SCARCITY } from '../content';
import { restockChance } from '../loot';
import { computeAbundance, hasActiveArchetype } from '../helpers';
import { clamp, generateTraderStock } from '../internal';
import type { CityEvent, ItemId } from '../types';
import type { TurnContext } from './context';

/** 7. Bölge yenilenmesi, şehir olayları ve tüccar. */
export function worldPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, characters, locations } = ctx;
  const { activeEvents } = ctx;
  let { powerStorage } = ctx;

  // 7. BÖLGE YENİLENMESİ, DİNAMİK ŞEHİR OLAYLARI VE TÜCCAR
  // Kuşatma uzadıkça yiyecek daha zor yenilenir
  const siegeFoodMult = Math.max(
    SCARCITY.siege.minFoodRegenMult,
    1 - SCARCITY.siege.foodRegenDecayPerDay * day,
  );
  for (const loc of locations) {
    const def = LOCATIONS[loc.id];
    for (const [k, maxQty] of Object.entries(def.stock) as [ItemId, number][]) {
      const cur = loc.stock[k] ?? 0;
      const base = restockChance(k, maxQty);
      const regenChance = ITEMS[k].category === 'food' ? base * siegeFoodMult : base;
      if (cur < maxQty && rng.chance(regenChance)) {
        loc.stock[k] = cur + 1;
      }
    }
    if (hasActiveArchetype({ ...prevState, characters }, 'journalist')) {
      loc.lastSeenAbundance = computeAbundance(loc.id, loc.stock);
    }
  }

  // Dinamik şehir olayları süresi ve yeni olay üretimi
  const nextEvents: CityEvent[] = activeEvents
    .map((e) => ({ ...e, daysRemaining: e.daysRemaining - 1 }))
    .filter((e) => e.daysRemaining > 0);

  if (nextEvents.length === 0 && rng.chance(0.45)) {
    const eventRoll = rng.int(1, 5);
    if (eventRoll === 1) {
      const targetLoc = rng.pick(['supermarket', 'checkpoint', 'hospital'] as const);
      const locObj = locations.find((l) => l.id === targetLoc);
      if (locObj) {
        locObj.stock.canned = (locObj.stock.canned ?? 0) + 4;
        locObj.stock.antibiotics = (locObj.stock.antibiotics ?? 0) + 2;
      }
      nextEvents.push({
        id: `ev_convoy_${day}`,
        kind: 'convoy',
        title: 'İnsani Yardım Konvoyu Paketi',
        description: `${LOCATIONS[targetLoc].name} yakınlarına havadan yardım sandıkları bırakıldı; erzak ve antibiyotik stoğu yükseldi!`,
        targetLocation: targetLoc,
        daysRemaining: 2,
      });
      entries.push({
        tone: 'event',
        text: `Şehir Haberi: ${LOCATIONS[targetLoc].name} bölgesine yardım sandıkları düştü! Tüm sığınaklar oraya yöneliyor.`,
      });
    } else if (eventRoll === 2) {
      powerStorage = clamp(powerStorage + 35, 0, powerCapacity({ structures: ctx.structures }));
      nextEvents.push({
        id: `ev_grid_${day}`,
        kind: 'gridSpark',
        title: 'Şehir Şebekesi Kısa Süreliğine Geldi',
        description: 'Yüksek gerilim hattına birkaç saatliğine akım verildi; sığınak bataryaları doldu ve telsiz sinyalleri güçlendi.',
        daysRemaining: 1,
      });
      entries.push({
        tone: 'good',
        text: (ctx.structures.batteryBank ?? 0) > 0
          ? 'Şehir şebekesine kısa süreliğine elektrik geldi! Aküler şebekeden şarj oldu (+35 Ah).'
          : 'Şehir şebekesine kısa süreliğine elektrik geldi ama şarj edecek akü yoktu.',
      });
    } else if (eventRoll === 3) {
      nextEvents.push({
        id: `ev_epidemic_${day}`,
        kind: 'epidemic',
        title: 'Kirli Su ve Ateşli Salgın Dalgası',
        description: 'Şehir genelinde salgın hastalık yayılıyor. Antibiyotik ve temiz su ihtiyacı kritik seviyede.',
        daysRemaining: 2,
      });
      entries.push({
        tone: 'bad',
        text: 'Şehir Haberi: Mahallelerde ateşli salgın hastalık başladı. Önümüzdeki 2 gün enfeksiyon riski yüksek.',
      });
    } else if (eventRoll === 5) {
      nextEvents.push({
        id: `ev_taint_${day}`,
        kind: 'waterTaint',
        title: 'Kirlenen Su Kaynakları',
        description:
          'Bombardımanın külü ve sızan yakıt yağmur sularına ve kuyulara karıştı. Kirli su içmek iki kat tehlikeli; filtre ya da kazan şart.',
        daysRemaining: SCARCITY.taint.days,
      });
      entries.push({
        tone: 'bad',
        text: `Şehir Haberi: Kuyular ve yağmur suyu kül ve yakıtla kirlendi. ${SCARCITY.taint.days} gün boyunca kirli su iki kat hastalık yapar.`,
      });
    } else {
      nextEvents.push({
        id: `ev_sniper_${day}`,
        kind: 'sniperCurfew',
        title: 'Keskin Nişancı Ablukası',
        description: 'Ana bulvarlarda keskin nişancı ateşi yoğunlaştı. Gece keşiflerinde temkinli duruş hayati önem taşıyor.',
        daysRemaining: 2,
      });
      entries.push({
        tone: 'event',
        text: 'Şehir Haberi: Bulvarlarda keskin nişancı aktivitesi arttı; gece keşiflerinde risk yükseldi.',
      });
    }
  }

  const nextDay = day + 1;
  let trader = prevState.trader;
  if (nextDay >= trader.restockDay) {
    trader = {
      stock: generateTraderStock(rng, nextDay),
      restockDay: nextDay + 4,
    };
    entries.push({ tone: 'event', text: 'Kara borsa tüccarı şehre sızan yeni mallarla tezgâhını yeniledi.' });
  }

  ctx.powerStorage = powerStorage;
  ctx.nextEvents = nextEvents;
  ctx.nextDay = nextDay;
  ctx.trader = trader;
}
