import { POWER } from '../content';
import { count, dailyPowerBalance, isPowerSwitchOn, powerCapacity } from '../helpers';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 0. Elektrik: panel, jeneratör, dinamo ve akü grubu. Üretim ancak akülerde birikir. */
export function powerPhase(ctx: TurnContext): void {
  const { prevState, entries, inv, structures, active } = ctx;

  const cap = powerCapacity({ structures });
  const pBal = dailyPowerBalance(prevState);
  if (pBal.generator) {
    removeItem(inv, 'fuel', 1);
    entries.push({ tone: 'neutral', text: 'Jeneratör 1 bidon yakıt yakıp aküleri şarj etti; egzozu koridordan dışarı verildi.' });
  }
  let powerStorage = clamp(prevState.powerStorage + pBal.net, 0, cap);
  if (cap === 0 && pBal.produced > 0) {
    entries.push({ tone: 'bad', text: 'Akü yok: üretilen elektrik birikmeden boşa gitti.' });
  }
  if (cap > 0 && powerStorage < 10 && count(inv, 'powerbank') > 0) {
    removeItem(inv, 'powerbank', 1);
    powerStorage = clamp(powerStorage + POWER.powerbankAuto, 0, cap);
    entries.push({ tone: 'neutral', text: `Akü kritik seviyeye düşünce yedek powerbank bağlandı (+${POWER.powerbankAuto} Ah).` });
  }

  const lightsSwitchOn = isPowerSwitchOn(prevState, 'nightLights');
  const blackoutTonight = powerStorage <= 0;
  const darkTonight = blackoutTonight || !lightsSwitchOn;

  if (darkTonight) {
    for (const c of active()) {
      const away = c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer';
      if (!away) {
        const drop = c.traits.includes('coward') ? POWER.darknessMoraleLoss + 2 : POWER.darknessMoraleLoss;
        c.morale = clamp(c.morale - drop);
      }
    }

    if (blackoutTonight) {
      const offlineList: string[] = [];
      if ((structures.trapAlarm ?? 0) > 0) offlineList.push('alarm ve kamera sistemi');
      if ((structures.floodlight ?? 0) > 0) offlineList.push('çevre projektörü');
      if ((structures.airPurifier ?? 0) > 0) offlineList.push('hava filtresi');
      if ((structures.cooler ?? 0) > 0) offlineList.push('erzak dolabı');
      if ((structures.radio ?? 0) > 0) offlineList.push('telsiz');
      const devicesNote =
        offlineList.length > 0 ? ` ve ${offlineList.join(', ')} devre dışı kaldı` : ' söndü';
      entries.push({
        tone: 'bad',
        text: `Akü tamamen boşaldı (0 Ah): gece iç aydınlatması${devicesNote}; karanlıkta kalan ekibin morali düştü.`,
      });
    } else {
      entries.push({
        tone: 'bad',
        text: 'Gece iç aydınlatma şalteri kapalıydı: aküden tasarruf edildi ancak zifiri karanlıkta geçen gece içeridekilerin moralini yıprattı.',
      });
    }
  }

  ctx.powerStorage = powerStorage;
}
