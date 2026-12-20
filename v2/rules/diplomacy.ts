// Ortak şehir, yapay zeka rakip sığınaklar, diplomasi, anlaşmalar, gizli ihanet, istihbarat ve telsiz akışı.
// Çok oyunculu provası: her rakip sığınak aynı şehir kaynak havuzunda yaşar ve karar verir.
import {
  DISTRICTS,
  LOCATIONS,
  LOCATION_IDS,
  PACT_INFO,
  PEOPLE,
  RES_VALUE,
  isBlizzardDay,
  phaseOf,
} from './content';
import { Rng } from './rng';
import type {
  GameState,
  LocationId,
  NeighborId,
  NeighborShelter,
  PactKind,
  RadioItem,
  Resource,
} from './types';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

export interface PlayerReputation {
  id: 'honorable' | 'cautious' | 'betrayer';
  label: string;
  desc: string;
}

export function reputationOf(s: GameState): PlayerReputation {
  if ((s.betrayals ?? 0) >= 1) {
    return {
      id: 'betrayer',
      label: 'İhanet damgalı',
      desc: 'Sözünü bozdun; şehirdeki sığınaklar sana mesafeli, anlaşmalar zor ve güven kırık.',
    };
  }
  if (s.rep.neighbors >= 1 || s.neighbors.some((n) => n.alive && n.pact === 'alliance')) {
    return {
      id: 'honorable',
      label: 'Güvenilir',
      desc: 'Şehirde sözüne güvenilir; takaslar ve gece karşılaşmaları daha barışçıl çözülür.',
    };
  }
  return {
    id: 'cautious',
    label: 'Temkinli',
    desc: 'Diğer sığınaklar seni hâlâ tartıyor; tutum ve anlaşmalarla itibar kazanabilirsin.',
  };
}

export function pushRadio(s: GameState, kind: RadioItem['kind'], text: string) {
  const list = (s.radioFeed ??= []);
  if (list.some((x) => x.day === s.day && x.text === text)) return;
  list.push({ day: s.day, kind, text });
  if (list.length > 18) list.splice(0, list.length - 18);
}

/** Her canlı yapay zeka sığınağına bu gece ortak haritada gideceği hedefi atar. */
export function planRivalNights(s: GameState, rng: Rng) {
  const winter = phaseOf(s.day) === 'winter';
  for (const n of s.neighbors) {
    if (!n.alive) {
      n.nightTarget = null;
      continue;
    }
    // Bazı geceler içeride kalırlar (özellikle gürültü yüksekse veya stokları rahatsa).
    const stayChance = n.food > n.people * 2.6 && (!winter || n.fuel > 4) ? 0.45 : 0.2;
    if (rng.chance(stayChance)) {
      n.nightTarget = 'home';
      continue;
    }
    const wantFood = n.food < n.people * 2;
    const wantFuel = (winter || s.day >= 8) && n.fuel < 5;
    const scored = LOCATION_IDS.map((id) => {
      const def = LOCATIONS[id];
      const pool = s.locations[id].pool;
      let sc = pool.food * (wantFood ? 2.2 : 1) + pool.fuel * (wantFuel ? 2.2 : 0.7) + pool.parts * 0.9 + pool.meds * 0.8;
      if (def.district === n.district) sc += 4;
      if (n.persona === 'cooperative' && def.harm) sc -= 8;
      if (n.persona === 'opportunist' && def.danger >= 3) sc += 2;
      sc -= s.noise[def.district] * 0.9;
      sc += rng.next() * 4;
      return { id, sc };
    }).sort((a, b) => b.sc - a.sc);
    n.nightTarget = scored[0]?.id ?? 'home';
  }
}

/** Gözetleme görevi: rakip sığınak hakkında taze, tarih damgalı istihbarat toplar. */
export function spyShelter(s: GameState, id: NeighborId): NeighborShelter | null {
  const n = s.neighbors.find((x) => x.id === id);
  if (!n || !n.alive) return null;
  n.intel = {
    day: s.day,
    people: n.people,
    food: Math.round(n.food),
    parts: Math.round(n.parts),
    defense: Math.round(n.defense),
    weapons: n.weapons,
    pact: n.pact,
    nightHint: n.nightTarget && n.nightTarget !== 'home' ? n.nightTarget : null,
  };
  return n;
}

/** Aktif anlaşma önerir; tutum, kişilik ve ihanet damgasına göre kabul/red verir. */
export function tryProposePact(
  s: GameState,
  neighborId: NeighborId,
  pact: PactKind,
): { ok: true; text: string } | { ok: false; error: string } {
  const n = s.neighbors.find((x) => x.id === neighborId);
  if (!n || !n.alive) return { ok: false, error: 'Bu sığınak artık ayakta değil.' };
  if (n.pact === pact) return { ok: false, error: `${n.name} ile zaten bu anlaşma var.` };
  const info = PACT_INFO[pact];
  const stigma = (s.betrayals ?? 0) > 0 ? 1 : 0;
  const needAtt = info.minAttitude + stigma + (n.betrayed ? 2 : 0);
  if (n.attitude < needAtt) {
    return {
      ok: false,
      error: `${n.name} sana yeterince güvenmiyor (en az ${needAtt > 0 ? `+${needAtt}` : needAtt} tutum gerek).`,
    };
  }
  n.pact = pact;
  n.pactUntil = s.day + info.days;
  n.attitude = clamp(n.attitude + 1, -3, 3);
  n.trust = clamp(n.trust + 1, -3, 3);
  const text = `${n.name} ile ${info.name.toLocaleLowerCase('tr')} imzalandı (${info.days} gün).`;
  pushRadio(s, 'diplomacy', `Telsizde konuşuluyor: sizin bodrum ile ${n.name} arasında ${info.name.toLocaleLowerCase('tr')} kuruldu.`);
  return { ok: true, text };
}

/** Anlaşmayı bozma / ihanet: itibar damgası, vicdan bedeli ve şehir tepkisi üretir. */
export function triggerBetrayal(s: GameState, n: NeighborShelter, reason: string): string {
  const hadPact = !!n.pact;
  n.pact = null;
  n.pactUntil = 0;
  n.betrayed = true;
  n.attitude = -3;
  n.trust = -3;
  if (hadPact) {
    s.betrayals = (s.betrayals ?? 0) + 1;
    s.rep.neighbors = clamp(s.rep.neighbors - 2, -3, 3);
    for (const o of s.neighbors) {
      if (o.id !== n.id && o.alive) {
        o.attitude = clamp(o.attitude - (o.persona === 'cooperative' ? 2 : 1), -3, 3);
        if (o.pact === 'alliance') {
          o.pact = null;
          o.pactUntil = 0;
        }
      }
    }
    for (const p of s.people) {
      if (p.status !== 'ok') continue;
      const c = PEOPLE[p.id].conscience;
      if (c > 0) p.morale = clamp(p.morale - c * 6, 0, 100);
    }
    const line = `${n.name} ile anlaşmayı bozdun (${reason}). Telsizde adın "ihanetçi" diye yayıldı; diğer sığınaklar kapılarını kapattı.`;
    pushRadio(s, 'diplomacy', `Telsiz uyarısı: ${n.name} anlaşmaya ihanet edildiğini duyurdu. Şehirde güven sarsıldı.`);
    return line;
  }
  const line = `${n.name} ile ilişkiler koptu.`;
  return line;
}

/** Ortak şehir simülasyonu: rakipler aynı 12 mekândan pay alır, kışla savaşır ve diplomatik gündem üretir. */
export function stepRivalCity(s: GameState, rng: Rng, playerLocId: LocationId | null): { betrayerRaid?: NeighborShelter } {
  const winter = phaseOf(s.day) === 'winter';
  const blizzard = !!s.blizzard;
  let betrayerRaid: NeighborShelter | undefined;

  for (const n of s.neighbors) {
    if (!n.alive) continue;

    // Süresi dolan anlaşmalar.
    if (n.pact && n.pactUntil <= s.day) {
      const old = PACT_INFO[n.pact].name.toLocaleLowerCase('tr');
      n.pact = null;
      n.pactUntil = 0;
      pushRadio(s, 'diplomacy', `${n.name} ile ${old} süresi doldu.`);
    }

    // Rakibin ortak şehirdeki gece yağması (oyuncunun bu gece zaten girdiği mekândan aşırı eksiltme yapılmaz).
    let scavFood = 0;
    let scavParts = 0;
    let scavFuel = 0;
    if (n.nightTarget && n.nightTarget !== 'home') {
      const loc = s.locations[n.nightTarget];
      const busy = n.nightTarget === playerLocId;
      const factor = busy ? 0.05 : 0.09;
      const take = (r: Resource, cap: number) => {
        const amt = round2(Math.min(cap, loc.pool[r] * factor));
        loc.pool[r] = round2(Math.max(0, loc.pool[r] - amt));
        return amt;
      };
      scavFood = take('food', 1.1);
      scavParts = take('parts', 0.9);
      scavFuel = take('fuel', 0.9);
      if (rng.chance(0.08)) {
        const d = LOCATIONS[n.nightTarget].district;
        s.noise[d] = clamp(s.noise[d] + 1, 0, 10);
      }
      if (s.structures.radio >= 1 && rng.chance(0.28)) {
        pushRadio(s, 'rumor', `${DISTRICTS[LOCATIONS[n.nightTarget].district].name} tarafında gece hareketlilik görüldü.`);
      }
    }

    // Rakibin tüketimi ve kendi bodrumunu güçlendirmesi.
    const quiet = s.noise[n.district] < 5 ? 1 : 0.72;
    const passiveFood = rng.next() * n.people * 0.95 * quiet;
    n.food = round2(n.food - n.people * 0.72 + scavFood + passiveFood);
    n.parts = round2(n.parts + scavParts + rng.next() * 0.45);
    const fuelUse = winter ? (blizzard ? 1.4 : 1) : s.day >= 7 ? 0.35 : 0;
    n.fuel = round2(Math.max(0, n.fuel - fuelUse + scavFuel + (winter ? rng.next() * 0.7 : 0.25)));

    // Parçası biriken rakip savunmasını ve silahını geliştirir.
    if (n.parts >= 7 && n.defense < 10 && rng.chance(0.35)) {
      n.parts = round2(n.parts - 3);
      n.defense = round2(n.defense + 1);
    }
    if (n.parts >= 9 && n.weapons < 3 && rng.chance(0.2)) {
      n.parts = round2(n.parts - 4);
      n.weapons += 1;
    }

    // Kış donması veya açlık: gerçekçi nüfus kaybı ve telsiz haberi.
    if (winter && n.fuel <= 0 && rng.chance(blizzard ? 0.45 : 0.2)) {
      pushRadio(s, 'shortage', `${n.name} yakıtsız kaldı; bacalarından iki gündür duman çıkmıyor.`);
      n.food = round2(Math.max(0, n.food - 1));
    }

    if (n.food < 0) {
      n.food = 0;
      n.people -= 1;
      if (n.attitude > -3 && rng.chance(0.45)) n.attitude -= 1;
      if (n.people <= 0) {
        n.alive = false;
        n.pact = null;
        pushRadio(s, 'shortage', `${n.name} sığınağından artık ses gelmiyor.`);
      } else {
        pushRadio(s, 'shortage', `${n.name} sığınağında açlıktan biri hayatını kaybetti.`);
      }
      continue;
    }

    // Fırsatçı veya çaresiz rakibin gizli ihaneti (nadir ama gerçekçi gerilim).
    if (
      !betrayerRaid &&
      n.pact &&
      (n.persona === 'opportunist' || (n.persona === 'desperate' && n.food < n.people)) &&
      n.trust <= 0 &&
      s.day >= 8 &&
      rng.chance(0.06)
    ) {
      n.pact = null;
      n.pactUntil = 0;
      n.attitude = -3;
      n.betrayed = true;
      betrayerRaid = n;
      pushRadio(s, 'conflict', `${n.name} anlaşmayı hiçe sayıp gece karanlığında kapınıza dayandı!`);
    }
  }

  return { betrayerRaid };
}

/** Sabah diplomatik teklifleri ve yeni gece rotası hazırlar. */
export function buildMorningDiplomacy(s: GameState, rng: Rng) {
  planRivalNights(s, rng);
  s.offers = [];
  if (s.day < 2) return;

  // Tipi ve hava uyarısı.
  const reach = s.structures.radio ? 2 : 1;
  for (let offset = 1; offset <= reach; offset++) {
    if (isBlizzardDay(s.day + offset)) {
      pushRadio(s, 'weather', `${offset} gün sonra şiddetli tipi bekleniyor: yakıt ihtiyacı artacak, sıcak yataklar kritik.`);
    }
  }

  // Seviye 2 telsiz: bir rakibin bu geceki hedefinden şifreli ipucu yakalar.
  if (s.structures.radio >= 2 && !s.damaged?.radio) {
    const moving = s.neighbors.filter((n) => n.alive && n.nightTarget && n.nightTarget !== 'home');
    if (moving.length) {
      const pick = rng.pick(moving);
      const loc = LOCATIONS[pick.nightTarget as LocationId];
      pushRadio(s, 'rumor', `Şifreli alıcı: ${pick.name} ekibi bu gece ${loc.name} tarafına hazırlanıyor olabilir.`);
    }
  }

  const radioBoost = s.radioUsedDay === s.day - 1 ? 0.35 : 0;
  const candidates = s.neighbors.filter((n) => n.alive && n.attitude >= -1);
  if (!candidates.length) return;

  for (const n of candidates) {
    if (s.offers.length >= 2) break;
    if (!rng.chance(0.28 + radioBoost)) continue;

    // Anlaşma teklifi
    if (!n.pact && n.attitude >= 0 && (s.betrayals ?? 0) === 0 && rng.chance(0.45)) {
      const pact: PactKind = n.attitude >= 1 ? 'alliance' : n.persona === 'trader' ? 'supply' : 'truce';
      s.offers.push({
        id: `offer-${s.day}-${n.id}-pact`,
        from: n.id,
        day: s.day,
        kind: 'pact',
        pact,
        text: `${n.name} telsizden ${PACT_INFO[pact].name.toLocaleLowerCase('tr')} teklif ediyor: "${PACT_INFO[pact].text}"`,
      });
      continue;
    }

    // Takas teklifi (kışın yakıt, diğer günlerde yiyecek/parça/ilaç)
    const winter = phaseOf(s.day) === 'winter';
    const give: Resource = winter && s.stock.parts >= 3 ? 'parts' : n.food < n.people * 1.8 ? 'food' : 'parts';
    const get: Resource = give === 'food' ? 'parts' : winter ? 'fuel' : 'food';
    const giveN = give === 'food' ? 2 : 3;
    const bonus = n.pact === 'supply' ? 1 : 0;
    const getN = Math.max(1, Math.round((giveN * RES_VALUE[give]) / RES_VALUE[get]) + bonus);
    s.offers.push({
      id: `offer-${s.day}-${n.id}-trade`,
      from: n.id,
      day: s.day,
      kind: 'trade',
      give,
      giveN,
      get,
      getN,
      text: `${n.name} kapıdan haber gönderdi: ${giveN} ${RES_LABEL_TR[give]} karşılığında ${getN} ${RES_LABEL_TR[get]} teklif ediyor.`,
    });
  }
}

const RES_LABEL_TR: Record<Resource, string> = {
  food: 'yiyecek',
  water: 'su',
  fuel: 'yakıt',
  meds: 'ilaç',
  parts: 'parça',
};

/** Sabah gelen diplomatik teklifi kabul veya reddeder. */
export function resolveDiplomacyOffer(
  s: GameState,
  offerId: string,
  accept: boolean,
): { ok: true; text: string } | { ok: false; error: string } {
  const list = s.offers ?? [];
  const idx = list.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: 'Bu teklif artık geçerli değil.' };
  const offer = list[idx]!;
  const n = s.neighbors.find((x) => x.id === offer.from);
  if (!n || !n.alive) {
    list.splice(idx, 1);
    return { ok: false, error: 'Teklifi gönderen sığınak artık yok.' };
  }

  if (!accept) {
    list.splice(idx, 1);
    return { ok: true, text: `${n.name} teklifi kibarca geri çevrildi.` };
  }

  if (offer.kind === 'pact' && offer.pact) {
    const info = PACT_INFO[offer.pact];
    n.pact = offer.pact;
    n.pactUntil = s.day + info.days;
    n.attitude = clamp(n.attitude + 1, -3, 3);
    n.trust = clamp(n.trust + 1, -3, 3);
    list.splice(idx, 1);
    pushRadio(s, 'diplomacy', `${n.name} ile ${info.name.toLocaleLowerCase('tr')} kuruldu.`);
    return { ok: true, text: `${n.name} ile ${info.name.toLocaleLowerCase('tr')} kabul edildi (${info.days} gün).` };
  }

  if (offer.kind === 'trade' && offer.give && offer.giveN && offer.get && offer.getN) {
    if (s.stock[offer.give] < offer.giveN) {
      return { ok: false, error: `Bunun için ${offer.giveN} ${RES_LABEL_TR[offer.give]} gerekiyor.` };
    }
    s.stock[offer.give] = round2(s.stock[offer.give] - offer.giveN);
    s.stock[offer.get] = round2(s.stock[offer.get] + offer.getN);
    if (offer.give === 'food') n.food = round2(n.food + offer.giveN);
    if (offer.give === 'parts') n.parts = round2(n.parts + offer.giveN);
    if (offer.get === 'food') n.food = round2(Math.max(0, n.food - offer.getN));
    if (offer.get === 'parts') n.parts = round2(Math.max(0, n.parts - offer.getN));
    n.attitude = clamp(n.attitude + 1, -3, 3);
    list.splice(idx, 1);
    return {
      ok: true,
      text: `${n.name} ile anlaşmalı takas yapıldı: −${offer.giveN} ${RES_LABEL_TR[offer.give]}, +${offer.getN} ${RES_LABEL_TR[offer.get]}.`,
    };
  }

  list.splice(idx, 1);
  return { ok: true, text: `${n.name} ile temas kuruldu.` };
}
