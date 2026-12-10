import { powerCapacity } from '../helpers';
import { ITEMS, LOCATIONS, SCARCITY } from '../content';
import { restockChance } from '../loot';
import { computeAbundance, hasActiveArchetype } from '../helpers';
import { clamp, generateTraderStock } from '../internal';
import type { Rng } from '../rng';
import type { CityEvent, ItemId, LocationId, UpcomingEvent } from '../types';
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

  // Dinamik şehir olayları: süresi dolan düşer, vakti gelen yaklaşan olay başlar, yenisi planlanır.
  // Yeni olay CITY_EVENT_LEAD gün sonra başlar; telsiz başında biri varsa önceden duyulur.
  const nextDay = day + 1;
  const nextEvents: CityEvent[] = activeEvents
    .map((e) => ({ ...e, daysRemaining: e.daysRemaining - 1 }))
    .filter((e) => e.daysRemaining > 0);
  const upcoming: UpcomingEvent[] = [];
  for (const u of prevState.upcomingEvents ?? []) {
    if (u.startDay <= nextDay) {
      nextEvents.push(u.event);
      startCityEvent(ctx, u.event, u.heard);
      powerStorage = ctx.powerStorage;
    } else {
      const hearNow = !u.heard && ctx.radioListened;
      if (hearNow) entries.push({ tone: 'event', text: heardText(u.event, u.startDay - nextDay) });
      upcoming.push(hearNow ? { ...u, heard: true } : u);
    }
  }

  const startDay = nextDay + CITY_EVENT_LEAD;
  const freeAtStart = nextEvents.every((e) => nextDay + e.daysRemaining <= startDay);
  if (upcoming.length === 0 && freeAtStart && rng.chance(0.45)) {
    const event = rollCityEvent(rng, startDay);
    const heard = ctx.radioListened;
    upcoming.push({ event, startDay, heard });
    if (heard) entries.push({ tone: 'event', text: heardText(event, CITY_EVENT_LEAD) });
  }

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
  ctx.upcomingEvents = upcoming;
  ctx.nextDay = nextDay;
  ctx.trader = trader;
}

/** Yeni olay kaç gün sonra başlar (telsizle bu kadar önceden duyulur). */
export const CITY_EVENT_LEAD = 2;

const TAINT_TEXT = `Kuyular ve yağmur suyu kül ve yakıtla kirlendi. ${SCARCITY.taint.days} gün boyunca kirli su iki kat hastalık yapar.`;

/** Bir şehir olayı üretir (henüz etkisi yok; startCityEvent başlatır). */
export function rollCityEvent(rng: Rng, startDay: number): CityEvent {
  const eventRoll = rng.int(1, 5);
  if (eventRoll === 1) {
    const targetLoc: LocationId = rng.pick(['supermarket', 'checkpoint', 'hospital'] as const);
    return {
      id: `ev_convoy_${startDay}`,
      kind: 'convoy',
      title: 'İnsani Yardım Konvoyu Paketi',
      description: `${LOCATIONS[targetLoc].name} yakınlarına havadan yardım sandıkları bırakıldı; erzak ve antibiyotik stoğu yükseldi!`,
      targetLocation: targetLoc,
      daysRemaining: 2,
    };
  }
  if (eventRoll === 2) {
    return {
      id: `ev_grid_${startDay}`,
      kind: 'gridSpark',
      title: 'Şehir Şebekesi Kısa Süreliğine Geldi',
      description: 'Yüksek gerilim hattına birkaç saatliğine akım verildi; sığınak bataryaları doldu ve telsiz sinyalleri güçlendi.',
      daysRemaining: 1,
    };
  }
  if (eventRoll === 3) {
    return {
      id: `ev_epidemic_${startDay}`,
      kind: 'epidemic',
      title: 'Kirli Su ve Ateşli Salgın Dalgası',
      description: 'Şehir genelinde salgın hastalık yayılıyor. Antibiyotik ve temiz su ihtiyacı kritik seviyede.',
      daysRemaining: 2,
    };
  }
  if (eventRoll === 5) {
    return {
      id: `ev_taint_${startDay}`,
      kind: 'waterTaint',
      title: 'Kirlenen Su Kaynakları',
      description:
        'Bombardımanın külü ve sızan yakıt yağmur sularına ve kuyulara karıştı. Kirli su içmek iki kat tehlikeli; filtre ya da kazan şart.',
      daysRemaining: SCARCITY.taint.days,
    };
  }
  return {
    id: `ev_sniper_${startDay}`,
    kind: 'sniperCurfew',
    title: 'Keskin Nişancı Ablukası',
    description: 'Ana bulvarlarda keskin nişancı ateşi yoğunlaştı. Gece keşiflerinde temkinli duruş hayati önem taşıyor.',
    daysRemaining: 2,
  };
}

/** Telsizde önceden duyulan olayın rapor satırı ve ne yapılabileceği. */
export function heardText(e: CityEvent, inDays: number): string {
  const when = inDays <= 1 ? 'Yarın' : `${inDays} gün sonra`;
  switch (e.kind) {
    case 'convoy':
      return `Telsiz: ${when} ${LOCATIONS[e.targetLocation ?? 'supermarket'].name} yakınlarına yardım sandıkları atılacak. O gece oraya keşifçi gönder.`;
    case 'gridSpark':
      return `Telsiz: ${when} şehir şebekesine birkaç saatliğine akım verilecek. Aküler şarj olur; o güne kadar elektriği idareli harcamak gerekmez.`;
    case 'epidemic':
      return `Telsiz: ${when} mahallelerde ateşli salgın bekleniyor. Antibiyotik ve temiz su ayır, keşifleri azalt.`;
    case 'waterTaint':
      return `Telsiz: ${when} yakıt deposu vuruldu, kuyulara kül ve yakıt karışacak (${SCARCITY.taint.days} gün). Şimdiden temiz su biriktir.`;
    case 'sniperCurfew':
      return `Telsiz: ${when} bulvarlara keskin nişancı yerleşiyor (2 gece). O gecelerde keşfi azalt ya da temkinli git.`;
  }
}

/** Olay başlar: etkisi uygulanır ve sabah raporuna yazılır. */
function startCityEvent(ctx: TurnContext, e: CityEvent, wasHeard: boolean): void {
  const { entries, locations } = ctx;
  const prefix = wasHeard ? 'Telsizde duyulan haber doğru çıktı: ' : 'Şehir Haberi: ';
  if (e.kind === 'convoy' && e.targetLocation) {
    const locObj = locations.find((l) => l.id === e.targetLocation);
    if (locObj) {
      locObj.stock.canned = (locObj.stock.canned ?? 0) + 4;
      locObj.stock.antibiotics = (locObj.stock.antibiotics ?? 0) + 2;
    }
    entries.push({ tone: 'event', text: `${prefix}${LOCATIONS[e.targetLocation].name} bölgesine yardım sandıkları düştü! Tüm sığınaklar oraya yöneliyor.` });
  } else if (e.kind === 'gridSpark') {
    const cap = powerCapacity({ structures: ctx.structures });
    const before = ctx.powerStorage;
    ctx.powerStorage = clamp(ctx.powerStorage + 35, 0, cap);
    const gained = Math.max(0, Math.round(ctx.powerStorage - before));
    entries.push({
      tone: 'good',
      text: cap <= 0
        ? `${prefix}Şehir şebekesine kısa süreliğine elektrik geldi ama şarj edecek akü yoktu.`
        : gained > 0
          ? `${prefix}Şehir şebekesine kısa süreliğine elektrik geldi! Aküler şebekeden şarj oldu (+${gained} Ah).`
          : `${prefix}Şehir şebekesine kısa süreliğine elektrik geldi; aküler zaten doluydu.`,
    });
  } else if (e.kind === 'epidemic') {
    entries.push({ tone: 'bad', text: `${prefix}Mahallelerde ateşli salgın hastalık başladı. Önümüzdeki 2 gün enfeksiyon riski yüksek.` });
  } else if (e.kind === 'waterTaint') {
    entries.push({ tone: 'bad', text: `${prefix}${TAINT_TEXT}` });
  } else {
    entries.push({ tone: 'event', text: `${prefix}Bulvarlarda keskin nişancı aktivitesi arttı; gece keşiflerinde risk yükseldi.` });
  }
}
