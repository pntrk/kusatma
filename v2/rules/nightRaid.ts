// Etkileşimli oda oda gece keşfi ve aynı mekânda rakip sığınak karşılaşması.
// Saf, belirlenimci durum makinesi: tüm hamleler yeni oturum döndürür.
import { LOCATIONS, PEOPLE } from './content';
import { teamOf, tripOdds } from './odds';
import { Rng } from './rng';
import type {
  GameState,
  InteractiveTripResult,
  LocationId,
  NeighborId,
  PactKind,
  PersonId,
  Resource,
  RivalPersona,
  Stock,
} from './types';
import { RESOURCES } from './types';

const emptyStock = (): Stock => ({ food: 0, water: 0, fuel: 0, meds: 0, parts: 0 });
const round2 = (v: number) => Math.round(v * 100) / 100;

export interface NightRoom {
  id: string;
  name: string;
  desc: string;
  floor: 'Üst kat' | 'Zemin' | 'Bodrum';
  searched: boolean;
  locked: boolean;
  listened: boolean;
  danger: number;
  loot: Stock;
  weaponHere: boolean;
  rivalHere: boolean;
}

export interface RivalEncounter {
  shelterId: NeighborId;
  shelterName: string;
  persona: RivalPersona;
  pact: PactKind | null;
  attitude: number;
  strength: number;
  rivalBag: Stock;
  resolved?: 'hid' | 'shared' | 'threatened' | 'ambushed' | 'betrayed_by_rival';
  summary?: string;
}

export interface NightSession {
  seed: number;
  rngState: number;
  day: number;
  targetId: LocationId;
  locationName: string;
  approach: 'quiet' | 'fast';
  team: PersonId[];
  teamScav: number;
  teamFight: number;
  hasRunner: boolean;
  hasTool: boolean;
  weapons: number;
  betrayals: number;
  /** 22:00 = 0, 05:00 = 420 dakika. */
  minute: number;
  maxMinute: number;
  /** 0..100 mekân içi gürültü ve dikkat eşiği. */
  noise: number;
  carryCap: number;
  bag: Stock;
  bagWeapon: boolean;
  rooms: NightRoom[];
  activeRoom: number;
  encounter: RivalEncounter | null;
  encounterOpen: boolean;
  woundedId?: PersonId;
  deadId?: PersonId;
  caught: boolean;
  done: boolean;
  log: string[];
}

interface RoomTemplate {
  name: string;
  floor: NightRoom['floor'];
  desc: string;
  locked?: boolean;
  dangerDelta?: number;
}

const ROOM_TEMPLATES: Record<LocationId, RoomTemplate[]> = {
  apartment: [
    { name: 'Giriş merdiveni', floor: 'Zemin', desc: 'Kırık camlar ve devrilmiş posta kutuları. Ayak sesi yankılanıyor.' },
    { name: 'Mutfak dairesi', floor: 'Üst kat', desc: 'Yarım kalmış sofra, dolaplarda birkaç unutulmuş konserve olabilir.' },
    { name: 'Kilitli kömürlük', floor: 'Bodrum', desc: 'Demir sürgü paslanmış; içeride yakıt ve alet parçası kokusu var.', locked: true, dangerDelta: 1 },
  ],
  school: [
    { name: 'Koridor ve vestiyer', floor: 'Zemin', desc: 'Sıralar barikat gibi dizilmiş, duvarlarda tebeşir izleri.' },
    { name: 'Kazan dairesi', floor: 'Bodrum', desc: 'Kömür çuvalları ve yakıt bidonları karanlıkta seçiliyor.', dangerDelta: 1 },
    { name: 'Revir dolabı', floor: 'Üst kat', desc: 'Kilitli ecza dolabı ve birkaç su şişesi.', locked: true },
  ],
  elderly: [
    { name: 'Bekleme salonu', floor: 'Zemin', desc: 'Battaniyeler ve fısıltılar. İçeride hâlâ yaşayanlar var.' },
    { name: 'Yemekhane kileri', floor: 'Zemin', desc: 'Raflarda yaşlılara ayrılmış konserve ve su.' },
    { name: 'Hemşire odası', floor: 'Üst kat', desc: 'İlaç kutuları düzenli dizilmiş; kapı aralık.', locked: true, dangerDelta: 1 },
  ],
  bakery: [
    { name: 'Tezgâh önü', floor: 'Zemin', desc: 'Un tozu her yeri kaplamış; raflar yarı boş.' },
    { name: 'Odun deposu', floor: 'Bodrum', desc: 'Fırın odunları ve yedek yakıt bidonları.' },
    { name: 'Arka kiler', floor: 'Zemin', desc: 'Kilitli kapının ardında çuvallar ve yağ tenekeleri.', locked: true, dangerDelta: 1 },
  ],
  pharmacy: [
    { name: 'Vitrin ve kasa', floor: 'Zemin', desc: 'Kırık şişeler; sokaktan gözcü feneri geçiyor.' },
    { name: 'İlaç deposu', floor: 'Bodrum', desc: 'Kilitli çelik dolaplar; yüksek değer ama yüksek risk.', locked: true, dangerDelta: 1 },
    { name: 'Arka laboratuvar', floor: 'Zemin', desc: 'Şişeler, sargı bezleri ve temiz su kapları.', dangerDelta: 1 },
  ],
  hardware: [
    { name: 'Ön reyon', floor: 'Zemin', desc: 'Çivi kutuları, halatlar ve hurda demir.' },
    { name: 'Arka atölye', floor: 'Zemin', desc: 'El aletleri ve yedek parçalar.', dangerDelta: 1 },
    { name: 'Demir kasa odası', floor: 'Bodrum', desc: 'Kilitli kepenk ardında temiz parça ve yakıt.', locked: true, dangerDelta: 1 },
  ],
  supermarket: [
    { name: 'Kasa hatları', floor: 'Zemin', desc: 'Devrilmiş sepetler; gölgelerde çete gözcüleri olabilir.' },
    { name: 'Soğuk hava deposu', floor: 'Bodrum', desc: 'Kilitli sürgülü kapı; bozulmamış erzak burada.', locked: true, dangerDelta: 1 },
    { name: 'İçecek koridoru', floor: 'Zemin', desc: 'Su kolileri ve unutulmuş konserveler.', dangerDelta: 1 },
    { name: 'Müdür odası', floor: 'Üst kat', desc: 'İlk yardım çantası ve stok listesi.', locked: true, dangerDelta: 1 },
  ],
  gasStation: [
    { name: 'Market bölümü', floor: 'Zemin', desc: 'Kırık dolaplarda atıştırmalık ve su.' },
    { name: 'Pompa deposu', floor: 'Bodrum', desc: 'Yakıt bidonları ve hortumlar; en ufak kıvılcım tehlikeli.', dangerDelta: 1 },
    { name: 'Tamir kanalı', floor: 'Zemin', desc: 'Kilitli takım dolabı ve yedek parçalar.', locked: true },
  ],
  hospital: [
    { name: 'Acil girişi', floor: 'Zemin', desc: 'Asker devriyesi yakın; içeriden iniltiler geliyor.' },
    { name: 'Eczane deposu', floor: 'Bodrum', desc: 'Kilitli kapı ardında antibiyotik ve sargı.', locked: true, dangerDelta: 1 },
    { name: 'Cerrahi kat', floor: 'Üst kat', desc: 'Tıbbi malzeme ve yedek jeneratör parçaları.', dangerDelta: 1 },
  ],
  factory: [
    { name: 'Üretim holü', floor: 'Zemin', desc: 'Sessiz makineler; demir parçalar ve kayışlar.' },
    { name: 'Jeneratör dairesi', floor: 'Bodrum', desc: 'Kilitli mazot tankı ve ağır yedek parçalar.', locked: true, dangerDelta: 1 },
    { name: 'Yükleme rampası', floor: 'Zemin', desc: 'Kasalar ve hurda yığınları.', dangerDelta: 1 },
  ],
  railyard: [
    { name: 'Bekleme peronu', floor: 'Zemin', desc: 'Terk edilmiş valizler; karşı rayda ateş yanıyor.' },
    { name: 'Yük vagonu', floor: 'Zemin', desc: 'Mühürlü kapı; kömür ve demir aksam dolu.', locked: true, dangerDelta: 1 },
    { name: 'Makas kulübesi', floor: 'Üst kat', desc: 'Mazot bidonları ve tamir aletleri.', dangerDelta: 1 },
  ],
  checkpoint: [
    { name: 'Kum torbası mevzii', floor: 'Zemin', desc: 'Projektör 20 saniyede bir burayı tarıyor.', dangerDelta: 1 },
    { name: 'Mühimmat sandığı', floor: 'Bodrum', desc: 'Kilitli askeri sandık: silah, ilaç ve kumanya.', locked: true, dangerDelta: 2 },
    { name: 'Nöbet kulübesi', floor: 'Zemin', desc: 'Su bidonları, konserve ve telsiz parçaları.', dangerDelta: 1 },
  ],
};

export function bagUsed(bag: Stock): number {
  return round2(RESOURCES.reduce((a, r) => a + bag[r], 0));
}

export function formatClock(minute: number): string {
  const total = 22 * 60 + Math.max(0, Math.round(minute));
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Akşam planından etkileşimli gece keşfi oturumu oluşturur. */
export function createNightSession(s: GameState): NightSession | null {
  const plan = s.night;
  if (!plan.target || plan.target.kind !== 'loc') return null;
  const team = teamOf(s, plan);
  if (!team.length) return null;
  const targetId = plan.target.id;
  const def = LOCATIONS[targetId];
  const odds = tripOdds(s, plan);
  if (!odds) return null;

  const seed = ((s.seed ^ (s.day * 7919) ^ (targetId.charCodeAt(0) * 131)) >>> 0) || 1;
  const rng = new Rng(seed);
  const templates = ROOM_TEMPLATES[targetId];

  // Mekânın gerçek havuzunu odalara dağıt (tam sayılara yuvarlayarak).
  const pool = s.locations[targetId].pool;
  const rooms: NightRoom[] = templates.map((t, idx) => ({
    id: `r${idx}`,
    name: t.name,
    desc: t.desc,
    floor: t.floor,
    searched: false,
    locked: !!t.locked,
    listened: false,
    danger: Math.max(1, Math.min(6, def.danger + (t.dangerDelta ?? 0))),
    loot: emptyStock(),
    weaponHere: false,
    rivalHere: false,
  }));

  for (const r of RESOURCES) {
    const total = Math.floor(pool[r]);
    for (let i = 0; i < total; i++) {
      // Kilitli ve derin odalar daha zengin ganimet taşır.
      const idx = rng.chance(0.55) ? rooms.length - 1 : rng.int(0, rooms.length - 1);
      rooms[idx]!.loot[r] += 1;
    }
  }
  if (def.weaponChance && rng.chance(def.weaponChance)) {
    rooms[rooms.length - 1]!.weaponHere = true;
  }

  // Aynı gece bu mekâna gelen yapay zeka rakip sığınak var mı?
  let rival = s.neighbors.find((n) => n.alive && n.nightTarget === targetId) ?? null;
  if (!rival && s.day >= 2 && def.danger >= 2 && rng.chance(0.26)) {
    const candidates = s.neighbors.filter((n) => n.alive && n.nightTarget !== 'home');
    if (candidates.length) rival = rng.pick(candidates);
  }

  let encounter: RivalEncounter | null = null;
  if (rival) {
    const rivalRoomIdx = rooms.length > 1 ? rng.int(1, rooms.length - 1) : 0;
    rooms[rivalRoomIdx]!.rivalHere = true;
    const rivalBag = emptyStock();
    rivalBag.food = rng.int(1, 2);
    rivalBag.parts = rng.int(1, 2);
    if (def.pool.meds > 2) rivalBag.meds = 1;
    if (def.pool.fuel > 3) rivalBag.fuel = 1;
    encounter = {
      shelterId: rival.id,
      shelterName: rival.name,
      persona: rival.persona,
      pact: rival.pact,
      attitude: rival.attitude,
      strength: Math.max(2, rival.weapons * 2 + Math.min(3, rival.people)),
      rivalBag,
    };
  }

  const teamScav = team.reduce((a, p) => a + p.skills.scav, 0);
  const teamFight = team.reduce((a, p) => a + p.skills.fight, 0);
  const startNoise = Math.min(35, s.noise[def.district] * 3 + (plan.approach === 'fast' ? 12 : 0));

  return {
    seed,
    rngState: rng.currentState,
    day: s.day,
    targetId,
    locationName: def.name,
    approach: plan.approach,
    team: team.map((p) => p.id),
    teamScav,
    teamFight,
    hasRunner: team.some((p) => PEOPLE[p.id].perk === 'runner'),
    hasTool: s.gear.tools > 0,
    weapons: s.laws.arms === 'armsAtHome' ? 0 : Math.min(s.gear.weapons, team.length),
    betrayals: s.betrayals ?? 0,
    minute: plan.approach === 'fast' ? 20 : 35,
    maxMinute: 420,
    noise: startNoise,
    carryCap: Math.max(3, Math.round(odds.carry)),
    bag: emptyStock(),
    bagWeapon: false,
    rooms,
    activeRoom: 0,
    encounter,
    encounterOpen: false,
    caught: false,
    done: false,
    log: [
      `${def.name} kapısından içeri sızdınız (${plan.approach === 'quiet' ? 'sessiz giriş' : 'hızlı giriş'}). Şafak 05:00'te söker.`,
    ],
  };
}

function cloneSession(s: NightSession): NightSession {
  return structuredClone(s);
}

function advanceClock(s: NightSession, mins: number, noiseDelta: number, rng: Rng) {
  s.minute = Math.min(s.maxMinute, s.minute + mins);
  s.noise = Math.max(0, Math.min(100, s.noise + noiseDelta));
  if (s.minute >= s.maxMinute && !s.done) {
    s.log.push('Şafak sökmeye başladı! Ekip son anda arka sokaklardan kaçmak zorunda kaldı.');
    if (s.noise >= 55 && !s.woundedId && rng.chance(0.45)) {
      s.woundedId = s.team[0];
      s.log.push('Kaçış sırasında biri sıyrık aldı.');
    }
    s.done = true;
  }
}

export function raidMove(prev: NightSession, roomIndex: number): NightSession {
  if (prev.done || prev.encounterOpen || roomIndex === prev.activeRoom) return prev;
  if (roomIndex < 0 || roomIndex >= prev.rooms.length) return prev;
  const s = cloneSession(prev);
  const rng = new Rng(s.rngState);
  s.activeRoom = roomIndex;
  const room = s.rooms[roomIndex]!;
  s.log.push(`${room.name} bölümüne geçtiniz.`);
  advanceClock(s, 18, s.hasRunner ? 2 : 4, rng);
  s.rngState = rng.currentState;
  return s;
}

export function raidListen(prev: NightSession): NightSession {
  if (prev.done || prev.encounterOpen) return prev;
  const s = cloneSession(prev);
  const rng = new Rng(s.rngState);
  const room = s.rooms[s.activeRoom]!;
  room.listened = true;
  if (room.rivalHere && s.encounter && !s.encounter.resolved) {
    s.log.push(`Kapı aralığından fısıltılar geliyor: içeride ${s.encounter.shelterName} ekibi var!`);
  } else {
    const items = RESOURCES.filter((r) => room.loot[r] > 0).length;
    s.log.push(items ? `İçerisi sakin görünüyor; ${items} farklı türde malzeme izi var.` : 'İçeriden ses gelmiyor, ama raflar pek dolu değil.');
  }
  advanceClock(s, 15, -3, rng);
  s.rngState = rng.currentState;
  return s;
}

export function raidSearch(prev: NightSession, mode: 'quiet' | 'fast'): NightSession {
  if (prev.done || prev.encounterOpen) return prev;
  const s = cloneSession(prev);
  const rng = new Rng(s.rngState);
  const room = s.rooms[s.activeRoom]!;
  if (room.searched) return prev;

  // Kilitli oda kontrolü
  let lockNoise = 0;
  let lockTime = 0;
  if (room.locked) {
    if (s.hasTool) {
      room.locked = false;
      lockNoise = mode === 'quiet' ? 8 : 14;
      lockTime = 15;
      s.log.push('Levye ile kilidi hızla kanırttınız.');
    } else {
      room.locked = false;
      lockNoise = 24;
      lockTime = 25;
      s.log.push('Levye yok; kilidi zorlamak gürültü çıkardı!');
    }
  }

  const timeCost = (mode === 'quiet' ? 42 : 22) + lockTime;
  const baseNoise = (mode === 'quiet' ? 8 : 20) + lockNoise - Math.min(6, s.teamScav * 2);
  room.searched = true;

  // Aynı odada rakip ekip varsa canlı karşılaşma açılır!
  if (room.rivalHere && s.encounter && !s.encounter.resolved) {
    s.encounterOpen = true;
    s.log.push(`Fener ışığı karşı duvara vurdu: ${s.encounter.shelterName} ekibiyle göz göze geldiniz!`);
    advanceClock(s, Math.min(20, timeCost), Math.max(4, baseNoise), rng);
    s.rngState = rng.currentState;
    return s;
  }

  // Tehlike/devriye kontrolü (gürültü yükseldikçe risk artar).
  const newNoise = Math.min(100, s.noise + Math.max(2, baseNoise));
  const riskChance = Math.max(0.03, (newNoise - 45) / 140 + (room.danger - 2) * 0.05 - s.teamScav * 0.02);
  if (newNoise >= 55 && rng.chance(riskChance)) {
    const lethal = newNoise >= 85 && room.danger >= 4 && s.weapons === 0 && rng.chance(0.32);
    if (lethal) {
      s.caught = true;
      s.woundedId = s.team[0];
      s.bag = emptyStock();
      s.bagWeapon = false;
      s.log.push('Gürültü devriyeyi çekti! Çantaları bırakıp karanlığa kaçtınız.');
      s.done = true;
    } else {
      s.woundedId = s.team[0];
      s.log.push('Arama sırasında beklenmedik bir tehlike çıktı; biri yaralandı ama aramayı tamamladınız.');
    }
  } else {
    const foundCount = RESOURCES.reduce((a, r) => a + room.loot[r], 0);
    s.log.push(foundCount > 0 || room.weaponHere ? `${room.name} arandı; bulduklarını sırt çantana seç.` : `${room.name} arandı ama işe yarar bir şey çıkmadı.`);
  }

  advanceClock(s, timeCost, Math.max(2, baseNoise), rng);
  s.rngState = rng.currentState;
  return s;
}

export function raidTake(prev: NightSession, res: Resource, delta: 1 | -1): NightSession {
  if (prev.done || prev.encounterOpen) return prev;
  const s = cloneSession(prev);
  const room = s.rooms[s.activeRoom]!;
  if (!room.searched) return prev;
  if (delta > 0) {
    if (room.loot[res] < 1) return prev;
    if (bagUsed(s.bag) + 1 > s.carryCap) return prev;
    room.loot[res] = round2(room.loot[res] - 1);
    s.bag[res] = round2(s.bag[res] + 1);
  } else {
    if (s.bag[res] < 1) return prev;
    s.bag[res] = round2(s.bag[res] - 1);
    room.loot[res] = round2(room.loot[res] + 1);
  }
  return s;
}

export function raidTakeWeapon(prev: NightSession): NightSession {
  if (prev.done || prev.encounterOpen) return prev;
  const s = cloneSession(prev);
  const room = s.rooms[s.activeRoom]!;
  if (!room.searched || !room.weaponHere) return prev;
  room.weaponHere = false;
  s.bagWeapon = true;
  s.log.push('Tabancayı çantanın yan gözüne yerleştirdiniz.');
  return s;
}

export function raidEncounter(
  prev: NightSession,
  choice: 'hide' | 'share' | 'threaten' | 'ambush',
): NightSession {
  if (!prev.encounterOpen || !prev.encounter || prev.encounter.resolved) return prev;
  const s = cloneSession(prev);
  const rng = new Rng(s.rngState);
  const enc = s.encounter!;
  const room = s.rooms[s.activeRoom]!;
  const myPower = s.teamFight * 1.4 + s.weapons * 2.4 + s.team.length;

  if (choice === 'hide') {
    const hideChance = Math.max(0.25, Math.min(0.92, 0.85 - s.noise * 0.006 + s.teamScav * 0.05));
    if (rng.chance(hideChance)) {
      enc.resolved = 'hid';
      enc.summary = `${enc.shelterName} ekibini fark edilmeden izlediniz; yan odadan geçip gittiler.`;
      // Rakip odanın yarısını alıp gider, ama çatışma olmaz.
      for (const r of RESOURCES) room.loot[r] = Math.floor(room.loot[r] * 0.6);
      s.log.push(enc.summary);
    } else {
      enc.resolved = 'threatened';
      enc.summary = `Gölgede fark edildiniz! ${enc.shelterName} ekibi bağırarak geri çekildi, gürültü sokağa taştı.`;
      s.noise = Math.min(100, s.noise + 18);
      s.log.push(enc.summary);
    }
  } else if (choice === 'share') {
    const friendly = enc.pact !== null || enc.attitude >= 0 || enc.persona === 'cooperative' || enc.persona === 'trader';
    const rivalDoubleCross = enc.persona === 'opportunist' && s.weapons === 0 && s.betrayals === 0 && rng.chance(0.28);
    if (rivalDoubleCross) {
      enc.resolved = 'betrayed_by_rival';
      enc.summary = `${enc.shelterName} el sıkışır gibi yapıp saldırdı! İtiş kakışta yaralandınız ama kaçabildiniz.`;
      s.woundedId = s.team[0];
      s.noise = Math.min(100, s.noise + 20);
      for (const r of RESOURCES) room.loot[r] = 0;
      s.log.push(enc.summary);
    } else if (friendly && s.betrayals === 0) {
      enc.resolved = 'shared';
      enc.summary = `${enc.shelterName} ile ganimeti sessizce bölüştünüz. İki ekip de kan dökmeden ayrıldı.`;
      // Barışçıl paylaşım: odadaki ganimetin çoğu kalır, üstüne küçük bir dostluk payı eklenir.
      room.loot.food += 1;
      s.log.push(enc.summary);
    } else {
      enc.resolved = 'shared';
      enc.summary = `${enc.shelterName} temkinli yaklaştı ama yarı yarıya bölüşmeyi kabul etti.`;
      for (const r of RESOURCES) room.loot[r] = Math.ceil(room.loot[r] * 0.5);
      s.log.push(enc.summary);
    }
  } else if (choice === 'threaten') {
    s.noise = Math.min(100, s.noise + 18);
    if (myPower >= enc.strength - 0.5 || rng.chance(0.45)) {
      enc.resolved = 'threatened';
      enc.summary = `Silah ve kararlılıkla ${enc.shelterName} ekibini geri püskürttünüz; oda size kaldı ama düşmanlık doğdu.`;
      s.log.push(enc.summary);
    } else {
      enc.resolved = 'threatened';
      s.woundedId = s.team[0];
      enc.summary = `${enc.shelterName} gözdağına boyun eğmedi; kısa boğuşmada biri yaralandı, iki ekip dağıldı.`;
      for (const r of RESOURCES) room.loot[r] = Math.floor(room.loot[r] * 0.5);
      s.log.push(enc.summary);
    }
  } else {
    // Pusu / Çatışma: rakibin sırt çantasını ele geçirme şansı ama yüksek risk & ihanet damgası!
    s.noise = Math.min(100, s.noise + 28);
    enc.resolved = 'ambushed';
    const winChance = Math.max(0.25, Math.min(0.88, 0.5 + (myPower - enc.strength) * 0.1));
    if (rng.chance(winChance)) {
      for (const r of RESOURCES) room.loot[r] += enc.rivalBag[r];
      if (rng.chance(0.45)) s.woundedId = s.team[0];
      enc.summary = `${enc.shelterName} ekibine pusu kurdunuz; çantalarındaki erzağı da odada bıraktılar.${s.woundedId ? ' Çatışmada biri yaralandı.' : ''}`;
      s.log.push(enc.summary);
    } else {
      s.woundedId = s.team[0];
      s.caught = rng.chance(0.35);
      enc.summary = `${enc.shelterName} pusuya karşılık verdi! Ağır darbe alıp geri çekildiniz.`;
      s.log.push(enc.summary);
      if (s.caught) {
        s.bag = emptyStock();
        s.done = true;
      }
    }
  }

  s.encounterOpen = false;
  advanceClock(s, 25, 0, rng);
  s.rngState = rng.currentState;
  return s;
}

export function raidExtract(prev: NightSession): NightSession {
  if (prev.done) return prev;
  const s = cloneSession(prev);
  s.done = true;
  s.log.push(`${formatClock(s.minute)} itibarıyla sığınağa dönüş yoluna çıktınız.`);
  return s;
}

/** Etkileşimli oturumu ana motorun tüketebileceği sonuca çevirir. */
export function toInteractiveResult(s: NightSession): InteractiveTripResult {
  const outcome: InteractiveTripResult['outcome'] = s.caught ? 'caught' : s.woundedId ? 'wounded' : 'ok';
  const extraNoise = s.noise >= 70 ? 2 : s.noise >= 40 ? 1 : 0;
  const encounter =
    s.encounter && s.encounter.resolved
      ? {
          shelterId: s.encounter.shelterId,
          resolution: s.encounter.resolved,
          note: s.encounter.summary ?? '',
        }
      : undefined;
  return {
    targetId: s.targetId,
    outcome,
    loot: { ...s.bag },
    weaponFound: s.bagWeapon,
    extraNoise,
    woundedId: s.woundedId,
    deadId: s.deadId,
    summary: s.log[s.log.length - 1] ?? `${s.locationName} seferi tamamlandı.`,
    encounter,
  };
}
