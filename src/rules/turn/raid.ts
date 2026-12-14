import { DISTRICTS, ITEMS, NIGHT_MISSIONS, NIGHT_STANCE, RAID, RAID_GRACE_DAYS, SHARED_CITY, SLEEP } from '../content';
import { difficultyProfile } from '../difficulty';
import { nightThreat } from '../nightThreat';
import { allocateWeapons, count, homeDefense, isBroken, nightStanceMods, raidChance } from '../helpers';
import { addItem, clamp, removeItem } from '../internal';
import {
  detectionChance,
  fighterFromCharacter,
  homeSnapshot,
  npcRaiders,
  resolveRaid,
  rivalRaidBlocker,
  rivalSnapshot,
  rivalSquad,
  type AttackSquad,
  type RaidOutcome,
} from '../raid';
import type { Character, Inventory, ItemId, RivalShelter } from '../types';
import type { TurnContext } from './context';
import { spendAmmo } from './night';

function itemsText(inv: Inventory): string {
  return (Object.entries(inv) as [ItemId, number][])
    .filter(([, q]) => q > 0)
    .map(([id, q]) => `${q} ${ITEMS[id].name}`)
    .join(', ');
}

function names(list: { name: string }[]): string {
  if (list.length <= 1) return list[0]?.name ?? '';
  return `${list
    .slice(0, -1)
    .map((c) => c.name)
    .join(', ')} ve ${list[list.length - 1]!.name}`;
}

const cap = (t: string) => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);

/** Hasar karaktere işlenir; ağır darbe yara bırakır. */
function applyDamage(c: Character, dmg: number): void {
  c.health = clamp(c.health - dmg);
  if (dmg >= 14) c.wound = 2;
  else if (dmg >= 7) c.wound = Math.max(c.wound, 1) as 0 | 1 | 2;
}

/** Baskının aşamalarını tek cümlelik parçalara döker (iki taraf için ortak). */
export function raidBeats(out: RaidOutcome, attackers: string, defenders: string): string[] {
  const beats: string[] = [];
  beats.push(out.detected ? `${defenders} yaklaşanları fark etti.` : `${attackers} fark edilmeden kapıya kadar geldi.`);
  const door: string[] = [];
  if (out.spent.attacker.breachCharge > 0) door.push(`${out.spent.attacker.breachCharge} patlayıcıyla kapı havaya uçuruldu`);
  if (!out.breached) door.push(`kapı ve barikat dayandı (${out.breachPower.toFixed(1)} / ${out.entry.toFixed(1)})`);
  else if (out.breachPower < out.entry) door.push('kapı zorla, gürültüyle açıldı');
  if (door.length > 0) beats.push(cap(`${door.join('; ')}.`));
  const traps: string[] = [];
  if (out.trapped.bearTrap > 0) traps.push(`${out.trapped.bearTrap} kişi ayı kapanına bastı`);
  if (out.trapped.wire > 0) traps.push('dikenli tel ilerlemeyi yavaşlattı');
  if (out.trapped.shock > 0) traps.push(`şok tuzağı ${out.trapped.shock} kez çaktı`);
  if (traps.length > 0) beats.push(cap(`${traps.join(', ')}.`));
  if (out.spent.defender.molotov > 0) beats.push(`Savunanlar ${out.spent.defender.molotov} molotof fırlattı.`);
  return beats;
}

/** 4b. Diğer sığınaklara baskın ve gözetleme. */
export function raidOutPhase(ctx: TurnContext): void {
  const { rng, day, entries, inv, durability, active, xpGain, alloc, prevState } = ctx;
  const groups = new Map<string, Character[]>();
  // Çevrimiçi şehirde oyunculara yapılan baskınlar sunucuda çözülür; burada yalnızca raporları gelir.
  const handled = new Set(prevState.sharedCity?.pvpHandled ?? []);
  for (const c of active()) {
    if (c.orders.night.kind !== 'raidPlayer' || isBroken(c) || handled.has(c.id)) continue;
    const list = groups.get(c.orders.night.targetPlayerId) ?? [];
    list.push(c);
    groups.set(c.orders.night.targetPlayerId, list);
  }

  for (const [targetId, members] of groups) {
    const rival = ctx.rivals.find((r) => r.id === targetId);
    const who = names(members);
    const scoutOnly = members.every((m) => m.orders.night.kind === 'raidPlayer' && m.orders.night.mode === 'scout');
    const blocker = rivalRaidBlocker(rival, day);
    if (!rival || (blocker && !scoutOnly)) {
      for (const m of members) m.fatigue = clamp(m.fatigue + RAID.scoutFatigue);
      entries.push({ tone: 'neutral', text: `${who} yola çıktı ama ${blocker}; eli boş döndü.`, tag: 'raid' });
      continue;
    }

    const fighters = members.map((m) => {
      const w = alloc.scavengers[m.id] ?? { weapon: 'none' as const, hasAmmo: false };
      return fighterFromCharacter(m, w.weapon, w.hasAmmo, { ...prevState, inventory: inv });
    });

    if (scoutOnly) {
      for (const m of members) m.fatigue = clamp(m.fatigue + RAID.scoutFatigue);
      const squad: AttackSquad = { name: 'Gözcüler', fighters, molotov: 0, breachCharge: 0 };
      // Gözcüler kapıya dayanmaz: fark edilme şansı yarı yarıya.
      const seen = rng.chance(detectionChance(squad, rivalSnapshot(rival, day)) * 0.5);
      if (seen) {
        rival.grudge = Math.min(100, rival.grudge + 10);
        rival.knowsYou = true;
        entries.push({
          tone: 'bad',
          text: `${who}, ${rival.name} çevresinde fark edildi ve kaçtı. Artık seni tanıyorlar.`,
          tag: 'raid',
        });
      } else {
        rival.intelUntil = day + RAID.intelDays;
        entries.push({
          tone: 'good',
          text: `${who}, ${rival.name} sığınağını gözetledi: kapıları, tuzakları ve nöbet düzeni not edildi (${RAID.intelDays} gün geçerli).`,
          tag: 'raid',
        });
        xpGain(5);
      }
      continue;
    }

    const sabotageOnly = members.every((m) => m.orders.night.kind === 'raidPlayer' && m.orders.night.mode === 'sabotage');
    if (sabotageOnly) {
      for (const m of members) m.fatigue = clamp(m.fatigue + RAID.scoutFatigue + 3);
      rival.defense.bearTrap = Math.max(0, rival.defense.bearTrap - 1);
      rival.defense.barricade = Math.max(0, rival.defense.barricade - 1);
      rival.intelUntil = day + RAID.intelDays;
      entries.push({
        tone: 'good',
        text: `${who}, ${rival.name} sığınağının dış tuzak ve barikatlarını sabote etti.`,
        tag: 'raid',
      });
      xpGain(7);
      continue;
    }

    // Yanlarına aldıkları tek kullanımlıklar depodan düşer; kullanılmayan geri gelir.
    let wantMolotov = 0;
    let wantCharge = 0;
    for (const m of members) {
      if (m.orders.night.kind !== 'raidPlayer') continue;
      wantMolotov += m.orders.night.kit?.molotov ?? 0;
      wantCharge += m.orders.night.kit?.breachCharge ?? 0;
    }
    const molotov = Math.min(wantMolotov, count(inv, 'molotov'));
    const breachCharge = Math.min(wantCharge, count(inv, 'breachCharge'));
    const squad: AttackSquad = { name: 'Ekibin', fighters, molotov, breachCharge };
    const snap = rivalSnapshot(rival, day);
    const out = resolveRaid(squad, snap, rng, { defenseLootCap: false });
    removeItem(inv, 'molotov', out.spent.attacker.molotov);
    removeItem(inv, 'breachCharge', out.spent.attacker.breachCharge);

    for (const m of members) {
      m.fatigue = clamp(m.fatigue + RAID.fatigue);
      const w = alloc.scavengers[m.id];
      if (w && w.weapon !== 'none') {
        if (out.breached) spendAmmo(ctx, w.weapon, w.hasAmmo);
        durability[w.weapon] = Math.max(10, (durability[w.weapon] ?? 100) - rng.int(6, 12));
      }
      if (m.equipment.tool !== 'none') durability[m.equipment.tool] = Math.max(10, (durability[m.equipment.tool] ?? 100) - rng.int(6, 12));
    }
    for (const h of out.attackerHurt) {
      const m = members.find((x) => x.id === h.id);
      if (m) applyDamage(m, h.damage);
    }

    // Hedef sığınakta harcananlar
    rival.defense.bearTrap = Math.max(0, rival.defense.bearTrap - out.spent.defender.bearTrap);
    rival.defense.molotov = Math.max(0, rival.defense.molotov - out.spent.defender.molotov);
    for (const [id, q] of Object.entries(out.spent.defender.ammo) as [ItemId, number][]) {
      rival.stash[id] = Math.max(0, (rival.stash[id] ?? 0) - q);
    }
    rival.grudge = Math.min(100, rival.grudge + (out.identified ? RAID.grudge.identified : RAID.grudge.anonymous));
    if (out.identified) rival.knowsYou = true;

    const beats = raidBeats(out, who, rival.name);
    const hurtText =
      out.attackerHurt.length > 0 ? ` Yaralananlar: ${out.attackerHurt.map((h) => `${h.name} (-${h.damage})`).join(', ')}.` : '';
    if (out.success) {
      for (const [id, q] of Object.entries(out.loot) as [ItemId, number][]) {
        rival.stash[id] = Math.max(0, (rival.stash[id] ?? 0) - q);
        addItem(inv, id, q);
      }
      rival.shieldUntil = day + RAID.shieldDays;
      rival.lastRaidedDay = day;
      const moral = rival.tier === 1 ? RAID.moral.tier1 : rival.tier === 2 ? RAID.moral.tier2 : RAID.moral.tier3;
      ctx.moralRecord += moral;
      ctx.moralDeltaToday += moral;
      for (const c of active()) {
        if (c.traits.includes('empathetic')) c.morale = clamp(c.morale - 8);
        else if (c.traits.includes('selfish') || c.traits.includes('cynic')) c.morale = clamp(c.morale + 3);
      }
      const loot = itemsText(out.loot);
      entries.push({
        tone: 'good',
        text: `${who}, ${rival.name} baskınını kazandı (%${Math.round(out.winChance * 100)}). ${beats.join(' ')} Getirilen: ${loot || 'kayda değer bir şey yok'}.${out.hiddenSaved > 0 ? ' Bir kısmını bulamadılar; zulaları varmış.' : ''}${hurtText}`,
        tag: 'raid',
        ...(Object.keys(out.loot).length > 0 ? { items: { ...out.loot }, itemKind: 'loot' as const } : {}),
      });
      entries.push({
        tone: 'event',
        text: out.identified
          ? `${rival.leader} kimin geldiğini gördü. ${rival.name} bunu unutmayacak.`
          : `${rival.name} saldıranların kim olduğunu bilmiyor; şimdilik.`,
        tag: 'raid',
      });
      xpGain(10);
    } else {
      for (const m of members) m.morale = clamp(m.morale - 6);
      entries.push({
        tone: 'bad',
        text: out.breached
          ? `${who}, ${rival.name} baskınında püskürtüldü (%${Math.round(out.winChance * 100)} şansla girdiler). ${beats.join(' ')}${hurtText}`
          : `${who}, ${rival.name} kapısını aşamadan geri çekildi. ${beats.join(' ')}${hurtText}`,
        tag: 'raid',
      });
      if (out.identified) {
        entries.push({ tone: 'event', text: `${rival.leader} saldıranları tanıdı; kin besliyorlar.`, tag: 'raid' });
      }
    }
  }
}

/** 4d. Sığınağa gece baskını: şehir yağmacıları ya da kin besleyen bir sığınak. */
export function homeRaidPhase(ctx: TurnContext): void {
  const { rng, day, prevState, entries, inv, structures, characters, xpGain } = ctx;
  const { powerStorage, alloc } = ctx;

  const snapState = { ...prevState, characters, structures, powerStorage, inventory: inv };
  let npcRaided = false;
  const defense = homeDefense(snapState, alloc);
  const nobodyHome = defense.guards.length + defense.sleepers.length === 0;
  // Ortak şehirde gece baskınlarının bir kısmını artık öbür sığınaklar yapıyor: sokak yağmacıları seyrekleşir.
  const baseChance = raidChance(prevState, nobodyHome) * (prevState.sharedCity ? SHARED_CITY.npcRaidMult : 1);
  // İz bırakan dönüşler bu gecenin baskın olasılığını artırır (koruma varsa etkisiz).
  const trailBonus = baseChance > 0 ? ctx.trail * NIGHT_MISSIONS.trail.raidPerTrail : 0;
  let rChance = trailBonus > 0 ? Math.min(NIGHT_MISSIONS.trail.maxRaid, baseChance + trailBonus) : baseChance;
  const followed = trailBonus > 0;
  // Kin besleyen sığınak misilleme fırsatı kollar.
  const avenger = ctx.rivals
    .filter((r) => r.knowsYou && r.grudge >= RAID.grudge.retaliate)
    .sort((a, b) => b.grudge - a.grudge)[0];
  if (avenger && baseChance > 0) rChance = Math.min(0.85, rChance + RAID.retaliationChance);

  const profile = difficultyProfile(prevState);
  if (day > profile.raidGraceDays && rng.chance(rChance)) {
    const revenge = Boolean(avenger) && rng.chance(0.6);
    const squad = revenge ? rivalSquad(avenger!, day) : npcRaiders(day, rng, profile.id);
    // Silah dağıtımı turun başındaki duruma göre; baskın anındaki depo ile yeniden kurulur.
    const snap = homeSnapshot({ ...snapState, inventory: inv }, alloc ?? allocateWeapons(snapState));
    const stance = nightStanceMods(prevState);
    const out = resolveRaid(squad, snap, rng, { defenseMult: stance.defenseMult, lootMult: stance.lootMult });
    npcRaided = true;
    if (prevState.nightStance === 'ambush') {
      entries.push({ tone: 'good', text: 'Kapıdaki pusu işe yaradı: yaklaşan yağmacılar karanlıkta karşılandı, yaralı geri çekilenler oldu.', tag: 'defense' });
    }

    removeItem(inv, 'bearTrap', out.spent.defender.bearTrap);
    removeItem(inv, 'molotov', out.spent.defender.molotov);
    for (const [id, q] of Object.entries(out.spent.defender.ammo) as [ItemId, number][]) removeItem(inv, id, q);
    for (const h of out.defenderHurt) {
      const c = characters.find((x) => x.id === h.id);
      if (c) applyDamage(c, h.damage);
    }
    // Kapıda silah sesi ya da içeride boğuşma: uyuyanlar ayağa kalkar, gecenin dinlenmesi yarım kalır.
    if (out.detected || out.breached) {
      for (const c of characters) {
        if (c.status === 'active' && c.orders.night.kind === 'sleep') c.fatigue = clamp(c.fatigue + SLEEP.raidWake);
      }
    }

    const attackers = revenge ? `${avenger!.name} (${avenger!.leader})` : followed ? 'İzleri sürüp gelen yağmacılar' : 'Yağmacılar';
    const beats = raidBeats(out, attackers, 'Nöbetçiler');
    const hurtText =
      out.defenderHurt.length > 0 ? ` Yaralananlar: ${out.defenderHurt.map((h) => `${h.name} (-${h.damage})`).join(', ')}.` : '';

    if (!out.success) {
      entries.push({
        tone: 'good',
        text: out.breached
          ? `${attackers} gece kapıya dayandı ama püskürtüldü (savunma ${out.defensePower.toFixed(1)}, saldırı ${out.attackPower.toFixed(1)}). ${beats.join(' ')}${hurtText}`
          : `${attackers} gece kapını zorladı ama giremedi. ${beats.join(' ')}`,
        tag: 'defense',
      });
      if (out.identified && !revenge && (structures.trapAlarm ?? 0) > 0) {
        entries.push({ tone: 'event', text: 'Alarm saldırganların izini ve yüzlerini kaydetti.', tag: 'defense' });
      }
      xpGain(8);
    } else {
      // Ganimet dövüşten önceki depodan hesaplanır; savunmada harcanan mermi, molotof ve tuzak artık yoktur.
      // Kalandan fazlası çalınamaz; rapor, gece günlüğü ve intikamcının deposu aynı gerçek sayıyı görür.
      for (const [id, q] of Object.entries(out.loot) as [ItemId, number][]) {
        const taken = Math.min(q, count(inv, id));
        if (taken > 0) removeItem(inv, id, taken);
        if (taken > 0) out.loot[id] = taken;
        else delete out.loot[id];
      }
      for (const c of characters) {
        if (c.status !== 'active' || c.id in alloc.scavengers) continue;
        c.morale = clamp(c.morale - (c.traits.includes('coward') ? 14 : 8));
      }
      const stolen = itemsText(out.loot);
      const defSavedNote =
        out.savedByDefense > 0 ? ` Savunma direnci ${out.savedByDefense} parçanın daha çalınmasını önledi.` : '';
      entries.push({
        tone: 'bad',
        text: stolen
          ? `${attackers} savunmayı aştı! ${beats.join(' ')} Depodan çalınanlar: ${stolen}.${defSavedNote}${out.hiddenSaved > 0 ? ` Zuladaki ${out.hiddenSaved} parça bulunamadı.` : ''}${hurtText}`
          : `${attackers} bodruma sızdı ama savunma direnci sayesinde depodan hiçbir şey çalamadan kaçtı.${hurtText}`,
        tag: 'defense',
        ...(Object.keys(out.loot).length > 0 ? { items: { ...out.loot }, itemKind: 'stolen' as const } : {}),
      });
    }

    ctx.nightLog.homeRaid = {
      attackers,
      revenge,
      size: squad.fighters.length,
      detected: out.detected,
      breached: out.breached,
      success: out.success,
      molotov: out.spent.attacker.molotov + out.spent.defender.molotov,
      charge: out.spent.attacker.breachCharge,
      trapped: out.trapped.bearTrap + out.trapped.shock + (out.trapped.wire > 0 ? 1 : 0),
      hurt: out.defenderHurt.map((h) => h.id),
      stolen: Object.values(out.loot).reduce((a, q) => a + (q ?? 0), 0),
      stolenItems: { ...out.loot },
      savedByDefense: out.savedByDefense,
      hiddenSaved: out.hiddenSaved,
    };

    if (revenge && avenger) {
      avenger.grudge = Math.max(0, avenger.grudge - 35);
      if (out.success) for (const [id, q] of Object.entries(out.loot) as [ItemId, number][]) addItem(avenger.stash, id, q);
    }
  }

  stanceUpkeep(ctx, npcRaided);
  rivalWarPhase(ctx);
  rivalUpkeep(ctx.rivals, day, rng);
}

/**
 * Gece duruşunun bedeli: uyanık nöbette evdekiler az uyur; pusu kurulup kimse gelmezse bekleyenler
 * boşuna yorulur ve morali düşer. (Saklamanın bedeli gündüz atölye işindedir, bkz. day.ts.)
 */
function stanceUpkeep(ctx: TurnContext, npcRaided: boolean): void {
  const { prevState, characters, alloc, entries } = ctx;
  const st = prevState.nightStance;
  if (!st || st === 'none') return;
  const home = characters.filter((c) => c.status === 'active' && !(c.id in alloc.scavengers));
  if (home.length === 0) return;
  const mods = nightStanceMods(prevState);
  if (mods.homeFatigue > 0) for (const c of home) c.fatigue = clamp(c.fatigue + mods.homeFatigue);
  if (st === 'ambush') {
    const pvpHit = (prevState.sharedCity?.pvpEntries ?? []).some((e) => e.tag === 'defense');
    if (!npcRaided && !pvpHit) {
      for (const c of home) {
        c.fatigue = clamp(c.fatigue + NIGHT_STANCE.ambush.idleFatigue);
        c.morale = clamp(c.morale - NIGHT_STANCE.ambush.idleMorale);
      }
      entries.push({ tone: 'neutral', text: 'Bütün gece kapıda pusuda beklendi; kimse gelmedi. Bekleyenler yorgun ve sinirli.', tag: 'defense' });
    }
  }
}

/**
 * Şehrin öbür sığınakları da gece baskın yer: yağmacılar ya da güçlü bir komşu, zayıf bir
 * sığınağın kapısına dayanır. Oyuncu bunu uzaktan gelen seslerden ve sabah söylentisinden öğrenir.
 */
function rivalWarPhase(ctx: TurnContext): void {
  const { rng, day, entries, rivals } = ctx;
  if (day <= RAID_GRACE_DAYS || rivals.length === 0) return;
  const lvl = nightThreat(day).level;
  if (!rng.chance(RAID.rivalWar.base + RAID.rivalWar.perThreat * (lvl - 1))) return;

  const open = rivals.filter((r) => r.shieldUntil < day);
  if (open.length === 0) return;
  // Zayıf sığınaklar daha sık hedef olur.
  const weighted = open.flatMap((r) => Array.from({ length: 4 - Math.min(3, r.tier) }, () => r));
  const target = rng.pick(weighted);
  const strongerRivals = rivals.filter((r) => r.id !== target.id && r.tier > target.tier && r.grudge < 100);
  const byRival = strongerRivals.length > 0 && !rng.chance(RAID.rivalWar.npcShare);
  const attacker = byRival ? rng.pick(strongerRivals) : null;
  const squad = attacker ? rivalSquad(attacker, day) : npcRaiders(day, rng);
  const out = resolveRaid(squad, rivalSnapshot(target, day), rng, { defenseLootCap: false });

  target.defense.bearTrap = Math.max(0, target.defense.bearTrap - out.spent.defender.bearTrap);
  target.defense.molotov = Math.max(0, target.defense.molotov - out.spent.defender.molotov);
  const who = attacker ? attacker.name : 'Yağmacılar';
  const where = DISTRICTS[target.district]?.name ?? 'şehir';
  if (out.success) {
    for (const [id, q] of Object.entries(out.loot) as [ItemId, number][]) {
      target.stash[id] = Math.max(0, (target.stash[id] ?? 0) - q);
      if (attacker) addItem(attacker.stash, id, q);
    }
    target.shieldUntil = day + RAID.shieldDays;
    target.lastRaidedDay = day;
  }
  ctx.nightLog.rivalRaids.push({ targetId: target.id, attacker: who, success: out.success });
  entries.push({
    tone: 'event',
    text: out.success
      ? `Gece ${where} tarafından silah sesleri geldi. ${who}, ${target.name} sığınağını yağmaladı; ${target.leader} ve ekibi sabaha yaralarını sarıyordu.`
      : `Gece ${where} tarafında çatışma vardı. ${who}, ${target.name} kapısına dayandı ama ${out.breached ? 'içeride savunanlara yenildi' : 'kapıyı aşamadı'}.`,
    tag: 'raid',
  });
}

/** Bot sığınakların gecelik bakımı: kin söner, depo yavaşça dolar, tüketilen tuzaklar yenilenir. */
function rivalUpkeep(rivals: RivalShelter[], day: number, rng: TurnContext['rng']): void {
  for (const r of rivals) {
    r.grudge = Math.max(0, r.grudge - RAID.grudge.decay);
    if (rng.chance(RAID.restock * r.tier)) {
      const keys = Object.keys(r.stash) as ItemId[];
      if (keys.length > 0) addItem(r.stash, rng.pick(keys), 1);
    }
    if (day % 6 === 0) {
      r.defense.bearTrap = Math.min(r.defense.bearTrap + 1, r.tier);
      r.defense.molotov = Math.min(r.defense.molotov + 1, r.tier + 1);
    }
  }
}
