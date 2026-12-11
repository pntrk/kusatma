// Üst bardaki "şu an en önemli şey" uyarıları. Saf fonksiyon: arayüzden bağımsız test edilir.
import {
  DISTRICTS,
  HOME_DISTRICT,
  INITIAL_FACTIONS,
  RAID_GRACE_DAYS,
  factionAttitude,
  neighbors,
  SURVIVAL,
  activeCharacters,
  count,
  heatStock,
  coolerRunning,
  expectedSpoilage,
  TEMP_BAND_LABELS,
  closedRoads,
  formatTemp,
  isWinter,
  roomClimate,
  snowDepth,
  CLIMATE,
  waterTainted,
  weatherOn,
  WEATHER_LABELS,
  simulateNightDefense,
  strategicResourceRates,
  type GameState,
  gearReadiness,
  nightThreat,
  assignSleepSpots,
} from '@kusatma/rules';

export type Screen = 'command' | 'shelter' | 'city' | 'workshop';

export interface Alert {
  id: string;
  tone: 'bad' | 'warn' | 'info';
  text: string;
  /** Uyarıyla ilgilenmek için gidilecek ekran. */
  screen?: Screen;
}

const TONE_ORDER: Record<Alert['tone'], number> = { bad: 0, warn: 1, info: 2 };

export function computeAlerts(state: GameState): Alert[] {
  if (state.gameOver) return [];
  const alerts: Alert[] = [];
  const crew = activeCharacters(state);
  const rates = strategicResourceRates(state);
  const defense = simulateNightDefense(state);
  const winter = isWinter(state);

  if (state.pendingDilemma) {
    alerts.push({ id: 'dilemma', tone: 'warn', text: 'Bir karar seni bekliyor.' });
  }
  if (state.pendingNewcomer) {
    alerts.push({
      id: 'newcomer',
      tone: 'info',
      text: `Kapıda biri var: ${state.pendingNewcomer.name}.`,
      screen: 'shelter',
    });
  }

  if (rates.totalFood === 0) {
    alerts.push({ id: 'food', tone: 'bad', text: 'Hiç yiyecek kalmadı.', screen: 'city' });
  } else if (rates.foodDaysRemaining <= 2) {
    alerts.push({
      id: 'food',
      tone: 'warn',
      text: `Yiyecek ${rates.foodDaysRemaining} gün yeter.`,
      screen: 'city',
    });
  }

  const water = count(state.inventory, 'cleanWater');
  const dirty = count(state.inventory, 'dirtyWater');
  const thirsty = crew.filter((c) => c.thirst >= SURVIVAL.thirst.moderate).length;
  const tainted = waterTainted(state);
  const total = water + dirty;
  const fuel = heatStock(state.inventory);
  if (total === 0) {
    alerts.push({ id: 'water', tone: 'bad', text: 'Hiç su kalmadı: birini gündüz çeşmeye su taşımaya gönder.', screen: 'city' });
  } else if (water === 0 && tainted) {
    alerts.push({
      id: 'water',
      tone: 'bad',
      text: 'Su kaynakları kül ve yakıtla kirlendi; kaynatmak da tam temizlemez. Filtre ya da şişe su gerek.',
      screen: 'workshop',
    });
  } else if (water === 0 && fuel < 1) {
    alerts.push({ id: 'water', tone: 'warn', text: 'Suyu kaynatacak yakıt yok; çiğ su hastalık yapar.', screen: 'city' });
  } else if (thirsty > 0 && total < crew.length) {
    alerts.push({ id: 'water', tone: 'warn', text: 'Su azalıyor.', screen: 'city' });
  }

  // Yarın kuru ya da ayazsa ve su azsa önceden haber ver
  const collectors = state.structures.rainCollector ?? 0;
  const tomorrow = weatherOn(state, state.day + 1);
  if (collectors > 0 && water + dirty < crew.length * 2 && (tomorrow === 'dry' || tomorrow === 'frost')) {
    alerts.push({
      id: 'weather',
      tone: 'info',
      text: `Yarın ${WEATHER_LABELS[tomorrow].toLocaleLowerCase('tr')}: yağmur toplayıcı su getirmeyecek.`,
      screen: 'city',
    });
  }

  const spoil = expectedSpoilage(state);
  if (spoil >= 1 && !coolerRunning(state)) {
    alerts.push({
      id: 'spoil',
      tone: 'info',
      text: `Bu gece yaklaşık ${Math.round(spoil)} yiyecek bozulabilir; erzak dolabı bozulmayı yavaşlatır.`,
      screen: 'workshop',
    });
  }

  const daysToWinter = state.winterStart - state.day;
  const hasHeater = (state.structures.heater ?? 0) > 0;
  const room = roomClimate(state);
  if (crew.length > 0 && (room.band === 'veryCold' || room.band === 'freezing' || (room.band === 'cold' && winter))) {
    alerts.push({
      id: 'cold',
      tone: room.band === 'cold' ? 'warn' : 'bad',
      text: !hasHeater
        ? `Bu gece bodrum ${formatTemp(room.temp)} olacak ve soba yok; soğuk herkesi hasta ediyor.`
        : room.mode === 'off'
          ? `Soba kapalı; bodrum ${formatTemp(room.temp)} olacak.`
          : room.short
            ? `Yakıt yetmiyor: bodrum ancak ${formatTemp(room.temp)} olacak (${TEMP_BAND_LABELS[room.band].toLocaleLowerCase('tr')}).`
            : `Bodrum ${formatTemp(room.temp)} olacak; sobayı "Sıcak" ayara alabilirsin.`,
      screen: 'shelter',
    });
  } else if (!winter && daysToWinter > 0 && daysToWinter <= 5 && !hasHeater) {
    alerts.push({
      id: 'cold',
      tone: 'warn',
      text: `Kışa ${daysToWinter} gün var ve soba yok.`,
      screen: 'workshop',
    });
  }

  const closed = closedRoads(state);
  if (closed.length > 0) {
    alerts.push({
      id: 'snow-roads',
      tone: 'info',
      text: `Kar ${snowDepth(state, state.day)} cm: ${closed.map((e) => e.name).join(', ')} kapalı.`,
      screen: 'city',
    });
  }
  const outsideNow = crew.filter((c) => c.orders.night.kind === 'scavenge' && c.equipment.armor !== 'warmCoat');
  if (outsideNow.length > 0 && roomClimate(state).outdoor < CLIMATE.exposure.below) {
    alerts.push({
      id: 'frostbite',
      tone: 'warn',
      text: `Dışarısı ${formatTemp(roomClimate(state).outdoor)}: paltosuz çıkan ${outsideNow.map((c) => c.name).join(', ')} donabilir.`,
      screen: 'shelter',
    });
  }

  // Gece sertleştikçe: önerilen silah ya da zırh olmadan dışarı çıkanlar
  const threat = nightThreat(state.day);
  if (threat.level >= 3) {
    const underGeared = crew.filter((c) => {
      if (c.orders.night.kind !== 'scavenge') return false;
      const g = gearReadiness(state.day, c, c.orders.night.weapon);
      return !g.weaponOk || !g.armorOk;
    });
    if (underGeared.length > 0) {
      alerts.push({
        id: 'night-gear',
        tone: 'warn',
        text: `Gece ${threat.name.toLocaleLowerCase('tr')}: ${underGeared.map((c) => c.name.split(' ')[0]).join(', ')} önerilen silah ya da zırh olmadan çıkıyor.`,
        screen: 'city',
      });
    }
  }

  const dying = crew.filter((c) => c.health < 25);
  if (dying.length > 0) {
    alerts.push({
      id: 'health',
      tone: 'bad',
      text: `${dying.map((c) => c.name.split(' ')[0]).join(', ')} ölümün eşiğinde.`,
      screen: 'shelter',
    });
  }

  // Yatak yetmiyorsa: yerde yatan az dinlenir. Yaralı ya da hasta biri yerde yatacaksa daha önemli.
  const spots = assignSleepSpots(state.characters, state.structures);
  const onFloor = crew.filter((c) => spots[c.id] === 'floor');
  if (onFloor.length > 0) {
    const frail = onFloor.some((c) => c.wound > 0 || c.illness > 0 || c.health < 50);
    alerts.push({
      id: 'beds',
      tone: frail ? 'warn' : 'info',
      text: `Yatak yetmiyor: ${onFloor.map((c) => c.name.replace(/^Dr\. /, '').split(' ')[0]).join(', ')} bu gece yerde yatacak.`,
      screen: 'workshop',
    });
  }

  if (crew.length > 0 && defense.guardCount + defense.sleeperCount === 0) {
    alerts.push({ id: 'empty', tone: 'warn', text: 'Bu gece sığınakta kimse kalmıyor.', screen: 'shelter' });
  } else if (state.day > RAID_GRACE_DAYS && defense.raidChancePct >= 25 && defense.repelSuccessPct < 50) {
    alerts.push({
      id: 'raid',
      tone: 'warn',
      text: `Baskın riski %${defense.raidChancePct}, savunma zayıf.`,
      screen: 'shelter',
    });
  }

  // Yaşayan şehir: mahalleye saldırı ve süresi dolan istekler
  const homeOff = (state.offensives ?? []).find((o) => o.target === HOME_DISTRICT);
  if (homeOff) {
    const wait = homeOff.startDay - state.day;
    alerts.push({
      id: 'front',
      tone: wait <= 0 ? 'bad' : 'warn',
      text:
        wait <= 0
          ? `${INITIAL_FACTIONS[homeOff.attacker].name} mahallene saldırıyor (hakimiyet ${state.districts[HOME_DISTRICT].hold}).`
          : `${INITIAL_FACTIONS[homeOff.attacker].name} mahallene saldırmaya hazırlanıyor.`,
      screen: 'city',
    });
  }
  const urgent = (state.factionRequests ?? []).filter((r) => r.dueDay - state.day <= 1);
  if (urgent.length > 0) {
    const r = urgent[0]!;
    alerts.push({
      id: 'request',
      tone: 'info',
      text: `${INITIAL_FACTIONS[r.faction].name} yanıt bekliyor: ${r.title}${urgent.length > 1 ? ` (+${urgent.length - 1})` : ''}.`,
      screen: 'city',
    });
  }

  // Bölge kontrolü: ev mahallesi kimin elinde, sınırda tehlike var mı?
  const home = state.districts?.[HOME_DISTRICT];
  if (home?.controller) {
    const att = factionAttitude(state, home.controller);
    alerts.push({
      id: 'territory',
      tone: att === 'hostile' ? 'bad' : att === 'friendly' ? 'info' : 'warn',
      text: `Mahallen ${INITIAL_FACTIONS[home.controller].name} elinde.`,
      screen: 'city',
    });
  } else if (home) {
    const threat = neighbors(HOME_DISTRICT)
      .map((id) => state.districts[id])
      .find((d) => d.controller === 'gang' && factionAttitude(state, 'gang') !== 'friendly');
    if (threat && home.hold < 40) {
      alerts.push({
        id: 'territory',
        tone: 'warn',
        text: `Çete ${DISTRICTS[threat.id].name}'da; mahallen zayıf (${home.hold}).`,
        screen: 'city',
      });
    }
  }

  return alerts.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
}
