// Oyun mantığı tutarlılık denetimi: bir durumun (ve iki ardışık durumun) kurallara
// aykırı olup olmadığını denetler. Testler (invariants.test.ts) ve araştırma betikleri kullanır.
import { ITEMS, RECIPES, STRUCTURES } from '../rules/content';
import type { Character, GameState, ItemId } from '../rules/types';

const STAT_KEYS = ['hunger', 'thirst', 'fatigue', 'health', 'morale'] as const;

/** Aynı eşyayı kuşanan kişi sayısı depodakinden fazla olmamalı. */
function equipmentClaims(s: GameState): Map<ItemId, string[]> {
  const claims = new Map<ItemId, string[]>();
  for (const c of s.characters) {
    if (c.status !== 'active') continue;
    for (const slot of ['weapon', 'armor', 'tool', 'pack'] as const) {
      const v = c.equipment[slot];
      if (!v || v === 'none') continue;
      const list = claims.get(v as ItemId) ?? [];
      list.push(c.name);
      claims.set(v as ItemId, list);
    }
  }
  return claims;
}

/** Tek bir durumdaki tutarsızlıklar (boş liste = tutarlı). */
export function stateViolations(s: GameState): string[] {
  const out: string[] = [];
  const bad = (msg: string) => out.push(`gün ${s.day}: ${msg}`);

  for (const [id, qty] of Object.entries(s.inventory)) {
    if (!(id in ITEMS)) bad(`envanterde bilinmeyen eşya ${id}`);
    if (!Number.isInteger(qty) || (qty as number) < 0) bad(`envanter ${id} = ${qty}`);
  }
  for (const c of s.characters) {
    for (const k of STAT_KEYS) {
      if (!Number.isFinite(c[k]) || c[k] < 0 || c[k] > 100) bad(`${c.name}.${k} = ${c[k]}`);
    }
    if (![0, 1, 2].includes(c.wound)) bad(`${c.name}.wound = ${c.wound}`);
    if (![0, 1, 2].includes(c.illness)) bad(`${c.name}.illness = ${c.illness}`);
    if (c.status !== 'active' && c.endedDay == null) bad(`${c.name} ${c.status} ama endedDay yok`);
    if (c.status === 'dead' && c.health > 0 && c.endedDay === s.day - 1) {
      // Ölüm sağlık 0'da olur; ölü biri sağlığı yüksekken listede kalmamalı.
      bad(`${c.name} ölü ama sağlığı ${c.health}`);
    }
    if (c.status === 'active') {
      if (c.orders.day.kind === 'garden' && !(s.structures.garden ?? 0)) bad(`${c.name} bahçesiz bahçe görevinde`);
    }
  }
  for (const [item, names] of equipmentClaims(s)) {
    const have = s.inventory[item] ?? 0;
    if (names.length > have) bad(`${names.join(', ')} ${item} kuşanıyor ama depoda ${have} tane var`);
  }
  for (const [id, qty] of Object.entries(s.durability)) {
    if (!Number.isFinite(qty) || (qty as number) < 0 || (qty as number) > 100) bad(`dayanıklılık ${id} = ${qty}`);
  }
  for (const [id, n] of Object.entries(s.structures)) {
    if (!(id in STRUCTURES)) bad(`bilinmeyen yapı ${id}`);
    if (!Number.isInteger(n) || (n as number) < 0) bad(`yapı ${id} = ${n}`);
  }
  for (const job of s.craftQueue) {
    if (!RECIPES.some((r) => r.id === job.recipeId)) bad(`kuyrukta bilinmeyen tarif ${job.recipeId}`);
    if (!(job.progress >= 0)) bad(`kuyruk ilerlemesi ${job.progress}`);
  }
  for (const f of Object.values(s.factions)) {
    if (!Number.isFinite(f.reputation) || f.reputation < -100 || f.reputation > 100) bad(`${f.id} itibarı ${f.reputation}`);
  }
  for (const r of s.relationships) {
    const a = s.characters.find((c) => c.id === r.charA);
    const b = s.characters.find((c) => c.id === r.charB);
    if (!a || !b) bad(`ilişki ${r.pairKey} olmayan karakteri gösteriyor`);
    if (r.affinity < -100 || r.affinity > 100) bad(`ilişki ${r.pairKey} = ${r.affinity}`);
  }
  for (const loc of s.locations) {
    for (const [id, qty] of Object.entries(loc.stock)) {
      if (!Number.isFinite(qty) || (qty as number) < 0) bad(`${loc.id} stoğu ${id} = ${qty}`);
    }
  }
  for (const r of s.rivals ?? []) {
    if (!(r.crew >= 0)) bad(`${r.name} ekibi ${r.crew}`);
    for (const [id, qty] of Object.entries(r.stash)) {
      if (!Number.isFinite(qty) || (qty as number) < 0) bad(`${r.name} deposu ${id} = ${qty}`);
    }
  }
  if (!(s.powerStorage >= 0 && s.powerStorage <= s.maxPowerStorage)) bad(`akü ${s.powerStorage}/${s.maxPowerStorage}`);
  if (!Number.isFinite(s.moralRecord)) bad(`ahlaki sicil ${s.moralRecord}`);
  if (!(s.tradeCredit >= 0)) bad(`ticaret kredisi ${s.tradeCredit}`);
  const last = s.reports[0];
  if (last) {
    for (const e of last.entries) {
      if (/undefined|NaN|\[object|null\b/.test(e.text)) bad(`rapor metni bozuk: ${e.text}`);
    }
  }
  return out;
}

/** İki ardışık gün arasındaki tutarsızlıklar. */
export function transitionViolations(prev: GameState, next: GameState): string[] {
  const out: string[] = [];
  const bad = (msg: string) => out.push(`gün ${prev.day}→${next.day}: ${msg}`);
  if (!next.gameOver && next.day !== prev.day + 1) bad(`gün ${prev.day} → ${next.day}`);
  const byId = new Map<string, Character>(prev.characters.map((c) => [c.id, c]));
  for (const c of next.characters) {
    const p = byId.get(c.id);
    if (!p) continue;
    if (p.status !== 'active') {
      if (c.status !== p.status) bad(`${c.name} ${p.status} iken ${c.status} oldu`);
      for (const k of STAT_KEYS) if (c[k] !== p[k]) bad(`${p.status} ${c.name}.${k} değişti (${p[k]} → ${c[k]})`);
    }
  }
  for (const p of prev.characters) {
    if (!next.characters.some((c) => c.id === p.id)) bad(`${p.name} kayıtlardan silindi`);
  }
  // Kurulu yapı kendiliğinden kaybolmaz (yalnız baskında yıkılabilir: raporda yazar).
  for (const [id, n] of Object.entries(prev.structures)) {
    const now = next.structures[id as keyof typeof next.structures] ?? 0;
    if (now < (n as number)) {
      const reported = next.reports[0]?.entries.some((e) => e.text.includes(STRUCTURES[id as keyof typeof STRUCTURES]?.name ?? id));
      if (!reported) bad(`yapı ${id} sessizce azaldı (${n} → ${now})`);
    }
  }
  return out;
}
