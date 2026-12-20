// Kuşatma v2 içerik tabloları: karakterler, mekânlar, yapılar, yükseltmeler, kurallar, takvim ve rakip sığınaklar.
// Sayılar burada; kurallar engine.ts, diplomacy.ts ve nightRaid.ts'te. Denge ayarı bu dosyadan yapılır.
import type {
  CraftId,
  DistrictId,
  Faction,
  LawId,
  LawSlot,
  LocationId,
  NeighborShelter,
  PactKind,
  PersonId,
  Resource,
  RivalPersona,
  Skill,
  Stock,
  StructureId,
} from './types';

export const SEASON_DAYS = 30;
export const START_CREW = 3;
export const MAX_TEAM = 2;

export const START_STOCK: Stock = { food: 8, water: 6, fuel: 4, meds: 2, parts: 7 };

/** Takvim: 1–10 sonbahar, 11–22 kış, 23–30 son baskı. */
export const WINTER_START = 11;
export const WINTER_END = 22;
/** Kışın aşırı soğuk tipi günleri (telsiz önceden uyarır). */
export const BLIZZARD_DAYS: readonly number[] = [14, 18, 21];
export const isBlizzardDay = (day: number) => BLIZZARD_DAYS.includes(day);

export type SeasonPhase = 'autumn' | 'winter' | 'final';
export function phaseOf(day: number): SeasonPhase {
  if (day < WINTER_START) return 'autumn';
  if (day <= WINTER_END) return 'winter';
  return 'final';
}
/** Gecenin tehdidi (0..3): mekân tehlikesine ve eve baskın olasılığına eklenir. */
export function threatOf(day: number): number {
  const p = phaseOf(day);
  if (p === 'autumn') return day >= 7 ? 1 : 0;
  if (p === 'winter') return 1;
  return day >= 26 ? 3 : 2;
}
/** Sağlam kapı kurulunca kış ve son baskıda günlük yakıt ihtiyacından düşen miktar. */
export const DOOR_HEAT_SAVING = 0.25;
/** Yalıtımlı soba (Sv.2) ek yakıt tasarrufu çarpanı. */
export const STOVE_V2_MULT = 0.72;
/** Tipi gününde ek yakıt ihtiyacı. */
export const BLIZZARD_EXTRA_FUEL = 0.5;

/** Günlük yakıt ihtiyacı (soba yanarken). Sonbaharda gece serinliği, kışta ve tipide asıl yük. */
export function fuelNeed(day: number, sealed = false, stoveLevel = 1, blizzard = false): number {
  const p = phaseOf(day);
  let base = p === 'winter' ? 1.5 : p === 'final' ? 1 : day >= 6 ? 0.5 : 0;
  if (blizzard && base > 0) base += BLIZZARD_EXTRA_FUEL;
  if (sealed && base > 0.5) base -= DOOR_HEAT_SAVING;
  if (stoveLevel >= 2 && base > 0) base *= STOVE_V2_MULT;
  return Math.round(Math.max(0, base) * 100) / 100;
}

export const MAX_WARM_BEDS = 2;
export const BURN_PARTS_COST = 2;
export const BURN_FUEL_GAIN = 1;
export const REPAIR_PARTS = 2;
export const REPAIR_WORK = 2;

export type Perk =
  | 'medic'
  | 'builder'
  | 'cook'
  | 'soldier'
  | 'tinker'
  | 'trader'
  | 'runner'
  | 'informant'
  | 'quick'
  | 'wise';

export interface PersonDef {
  id: PersonId;
  name: string;
  role: string;
  /** Neden burada: kuşatmaya nasıl yakalandığı (tek cümle, oyunun içinde anlatılır). */
  bio: string;
  /** Vicdan: savunmasızdan alınan her şey bu kişiyi ne kadar yaralar (0 hiç, 2 derinden). */
  conscience: 0 | 1 | 2;
  skills: Record<Skill, number>;
  perk: Perk;
  perkText: string;
}

export const PEOPLE: Record<PersonId, PersonDef> = {
  doctor: {
    id: 'doctor',
    name: 'Elif Karaca',
    role: 'Veteriner',
    bio: 'Mahallenin veterineriydi. Kliniği ilk gece yıkıldı; insan yarası sarmayı şimdi zorunluluktan öğreniyor.',
    conscience: 2,
    skills: { scav: 1, fight: 0, craft: 0, care: 3 },
    perk: 'medic',
    perkText: 'Bakarken hastalığı da iyileştirir; ilaç iki kat işe yarar.',
  },
  mechanic: {
    id: 'mechanic',
    name: 'Mert Ustaoğlu',
    role: 'Oto tamircisi',
    bio: 'Bir kulağı doğuştan duymuyor; ordu onu almadı. Dükkânı yandığından beri elleri boş kalmasın diye her şeyi tamir ediyor.',
    conscience: 1,
    skills: { scav: 1, fight: 1, craft: 3, care: 0 },
    perk: 'builder',
    perkText: 'Yapı ve tamir işinde fazladan 1 iş gücü.',
  },
  cook: {
    id: 'cook',
    name: 'Sevgi Demir',
    role: 'Aşçı',
    bio: 'Çarşıdaki lokantanın aşçısıydı. Lokanta vurulduğunda mutfaktaydı; bir tek o çıktı.',
    conscience: 1,
    skills: { scav: 1, fight: 0, craft: 1, care: 1 },
    perk: 'cook',
    perkText: 'Ayaktayken evin yiyecek tüketimi %20 azalır.',
  },
  veteran: {
    id: 'veteran',
    name: 'Tuna Bozkurt',
    role: 'Avcı',
    bio: 'Ömrü dağda tüfekle geçmiş, 63 yaşında. Kızını görmeye geldiği şehirde kuşatmaya yakalandı; kızından haber yok.',
    conscience: 0,
    skills: { scav: 1, fight: 3, craft: 0, care: 0 },
    perk: 'soldier',
    perkText: 'Nöbette savunmaya +2 katar.',
  },
  engineer: {
    id: 'engineer',
    name: 'Defne Yalçın',
    role: 'İnşaat mühendisi',
    bio: 'Hangi binanın ayakta kalacağını, hangisinin çökeceğini herkesten iyi bilir. Kendi çizdiği köprü geçen hafta vuruldu.',
    conscience: 1,
    skills: { scav: 1, fight: 0, craft: 2, care: 0 },
    perk: 'tinker',
    perkText: 'Atölyede iş gücü iki katı.',
  },
  merchant: {
    id: 'merchant',
    name: 'Kerem Çelik',
    role: 'Esnaf',
    bio: 'Çarşıda hırdavat dükkânı vardı. 52 yaşında, şeker hastası. Pazarlıksız yaşamayı bilmez.',
    conscience: 0,
    skills: { scav: 2, fight: 0, craft: 0, care: 0 },
    perk: 'trader',
    perkText: 'Komşularla takasta bir birim fazla alır.',
  },
  athlete: {
    id: 'athlete',
    name: 'Burak Kaya',
    role: 'Liseli sporcu',
    bio: '17 yaşında, okulun atletizm takımının yıldızı. Ailesi kuşatmanın ilk günü köyde kaldı.',
    conscience: 1,
    skills: { scav: 2, fight: 2, craft: 0, care: 0 },
    perk: 'runner',
    perkText: 'Hızlı girişte fazladan risk almaz.',
  },
  journalist: {
    id: 'journalist',
    name: 'Zeynep Aksoy',
    role: 'Gazeteci',
    bio: 'Yerel gazetenin muhabiri. Gazete binası ilk hafta vuruldu; o hâlâ her gün not tutuyor.',
    conscience: 2,
    skills: { scav: 2, fight: 0, craft: 0, care: 1 },
    perk: 'informant',
    perkText: 'Keşifte bir mekân daha öğrenir; telsiz olmadan da yarını sezer.',
  },
  student: {
    id: 'student',
    name: 'İrem Sönmez',
    role: 'Üniversite öğrencisi',
    bio: 'Yurdu boşaltılınca gidecek yeri kalmadı. Sınavları bu ay olacaktı.',
    conscience: 2,
    skills: { scav: 1, fight: 0, craft: 1, care: 1 },
    perk: 'quick',
    perkText: 'İki kat hızlı öğrenir.',
  },
  retiree: {
    id: 'retiree',
    name: 'Hasan Erdem',
    role: 'Emekli öğretmen',
    bio: 'Kırk yıl ilkokul öğretmenliği yaptı, 71 yaşında. Bodrumdaki herkesin adını ilk gün ezberledi.',
    conscience: 2,
    skills: { scav: 0, fight: 0, craft: 1, care: 1 },
    perk: 'wise',
    perkText: 'Ayaktayken herkesin morali her gün +2.',
  },
};
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

/** Başlangıç bağları (alfabetik çift anahtarı). Belirtilmeyenler tohuma göre -1..+1. */
export const FIXED_BONDS: Record<string, number> = {
  'doctor|retiree': 1,
  'student|veteran': -1,
  'merchant|veteran': -1,
  'cook|retiree': 1,
  'athlete|student': 1,
  'engineer|mechanic': 1,
  'journalist|merchant': -1,
};
export const bondKey = (a: PersonId, b: PersonId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Beceri seviye eşikleri (toplam deneyim). */
export const SKILL_XP = [0, 4, 10, 18];

export interface DistrictDef {
  id: DistrictId;
  name: string;
}
export const DISTRICTS: Record<DistrictId, DistrictDef> = {
  oldQuarter: { id: 'oldQuarter', name: 'Eski mahalle' },
  marketSq: { id: 'marketSq', name: 'Çarşı' },
  centralBlvd: { id: 'centralBlvd', name: 'Bulvar' },
  riverbank: { id: 'riverbank', name: 'Nehir kıyısı' },
  industrial: { id: 'industrial', name: 'Sanayi' },
};
export const HOME_DISTRICT: DistrictId = 'oldQuarter';

export interface LocationDef {
  id: LocationId;
  name: string;
  district: DistrictId;
  danger: number; // 1..5
  controller: Faction | null;
  pool: Stock;
  /** Kontrol noktasında silah bulma olasılığı gibi özel ganimet. */
  weaponChance?: number;
  /** Buradan alınan kimin elinden alınıyor: 0 terk edilmiş/silahlılar, 1 yaralılar, 2 savunmasızlar. */
  harm?: 0 | 1 | 2;
  /** Vicdan satırında: "yaşlıların erzağı" gibi. */
  harmText?: string;
}

const S = (p: Partial<Stock>): Stock => ({ food: 0, water: 0, fuel: 0, meds: 0, parts: 0, ...p });

export const LOCATIONS: Record<LocationId, LocationDef> = {
  apartment: { id: 'apartment', name: 'Yıkık apartman', district: 'oldQuarter', danger: 1, controller: null, pool: S({ food: 4, water: 3, fuel: 4, meds: 1, parts: 5 }) },
  school: { id: 'school', name: 'İlkokul', district: 'oldQuarter', danger: 1, controller: null, pool: S({ food: 3, water: 2, fuel: 6, meds: 1, parts: 4 }) },
  elderly: { id: 'elderly', name: 'Huzurevi', district: 'oldQuarter', danger: 1, controller: 'neighbors', pool: S({ food: 4, water: 2, meds: 5 }), harm: 2, harmText: 'yaşlıların erzağı' },
  bakery: { id: 'bakery', name: 'Fırın', district: 'marketSq', danger: 2, controller: null, pool: S({ food: 10, fuel: 4, water: 2 }) },
  pharmacy: { id: 'pharmacy', name: 'Eczane', district: 'marketSq', danger: 3, controller: 'gang', pool: S({ meds: 9, parts: 1, water: 2 }) },
  hardware: { id: 'hardware', name: 'Hırdavatçı', district: 'marketSq', danger: 2, controller: null, pool: S({ parts: 10, fuel: 3 }) },
  supermarket: { id: 'supermarket', name: 'Market', district: 'centralBlvd', danger: 3, controller: 'gang', pool: S({ food: 16, water: 8, meds: 2 }) },
  gasStation: { id: 'gasStation', name: 'Benzinlik', district: 'centralBlvd', danger: 2, controller: null, pool: S({ fuel: 12, food: 3, water: 2 }) },
  hospital: { id: 'hospital', name: 'Devlet hastanesi', district: 'riverbank', danger: 4, controller: 'military', pool: S({ meds: 16, parts: 4, water: 3 }), harm: 1, harmText: 'yaralıların ilacı' },
  factory: { id: 'factory', name: 'Tekstil fabrikası', district: 'industrial', danger: 3, controller: null, pool: S({ parts: 16, fuel: 5 }) },
  railyard: { id: 'railyard', name: 'Tren garı', district: 'industrial', danger: 3, controller: 'gang', pool: S({ fuel: 14, parts: 7, food: 2 }) },
  checkpoint: { id: 'checkpoint', name: 'Kontrol noktası', district: 'riverbank', danger: 5, controller: 'military', pool: S({ food: 10, meds: 6, parts: 4, water: 4 }), weaponChance: 0.4 },
};
export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];

/** Komşu sığınağı basmak: savunmasız insanlardan almaktır. */
export const SHELTER_HARM = 2;

export type Mood = 'steady' | 'sad' | 'depressed' | 'broken';
export function moodOf(morale: number): Mood {
  if (morale < 10) return 'broken';
  if (morale < 25) return 'depressed';
  if (morale < 45) return 'sad';
  return 'steady';
}
export const MOOD: Record<Mood, { name: string; work: number; refuse: number; text: string }> = {
  steady: { name: 'Ayakta', work: 1, refuse: 0, text: '' },
  sad: { name: 'Üzgün', work: 0.9, refuse: 0, text: 'İş verimi %10 düşük.' },
  depressed: { name: 'Çökkün', work: 0.7, refuse: 0.25, text: 'İş verimi %30 düşük; bazı günler hiçbir şey yapmaz.' },
  broken: { name: 'Kırılmış', work: 0, refuse: 1, text: 'Çalışmaz; bir gece çekip gidebilir. Biri onunla konuşmalı.' },
};
/** Teselli: en umutsuz kişiyle bütün gün konuşmak. */
export const COMFORT = { base: 6, perCare: 4, self: 2, bond: 0.25 };
/** Mekân stoklarının günlük yenilenmesi (başlangıç stokunun oranı). */
export const LOCATION_REGEN = 0.04;

export interface StructureDef {
  id: StructureId;
  name: string;
  parts: number;
  work: number;
  text: string;
  upgrade: {
    name: string;
    parts: number;
    work: number;
    text: string;
  };
}
export const STRUCTURES: Record<StructureId, StructureDef> = {
  stove: {
    id: 'stove',
    name: 'Soba',
    parts: 4,
    work: 4,
    text: 'Kışın yakıtla evi ısıtır; sobasız kış her gün sağlık ve moral götürür.',
    upgrade: { name: 'Yalıtımlı soba', parts: 4, work: 4, text: 'Günlük yakıt tüketimini %28 azaltır; tipi soğuğunda ısıyı tutar.' },
  },
  filter: {
    id: 'filter',
    name: 'Su filtresi',
    parts: 5,
    work: 4,
    text: 'Ev işinde +1 su; ham sudan hastalık kapma biter.',
    upgrade: { name: 'Yağmur toplama sistemi', parts: 4, work: 4, text: 'Ev işinde +2 su ve her sabah kendiliğinden +1 temiz su.' },
  },
  door: {
    id: 'door',
    name: 'Sağlam kapı',
    parts: 6,
    work: 5,
    text: 'Eve baskında savunmaya +4. Kenarları sıkıştırılır: kışın günde 0,25 daha az yakıt yanar.',
    upgrade: { name: 'Çelik barikat', parts: 5, work: 5, text: 'Ev savunmasına toplam +6,5 verir; baskın hasarını azaltır.' },
  },
  garden: {
    id: 'garden',
    name: 'Avlu bahçesi',
    parts: 2,
    work: 4,
    text: 'Kurulduktan 3 gün sonra her gün +1 yiyecek; ev işi yapan biri +1 daha.',
    upgrade: { name: 'Kapalı sera', parts: 4, work: 4, text: 'Kış ve tipide bile her gün +1,5 yiyecek verir.' },
  },
  workshop: {
    id: 'workshop',
    name: 'Atölye',
    parts: 5,
    work: 4,
    text: 'İlaç, silah ve alet yapılmasını sağlar.',
    upgrade: { name: 'Hassas tezgâh', parts: 5, work: 4, text: 'Atölye üretimi %35 hızlanır; tamir işleri yarım emek ister.' },
  },
  radio: {
    id: 'radio',
    name: 'Telsiz',
    parts: 4,
    work: 3,
    text: 'Büyük olayları ve tipiyi 2 gün önceden duyurur; şehir haberlerini ve akşam moralini (+2) getirir.',
    upgrade: { name: 'Şifreli alıcı', parts: 4, work: 3, text: 'Rakip sığınakların gece rotalarından ipucu yakalar; diplomatik yayın gücünü artırır.' },
  },
};
export const STRUCTURE_IDS = Object.keys(STRUCTURES) as StructureId[];

export interface CraftDef {
  id: CraftId;
  name: string;
  parts: number;
  work: number;
}
export const CRAFTS: Record<CraftId, CraftDef> = {
  meds: { id: 'meds', name: 'Sargı ve merhem', parts: 2, work: 2 },
  weapon: { id: 'weapon', name: 'El yapımı silah', parts: 4, work: 3 },
  tool: { id: 'tool', name: 'Levye ve çanta', parts: 3, work: 2 },
  trap: { id: 'trap', name: 'Kapı tuzağı', parts: 2, work: 1 },
};

/** Tuzak: tek kullanımlık; bir sonraki baskında savunmaya eklenir, sonra harcanır. */
export const TRAP_DEFENSE = 2;
export const MAX_TRAPS = 3;
/** Dost komşu (tutumu ≥2 veya ittifak): baskının sesini duyunca yardıma koşar. */
export const ALLY_DEFENSE = 1.5;
export const ALLY_ATTITUDE = 2;

export const PACT_INFO: Record<PactKind, { name: string; days: number; minAttitude: number; text: string }> = {
  truce: { name: 'Ateşkes', days: 6, minAttitude: -1, text: '6 gün karşılıklı saldırmazlık ve mekânda barışçıl geçiş önceliği.' },
  alliance: { name: 'Savunma ittifakı', days: 8, minAttitude: 1, text: '8 gün baskında karşılıklı yardım (+2 savunma) ve gece paylaşımı.' },
  supply: { name: 'Tedarik sözü', days: 5, minAttitude: 0, text: '5 gün boyunca avantajlı takas oranı ve karşılıklı acil stok haberi.' },
};

export const PERSONA_INFO: Record<RivalPersona, { name: string; hint: string }> = {
  cooperative: { name: 'İşbirlikçi', hint: 'Sözüne sadık, ittifak ve paylaşmaya açık.' },
  trader: { name: 'Tüccar', hint: 'Kâr odaklı; çıkarına gelirse anlaşır, zararda mesafelidir.' },
  opportunist: { name: 'Fırsatçı', hint: 'Güçsüzlük görürse anlaşmayı bozabilir; istihbaratla izlenmeli.' },
  desperate: { name: 'Çaresiz', hint: 'Erzağı tükenince sertleşir; yardımla dost, açlıkla düşman olur.' },
};

export const MARKET_EVERY = 4;
export type MarketItem = Resource | 'weapon' | 'tool';
export const ITEM_VALUE: Record<'weapon' | 'tool', number> = { weapon: 12, tool: 7 };
export const SEASON_PRICE: Record<SeasonPhase, Record<Resource, number>> = {
  autumn: { food: 1, water: 1, fuel: 0.7, meds: 1, parts: 1 },
  winter: { food: 1.3, water: 0.8, fuel: 1.8, meds: 1.2, parts: 1 },
  final: { food: 1.2, water: 1, fuel: 1, meds: 1.5, parts: 0.7 },
};
export const MARKET_SPREAD = { buy: 1.25, sell: 0.8 };

export interface LawDef {
  id: LawId;
  slot: LawSlot;
  name: string;
  text: string;
  likes: PersonId[];
  dislikes: PersonId[];
}
export const LAWS: Record<LawId, LawDef> = {
  equalShare: { id: 'equalShare', slot: 'share', name: 'Yiyecek eşit paylaşılır', text: 'Tam tayında herkes +2 moral. Kimse ayrıcalık görmez.', likes: ['doctor', 'retiree', 'student', 'cook'], dislikes: ['merchant'] },
  workersFirst: { id: 'workersFirst', slot: 'share', name: 'Çalışan fazla yer', text: 'Yapı ve atölye işi %25 hızlı; dinlenen ve yaralılar her gün -2 moral.', likes: ['merchant', 'veteran', 'mechanic'], dislikes: ['doctor', 'retiree'] },
  volunteersOnly: { id: 'volunteersOnly', slot: 'night', name: 'Gece yalnız gönüllüler çıkar', text: 'Morali 35 altındaki kimse dışarı gönderilemez; dönenler +3 moral.', likes: ['doctor', 'journalist', 'student'], dislikes: ['veteran'] },
  everyoneTakesTurns: { id: 'everyoneTakesTurns', slot: 'night', name: 'Herkes sırayla çıkar', text: 'Herkes gönderilebilir; dışarı çıkan -3 moral, ama ekip arası bağ hızlı güçlenir.', likes: ['veteran', 'athlete'], dislikes: ['retiree', 'student'] },
  closedDoor: { id: 'closedDoor', slot: 'door', name: 'Kapı yabancıya kapalı', text: 'Eve baskın olasılığı %25 az; yeni insan katılmaz; mahalleli itibarı -1.', likes: ['veteran', 'merchant'], dislikes: ['doctor', 'journalist'] },
  openDoor: { id: 'openDoor', slot: 'door', name: 'Kapı herkese açık', text: 'Kapıya gelenler daha sık gelir; mahalleli itibarı +1; baskın olasılığı %15 fazla.', likes: ['doctor', 'journalist', 'retiree'], dislikes: ['veteran'] },
  armsAtHome: { id: 'armsAtHome', slot: 'arms', name: 'Silah evde kalır', text: 'Silahlar yalnız nöbette: ev savunmasına silah başına +1 fazladan.', likes: ['retiree', 'doctor', 'cook'], dislikes: ['athlete'] },
  armedTrips: { id: 'armedTrips', slot: 'arms', name: 'Dışarı silahlı çıkılır', text: 'Gece ekibi silahı yanına alır: yaralanma azalır, çatışma iz bırakır.', likes: ['veteran', 'athlete'], dislikes: ['retiree', 'student'] },
};
/** Kural teklif günleri ve sırası. */
export const LAW_SCHEDULE: { day: number; slot: LawSlot; options: [LawId, LawId] }[] = [
  { day: 3, slot: 'share', options: ['equalShare', 'workersFirst'] },
  { day: 7, slot: 'night', options: ['volunteersOnly', 'everyoneTakesTurns'] },
  { day: 12, slot: 'door', options: ['closedDoor', 'openDoor'] },
  { day: 17, slot: 'arms', options: ['armsAtHome', 'armedTrips'] },
];

export const NEIGHBOR_START: NeighborShelter[] = [
  {
    id: 'hilal',
    name: 'Hilal apartmanı',
    district: 'oldQuarter',
    persona: 'cooperative',
    people: 4,
    food: 10,
    parts: 4,
    fuel: 6,
    weapons: 1,
    defense: 5,
    attitude: 1,
    trust: 2,
    pact: null,
    pactUntil: 0,
    betrayed: false,
    nightTarget: null,
    intel: null,
    alive: true,
  },
  {
    id: 'nalbant',
    name: 'Nalbant sokağı bodrumu',
    district: 'marketSq',
    persona: 'trader',
    people: 5,
    food: 8,
    parts: 7,
    fuel: 6,
    weapons: 1,
    defense: 6,
    attitude: 0,
    trust: 1,
    pact: null,
    pactUntil: 0,
    betrayed: false,
    nightTarget: null,
    intel: null,
    alive: true,
  },
  {
    id: 'kuyu',
    name: 'Kuyu başı ailesi',
    district: 'riverbank',
    persona: 'desperate',
    people: 3,
    food: 6,
    parts: 3,
    fuel: 4,
    weapons: 1,
    defense: 4,
    attitude: -1,
    trust: 0,
    pact: null,
    pactUntil: 0,
    betrayed: false,
    nightTarget: null,
    intel: null,
    alive: true,
  },
  {
    id: 'demirhane',
    name: 'Demirhane ekibi',
    district: 'industrial',
    persona: 'opportunist',
    people: 4,
    food: 7,
    parts: 8,
    fuel: 7,
    weapons: 2,
    defense: 7,
    attitude: 0,
    trust: -1,
    pact: null,
    pactUntil: 0,
    betrayed: false,
    nightTarget: null,
    intel: null,
    alive: true,
  },
];

/** Komşuyla takas: verdiğinin değeri, aldığın değer kadar (tutuma göre kesinti). */
export const RES_VALUE: Record<Resource, number> = { food: 3, water: 1.5, fuel: 2, meds: 5, parts: 2 };

export const DIFFICULTY = {
  easy: { stock: 1.4, danger: -1, raid: 0.7 },
  normal: { stock: 1, danger: 0, raid: 1 },
  hard: { stock: 0.75, danger: 1, raid: 1.3 },
} as const;

/** Sağlık ve moral etkileri (günlük). */
export const NEEDS = {
  foodPerPerson: 1, // tam tayın
  waterPerPerson: 1,
  halfRation: { health: -3, morale: -2 },
  noRation: { health: -9, morale: -6 },
  fullRation: { health: 0, morale: 1 },
  thirst: { health: -16, morale: -6 },
  cold: { health: -10, morale: -5 },
  coldSick: 0.12,
  chill: { health: -3, morale: -2 }, // sonbahar gecesi sobasız
  wound1: -3,
  wound2: -10,
  sickness: -6,
  rest: { health: 7, morale: 5 },
  dirtyWaterSick: 0.06,
  recover: 2,
  snowMelt: 1.5,
  siegeFatigue: -3,
  siegeFatigueWinter: -4,
};
