import { CLIMATE, ITEMS, LOCATIONS, RECIPES_BY_ID, SURVIVAL } from './content';
import { exposureChance, formatTemp, outdoorTemp, roadStates, roomClimate, TEMP_BAND_LABELS } from './climate';
import { activeCharacters, count, dailyFoodUse, dailyPowerBalance, exposureReasons, powerCapacity, simulateScavenge } from './helpers';
import { heatStock, weatherOn } from './scarcity';
import { activeWinterWave, forecastHorizon, getSeasonPhase, getWinterProfile, isSolarClearedToday, isSolarSnowCovered, seasonSolarYield } from './season';
import type { Character, DayTask, GameState, HeaterMode, LocationId, Stance, WeaponChoice } from './types';

/**
 * Birbirine Bağlı Dinamikler (Neden → Sonuç Ağı) — dynamics.ts
 *
 * İlke: Hiçbir sistem tek başına durmaz. Her kararın gecikmeli ve zincirleme bir sonucu olur.
 * - 4 kademeli birleşik göstergeler (Erzak, Sağlık, Yorgunluk, Moral)
 * - Neden balonu ("Mehmet hasta ← ev 4°C ← soba yok")
 * - 7 günlük tahmin şeridi (yakıt, erzak, sıcaklık, enerji kaç gün yeter)
 * - Emir ve üretim etki önizlemesi
 * - Tek stratejik öneri kartı
 */

export type Tier4 = 'good' | 'ok' | 'warn' | 'bad';

export interface StatusPill4 {
  tier: Tier4;
  label: string;
  detail: string;
  whyChain?: string[];
}

export interface CausalChainItem {
  id: string;
  tone: 'bad' | 'warn';
  headline: string;
  /** Soldan sağa neden zinciri: ["Mehmet hasta", "ev 4°C", "soba yok"] -> "Mehmet hasta ← ev 4°C ← soba yok" */
  chain: string[];
  /** Geri dönüş yolu (zinciri kırmak için yapılabilecek somut hamle). */
  remedy: string;
  targetScreen?: 'morning' | 'shelter' | 'night';
}

export interface DynamicRuleRow {
  id: string;
  trigger: string;
  delayTurns: string;
  consequence: string;
  remedy: string;
}

/** Tablo hâlinde okunabilen ve test edilebilen neden-sonuç etki tablosu. */
export const DYNAMICS_TABLE: readonly DynamicRuleRow[] = [
  {
    id: 'no_heater_cold',
    trigger: 'Sonbaharda soba veya yalıtım kurulmadı / yakıt bitti',
    delayTurns: '1–3 tur',
    consequence: 'Ev soğuk → soğuk algınlığı/hipotermi riski ×3 → bulaşma → iş gücü ve keşif durur',
    remedy: 'Atölyede soba kur, idareli modda yak veya ittifaktan yakıt iste',
  },
  {
    id: 'unfiltered_water',
    trigger: 'Su filtresi kurulmadı ve ham su tüketildi',
    delayTurns: '1–2 tur',
    consequence: 'Kirli su → hastalık → erzak ve ilaç tüketimi artar',
    remedy: 'Su filtresi kur veya ocakta kar/ham su kaynat',
  },
  {
    id: 'solar_snow_no_battery',
    trigger: 'Kışın güneş paneli karla kaplandı veya akü yetersiz',
    delayTurns: '1–2 tur',
    consequence: 'Gece enerji 0 Ah → alarm ve aydınlatma kapanır → baskına açık ve moral kaybı',
    remedy: 'Gündüz bir kişiyi panel kar temizliğine ata veya şalterleri Tasarruf Moduna al',
  },
  {
    id: 'aggressive_scavenge_moral',
    trigger: 'Sürekli agresif keşif ve sert kararlar',
    delayTurns: '2–5 tur',
    consequence: 'Ahlak sicili düşer → tüccar fiyatları artar, ittifak teklifleri azalır',
    remedy: 'Temkinli keşif yap, kapıdaki komşulara yardım et',
  },
  {
    id: 'overworked_survivor',
    trigger: 'Tek karaktere dinlenmeden üst üste görev yüklendi',
    delayTurns: '2–4 tur',
    consequence: 'Yorgunluk birikir → kaza ve yaralanma riski artar, iş verimi yarıya düşer',
    remedy: 'Yorgun karakteri gündüz dinlendir veya gece yatağa yatır',
  },
  {
    id: 'hoard_and_smoke_raid',
    trigger: 'Dolu depo + sıcak soba dumanı + gece ışıkları',
    delayTurns: '1–3 tur',
    consequence: 'Sığınak göze batar → gece baskın hedefi olma olasılığı yükselir',
    remedy: 'Sobayı idareli yak, gece nöbetçi bırak ve alarm şalterini açık tut',
  },
] as const;

/** Açlık + Susuzluk → Birleşik "Erzak" 4 kademeli göstergesi. */
export function characterProvisionsStatus(c: Character, state?: GameState): StatusPill4 {
  const worst = Math.max(c.hunger, c.thirst);
  const chain: string[] = [];
  if (worst >= 65) {
    chain.push(`${c.name} erzak eksikliği çekiyor`);
    if (c.thirst >= c.hunger) {
      chain.push(`Susuzluk (${Math.round(c.thirst)}/100)`);
      if (state && count(state.inventory, 'cleanWater') === 0) {
        chain.push(count(state.inventory, 'dirtyWater') > 0 ? 'Ham su arıtılmadı' : 'Depoda içme suyu bitti');
      }
    } else {
      chain.push(`Açlık (${Math.round(c.hunger)}/100)`);
      if (state && dailyFoodUse(state) > 0) chain.push('Gıda stoğu azaldı veya kısıntı tayını');
    }
  }
  if (worst < 28) {
    return { tier: 'good', label: 'Tok', detail: `Açlık ${Math.round(c.hunger)} · Susuzluk ${Math.round(c.thirst)}` };
  }
  if (worst < 55) {
    return { tier: 'ok', label: 'İdare eder', detail: `Açlık ${Math.round(c.hunger)} · Susuzluk ${Math.round(c.thirst)}` };
  }
  if (worst < 80) {
    return {
      tier: 'warn',
      label: 'Erzak eksik',
      detail: `Açlık ${Math.round(c.hunger)} · Susuzluk ${Math.round(c.thirst)}`,
      whyChain: chain,
    };
  }
  return {
    tier: 'bad',
    label: 'Kritik aç/susuz',
    detail: `Açlık ${Math.round(c.hunger)} · Susuzluk ${Math.round(c.thirst)}`,
    whyChain: chain,
  };
}

/** Yara + Hastalık + Sağlık puanı → Birleşik "Sağlık" 4 kademeli göstergesi (kışa bağlı soğuk algınlığı/hipotermi odaklı). */
export function characterHealthStatus(c: Character, state?: GameState): StatusPill4 {
  const room = state ? roomClimate(state) : null;
  const hasCold = c.illness > 0 || c.specialCondition === 'hypothermia' || c.specialCondition === 'frostbite';
  const chain: string[] = [];

  if (hasCold || c.wound > 0 || c.health < 65) {
    if (c.specialCondition === 'hypothermia') {
      chain.push(`${c.name} hipotermi geçiriyor`);
    } else if (c.illness > 0) {
      chain.push(`${c.name} soğuk algınlığı (${c.illness === 2 ? 'ağır' : 'hafif'})`);
    } else if (c.wound > 0) {
      chain.push(`${c.name} yaralı (${c.wound === 2 ? 'ağır' : 'hafif'})`);
    } else {
      chain.push(`${c.name} bitkin (${Math.round(c.health)}/100)`);
    }

    if (hasCold && room) {
      chain.push(`Ev ${formatTemp(room.temp)} (${TEMP_BAND_LABELS[room.band]})`);
      if (!room.hasHeater) chain.push('Soba kurulu değil');
      else if (room.mode === 'off') chain.push('Soba kapalı');
      else if (room.short) chain.push('Yakıt yetersiz');
    } else if (c.wound > 0) {
      chain.push('Gece keşfi veya baskın çatışması');
      if (state && count(state.inventory, 'bandage') === 0) chain.push('Depoda bandaj yok');
    }
  }

  if (c.health >= 80 && c.wound === 0 && !hasCold) {
    return { tier: 'good', label: 'Sağlam', detail: `Sağlık ${Math.round(c.health)}/100` };
  }
  if (c.health >= 60 && c.wound <= 1 && c.illness <= 1 && c.specialCondition === 'none') {
    const tag = c.illness === 1 ? 'Soğuk algınlığı' : c.wound === 1 ? 'Hafif yara' : 'Hafif yıpranmış';
    return {
      tier: 'warn',
      label: tag,
      detail: `Sağlık ${Math.round(c.health)}/100`,
      whyChain: chain.length > 0 ? chain : undefined,
    };
  }
  if (c.health >= 35 && c.specialCondition !== 'hypothermia') {
    return {
      tier: 'warn',
      label: hasCold ? 'Hasta (Üşütme)' : 'Yaralı',
      detail: `Sağlık ${Math.round(c.health)}/100`,
      whyChain: chain,
    };
  }
  return {
    tier: 'bad',
    label: c.specialCondition === 'hypothermia' ? 'Hipotermi!' : 'Ağır Hasta/Yaralı',
    detail: `Sağlık ${Math.round(c.health)}/100`,
    whyChain: chain,
  };
}

/** Yorgunluk 4 kademeli göstergesi. */
export function characterFatigueStatus(c: Character): StatusPill4 {
  if (c.fatigue < 30) return { tier: 'good', label: 'Dinç', detail: `Yorgunluk ${Math.round(c.fatigue)}/100` };
  if (c.fatigue < 55) return { tier: 'ok', label: 'Normal', detail: `Yorgunluk ${Math.round(c.fatigue)}/100` };
  if (c.fatigue < 78) {
    return {
      tier: 'warn',
      label: 'Yorgun',
      detail: `Yorgunluk ${Math.round(c.fatigue)}/100`,
      whyChain: [`${c.name} yorgun`, 'Üst üste gece görevi veya ağır mesai', 'Dinlenmezse iş verimi düşer'],
    };
  }
  return {
    tier: 'bad',
    label: 'Tükenmiş',
    detail: `Yorgunluk ${Math.round(c.fatigue)}/100`,
    whyChain: [`${c.name} tükenmiş`, 'Yatağa yatırılmadı', 'Kaza ve yaralanma riski yüksek'],
  };
}

/** Moral 4 kademeli göstergesi. */
export function characterMoraleStatus(c: Character, state?: GameState): StatusPill4 {
  if (c.morale >= 70) return { tier: 'good', label: 'Umutlu', detail: `Moral ${Math.round(c.morale)}/100` };
  if (c.morale >= 45) return { tier: 'ok', label: 'Dengeli', detail: `Moral ${Math.round(c.morale)}/100` };
  const room = state ? roomClimate(state) : null;
  const why: string[] = [`${c.name} morali düşük (${Math.round(c.morale)}/100)`];
  if (room && (room.band === 'cold' || room.band === 'veryCold' || room.band === 'freezing')) {
    why.push(`Ev soğuk (${formatTemp(room.temp)})`);
  }
  if (state && (state.powerStorage <= 0 || state.powerSwitches?.nightLights === false)) {
    why.push('Gece sığınak karanlık');
  }
  if (c.morale >= 25) {
    return { tier: 'warn', label: 'Gergin', detail: `Moral ${Math.round(c.morale)}/100`, whyChain: why };
  }
  return { tier: 'bad', label: 'Çökmek üzere', detail: `Moral ${Math.round(c.morale)}/100`, whyChain: why };
}

/** Sığınaktaki tüm aktif neden → sonuç uyarı zincirlerini ("Dikkat" kartları ve "Neden?" balonları için) üretir. */
export function computeCausalChains(state: GameState): CausalChainItem[] {
  const chains: CausalChainItem[] = [];
  const active = activeCharacters(state);
  const room = roomClimate(state);
  const pBal = dailyPowerBalance(state);
  const fuel = heatStock(state.inventory);
  const fuelDays = room.need > 0 ? Math.floor(fuel / room.need) : 99;

  const foodTotal =
    count(state.inventory, 'meal') +
    count(state.inventory, 'canned') +
    count(state.inventory, 'vegetables') +
    count(state.inventory, 'rawFood');
  const waterTotal = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  const crewCount = Math.max(1, active.length);
  const foodDays = Math.floor(foodTotal / Math.max(1, dailyFoodUse(state)));
  const waterDays = Math.floor(
    waterTotal / Math.max(1, Math.ceil((crewCount * SURVIVAL.thirst.dailyGain) / SURVIVAL.thirst.cleanWaterRelief)),
  );
  const provisionsDays = Math.min(foodDays, waterDays);

  // 1. Soğuk ev / soba / yakıt zinciri
  if (room.band === 'freezing' || room.band === 'veryCold' || room.band === 'cold') {
    const why = [`Bu gece ev ${formatTemp(room.temp)} (${TEMP_BAND_LABELS[room.band]})`, `Dış hava ${formatTemp(room.outdoor)}`];
    if (!room.hasHeater) why.push('Soba kurulu değil');
    else if (room.mode === 'off') why.push('Soba şalteri kapalı');
    else if (room.short) why.push(`Yakıt yetmiyor (elde ${fuel}, gereken ${room.need})`);
    chains.push({
      id: 'cold_room',
      tone: room.band === 'cold' ? 'warn' : 'bad',
      headline: `Ev soğuk (${formatTemp(room.temp)}) — soğuk algınlığı riski artıyor`,
      chain: why,
      remedy: !room.hasHeater
        ? 'Sığınak ekranında üretim kuyruğuna Soba ekle (5 hurda, 2 parça).'
        : room.mode === 'off'
          ? 'Kış panelinden sobayı İdareli veya Sıcak konuma getir.'
          : 'Gece keşfinde odun/kömür topla veya ittifaktan yakıt paylaşımı iste.',
      targetScreen: 'shelter',
    });
  } else if (room.need > 0 && fuelDays <= 4) {
    chains.push({
      id: 'fuel_runway',
      tone: fuelDays <= 1 ? 'bad' : 'warn',
      headline: `Bu gidişle ${fuelDays} gün sonra yakıt biter`,
      chain: [`Depoda ${fuel} odun değeri yakıt var`, `Soba gecede ${room.need} yakıt tüketiyor`, `Kış soğuğu ısı kaybını artırıyor`],
      remedy: 'Yalıtım keçesi çakarak yakıt tüketimini azalt veya gece keşfinde odun/kömür ara.',
      targetScreen: 'shelter',
    });
  }

  // 2. Güneş paneli kar örtüsü & enerji açığı zinciri
  if ((state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state)) {
    chains.push({
      id: 'solar_snow',
      tone: state.powerStorage <= 12 || pBal.net < 0 ? 'bad' : 'warn',
      headline: 'Kar örtüsü güneş panellerini kapattı (%25 verim)',
      chain: [
        `Güneş üretimi +${pBal.solar} Ah/gün seviyesine düştü`,
        'Panellerin üstü karla kaplı',
        'Gündüz kimse panel temizliğine atanmadı',
      ],
      remedy: 'Sığınak ekranında bir karakteri "Panel Temizle" görevine ata (verim %50’ye döner).',
      targetScreen: 'shelter',
    });
  }

  if (state.powerStorage <= 0 || (state.powerStorage + pBal.net <= 0 && pBal.consumed > 0)) {
    chains.push({
      id: 'power_blackout',
      tone: 'bad',
      headline: state.powerStorage <= 0 ? 'Akü boş (0 Ah) — alarm ve ışıklar devre dışı' : 'Bu gece akü tamamen boşalacak',
      chain: [
        'Gece sığınak karanlıkta kalacak ve alarm susacak',
        `Tüketim −${pBal.consumed} Ah, üretim +${pBal.produced} Ah`,
        (state.structures.batteryBank ?? 0) === 0 ? 'Akü grubu kurulu değil' : 'Kışın güneş verimi düştü',
      ],
      remedy: 'Kış panelinden ikincil şalterleri kapat (Tasarruf Modu) veya yedek pil/powerbank bağla.',
      targetScreen: 'shelter',
    });
  }

  // 3. Erzak (gıda / su) tükenme zinciri
  if (provisionsDays <= 3) {
    const isWaterBottleneck = waterDays <= foodDays;
    chains.push({
      id: 'provisions_runway',
      tone: provisionsDays <= 1 ? 'bad' : 'warn',
      headline: `Erzak uyarısı: ${isWaterBottleneck ? 'Su' : 'Yiyecek'} stoğu ~${provisionsDays} gün yeter`,
      chain: [
        isWaterBottleneck ? `Depoda ${waterTotal} birim su kaldı` : `Depoda ${foodTotal} porsiyon gıda kaldı`,
        `${crewCount} kişilik ekip her gün tüketiyor`,
        (state.structures.waterFilter ?? 0) === 0 && isWaterBottleneck ? 'Su filtresi kurulu değil' : 'Keşif/üretim takviyesi gerekiyor',
      ],
      remedy: isWaterBottleneck
        ? 'Üretim kuyruğundan kar erit / su arıt veya Su Filtresi kur.'
        : 'Gece haritasından erzak ağırlıklı bölgeye keşifçi gönder veya tüccarla takas yap.',
      targetScreen: isWaterBottleneck ? 'shelter' : 'night',
    });
  }

  // 4. Hasta veya ağır yaralı karakter zincirleri
  for (const c of active) {
    const h = characterHealthStatus(c, state);
    if ((h.tier === 'bad' || c.illness > 0) && h.whyChain && h.whyChain.length > 0) {
      chains.push({
        id: `char_health_${c.id}`,
        tone: h.tier === 'bad' ? 'bad' : 'warn',
        headline: `${c.name}: ${h.label} (${Math.round(c.health)}/100 sağlık)`,
        chain: h.whyChain,
        remedy:
          c.illness > 0 || c.specialCondition === 'hypothermia'
            ? 'Odayı sobayla ısıt, bitkisel ilaç/antibiyotik ver ve bulaşmaması için gerekirse karantinaya al.'
            : 'Bir karakteri Revir (Tedavi) görevine ata ve bandaj/steril kit kullan.',
        targetScreen: 'shelter',
      });
    }
  }

  // 5. Baskın hedefi olma zinciri (duman + ışık + dolu kiler)
  const exp = exposureReasons(state);
  const guards = active.filter((c) => c.orders.night.kind === 'guard').length;
  if (exp.length >= 2 && guards === 0) {
    chains.push({
      id: 'raid_exposure',
      tone: 'warn',
      headline: 'Sığınak dışarıdan dikkat çekiyor ve gece nöbetçi yok',
      chain: ['Gece baskın riski yükseldi', ...exp.map((e) => e.label), 'Hiçbir karakter gece nöbetinde değil'],
      remedy: 'En az bir karakteri gece Nöbet görevine bırak veya alarm şalterini açık tut.',
      targetScreen: 'night',
    });
  }

  return chains;
}

export interface ForecastStripDay {
  day: number;
  phaseName: string;
  phaseId: string;
  temp: number;
  weatherIcon: string;
  weatherLabel: string;
  solarPct: number;
  waveTitle: string | null;
  locked: boolean;
}

export interface ForecastStripSummary {
  horizonDays: 3 | 7;
  extendedBy: 'radio' | 'journalist' | null;
  winterSeverityLabel: string;
  currentPhaseName: string;
  daysToNextPhase: number;
  nextPhaseName: string;
  fuelDaysLeft: number;
  provisionsDaysLeft: number;
  powerDaysLeft: number;
  expectedRoomTemp: number;
  roomBand: string;
  days: ForecastStripDay[];
}

const WEATHER_ICONS_MAP = {
  rain: '🌧',
  overcast: '☁',
  dry: '☀',
  frost: '❄',
  snow: '🌨',
} as const;

const WEATHER_LABELS_MAP = {
  rain: 'Yağmur',
  overcast: 'Kapalı',
  dry: 'Açık',
  frost: 'Ayaz',
  snow: 'Karlı',
} as const;

/** Üstteki 7 günlük tahmin şeridinin tüm verisini hesaplar. */
export function computeForecastStrip(state: GameState): ForecastStripSummary {
  const prof = getWinterProfile(state);
  const curPhase = getSeasonPhase(state, state.day);
  const horizon = forecastHorizon(state);
  const room = roomClimate(state);
  const pBal = dailyPowerBalance(state);
  const active = activeCharacters(state);
  const crew = Math.max(1, active.length);

  const fuel = heatStock(state.inventory);
  const fuelNeed = Math.max(1, room.need || (curPhase.id === 'autumn' ? 1 : 2));
  const fuelDaysLeft = Math.min(30, Math.floor(fuel / fuelNeed));

  const food =
    count(state.inventory, 'meal') +
    count(state.inventory, 'canned') +
    count(state.inventory, 'vegetables') +
    count(state.inventory, 'rawFood');
  const water = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  const foodDays = Math.floor(food / Math.max(1, dailyFoodUse(state)));
  const waterDays = Math.floor(
    water / Math.max(1, Math.ceil((crew * SURVIVAL.thirst.dailyGain) / SURVIVAL.thirst.cleanWaterRelief)),
  );
  const provisionsDaysLeft = Math.min(30, Math.min(foodDays, waterDays));

  const powerDaysLeft =
    pBal.net >= 0
      ? 30
      : Math.max(0, Math.min(30, Math.floor(state.powerStorage / Math.max(1, Math.abs(pBal.net)))));

  let daysToNextPhase = 0;
  let nextPhaseName = 'Ateşkes';
  if (state.day <= prof.autumnEnd) {
    daysToNextPhase = prof.autumnEnd - state.day + 1;
    nextPhaseName = 'Erken Kış';
  } else if (state.day <= prof.earlyWinterEnd) {
    daysToNextPhase = prof.earlyWinterEnd - state.day + 1;
    nextPhaseName = 'Derin Kış';
  } else if (state.day <= prof.deepWinterEnd) {
    daysToNextPhase = prof.deepWinterEnd - state.day + 1;
    nextPhaseName = 'Çözülme';
  } else {
    daysToNextPhase = Math.max(0, state.seasonLength - state.day + 1);
    nextPhaseName = 'Ateşkes';
  }

  const days: ForecastStripDay[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const d = state.day + offset;
    const locked = offset >= horizon.days;
    const ph = getSeasonPhase(state, d);
    const w = weatherOn(state, d);
    const wave = activeWinterWave(state, d);
    const baseTemp = outdoorTemp(state, d) + (wave ? wave.tempDelta : 0);
    const sPct = Math.round(seasonSolarYield(state, d) * 100);
    days.push({
      day: d,
      phaseName: ph.shortName,
      phaseId: ph.id,
      temp: baseTemp,
      weatherIcon: WEATHER_ICONS_MAP[w],
      weatherLabel: WEATHER_LABELS_MAP[w],
      solarPct: sPct,
      waveTitle: wave ? wave.title : null,
      locked,
    });
  }

  return {
    horizonDays: horizon.days,
    extendedBy: horizon.extendedBy,
    winterSeverityLabel: prof.severityLabel,
    currentPhaseName: curPhase.name,
    daysToNextPhase,
    nextPhaseName,
    fuelDaysLeft,
    provisionsDaysLeft,
    powerDaysLeft,
    expectedRoomTemp: room.temp,
    roomBand: TEMP_BAND_LABELS[room.band],
    days,
  };
}

/**
 * Bir üretim veya yapı tarifinin etki önizlemesi:
 * "Soba kurulursa ev +6°C, hastalık riski %30 → %10, günde 1 yakıt"
 */
export function previewRecipeImpact(state: GameState, recipeId: string): string {
  const recipe = RECIPES_BY_ID[recipeId];
  if (!recipe) return '';
  const room = roomClimate(state);

  if (recipe.output.kind === 'structure') {
    const sid = recipe.output.structure;
    if (sid === 'heater') {
      const nextRoom = roomClimate({
        ...state,
        structures: { ...state.structures, heater: 1 },
        heaterMode: 'save',
      });
      const deltaTemp = nextRoom.temp - room.temp;
      const curRisk = Math.round(CLIMATE.effects[room.band].illness * 100);
      const nextRisk = Math.round(CLIMATE.effects[nextRoom.band].illness * 100);
      return `Soba kurulursa: ev ${deltaTemp >= 0 ? `+${deltaTemp}` : deltaTemp}°C (${formatTemp(nextRoom.temp)}), hastalık riski %${curRisk} → %${nextRisk}, günde ~${Math.max(1, nextRoom.need)} yakıt`;
    }
    if (sid === 'insulation') {
      return 'Yalıtım çakılırsa: ev taban sıcaklığı +2.5°C, yakıt başına ısı verimi +0.5°C artar';
    }
    if (sid === 'solarPanel') {
      const sPct = Math.round(seasonSolarYield(state) * 100);
      const gain = Math.round(14 * seasonSolarYield(state));
      return `Güneş paneli kurulursa: mevcut kış evresinde (verim %${sPct}) günde +${gain} Ah elektrik üretir`;
    }
    if (sid === 'batteryBank') {
      const curCap = powerCapacity(state);
      return `Akü grubu eklenirse: depolama kapasitesi ${curCap} → ${curCap + 24} Ah olur, gece kesintisi önlenir`;
    }
    if (sid === 'generator') {
      return 'Jeneratör kurulursa: akü azaldığında 1 bidon yakıt yakıp +28 Ah elektrik üretir';
    }
    if (sid === 'waterFilter') {
      return 'Su filtresi kurulursa: kirli su kaynaklı hastalık zincirini kırar, her gece pasif su arıtır';
    }
    if (sid === 'barricade') {
      return 'Barikat çekilirse: gece baskın olasılığı −%3 düşer, savunma gücü +2.5 artar';
    }
    if (sid === 'trapAlarm') {
      return 'Alarm sistemi kurulursa: gece −3 Ah tüketir, baskınları erken tespit edip savunmaya +3.5 ekler';
    }
  }

  if ((recipeId === 'cook_meal' || recipeId === 'cook_veggie_stew') && recipe.output.kind === 'item') {
    return `Erzak verimi: çiğ gıdayı ${recipe.output.qty} porsiyon doyurucu sıcak yemeğe dönüştürür (+moral)`;
  }
  if ((recipeId === 'filter_water' || recipeId === 'filter_water_charcoal') && recipe.output.kind === 'item') {
    return `Sağlık koruması: ham suyu ${recipe.output.qty} birim güvenli içme suyuna arıtır (hastalık riski %30 → %0)`;
  }
  if (recipe.output.kind === 'item') {
    const item = ITEMS[recipe.output.item];
    if (item.id === 'warmCoat') {
      return 'Ayaz koruması: −10°C altında gece keşfine çıkanın donma riskini %70 azaltır';
    }
    if (item.id === 'charcoal') {
      return 'Yakıt yoğunluğu: 3 odunu 2 kömüre (4 odun ısı değerine) dönüştürür (+1 net ısı kazancı)';
    }
  }
  return `${recipe.work} iş puanı · ${
    recipe.output.kind === 'structure' ? 'Sığınak yapısı kurar' : `${recipe.output.qty}× ${ITEMS[recipe.output.item].name} üretir`
  }`;
}

/** Soba kademesi değiştirildiğinde ne olacağının anlık önizlemesi. */
export function previewHeaterImpact(state: GameState, mode: HeaterMode): string {
  const sim = roomClimate({ ...state, heaterMode: mode });
  const riskPct = Math.round(CLIMATE.effects[sim.band].illness * 100);
  const smokeNote = mode === 'warm' ? ' · Baca dumanı baskın riskini +%5 artırır' : '';
  return `Ev ${formatTemp(sim.temp)} (${TEMP_BAND_LABELS[sim.band]}) · Hastalık riski %${riskPct} · Gecede ${sim.need} yakıt${smokeNote}`;
}

/** Gündüz görevi seçilirken gösterilecek etki önizlemesi. */
export function previewDayTaskImpact(state: GameState, c: Character, task: DayTask['kind']): string {
  switch (task) {
    case 'clearPanels': {
      const covered = isSolarSnowCovered(state);
      return covered
        ? 'Panellerdeki karı temizler: güneş verimi %25 → %50’ye çıkar, bu karakter bugün atölyede üretim yapamaz.'
        : 'Çatıdaki panellerin bakımını yapar ve olası kar birikimini temizler (bugün üretim yapamaz).';
    }
    case 'craft':
      return `Atölye kuyruğunu ilerletir (+${c.archetype === 'mechanic' ? 3 : 2} iş puanı, yorgunluk +10).`;
    case 'treat':
      return `Revirde hasta ve yaralıların iyileşmesini hızlandırır (+${c.archetype === 'doctor' ? 2 : 1} bakım, yorgunluk +6).`;
    case 'radio':
      return 'Telsizden hava tahminini 7 güne uzatır ve şehir bölgelerinin stok durumunu haritaya işler.';
    case 'cook':
      return 'Mutfakta ham suyu kaynatır ve çiğ gıdayı sıcak yemeğe dönüştürür.';
    case 'water':
      return 'Mahalle çeşmesinden 2–4 bidon su taşır (kaynatılınca içilir, yorgunluk +12).';
    case 'garden':
      return 'Avlu bahçesinden taze sebze hasat eder.';
    case 'rest':
    default:
      return 'Gündüz dinlenir: yorgunluk −18 düşer, sağlık toparlanır.';
  }
}

/** Gece haritasında bölge ve duruş seçilirken anlık risk/ganimet/donma önizlemesi. */
export function previewNightScavengeImpact(
  state: GameState,
  c: Character,
  locationId: LocationId,
  stance: Stance,
  weapon: WeaponChoice = c.equipment.weapon,
): {
  riskPct: number;
  lootRange: string;
  freezePct: number;
  roadLabel: 'Açık' | 'Zor' | 'Kapalı';
  summary: string;
} {
  const phase = getSeasonPhase(state, state.day);
  const sim = simulateScavenge(state, c, locationId, stance, weapon, 'search');
  const adjustedRisk = Math.min(95, Math.round(sim.encounterRiskPct * phase.scavengeRiskMult));
  const minLoot = Math.max(1, Math.round(sim.expectedLootMin * phase.scavengeLootMult));
  const maxLoot = Math.max(minLoot, Math.round(sim.expectedLootMax * phase.scavengeLootMult));
  const outside = outdoorTemp(state, state.day);
  const freezePct = Math.round(exposureChance(outside, c) * 100);

  const rStates = roadStates(state);
  const targetDist = LOCATIONS[locationId].district;
  let roadLabel: 'Açık' | 'Zor' | 'Kapalı' = 'Açık';
  for (const [edge, st] of rStates.entries()) {
    if (edge.a === targetDist || edge.b === targetDist) {
      if (st === 'closed') roadLabel = 'Kapalı';
      else if (st === 'deep' && roadLabel === 'Açık') roadLabel = 'Zor';
    }
  }

  const freezeNote = freezePct > 0 ? ` · Ayaz donma riski %${freezePct}${c.equipment.armor === 'warmCoat' ? ' (palto koruyor)' : ''}` : '';
  return {
    riskPct: adjustedRisk,
    lootRange: `${minLoot}–${maxLoot} eşya`,
    freezePct,
    roadLabel,
    summary: `Risk %${adjustedRisk} · Tahmini ganimet ${minLoot}–${maxLoot} eşya · Yol: ${roadLabel}${freezeNote}`,
  };
}

/** Duruma göre oyuncuya gösterilecek tek, kapatılabilir stratejik öneri kartı. */
export function computeSingleSuggestion(state: GameState): { id: string; text: string; actionLabel?: string; screen?: 'morning' | 'shelter' | 'night' } | null {
  const prof = getWinterProfile(state);
  const phase = getSeasonPhase(state, state.day);
  const room = roomClimate(state);
  const fuel = heatStock(state.inventory);
  const daysToWinter = prof.autumnEnd - state.day + 1;

  if (phase.id === 'autumn' && (state.structures.heater ?? 0) === 0 && !state.craftQueue.some((j) => j.recipeId === 'build_heater')) {
    return {
      id: 'suggest_build_heater',
      text: `Kış ${daysToWinter} gün içinde geliyor; sobayı kurmadan yakıt ve soğuk sıkıntısı yaşarsın.`,
      actionLabel: 'Sığınak Üretimine Git',
      screen: 'shelter',
    };
  }
  if ((state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state)) {
    return {
      id: 'suggest_clear_panels',
      text: 'Kar örtüsü güneş panellerini kapattı (%25 verim). Bir karakteri bugün panel temizliğine atarsan verim yarıya kadar geri gelir.',
      actionLabel: 'Panel Temizliğine Ata',
      screen: 'shelter',
    };
  }
  if (room.hasHeater && fuel < Math.max(4, room.need * 3)) {
    return {
      id: 'suggest_stock_fuel',
      text: `Yakıt stoğun kritik (${fuel} birim). Derin kışta keşif riski artmadan bu gece odun ve kömür bölgelerine keşifçi gönder.`,
      actionLabel: 'Gece Haritasını Aç',
      screen: 'night',
    };
  }
  if ((state.structures.waterFilter ?? 0) === 0 && count(state.inventory, 'cleanWater') <= 2) {
    return {
      id: 'suggest_water_filter',
      text: 'Temiz su azalıyor. Hastalık zincirini önlemek için üretim kuyruğuna Su Filtresi ekle veya kar/ham su kaynat.',
      actionLabel: 'Üretim Kuyruğu',
      screen: 'shelter',
    };
  }
  return null;
}
