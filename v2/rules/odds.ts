// Görünür risk: gece seferinin ve eve baskının olasılıkları.
// Arayüz bu sayıları olduğu gibi gösterir; motor aynı sayılarla zar atar.
import {
  ALLY_ATTITUDE,
  ALLY_DEFENSE,
  DIFFICULTY,
  HOME_DISTRICT,
  LOCATIONS,
  MAX_TRAPS,
  PEOPLE,
  SHELTER_HARM,
  TRAP_DEFENSE,
  bondKey,
  threatOf,
} from './content';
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
    const power = fight * 1.2 + team.length + Math.min(s.gear.weapons, team.length) * 1.5 + (quiet ? 0 : 0.5);
    const defense = Math.max(n.people * 0.9 + 1, (n.defense ?? 4) * 0.85) + threat * 0.3;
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
  /** Baskın olursa püskürtme olasılığı (saldırı gücünün bütün olası değerleri üzerinden, kesin). */
  repel: number;
  factors: { label: string; value: number }[];
  /** Savunmayı oluşturan kalemler: arayüzde "savunma neden bu?" listesi. */
  defenseParts: { label: string; value: number }[];
}

/** Baskında saldırı gücü: 3 + tehdit × 1,5 + (0..4 eşit olasılıklı) + (aç komşuysa 1). Motor aynı formülle zar atar. */
export function raidAttackBase(threat: number, byNeighbor = false): number {
  return 3 + threat * 1.5 + (byNeighbor ? 1 : 0);
}
export const RAID_SPREAD = [0, 1, 2, 3, 4];

/** Dost veya müttefik komşular: baskının sesini duyunca yardıma gelirler. */
export function allies(s: GameState) {
  return s.neighbors.filter((n) => n.alive && (n.attitude >= ALLY_ATTITUDE || n.pact === 'alliance'));
}

export function hostileNeighbor(s: GameState) {
  return s.neighbors.find((n) => n.alive && !n.pact && n.attitude <= -2 && n.food < n.people * 1.5);
}

export function defenseParts(s: GameState): { label: string; value: number }[] {
  const guards = s.guards
    .map((id) => s.people.find((p) => p.id === id))
    .filter((p): p is Person => !!p && p.status === 'ok' && p.injury < 2);
  const parts: { label: string; value: number }[] = [];
  const g = guards.length * 1.5 + guards.reduce((a, p) => a + p.skills.fight + (PEOPLE[p.id].perk === 'soldier' ? 2 : 0), 0);
  if (g) parts.push({ label: guards.length > 1 ? `${guards.length} nöbetçi` : 'Nöbetçi', value: round2(g) });
  const weaponUse = guards.length ? Math.min(s.gear.weapons, guards.length + 1) : Math.min(s.gear.weapons, 1) * 0.5;
  const w = weaponUse * (s.laws.arms === 'armsAtHome' ? 2 : 1);
  if (w) parts.push({ label: guards.length ? 'Silahlar' : 'Silah (nöbetçisiz)', value: round2(w) });
  if (s.structures.door) {
    const damaged = !!s.damaged?.door;
    const base = s.structures.door >= 2 ? 6.5 : 4;
    const val = damaged ? round2(base * 0.5) : base;
    parts.push({
      label: `${s.structures.door >= 2 ? 'Çelik barikat' : 'Sağlam kapı'}${damaged ? ' (hasarlı)' : ''}`,
      value: val,
    });
  }
  if (s.fortify) parts.push({ label: 'Kalaslar', value: s.fortify.bonus });
  const traps = Math.min(MAX_TRAPS, s.gear.traps ?? 0);
  if (traps) parts.push({ label: `Kapı tuzağı (${traps})`, value: TRAP_DEFENSE * traps });
  const al = allies(s);
  if (al.length) {
    const val = round2(al.reduce((sum, n) => sum + (n.pact === 'alliance' ? 2 : ALLY_DEFENSE), 0));
    parts.push({
      label: al.length > 1 ? `${al.length} müttefik sığınak` : `${al[0]!.name} yardıma gelir`,
      value: val,
    });
  }
  return parts;
}

export function homeDefense(s: GameState): number {
  return round2(defenseParts(s).reduce((a, p) => a + p.value, 0));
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
    c += 0.08;
    factors.push({ label: 'Aç ve düşman bir komşu', value: 0.08 });
  }
  if ((s.betrayals ?? 0) > 0) {
    c += 0.05;
    factors.push({ label: 'İhanet misillemesi riski', value: 0.05 });
  }
  if (s.laws.door === 'closedDoor') c *= 0.75;
  if (s.laws.door === 'openDoor') c *= 1.15;
  c *= DIFFICULTY[s.difficulty].raid;
  const defense = homeDefense(s);
  const base = raidAttackBase(threat);
  const repel = RAID_SPREAD.filter((k) => defense >= base + k).length / RAID_SPREAD.length;
  return { chance: round2(clamp(c, 0.01, 0.6)), defense, attack: round2(base + 2), repel, factors, defenseParts: defenseParts(s) };
}

/**
 * Vicdan bedeli: savunmasızlardan (komşu sığınak, huzurevi) ya da yaralılardan (hastane) alınan her şey
 * vicdanı olanların moralini götürür; dışarı çıkanlar daha ağır taşır. Terk edilmiş yerler ve silahlılar bedelsiz.
 */
export function guiltOf(s: GameState, plan: NightPlan): { id: Person['id']; loss: number }[] {
  if (!plan.target || !plan.team.length) return [];
  const harm = plan.target.kind === 'shelter' ? SHELTER_HARM : (LOCATIONS[plan.target.id].harm ?? 0);
  if (!harm) return [];
  const team = new Set(teamOf(s, plan).map((p) => p.id));
  return s.people
    .filter((p) => p.status === 'ok')
    .map((p) => {
      const c = PEOPLE[p.id].conscience;
      return { id: p.id, loss: c ? harm * c * 3 + (team.has(p.id) ? 3 : 0) : 0 };
    })
    .filter((g) => g.loss > 0)
    .sort((a, b) => b.loss - a.loss);
}
