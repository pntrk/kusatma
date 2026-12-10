/**
 * Botlu şehirde bilgisayarın yönettiği sığınaklar. Gündüz ve gece emirlerini insan oyuncuyla aynı
 * kurallarla (applyAction) verir; tek ek, ortak şehirdeki öbür sığınaklara baskın kararıdır:
 * saldırı puanı hedefin savunma puanını ev avantajıyla birlikte yeterince geçiyorsa en dinç kişisini
 * yollar. Hiçbir şeyi yoktan var etmez.
 */
import { PVP_RAID, RAID_GRACE_DAYS, WEAPONS, WEAPON_IDS } from '../rules/content';
import { activeCharacters, applyAction, count, isBroken, raidOdds, attackScore, type GameState, type WeaponChoice } from '../rules';
import type { Rng } from '../rules/rng';
import { planDay } from './bot';
import { rankTargets } from '../plan';

export interface BotPersona {
  /** 0..1: baskın fırsatını kollama isteği. */
  aggression: number;
  /** Baskına çıkmak için gereken en düşük tahmini kazanma yüzdesi. */
  minOdds: number;
}

export const BOT_PERSONAS: Record<string, BotPersona> = {
  calm: { aggression: 0.15, minOdds: 70 },
  normal: { aggression: 0.35, minOdds: 60 },
  raider: { aggression: 0.6, minOdds: 52 },
};

function bestWeapon(state: GameState): WeaponChoice {
  for (const w of WEAPON_IDS) {
    if (count(state.inventory, w) === 0) continue;
    const ammo = WEAPONS[w].ammo;
    if (!ammo || count(state.inventory, ammo) > 0) return w;
  }
  return 'none';
}

/** Ortak şehirde bir baskın fırsatı varsa en dinç kişiyi o sığınağa yollar. */
export function planPvpRaid(state: GameState, persona: BotPersona, rng: Rng): GameState {
  const targets = (state.sharedCity?.targets ?? []).filter((t) => !t.pact && t.shieldTurnsLeft === 0 && t.defenseScore !== undefined);
  if (targets.length === 0 || state.day <= RAID_GRACE_DAYS || !rng.chance(persona.aggression)) return state;
  const crew = activeCharacters(state);
  if (crew.length < 2) return state;
  const fit = crew
    .filter((c) => c.fatigue < 55 && c.health >= 60 && !isBroken(c))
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
  const atk = attackScore(res.state, res.state.characters.find((c) => c.id === raider.id)!);
  let best: { id: string; odds: number } | null = null;
  for (const t of targets) {
    const odds = raidOdds(atk, t.defenseScore!, PVP_RAID.homeAdvantage);
    if (odds >= persona.minOdds && (!best || odds > best.odds)) best = { id: t.id, odds };
  }
  if (!best) return state;
  const fin = applyAction(state, {
    type: 'setNightTask',
    charId: raider.id,
    task: { kind: 'raidPlayer', targetPlayerId: best.id, weapon: bestWeapon(state), ...(kit ? { kit } : {}) },
  });
  if (!fin.ok) return state;
  // Kimse evde nöbet tutmuyorsa kalanlardan biri nöbete geçer.
  let next = fin.state;
  const home = activeCharacters(next).filter((c) => c.orders.night.kind === 'sleep' || c.orders.night.kind === 'guard');
  if (home.length > 0 && !home.some((c) => c.orders.night.kind === 'guard')) {
    const g = applyAction(next, { type: 'setNightTask', charId: home[0]!.id, task: { kind: 'guard' } });
    if (g.ok) next = g.state;
  }
  return next;
}

/**
 * Ortak şehirde herkes aynı "en iyi" rafa koşarsa raf paylaşılır, kimse doymaz. Bot da bir insan gibi
 * yarı olasılıkla en iyi üç hedeften birine yönelir.
 */
function spreadSearches(state: GameState, rng: Rng): GameState {
  let next = state;
  for (const c of activeCharacters(state)) {
    const t = c.orders.night;
    if (t.kind !== 'scavenge' || (t.mission ?? 'search') !== 'search' || !rng.chance(0.5)) continue;
    const top = rankTargets(next, c).filter((o) => o.score > 0).slice(0, 3);
    if (top.length === 0) continue;
    const res = applyAction(next, { type: 'setNightTask', charId: c.id, task: { ...t, locationId: rng.pick(top).id } });
    if (res.ok) next = res.state;
  }
  return next;
}

/** Bir botun bu turki bütün emirleri. */
export function planCityBot(state: GameState, persona: BotPersona, rng: Rng): GameState {
  return planPvpRaid(spreadSearches(planDay(state), rng), persona, rng);
}
