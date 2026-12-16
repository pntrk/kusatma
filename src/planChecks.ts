// Plan tahtasının "plan kontrolü": verilen görevlerde gözden kaçan boşlukları bulur.
// Üst bardaki genel uyarılardan (alerts.ts) farkı: yalnızca görev dağılımına bakar ve
// her maddeyi düzeltmek için hangi görevin değişmesi gerektiğini söyler. Saf fonksiyon.
import {
  LOCATIONS,
  RAID_GRACE_DAYS,
  activeCharacters,
  count,
  goalViews,
  isBroken,
  simulateNightDefense,
  strategicResourceRates,
  type Character,
  type GameState,
} from '@kusatma/rules';
import { goalNextStep } from './goalsUi';

export interface PlanCheck {
  id: string;
  /** warn: gece başlamadan bakılmalı; info: verim kaybı ya da öneri. */
  tone: 'warn' | 'info';
  text: string;
}

const first = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];
const names = (cs: Character[]) => cs.map(first).join(', ');

export function planChecks(state: GameState): PlanCheck[] {
  if (state.gameOver) return [];
  const crew = activeCharacters(state);
  if (crew.length === 0) return [];
  const out: PlanCheck[] = [];
  const day = (k: Character['orders']['day']['kind']) => crew.filter((c) => c.orders.day.kind === k);
  const outside = crew.filter((c) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');

  // Dışarı çıkanların durumu
  const unfit = outside.filter((c) => c.wound > 0 || c.illness > 0 || c.health < 45 || c.fatigue >= 70 || isBroken(c));
  if (unfit.length > 0) {
    out.push({ id: 'unfit-out', tone: 'warn', text: `${names(unfit)} yaralı, hasta ya da bitkin halde dışarı çıkıyor.` });
  }
  const tiredOut = outside.filter(
    (c) => !unfit.includes(c) && c.orders.day.kind !== 'rest' && c.fatigue >= 40,
  );
  if (tiredOut.length > 0) {
    out.push({
      id: 'work-then-out',
      tone: 'info',
      text: `${names(tiredOut)} gündüz çalışıp gece de çıkacak; gündüz dinlenirse daha az risk alır.`,
    });
  }

  // Aynı yere iki kişi
  const byLoc = new Map<string, Character[]>();
  for (const c of crew) {
    const n = c.orders.night;
    if (n.kind === 'scavenge') byLoc.set(n.locationId, [...(byLoc.get(n.locationId) ?? []), c]);
  }
  for (const [loc, cs] of byLoc) {
    if (cs.length > 1) {
      out.push({
        id: `same-loc-${loc}`,
        tone: 'info',
        text: `${names(cs)} aynı yere (${LOCATIONS[loc as keyof typeof LOCATIONS].name}) gidiyor; raf paylaşılır.`,
      });
    }
  }

  // Savunma
  const defense = simulateNightDefense(state);
  if (outside.length === crew.length) {
    out.push({ id: 'empty-home', tone: 'warn', text: 'Herkes dışarıda: sığınak bu gece boş kalıyor.' });
  } else if (
    state.day > RAID_GRACE_DAYS &&
    defense.guardCount === 0 &&
    defense.raidChancePct >= 25
  ) {
    out.push({ id: 'no-guard', tone: 'warn', text: `Baskın ihtimali %${defense.raidChancePct} ama nöbetçi yok.` });
  }

  // Erzak ve su
  const rates = strategicResourceRates(state);
  if (rates.foodDaysRemaining <= 3 && outside.length === 0 && crew.some((c) => !isBroken(c))) {
    out.push({
      id: 'no-scavenger',
      tone: 'warn',
      text: `Yiyecek ${rates.foodDaysRemaining} gün yetecek ama bu gece kimse aramaya çıkmıyor.`,
    });
  }
  const water = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  if (water <= crew.length && day('water').length === 0) {
    out.push({ id: 'no-water', tone: 'warn', text: `Su ${water} birim; kimse gündüz su taşımıyor.` });
  }

  // Gündüz işleri
  const crafters = day('craft');
  if (crafters.length > 0 && state.craftQueue.length === 0) {
    out.push({
      id: 'idle-craft',
      tone: 'warn',
      text: `${names(crafters)} atölyede ama üretim kuyruğu boş; emek boşa gider.`,
    });
  } else if (crafters.length === 0 && state.craftQueue.length > 0) {
    out.push({ id: 'queue-waiting', tone: 'info', text: `Kuyrukta ${state.craftQueue.length} iş var, atölyede kimse yok.` });
  }
  const hurt = crew.filter((c) => c.wound > 0 || c.illness > 0);
  const healers = day('treat');
  if (hurt.length > 0 && healers.length === 0) {
    out.push({ id: 'no-healer', tone: 'warn', text: `${names(hurt)} bakım bekliyor; revirde kimse yok.` });
  } else if (hurt.length === 0 && healers.length > 0) {
    out.push({ id: 'idle-healer', tone: 'info', text: `${names(healers)} revirde ama yaralı ya da hasta yok.` });
  }

  // Sezon hedefleri: son güne az kalmışsa planın bunu karşılayıp karşılamadığına bak
  for (const v of goalViews(state)) {
    if (v.status !== 'active' || v.daysLeft > 2 || v.goal.met(state)) continue;
    const step = goalNextStep(state, v.goal.id);
    out.push({
      id: `goal-${v.goal.id}`,
      tone: 'warn',
      text: `"${v.goal.title}" hedefine ${v.daysLeft <= 0 ? 'bu gece son' : `${v.daysLeft} gün`}${step ? `: ${step.text}` : '.'}`,
    });
  }

  return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'warn' ? -1 : 1));
}
