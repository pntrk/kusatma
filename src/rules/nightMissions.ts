import { DISTRICTS, ITEMS, ITEM_ROLES, NIGHT_MISSIONS } from './content';
import { districtOf, factionAttitude, factionName, revealDistrict, type RoutePlan } from './territory';
import { clamp, addItem, removeItem } from './internal';
import { canTargetLocation } from './helpers';
import type { Rng } from './rng';
import type {
  Character,
  DistrictId,
  DistrictState,
  FactionId,
  FactionOffensive,
  FactionStanding,
  GameState,
  Inventory,
  ItemId,
  LocationId,
  LocationState,
  NightMission,
  NightTask,
  ReportEntry,
} from './types';

export const MISSION_LABELS: Record<NightMission, string> = {
  search: 'Ara',
  scout: 'Gözetle',
  support: 'Cepheye destek',
  patrol: 'Hakimiyet devriyesi',
};

export const MISSION_HINTS: Record<NightMission, string> = {
  search: 'Mekânı ara ve taşıyabildiğin kadar malzemeyle dön.',
  scout: 'Ganimet yok. Sessizce gözetle: risk düşük, 3 gün boyunca buradaki aramalar daha güvenli ve verimli. Komşu sokakları da haritaya işleyebilir.',
  support: 'Saldırı altındaki mahallenin savunmasına katıl: hakimiyet artar, savunan fraksiyon minnettar kalır, saldırgan kızar. Çatışma riski yüksek.',
  patrol: 'Mahallede stratejik devriye at: sığınağının bu mahalledeki hakimiyet nüfuzunu (+3) güçlü biçimde artırır; mahalleyi elinde tutan sığınak her gece kaynak temettüsü alır.',
};

export function missionOf(task: NightTask): NightMission {
  return task.kind === 'scavenge' ? (task.mission ?? 'search') : 'search';
}

/** Mahalleye karşı süren ya da hazırlanan saldırı. */
export function offensiveAgainst(
  state: Pick<GameState, 'offensives' | 'day'>,
  district: DistrictId,
): FactionOffensive | null {
  return (state.offensives ?? []).find((o) => o.target === district && o.endDay >= state.day) ?? null;
}

/** Bu mekânın mahallesine cepheye destek gönderilebilir mi? */
export function canSupportAt(state: Pick<GameState, 'offensives' | 'day'>, locationId: LocationId): boolean {
  return offensiveAgainst(state, districtOf(locationId)) !== null;
}

/** Bu görev bu mekâna verilebilir mi (motorun setNightTask doğrulamasıyla aynı kurallar). */
export function canAssignMission(state: GameState, locationId: LocationId, mission: NightMission): boolean {
  return canTargetLocation(state, locationId, mission) && (mission !== 'support' || canSupportAt(state, locationId));
}

export function hasIntel(loc: Pick<LocationState, 'intelUntil'> | undefined, day: number): boolean {
  return (loc?.intelUntil ?? -1) >= day;
}

/** Aynı mekâna giden ekip arkadaşlarının sayısı (kendisi hariç). */
export function partnersAt(characters: Character[], c: Character, locationId: LocationId): Character[] {
  return characters.filter(
    (o) =>
      o.id !== c.id &&
      o.status === 'active' &&
      o.orders.night.kind === 'scavenge' &&
      o.orders.night.locationId === locationId &&
      missionOf(o.orders.night) === missionOf(c.orders.night),
  );
}

/** Dönüşte iz bırakma olasılığı. */
export function trailChance(
  c: Pick<Character, 'traits' | 'archetype'> & { equipment?: Pick<Character['equipment'], 'tool'> },
  stance: 'cautious' | 'aggressive',
  mission: NightMission,
  carried: number,
): number {
  const t = NIGHT_MISSIONS.trail;
  let p = stance === 'aggressive' ? t.aggressive : t.cautious;
  if (carried >= t.heavyAt) p += t.heavy;
  if (mission === 'scout') p *= 0.5;
  if (c.traits.includes('silentStep') || c.archetype === 'student') p *= 0.6;
  // Maymuncukla kapı kırılmadan açılır: geride iz kalmaz.
  if (c.equipment?.tool === 'lockpick') p *= ITEM_ROLES.lockpickTrailMult;
  return p;
}

// ---------------------------------------------------------------------------
// Yol olayları
// ---------------------------------------------------------------------------

export interface RoadContext {
  rng: Rng;
  day: number;
  c: Character;
  crew: Character[];
  inv: Inventory;
  districts: Record<DistrictId, DistrictState>;
  factions: Record<FactionId, FactionStanding>;
  route: RoutePlan;
  /** Geçilen mahalleler (ev hariç, hedef dahil). */
  passed: DistrictId[];
}

export interface RoadOutcome {
  entry: ReportEntry;
  moral?: number;
  helped?: number;
  /** Dönüş yolundaki rota riski bu gece atlanır. */
  safeReturn?: boolean;
  /** Sığınağa iz taşır. */
  trail?: number;
  xp?: number;
}

export interface RoadEventDef {
  id: string;
  weight: number;
  when?: (r: RoadContext) => boolean;
  run: (r: RoadContext) => RoadOutcome;
}

const count = (inv: Inventory, id: ItemId) => inv[id] ?? 0;
const passesFaction = (r: RoadContext, f: FactionId) => r.passed.some((d) => r.districts[d].controller === f);
const attitudeOf = (r: RoadContext, f: FactionId) => factionAttitude({ factions: r.factions }, f);
const repDelta = (r: RoadContext, f: FactionId, delta: number) => {
  r.factions[f].reputation = clamp(r.factions[f].reputation + delta, -100, 100);
};
const hurt = (c: Character, amount: number) => {
  const armor = c.equipment.armor && c.equipment.armor !== 'none' ? 0.6 : 1;
  c.health = clamp(c.health - Math.max(1, Math.round(amount * armor)));
};
const give = (r: RoadContext, item: ItemId, n = 1) => {
  addItem(r.inv, item, n);
  return `${n} ${ITEMS[item].name}`;
};
const entry = (tone: ReportEntry['tone'], text: string): ReportEntry => ({ tone, text, tag: 'road' });

export const ROAD_EVENTS: RoadEventDef[] = [
  {
    id: 'stash',
    weight: 3,
    run: (r) => {
      const item = r.rng.pick(['canned', 'ammo', 'bandage', 'battery', 'cleanWater', 'cigarettes'] as ItemId[]);
      const got = give(r, item, item === 'ammo' || item === 'cigarettes' ? 2 : 1);
      return { entry: entry('good', `${r.c.name}, yıkık bir kapı eşiğinin altında birinin unuttuğu zulayı buldu: ${got}.`) };
    },
  },
  {
    id: 'refugees',
    weight: 3,
    run: (r) => {
      const food = (['canned', 'meal', 'rawFood', 'vegetables'] as ItemId[]).find((id) => count(r.inv, id) > 0);
      if (food) {
        removeItem(r.inv, food, 1);
        for (const m of r.crew) m.morale = clamp(m.morale + 3);
        return {
          entry: entry('event', `${r.c.name}, yolda kaçmaya çalışan bir aileye rastladı ve onlara 1 ${ITEMS[food].name} verdi. Sığınakta bu hikâye moral oldu.`),
          moral: 1,
          helped: 1,
        };
      }
      r.c.morale = clamp(r.c.morale - 6);
      return { entry: entry('bad', `${r.c.name}, yolda aç bir aileye rastladı ama verecek bir şeyi yoktu. Gözleri aklından çıkmıyor.`) };
    },
  },
  {
    id: 'checkpoint',
    weight: 4,
    when: (r) => passesFaction(r, 'military'),
    run: (r) => {
      const att = attitudeOf(r, 'military');
      if (att === 'friendly') {
        repDelta(r, 'military', 1);
        return {
          entry: entry('good', `${r.c.name}, Garnizon kontrol noktasından tanıdık bir yüz sayesinde geçti; askerler dönüş yolunu da açık tuttu.`),
          safeReturn: true,
        };
      }
      const seizable = (['cigarettes', 'ammo', 'canned', 'battery', 'meds'] as ItemId[]).filter((id) => count(r.inv, id) > 0);
      if (seizable.length > 0 && (att === 'hostile' || r.rng.chance(0.5))) {
        const item = r.rng.pick(seizable);
        removeItem(r.inv, item, 1);
        return { entry: entry('bad', `${r.c.name}, Garnizon kontrol noktasında arandı; askerler 1 ${ITEMS[item].name} alıkoydu.`) };
      }
      r.c.fatigue = clamp(r.c.fatigue + 8);
      return { entry: entry('neutral', `${r.c.name}, Garnizon kontrol noktasında saatlerce bekletildi ve sorgulandı.`) };
    },
  },
  {
    id: 'gangToll',
    weight: 4,
    when: (r) => passesFaction(r, 'gang'),
    run: (r) => {
      const att = attitudeOf(r, 'gang');
      if (att === 'friendly') {
        return {
          entry: entry('good', `${r.c.name}, Çete devriyesine adını söyledi; selam verip geçirdiler. Yol boyunca kimse peşine düşmedi.`),
          safeReturn: true,
        };
      }
      if (count(r.inv, 'cigarettes') > 0) {
        removeItem(r.inv, 'cigarettes', 1);
        repDelta(r, 'gang', 1);
        return { entry: entry('neutral', `${r.c.name}, Çete'nin barikatında geçiş parası olarak 1 Sigara bıraktı.`) };
      }
      hurt(r.c, r.rng.int(4, 9));
      r.c.morale = clamp(r.c.morale - 4);
      return {
        entry: entry('bad', `${r.c.name}, Çete barikatında geçiş parası ödeyemedi; hırpalanıp yolundan çevrildi. Peşine birini taktılar.`),
        trail: 1,
      };
    },
  },
  {
    id: 'churchAid',
    weight: 3,
    when: (r) => passesFaction(r, 'church') && attitudeOf(r, 'church') !== 'hostile',
    run: (r) => {
      const item = r.rng.pick(['bandage', 'cleanWater', 'meal'] as ItemId[]);
      const got = give(r, item);
      r.c.morale = clamp(r.c.morale + 4);
      return { entry: entry('good', `${r.c.name}, Cemaat gönüllülerinin gece aşevine uğradı; sıcak bir söz ve ${got} ile döndü.`) };
    },
  },
  {
    id: 'collapse',
    weight: 2,
    run: (r) => {
      if (r.c.archetype === 'athlete') {
        return { entry: entry('neutral', `${r.c.name}, çöken bir cephenin altından son anda sıçrayarak kurtuldu.`) };
      }
      hurt(r.c, r.rng.int(4, 8));
      r.c.fatigue = clamp(r.c.fatigue + 6);
      return { entry: entry('bad', `${r.c.name}, yolda çöken bir binanın tozu ve molozu arasında kaldı; sıyrıklarla çıktı.`) };
    },
  },
  {
    id: 'dogs',
    weight: 2,
    run: (r) => {
      const armed = r.c.equipment.weapon !== 'none';
      if (armed) {
        return { entry: entry('neutral', `${r.c.name}, aç bir köpek sürüsünü silahını savurarak uzak tuttu.`) };
      }
      hurt(r.c, r.rng.int(3, 7));
      if (r.rng.chance(0.15)) r.c.specialCondition = 'infection';
      return { entry: entry('bad', `${r.c.name}, silahsız olduğu için aç köpeklerden ısırık aldı.`) };
    },
  },
  {
    id: 'body',
    weight: 2,
    run: (r) => {
      const item = r.rng.pick(['bandage', 'ammo', 'cloth', 'battery'] as ItemId[]);
      const got = give(r, item);
      const drop = r.c.traits.includes('empathetic') || r.c.archetype === 'doctor' ? 9 : 5;
      r.c.morale = clamp(r.c.morale - drop);
      return { entry: entry('neutral', `${r.c.name}, sokakta kimsenin gömemediği birine rastladı. Üzerindeki ${got} artık işe yarayacak; ama içi buruk döndü.`) };
    },
  },
  {
    id: 'rumor',
    weight: 3,
    when: (r) => Object.values(r.districts).some((d) => d.fog !== 'scouted'),
    run: (r) => {
      const rumored = (Object.keys(r.districts) as DistrictId[]).filter((id) => r.districts[id].fog === 'rumored');
      if (rumored.length > 0) {
        const id = r.rng.pick(rumored);
        revealDistrict(r.districts, id);
        return {
          entry: entry('event', `${r.c.name}, bir duvara kazınmış haritayı ve yanına not düşülmüş devriye saatlerini buldu. ${DISTRICTS[id].name} artık haritada.`),
          xp: 4,
        };
      }
      const hidden = (Object.keys(r.districts) as DistrictId[]).filter((id) => r.districts[id].fog === 'hidden');
      const id = r.rng.pick(hidden);
      r.districts[id].fog = 'rumored';
      return { entry: entry('event', `${r.c.name}, bir sığınağın telsizinden ${DISTRICTS[id].name} hakkında fısıltılar duydu.`) };
    },
  },
  {
    id: 'runner',
    weight: 2,
    when: (r) => attitudeOf(r, 'trader') !== 'hostile',
    run: (r) => {
      repDelta(r, 'trader', 2);
      const got = give(r, r.rng.pick(['battery', 'cigarettes', 'parts'] as ItemId[]));
      return { entry: entry('good', `${r.c.name}, yolunu kaybetmiş bir Lonca kuryesine kestirme gösterdi; teşekkür olarak ${got} aldı.`) };
    },
  },
  {
    id: 'shelling',
    weight: 2,
    when: (r) => r.route.edges.some((e) => e.boulevard) || r.passed.includes('northFront'),
    run: (r) => {
      if (r.rng.chance(0.45)) {
        hurt(r.c, r.rng.int(6, 12));
        if (r.rng.chance(0.3)) r.c.wound = Math.max(r.c.wound, 1) as 0 | 1 | 2;
        return { entry: entry('bad', `${r.c.name}, bulvarda başlayan topçu atışına yakalandı; şarapnel parçasıyla yaralandı.`) };
      }
      r.c.fatigue = clamp(r.c.fatigue + 8);
      return { entry: entry('neutral', `${r.c.name}, bombardıman bitene kadar bir bodrumda saatlerce bekledi.`) };
    },
  },
  {
    id: 'kidGuide',
    weight: 2,
    when: (r) => r.route.hops >= 2,
    run: (r) => {
      r.c.morale = clamp(r.c.morale + 4);
      return {
        entry: entry('good', `${r.c.name}, sokakları avucunun içi gibi bilen bir çocuğa rastladı; çocuk onu devriyelerin görmediği arka yoldan geri getirdi.`),
        safeReturn: true,
      };
    },
  },
];

/** Gidiş-dönüş boyunca bir yol olayı olur mu, olursa hangisi. */
export function rollRoadEvent(r: RoadContext): RoadOutcome | null {
  const chance = NIGHT_MISSIONS.road.base + NIGHT_MISSIONS.road.perHop * r.route.hops;
  if (!r.rng.chance(chance)) return null;
  const pool = ROAD_EVENTS.filter((e) => !e.when || e.when(r));
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let roll = r.rng.next() * total;
  for (const e of pool) {
    roll -= e.weight;
    if (roll < 0) return e.run(r);
  }
  return pool.length > 0 ? pool[pool.length - 1]!.run(r) : null;
}

/** Destek görevi için savunan taraf (bağımsız mahallede siviller). */
export function supportSides(
  districts: Record<DistrictId, DistrictState>,
  o: FactionOffensive,
): { defender: FactionId | null; defenderName: string; attackerName: string } {
  const defender = districts[o.target].controller;
  return {
    defender,
    defenderName: defender ? factionName(defender) : 'mahalle sakinleri',
    attackerName: factionName(o.attacker),
  };
}

export const SUPPORT_REWARDS: ItemId[] = ['ammo', 'canned', 'bandage'];
