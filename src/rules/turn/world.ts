import { powerCapacity } from '../helpers';
import { ITEMS, LOCATIONS, SCARCITY, STRUCTURES } from '../content';
import { difficultyProfile, isInnerCityLocation } from '../difficulty';
import { restockChance } from '../loot';
import { computeAbundance, hasActiveArchetype } from '../helpers';
import { clamp, generateTraderStock } from '../internal';
import type { Rng } from '../rng';
import type { CityEvent, DifficultyMode, ItemId, LocationId, UpcomingEvent } from '../types';
import type { TurnContext } from './context';

/** 7. Bölge yenilenmesi, şehir olayları ve tüccar. */
export function worldPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, characters, locations } = ctx;
  const { activeEvents } = ctx;
  let { powerStorage } = ctx;

  // 7. BÖLGE YENİLENMESİ, ŞEHİR TÜKENMESİ, DİNAMİK OLAYLAR VE TÜCCAR
  // Ortak şehirde mekânları ve tüccarı sunucu herkes için bir kez yeniler.
  const shared = Boolean(prevState.sharedCity);
  const profile = difficultyProfile(prevState);
  for (const loc of locations) {
    if (!shared) {
      regenLocationStock(loc.id, loc.stock, day, rng, 1, 1, profile.id);
      // Kuşatma ilerledikçe şehirdeki diğer aç insanlar yakın iç mahalleleri yağmalayıp boşaltır.
      if (day >= profile.innerDepleteDay && isInnerCityLocation(loc.id) && rng.chance(profile.innerDepleteChance)) {
        const curTotal = Object.values(loc.stock).reduce((s, n) => s + (n ?? 0), 0);
        const drainCount =
          day >= profile.innerDepleteDay + 8
            ? Math.max(2, Math.round(curTotal * (profile.id === 'hardcore' ? 0.12 : 0.08)))
            : Math.max(1, Math.round(curTotal * 0.05));
        for (let step = 0; step < drainCount; step++) {
          const allItems = (Object.entries(loc.stock) as [ItemId, number][]).filter(([, q]) => q > 0);
          const priority = allItems.filter(
            ([k]) =>
              ITEMS[k].category === 'food' ||
              ITEMS[k].category === 'medical' ||
              k === 'wood' ||
              k === 'charcoal' ||
              k === 'cleanWater',
          );
          const pool = priority.length > 0 ? priority : allItems;
          if (pool.length === 0) break;
          const [pickedId, curQty] = rng.pick(pool);
          const nextQty = curQty - 1;
          if (nextQty <= 0) delete loc.stock[pickedId];
          else loc.stock[pickedId] = nextQty;
        }
        const remainingTotal = Object.values(loc.stock).reduce((s, n) => s + (n ?? 0), 0);
        if (remainingTotal === 0) {
          entries.push({
            tone: 'event',
            text: `${LOCATIONS[loc.id].name} şehirdeki diğer yağmacılar tarafından tamamen boşaltıldı; artık dış mahallelere açılmak şart.`,
          });
        }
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
  if (!shared && nextDay >= trader.restockDay) {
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

/** Kuşatma uzadıkça yiyecek, ilaç ve yakıtın yenilenme çarpanı (aranmış evler, kapanan eczaneler). */
export function siegeRegenMult(day: number, difficulty: DifficultyMode = 'standard'): number {
  const profile = difficultyProfile(difficulty);
  return Math.max(
    SCARCITY.siege.minFoodRegenMult * (difficulty === 'hardcore' ? 0.5 : 1),
    1 - SCARCITY.siege.foodRegenDecayPerDay * profile.depletionDecayMult * day,
  );
}

/**
 * Bir mekânın gecelik yenilenmesi. scale: yenilenme hızının katı (tek oyunculu 1; ortak şehirde
 * sığınak sayısıyla artar). Beklenen birim 1'i aşarsa bir gecede birden çok birim gelebilir;
 * mekânın en çok stoku aşılmaz.
 */
export function regenLocationStock(
  id: LocationId,
  stock: Partial<Record<ItemId, number>>,
  day: number,
  rng: Rng,
  scale: number,
  /** Ortak şehirde raflar kalabalığa göre büyür (SHARED_CITY.shelfPerPlayer). */
  capScale = 1,
  difficulty: DifficultyMode = 'standard',
): void {
  const def = LOCATIONS[id];
  const profile = difficultyProfile(difficulty);
  const siege = siegeRegenMult(day, difficulty);
  const innerMult =
    isInnerCityLocation(id) && day >= profile.innerDepleteDay + 10
      ? 0
      : isInnerCityLocation(id) && day >= profile.innerDepleteDay
        ? 0.25
        : 1;
  for (const [k, baseMax] of Object.entries(def.stock) as [ItemId, number][]) {
    const maxQty = Math.round(baseMax * capScale);
    const cur = stock[k] ?? 0;
    if (cur >= maxQty) continue;
    const base = restockChance(k, maxQty);
    const cat = ITEMS[k].category;
    const isScarceType = cat === 'food' || cat === 'medical' || k === 'wood' || k === 'charcoal' || k === 'fuel';
    const expected = (isScarceType ? base * siege : base) * innerMult * scale;
    if (scale === 1) {
      // Tek oyunculu: gecede en çok bir birim.
      if (rng.chance(expected)) stock[k] = cur + 1;
      continue;
    }
    let units = Math.floor(expected);
    if (rng.chance(expected - units)) units++;
    if (units > 0) stock[k] = Math.min(maxQty, cur + units);
  }
}

/** Yeni olay kaç gün sonra başlar (telsizle bu kadar önceden duyulur). */
export const CITY_EVENT_LEAD = 2;

const TAINT_TEXT = `Kuyular ve yağmur suyu kül ve yakıtla kirlendi. ${SCARCITY.taint.days} gün boyunca kaynatmak suyu tam temizlemez; filtre ya da şişe su gerek.`;

/** Bir şehir olayı üretir (henüz etkisi yok; startCityEvent başlatır). */
export function rollCityEvent(rng: Rng, startDay: number): CityEvent {
  const eventRoll = rng.int(1, 6);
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
        'Bombardımanın külü ve sızan yakıt yağmur sularına ve kuyulara karıştı. Kaynatmak külü ve yakıtı gidermez; filtre ya da damıtma kazanı şart.',
      daysRemaining: SCARCITY.taint.days,
    };
  }
  if (eventRoll === 6) {
    return {
      id: `ev_shelling_${startDay}`,
      kind: 'shelling',
      title: 'Topçu Bombardımanı',
      description: 'Şehre top mermisi düşüyor. Avludaki düzenekler isabet alabilir; gece sokakta enkaz ve şarapnel tehlikesi var.',
      daysRemaining: 1,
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
    case 'shelling':
      return `Telsiz: ${when} mahalleye topçu ateşi bekleniyor. O gece keşfe çıkmak çok riskli; avludaki düzenekler isabet alabilir.`;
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
    ctx.powerStorage = clamp(ctx.powerStorage + 35, 0, cap);
    entries.push({
      tone: 'good',
      text: cap > 0
        ? 'Şehir şebekesine kısa süreliğine elektrik geldi! Aküler şebekeden şarj oldu (+35 Ah).'
        : 'Şehir şebekesine kısa süreliğine elektrik geldi ama şarj edecek akü yoktu.',
    });
  } else if (e.kind === 'shelling') {
    // Bodrum korunaklı; avludaki açık düzenekler (yağmur toplayıcı, bahçe, güneş paneli) isabet alabilir.
    const exposed = (['rainCollector', 'garden', 'solarPanel'] as const).filter((id) => (ctx.structures[id] ?? 0) > 0);
    if (exposed.length > 0 && ctx.rng.chance(SCARCITY.shelling.hitChance)) {
      const hit = ctx.rng.pick(exposed);
      ctx.structures[hit] = (ctx.structures[hit] ?? 1) - 1;
      entries.push({ tone: 'bad', text: `${prefix}Gece topçu ateşi başladı. Avluya düşen bir mermi ${STRUCTURES[hit].name} düzeneğini parçaladı; yeniden kurmak gerekecek.` });
    } else {
      entries.push({ tone: 'bad', text: `${prefix}Gece topçu ateşi başladı. Bodrum sarsıldı ama sığınağa isabet olmadı.` });
    }
  } else if (e.kind === 'epidemic') {
    entries.push({ tone: 'bad', text: `${prefix}Mahallelerde ateşli salgın hastalık başladı. Önümüzdeki 2 gün enfeksiyon riski yüksek.` });
  } else if (e.kind === 'waterTaint') {
    entries.push({ tone: 'bad', text: `${prefix}${TAINT_TEXT}` });
  } else {
    entries.push({ tone: 'event', text: `${prefix}Bulvarlarda keskin nişancı aktivitesi arttı; gece keşiflerinde risk yükseldi.` });
  }
}
