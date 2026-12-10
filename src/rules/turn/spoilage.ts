import { ITEMS } from '../content';
import { count } from '../helpers';
import { removeItem } from '../internal';
import { PERISHABLES, coolerRunning, spoilChance } from '../scarcity';
import type { ItemId } from '../types';
import { CHORES } from '../chores';
import type { TurnContext } from './context';

/** 3b. Bozulan yiyecek: pişmiş yemek, çiğ yiyecek ve sebze geceleri bozulabilir. */
export function spoilagePhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, structures } = ctx;
  const view = {
    structures,
    powerStorage: ctx.powerStorage,
    powerSwitches: prevState.powerSwitches,
    day,
    winterStart: prevState.winterStart,
    winterEnd: prevState.winterEnd,
  };
  const lost: [ItemId, number][] = [];
  for (const id of PERISHABLES) {
    const have = count(inv, id);
    const p = spoilChance(id, view) * (ctx.choresDone.includes('pantry') ? CHORES.pantry.spoilMult : 1);
    if (have === 0 || p === 0) continue;
    let n = 0;
    for (let i = 0; i < have; i++) if (rng.chance(p)) n++;
    if (n > 0) {
      removeItem(inv, id, n);
      lost.push([id, n]);
    }
  }
  if (lost.length === 0) return;
  const text = lost.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ');
  entries.push({
    tone: 'bad',
    text: coolerRunning(view)
      ? `Erzak dolabına rağmen bozulan yiyecekler atıldı: ${text}.`
      : `Bodrumun rutubetinde yiyecekler bozuldu: ${text}. Erzak dolabı bunu yavaşlatır.`,
  });
}
