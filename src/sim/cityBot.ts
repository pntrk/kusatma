/**
 * Botlu şehirde bilgisayarın yönettiği sığınaklar. Gündüz ve gece emirlerini insan oyuncuyla aynı
 * kurallarla (applyAction) verir: doktrin seçip yükseltir, mahallelerde devriye gezerek bölge
 * hakimiyeti kurar, müttefiklerine savunma desteği yollar, rakiplerine baskın veya sabotaj düzenler.
 */
import { DOCTRINE_COSTS, PVP_RAID, RAID_GRACE_DAYS, WEAPONS, WEAPON_IDS } from '../rules/content';
import {
  activeCharacters,
  applyAction,
  attackScore,
  count,
  isBroken,
  raidOdds,
  type GameState,
  type NightStance,
  type ShelterDoctrineId,
  type WeaponChoice,
} from '../rules';
import type { Rng } from '../rules/rng';
import { planDay } from './bot';
import { rankTargets } from '../plan';

export interface BotPersona {
  /** 0..1: baskın fırsatını kollama isteği. */
  aggression: number;
  /** Baskına çıkmak için gereken en düşük tahmini kazanma yüzdesi. */
  minOdds: number;
  /** Bu botun tercih ettiği sığınak doktrini. */
  preferredDoctrine: ShelterDoctrineId;
}

export const BOT_PERSONAS: Record<string, BotPersona> = {
  calm: { aggression: 0.14, minOdds: 36, preferredDoctrine: 'engineering' },
  normal: { aggression: 0.34, minOdds: 28, preferredDoctrine: 'trade' },
  shadow: { aggression: 0.46, minOdds: 26, preferredDoctrine: 'shadow' },
  raider: { aggression: 0.65, minOdds: 22, preferredDoctrine: 'military' },
};

function bestWeapon(state: GameState): WeaponChoice {
  for (const w of WEAPON_IDS) {
    if (count(state.inventory, w) === 0) continue;
    const ammo = WEAPONS[w].ammo;
    if (!ammo || count(state.inventory, ammo) > 0) return w;
  }
  return 'none';
}

function planDoctrine(state: GameState, persona: BotPersona): GameState {
  let next = state;
  if (!next.doctrine) {
    const res = applyAction(next, { type: 'setDoctrine', doctrine: persona.preferredDoctrine });
    if (res.ok) next = res.state;
  }
  const curLevel = next.doctrineLevel ?? 1;
  if (next.doctrine && curLevel < 3) {
    const nextLvl = (curLevel + 1) as 2 | 3;
    if (next.xp >= DOCTRINE_COSTS.upgrade[nextLvl]) {
      const up = applyAction(next, { type: 'upgradeDoctrine' });
      if (up.ok) next = up.state;
    }
  }
  return next;
}

/** Ortak şehirde baskın, sabotaj veya müttefik savunma desteği fırsatı varsa en dinç kişiyi yollar. */
export function planPvpRaid(state: GameState, persona: BotPersona, rng: Rng): GameState {
  const allTargets = state.sharedCity?.targets ?? [];
  // Müttefik sığınak varsa ve 3+ kişiysek %25 olasılıkla 1 kişiyi müttefik savunma desteğine yolla
  const allies = allTargets.filter((t) => t.pact === 'alliance');
  const crew = activeCharacters(state);
  if (allies.length > 0 && crew.length >= 3 && rng.chance(0.25)) {
    const fitGuard = crew.find((c) => c.fatigue < 50 && c.health >= 65 && !isBroken(c));
    if (fitGuard) {
      const ally = rng.pick(allies);
      const sup = applyAction(state, {
        type: 'setNightTask',
        charId: fitGuard.id,
        task: { kind: 'raidPlayer', targetPlayerId: ally.id, weapon: bestWeapon(state), mode: 'support' },
      });
      if (sup.ok) return sup.state;
    }
  }

  const openTargets = allTargets.filter((t) => !t.pact && t.shieldTurnsLeft === 0 && t.defenseScore !== undefined);
  const viableTargets = openTargets.filter((t) => (t.defenseScore ?? 0) >= 5.2);
  const targets = viableTargets.length > 0 ? viableTargets : openTargets;
  if (targets.length === 0 || state.day <= RAID_GRACE_DAYS || !rng.chance(persona.aggression)) return state;
  if (crew.length < 2) return state;
  // Susuzluk veya ağır yara krizindeyken baskın yerine hayatta kalmaya odaklan.
  if (count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater') < crew.length) return state;
  const fit = crew
    .filter((c) => c.fatigue < 60 && c.health >= 55 && !isBroken(c))
    .sort((a, b) => attackScore(state, b, bestWeapon(state)) - attackScore(state, a, bestWeapon(state)));
  const raider = fit[0];
  if (!raider) return state;
  const kit = count(state.inventory, 'molotov') > 0 ? { molotov: 1 } : undefined;
  const res = applyAction(state, {
    type: 'setNightTask',
    charId: raider.id,
    task: { kind: 'raidPlayer', targetPlayerId: targets[0]!.id, weapon: bestWeapon(state), ...(kit ? { kit } : {}) },
  });
  if (!res.ok) return state;
  const singleAtk = attackScore(res.state, res.state.characters.find((c) => c.id === raider.id)!);
  const canPair = crew.length >= 4 && fit.length >= 2 && persona.aggression >= 0.5;
  const pairAtk = canPair ? singleAtk + attackScore(res.state, fit[1]!, bestWeapon(res.state)) : singleAtk;

  let best: { id: string; odds: number; usePair: boolean } | null = null;
  for (const t of targets) {
    const odds1 = raidOdds(singleAtk, t.defenseScore!, PVP_RAID.homeAdvantage);
    if (odds1 >= persona.minOdds && (!best || odds1 > best.odds)) {
      best = { id: t.id, odds: odds1, usePair: false };
    } else if (canPair) {
      const odds2 = raidOdds(pairAtk, t.defenseScore!, PVP_RAID.homeAdvantage);
      if (odds2 >= persona.minOdds && (!best || odds2 > best.odds)) {
        best = { id: t.id, odds: odds2, usePair: true };
      }
    }
  }

  if (!best) {
    // Doğrudan baskın şansı düşükse sabotaj veya istihbarat gözetlemesi ile hedefi zayıflatır
    const weakest = [...targets].sort((a, b) => (a.defenseScore ?? 99) - (b.defenseScore ?? 99))[0]!;
    const sabMode = state.doctrine === 'shadow' || rng.chance(0.6) ? 'sabotage' : 'scout';
    const sabTarget = rng.pick(['power', 'traps', 'barricade'] as const);
    const sab = applyAction(state, {
      type: 'setNightTask',
      charId: raider.id,
      task: {
        kind: 'raidPlayer',
        targetPlayerId: weakest.id,
        weapon: bestWeapon(state),
        mode: sabMode,
        ...(sabMode === 'sabotage' ? { sabotageTarget: sabTarget } : {}),
      },
    });
    if (!sab.ok) return state;
    let next = sab.state;
    const home = activeCharacters(next).filter((c) => c.orders.night.kind === 'sleep' || c.orders.night.kind === 'guard');
    if (home.length > 0 && !home.some((c) => c.orders.night.kind === 'guard')) {
      const g = applyAction(next, { type: 'setNightTask', charId: home[0]!.id, task: { kind: 'guard' } });
      if (g.ok) next = g.state;
    }
    return next;
  }

  const fin = applyAction(state, {
    type: 'setNightTask',
    charId: raider.id,
    task: { kind: 'raidPlayer', targetPlayerId: best.id, weapon: bestWeapon(state), ...(kit ? { kit } : {}) },
  });
  if (!fin.ok) return state;
  let next = fin.state;
  if (best.usePair && fit[1]) {
    const second = applyAction(next, {
      type: 'setNightTask',
      charId: fit[1].id,
      task: { kind: 'raidPlayer', targetPlayerId: best.id, weapon: bestWeapon(next) },
    });
    if (second.ok) next = second.state;
  }
  // Kimse evde nöbet tutmuyorsa kalanlardan biri nöbete geçer.
  const home = activeCharacters(next).filter((c) => c.orders.night.kind === 'sleep' || c.orders.night.kind === 'guard');
  if (home.length > 0 && !home.some((c) => c.orders.night.kind === 'guard')) {
    const g = applyAction(next, { type: 'setNightTask', charId: home[0]!.id, task: { kind: 'guard' } });
    if (g.ok) next = g.state;
  }
  return next;
}

/**
 * Ortak şehirde herkes aynı "en iyi" rafa koşarsa raf paylaşılır, kimse doymaz. Bot da bir insan gibi
 * yarı olasılıkla en iyi üç hedeften birine yönelir ve bazen bölge hakimiyeti için devriye (`patrol`) gezer.
 */
function spreadSearches(state: GameState, rng: Rng): GameState {
  let next = state;
  for (const c of activeCharacters(state)) {
    const t = c.orders.night;
    if (t.kind !== 'scavenge' || (t.mission ?? 'search') !== 'search') continue;
    const top = rankTargets(next, c).filter((o) => o.score > 0).slice(0, 3);
    const locId = top.length > 0 && rng.chance(0.5) ? rng.pick(top).id : t.locationId;
    const usePatrol = c.fatigue < 35 && c.health >= 70 && rng.chance(0.22);
    const res = applyAction(next, {
      type: 'setNightTask',
      charId: c.id,
      task: { ...t, locationId: locId, mission: usePatrol ? 'patrol' : 'search' },
    });
    if (res.ok) next = res.state;
  }
  return next;
}

/**
 * Gece duruşu: son günlerde soyulduysa nöbet uyanık; saldırgan bot bazen pusu kurar; deposu dolu
 * ve kalabalık değilse malları saklar. İnsan gibi her gece değiştirmez, çoğu zaman eskisini sürdürür.
 */
export function planStance(state: GameState, persona: BotPersona, rng: Rng): GameState {
  if (state.day <= RAID_GRACE_DAYS) return state;
  if (rng.chance(0.6) && state.nightStance) return state;
  const recent = state.reports.slice(0, 3).flatMap((r) => r.entries);
  const hit = recent.some((e) => e.tag === 'defense' && e.tone === 'bad');
  const crew = activeCharacters(state).length;
  const stock = Object.values(state.inventory).reduce((a, q) => a + (q ?? 0), 0);
  let stance: NightStance = 'none';
  if (hit) stance = persona.aggression >= 0.5 && rng.chance(0.5) ? 'ambush' : 'watch';
  else if (persona.aggression >= 0.5 && rng.chance(0.2)) stance = 'ambush';
  else if (stock >= 45 && crew <= 2 && rng.chance(0.5)) stance = 'hide';
  else if (stock >= 45 && rng.chance(0.35)) stance = 'watch';
  const res = applyAction(state, { type: 'setNightStance', stance });
  return res.ok ? res.state : state;
}

/**
 * Ortak şehirde ev boş kalırsa baskın neredeyse kesin başarılı olur (ölçüm: savunma <1 iken %95).
 * İnsan oyuncu gibi bot da kalkanı bittikten sonra en yorgun kişiyi evde nöbete bırakır.
 */
export function keepGuard(state: GameState): GameState {
  if (state.day <= RAID_GRACE_DAYS) return state;
  const crew = activeCharacters(state);
  if (crew.length < 2 || crew.some((c) => c.orders.night.kind === 'guard')) return state;
  const candidate = [...crew]
    .filter((c) => c.orders.night.kind !== 'raidPlayer' && !isBroken(c))
    .sort((a, b) => a.fatigue - b.fatigue)[0] ?? [...crew].filter((c) => c.orders.night.kind !== 'raidPlayer')[0];
  if (!candidate) return state;
  let next = state;
  const w = bestWeapon(next);
  if (w !== 'none' && candidate.equipment.weapon === 'none') {
    const eq = applyAction(next, { type: 'setEquipment', charId: candidate.id, slot: 'weapon', value: w });
    if (eq.ok) next = eq.state;
  }
  const res = applyAction(next, { type: 'setNightTask', charId: candidate.id, task: { kind: 'guard' } });
  return res.ok ? res.state : state;
}

/** Bir botun bu turki bütün emirleri. */
export function planCityBot(state: GameState, persona: BotPersona, rng: Rng): GameState {
  const withDoc = planDoctrine(state, persona);
  return planStance(keepGuard(planPvpRaid(spreadSearches(planDay(withDoc), rng), persona, rng)), persona, rng);
}
