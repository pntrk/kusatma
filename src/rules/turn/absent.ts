/**
 * Oyuncu yokken ("Sen yokken"). Sığınak, oyuncunun kurduğu sabit döngüyle (kalıcı gündüz/gece emirleri,
 * tayın ve ilaç kuralı) dönmeye devam eder; güvenlik ağı yoktur. Fark şu: lidersiz kalan ekipte herkes
 * biraz kendi bildiğini yapar ve bu, karakterin özelliğinden gelir. Yokluk uzadıkça olasılık artar.
 *
 * GameState.absentDays sunucuda (server/world.ts) gece çözümünden hemen önce yazılır: oyuncunun son emir
 * verdiği turdan bu yana geçen tur sayısı. Tek oyunculu ve botlu şehirde hep 0'dır.
 *
 * Emir değişiklikleri yalnız bu gece içindir: finishPhase özgün emirleri geri koyar (ctx.orderRestore),
 * böylece oyuncunun kurduğu döngü bozulmaz.
 */
import { ABSENCE, FOOD_PRIORITY, LOCATION_IDS } from '../content';
import { allocateWeapons, canTargetLocation, dailyFoodUse, isBroken } from '../helpers';
import { heatStock } from '../scarcity';
import { nightThreat } from '../nightThreat';
import { clamp, removeItem } from '../internal';
import type { Character, ItemId } from '../types';
import type { TurnContext } from './context';

const first = (c: Character) => c.name.split(' ')[0]!;

export function absentPhase(ctx: TurnContext): void {
  const days = ctx.prevState.absentDays ?? 0;
  if (days <= 0) return;
  const { rng, inv, entries } = ctx;
  const crew = ctx.active();
  if (crew.length === 0) return;
  const p = Math.min(ABSENCE.maxChance, ABSENCE.baseChance + ABSENCE.perDay * (days - 1));
  const lines: string[] = [];
  const keep = (c: Character) => {
    if (!ctx.orderRestore.has(c.id)) ctx.orderRestore.set(c.id, { ...c.orders, day: { ...c.orders.day }, night: { ...c.orders.night } });
  };
  const foodLeft = () => FOOD_PRIORITY.reduce((n, id) => n + (inv[id] ?? 0), 0);
  const use = Math.max(0.5, dailyFoodUse(ctx.prevState));
  const foodShort = foodLeft() / use < ABSENCE.shortFoodDays;
  const threat = nightThreat(ctx.day).level;
  const out = (c: Character) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer';
  const hurt = (c: Character) => c.health < ABSENCE.hurtHealth || c.wound >= 2;
  const rules = new Set(ctx.prevState.autoRules ?? []);

  // 1) Oyuncunun kurduğu isteğe bağlı basit koşullar (en çok 3): döngüyü kör tekrardan korur ama kalıcı emri bozmaz.
  if (rules.has('lowFuelHeaterOff') && (ctx.structures.heater ?? 0) > 0 && (ctx.prevState.heaterMode ?? 'save') !== 'off' && heatStock(inv) <= 1) {
    ctx.heaterModeOverride = 'off';
    lines.push('Kural gereği son yakıt tükenmesin diye soba bu gece kapatıldı.');
  }
  if (rules.has('lowHealthRest')) {
    for (const c of crew) {
      if ((c.health < 40 || c.wound >= 2) && (c.orders.day.kind !== 'rest' || c.orders.night.kind !== 'sleep')) {
        keep(c);
        c.orders.day = { kind: 'rest' };
        c.orders.night = { kind: 'sleep' };
        lines.push(`${first(c)} ağır durumda olduğu için kural gereği dinlenmeye çekildi.`);
      }
    }
  }
  if (rules.has('lowFoodScavenge') && foodLeft() < 3 && !crew.some((c) => c.orders.night.kind === 'scavenge')) {
    const fit = [...crew]
      .filter((c) => !hurt(c) && c.health >= 45 && c.fatigue < 68 && !isBroken(c) && !ctx.orderRestore.has(c.id))
      .sort((a, b) => a.fatigue - b.fatigue)[0];
    const foodLocs = (['supermarket', 'bakery', 'apartment', 'elderly', 'school'] as const).filter((id) =>
      LOCATION_IDS.includes(id) && canTargetLocation(ctx.prevState, id),
    );
    const loc = foodLocs[0] ?? LOCATION_IDS.find((id) => canTargetLocation(ctx.prevState, id));
    if (fit && loc) {
      keep(fit);
      fit.orders.night = {
        kind: 'scavenge',
        locationId: loc,
        stance: 'cautious',
        weapon: fit.equipment.weapon,
        focus: 'food',
      };
      lines.push(`Erzak 3 porsiyonun altına indiği için ${first(fit)} kural gereği gece erzak aramaya çıktı.`);
    }
  }

  for (const c of crew) {
    const has = (t: string) => c.traits.includes(t as Character['traits'][number]);
    // Yaralıyken dışarı: cesur yine çıkar, öbürleri kendini korur.
    if (out(c) && hurt(c)) {
      if (has('brave')) lines.push(`${first(c)} yaralı haliyle yine dışarı çıktı; kimse onu durduramadı.`);
      else if (rng.chance(p)) {
        keep(c);
        c.orders.night = { kind: 'sleep' };
        lines.push(`${first(c)} yarası yüzünden bu gece dışarı çıkmadı, yattı.`);
        continue;
      }
    }
    if (has('coward') && out(c) && threat >= ABSENCE.cowardThreat && rng.chance(p)) {
      keep(c);
      c.orders.night = { kind: 'sleep' };
      lines.push(`${first(c)} sokaktaki silah seslerini duyunca çıkmaktan vazgeçti, kapının dibinde sabahladı.`);
      continue;
    }
    if (has('cynic') && c.morale < ABSENCE.cynicMorale && c.orders.day.kind !== 'rest' && rng.chance(p)) {
      keep(c);
      c.orders.day = { kind: 'rest' };
      lines.push(`${first(c)} "Kimse yokken neden uğraşayım" dedi, bütün gün yattı.`);
    }
    if (has('insomniac') && c.orders.night.kind === 'sleep' && !crew.some((x) => x.orders.night.kind === 'guard') && rng.chance(p)) {
      keep(c);
      c.orders.night = { kind: 'guard' };
      lines.push(`${first(c)} zaten uyuyamadı; geceyi kapıda nöbette geçirdi.`);
    }
    if (has('selfish') && foodShort && foodLeft() > 0 && rng.chance(p)) {
      const id = FOOD_PRIORITY.find((f) => (inv[f] ?? 0) > 0) as ItemId;
      removeItem(inv, id, 1);
      c.hunger = clamp(c.hunger - ABSENCE.selfishMeal);
      for (const o of crew) if (o.id !== c.id) o.morale = clamp(o.morale - ABSENCE.selfishMorale);
      lines.push(`${first(c)} gece gizlice erzaktan fazladan yedi; sabah eksik fark edildi.`);
    }
    if (has('empathetic') && foodShort) {
      const weakest = crew.filter((o) => o.id !== c.id).sort((a, b) => b.hunger - a.hunger)[0];
      if (weakest && weakest.hunger >= ABSENCE.empathyHunger && rng.chance(p)) {
        c.hunger = clamp(c.hunger + ABSENCE.empathyShare);
        weakest.hunger = clamp(weakest.hunger - ABSENCE.empathyShare);
        lines.push(`${first(c)} payını ${first(weakest)} ile paylaştı; kendisi aç yattı.`);
      }
    }
    if (has('optimist') && rng.chance(p)) {
      for (const o of crew) if (o.id !== c.id) o.morale = clamp(o.morale + ABSENCE.optimistMorale);
      lines.push(`${first(c)} akşam herkesi bir araya topladı: "Bu da geçecek."`);
    }
    if (has('resourceful') && c.orders.day.kind === 'craft' && rng.chance(p * ABSENCE.resourcefulShare)) {
      inv.parts = (inv.parts ?? 0) + 1;
      lines.push(`${first(c)} atölyede hurdadan bir parça daha çıkardı.`);
    }
  }

  // Gece emirleri değiştiyse silah dağıtımı (kim dışarıda, kim kapıda) yeni emirlere göre yeniden kurulur;
  // yoksa dışarı çıkan silahsız gider, yatan ise evin savunmasından düşer.
  if (ctx.orderRestore.size > 0) {
    ctx.alloc = allocateWeapons({ ...ctx.prevState, characters: ctx.characters });
  }

  entries.push({
    tone: 'event',
    tag: 'absent',
    text:
      `Sen yokken (${days} gün): ekip kurduğun düzenle devam etti.` +
      (lines.length > 0 ? ` ${lines.join(' ')}` : ' Herkes işini sessizce yaptı.'),
  });
}
