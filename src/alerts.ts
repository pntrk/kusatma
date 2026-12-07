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
  coolerRunning,
  expectedSpoilage,
  heatNeed,
  heatStock,
  heaterSaving,
  isWinter,
  waterTainted,
  weatherOn,
  WEATHER_LABELS,
  simulateNightDefense,
  strategicResourceRates,
  type GameState,
} from '@kusatma/rules';

export type Screen = 'shelter' | 'city' | 'workshop';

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
  if (water === 0 && dirty === 0) {
    alerts.push({ id: 'water', tone: 'bad', text: 'Hiç su kalmadı.', screen: 'city' });
  } else if (water === 0 && tainted) {
    alerts.push({
      id: 'water',
      tone: 'bad',
      text: 'Su kaynakları kirlendi ve temiz su yok; kirli su iki kat hastalık yapar.',
      screen: 'workshop',
    });
  } else if (water === 0) {
    alerts.push({
      id: 'water',
      tone: 'warn',
      text: 'Temiz su bitti; kirli su hastalık yapar.',
      screen: 'workshop',
    });
  } else if (thirsty > 0 && water < crew.length) {
    alerts.push({ id: 'water', tone: 'warn', text: 'Temiz su azalıyor.', screen: 'workshop' });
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
  const wood = heatStock(state.inventory);
  const need = heatNeed(crew.length, heaterSaving(state));
  if (winter && (!hasHeater || wood < need)) {
    const half = hasHeater && wood > 0 && wood * 2 >= need;
    alerts.push({
      id: 'cold',
      tone: half ? 'warn' : 'bad',
      text: !hasHeater
        ? 'Soba yok; kış herkesi hasta ediyor.'
        : half
          ? `Yakıt az (${wood}/${need} odun değeri); soba bu gece yarım güçte yanacak.`
          : `Soba için ${need} odun değerinde yakıt gerekiyor, ${wood} var; bu gece donacaksınız.`,
      screen: 'workshop',
    });
  } else if (!winter && daysToWinter > 0 && daysToWinter <= 5 && !hasHeater) {
    alerts.push({
      id: 'cold',
      tone: 'warn',
      text: `Kışa ${daysToWinter} gün var ve soba yok.`,
      screen: 'workshop',
    });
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
