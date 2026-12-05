import { DISTRICTS, DISTRICT_IDS, HOME_DISTRICT, INITIAL_FACTIONS, TERRITORY } from './content';
import type { Rng } from './rng';
import { neighbors } from './territory';
import type {
  DistrictId,
  DistrictState,
  FactionId,
  FactionOffensive,
  FactionRequest,
  FactionRequestReward,
  ItemId,
} from './types';

/**
 * Yaşayan şehir: fraksiyonlar birkaç gün süren saldırılar planlar, birbirleriyle rekabet eder
 * ve sığınaktan malzeme ya da savunma desteği ister. Saf veri + saf fonksiyonlar.
 */

export const FACTION_WAR = {
  /** Aynı anda en fazla kaç saldırı (hazırlanan + süren). */
  maxOffensives: 2,
  planChance: 0.38,
  planStartDay: 3,
  /** Hazırlık süresi (söylenti ile başlangıç arası gün). */
  leadDays: [1, 2] as const,
  durationDays: [2, 3] as const,
  dailyDamage: [10, 19] as const,
  /** Saldırganın elindeki her bölge için ek hasar. */
  damagePerOwned: 1.5,
  maxRequests: 3,
  supplyChance: 0.22,
  supplyStartDay: 2,
  /** Savunma isteği çıkma olasılığı (saldırı planlandığında). */
  defendChance: 0.75,
  expiredRepLoss: 5,
} as const;

/** Bir fraksiyona yardım etmek rakiplerini kızdırır. */
export const RIVALS: Record<FactionId, Partial<Record<FactionId, number>>> = {
  military: { gang: 6, trader: 2 },
  gang: { military: 6, church: 3 },
  church: { gang: 2 },
  trader: { military: 2 },
};

interface RequestTemplate {
  id: string;
  faction: FactionId;
  title: string;
  text: string;
  items: Partial<Record<ItemId, number>>;
  reward: FactionRequestReward;
  days: readonly [number, number];
}

export const SUPPLY_REQUESTS: RequestTemplate[] = [
  {
    id: 'garnizon_sargi',
    faction: 'military',
    title: 'Kontrol noktasında yaralılar var',
    text: 'Yüzbaşı bir çocukla haber yolladı: iki er kan kaybediyor. Sargı getirene cephane ve şehrin haritasından bir parça veriyorlar.',
    items: { bandage: 3 },
    reward: { rep: 12, items: { ammo: 4 }, intel: true },
    days: [3, 4],
  },
  {
    id: 'garnizon_pil',
    faction: 'military',
    title: 'Garnizonun telsizleri sustu',
    text: 'Cepheyle bağlantıları kesilmek üzere. Pil karşılığında cephane ve kredi teklif ediyorlar.',
    items: { battery: 2 },
    reward: { rep: 10, items: { ammo: 3 }, credit: 4 },
    days: [3, 4],
  },
  {
    id: 'garnizon_yakit',
    faction: 'military',
    title: 'Kamyonun deposu boş',
    text: 'Yardım konvoyunu karşılayacak kamyon yakıtsız kaldı. Getirirsen konserve ve mermi payı senin.',
    items: { fuel: 2 },
    reward: { rep: 12, items: { ammo: 3, canned: 2 } },
    days: [3, 5],
  },
  {
    id: 'cemaat_erzak',
    faction: 'church',
    title: 'Mahzende çocuklar aç',
    text: 'Rahip Mihail üç gündür yalnızca su dağıttıklarını söylüyor. Konserve getirirsen tohum ve ilaç paylaşacaklar.',
    items: { canned: 3 },
    reward: { rep: 12, items: { seeds: 3, meds: 1 }, morale: 5 },
    days: [3, 4],
  },
  {
    id: 'cemaat_su',
    faction: 'church',
    title: 'Mahzenin suyu bulandı',
    text: 'Sarnıçtaki su hastalık yaymaya başladı. Temiz su götürmek birkaç hayat kurtarabilir.',
    items: { cleanWater: 4 },
    reward: { rep: 10, items: { bandage: 2 }, morale: 4 },
    days: [2, 4],
  },
  {
    id: 'cemaat_battaniye',
    faction: 'church',
    title: 'Yaşlılar donuyor',
    text: 'Mahzendeki yaşlılar için battaniye dikecekler ama kumaş kalmadı.',
    items: { cloth: 4 },
    reward: { rep: 10, items: { meds: 1 }, morale: 4 },
    days: [3, 5],
  },
  {
    id: 'lonca_elektronik',
    faction: 'trader',
    title: 'Lonca devre kartı arıyor',
    text: 'Kemer altındaki tüccar, sınırın öte yakasından gelen bir alıcı için elektronik parça topluyor. İyi ödüyor.',
    items: { electronics: 2 },
    reward: { rep: 10, credit: 16 },
    days: [3, 5],
  },
  {
    id: 'lonca_parca',
    faction: 'trader',
    title: 'Jeneratör tamiri için parça',
    text: 'Loncanın deposundaki jeneratör durdu. Mekanik parçaya kredi ve kahve veriyorlar.',
    items: { parts: 3 },
    reward: { rep: 8, credit: 12, items: { coffee: 2 } },
    days: [3, 5],
  },
  {
    id: 'lonca_kimyasal',
    faction: 'trader',
    title: 'Kaçak ilaç için kimyasal',
    text: 'Tüccar, eczacı bir tanıdığı için kimyasal topluyor. Soru sorma, krediyi al.',
    items: { chemicals: 2 },
    reward: { rep: 10, credit: 14 },
    days: [3, 5],
  },
  {
    id: 'cete_sigara',
    faction: 'gang',
    title: 'Çete "vergi" istiyor',
    text: 'Köprüdeki adamlar sigara istiyor. Verirsen birkaç gece kapına kimse gelmeyecek, öyle diyorlar.',
    items: { cigarettes: 3 },
    reward: { rep: 14, raidShieldDays: 5 },
    days: [2, 3],
  },
  {
    id: 'cete_mermi',
    faction: 'gang',
    title: 'Çete mermi topluyor',
    text: 'Garnizona saldırı hazırlığı yapıyorlar. Mermi verirsen korunursun ama askerler bunu duyabilir.',
    items: { ammo: 3 },
    reward: { rep: 12, raidShieldDays: 4, items: { fuel: 1 } },
    days: [2, 4],
  },
  {
    id: 'cete_kahve',
    faction: 'gang',
    title: 'Nöbetçiler uyanık kalmak istiyor',
    text: 'Çetenin gece nöbetçileri kahve istiyor. Karşılığında sığınağın sokağını boş bırakacaklar.',
    items: { coffee: 3 },
    reward: { rep: 12, raidShieldDays: 4 },
    days: [2, 4],
  },
];

/** Savunma isteğinde istenen malzeme (barikat). */
const DEFEND_ITEMS: Partial<Record<ItemId, number>> = { wood: 3, scrap: 3 };

function shortName(f: FactionId | null): string {
  if (!f) return 'Siviller';
  return INITIAL_FACTIONS[f].name;
}

function weightedPick<T>(rng: Rng, items: T[], weight: (t: T) => number): T | null {
  const total = items.reduce((s, t) => s + Math.max(0, weight(t)), 0);
  if (total <= 0) return null;
  let roll = rng.next() * total;
  for (const t of items) {
    roll -= Math.max(0, weight(t));
    if (roll < 0) return t;
  }
  return items[items.length - 1] ?? null;
}

/** Saldırgan fraksiyonun saldırabileceği sınır mahalleler. */
export function borderTargets(districts: Record<DistrictId, DistrictState>, attacker: FactionId): DistrictId[] {
  const out = new Set<DistrictId>();
  for (const id of DISTRICT_IDS) {
    if (districts[id].controller !== attacker) continue;
    for (const n of neighbors(id)) if (districts[n].controller !== attacker) out.add(n);
  }
  return [...out];
}

/** Hedefe komşu, saldırganın elindeki mahalle (haritada ok çizmek için). */
export function offensiveOrigin(
  districts: Record<DistrictId, DistrictState>,
  o: Pick<FactionOffensive, 'attacker' | 'target'>,
): DistrictId | null {
  return neighbors(o.target).find((n) => districts[n].controller === o.attacker) ?? null;
}

export function isOffensiveActive(o: FactionOffensive, day: number): boolean {
  return day >= o.startDay && day <= o.endDay;
}

/** Yeni bir saldırı planlar (yerinde değil; döndürür). */
export function planOffensive(
  rng: Rng,
  day: number,
  districts: Record<DistrictId, DistrictState>,
  existing: FactionOffensive[],
): FactionOffensive | null {
  const busyAttackers = new Set(existing.map((o) => o.attacker));
  const busyTargets = new Set(existing.map((o) => o.target));
  const attackers = (Object.keys(TERRITORY.aggression) as FactionId[]).filter(
    (f) =>
      TERRITORY.aggression[f] > 0 &&
      !busyAttackers.has(f) &&
      borderTargets(districts, f).some((t) => !busyTargets.has(t)),
  );
  const attacker = weightedPick(rng, attackers, (f) => TERRITORY.aggression[f]);
  if (!attacker) return null;
  const targets = borderTargets(districts, attacker).filter((t) => !busyTargets.has(t));
  // Zayıf mahalleler daha çekici; ev mahallesi biraz daha az hedef alınır.
  const target = weightedPick(rng, targets, (t) => (100 - districts[t].hold) * (t === HOME_DISTRICT ? 0.4 : 1));
  if (!target) return null;
  const startDay = day + rng.int(FACTION_WAR.leadDays[0], FACTION_WAR.leadDays[1]);
  const endDay = startDay + rng.int(FACTION_WAR.durationDays[0], FACTION_WAR.durationDays[1]) - 1;
  return { id: `off_${day}_${attacker}_${target}`, attacker, target, startDay, endDay };
}

export function defendRequestFor(
  o: FactionOffensive,
  districts: Record<DistrictId, DistrictState>,
  day: number,
): FactionRequest | null {
  const defender = districts[o.target].controller;
  // Bağımsız mahalleleri cemaat sahiplenir; cemaatin kendisi saldırgansa kimse istemez.
  const asker: FactionId | null = defender ?? (o.attacker === 'church' ? null : 'church');
  if (!asker || asker === o.attacker) return null;
  const name = DISTRICTS[o.target].name;
  const home = o.target === HOME_DISTRICT;
  return {
    id: `req_def_${o.id}`,
    faction: asker,
    kind: 'defend',
    district: o.target,
    title: home ? 'Kendi mahallen tehlikede' : `${name} için barikat`,
    text: home
      ? `${shortName(o.attacker)} senin mahallene yüklenmeye hazırlanıyor. ${shortName(asker)} barikat için odun ve hurda istiyor; düşerse sığınağın onların bölgesinde kalır.`
      : `${shortName(o.attacker)}, ${name} mahallesine saldırmaya hazırlanıyor. ${shortName(asker)} barikat malzemesi istiyor. Yardım edersen mahalle daha uzun dayanır.`,
    items: { ...DEFEND_ITEMS },
    reward: { rep: 12, hold: 25, ...(defender ? {} : { morale: 3 }) },
    postedDay: day,
    dueDay: o.endDay,
  };
}

/** Rastgele bir malzeme isteği üretir (zaten isteği olan fraksiyonlar hariç). */
export function planSupplyRequest(
  rng: Rng,
  day: number,
  existing: FactionRequest[],
  reputation: (f: FactionId) => number,
): FactionRequest | null {
  const busy = new Set(existing.filter((r) => r.kind === 'supply').map((r) => r.faction));
  const pool = SUPPLY_REQUESTS.filter(
    (t) => !busy.has(t.faction) && reputation(t.faction) > -60 && !existing.some((r) => r.id.startsWith(`req_${t.id}_`)),
  );
  if (pool.length === 0) return null;
  const t = rng.pick(pool);
  return {
    id: `req_${t.id}_${day}`,
    faction: t.faction,
    kind: 'supply',
    title: t.title,
    text: t.text,
    items: { ...t.items },
    reward: { ...t.reward, items: t.reward.items ? { ...t.reward.items } : undefined },
    postedDay: day,
    dueDay: day + rng.int(t.days[0], t.days[1]),
  };
}

/** Bir fraksiyona yardımın rakiplerinde yarattığı itibar kaybı. */
export function rivalPenalties(helped: FactionId, scale = 1): { faction: FactionId; loss: number }[] {
  return (Object.entries(RIVALS[helped] ?? {}) as [FactionId, number][]).map(([faction, loss]) => ({
    faction,
    loss: Math.round(loss * scale),
  }));
}

export function rivalNames(helped: FactionId): string[] {
  return Object.keys(RIVALS[helped] ?? {}).map((f) => INITIAL_FACTIONS[f as FactionId].name);
}
