// Bodrumun "aklı": o anki durumdan en önemli 3 uyarıyı somut cümleyle çıkarır. Saf işlev.
import { STRUCTURES, WINTER_START } from '../rules/content';
import { alive, dailyNeeds, RES_NAME } from '../rules/engine';
import { raidOdds } from '../rules/odds';
import type { GameState, Resource } from '../rules/types';

export interface Advice {
  level: 'crit' | 'warn' | 'info';
  text: string;
}

const cap = (t: string) => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);
const first = (n: string) => (n.startsWith('Dr. ') ? n.split(' ').slice(0, 2).join(' ') : n.split(' ')[0]!);

export function advise(s: GameState): Advice[] {
  const out: Advice[] = [];
  const need = dailyNeeds(s);
  const crew = alive(s);
  for (const r of ['water', 'food', 'fuel'] as Resource[]) {
    if (need[r] <= 0) continue;
    const days = s.stock[r] / need[r];
    if (days < 1) out.push({ level: 'crit', text: `${cap(RES_NAME[r])} bu gece bitiyor. Yetmeyen her kişi sağlık kaybeder.` });
    else if (days < 2.5) out.push({ level: 'warn', text: `${cap(RES_NAME[r])} ${Math.floor(days)} gün sonra bitecek.` });
  }
  const toWinter = WINTER_START - s.day;
  if (toWinter > 0 && toWinter <= 4 && !s.structures.stove) {
    const st = STRUCTURES.stove;
    out.push({ level: 'warn', text: `Kışa ${toWinter} gün var ve soba yok (${st.parts} parça, ${st.work} emek). Sobasız bodrumda soğuk öldürür.` });
  }
  if (toWinter > 0 && toWinter <= 3 && s.stock.fuel < 6) out.push({ level: 'warn', text: `Kış için yakıt az: kışın günde yaklaşık 2 bidon yanar.` });
  for (const p of crew) {
    if (p.injury >= 2 && p.job.kind !== 'rest' && !crew.some((o) => o.job.kind === 'care'))
      out.push({ level: 'crit', text: `${first(p.name)} ağır yaralı. Dinlenmeli ya da biri bakmalı.` });
    else if (p.sick && !crew.some((o) => o.job.kind === 'care') && s.stock.meds < 1)
      out.push({ level: 'warn', text: `${first(p.name)} hasta ve ilaç yok. Biri bakım yapsın.` });
    if (p.morale <= 20) out.push({ level: 'warn', text: `${first(p.name)} çok umutsuz. Böyle giderse bir gece çekip gidebilir.` });
  }
  const r = raidOdds(s);
  if (r.chance >= 0.15 && !s.guards.length) out.push({ level: 'warn', text: `Bu gece eve baskın olasılığı %${Math.round(r.chance * 100)}, nöbetçi yok.` });
  if (!out.length && s.day <= 3) out.push({ level: 'info', text: 'Şimdilik idare ediyorsunuz. Kış 11. gün başlıyor; o zamana soba ve yakıt hazır olsun.' });
  const rank = { crit: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 3);
}
