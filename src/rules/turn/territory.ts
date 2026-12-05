import { DISTRICTS, DISTRICT_IDS, HOME_DISTRICT, TERRITORY } from '../content';
import { factionName, neighbors } from '../territory';
import type { DistrictId, FactionId } from '../types';
import type { TurnContext } from './context';

/** 7b. Fraksiyonların bölge mücadelesi: hakimiyet yenilenir, saldırgan fraksiyonlar sınır mahallelere yüklenir. */
export function territoryPhase(ctx: TurnContext): void {
  const { rng, day, entries, districts } = ctx;

  for (const id of DISTRICT_IDS) {
    const d = districts[id];
    if (d.hold < TERRITORY.maxHold) d.hold = Math.min(TERRITORY.maxHold, d.hold + TERRITORY.holdRegen);
  }

  if (day < TERRITORY.pushStartDay || !rng.chance(TERRITORY.pushChance)) return;

  const factionIds = Object.keys(TERRITORY.aggression) as FactionId[];
  const attackers = factionIds.filter(
    (f) => TERRITORY.aggression[f] > 0 && DISTRICT_IDS.some((id) => districts[id].controller === f),
  );
  if (attackers.length === 0) return;
  const total = attackers.reduce((s, f) => s + TERRITORY.aggression[f], 0);
  let roll = rng.next() * total;
  let attacker = attackers[attackers.length - 1]!;
  for (const f of attackers) {
    roll -= TERRITORY.aggression[f];
    if (roll < 0) {
      attacker = f;
      break;
    }
  }

  const targets = new Set<DistrictId>();
  for (const id of DISTRICT_IDS) {
    if (districts[id].controller !== attacker) continue;
    for (const n of neighbors(id)) {
      if (districts[n].controller !== attacker) targets.add(n);
    }
  }
  if (targets.size === 0) return;

  // En zayıf sınır mahalleye yüklenir
  const sorted = [...targets].sort((a, b) => districts[a].hold - districts[b].hold);
  const weakest = sorted.filter((id) => districts[id].hold === districts[sorted[0]!].hold);
  const targetId = rng.pick(weakest);
  const target = districts[targetId];
  const dmg = rng.int(TERRITORY.pushDamage[0], TERRITORY.pushDamage[1]);
  const defender = target.controller;
  target.hold -= dmg;

  const name = DISTRICTS[targetId].name;
  if (target.hold <= 0) {
    target.controller = attacker;
    target.hold = TERRITORY.captureHold;
    if (targetId === HOME_DISTRICT) {
      entries.push({
        tone: 'bad',
        text: `${factionName(attacker)} ${name} mahallesini ele geçirdi. Sığınağın artık onların bölgesinde.`,
      });
    } else if (target.fog !== 'hidden') {
      entries.push({
        tone: 'event',
        text: `Şehir Haberi: ${factionName(attacker)}, ${name} bölgesini ${factionName(defender)} elinden aldı.`,
      });
    } else {
      entries.push({ tone: 'event', text: 'Sisli doğu mahallelerinden bütün gece silah sesleri geldi; birileri el değiştirdi.' });
    }
  } else if (target.fog !== 'hidden') {
    entries.push({
      tone: 'neutral',
      text: `${factionName(attacker)}, ${name} sınırında çatıştı. ${factionName(defender)} hakimiyeti zayıfladı (${target.hold}).`,
    });
  }
}
