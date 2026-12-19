// Kuşatma v2 içerik tabloları: karakterler, mekânlar, yapılar, kurallar, takvim.
// Sayılar burada; kurallar engine.ts'te. Denge ayarı bu dosyadan yapılır.
import type {
  CraftId,
  DistrictId,
  Faction,
  LawId,
  LawSlot,
  LocationId,
  NeighborShelter,
  PersonId,
  Resource,
  Skill,
  Stock,
  StructureId,
} from './types';

export const SEASON_DAYS = 30;
export const START_CREW = 3;
export const MAX_TEAM = 2;

export const START_STOCK: Stock = { food: 9, water: 6, fuel: 4, meds: 2, parts: 7 };

/** Takvim: 1–10 sonbahar, 11–22 kış, 23–30 son baskı. */
export const WINTER_START = 11;
export const WINTER_END = 22;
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
/** Günlük yakıt ihtiyacı (soba yanarken). Sonbaharda gece serinliği, kışta asıl yük. */
export function fuelNeed(day: number): number {
  const p = phaseOf(day);
  return p === 'winter' ? 1.75 : p === 'final' ? 1 : day >= 6 ? 0.5 : 0;
}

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
  skills: Record<Skill, number>;
  perk: Perk;
  perkText: string;
  /** Savaştan önceki hayatı: tanışmada ve son ekranda gösterilir. */
  story: string;
  /** Ateşkese sağ ulaşırsa ne olur. */
  epilogue: string;
}

export const PEOPLE: Record<PersonId, PersonDef> = {
  doctor: {
    id: 'doctor',
    name: 'Dr. Elif Karaca',
    role: 'Doktor',
    skills: { scav: 1, fight: 0, craft: 0, care: 3 },
    perk: 'medic',
    perkText: 'Bakarken hastalığı da iyileştirir; ilaç iki kat işe yarar.',
    story: 'Devlet hastanesinin acilinde on iki yıl çalıştı. Hastaneyi askerler alınca kapıdan çevrildi.',
    epilogue: 'Ateşkesten bir hafta sonra hastaneye döndü. İlk iş, bodrumdakileri tek tek muayene etti.',
  },
  mechanic: {
    id: 'mechanic',
    name: 'Mert Ustaoğlu',
    role: 'Tamirci',
    skills: { scav: 1, fight: 1, craft: 3, care: 0 },
    perk: 'builder',
    perkText: 'Yapı işinde fazladan 1 iş gücü.',
    story: 'Sanayide küçük bir oto tamirhanesi vardı. İlk bombardımanda tamirhane yandı, elinde yalnız alet çantası kaldı.',
    epilogue: 'Tamirhanesini yeniden açtı. Kapının üstüne bodrumdaki sobanın borusunu hatıra diye astı.',
  },
  cook: {
    id: 'cook',
    name: 'Sevgi Demir',
    role: 'Aşçı',
    skills: { scav: 1, fight: 0, craft: 1, care: 1 },
    perk: 'cook',
    perkText: 'Ayaktayken evin yiyecek tüketimi %20 azalır.',
    story: 'Çarşıdaki bir esnaf lokantasında yirmi yıl aşçıbaşılık yaptı. Bir tencereyle on kişiyi doyurmayı bilir.',
    epilogue: 'Lokantayı yeniden açtı. İlk hafta kimseden para almadı.',
  },
  veteran: {
    id: 'veteran',
    name: 'Tuna Bozkurt',
    role: 'Emekli astsubay',
    skills: { scav: 1, fight: 3, craft: 0, care: 0 },
    perk: 'soldier',
    perkText: 'Nöbette savunmaya +2 katar.',
    story: 'Yirmi yıl orduda kaldı, emekli olalı üç yıl oldu. Geceleri pek uyumaz, uyuduğunda da sayıklar.',
    epilogue: 'Silahını teslim etti. Sabahları nehir kıyısında, kimseyle konuşmadan uzun yürüyüşler yapıyor.',
  },
  engineer: {
    id: 'engineer',
    name: 'Defne Yalçın',
    role: 'Mühendis',
    skills: { scav: 1, fight: 0, craft: 2, care: 0 },
    perk: 'tinker',
    perkText: 'Atölyede iş gücü iki katı.',
    story: 'Belediyenin elektrik dağıtım biriminde çalışıyordu. Şehrin karanlığa gömülüşünü kendi ekranından izledi.',
    epilogue: 'Mahallenin elektriğini ilk o bağladı. Lambalar yandığında bütün sokak pencerelere çıktı.',
  },
  merchant: {
    id: 'merchant',
    name: 'Kerem Çelik',
    role: 'Esnaf',
    skills: { scav: 2, fight: 0, craft: 0, care: 0 },
    perk: 'trader',
    perkText: 'Komşularla takasta daha iyi oran alır.',
    story: 'Çarşıda babasından kalma bir nalbur dükkânı işletiyordu. Her şeyin bir fiyatı olduğuna inanır.',
    epilogue: 'Dükkânını yeniden açtı. Veresiye defterine bodrumdakilerin adını hiç yazmadı.',
  },
  athlete: {
    id: 'athlete',
    name: 'Burak Kaya',
    role: 'Sporcu',
    skills: { scav: 2, fight: 2, craft: 0, care: 0 },
    perk: 'runner',
    perkText: 'Hızlı girişte fazladan risk almaz.',
    story: 'Milli takım seçmelerine hazırlanan bir orta mesafe koşucusu. Son antrenmanından eve koşarken ilk sirenler çaldı.',
    epilogue: 'Ertesi bahar şehrin maratonunda koştu. Formasının arkasına bodrumun sokak adını yazdırmıştı.',
  },
  journalist: {
    id: 'journalist',
    name: 'Zeynep Aksoy',
    role: 'Gazeteci',
    skills: { scav: 2, fight: 0, craft: 0, care: 1 },
    perk: 'informant',
    perkText: 'Keşifte bir mekân daha öğrenir; telsiz olmadan da yarını sezer.',
    story: 'Yerel bir gazetede muhabirdi. Kuşatmanın ilk gününü fotoğraflarken kamerası kırıldı; o günden beri defter tutuyor.',
    epilogue: 'Bodrumda tuttuğu defter bir kitaba dönüştü. İlk sayfada hepinizin adı yazıyor.',
  },
  student: {
    id: 'student',
    name: 'İrem Sönmez',
    role: 'Öğrenci',
    skills: { scav: 1, fight: 0, craft: 1, care: 1 },
    perk: 'quick',
    perkText: 'İki kat hızlı öğrenir.',
    story: 'Mimarlık ikinci sınıf öğrencisi. Ailesi nehrin öbür yakasında kaldı; köprü ilk hafta kapandı.',
    epilogue: 'Köprü açıldığı sabah karşı yakaya ilk geçenlerden biriydi. Ailesini buldu.',
  },
  retiree: {
    id: 'retiree',
    name: 'Hasan Erdem',
    role: 'Emekli öğretmen',
    skills: { scav: 0, fight: 0, craft: 1, care: 1 },
    perk: 'wise',
    perkText: 'Ayaktayken herkesin morali her gün +2.',
    story: 'Kırk yıl mahallenin ilkokulunda öğretmenlik yaptı. Sokakta tanımadığı yetişkin yok; hepsi bir zamanlar öğrencisiydi.',
    epilogue: 'Okul yeniden açıldığında ilk derse o girdi. Tahtaya tek bir kelime yazdı: bahar.',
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
}

const S = (p: Partial<Stock>): Stock => ({ food: 0, water: 0, fuel: 0, meds: 0, parts: 0, ...p });

export const LOCATIONS: Record<LocationId, LocationDef> = {
  apartment: { id: 'apartment', name: 'Yıkık apartman', district: 'oldQuarter', danger: 1, controller: null, pool: S({ food: 4, water: 3, fuel: 4, meds: 1, parts: 5 }) },
  school: { id: 'school', name: 'İlkokul', district: 'oldQuarter', danger: 1, controller: null, pool: S({ food: 3, water: 2, fuel: 6, meds: 1, parts: 4 }) },
  elderly: { id: 'elderly', name: 'Huzurevi', district: 'oldQuarter', danger: 1, controller: 'neighbors', pool: S({ food: 4, water: 2, meds: 5 }) },
  bakery: { id: 'bakery', name: 'Fırın', district: 'marketSq', danger: 2, controller: null, pool: S({ food: 10, fuel: 4, water: 2 }) },
  pharmacy: { id: 'pharmacy', name: 'Eczane', district: 'marketSq', danger: 3, controller: 'gang', pool: S({ meds: 9, parts: 1, water: 2 }) },
  hardware: { id: 'hardware', name: 'Hırdavatçı', district: 'marketSq', danger: 2, controller: null, pool: S({ parts: 10, fuel: 3 }) },
  supermarket: { id: 'supermarket', name: 'Market', district: 'centralBlvd', danger: 3, controller: 'gang', pool: S({ food: 16, water: 8, meds: 2 }) },
  gasStation: { id: 'gasStation', name: 'Benzinlik', district: 'centralBlvd', danger: 2, controller: null, pool: S({ fuel: 12, food: 3, water: 2 }) },
  hospital: { id: 'hospital', name: 'Devlet hastanesi', district: 'riverbank', danger: 4, controller: 'military', pool: S({ meds: 16, parts: 4, water: 3 }) },
  factory: { id: 'factory', name: 'Tekstil fabrikası', district: 'industrial', danger: 3, controller: null, pool: S({ parts: 16, fuel: 5 }) },
  railyard: { id: 'railyard', name: 'Tren garı', district: 'industrial', danger: 3, controller: 'gang', pool: S({ fuel: 14, parts: 7, food: 2 }) },
  checkpoint: { id: 'checkpoint', name: 'Kontrol noktası', district: 'riverbank', danger: 5, controller: 'military', pool: S({ food: 10, meds: 6, parts: 4, water: 4 }), weaponChance: 0.4 },
};
export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];
/** Mekân stoklarının günlük yenilenmesi (başlangıç stokunun oranı). */
export const LOCATION_REGEN = 0.04;

export interface StructureDef {
  id: StructureId;
  name: string;
  parts: number;
  work: number;
  text: string;
}
export const STRUCTURES: Record<StructureId, StructureDef> = {
  stove: { id: 'stove', name: 'Soba', parts: 4, work: 4, text: 'Kışın yakıtla evi ısıtır; sobasız kış her gün sağlık ve moral götürür.' },
  filter: { id: 'filter', name: 'Su filtresi', parts: 5, work: 4, text: 'Ev işinde +1 su; ham sudan hastalık kapma biter.' },
  door: { id: 'door', name: 'Sağlam kapı', parts: 6, work: 5, text: 'Eve baskında savunmaya +4.' },
  garden: { id: 'garden', name: 'Avlu bahçesi', parts: 2, work: 4, text: 'Kurulduktan 3 gün sonra her gün +1 yiyecek; ev işi yapan biri +1 daha.' },
  workshop: { id: 'workshop', name: 'Atölye', parts: 5, work: 4, text: 'İlaç, silah ve alet yapılmasını sağlar.' },
  radio: { id: 'radio', name: 'Telsiz', parts: 4, work: 3, text: 'Büyük olayları 2 gün önceden duyurur; akşam haberleri herkese +2 moral.' },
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
};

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
  { id: 'hilal', name: 'Hilal apartmanı', district: 'oldQuarter', people: 4, food: 10, parts: 4, attitude: 1, alive: true },
  { id: 'nalbant', name: 'Nalbant sokağı bodrumu', district: 'marketSq', people: 5, food: 8, parts: 6, attitude: 0, alive: true },
  { id: 'kuyu', name: 'Kuyu başı ailesi', district: 'riverbank', people: 3, food: 6, parts: 2, attitude: -1, alive: true },
];

/** Komşuyla takas: verdiğinin değeri, aldığın değer kadar (tutuma göre kesinti). */
export const RES_VALUE: Record<Resource, number> = { food: 3, water: 1.5, fuel: 2, meds: 5, parts: 2 };
/** Tutumu değiştirecek en küçük hediye (değer cinsinden: 2 yiyecek, 1 ilaç, 3 bidon yakıt...). */
export const GIFT_MIN_VALUE = 5;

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
