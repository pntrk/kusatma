// Görünür risk: gece seferinin ve eve baskının olasılıkları.
// Arayüz bu sayıları olduğu gibi gösterir; motor aynı sayılarla zar atar.
import { DIFFICULTY, LOCATIONS, PEOPLE, bondKey, threatOf, HOME_DISTRICT } from './content';
import type { GameState, NightPlan, Person, Resource, Stock } from './types';
import { RESOURCES } from './types';

export interface TripOdds {
  ok: number;
  wounded: number;
  caught: number;
  /** Etkin risk puanı (açıklama için). */
  risk: number;
  carry: number;
  /** Oyuncunun bildiğine göre beklenen ganimet (tam başarıda). */
  expected: Stock;
  /** Riski oluşturan kalemler: arayüzde "neden?" listesi. */
  factors: { label: string; value: number }[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const round2 = (v: number) => Math.round(v * 100) / 100;

export function teamOf(s: GameState, plan: NightPlan): Person[] {
  return plan.team
    .map((id) => s.people.find((p) => p.id === id))
    .filter((p): p is Person => !!p && p.status === 'ok' && p.injury < 2);
}

export function teamBond(s: GameState, team: Person[]): number {
  if (team.length < 2) return 0;
  return s.bonds[bondKey(team[0]!.id, team[1]!.id)] ?? 0;
}

/** Ganimeti taşıma kapasitesine göre paylaştırır: önce odak kaynağı, sonra en boldan. */
export function takeLoot(pool: Stock, carry: number, focus: Resource | null): Stock {
  const out: Stock = { food: 0, water: 0, fuel: 0, meds: 0, parts: 0 };
  let left = carry;
  if (focus) {
    const t = Math.min(pool[focus], left);
    out[focus] += t;
    left -= t;
  }
  while (left > 0.001) {
    const avail = RESOURCES.filter((r) => pool[r] - out[r] > 0.001);
    if (!avail.length) break;
    const total = avail.reduce((a, r) => a + (pool[r] - out[r]), 0);
    const share = Math.min(left, total);
    for (const r of avail) out[r] += ((pool[r] - out[r]) / total) * share;
    left -= share;
  }
  for (const r of RESOURCES) out[r] = round2(out[r]);
  return out;
}

export function tripOdds(s: GameState, plan: NightPlan): TripOdds | null {
  const team = teamOf(s, plan);
  if (!team.length || !plan.target) return null;
  const quiet = plan.approach === 'quiet';
  const factors: { label: string; value: number }[] = [];
  const diff = DIFFICULTY[s.difficulty];
  const threat = threatOf(s.day);
  const scav = team.reduce((a, p) => a + p.skills.scav, 0);
  const fight = team.reduce((a, p) => a + p.skills.fight, 0);
  const carry = team.length * (quiet ? 3 : 5) + Math.min(s.gear.tools, team.length) * 2;

  if (plan.target.kind === 'shelter') {
    const tid = plan.target.id;
    const n = s.neighbors.find((x) => x.id === tid);
    if (!n || !n.alive) return null;
    // "Silah evde kalır" kuralında baskına silahsız gidilir.
    const guns = s.laws.arms === 'armsAtHome' ? 0 : Math.min(s.gear.weapons, team.length);
    const power = fight * 1.2 + team.length + guns * 1.5 + (quiet ? 0 : 0.5);
    const defense = n.people * 0.9 + 1 + threat * 0.3;
    const win = clamp(0.3 + 0.12 * (power - defense), 0.05, 0.85);
    const lose = round2(1 - round2(win));
    factors.push({ label: 'Ekibin gücü', value: round2(power) }, { label: `${n.name} savunması`, value: round2(defense) });
    const expected = takeLoot({ food: n.food * 0.6, water: 0, fuel: 0, meds: 0, parts: n.parts * 0.6 }, carry, plan.focus);
    return { ok: round2(1 - lose), wounded: round2(lose - round2(lose * 0.3)), caught: round2(lose * 0.3), risk: round2(defense - power), carry, expected, factors };
  }

  const loc = LOCATIONS[plan.target.id];
  const ls = s.locations[plan.target.id];
  const noise = Math.floor(s.noise[loc.district] / 3);
  let risk = loc.danger + diff.danger + threat + noise;
  factors.push({ label: `${loc.name} tehlikesi`, value: loc.danger });
  if (threat) factors.push({ label: 'Gecenin tehdidi', value: threat });
  if (noise) factors.push({ label: 'Bölgedeki iz', value: noise });
  if (diff.danger) factors.push({ label: 'Zorluk', value: diff.danger });
  const stealth = scav * 0.5;
  risk -= stealth;
  factors.push({ label: 'Yağma becerisi', value: -round2(stealth) });
  if (quiet) {
    risk -= 1;
    factors.push({ label: 'Sessiz giriş', value: -1 });
  } else if (!team.some((p) => PEOPLE[p.id].perk === 'runner')) {
    risk += 1;
    factors.push({ label: 'Hızlı giriş', value: 1 });
  }
  if (team.length === 2) {
    risk -= 0.5;
    factors.push({ label: 'İki kişi', value: -0.5 });
  }
  const bond = teamBond(s, team);
  if (bond) {
    risk -= bond * 0.5;
    factors.push({ label: bond > 0 ? 'Birbirine güveniyorlar' : 'Aralarında gerilim var', value: -bond * 0.5 });
  }
  if (loc.controller) {
    const rep = s.rep[loc.controller];
    const mod = rep >= 2 ? -1 : rep <= -2 ? 1 : 0;
    if (mod) {
      risk += mod;
      factors.push({ label: mod < 0 ? 'Bölgeyi tutanlar sizi tanıyor' : 'Bölgeyi tutanlar size düşman', value: mod });
    }
  }
  if (team.some((p) => p.tired)) {
    risk += 0.5;
    factors.push({ label: 'Yorgun biri var', value: 0.5 });
  }
  if (team.some((p) => p.injury === 1)) {
    risk += 0.5;
    factors.push({ label: 'Yaralı biri var', value: 0.5 });
  }
  const r = Math.max(0, risk);
  const caught = clamp(0.03 + 0.05 * r, 0.02, 0.45);
  const armed = s.laws.arms === 'armedTrips' ? Math.min(s.gear.weapons, team.length) * 0.04 : 0;
  const wounded = clamp(0.08 + 0.07 * r - 0.03 * fight - armed, 0.04, 0.55);
  const c2 = round2(caught);
  const w2 = round2(wounded);
  const known = ls.knownDay >= 0 ? ls.knownPool : scaleStock(loc.pool, 0.6);
  return { ok: round2(1 - c2 - w2), wounded: w2, caught: c2, risk: round2(risk), carry, expected: takeLoot(known, carry, plan.focus), factors };
}

export function scaleStock(st: Stock, k: number): Stock {
  const out = { ...st };
  for (const r of RESOURCES) out[r] = round2(out[r] * k);
  return out;
}

export interface RaidOdds {
  chance: number;
  defense: number;
  /** Ortalama saldırı gücü. */
  attack: number;
  factors: { label: string; value: number }[];
}

export function hostileNeighbor(s: GameState) {
  return s.neighbors.find((n) => n.alive && n.attitude <= -2 && n.food < n.people * 1.5);
}

/** Eve baskın saatinde (04:30) hâlâ dışarıda olan gece ekibi. Hızlı girişte ekip 01:15'te dönmüş olur. */
export function awayAtRaid(s: GameState): Person[] {
  if (!s.night.target || s.night.approach !== 'quiet') return [];
  return teamOf(s, s.night);
}

/** Evde kalan silah sayısı: "Dışarı silahlı çıkılır" kuralında ekip silahları yanına alır. */
export function weaponsAtHome(s: GameState): number {
  const out = s.laws.arms === 'armedTrips' ? Math.min(s.gear.weapons, awayAtRaid(s).length) : 0;
  return s.gear.weapons - out;
}

/** Saldırgan aç ve düşman bir komşuysa bu olasılıkla baskını o yapar. */
export const HOSTILE_RAIDER_SHARE = 0.6;

export function homeDefense(s: GameState): number {
  const guards = s.guards
    .map((id) => s.people.find((p) => p.id === id))
    .filter((p): p is Person => !!p && p.status === 'ok' && p.injury < 2);
  let d = guards.length * 1.5 + guards.reduce((a, p) => a + p.skills.fight + (PEOPLE[p.id].perk === 'soldier' ? 2 : 0), 0);
  const guns = weaponsAtHome(s);
  const weaponUse = guards.length ? Math.min(guns, guards.length + 1) : Math.min(guns, 1) * 0.5;
  d += weaponUse * (s.laws.arms === 'armsAtHome' ? 2 : 1);
  if (s.structures.door) d += 4;
  if (s.fortify) d += s.fortify.bonus;
  return round2(d);
}

export function raidOdds(s: GameState): RaidOdds {
  const threat = threatOf(s.day);
  const factors: { label: string; value: number }[] = [];
  let c = 0.03;
  const noise = s.noise[HOME_DISTRICT];
  if (noise) factors.push({ label: 'Mahallede iz', value: round2(0.025 * noise) });
  c += 0.025 * noise;
  if (threat) factors.push({ label: 'Gecenin tehdidi', value: round2(0.02 * threat) });
  c += 0.02 * threat;
  if (s.rep.gang <= -2) {
    c += 0.08;
    factors.push({ label: 'Çete size kin tutuyor', value: 0.08 });
  }
  if (hostileNeighbor(s)) {
    // Eskiden motor bunun üstüne gizli bir %12 daha atıyordu; artık hepsi burada, görünür.
    c += 0.2;
    factors.push({ label: 'Aç ve düşman bir komşu', value: 0.2 });
  }
  if (s.laws.door === 'closedDoor') c *= 0.75;
  if (s.laws.door === 'openDoor') c *= 1.15;
  c *= DIFFICULTY[s.difficulty].raid;
  return { chance: round2(clamp(c, 0.01, 0.6)), defense: homeDefense(s), attack: round2(3 + threat * 1.5 + 2), factors };
}
