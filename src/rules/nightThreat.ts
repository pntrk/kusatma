import { ARMORS, WEAPONS } from './content';
import type { ArmorChoice, Character, GameState, WeaponChoice } from './types';

/**
 * Gece tehdidi: kuşatma uzadıkça şehrin geceleri sertleşir. Sokaklarda daha çok ve daha iyi
 * silahlı insan dolaşır; karşılaşmalar sıklaşır, düşmanlar güçlenir, darbeler ağırlaşır.
 * Hazırlıksız (önerilen silah ve zırh olmadan) çıkan kişi daha çok risk alır.
 * Denge sayıları burada; değiştirince `npm run sim` ile bak.
 */
export interface NightThreatLevel {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  /** Bu günden itibaren geçerli. */
  fromDay: number;
  /** Karşılaşma riski çarpanı. */
  risk: number;
  /** Düşman gücüne eklenen. */
  enemy: number;
  /** Alınan hasar çarpanı (zırhtan önce). */
  damage: number;
  /** Temkinli kaçışın düşen olasılığı. */
  escape: number;
  /** Önerilen en düşük silah gücü (0 = gerekmez). */
  weaponPower: number;
  /** Önerilen en yüksek zırh hasar çarpanı (1 = gerekmez). */
  armorMitigation: number;
  /** Sokağın kısa tarifi. */
  blurb: string;
}

export const NIGHT_THREAT: { levels: NightThreatLevel[]; underArmed: { risk: number; enemy: number }; underArmored: { damage: number; wound: number } } = {
  levels: [
    {
      level: 1, name: 'Sakin', fromDay: 0, risk: 1, enemy: 0, damage: 1, escape: 0, weaponPower: 0, armorMitigation: 1,
      blurb: 'Sokaklarda çoğunlukla senin gibi aç insanlar var. Bıçak yeter.',
    },
    {
      level: 2, name: 'Gergin', fromDay: 9, risk: 1.08, enemy: 0.5, damage: 1.08, escape: 0.03, weaponPower: 1.6, armorMitigation: 1,
      blurb: 'Çeteler gece de dolaşmaya başladı. Silahsız çıkma.',
    },
    {
      level: 3, name: 'Tehlikeli', fromDay: 17, risk: 1.18, enemy: 1.1, damage: 1.18, escape: 0.06, weaponPower: 2.4, armorMitigation: 0.9,
      blurb: 'Yağmacılar gruplar halinde ve silahlı. Pala ya da daha iyisi, sırtta palto ya da mont.',
    },
    {
      level: 4, name: 'Vahşi', fromDay: 26, risk: 1.3, enemy: 1.8, damage: 1.3, escape: 0.1, weaponPower: 3, armorMitigation: 0.72,
      blurb: 'Gece ateşli silahların. Menzilli silah ve korumalı mont olmadan dönmek zor.',
    },
    {
      level: 5, name: 'Kanlı', fromDay: 35, risk: 1.42, enemy: 2.5, damage: 1.42, escape: 0.14, weaponPower: 3.5, armorMitigation: 0.55,
      blurb: 'Kuşatmanın son haftaları: herkes çaresiz. Tabanca ve çelik yelek şart.',
    },
  ],
  /** Önerilen silahtan zayıf çıkan: karşılaşma riski ve düşman gücü artar. */
  underArmed: { risk: 1.12, enemy: 0.6 },
  /** Önerilen zırh yoksa: hasar artar, yara olasılığı yükselir. */
  underArmored: { damage: 1.15, wound: 0.15 },
};

export function nightThreat(day: number): NightThreatLevel {
  const levels = NIGHT_THREAT.levels;
  let cur = levels[0]!;
  for (const l of levels) if (day >= l.fromDay) cur = l;
  return cur;
}

/** Bir sonraki seviyenin başlayacağı gün (yoksa null). */
export function nextThreatDay(day: number): number | null {
  const next = NIGHT_THREAT.levels.find((l) => l.fromDay > day);
  return next ? next.fromDay : null;
}

export function weaponPowerOf(weapon: WeaponChoice): number {
  return weapon === 'none' ? 0 : WEAPONS[weapon].power;
}

export function armorMitigationValue(armor: ArmorChoice | undefined): number {
  return armor && armor !== 'none' ? ARMORS[armor].mitigation : 1;
}

export interface GearReadiness {
  threat: NightThreatLevel;
  weaponOk: boolean;
  armorOk: boolean;
  /** Önerilen silah ve zırhın adları (gerekmezse null). */
  needWeapon: string | null;
  needArmor: string | null;
}

/** Önerilen eşiği karşılayan en zayıf silah/zırh adı (oyuncuya ne araması gerektiğini söyler). */
function weakestWeaponFor(power: number): string | null {
  if (power <= 0) return null;
  const list = (Object.values(WEAPONS) as { name: string; power: number }[])
    .filter((w) => w.power >= power)
    .sort((a, b) => a.power - b.power);
  return list[0]?.name ?? null;
}

function weakestArmorFor(mitigation: number): string | null {
  if (mitigation >= 1) return null;
  const list = (Object.values(ARMORS) as { name: string; mitigation: number }[])
    .filter((a) => a.mitigation <= mitigation)
    .sort((a, b) => b.mitigation - a.mitigation);
  return list[0]?.name ?? null;
}

/** Bu gece için kişinin silah ve zırhı yeterli mi. */
export function gearReadiness(
  day: number,
  c: Pick<Character, 'equipment'>,
  weapon: WeaponChoice = c.equipment.weapon,
): GearReadiness {
  const threat = nightThreat(day);
  return {
    threat,
    weaponOk: weaponPowerOf(weapon) >= threat.weaponPower,
    armorOk: armorMitigationValue(c.equipment.armor) <= threat.armorMitigation,
    needWeapon: weakestWeaponFor(threat.weaponPower),
    needArmor: weakestArmorFor(threat.armorMitigation),
  };
}

/** Karşılaşma riski ve düşman gücüne gece tehdidinin ve hazırlıksızlığın katkısı. */
export function threatModifiers(
  day: number,
  c: Pick<Character, 'equipment'>,
  weapon: WeaponChoice,
): { risk: number; enemy: number; damage: number; escape: number; wound: number } {
  const g = gearReadiness(day, c, weapon);
  const t = g.threat;
  return {
    risk: t.risk * (g.weaponOk ? 1 : NIGHT_THREAT.underArmed.risk),
    enemy: t.enemy + (g.weaponOk ? 0 : NIGHT_THREAT.underArmed.enemy),
    damage: t.damage * (g.armorOk ? 1 : NIGHT_THREAT.underArmored.damage),
    escape: t.escape,
    wound: g.armorOk ? 0 : NIGHT_THREAT.underArmored.wound,
  };
}

/** Kuşatma ilerledikçe gece yağmacı ekibi büyür (ek kişi sayısı). */
export function raiderExtra(day: number, roll: number): number {
  const lvl = nightThreat(day).level;
  if (lvl >= 5) return roll < 0.35 ? 2 : 1;
  if (lvl >= 4) return roll < 0.6 ? 1 : 0;
  if (lvl >= 3) return roll < 0.35 ? 1 : 0;
  return 0;
}

/** Arayüz özeti. */
export function threatSummary(state: Pick<GameState, 'day'>): { threat: NightThreatLevel; nextDay: number | null } {
  return { threat: nightThreat(state.day), nextDay: nextThreatDay(state.day) };
}
