// Ekip gelişimi: karakterler yaptıkları işte ustalaşır.
// Her gün/gece aynı işi yapan karakter o işte 1 deneyim kazanır; ustası olan biriyle aynı işi
// yapan acemi daha hızlı öğrenir (çıraklık). Ustalık somut bir fayda verir, ama karakter ölür ya da
// ayrılırsa birikimi de gider: uzmanlaşma ile yedekleme arasında gerçek bir seçim.
import type { Character, ReportEntry, SkillId } from './types';

export const SKILL_IDS: SkillId[] = ['craft', 'treat', 'garden', 'guard', 'scout'];

export const SKILLS: Record<SkillId, { name: string; task: string; role: [string, string, string] }> = {
  craft: { name: 'Atölye', task: 'atölyede çalışarak', role: ['tamire alışkın biri', 'usta işçi', 'atölye ustası'] },
  treat: { name: 'Revir', task: 'revirde bakarak', role: ['pansumana alışkın biri', 'usta hasta bakıcı', 'revir uzmanı'] },
  garden: { name: 'Bahçe', task: 'bahçede çalışarak', role: ['toprağa alışkın biri', 'usta bahçıvan', 'bahçe uzmanı'] },
  guard: { name: 'Nöbet', task: 'nöbet tutarak', role: ['nöbete alışkın biri', 'usta nöbetçi', 'nöbet uzmanı'] },
  scout: { name: 'Keşif', task: 'keşfe çıkarak', role: ['sokaklara alışkın biri', 'usta keşifçi', 'keşif uzmanı'] },
};

/** Denge sayıları. Basamaklar: 0 Acemi, 1 Alışkın, 2 Usta, 3 Uzman. */
export const MASTERY = {
  /** Basamağa ulaşmak için gereken toplam deneyim. */
  thresholds: [0, 4, 9, 18] as const,
  rankNames: ['Acemi', 'Alışkın', 'Usta', 'Uzman'] as const,
  /** Çıraklık: aynı işte en az bu basamakta, kendisinden üstün biri varsa ek deneyim. */
  mentorRank: 2,
  mentorBonus: 1,
  /** Atölye: günlük ek iş puanı. */
  craftWork: [0, 1, 2, 3] as const,
  /** Revir: tedavi gücüne ek. */
  treatPower: [0, 1, 1, 2] as const,
  /** Bahçe: hasada ek sebze (hasat tavanını aşabilir). */
  gardenYield: [0, 1, 1, 2] as const,
  /** Nöbet: nöbetteyken savunma gücü çarpanına ek ve fark etme olasılığına ek. */
  guardPower: [0, 0.1, 0.2, 0.3] as const,
  guardDetect: [0, 0.02, 0.04, 0.06] as const,
  /** Keşif: çantaya ek yer ve karşılaşma riskine çarpan. */
  scoutSlots: [0, 1, 1, 2] as const,
  scoutRisk: [1, 0.92, 0.85, 0.78] as const,
};

export function skillXp(c: Pick<Character, 'skills'>, id: SkillId): number {
  return c.skills?.[id] ?? 0;
}

export function rankForXp(xp: number): number {
  let r = 0;
  MASTERY.thresholds.forEach((t, i) => {
    if (xp >= t) r = i;
  });
  return r;
}

export function skillRank(c: Pick<Character, 'skills'>, id: SkillId): number {
  return rankForXp(skillXp(c, id));
}

/** Bir sonraki basamağa ilerleme: [şimdiki deneyim - basamak tabanı, basamak genişliği] ya da en üstteyse null. */
export function rankProgress(c: Pick<Character, 'skills'>, id: SkillId): { have: number; need: number } | null {
  const xp = skillXp(c, id);
  const r = rankForXp(xp);
  if (r >= MASTERY.thresholds.length - 1) return null;
  const base = MASTERY.thresholds[r]!;
  const next = MASTERY.thresholds[r + 1]!;
  return { have: xp - base, need: next - base };
}

/** Karakterin en yüksek ustalığı (kart rozetinde gösterilir). */
export function topSkill(c: Pick<Character, 'skills'>): { id: SkillId; rank: number } | null {
  let best: { id: SkillId; rank: number; xp: number } | null = null;
  for (const id of SKILL_IDS) {
    const xp = skillXp(c, id);
    if (xp <= 0) continue;
    if (!best || xp > best.xp) best = { id, rank: rankForXp(xp), xp };
  }
  return best && best.rank > 0 ? { id: best.id, rank: best.rank } : null;
}

export function daySkill(c: Pick<Character, 'orders'>): SkillId | null {
  const k = c.orders.day.kind;
  return k === 'craft' || k === 'treat' || k === 'garden' ? k : null;
}

export function nightSkill(c: Pick<Character, 'orders'>): SkillId | null {
  const k = c.orders.night.kind;
  return k === 'guard' ? 'guard' : k === 'scavenge' ? 'scout' : null;
}

/** Ustalığın kısa, somut fayda metni (arayüz için). */
export function skillPerk(id: SkillId, rank: number): string {
  switch (id) {
    case 'craft':
      return MASTERY.craftWork[rank] ? `+${MASTERY.craftWork[rank]} iş puanı/gün` : 'henüz ek yok';
    case 'treat':
      return MASTERY.treatPower[rank] ? `tedavi gücü +${MASTERY.treatPower[rank]}` : 'henüz ek yok';
    case 'garden':
      return MASTERY.gardenYield[rank] ? `hasat +${MASTERY.gardenYield[rank]} sebze` : 'henüz ek yok';
    case 'guard':
      return rank > 0
        ? `nöbette savunma +%${Math.round(MASTERY.guardPower[rank] * 100)}, fark etme +%${Math.round(MASTERY.guardDetect[rank] * 100)}`
        : 'henüz ek yok';
    case 'scout':
      return rank > 0
        ? `çanta +${MASTERY.scoutSlots[rank]}, karşılaşma riski -%${Math.round((1 - MASTERY.scoutRisk[rank]) * 100)}`
        : 'henüz ek yok';
  }
}

/**
 * Turun sonunda deneyim dağıtır. Yalnızca görevini gerçekten yapabilen (aktif, çökmemiş)
 * karakterler öğrenir. Basamak atlayanlar rapora yazılır.
 */
export function gainMastery(chars: Character[], isBroken: (c: Character) => boolean, entries: ReportEntry[]): void {
  const working = chars.filter((c) => c.status === 'active' && !isBroken(c));
  // Çıraklık için önce herkesin turun başındaki basamağını al.
  const rankBefore = new Map<string, Partial<Record<SkillId, number>>>();
  for (const c of working) {
    rankBefore.set(c.id, Object.fromEntries(SKILL_IDS.map((id) => [id, skillRank(c, id)])));
  }
  const doing = (skill: SkillId) =>
    working.filter((c) => daySkill(c) === skill || nightSkill(c) === skill);

  for (const c of working) {
    for (const skill of [daySkill(c), nightSkill(c)]) {
      if (!skill) continue;
      const mine = rankBefore.get(c.id)?.[skill] ?? 0;
      const mentor = doing(skill).find(
        (o) => o.id !== c.id && (rankBefore.get(o.id)?.[skill] ?? 0) >= MASTERY.mentorRank && (rankBefore.get(o.id)?.[skill] ?? 0) > mine,
      );
      const gain = 1 + (mentor ? MASTERY.mentorBonus : 0);
      const before = skillXp(c, skill);
      c.skills = { ...(c.skills ?? {}), [skill]: before + gain };
      const after = rankForXp(before + gain);
      if (after > rankForXp(before)) {
        entries.push({
          tone: 'good',
          text: `${c.name} ${SKILLS[skill].task} ${SKILLS[skill].role[after - 1]} oldu (${MASTERY.rankNames[after]}: ${skillPerk(skill, after)})${
            mentor ? `; ${mentor.name} ona yol gösterdi` : ''
          }.`,
        });
      }
    }
  }
}
