// Kuşatma v2 kural motoru: yeni oyun, eylemler ve günün çözümü.
// Saf ve belirlenimci: aynı tohum ve aynı eylemler hep aynı sonucu verir.
import {
  CALENDAR_EVENTS,
  EVENT_CHANCE,
  EVENTS,
  EVENTS_BY_ID,
  fillName,
  type Choice,
  type Effect,
} from './events';
import { ablative, locative } from './ek';
import {
  COMFORT,
  CRAFTS,
  ITEM_VALUE,
  MARKET_EVERY,
  MARKET_SPREAD,
  MAX_TRAPS,
  SEASON_PRICE,
  type MarketItem,
  DIFFICULTY,
  MOOD,
  moodOf,
  type Mood,
  FIXED_BONDS,
  HOME_DISTRICT,
  LAW_SCHEDULE,
  LAWS,
  LOCATION_IDS,
  LOCATION_REGEN,
  LOCATIONS,
  NEEDS,
  NEIGHBOR_START,
  PEOPLE,
  PERSON_IDS,
  RES_VALUE,
  SEASON_DAYS,
  SKILL_XP,
  START_CREW,
  START_STOCK,
  STRUCTURES,
  MAX_TEAM,
  bondKey,
  fuelNeed,
  phaseOf,
  threatOf,
} from './content';
import { allies, guiltOf, homeDefense, hostileNeighbor, raidAttackBase, raidOdds, round2, takeLoot, teamOf, tripOdds } from './odds';
import { Rng } from './rng';
import type {
  Action,
  DeathCause,
  DistrictId,
  GameState,
  Job,
  LocationId,
  LogEntry,
  Person,
  PersonId,
  Resource,
  Skill,
  Stock,
} from './types';
import { RESOURCES, SKILLS } from './types';

export class ActionError extends Error {}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const emptyStock = (): Stock => ({ food: 0, water: 0, fuel: 0, meds: 0, parts: 0 });

export const alive = (s: GameState) => s.people.filter((p) => p.status === 'ok');
export const personOf = (s: GameState, id: PersonId) => s.people.find((p) => p.id === id);
const hasPerk = (s: GameState, perk: string) =>
  alive(s).some((p) => PEOPLE[p.id].perk === perk && p.injury < 2);

function makePerson(id: PersonId, rng: Rng): Person {
  const def = PEOPLE[id];
  const xp = Object.fromEntries(SKILLS.map((k) => [k, SKILL_XP[def.skills[k]] ?? 0])) as Record<Skill, number>;
  return {
    id,
    name: def.name,
    health: 75 + rng.int(0, 15),
    morale: 55 + rng.int(0, 15),
    injury: 0,
    sick: false,
    tired: false,
    status: 'ok',
    skills: { ...def.skills },
    xp,
    job: { kind: 'rest' },
  };
}

export function newGame(seed: number, difficulty: GameState['difficulty'] = 'normal', crew?: PersonId[]): GameState {
  const rng = new Rng(seed);
  const ids = crew ?? rng.shuffle(PERSON_IDS).slice(0, START_CREW);
  const bonds: Record<string, number> = {};
  for (let i = 0; i < PERSON_IDS.length; i++)
    for (let j = i + 1; j < PERSON_IDS.length; j++) {
      const k = bondKey(PERSON_IDS[i]!, PERSON_IDS[j]!);
      bonds[k] = FIXED_BONDS[k] ?? rng.pick([-1, 0, 0, 0, 1]);
    }
  const k = DIFFICULTY[difficulty].stock;
  const stock = emptyStock();
  for (const r of RESOURCES) stock[r] = Math.round(START_STOCK[r] * k);
  const locations = Object.fromEntries(
    LOCATION_IDS.map((id) => {
      const def = LOCATIONS[id];
      const home = def.district === HOME_DISTRICT;
      return [id, { pool: { ...def.pool }, knownDay: home ? 0 : -1, knownPool: home ? { ...def.pool } : emptyStock() }];
    }),
  ) as GameState['locations'];
  const s: GameState = {
    seed,
    rngState: 0,
    day: 1,
    difficulty,
    over: null,
    stock,
    gear: { weapons: 0, tools: 0, traps: 0 },
    market: null,
    people: ids.map((id) => makePerson(id, rng)),
    bonds,
    structures: { stove: 0, filter: 0, door: 0, garden: 0, workshop: 0, radio: 0 },
    buildProgress: {},
    craftProgress: {},
    gardenDay: null,
    fortify: null,
    ration: 2,
    rep: { military: 0, gang: 0, neighbors: 0 },
    noise: { oldQuarter: 0, marketSq: 0, centralBlvd: 0, riverbank: 0, industrial: 0 },
    locations,
    neighbors: NEIGHBOR_START.map((n) => ({ ...n })),
    night: { team: [], target: null, approach: 'quiet', focus: null },
    guards: [],
    laws: {},
    pendingLaw: null,
    pendingEvent: null,
    usedEvents: [],
    memories: [],
    forecast: [],
    log: [],
    stats: { tripsOk: 0, tripsWounded: 0, tripsCaught: 0, raidsRepelled: 0, raidsLost: 0 },
  };
  s.rngState = rng.currentState;
  log(s, 'info', 'Şehir kuşatıldı. Bodrumda üç kişisiniz. Telsizdeki son habere göre ateşkes otuz gün sonra.');
  return s;
}

function log(s: GameState, kind: LogEntry['kind'], text: string) {
  s.log.push({ day: s.day, kind, text });
}

const clone = (s: GameState): GameState => structuredClone(s);

// ---------- Eylemler ----------

export function tryAct(s: GameState, a: Action): { ok: true; state: GameState } | { ok: false; error: string; state: GameState } {
  try {
    return { ok: true, state: act(s, a) };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message, state: s };
    throw e;
  }
}

export function act(prev: GameState, a: Action): GameState {
  if (prev.over) throw new ActionError('Sezon bitti.');
  const s = clone(prev);
  switch (a.type) {
    case 'assign': {
      const p = livingPerson(s, a.person);
      validateJob(s, p, a.job);
      p.job = a.job;
      return s;
    }
    case 'setRation':
      s.ration = a.level;
      return s;
    case 'planNight': {
      const { plan } = a;
      if (plan.team.length > MAX_TEAM) throw new ActionError(`Gece en fazla ${MAX_TEAM} kişi çıkabilir.`);
      if (new Set(plan.team).size !== plan.team.length) throw new ActionError('Aynı kişi iki kez seçilemez.');
      for (const id of plan.team) {
        const p = livingPerson(s, id);
        if (p.injury >= 2) throw new ActionError(`${p.name} ağır yaralı, dışarı çıkamaz.`);
        if (s.laws.night === 'volunteersOnly' && p.morale < 35)
          throw new ActionError(`${p.name} gönüllü değil (moral 35 altında).`);
      }
      if (plan.target?.kind === 'shelter') {
        const tid = plan.target.id;
        const n = s.neighbors.find((x) => x.id === tid);
        if (!n?.alive) throw new ActionError('Bu sığınak artık yok.');
      }
      s.night = { ...plan, team: [...plan.team] };
      s.guards = s.guards.filter((g) => !plan.team.includes(g));
      return s;
    }
    case 'setGuards': {
      for (const id of a.ids) {
        const p = livingPerson(s, id);
        if (p.injury >= 2) throw new ActionError(`${p.name} ağır yaralı, nöbet tutamaz.`);
      }
      s.guards = [...new Set(a.ids)];
      s.night.team = s.night.team.filter((t) => !s.guards.includes(t));
      return s;
    }
    case 'chooseEvent': {
      if (!s.pendingEvent) throw new ActionError('Bekleyen olay yok.');
      const ev = EVENTS_BY_ID[s.pendingEvent.id]!;
      const choice = ev.choices[a.choice];
      if (!choice) throw new ActionError('Geçersiz seçim.');
      if (!choiceAvailable(s, choice)) throw new ActionError('Bunun için yeterli malzeme yok.');
      const rng = new Rng(s.rngState);
      const eff = choice.gamble ? (rng.chance(choice.gamble.p) ? choice.gamble.win : choice.gamble.lose) : choice.effect!;
      const who = s.pendingEvent.person ? s.people.find((p) => p.id === s.pendingEvent!.person) : undefined;
      applyEffect(s, eff, rng, s.pendingEvent.subject, who);
      log(s, 'event', fillName(`${ev.title}: ${eff.text}`, who?.name));
      s.pendingEvent = null;
      s.rngState = rng.currentState;
      return s;
    }
    case 'chooseLaw': {
      if (!s.pendingLaw) throw new ActionError('Bekleyen kural yok.');
      const law = LAWS[a.law];
      if (!law || law.slot !== s.pendingLaw) throw new ActionError('Bu kural şimdi seçilemez.');
      s.laws[law.slot] = law.id;
      for (const p of alive(s)) {
        if (law.likes.includes(p.id)) p.morale = clamp(p.morale + 8, 0, 100);
        if (law.dislikes.includes(p.id)) p.morale = clamp(p.morale - 8, 0, 100);
      }
      if (law.id === 'closedDoor') addRep(s, 'neighbors', -1);
      if (law.id === 'openDoor') addRep(s, 'neighbors', 1);
      log(s, 'law', `Ev kuralı: ${law.name}.`);
      s.pendingLaw = null;
      return s;
    }
    case 'trade': {
      const n = s.neighbors.find((x) => x.id === a.neighbor);
      if (!n?.alive) throw new ActionError('Bu sığınak artık yok.');
      if (n.attitude <= -2) throw new ActionError(`${n.name} sizinle takas etmiyor.`);
      if (a.get !== 'food' && a.get !== 'parts') throw new ActionError('Komşular yalnız yiyecek ya da parça verebilir.');
      if (a.giveN <= 0 || s.stock[a.give] < a.giveN) throw new ActionError('Verecek kadar yok.');
      const got = tradeQuote(s, a.neighbor, a.give, a.giveN, a.get);
      if (got <= 0) throw new ActionError('Bu takas karşılığında bir şey alamazsınız.');
      if (n[a.get] < got) throw new ActionError(`${n.name} elinde o kadar yok.`);
      s.stock[a.give] = round2(s.stock[a.give] - a.giveN);
      s.stock[a.get] = round2(s.stock[a.get] + got);
      n[a.get] = round2(n[a.get] - got);
      if (a.give === 'food') n.food = round2(n.food + a.giveN);
      if (a.give === 'parts') n.parts = round2(n.parts + a.giveN);
      log(s, 'info', `${n.name} ile takas: ${a.giveN} ${RES_NAME[a.give]} verip ${got} ${RES_NAME[a.get]} aldınız.`);
      return s;
    }
    case 'gift': {
      const n = s.neighbors.find((x) => x.id === a.neighbor);
      if (!n?.alive) throw new ActionError('Bu sığınak artık yok.');
      if (a.n <= 0 || s.stock[a.res] < a.n) throw new ActionError('Verecek kadar yok.');
      s.stock[a.res] = round2(s.stock[a.res] - a.n);
      if (a.res === 'food') n.food += a.n;
      if (a.res === 'parts') n.parts += a.n;
      const gain = Math.max(1, Math.floor((a.n * RES_VALUE[a.res]) / 8));
      n.attitude = clamp(n.attitude + gain, -3, 3);
      log(s, 'info', `${n.name} sığınağına ${a.n} ${RES_NAME[a.res]} gönderdiniz.`);
      return s;
    }
    case 'useMeds': {
      const p = livingPerson(s, a.person);
      if (s.stock.meds < 1) throw new ActionError('İlaç yok.');
      if (!p.sick && !p.injury) throw new ActionError(`${p.name} ilaca ihtiyaç duymuyor.`);
      s.stock.meds = round2(s.stock.meds - 1);
      const medic = hasPerk(s, 'medic');
      if (p.sick) p.sick = false;
      else p.injury = (p.injury - 1) as 0 | 1;
      if (medic && p.injury) p.injury = (p.injury - 1) as 0 | 1;
      p.health = clamp(p.health + (medic ? 12 : 6), 0, 100);
      return s;
    }
    case 'market': {
      if (!marketOpen(s) || !s.market) throw new ActionError('Tüccar bugün yok.');
      if (a.giveN <= 0 || s.stock[a.give] < a.giveN) throw new ActionError('Verecek kadar yok.');
      if (a.give === a.get) throw new ActionError('Aynı şeyi takas edemezsin.');
      const got = marketQuote(s, a.give, a.giveN, a.get);
      if (got <= 0) throw new ActionError('Bu kadarına bir şey vermez.');
      if (s.market.stock[a.get] < got) throw new ActionError('Tüccarın elinde o kadar yok.');
      s.stock[a.give] = round2(s.stock[a.give] - a.giveN);
      s.market.stock[a.get] -= got;
      if (a.get === 'weapon') s.gear.weapons += got;
      else if (a.get === 'tool') s.gear.tools += got;
      else s.stock[a.get] = round2(s.stock[a.get] + got);
      log(s, 'info', `Tüccarla takas: ${a.giveN} ${RES_NAME[a.give]} verip ${got} ${ITEM_NAME[a.get]} aldınız.`);
      return s;
    }
    case 'endDay':
      if (s.pendingEvent) throw new ActionError('Önce sabahki olaya karar ver.');
      if (s.pendingLaw) throw new ActionError('Önce ev kuralını seç.');
      return resolveDay(s);
  }
}

export const RES_NAME: Record<Resource, string> = { food: 'yiyecek', water: 'su', fuel: 'yakıt', meds: 'ilaç', parts: 'parça' };
export const ITEM_NAME: Record<MarketItem, string> = { ...RES_NAME, weapon: 'tabanca', tool: 'levye ve çanta' };

// ---------- Seyyar tüccar ----------

/** Tüccar bugün mü geldi? Dört günde bir; çete size kin tutuyorsa (itibar ≤ -2) uğramaz. */
export function marketOpen(s: GameState): boolean {
  return !s.over && s.day % MARKET_EVERY === 0 && s.rep.gang > -2;
}
/** Tüccarın bir sonraki gelişine kaç gün var (bugünse 0). */
export function marketIn(s: GameState): number {
  return (MARKET_EVERY - (s.day % MARKET_EVERY)) % MARKET_EVERY;
}
/** Tohuma ve güne bağlı küçük oynama (zar akışını bozmaz): 0..1. */
function wobble(s: GameState, salt: string): number {
  let h = s.seed >>> 0;
  for (const ch of `${s.day}:${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  return ((h >>> 8) % 1000) / 1000;
}
/** Bir şeyin bugünkü değeri: mevsim çarpanı × ±%15 oynama. */
export function marketPrice(s: GameState, item: MarketItem): number {
  const base = item === 'weapon' || item === 'tool' ? ITEM_VALUE[item] : RES_VALUE[item] * SEASON_PRICE[phaseOf(s.day)][item];
  return round2(base * (0.85 + 0.3 * wobble(s, item)));
}
/** Verdiğine karşılık alacağın (tam sayı). Çeteyle aran iyiyse (≥1) tüccar %10 daha cömert. */
export function marketQuote(s: GameState, give: Resource, giveN: number, get: MarketItem): number {
  const friend = s.rep.gang >= 1 ? 1.1 : 1;
  return Math.floor((giveN * marketPrice(s, give) * MARKET_SPREAD.sell * friend) / (marketPrice(s, get) * MARKET_SPREAD.buy) + 1e-9);
}
/** Tüccarın getirdiği mal: kışın yakıtı az, son baskıda ilacı az. */
function marketStock(s: GameState): NonNullable<GameState['market']>['stock'] {
  const ph = phaseOf(s.day);
  const n = (lo: number, hi: number, salt: string) => lo + Math.floor(wobble(s, `stock-${salt}`) * (hi - lo + 1));
  return {
    food: n(3, 7, 'food'),
    water: n(4, 8, 'water'),
    fuel: ph === 'winter' ? n(1, 3, 'fuel') : n(4, 8, 'fuel'),
    meds: ph === 'final' ? n(0, 2, 'meds') : n(1, 3, 'meds'),
    parts: n(3, 7, 'parts'),
    weapon: wobble(s, 'gun') < 0.45 ? 1 : 0,
    tool: wobble(s, 'tool') < 0.55 ? 1 : 0,
  };
}

function livingPerson(s: GameState, id: PersonId): Person {
  const p = personOf(s, id);
  if (!p || p.status !== 'ok') throw new ActionError('Bu kişi aranızda değil.');
  return p;
}

function validateJob(s: GameState, p: Person, job: Job) {
  if (p.injury >= 2 && job.kind !== 'rest') throw new ActionError(`${p.name} ağır yaralı, yalnız dinlenebilir.`);
  if (job.kind === 'build' && s.structures[job.target]) throw new ActionError(`${STRUCTURES[job.target].name} zaten var.`);
  if (job.kind === 'craft' && !s.structures.workshop) throw new ActionError('Önce atölye kurulmalı.');
  if (job.kind === 'scout' && !LOCATIONS[job.target]) throw new ActionError('Böyle bir yer yok.');
}

export function choiceAvailable(s: GameState, c: Choice): boolean {
  if (!c.requires) return true;
  for (const [k, v] of Object.entries(c.requires)) {
    if (k === 'weapons') {
      if (s.gear.weapons < (v ?? 0)) return false;
    } else if (s.stock[k as Resource] < (v ?? 0)) return false;
  }
  return true;
}

export function tradeQuote(s: GameState, nid: GameState['neighbors'][number]['id'], give: Resource, giveN: number, get: Resource): number {
  const n = s.neighbors.find((x) => x.id === nid);
  if (!n) return 0;
  const rate = 0.75 + 0.1 * n.attitude;
  let got = Math.round((giveN * RES_VALUE[give] * rate) / RES_VALUE[get]);
  if (got > 0 && hasPerk(s, 'trader')) got += 1;
  return got;
}

function addRep(s: GameState, f: keyof GameState['rep'], d: number) {
  s.rep[f] = clamp(s.rep[f] + d, -3, 3);
}

function applyEffect(s: GameState, e: Effect, rng: Rng, subject?: string, who?: Person) {
  if (e.stock) for (const [k, v] of Object.entries(e.stock)) s.stock[k as Resource] = round2(Math.max(0, s.stock[k as Resource] + (v ?? 0)));
  if (e.weapons) s.gear.weapons = Math.max(0, s.gear.weapons + e.weapons);
  if (e.rep) for (const [k, v] of Object.entries(e.rep)) addRep(s, k as keyof GameState['rep'], v ?? 0);
  for (const p of alive(s)) {
    let m = e.morale ?? 0;
    if (e.likes?.includes(p.id)) m += 6;
    if (e.dislikes?.includes(p.id)) m -= 6;
    p.morale = clamp(p.morale + m, 0, 100);
    if (e.health) p.health = clamp(p.health + e.health, 1, 100);
    if (e.sickChance && rng.chance((s.structures.filter ?? 0) > 0 ? e.sickChance / 2 : e.sickChance)) p.sick = true;
  }
  if (e.woundRandom) {
    const ps = alive(s).filter((p) => p.injury < 2);
    if (ps.length) {
      const p = rng.pick(ps);
      p.injury = (p.injury + 1) as 1 | 2;
      p.health = clamp(p.health - 8, 1, 100);
    }
  }
  if (e.neighborAttitude && subject) {
    const n = s.neighbors.find((x) => x.id === subject);
    if (n) n.attitude = clamp(n.attitude + e.neighborAttitude, -3, 3);
  }
  if (e.homeNoise) s.noise[HOME_DISTRICT] = clamp(s.noise[HOME_DISTRICT] + e.homeNoise, 0, 10);
  if (e.recruit) recruit(s, rng);
  if (e.person && who && who.status === 'ok') {
    const x = e.person;
    if (x.morale) who.morale = clamp(who.morale + x.morale, 0, 100);
    if (x.health) who.health = clamp(who.health + x.health, 1, 100);
    if (x.sick) who.sick = true;
    if (x.tired !== undefined) who.tired = x.tired;
    if (x.wound && who.injury < 2) {
      who.injury = (who.injury + 1) as 1 | 2;
      who.health = clamp(who.health - 8, 1, 100);
    }
    if (x.xp) gainXp(who, x.xp[0], x.xp[1]);
    if (x.leaves && alive(s).length > 1) {
      who.status = 'gone';
      who.job = { kind: 'rest' };
      s.night.team = s.night.team.filter((t) => t !== who.id);
      s.guards = s.guards.filter((t) => t !== who.id);
    }
  }
  if (e.memory) s.memories.push({ eventId: e.memory.eventId, dueDay: s.day + e.memory.inDays, subject, person: who?.id });
  if (e.fortify) s.fortify = { ...e.fortify };
}

function recruit(s: GameState, rng: Rng) {
  const free = PERSON_IDS.filter((id) => !s.people.some((p) => p.id === id));
  if (!free.length) return;
  const p = makePerson(rng.pick(free), rng);
  p.health = 55;
  s.people.push(p);
  log(s, 'info', `${p.name} (${PEOPLE[p.id].role}) aranıza katıldı.`);
}

// ---------- Günün çözümü ----------

interface DayDamage {
  [id: string]: Partial<Record<DeathCause, number>>;
}

function hurt(dmg: DayDamage, p: Person, cause: DeathCause, amount: number) {
  if (amount >= 0) {
    p.health = clamp(p.health + amount, 0, 100);
    return;
  }
  p.health = clamp(p.health + amount, 0, 100);
  const d = (dmg[p.id] ??= {});
  d[cause] = (d[cause] ?? 0) - amount;
}

function gainXp(p: Person, skill: Skill, n = 1) {
  const k = PEOPLE[p.id].perk === 'quick' ? 2 : 1;
  p.xp[skill] += n * k;
  const lvl = SKILL_XP.filter((t) => p.xp[skill] >= t).length - 1;
  if (lvl > p.skills[skill]) p.skills[skill] = Math.min(3, lvl);
}

function efficiency(p: Person) {
  return (p.tired ? 0.5 : 1) * (p.injury === 1 ? 0.7 : 1) * (p.sick ? 0.6 : 1) * Math.max(0.7, MOOD[moodOf(p.morale)].work);
}

const firstName = (n: string) => n.split(' ')[0]!;
const MOOD_RANK: Record<Mood, number> = { steady: 0, sad: 1, depressed: 2, broken: 3 };

/** Vicdan: savunmasızdan alınanın bedeli (sayılar odds.guiltOf ile aynı; arayüz önceden gösterir). */
function applyGuilt(s: GameState, opener: string): void {
  const list = guiltOf(s, s.night);
  if (!list.length) return;
  for (const g of list) {
    const p = personOf(s, g.id)!;
    p.morale = clamp(p.morale - g.loss, 0, 100);
  }
  const deep = list.filter((g) => PEOPLE[g.id].conscience === 2).map((g) => firstName(personOf(s, g.id)!.name));
  log(
    s,
    'morale',
    deep.length ? `${opener} ${deep.join(' ve ')} bütün gece uyuyamadı.` : opener,
  );
}

/** Ruh hâli değişince sabah raporuna düşen tek cümle (kim, nasıl). */
function moodLine(s: GameState, p: Person, from: Mood, to: Mood, rng: Rng): string | null {
  const n = firstName(p.name);
  if (MOOD_RANK[to] > MOOD_RANK[from] && to === 'depressed')
    return rng.pick([`${n} bugün yemeğine dokunmadı. Sorulunca "Aç değilim" dedi.`, `${n} saatlerce duvara bakarak oturdu.`, `${n} artık kimseyle konuşmuyor.`]);
  if (MOOD_RANK[to] > MOOD_RANK[from] && to === 'broken')
    return rng.pick([`${n} gece boyunca sessizce ağladı. Sabah gözleri bomboştu.`, `${n} çantasını iki kez topladı, iki kez boşalttı.`]);
  if (MOOD_RANK[from] >= 2 && MOOD_RANK[to] <= 1) return rng.pick([`${n} bugün ilk kez güldü.`, `${n} akşam yemeğinde bir şey anlattı; herkes dinledi.`]);
  void s;
  return null;
}

function resolveDay(s: GameState): GameState {
  const rng = new Rng(s.rngState);
  const dmg: DayDamage = {};
  const rested = new Set<PersonId>();
  const crew = alive(s);
  const moodBefore = new Map(crew.map((p) => [p.id, moodOf(p.morale)] as const));
  const workBoost = s.laws.share === 'workersFirst' ? 1.25 : 1;
  s.lastLoot = null;

  // 1. Gündüz işleri.
  for (const p of crew) {
    let job = p.job;
    if (p.injury >= 2) job = { kind: 'rest' };
    const mood = MOOD[moodOf(p.morale)];
    if (job.kind !== 'rest' && mood.refuse > 0 && rng.chance(mood.refuse)) {
      log(s, 'morale', `${p.name} bugün hiçbir şey yapmak istemedi, köşesinde oturdu.`);
      job = { kind: 'rest' };
    }
    const e = efficiency(p);
    switch (job.kind) {
      case 'rest':
        rested.add(p.id);
        break;
      case 'chores': {
        s.stock.water = round2(s.stock.water + (2.5 + s.structures.filter) * e);
        if (gardenReady(s)) s.stock.food = round2(s.stock.food + 1 * e);
        if (!s.structures.filter && rng.chance(0.08)) p.sick = true;
        break;
      }
      case 'build': {
        if (s.structures[job.target]) break;
        const work = ((1 + p.skills.craft) * e + (PEOPLE[p.id].perk === 'builder' ? 1 : 0)) * workBoost;
        const prog = (s.buildProgress[job.target] ?? 0) + work;
        s.buildProgress[job.target] = round2(prog);
        gainXp(p, 'craft');
        break;
      }
      case 'craft': {
        if (!s.structures.workshop) break;
        const work = (1 + p.skills.craft) * e * (PEOPLE[p.id].perk === 'tinker' ? 2 : 1) * workBoost;
        s.craftProgress[job.target] = round2((s.craftProgress[job.target] ?? 0) + work);
        gainXp(p, 'craft');
        break;
      }
      case 'care': {
        let pts = (1 + p.skills.care) * e;
        const medic = PEOPLE[p.id].perk === 'medic';
        const patients = crew
          .filter((o) => o.id !== p.id && (o.injury > 0 || (o.sick && medic)))
          .sort((a, b) => b.injury - a.injury || a.health - b.health);
        for (const o of patients) {
          if (pts < 2) break;
          if (o.injury > 0) o.injury = (o.injury - 1) as 0 | 1;
          else o.sick = false;
          pts -= 2;
        }
        for (const o of crew) if (o.id !== p.id) o.health = clamp(o.health + Math.min(pts, 2) * 2, 0, 100);
        gainXp(p, 'care');
        break;
      }
      case 'comfort': {
        // En umutsuz kişiyle bütün gün konuşur; kimse dibe vurmamışsa sohbet herkese biraz iyi gelir.
        const target = crew.filter((o) => o.id !== p.id && o.morale < 60).sort((a, b) => a.morale - b.morale)[0];
        if (target) {
          target.morale = clamp(target.morale + Math.round((COMFORT.base + COMFORT.perCare * p.skills.care) * e), 0, 100);
          const k = bondKey(p.id, target.id);
          s.bonds[k] = clamp(round2((s.bonds[k] ?? 0) + COMFORT.bond), -2, 2);
        } else for (const o of crew) if (o.id !== p.id) o.morale = clamp(o.morale + 2, 0, 100);
        p.morale = clamp(p.morale + COMFORT.self, 0, 100);
        gainXp(p, 'care');
        break;
      }
      case 'scout': {
        reveal(s, job.target);
        if (PEOPLE[p.id].perk === 'informant') {
          const unknown = LOCATION_IDS.filter((id) => id !== job.target).sort((a, b) => s.locations[a].knownDay - s.locations[b].knownDay)[0];
          if (unknown) reveal(s, unknown);
        }
        gainXp(p, 'scav');
        break;
      }
    }
  }
  finishProjects(s);

  // 2. Gece seferi.
  const outTonight = new Set<PersonId>();
  const odds = tripOdds(s, s.night);
  if (odds && s.night.target) {
    for (const p of teamOf(s, s.night)) outTonight.add(p.id);
    resolveTrip(s, odds, rng, dmg);
  }

  // 3. Komşular ve eve baskın. Nöbet tutan uyumaz: ertesi gün yorgundur.
  const guardedTonight = new Set(s.guards.filter((g) => personOf(s, g)?.status === 'ok'));
  const angry = hostileNeighbor(s);
  stepNeighbors(s, rng);
  const ro = raidOdds(s);
  if (rng.chance(ro.chance) || (angry && rng.chance(0.12))) resolveRaid(s, rng, dmg, angry?.name);

  // 4. Tüketim ve ihtiyaçlar.
  const now = alive(s);
  const n = now.length;
  if (n) {
    const cookMul = hasPerk(s, 'cook') ? 0.8 : 1;
    const foodNeed = n * NEEDS.foodPerPerson * (s.ration / 2) * cookMul;
    const foodCover = foodNeed > 0 ? Math.min(1, s.stock.food / foodNeed) : 1;
    s.stock.food = round2(Math.max(0, s.stock.food - foodNeed));
    const effRation = s.ration === 0 ? 0 : (s.ration / 2) * foodCover;
    const waterNeed = n * NEEDS.waterPerPerson;
    const waterCover = Math.min(1, s.stock.water / waterNeed);
    s.stock.water = round2(Math.max(0, s.stock.water - waterNeed));
    const winter = phaseOf(s.day) === 'winter';
    const fNeed = fuelNeed(s.day, s.structures.door > 0);
    let heatCover = 1;
    if (fNeed > 0) {
      if (s.structures.stove) {
        heatCover = Math.min(1, s.stock.fuel / fNeed);
        s.stock.fuel = round2(Math.max(0, s.stock.fuel - fNeed));
      } else heatCover = 0;
    }
    // Kışın sobanın üstünde kar eritilir.
    if (winter && s.structures.stove && heatCover > 0) s.stock.water = round2(s.stock.water + NEEDS.snowMelt * heatCover);
    for (const p of now) {
      // Yiyecek
      if (effRation >= 0.99) {
        hurt(dmg, p, 'hunger', NEEDS.fullRation.health);
        p.morale += NEEDS.fullRation.morale + (s.laws.share === 'equalShare' ? 2 : 0);
      } else if (effRation >= 0.49) {
        const k = (1 - effRation) * 2; // 0 (tam) .. 1 (yarım)
        hurt(dmg, p, 'hunger', NEEDS.halfRation.health * k);
        p.morale += NEEDS.halfRation.morale * k;
      } else {
        const k = 1 - effRation * 2; // 0 (yarım) .. 1 (hiç)
        hurt(dmg, p, 'hunger', NEEDS.halfRation.health + (NEEDS.noRation.health - NEEDS.halfRation.health) * k);
        p.morale += NEEDS.halfRation.morale + (NEEDS.noRation.morale - NEEDS.halfRation.morale) * k;
      }
      // Su
      if (waterCover < 1) {
        hurt(dmg, p, 'thirst', NEEDS.thirst.health * (1 - waterCover));
        p.morale += NEEDS.thirst.morale * (1 - waterCover);
      }
      // Isı
      if (heatCover < 1) {
        const c = winter ? NEEDS.cold : NEEDS.chill;
        hurt(dmg, p, 'cold', c.health * (1 - heatCover));
        if (winter && heatCover < 0.5 && rng.chance(NEEDS.coldSick)) p.sick = true;
        p.morale += c.morale * (1 - heatCover);
      }
      // Yara ve hastalık
      if (p.injury === 1) hurt(dmg, p, 'wound', NEEDS.wound1);
      if (p.injury === 2) hurt(dmg, p, 'wound', NEEDS.wound2);
      if (p.sick) hurt(dmg, p, 'sickness', NEEDS.sickness);
      if (!s.structures.filter && rng.chance(NEEDS.dirtyWaterSick)) p.sick = true;
      // Dinlenme ve iyileşme
      if (rested.has(p.id) && !outTonight.has(p.id)) {
        if (effRation >= 0.49 && waterCover >= 0.99) hurt(dmg, p, 'hunger', NEEDS.rest.health);
        p.morale += NEEDS.rest.morale;
        if (p.injury === 1 && rng.chance(0.3)) p.injury = 0;
        if (p.sick && rng.chance(0.25)) p.sick = false;
      } else if (p.injury === 2 && rng.chance(0.15)) p.injury = 1;
      // Toparlanma: tok, susuz değil ve ısınıyorsa beden kendini onarır.
      if (effRation >= 0.99 && waterCover >= 0.99 && heatCover >= 0.99 && !p.sick && p.injury === 0) hurt(dmg, p, 'hunger', NEEDS.recover);
      // Moral: kuşatma yorgunluğu her gün biraz götürür.
      p.morale += winter ? NEEDS.siegeFatigueWinter : NEEDS.siegeFatigue;
      if (s.structures.radio) p.morale += 2;
      if (hasPerk(s, 'wise')) p.morale += 2;
      if (s.laws.share === 'workersFirst' && (rested.has(p.id) || p.injury)) p.morale -= 2;
      if (p.health < 30) p.morale -= 2;
      p.morale = clamp(p.morale, 0, 100);
    }
  }

  // 5. Ölümler ve ayrılanlar.
  for (const p of alive(s)) {
    if (p.health > 0) continue;
    const d = dmg[p.id] ?? {};
    const cause = (Object.entries(d).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? 'wound') as DeathCause;
    die(s, p, cause);
  }
  for (const p of alive(s)) {
    if (moodOf(p.morale) === 'broken' && alive(s).length > 1 && rng.chance(0.35)) {
      p.status = 'gone';
      s.stock.food = round2(Math.max(0, s.stock.food - 2));
      log(s, 'morale', `${p.name} gece sessizce çantasını alıp gitti. Yanında iki öğün yiyecek götürdü.`);
      for (const o of alive(s)) o.morale = clamp(o.morale - 5, 0, 100);
    }
  }

  // Ruh hâli değişenler sabah raporunda kendi cümleleriyle anlatılır.
  for (const p of alive(s)) {
    const from = moodBefore.get(p.id);
    const to = moodOf(p.morale);
    if (from && from !== to) {
      const line = moodLine(s, p, from, to, rng);
      if (line) log(s, 'morale', line);
    }
  }

  // 6. Gün sonu: iz, mekânlar, takvim.
  for (const d of Object.keys(s.noise) as DistrictId[]) s.noise[d] = Math.max(0, s.noise[d] - 1);
  for (const id of LOCATION_IDS) {
    const def = LOCATIONS[id];
    const ls = s.locations[id];
    for (const r of RESOURCES) ls.pool[r] = round2(Math.min(def.pool[r], ls.pool[r] + def.pool[r] * LOCATION_REGEN));
  }
  for (const p of s.people) p.tired = (outTonight.has(p.id) || guardedTonight.has(p.id)) && p.status === 'ok';
  if (s.fortify) s.fortify = s.fortify.nights > 1 ? { ...s.fortify, nights: s.fortify.nights - 1 } : null;
  s.night = { team: [], target: null, approach: s.night.approach, focus: null };
  s.guards = s.guards.filter((g) => {
    const p = personOf(s, g);
    return p && p.status === 'ok' && p.injury < 2;
  });
  for (const p of alive(s)) {
    try {
      validateJob(s, p, p.job);
    } catch {
      p.job = { kind: 'rest' };
    }
  }

  s.day += 1;
  if (!alive(s).length) {
    s.over = 'wiped';
    log(s, 'death', 'Bodrumda kimse kalmadı.');
  } else if (s.day > SEASON_DAYS) {
    s.over = 'ceasefire';
    s.day = SEASON_DAYS;
    log(s, 'info', 'Sabah telsizden ateşkes ilan edildi. Sokaklarda ilk kez silah sesi yok.');
  } else morning(s, rng);
  s.rngState = rng.currentState;
  return s;
}

function gardenReady(s: GameState) {
  return !!s.structures.garden && s.gardenDay != null && s.day >= s.gardenDay + 3;
}

function finishProjects(s: GameState) {
  for (const [id, prog] of Object.entries(s.buildProgress) as [keyof typeof STRUCTURES, number][]) {
    const def = STRUCTURES[id];
    if (s.structures[id] || prog < def.work) continue;
    if (s.stock.parts < def.parts) {
      log(s, 'build', `${def.name} hazır ama ${def.parts} parça gerekiyor.`);
      continue;
    }
    s.stock.parts = round2(s.stock.parts - def.parts);
    s.structures[id] = 1;
    delete s.buildProgress[id];
    if (id === 'garden') s.gardenDay = s.day;
    log(s, 'build', `${def.name} kuruldu.`);
  }
  for (const [id, prog] of Object.entries(s.craftProgress) as [keyof typeof CRAFTS, number][]) {
    const def = CRAFTS[id];
    let p = prog;
    while (p >= def.work && s.stock.parts >= def.parts && !(id === 'trap' && (s.gear.traps ?? 0) >= MAX_TRAPS)) {
      p -= def.work;
      s.stock.parts = round2(s.stock.parts - def.parts);
      if (id === 'meds') s.stock.meds += 1;
      if (id === 'weapon') s.gear.weapons += 1;
      if (id === 'tool') s.gear.tools += 1;
      if (id === 'trap') s.gear.traps = (s.gear.traps ?? 0) + 1;
      log(s, 'build', `Atölyede ${def.name.toLocaleLowerCase('tr')} yapıldı.`);
    }
    s.craftProgress[id] = round2(Math.min(p, def.work));
  }
}

function reveal(s: GameState, id: LocationId) {
  const ls = s.locations[id];
  ls.knownDay = s.day;
  ls.knownPool = { ...ls.pool };
}

function resolveTrip(s: GameState, odds: NonNullable<ReturnType<typeof tripOdds>>, rng: Rng, dmg: DayDamage) {
  const team = teamOf(s, s.night);
  const target = s.night.target!;
  const names = team.map((p) => p.name.split(' ').slice(-2)[0]).join(' ve ');
  const r = rng.next();
  const outcome = r < odds.caught ? 'caught' : r < odds.caught + odds.wounded ? 'wounded' : 'ok';
  for (const p of team) {
    gainXp(p, 'scav');
    if (s.laws.night === 'everyoneTakesTurns') p.morale = clamp(p.morale - 3, 0, 100);
    if (s.laws.night === 'volunteersOnly' && outcome !== 'caught') p.morale = clamp(p.morale + 3, 0, 100);
  }
  if (team.length === 2) {
    const k = bondKey(team[0]!.id, team[1]!.id);
    const step = outcome === 'caught' ? 0 : s.laws.night === 'everyoneTakesTurns' ? 1 : outcome === 'ok' ? 0.5 : 0.25;
    s.bonds[k] = clamp(round2((s.bonds[k] ?? 0) + step), -2, 2);
  }

  if (target.kind === 'shelter') {
    const n = s.neighbors.find((x) => x.id === target.id)!;
    n.attitude = -3;
    addRep(s, 'neighbors', -1);
    s.noise[n.district] = clamp(s.noise[n.district] + 3, 0, 10);
    applyGuilt(s, `${n.name} kapısı kırıldıktan sonra bodrumda kimse kimsenin yüzüne bakamadı.`);
    if (outcome === 'ok') {
      const loot = takeLoot({ ...emptyStock(), food: n.food * 0.6, parts: n.parts * 0.6 }, odds.carry, s.night.focus);
      n.food = round2(n.food - loot.food);
      n.parts = round2(n.parts - loot.parts);
      addStock(s.stock, loot);
      s.lastLoot = { ...loot };
      s.stats.tripsOk++;
      log(s, 'night', `${names} ${n.name} sığınağını bastı: ${stockText(loot)} getirdiler. Kimse bunu konuşmak istemiyor.`);
    } else if (outcome === 'wounded') {
      const p = rng.pick(team);
      p.injury = Math.min(2, p.injury + 1) as 1 | 2;
      hurt(dmg, p, 'violence', -14);
      s.stats.tripsWounded++;
      log(s, 'night', `${n.name} baskını püskürttü. ${p.name} yaralı döndü.`);
    } else {
      const p = rng.pick(team);
      die(s, p, 'violence');
      n.people = Math.max(1, n.people - 1);
      s.stats.tripsCaught++;
      log(s, 'night', `${n.name} baskınında çatışma çıktı. ${p.name} geri dönmedi.`);
    }
    return;
  }

  const def = LOCATIONS[target.id];
  const ls = s.locations[target.id];
  s.noise[def.district] = clamp(s.noise[def.district] + (s.night.approach === 'quiet' ? 1 : 2), 0, 10);
  if (def.controller === 'neighbors') addRep(s, 'neighbors', -1);
  if (outcome === 'caught') {
    const p = rng.pick(team);
    s.stats.tripsCaught++;
    s.noise[def.district] = clamp(s.noise[def.district] + 2, 0, 10);
    if (def.controller && def.controller !== 'neighbors') addRep(s, def.controller, -1);
    if (def.controller === 'gang' && rng.chance(0.3)) {
      die(s, p, 'violence');
      log(s, 'night', `${locative(def.name)} çeteye yakalandılar. ${p.name} geri dönmedi.`);
    } else if (def.controller === 'military') {
      p.injury = 1;
      hurt(dmg, p, 'violence', -10);
      log(s, 'night', `${locative(def.name)} askerlere yakalandılar. Sorguladılar, çantaları boşalttılar ve dövüp bıraktılar.`);
    } else {
      p.injury = 2;
      hurt(dmg, p, 'violence', -22);
      log(s, 'night', `${locative(def.name)} biriyle karşılaştılar. ${p.name} ağır yaralandı, ellerindeki her şeyi bırakıp kaçtılar.`);
    }
    reveal(s, target.id);
    return;
  }
  const carry = outcome === 'wounded' ? odds.carry / 2 : odds.carry;
  const loot = takeLoot(ls.pool, carry, s.night.focus);
  for (const r of RESOURCES) ls.pool[r] = round2(ls.pool[r] - loot[r]);
  addStock(s.stock, loot);
  s.lastLoot = { ...loot };
  let extra = '';
  if (def.weaponChance && rng.chance(def.weaponChance * (outcome === 'ok' ? 1 : 0.5))) {
    s.gear.weapons += 1;
    extra = ' Bir de tabanca buldular.';
  }
  reveal(s, target.id);
  if (def.harm) extra += team.length > 1 ? ' Dönüş yolunda kimse konuşmadı.' : ' Dönüş yolu hiç bitmeyecek gibiydi.';
  if (outcome === 'wounded') {
    const p = rng.pick(team);
    p.injury = Math.min(2, p.injury + 1) as 1 | 2;
    hurt(dmg, p, 'violence', -10);
    if (s.laws.arms === 'armedTrips' && s.gear.weapons) s.noise[def.district] = clamp(s.noise[def.district] + 1, 0, 10);
    s.stats.tripsWounded++;
    log(s, 'night', `${names} ${ablative(def.name)} ${stockText(loot)} getirdi ama ${p.name} yaralandı.${extra}`);
  } else {
    s.stats.tripsOk++;
    log(s, 'night', `${names} ${ablative(def.name)} sessizce döndü: ${stockText(loot)}.${extra}`);
  }
  // Vicdan: sefer anlatıldıktan sonra, getirilenin kimden alındığı
  if (def.harm) {
    const what = def.harmText ? def.harmText.charAt(0).toLocaleUpperCase('tr') + def.harmText.slice(1) : 'Getirilenler';
    applyGuilt(s, `${what} masaya konduğunda kimse sevinmedi.`);
  }
}

function addStock(a: Stock, b: Stock) {
  for (const r of RESOURCES) a[r] = round2(a[r] + b[r]);
}

export function stockText(st: Stock): string {
  const parts = RESOURCES.filter((r) => st[r] >= 0.5).map((r) => `${Math.round(st[r])} ${RES_NAME[r]}`);
  return parts.length ? parts.join(', ') : 'neredeyse hiçbir şey';
}

function resolveRaid(s: GameState, rng: Rng, dmg: DayDamage, by?: string) {
  const threat = threatOf(s.day);
  const attack = raidAttackBase(threat, !!by) + rng.int(0, 4);
  const defense = homeDefense(s);
  const who = by ? `${by} sığınağından gelenler` : 'Yağmacılar';
  // Kurulu tuzaklardan biri bu baskında harcanır; dost komşular sesi duyup gelir
  const trapped = (s.gear.traps ?? 0) > 0;
  if (trapped) s.gear.traps = (s.gear.traps ?? 0) - 1;
  const helpers = allies(s).filter((n) => n.name !== by);
  const extra = `${trapped ? ' Kapının önündeki tuzak ilk gireni yere serdi.' : ''}${helpers.length ? ` ${helpers.map((n) => n.name).join(' ve ')} sesi duyup yardıma koştu.` : ''}`;
  if (defense >= attack) {
    s.stats.raidsRepelled++;
    const guard = s.guards.map((g) => personOf(s, g)).find((p) => p && p.status === 'ok');
    if (guard && rng.chance(0.2)) {
      guard.injury = Math.min(2, guard.injury + 1) as 1 | 2;
      hurt(dmg, guard, 'violence', -8);
      log(s, 'raid', `${who} gece kapıyı zorladı ama geri püskürtüldü.${extra} ${guard.name} hafif yaralandı.`);
    } else log(s, 'raid', `${who} gece kapıyı zorladı ama geri püskürtüldü.${extra}`);
    return;
  }
  s.stats.raidsLost++;
  const k = clamp(0.25 + 0.05 * (attack - defense), 0.25, 0.6);
  const lost = emptyStock();
  for (const r of ['food', 'meds', 'parts', 'fuel'] as Resource[]) {
    lost[r] = round2(s.stock[r] * k);
    s.stock[r] = round2(s.stock[r] - lost[r]);
  }
  const victims = alive(s).filter((p) => p.injury < 2);
  if (victims.length) {
    const p = rng.pick(victims);
    p.injury = Math.min(2, p.injury + 1) as 1 | 2;
    hurt(dmg, p, 'violence', -12);
    log(s, 'raid', `${who} içeri girdi: ${stockText(lost)} götürdüler, ${p.name} yaralandı.`);
  } else log(s, 'raid', `${who} içeri girdi: ${stockText(lost)} götürdüler.`);
  for (const p of alive(s)) p.morale = clamp(p.morale - 5, 0, 100);
}

function die(s: GameState, p: Person, cause: DeathCause) {
  p.status = 'dead';
  p.cause = cause;
  p.health = 0;
  const why: Record<DeathCause, string> = {
    hunger: 'açlıktan',
    thirst: 'susuzluktan',
    cold: 'soğuktan',
    wound: 'yaraları yüzünden',
    sickness: 'hastalıktan',
    violence: 'şiddet sonucu',
  };
  log(s, 'death', `${p.name} ${why[cause]} öldü.`);
  for (const o of alive(s)) {
    const b = s.bonds[bondKey(o.id, p.id)] ?? 0;
    o.morale = clamp(o.morale - (b >= 1 ? 22 : 10), 0, 100);
  }
  s.night.team = s.night.team.filter((t) => t !== p.id);
  s.guards = s.guards.filter((g) => g !== p.id);
}

function stepNeighbors(s: GameState, rng: Rng) {
  for (const n of s.neighbors) {
    if (!n.alive) continue;
    const quiet = s.noise[n.district] < 4 ? 1 : 0.6;
    n.food = round2(n.food - n.people * 0.7 + rng.next() * n.people * 1.45 * quiet);
    n.parts = round2(n.parts + rng.next() * 0.6);
    if (n.food < 0) {
      n.food = 0;
      n.people -= 1;
      if (n.attitude > -3 && rng.chance(0.5)) n.attitude -= 1;
      if (n.people <= 0) {
        n.alive = false;
        log(s, 'info', `${n.name} sığınağından artık ses gelmiyor.`);
      } else log(s, 'info', `${n.name} sığınağında biri açlıktan öldü, diyorlar.`);
    }
  }
}

function morning(s: GameState, rng: Rng) {
  s.market = marketOpen(s) ? { day: s.day, stock: marketStock(s) } : null;
  const law = LAW_SCHEDULE.find((l) => l.day === s.day && !s.laws[l.slot]);
  if (law) s.pendingLaw = law.slot;
  const cal = CALENDAR_EVENTS.find((c) => c.day === s.day);
  const memIdx = s.memories.findIndex((m) => m.dueDay <= s.day);
  if (cal) {
    s.pendingEvent = { id: cal.id };
  } else if (memIdx >= 0) {
    const m = s.memories.splice(memIdx, 1)[0]!;
    s.pendingEvent = { id: m.eventId, subject: m.subject, person: m.person && s.people.some((p) => p.id === m.person && p.status === 'ok') ? m.person : undefined };
  } else if (!s.pendingLaw && rng.chance(EVENT_CHANCE * (s.laws.door === 'openDoor' ? 1.2 : 1))) {
    const roll = rng.next();
    const pool = EVENTS.filter(
      (e) =>
        e.deck &&
        !s.usedEvents.includes(e.id) &&
        (e.minDay ?? 0) <= s.day &&
        (!e.condition || e.condition(s)) &&
        (!e.needsNeighbor || e.needsNeighbor(s)) &&
        (!e.needsPerson || e.needsPerson(s, roll)),
    );
    if (pool.length) {
      const total = pool.reduce((a, e) => a + (e.weight ?? 1), 0);
      let x = rng.next() * total;
      const ev = pool.find((e) => (x -= e.weight ?? 1) < 0) ?? pool[pool.length - 1]!;
      s.usedEvents.push(ev.id);
      s.pendingEvent = { id: ev.id, subject: ev.needsNeighbor?.(s)?.id, person: ev.needsPerson?.(s, roll)?.id };
    }
  }
  // Telsiz: büyük olayları önceden duyurur.
  const reach = s.structures.radio ? 2 : hasPerk(s, 'informant') ? 1 : 0;
  s.forecast = CALENDAR_EVENTS.filter((c) => c.day > s.day && c.day <= s.day + reach);
  for (const f of s.forecast) log(s, 'radio', `Telsiz: ${f.day - s.day} gün sonra "${EVENTS_BY_ID[f.id]!.title}" bekleniyor.`);
}

/** Yarın sabaha kadar tüketim tahmini (arayüz ve bot için). */
export function dailyNeeds(s: GameState): Stock {
  const n = alive(s).length;
  const cookMul = hasPerk(s, 'cook') ? 0.8 : 1;
  return {
    food: round2(n * NEEDS.foodPerPerson * (s.ration / 2) * cookMul),
    water: n * NEEDS.waterPerPerson,
    fuel: s.structures.stove ? fuelNeed(s.day, s.structures.door > 0) : 0,
    meds: 0,
    parts: 0,
  };
}

/** Sezon puanı: hayatta kalanlar, sağlıkları ve itibar. */
export function score(s: GameState): number {
  const ppl = alive(s);
  return Math.round(ppl.length * 100 + ppl.reduce((a, p) => a + p.health / 2 + p.morale / 4, 0) + (s.rep.neighbors + 3) * 10);
}
