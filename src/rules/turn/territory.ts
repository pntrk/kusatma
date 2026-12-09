import { DISTRICTS, DISTRICT_IDS, HOME_DISTRICT, TERRITORY } from '../content';
import {
  FACTION_WAR,
  defendRequestFor,
  isOffensiveActive,
  planOffensive,
  planSupplyRequest,
} from '../factionWar';
import { clamp } from '../internal';
import { withSuffix } from '../turkish';
import { districtsOf, factionName } from '../territory';
import type { TurnContext } from './context';

/**
 * 7b. Yaşayan şehir: hakimiyet yenilenir, fraksiyonlar birkaç gün süren saldırılar planlar ve yürütür,
 * sığınaktan malzeme ve savunma desteği ister; süresi geçen istekler itibar kaybettirir.
 */
export function territoryPhase(ctx: TurnContext): void {
  const { rng, day, entries, districts, factions } = ctx;

  for (const id of DISTRICT_IDS) {
    const d = districts[id];
    if (d.hold < TERRITORY.maxHold) d.hold = Math.min(TERRITORY.maxHold, d.hold + TERRITORY.holdRegen);
  }

  // Süren saldırılar
  const keep = [];
  for (const o of ctx.offensives) {
    if (day > o.endDay) continue;
    if (!isOffensiveActive(o, day)) {
      keep.push(o);
      continue;
    }
    const target = districts[o.target];
    const visible = target.fog !== 'hidden';
    const name = DISTRICTS[o.target].name;
    const defender = target.controller;
    if (day === o.startDay && visible) {
      entries.push({
        tone: o.target === HOME_DISTRICT ? 'bad' : 'event',
        text: `Çatışma başladı: ${factionName(o.attacker)}, ${name} mahallesine yüklendi.`,
      });
    }
    const owned = districtsOf({ districts }, o.attacker).length;
    const dmg = rng.int(FACTION_WAR.dailyDamage[0], FACTION_WAR.dailyDamage[1]) + Math.round(owned * FACTION_WAR.damagePerOwned);
    target.hold -= dmg;
    if (target.hold <= 0) {
      target.controller = o.attacker;
      target.hold = TERRITORY.captureHold;
      ctx.factionRequests = ctx.factionRequests.filter((r) => r.id !== `req_def_${o.id}`);
      if (o.target === HOME_DISTRICT) {
        entries.push({
          tone: 'bad',
          text: `${factionName(o.attacker)} ${name} mahallesini ele geçirdi. Sığınağın artık onların bölgesinde.`,
        });
      } else if (visible) {
        entries.push({
          tone: 'event',
          text: `Şehir Haberi: ${factionName(o.attacker)}, ${name} bölgesini ${factionName(defender)} elinden aldı.`,
        });
      } else {
        entries.push({ tone: 'event', text: 'Sisli mahallelerden bütün gece silah sesleri geldi; birileri el değiştirdi.' });
      }
      continue;
    }
    if (day === o.endDay) {
      if (visible) {
        entries.push({
          tone: 'good',
          text: `${name} dayandı: ${factionName(o.attacker)} saldırısı püskürtüldü (hakimiyet ${target.hold}).`,
        });
      }
      continue;
    }
    if (visible) {
      entries.push({
        tone: 'neutral',
        text: `${name} cephesinde çatışma sürüyor. ${factionName(defender)} hakimiyeti ${withSuffix(target.hold, 'dat', "'")} düştü.`,
      });
    }
    keep.push(o);
  }
  ctx.offensives = keep;

  // Süresi geçen istekler
  const open = [];
  for (const r of ctx.factionRequests) {
    if (day < r.dueDay) {
      open.push(r);
      continue;
    }
    const f = factions[r.faction];
    if (f) f.reputation = clamp(f.reputation - FACTION_WAR.expiredRepLoss, -100, 100);
    entries.push({ tone: 'bad', text: `${factionName(r.faction)} isteğine yanıt vermedin: "${r.title}" (-${FACTION_WAR.expiredRepLoss} itibar).` });
  }
  ctx.factionRequests = open;

  // Yeni saldırı hazırlığı
  if (day >= FACTION_WAR.planStartDay && ctx.offensives.length < FACTION_WAR.maxOffensives && rng.chance(FACTION_WAR.planChance)) {
    const o = planOffensive(rng, day, districts, ctx.offensives);
    if (o) {
      ctx.offensives.push(o);
      const target = districts[o.target];
      if (target.fog !== 'hidden') {
        const lead = o.startDay - day;
        entries.push({
          tone: o.target === HOME_DISTRICT ? 'bad' : 'event',
          text: `Söylenti: ${factionName(o.attacker)}, ${DISTRICTS[o.target].name} mahallesine saldırı hazırlığında. ${lead === 1 ? 'Yarın' : `${lead} gün içinde`} başlaması bekleniyor.`,
        });
        if (ctx.factionRequests.length < FACTION_WAR.maxRequests + 1 && rng.chance(FACTION_WAR.defendChance)) {
          const req = defendRequestFor(o, districts, day);
          if (req) ctx.factionRequests.push(req);
        }
      }
    }
  }

  // Yeni malzeme isteği
  if (
    day >= FACTION_WAR.supplyStartDay &&
    ctx.factionRequests.filter((r) => r.kind === 'supply').length < FACTION_WAR.maxRequests - 1 &&
    rng.chance(FACTION_WAR.supplyChance)
  ) {
    const req = planSupplyRequest(rng, day, ctx.factionRequests, (f) => factions[f]?.reputation ?? 0);
    if (req) {
      ctx.factionRequests.push(req);
      entries.push({ tone: 'event', text: `${factionName(req.faction)} haber gönderdi: ${req.title}.` });
    }
  }
}
