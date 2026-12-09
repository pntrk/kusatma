import { POWER } from '../content';
import { count, dailyPowerBalance, isPowerSwitchOn, powerCapacity } from '../helpers';
import { clamp, removeItem } from '../internal';
import { isOutTonight, type TurnContext } from './context';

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

  ctx.deviceOnline = Object.fromEntries(
    Object.values(pBal.devices).map((d) => [d.id, d.online]),
  ) as TurnContext['deviceOnline'];
  const lightsSwitchOn = isPowerSwitchOn(prevState, 'nightLights');
  // Şalter açık ama dağıtımda pay kalmadıysa akü bitmiş demektir.
  const blackoutTonight = lightsSwitchOn && !ctx.deviceOnline.nightLights;
  const darkTonight = !ctx.deviceOnline.nightLights;

  if (darkTonight) {
    for (const c of active()) {
      if (!isOutTonight(ctx, c)) {
        const drop = c.traits.includes('coward') ? POWER.darknessMoraleLoss + 2 : POWER.darknessMoraleLoss;
        c.morale = clamp(c.morale - drop);
      }
    }

    if (blackoutTonight) {
      const names: Record<string, string> = {
        trapAlarm: 'alarm ve kamera sistemi',
        floodlight: 'çevre projektörü',
        airPurifier: 'hava filtresi',
        cooler: 'erzak dolabı',
        radio: 'telsiz',
      };
      const offlineList = Object.values(pBal.devices)
        .filter((d) => d.id !== 'nightLights' && d.builtCount > 0 && d.switchOn && !d.online)
        .map((d) => names[d.id]!);
      const devicesNote = offlineList.length > 0 ? ` Ayrıca devre dışı kalanlar: ${offlineList.join(', ')}.` : '';
      entries.push({
        tone: 'bad',
        text: `Akü tamamen boşaldı: gece iç aydınlatması söndü, karanlıkta kalan ekibin morali düştü.${devicesNote}`,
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
