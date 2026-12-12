/**
 * Saldırı ve savunma puanı: strateji ekranının iki temel sayısı.
 *
 * - Savunma puanı: sığınağın bu geceki emirlerle (kim evde, kim nöbette, hangi silah kimde) baskına
 *   karşı gücü. Evde kalanların savaş gücü (fark edilince uyuyanlar da uyanır), kapı ve barikat,
 *   alarm ve projektör, tuzaklar, tel ve molotof sayılır.
 * - Saldırı puanı: dışarı çıkan bir kişinin kuşandığı silah, zırh, alet ve yanına aldığı molotof ya da
 *   patlayıcıyla gücü. Baskında kapıyı kırma gücü de sayılır.
 *
 * İkisi aynı ölçektedir: saldırı puanı savunma puanına eşitse baskın aşağı yukarı yazı turadır.
 * Asıl çözüm yine src/rules/raid.ts'teki tohumlu çözücüdür; puanlar oyuncunun önceden görebildiği özet.
 */
import { RAID, WEAPONS } from './content';
import { activeCharacters, allocateWeapons, isBroken } from './helpers';
import { defensePower, entryStrength, fighterFromCharacter, homeSnapshot, winChanceOf, type ShelterSnapshot } from './raid';
import type { Character, GameState, WeaponChoice } from './types';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Bir sığınak anlık görüntüsünün savunma puanı. */
export function snapshotDefenseScore(s: ShelterSnapshot): number {
  return (
    defensePower(s, true) +
    entryStrength(s) * 0.5 +
    Math.min(s.molotov, Math.max(1, s.defenders.length)) * RAID.molotov.defense * 0.5 +
    s.bearTrap * RAID.bearTrap.chance * RAID.bearTrap.power +
    Math.min(s.barbedWire, RAID.barbedWire.max) * RAID.barbedWire.power +
    s.shock * RAID.shock.chance * RAID.shock.power
  );
}

export interface DefenseBreakdown {
  total: number;
  /** Evde kalanların gücü. */
  people: number;
  /** Kapı + barikat. */
  entry: number;
  /** Alarm, projektör. */
  devices: number;
  /** Ayı kapanı, dikenli tel, şok tuzağı, molotof. */
  traps: number;
  /** Bu gece evde kalan ve nöbet tutan sayısı. */
  home: number;
  guards: number;
}

/** Sığınağın bu geceki emirlerle savunma puanı ve dökümü. */
export function defenseBreakdown(state: GameState): DefenseBreakdown {
  const s = homeSnapshot(state, allocateWeapons(state));
  const people = s.defenders.reduce((n, d) => n + d.power * (d.awake ? 1 : RAID.sleeperShare.alerted), 0);
  const devices = defensePower(s, true) - people;
  const entry = entryStrength(s) * 0.5;
  const traps = snapshotDefenseScore(s) - defensePower(s, true) - entry;
  return {
    total: r1(snapshotDefenseScore(s)),
    people: r1(people),
    entry: r1(entry),
    devices: r1(devices),
    traps: r1(traps),
    home: s.defenders.length,
    guards: s.defenders.filter((d) => d.awake).length,
  };
}

export function defenseScore(state: GameState): number {
  return defenseBreakdown(state).total;
}

/**
 * Rakiplerin gördüğü savunma puanı: yapılar, tuzaklar ve ekibin tamamı evde uyuyormuş gibi. Bu gecenin
 * emirleri (kim dışarıda, kim nöbette, gece duruşu) gizlidir; gerçeği yalnız gözetleme gösterir.
 * Aksi halde ev boşaldığı anda herkes görür ve boş ev neredeyse kesin soyulur.
 */
export function publicDefenseScore(state: GameState): number {
  const atHome: GameState = {
    ...state,
    characters: state.characters.map((c) => (c.status === 'active' ? { ...c, orders: { ...c.orders, night: { kind: 'sleep' as const } } } : c)),
  };
  return defenseScore(atHome);
}

/** Bir kişinin gece emrindeki (yoksa kuşandığı) silahla saldırı puanı. Kit: yanına aldığı molotof/patlayıcı. */
export function attackScore(state: GameState, c: Character, weaponOverride?: WeaponChoice): number {
  const night = c.orders.night;
  const wanted: WeaponChoice =
    weaponOverride ?? (night.kind === 'raidPlayer' || night.kind === 'scavenge' ? night.weapon : c.equipment.weapon);
  const weapon: WeaponChoice = wanted !== 'none' && (state.inventory[wanted] ?? 0) > 0 ? wanted : 'none';
  const ammo = weapon === 'none' ? undefined : WEAPONS[weapon].ammo;
  const f = fighterFromCharacter(c, weapon, !ammo || (state.inventory[ammo] ?? 0) > 0, state);
  const kit = night.kind === 'raidPlayer' ? night.kit : undefined;
  const molotov = Math.min(kit?.molotov ?? 0, state.inventory.molotov ?? 0);
  const charge = Math.min(kit?.breachCharge ?? 0, state.inventory.breachCharge ?? 0);
  return r1(f.power + f.breach * 0.5 + molotov * RAID.molotov.attack + charge * RAID.breach.charge * 0.5);
}

/** Bu gece dışarı çıkan herkesin toplam saldırı puanı (hedefe göre gruplu). */
export function outgoingAttack(state: GameState): { targetId: string; score: number; ids: string[] }[] {
  const groups = new Map<string, { score: number; ids: string[] }>();
  for (const c of activeCharacters(state)) {
    const t = c.orders.night;
    if (isBroken(c)) continue;
    const key = t.kind === 'raidPlayer' ? `p:${t.targetPlayerId}` : t.kind === 'scavenge' ? `l:${t.locationId}` : null;
    if (!key) continue;
    const g = groups.get(key) ?? { score: 0, ids: [] };
    g.score = r1(g.score + attackScore(state, c));
    g.ids.push(c.id);
    groups.set(key, g);
  }
  return [...groups].map(([targetId, g]) => ({ targetId, ...g }));
}

/** Saldırı puanı ile savunma puanından tahmini kazanma yüzdesi (ev avantajı dahil). */
export function raidOdds(attack: number, defense: number, homeAdvantage = 1): number {
  return Math.round(winChanceOf(attack, defense * homeAdvantage) * 100);
}

/** Puanın sözle karşılığı (rozetlerde). */
export function scoreLabel(score: number): string {
  if (score >= 26) return 'Kale';
  if (score >= 16) return 'Güçlü';
  if (score >= 9) return 'Orta';
  return 'Zayıf';
}
