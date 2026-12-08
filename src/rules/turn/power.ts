import { POWER } from '../content';
import { count, dailyPowerBalance, powerCapacity } from '../helpers';
import { clamp, removeItem } from '../internal';
import type { TurnContext } from './context';

/** 0. Elektrik: panel, jeneratör, dinamo ve akü grubu. Üretim ancak akülerde birikir. */
export function powerPhase(ctx: TurnContext): void {
  const { prevState, entries, inv, structures } = ctx;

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

  ctx.powerStorage = powerStorage;
}
