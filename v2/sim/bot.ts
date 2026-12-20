// Denge ölçümü için sezgisel oyuncu. Oyuncunun gördüğünü görür (olasılıklar, bilinen stoklar).
import { fuelNeed, LAWS, LAW_SCHEDULE, LOCATION_IDS, PEOPLE, moodOf, RES_VALUE, STRUCTURES, phaseOf, threatOf } from '../rules/content';
import { act, alive, choiceAvailable, dailyNeeds, marketOpen, marketQuote, tryAct } from '../rules/engine';
import { EVENTS_BY_ID, type Effect } from '../rules/events';
import { guiltOf, raidOdds, tripOdds } from '../rules/odds';
import type { GameState, Job, NightPlan, Person, Resource, StructureId } from '../rules/types';
import { RESOURCES } from '../rules/types';

function needWeights(s: GameState): Record<Resource, number> {
  const need = dailyNeeds(s);
  const n = alive(s).length;
  const days = (r: Resource, per: number) => (per > 0 ? s.stock[r] / per : 99);
  const w: Record<Resource, number> = { ...RES_VALUE };
  const fullFood = n * 0.9;
  if (days('food', fullFood) < 3) w.food *= 2.2;
  else if (days('food', fullFood) > 8) w.food *= 0.6;
  if (days('water', need.water) < 2) w.water *= 2.5;
  else if (days('water', need.water) > 6) w.water *= 0.4;
  const winterAhead = s.day >= 5 && s.day <= 24;
  const fuelLeft = Array.from({ length: Math.max(0, 31 - s.day) }, (_, i) => fuelNeed(s.day + i, s.structures.door > 0)).reduce((a, b) => a + b, 0);
  if (winterAhead && s.stock.fuel < Math.min(fuelLeft, 16)) w.fuel *= 2.5;
  if (!winterAhead && s.day > 24 && s.stock.fuel > 6) w.fuel *= 0.4;
  if (alive(s).some((p) => p.injury || p.sick) && s.stock.meds < 2) w.meds *= 1.6;
  else if (s.stock.meds >= 4) w.meds *= 0.3;
  if (s.stock.parts < 6) w.parts *= 1.5;
  return w;
}

const value = (st: Partial<Record<Resource, number>>, w: Record<Resource, number>) =>
  RESOURCES.reduce((a, r) => a + (st[r] ?? 0) * w[r], 0);

function effectScore(s: GameState, e: Effect, w: Record<Resource, number>): number {
  const n = alive(s).length;
  let v = value(e.stock ?? {}, w);
  v += (e.morale ?? 0) * 0.25 * n;
  for (const p of alive(s)) {
    if (e.likes?.includes(p.id)) v += 1.5;
    if (e.dislikes?.includes(p.id)) v -= 1.5;
  }
  for (const r of Object.values(e.rep ?? {})) v += (r ?? 0) * 2.5;
  if (e.recruit) v += alive(s).length < 4 ? 14 : 4;
  if (e.woundRandom) v -= 10;
  if (e.sickChance) v -= e.sickChance * n * 8 * ((s.structures.filter ?? 0) > 0 ? 0.5 : 1);
  if (e.neighborAttitude) v += e.neighborAttitude * 1.5;
  if (e.weapons) v += e.weapons * 6;
  if (e.fortify) v += e.fortify.bonus * 3;
  if (e.homeNoise) v -= e.homeNoise * 1.5;
  if (e.person) {
    const x = e.person;
    v += (x.morale ?? 0) * 0.3 + (x.health ?? 0) * 0.3;
    if (x.sick) v -= 8;
    if (x.wound) v -= 10;
    if (x.tired) v -= 1;
    if (x.xp) v += x.xp[1] * 0.6;
    if (x.leaves) v -= alive(s).length <= 3 ? 25 : 12;
  }
  return v;
}

function pickTeam(s: GameState, n: number): Person[] {
  return alive(s)
    .filter((p) => p.injury === 0 && !p.sick && p.health >= 40 && (s.laws.night !== 'volunteersOnly' || p.morale >= 35))
    .sort((a, b) => b.skills.scav + b.skills.fight * 0.5 - (a.skills.scav + a.skills.fight * 0.5) + (a.tired ? 1 : 0) - (b.tired ? 1 : 0))
    .slice(0, n);
}

function planNight(s: GameState): NightPlan {
  const w = needWeights(s);
  const crew = alive(s);
  const size = crew.length >= 3 ? 2 : crew.length === 2 ? 1 : 0;
  const team = pickTeam(s, size).map((p) => p.id);
  const empty: NightPlan = { team: [], target: null, approach: 'quiet', focus: null };
  if (!team.length) return empty;
  const focus = RESOURCES.slice().sort((a, b) => w[b] / RES_VALUE[b] - w[a] / RES_VALUE[a])[0]!;
  let best: { plan: NightPlan; ev: number } | null = null;
  for (const id of LOCATION_IDS) {
    for (const approach of ['quiet', 'fast'] as const) {
      const plan: NightPlan = { team, target: { kind: 'loc', id }, approach, focus };
      const o = tripOdds(s, plan);
      if (!o) continue;
      const gain = value(o.expected, w);
      const guilt = guiltOf(s, plan).reduce((a, g) => a + g.loss, 0) * (1 - o.caught);
      const ev = o.ok * gain + o.wounded * gain * 0.5 - o.wounded * 14 - o.caught * 40 - guilt * 0.35;
      if (!best || ev > best.ev) best = { plan, ev };
    }
  }
  const hungry = s.stock.food < crew.length * 0.5;
  if (hungry) {
    for (const n of s.neighbors.filter((x) => x.alive)) {
      const plan: NightPlan = { team, target: { kind: 'shelter', id: n.id }, approach: 'fast', focus: 'food' };
      const o = tripOdds(s, plan);
      if (o && o.ok >= 0.6) {
        const guilt = guiltOf(s, plan).reduce((a, g) => a + g.loss, 0);
        const ev = o.ok * value(o.expected, w) - o.wounded * 14 - o.caught * 60 - guilt * 0.35;
        if (!best || ev > best.ev) best = { plan, ev };
      }
    }
  }
  return best && best.ev > 3 ? best.plan : empty;
}

const BUILD_ORDER: StructureId[] = ['filter', 'stove', 'workshop', 'door', 'garden', 'radio'];

function nextBuild(s: GameState): StructureId | null {
  // Bodrumdaki uyarıyı dinler: kış yaklaşırken soba her şeyin önüne geçer.
  const order: StructureId[] = s.day >= 6 && !s.structures.stove ? ['stove', ...BUILD_ORDER.filter((x) => x !== 'stove')] : BUILD_ORDER;
  for (const id of order) {
    if (s.structures[id]) continue;
    if (id === 'door' && s.day < 6) continue;
    if (id === 'radio' && s.day > 22) continue;
    if (id === 'garden' && s.day > 18) continue;
    const prog = s.buildProgress[id] ?? 0;
    if (prog >= STRUCTURES[id].work && s.stock.parts < STRUCTURES[id].parts) continue;
    if (s.stock.parts + 2 < STRUCTURES[id].parts && prog === 0) continue;
    return id;
  }
  return null;
}

function assignJobs(s: GameState): GameState {
  const crew = alive(s);
  const need = dailyNeeds(s);
  const taken = new Set<string>();
  const set = (p: Person, job: Job) => {
    taken.add(p.id);
    const r = tryAct(s, { type: 'assign', person: p.id, job });
    if (r.ok) s = r.state;
  };
  for (const p of crew) if (p.injury >= 2 || p.health < 38) set(p, { kind: 'rest' });
  const patients = crew.filter((p) => p.injury > 0 || p.sick);
  if (patients.length) {
    const nurse = crew.filter((p) => !taken.has(p.id) && !patients.includes(p)).sort((a, b) => b.skills.care - a.skills.care)[0];
    if (nurse && (nurse.skills.care >= 1 || patients.some((p) => p.injury >= 2))) set(nurse, { kind: 'care' });
  }
  const free = () => crew.filter((p) => !taken.has(p.id));
  // Çökkün ya da kırılmış biri varsa en iyi bakım becerisi olan onunla konuşur.
  const low = crew.filter((p) => moodOf(p.morale) === 'broken' || p.morale < 18);
  if (low.length) {
    const p = free().filter((x) => !low.includes(x)).sort((a, b) => b.skills.care - a.skills.care)[0];
    if (p) set(p, { kind: 'comfort' });
  }
  const waterLow = s.stock.water < need.water * 2.5;
  if (waterLow || (s.structures.garden && s.day > 10)) {
    // Su taşıyacak kişi dinlenmiş olsun (nöbetten ya da seferden yorgun gelen yarım iş çıkarır).
    const p = free().sort((a, b) => Number(a.tired) - Number(b.tired) || a.skills.craft - b.skills.craft)[0];
    if (p) set(p, { kind: 'chores' });
  }
  const build = nextBuild(s);
  if (build) {
    const p = free().sort((a, b) => (b.skills.craft + 1) * (b.tired ? 0.5 : 1) - (a.skills.craft + 1) * (a.tired ? 0.5 : 1))[0];
    if (p) set(p, { kind: 'build', target: build });
  }
  if (s.structures.workshop) {
    const trapNeed = (phaseOf(s.day) === 'final' || raidOdds(s).chance >= 0.1) && (s.gear.traps ?? 0) < 2;
    const target = s.stock.meds < 2 ? 'meds' : trapNeed ? 'trap' : s.gear.weapons < 1 && s.day > 10 ? 'weapon' : s.gear.tools < 1 ? 'tool' : null;
    const p = free().sort((a, b) => b.skills.craft - a.skills.craft)[0];
    if (target && p && s.stock.parts >= 3) set(p, { kind: 'craft', target });
  }
  const stale = LOCATION_IDS.filter((id) => s.day - s.locations[id].knownDay > 5 || s.locations[id].knownDay < 0);
  if (stale.length > 6 && s.day % 3 === 1) {
    const p = free().sort((a, b) => b.skills.scav - a.skills.scav)[0];
    if (p) set(p, { kind: 'scout', target: stale[0]! });
  }
  for (const p of free()) set(p, p.morale < 35 || p.tired ? { kind: 'rest' } : { kind: 'chores' });
  return s;
}

export function botDay(s0: GameState): GameState {
  let s = s0;
  if (s.pendingLaw) {
    const opts = LAW_SCHEDULE.find((l) => l.slot === s.pendingLaw)!.options;
    const crew = alive(s);
    const sc = (id: (typeof opts)[number]) =>
      crew.filter((p) => LAWS[id].likes.includes(p.id)).length - crew.filter((p) => LAWS[id].dislikes.includes(p.id)).length;
    s = act(s, { type: 'chooseLaw', law: sc(opts[1]) > sc(opts[0]) ? opts[1] : opts[0] });
  }
  if (s.pendingEvent) {
    const ev = EVENTS_BY_ID[s.pendingEvent.id]!;
    const w = needWeights(s);
    let bestI = -1;
    let bestV = -Infinity;
    ev.choices.forEach((c, i) => {
      if (!choiceAvailable(s, c)) return;
      const v = c.gamble ? c.gamble.p * effectScore(s, c.gamble.win, w) + (1 - c.gamble.p) * effectScore(s, c.gamble.lose, w) : effectScore(s, c.effect!, w);
      if (v > bestV) {
        bestV = v;
        bestI = i;
      }
    });
    s = act(s, { type: 'chooseEvent', choice: bestI });
  }
  for (const p of alive(s)) {
    if (s.stock.meds < 1) break;
    if (p.injury >= 2 || (p.sick && p.health < 55) || (p.injury === 1 && p.health < 40)) s = act(s, { type: 'useMeds', person: p.id });
  }
  const need = dailyNeeds({ ...s, ration: 2 });
  s = act(s, { type: 'setRation', level: s.stock.food >= need.food * 2 ? 2 : s.stock.food > 0 ? 1 : 1 });
  // Komşuyla takas: fazla yakıt/su varsa yiyecekle değiş.
  for (const n of s.neighbors) {
    if (!n.alive || n.attitude <= -2) continue;
    if (s.stock.food < alive(s).length * 2 && s.stock.parts > 8 && n.food > 4) {
      const r = tryAct(s, { type: 'trade', neighbor: n.id, give: 'parts', giveN: 4, get: 'food' });
      if (r.ok) s = r.state;
    }
  }
  // Seyyar tüccar: kışa yakıt, yaralı varsa ilaç; fazla sudan ve parçadan öder.
  if (marketOpen(s) && s.market) {
    const want: Resource[] = [];
    if (s.day <= 22 && s.stock.fuel < 14) want.push('fuel');
    if (alive(s).some((p) => p.injury || p.sick) && s.stock.meds < 2) want.push('meds');
    for (const get of want) {
      for (const give of ['water', 'parts', 'food'] as Resource[]) {
        const spare = give === 'water' ? s.stock.water - dailyNeeds(s).water * 3 : give === 'parts' ? s.stock.parts - 8 : s.stock.food - alive(s).length * 4;
        const n = Math.floor(spare);
        if (n < 2) continue;
        if (marketQuote(s, give, n, get) < 1) continue;
        const r = tryAct(s, { type: 'market', give, giveN: n, get });
        if (r.ok) {
          s = r.state;
          break;
        }
      }
    }
  }
  // Bolluk varsa dost olmaya yakın komşuyu ittifaka taşı (baskında yardıma gelir).
  for (const n of s.neighbors) {
    if (n.alive && n.attitude === 1 && s.stock.food > alive(s).length * 5) {
      const r = tryAct(s, { type: 'gift', neighbor: n.id, res: 'food', n: 2 });
      if (r.ok) s = r.state;
    }
  }
  // Aç ve düşman komşuyu yatıştır.
  for (const n of s.neighbors) {
    if (n.alive && n.attitude <= -2 && s.stock.food > alive(s).length * 3) {
      const r = tryAct(s, { type: 'gift', neighbor: n.id, res: 'food', n: 3 });
      if (r.ok) s = r.state;
    }
  }
  s = assignJobs(s);
  const plan = planNight(s);
  s = act(s, { type: 'planNight', plan });
  const ro = raidOdds(s);
  const homeCrew = alive(s).filter((p) => !plan.team.includes(p.id) && p.injury < 2);
  const guards = ro.chance >= 0.1 || threatOf(s.day) >= 2 || phaseOf(s.day) === 'final' ? homeCrew.sort((a, b) => b.skills.fight - a.skills.fight).slice(0, 1) : [];
  s = act(s, { type: 'setGuards', ids: guards.map((p) => p.id) });
  void PEOPLE;
  return act(s, { type: 'endDay' });
}
