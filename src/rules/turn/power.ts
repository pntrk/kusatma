import { count, dailyPowerBalance } from '../helpers';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 0. Elektrik şebekesi, jeneratör ve powerbank. */
export function powerPhase(ctx: TurnContext): void {
  const { prevState, entries, inv, structures } = ctx;

  // 0. ELEKTRİK ŞEBEKESİ VE JENERATÖR HESABI
  const pBal = dailyPowerBalance(prevState);
  if ((structures.generator ?? 0) > 0 && count(inv, 'fuel') > 0) {
    removeItem(inv, 'fuel', 1);
    entries.push({ tone: 'neutral', text: 'Jeneratör 1 birim yakıt yakarak sığınak akülerini şarj etti.' });
  }
  let powerStorage = clamp(prevState.powerStorage + pBal.net, 0, prevState.maxPowerStorage);
  if (powerStorage < 10 && count(inv, 'powerbank') > 0) {
    removeItem(inv, 'powerbank', 1);
    powerStorage = clamp(powerStorage + 30, 0, prevState.maxPowerStorage);
    entries.push({ tone: 'neutral', text: 'Akü kritik seviyeye düşünce yedek Powerbank devreye alındı (+30 kWh).' });
  }

  ctx.powerStorage = powerStorage;
}
