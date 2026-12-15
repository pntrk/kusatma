export type ItemCategory = 'raw' | 'food' | 'medical' | 'luxury' | 'tool' | 'weapon';

export type ItemId =
  | 'wood'
  | 'scrap'
  | 'parts'
  | 'electronics'
  | 'cloth'
  | 'chemicals'
  | 'dirtyWater'
  | 'cleanWater'
  | 'canned'
  | 'rawFood'
  | 'meal'
  | 'bandage'
  | 'meds'
  | 'cigarettes'
  | 'coffee'
  | 'battery'
  | 'knife'
  | 'pistol'
  | 'ammo'
  | 'crowbar'
  | 'antibiotics'
  | 'insulin'
  | 'painkillers'
  | 'seeds'
  | 'vegetables'
  | 'fuel'
  | 'powerbank'
  | 'lockpick'
  | 'flashlight'
  | 'shovel'
  | 'armorVest'
  | 'rifle'
  | 'weaponParts'
  | 'tacticalPack'
  | 'sterileKit'
  | 'shockTrapMod'
  | 'machete'
  | 'crossbow'
  | 'bolts'
  | 'shotgun'
  | 'shells'
  | 'molotov'
  | 'riotGear'
  | 'nightScope'
  | 'breachCharge'
  | 'bearTrap'
  | 'barbedWire'
  | 'charcoal'
  | 'gunpowder'
  | 'alcohol'
  | 'warmCoat'
  | 'motoJacket'
  | 'plasticTank';

export type StructureId =
  | 'workbench'
  | 'stove'
  | 'bed'
  | 'sofa'
  | 'tableChairs'
  | 'batteryBank'
  | 'waterFilter'
  | 'rainCollector'
  | 'heater'
  | 'barricade'
  | 'garden'
  | 'radio'
  | 'solarPanel'
  | 'generator'
  | 'trapAlarm'
  | 'distiller'
  | 'dynamo'
  | 'cooler'
  | 'airPurifier'
  | 'floodlight'
  | 'steelDoor'
  | 'hiddenStash'
  | 'insulation'
  | 'waterTank';

export type ArchetypeId =
  | 'doctor'
  | 'mechanic'
  | 'cook'
  | 'veteran'
  | 'engineer'
  | 'merchant'
  | 'athlete'
  | 'journalist'
  | 'student'
  | 'retiree';

export type TraitId =
  | 'brave'
  | 'empathetic'
  | 'silentStep'
  | 'strongBack'
  | 'resourceful'
  | 'optimist'
  | 'coward'
  | 'selfish'
  | 'cynic'
  | 'insomniac'
  | 'asthma'
  | 'diabetic'
  | 'smoker'
  | 'coffeeAddict';

export type LocationId =
  | 'apartment'
  | 'school'
  | 'supermarket'
  | 'hospital'
  | 'mall'
  | 'factory'
  | 'elderly'
  | 'checkpoint'
  | 'hardware'
  | 'bakery'
  | 'pharmacy'
  | 'gasStation'
  | 'railyard'
  | 'policeStation';

export type DistrictId = 'oldQuarter' | 'deadEnd' | 'centralBlvd' | 'riverbank' | 'industrial' | 'marketSq' | 'northFront';

export type FactionId = 'trader' | 'church' | 'gang' | 'military';

export type Hostility = 'safe' | 'vulnerable' | 'cautious' | 'hostile';
export type Abundance = 'rich' | 'medium' | 'scarce' | 'empty';
export type Stance = 'cautious' | 'aggressive';
/** Bir eşyanın şehirde ne kadar kolay bulunduğu: seçilme ağırlığını ve yenilenme hızını belirler. */
export type Rarity = 'common' | 'uncommon' | 'rare';
/** Aramada neye öncelik verileceği: arayan o türü daha çok, ötekileri daha az toplar. */
export type SearchFocus = 'any' | 'food' | 'medical' | 'materials' | 'gear';
export type WeaponChoice = 'none' | 'knife' | 'machete' | 'crossbow' | 'pistol' | 'shotgun' | 'rifle';
/** Mermi isteyen silahların cephanesi. */
export type AmmoId = 'ammo' | 'bolts' | 'shells';
export type ArmorChoice = 'none' | 'armorVest' | 'riotGear' | 'warmCoat' | 'motoJacket';
export type ToolChoice = 'none' | 'crowbar' | 'lockpick' | 'flashlight' | 'shovel' | 'nightScope';
export type PackChoice = 'none' | 'tacticalPack';
export type EatChoice = 'auto' | 'none' | 'meal' | 'canned' | 'rawFood' | 'vegetables';
export type MedicineChoice = 'auto' | 'none';

/** Gündüz işi. cook: mutfakta yemek pişirir, suyu arıtır (src/rules/kitchen.ts). clearPanels: panellerin karını temizler. */
export type DayTask = { kind: 'rest' | 'craft' | 'cook' | 'treat' | 'garden' | 'radio' | 'water' | 'clearPanels' };

/**
 * Gece görevinin türü:
 * - search: mekânı ara, ganimetle dön (varsayılan).
 * - scout: ganimet yok; sessizce gözetle, mekânın istihbaratını ve komşu sokakları çıkar.
 * - support: saldırı altındaki mahallenin savunmasına destek ol.
 * - patrol: mahallede stratejik hakimiyet devriyesi at, sığınağın bölge nüfuzunu artır.
 */
export type NightMission = 'search' | 'scout' | 'support' | 'patrol';

/** Sığınak stratejik doktrinleri ve uzmanlık kademeleri. */
export type ShelterDoctrineId = 'military' | 'trade' | 'engineering' | 'shadow';
export type DoctrineLevel = 1 | 2 | 3;

/** Sabotaj operasyonunun hedeflediği altyapı. */
export type SabotageTarget = 'power' | 'traps' | 'barricade';

/** Rakip veya müttefik sığınağa gönderilen gece harekât kipi. */
export type PvpNightMode = 'raid' | 'scout' | 'sabotage' | 'support';

/** Gözetleme veya sızma sonucu elde edilen kalıcı rakip sığınak istihbarat dosyası. */
export interface RivalIntelReport {
  targetId: string;
  targetName?: string;
  turn?: number;
  observedTurn: number;
  defendersCount: number;
  guardsCount: number;
  armedCount: number;
  steelDoor: number;
  barricade: number;
  traps: number;
  alarmOnline: boolean;
  powerStorage: number;
  doctrine?: ShelterDoctrineId;
  doctrineLevel?: DoctrineLevel;
  topItems: { item: ItemId; qty: number }[];
  /** Gözetlendiği gecenin savunma duruşu. */
  stance?: NightStance;
}

/** Çok oyunculu şehirde bir mahallenin sığınaklar arası stratejik hakimiyet durumu. */
export interface DistrictControlInfo {
  districtId: DistrictId;
  ownerId: string | null;
  ownerName: string | null;
  allianceNames?: string[];
  leadPoints: number;
  influence: Record<string, number>;
  dividend: Partial<Record<ItemId, number>>;
}

export type NightTask =
  | { kind: 'sleep' }
  | { kind: 'guard' }
  | {
      kind: 'scavenge';
      locationId: LocationId;
      stance: Stance;
      weapon: WeaponChoice;
      mission?: NightMission;
      /** Yalnızca arama görevinde: neye öncelik verilecek (yoksa karışık). */
      focus?: SearchFocus;
    }
  | {
      kind: 'raidPlayer';
      targetPlayerId: string;
      weapon: WeaponChoice;
      kit?: RaidKit;
      /**
       * raid: silahlı baskın (varsayılan)
       * scout: derin casusluk ve istihbarat dosyası çıkarma
       * sabotage: şebeke, tuzak veya barikat sabotajı
       * support: müttefik sığınağa gece savunma muhafızı desteği
       */
      mode?: PvpNightMode;
      sabotageTarget?: SabotageTarget;
    };

/** Çevrimiçi şehirde gece baskını için seçilebilen başka bir oyuncunun sığınağı. */
export interface SharedRaidTarget {
  id: string;
  name: string;
  /** Kalkan altındaysa kaç tur kaldığı (0 = açık). */
  shieldTurnsLeft: number;
  /** Aranızda yürürlükte bir anlaşma varsa türü (baskın yapılamaz; gözetleme ve müttefik desteği serbest). */
  pact?: PactKind;
  /** Sığınağın bu geceki savunma puanı (src/rules/score.ts). */
  defenseScore?: number;
  /** Bot sığınak mı. */
  bot?: boolean;
  /** Sığınağın seçtiği stratejik doktrin ve kademesi. */
  doctrine?: ShelterDoctrineId;
  doctrineLevel?: DoctrineLevel;
  /** Hakim olduğu mahalle sayısı. */
  controlledDistricts?: number;
  /** Bu sığınak hakkında eldeki son istihbarat dosyası. */
  intel?: RivalIntelReport;
}

/**
 * Sığınaklar arası anlaşma:
 * - alliance: en çok PACTS.allianceMax sığınaklık ittifak; üyeler birbirine baskın yapmaz, aynı mekânda
 *   karşılaşınca birbirini rakip saymaz. Süresiz; üye ayrılınca biter.
 * - truce: iki sığınak arasında belirli tur süren ateşkes.
 * - tribute: haraç; ödeyen her gece alana belirli malı verir, karşılığında iki taraf birbirine baskın yapmaz.
 *   Ödenemeyen haraç anlaşmayı bitirir.
 */
export type PactKind = 'alliance' | 'truce' | 'tribute';

export interface CityPact {
  id: string;
  kind: PactKind;
  /** Taraflar (oyuncu kimlikleri). */
  members: string[];
  memberNames: string[];
  status: 'proposed' | 'active';
  proposerId: string;
  /** Öneride kabul etmesi beklenen sığınak. */
  inviteeId: string;
  createdTurn: number;
  /** Anlaşmanın kalkacağı tur (null = süresiz ittifak). Bozulan anlaşma bir tur daha korur. */
  untilTurn: number | null;
  /** Öneride istenen süre (tur). */
  turns: number;
  brokenBy?: string;
  tribute?: { payerId: string; receiverId: string; item: ItemId; qty: number };
}

/** Baskına giden kişinin yanına aldığı tek kullanımlık malzeme. */
export interface RaidKit {
  molotov?: number;
  breachCharge?: number;
}

export interface CharacterEquipment {
  weapon: WeaponChoice;
  armor: ArmorChoice;
  tool: ToolChoice;
  pack?: PackChoice;
  upgradedWeapon?: boolean;
}

export interface CharacterOrders {
  day: DayTask;
  night: NightTask;
  eat: EatChoice;
  medicine: MedicineChoice;
}

export type SpecialCondition = 'none' | 'infection' | 'diabeticCrisis' | 'hypothermia' | 'trauma' | 'frostbite';

/** Soba ayarı: kapalı, idareli (serin tutar) ya da sıcak (konfor, daha çok yakıt). */
export type HeaterMode = 'off' | 'save' | 'warm';

/**
 * Tayın düzeni (otomatik yiyenler için): doyurucu (her gün yer, moral), ölçülü (porsiyon boşa gitmez),
 * kısıntı (küçük porsiyon: az yiyecek, ama iş verimi ve moral düşer).
 */
export type RationPolicy = 'generous' | 'measured' | 'strict';

/** Oyuncu yokken sabit döngüyü koruyan isteğe bağlı otomatik idare koşulları (en çok 3). */
export type AutoRuleId = 'lowFoodScavenge' | 'lowHealthRest' | 'lowFuelHeaterOff';

export type RadioChannel = 'public' | 'alliance' | 'direct';

/** Elektrik şebekesinden güç çeken ve şalterle açılıp kapatılabilen hatlar. */
export type PowerSwitchId =
  | 'nightLights'
  | 'trapAlarm'
  | 'floodlight'
  | 'airPurifier'
  | 'cooler'
  | 'radio';

export type PowerSwitches = Partial<Record<PowerSwitchId, boolean>>;

export interface Character {
  id: string;
  name: string;
  archetype: ArchetypeId;
  age: number;
  joinedDay: number;
  endedDay?: number;
  status: 'active' | 'dead' | 'left';
  traits: TraitId[];
  backstory: string;
  hunger: number;
  /** 0 = susuz değil, 100 = ağır susuzluk. */
  thirst: number;
  fatigue: number;
  health: number;
  morale: number;
  wound: 0 | 1 | 2;
  illness: 0 | 1 | 2;
  specialCondition: SpecialCondition;
  brokenDays: number;
  equipment: CharacterEquipment;
  orders: CharacterOrders;
  /**
   * Açlıktan bitkinlik sayacı: orta açlıkta geçen her gün +1, tok (açlık < recoverBelow) her gün −1.
   * SURVIVAL.weakness.days ve üstünde karakter bitkindir (eski kayıtlarda yok = 0).
   */
  weakDays?: number;
  /** Hasta diğerlerinden ayrı yatırılıyor (karantina): bulaştırmaz, ama yalnız ve soğuk köşede yatar. */
  isolated?: boolean;
  /** Ustalık deneyimi (src/rules/mastery.ts). Eski kayıtlarda yok. */
  skills?: Partial<Record<SkillId, number>>;
  /** Gündüz yapılan son beslenme, su içme, yemek pişirme veya teselli eylemi (sahnedeki canlı poz ve balon için). */
  lastPoseAction?: { pose: 'eat' | 'drink' | 'cook' | 'console'; label: string };
  /** Son gece çatışması veya kapı kararından kalan psikolojik düşünce/travma izi. */
  traumaNote?: string;
}

/** Ustalaşılabilen işler: atölye, revir, bahçe (gündüz), nöbet, keşif (gece). */
export type SkillId = 'craft' | 'treat' | 'garden' | 'guard' | 'scout';

/**
 * Gece savunma duruşu: baskına karşı evdekilerin o geceki hazırlığı. Saldıran gözetlemeyle öğrenebilir.
 * - none: olağan gece.
 * - watch: nöbetçiler uyanık; savunma güçlenir, evdekiler az uyur.
 * - hide: değerli mal zulaya ve duvar arkasına; çalınan azalır, gündüz atölye işi yavaşlar.
 * - ambush: kapıda pusu; baskına gelen yaralanır, kimse gelmezse bekleyenler boşuna yorulur.
 */
export type NightStance = 'none' | 'watch' | 'hide' | 'ambush';

export interface CharacterRelationship {
  pairKey: string; // e.g. "c1:c2"
  charA: string;
  charB: string;
  affinity: number; // -100 .. +100
  status: 'bonded' | 'neutral' | 'tense' | 'conflicted';
  lastDialogue: string;
}

export interface Newcomer {
  name: string;
  age: number;
  archetype: ArchetypeId;
  traits: TraitId[];
  backstory: string;
}

export type Inventory = Partial<Record<ItemId, number>>;
export type EquipmentDurability = Partial<Record<ItemId, number>>;

export interface ItemDef {
  id: ItemId;
  name: string;
  category: ItemCategory;
  baseValue: number;
  nutrition?: number;
  equippable?: 'weapon' | 'armor' | 'tool' | 'pack';
  powerCharge?: number;
  slotBonus?: number;
}

export interface StructureDef {
  id: StructureId;
  name: string;
  description: string;
  max: number;
  room: 'workshop' | 'kitchen' | 'dorm' | 'utility' | 'garden' | 'comms' | 'entry' | 'surface';
  powerDelta?: number; // + generates, - consumes per day
  isAppliance?: boolean;
}

export interface Recipe {
  id: string;
  name: string;
  work: number;
  requires?: StructureId;
  inputs: Partial<Record<ItemId, number>>;
  output: { kind: 'item'; item: ItemId; qty: number } | { kind: 'structure'; structure: StructureId };
}

export type BlueprintId =
  | 'bp_machineShop'
  | 'bp_castStove'
  | 'bp_fieldKitchen'
  | 'bp_waterWorks'
  | 'bp_dewTrap'
  | 'bp_vaultDoor'
  | 'bp_falseWall';

/** Şehirde bulunan bir şema: bir yapının 3. seviyesini açar. */
export interface BlueprintDef {
  id: BlueprintId;
  name: string;
  description: string;
  /** Hangi yapının 3. seviyesini açar. */
  unlocks: StructureId;
  /** Bulunabileceği mekânlar. */
  foundAt: LocationId[];
}

export interface StructureUpgradeLevel {
  level: 2 | 3;
  name: string;
  effect: string;
  cost: Partial<Record<ItemId, number>>;
  blueprint?: BlueprintId;
}

export interface EngineeringBlueprint {
  id: string;
  name: string;
  category: 'appliance' | 'pack_gear' | 'medical_tech' | 'defense_mod';
  summary: string;
  strategicRole: string;
  components: [ItemId, ItemId, ItemId];
  inputs: Partial<Record<ItemId, number>>;
  recipeId: string;
}

export interface ArchetypeDef {
  id: ArchetypeId;
  name: string;
  canonicalName: string;
  gender: 'Kadın' | 'Erkek';
  canonicalAge: number;
  canonicalBackstory: string;
  basePower: number; // 1..10 scale
  baseBackpackSlots: number; // 8..14 backpack inventory slots
  scavengeSpecialty: string;
  strength: string;
  weakness: string;
  carryBonus: number;
  combatBonus: number;
}

export interface TraitDef {
  id: TraitId;
  name: string;
  kind: 'positive' | 'negative' | 'addiction';
  description: string;
  /** Oyuncu yokken ne yapar (karakter kartında gösterilir; bkz. turn/absent.ts). */
  absent: string;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  description: string;
  risk: number;
  hostility: Hostility;
  district: DistrictId;
  acrossBridge?: boolean;
  recommendedTool?: ToolChoice;
  controllingFaction?: FactionId;
  stock: Partial<Record<ItemId, number>>;
}

/** Sis seviyesi: gizli (haritada yok), duyulan (yeri biliniyor), keşfedilmiş. */
export type FogLevel = 'hidden' | 'rumored' | 'scouted';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  description: string;
  /** Oyuncunun sığınağının bulunduğu mahalle. */
  home?: boolean;
  initialController: FactionId | null;
  initialHold: number;
}

/** İki mahalle arasındaki yol. */
export interface RouteDef {
  a: DistrictId;
  b: DistrictId;
  name: string;
  /** Yolculuk başına temel olay olasılığı. */
  danger: number;
  bridge?: boolean;
  /** Keskin nişancı ablukasında iki kat tehlikeli bulvar hattı. */
  boulevard?: boolean;
}

export interface DistrictState {
  id: DistrictId;
  fog: FogLevel;
  /** Bölgeyi tutan fraksiyon; null = bağımsız sivil mahalle. */
  controller: FactionId | null;
  /** 0..100 hakimiyet gücü; düşükse bölge çekişmeli. */
  hold: number;
}

export interface LocationState {
  id: LocationId;
  stock: Partial<Record<ItemId, number>>;
  lastSeenAbundance: Abundance | null;
  lastVisitDay: number | null;
  bridgeCleared?: boolean;
  /** Gözcü notları bu güne kadar (dahil) geçerli: aramalar daha güvenli ve verimli. */
  intelUntil?: number;
}

export interface CraftJob {
  recipeId: string;
  progress: number;
}

export interface ReportEntry {
  tone: 'good' | 'bad' | 'neutral' | 'event';
  text: string;
  /** Gece olaylarının türü (rapor simgeleri ve istatistik için). */
  tag?: 'road' | 'trail' | 'scout' | 'support' | 'blueprint' | 'raid' | 'defense' | 'snow' | 'city' | 'absent';
  /** Raporda görsel kartlarla listelenecek eşyalar (keşif ganimeti veya çalınan eşyalar). */
  items?: Partial<Record<ItemId, number>>;
  itemKind?: 'loot' | 'stolen';
  /** Sığınağa gerçek bir saldırı (baskın ya da sabotaj) yapıldı; gözcü, müttefik nöbeti ve boş pusu değil. */
  attack?: boolean;
}

export interface TurnReport {
  day: number;
  entries: ReportEntry[];
}

export interface TraderState {
  stock: Inventory;
  restockDay: number;
}

export interface CityEvent {
  id: string;
  kind: 'epidemic' | 'convoy' | 'gridSpark' | 'sniperCurfew' | 'waterTaint' | 'shelling';
  title: string;
  description: string;
  targetLocation?: LocationId;
  daysRemaining: number;
}

/** Henüz başlamamış şehir olayı. Telsiz başındaki biri duyarsa günler önce haber alınır. */
export interface UpcomingEvent {
  event: CityEvent;
  startDay: number;
  /** Telsizden duyuldu mu (duyulmadıysa oyuncu görmez). */
  heard: boolean;
}

export interface DilemmaChoice {
  id: string;
  label: string;
  summary: string;
  moralDelta: number;
  moraleDelta: number;
  factionId?: FactionId;
  factionDelta?: number;
  rewardItems?: Partial<Record<ItemId, number>>;
  costItems?: Partial<Record<ItemId, number>>;
  /** Zorla alınanlar: depoda ne varsa (en fazla bu kadar) gider, seçimi engellemez. */
  takeItems?: Partial<Record<ItemId, number>>;
  healthDelta?: number;
  /** Bu karar hafızaya yazılır (günlükte görünür). {char} karar verenin adıdır. */
  memory?: string;
  /** Bu karar günler sonra yeni bir sahne olarak geri döner. */
  echo?: DilemmaEcho;
}

export interface DilemmaEcho {
  /** ECHO_SCENES içindeki sahne. */
  scene: string;
  minDays: number;
  maxDays: number;
  /** Geri dönme ihtimali (varsayılan 1). */
  chance?: number;
}

/** "home": sahne sığınağın kapısında geçer. */
export type DilemmaPlace = LocationId | 'home';

export interface DilemmaTemplate {
  id: string;
  locationId: DilemmaPlace;
  title: string;
  description: string;
  choices: DilemmaChoice[];
  /** Bu günden önce çıkmaz. */
  minDay?: number;
  /**
   * Kişisel sahne: yalnızca bu arketipten biri ekipteyken sığınağın kapısında çıkar ve onun
   * geçmişine dokunur ({char} o kişidir).
   */
  archetype?: ArchetypeId;
}

export interface PendingDilemma {
  id: string;
  day: number;
  locationId: DilemmaPlace;
  charName: string;
  title: string;
  description: string;
  choices: DilemmaChoice[];
  /** Hangi şablondan/sahneden geldiği. */
  templateId?: string;
  /** Geri dönen bir sonuçsa: geçmişte ne olduğunu hatırlatan satır. */
  recall?: string;
}

/** Oyuncunun verdiği bir kararın izi. */
export interface Memory {
  id: string;
  day: number;
  /** Günlükte görünen cümle. */
  text: string;
  tone: 'kind' | 'cruel' | 'neutral';
  charName: string;
  /** Geri dönecekse sahnesi ve günü. */
  echoScene?: string;
  dueDay?: number;
  /** Geri döndüyse hangi gün ve ne oldu. */
  returnedDay?: number;
  outcome?: string;
}

export interface FactionStanding {
  id: FactionId;
  name: string;
  description: string;
  reputation: number; // -100 .. +100
  bridgePassGranted?: boolean;
}

/** Bir fraksiyonun birkaç gün süren bölge saldırısı. Başlamadan önce söylenti olarak duyulur. */
export interface FactionOffensive {
  id: string;
  attacker: FactionId;
  target: DistrictId;
  /** Saldırının ilk günü (öncesi yalnızca hazırlık söylentisi). */
  startDay: number;
  /** Son gün (dahil). */
  endDay: number;
}

export interface FactionRequestReward {
  rep: number;
  credit?: number;
  items?: Partial<Record<ItemId, number>>;
  /** defend: hedef mahallenin hakimiyetine eklenir. */
  hold?: number;
  /** Fraksiyonun bölgelerini haritada açar. */
  intel?: boolean;
  /** Bu kadar gün sığınağa baskın olmaz (çete koruması). */
  raidShieldDays?: number;
  /** Sığınaktakilerin moraline eklenir. */
  morale?: number;
}

/** Fraksiyonun senden istediği iş: malzeme getir ya da bir mahallenin savunmasına destek ol. */
export interface FactionRequest {
  id: string;
  faction: FactionId;
  kind: 'supply' | 'defend';
  /** defend: savunulacak mahalle. */
  district?: DistrictId;
  title: string;
  text: string;
  items: Partial<Record<ItemId, number>>;
  reward: FactionRequestReward;
  postedDay: number;
  /** Bu günün sonuna kadar teslim edilmeli. */
  dueDay: number;
}

/** Bot ya da başka bir oyuncunun sığınağı: baskın hedefi ve olası misilleme kaynağı. */
export interface RivalShelter {
  id: string;
  name: string;
  /** Lider adı (raporlarda). */
  leader: string;
  district: DistrictId;
  /** Kısa tanıtım. */
  blurb: string;
  /** 1 zayıf sivil grup … 3 silahlı ve tahkimatlı. */
  tier: 1 | 2 | 3;
  crew: number;
  stash: Inventory;
  /** Savunma kurulumu (kendi sığınağındaki karşılıklarıyla aynı ölçek). */
  defense: {
    steelDoor: number;
    barricade: number;
    trapAlarm: number;
    floodlight: boolean;
    hiddenStash: number;
    bearTrap: number;
    barbedWire: number;
    molotov: number;
    /** Nöbetçi/uyuyanların silahları, güçlüden zayıfa. */
    arms: WeaponChoice[];
    armor: number;
  };
  /** Bu güne kadar (dahil) yeniden baskın yapılamaz. */
  shieldUntil: number;
  /** 0..100: sana olan kini; yüksekse misilleme gelir. */
  grudge: number;
  /** Seni tanıyorlar mı (alarm ya da tanık). */
  knowsYou: boolean;
  lastRaidedDay: number | null;
  /** Gözcüyle izlendiyse savunması bu güne kadar görünür. */
  intelUntil?: number;
}

export interface GameOverState {
  reason: 'ceasefire' | 'allDead';
  score: number;
}

/** Bir gecede olanların arayüz için özeti (gece sahnesi animasyonu bunu oynatır). */
export type NightEncounterKind = 'won' | 'lost' | 'escaped' | 'ambushed' | 'rubble' | 'followed' | 'shot';
export interface NightLogEncounter {
  charId: string;
  locationId: LocationId;
  kind: NightEncounterKind;
}
export interface NightLogScoutLoot {
  charId: string;
  locationId: LocationId;
  mission: NightMission;
  items: Partial<Record<ItemId, number>>;
}
export interface NightLogRaid {
  /** Saldıranların görünen adı. */
  attackers: string;
  revenge: boolean;
  size: number;
  detected: boolean;
  breached: boolean;
  success: boolean;
  molotov: number;
  charge: number;
  trapped: number;
  /** Yaralanan savunucuların kimlikleri. */
  hurt: string[];
  stolen: number;
  /** Çalınan eşyaların tam dökümü (görsel kartlar için). */
  stolenItems?: Partial<Record<ItemId, number>>;
  /** Savunma puanı sayesinde yağmacıların taşıyamadığı eşya adedi. */
  savedByDefense?: number;
  /** Gizli zula sayesinde korunan eşya adedi. */
  hiddenSaved?: number;
}
export interface NightLogRivalRaid {
  targetId: string;
  attacker: string;
  success: boolean;
}
export interface NightLog {
  day: number;
  threat: number;
  encounters: NightLogEncounter[];
  homeRaid: NightLogRaid | null;
  rivalRaids: NightLogRivalRaid[];
  /** Gece keşfe çıkan karakterlerin topladığı ganimetlerin listesi. */
  scoutLoot?: NightLogScoutLoot[];
}

export type DifficultyMode = 'standard' | 'hardcore';

export interface GameState {
  version: 2;
  seed: number;
  rngState: number;
  difficulty?: DifficultyMode;
  day: number;
  seasonLength: number;
  winterStart: number;
  winterEnd: number;
  xp: number;
  moralRecord: number;
  helped: number;
  tradeCredit: number;
  donatedToday: boolean;
  powerStorage: number; // 0..100 Ah/charge
  maxPowerStorage: number;
  bridgeRepaired: boolean;
  weaponUpgrades: Partial<Record<'knife' | 'pistol' | 'rifle', boolean>>;
  inventory: Inventory;
  durability: EquipmentDurability;
  structures: Partial<Record<StructureId, number>>;
  craftQueue: CraftJob[];
  characters: Character[];
  relationships: CharacterRelationship[];
  pendingNewcomer: Newcomer | null;
  pendingDilemma: PendingDilemma | null;
  /** Verilen kararların izleri; bazıları günler sonra geri döner. */
  memories: Memory[];
  /** Görülmüş ikilem şablonları (tekrar etmesin diye). */
  seenDilemmas: string[];
  /** Uygulanmış gece taktik müdahaleleri (aynı müdahale iki kez işlenmesin diye). */
  resolvedTactics?: string[];
  cityEvents: CityEvent[];
  factions: Record<FactionId, FactionStanding>;
  /** Süren ve hazırlanan fraksiyon saldırıları. */
  offensives: FactionOffensive[];
  /** Kurulu yapıların seviyesi (yoksa 1). */
  structureLevels: Partial<Record<StructureId, number>>;
  /** Keşifte bulunan şemalar. */
  blueprints: BlueprintId[];
  /** Fraksiyonların açık istekleri. */
  factionRequests: FactionRequest[];
  /** Bu güne kadar (dahil) sığınağa baskın olmaz. */
  raidShieldUntil: number;
  /** Şehirdeki diğer sığınaklar (şimdilik botlar; çok oyunculuda gerçek oyuncular). */
  rivals: RivalShelter[];
  /** Son gecenin özeti (yalnızca gösterim; eski kayıtlarda yok). */
  nightLog?: NightLog;
  locations: LocationState[];
  districts: Record<DistrictId, DistrictState>;
  trader: TraderState;
  reports: TurnReport[];
  gameOver: GameOverState | null;
  nextCharSeq: number;
  /** Soba ayarı (yoksa idareli). */
  heaterMode?: HeaterMode;
  /** Elektrik cihaz şalterleri (varsayılan: tümü açık). */
  powerSwitches?: PowerSwitches;
  /** Sığınağın stratejik doktrini ve uzmanlık seviyesi (1–3). */
  doctrine?: ShelterDoctrineId;
  doctrineLevel?: DoctrineLevel;
  /** Bugün kaç kez kar eritildi. */
  snowMeltedToday?: number;
  /** Bugün güneş panellerinin üzerindeki kar temizlendi mi. */
  panelsClearedToday?: boolean;
  /** Tayın düzeni (yoksa ölçülü). */
  rationPolicy?: RationPolicy;
  /**
   * Çevrimiçi: oyuncunun son emir verdiği turdan bu yana geçen tur (sunucu gece çözümünden önce yazar;
   * 0/yok = oyuncu buradaydı). Bkz. turn/absent.ts.
   */
  absentDays?: number;
  /** Gece savunma duruşu (yoksa olağan). Gün içinde seçilir, değiştirilene kadar sürer. */
  nightStance?: NightStance;
  /** Oyuncu yokken sabit döngüyü koruyan isteğe bağlı otomatik idare kuralları (en çok 3). */
  autoRules?: AutoRuleId[];
  /** Bugün kapı ziyaretçisine karar verildi mi (gün numarası). */
  doorVisitorResolvedDay?: number;
  /** Bugün teselli edilmiş veya teselli vermiş karakter kimlikleri. */
  consoledToday?: string[];
  /** Bu gece canlı oda oda keşif oturumundan dönmüş karakterler (otomatik keşfi atlar). */
  liveScavengedIds?: string[];
  /** Yaklaşan şehir olayları (eski kayıtlarda yok). */
  upcomingEvents?: UpcomingEvent[];
  /**
   * Çevrimiçi ortak şehir. Varsa mekân stokları ve tüccar sunucuda ortaktır: gece çözümü mekânları
   * ve tüccarı kendisi yenilemez (sunucu bir kez yeniler). rivalsAt: bu gece aynı mekânı arayan
   * başka sığınaklardan kişi sayısı. targets: gece baskın emri verilebilecek oyuncu sığınakları.
   * pvpHandled: baskını sunucuda zaten çözülmüş kişiler (gece çözümü onları atlar); pvpEntries: o
   * baskınların sabah raporuna düşecek satırları.
   */
  sharedCity?: {
    rivalsAt: Partial<Record<LocationId, number>>;
    targets?: SharedRaidTarget[];
    pvpHandled?: string[];
    pvpEntries?: ReportEntry[];
    /** Eşya başına talep baskısı (MARKET): + pahalı, − ucuz. */
    pressure?: Partial<Record<ItemId, number>>;
    /** Şehir mekânlarındaki yiyecek/ilaç stoğunun başlangıca oranı (0–1). */
    supply?: { food: number; medical: number };
    /** Mahallelerin sığınaklar arası stratejik hakimiyet durumu. */
    districtControl?: Record<DistrictId, DistrictControlInfo>;
    /** Gözetlenen rakip sığınakların istihbarat dosyaları. */
    intelReports?: Record<string, RivalIntelReport>;
  };
}

export type GameAction =
  | { type: 'setDayTask'; charId: string; task: DayTask }
  | { type: 'setNightTask'; charId: string; task: NightTask }
  | { type: 'setEat'; charId: string; eat: EatChoice }
  | { type: 'setMedicine'; charId: string; medicine: MedicineChoice }
  /** Hastayı ayrı yatır (karantina) ya da ekibe geri al. */
  | { type: 'setIsolation'; charId: string; isolated: boolean }
  | { type: 'setEquipment'; charId: string; slot: 'weapon' | 'armor' | 'tool' | 'pack'; value: string }
  | { type: 'repairEquipment'; item: ItemId }
  | { type: 'upgradeWeapon'; weapon: 'knife' | 'pistol' | 'rifle' }
  | { type: 'upgradeStructure'; structure: StructureId }
  | { type: 'clearBridge' }
  | { type: 'resolveDilemma'; choiceId: string }
  | { type: 'factionAction'; factionId: FactionId; actionKind: 'bribe' | 'aid' | 'intel' | 'pass' }
  | { type: 'fulfillRequest'; requestId: string }
  | { type: 'enqueueCraft'; recipeId: string }
  | { type: 'cancelCraft'; index: number }
  | { type: 'buy'; item: ItemId }
  | { type: 'sell'; item: ItemId }
  | { type: 'donate'; item: ItemId }
  /**
   * Envanterden doğrudan kullanılan eşya. Pil ve powerbank aküyü doldurur (charId gerekmez);
   * kahve, sigara ve alkol bir kişiye verilir (charId gerekir, content PERSONAL_USES).
   */
  | { type: 'useItem'; item: ItemId; charId?: string }
  /** Eşyayı söküp parçalarına ayırır (content SALVAGE). */
  | { type: 'salvageItem'; item: ItemId }
  /** Soba ayarı: yakıt ile sıcaklık arasındaki denge. */
  | { type: 'setHeaterMode'; mode: HeaterMode }
  /** Otomatik yiyenlerin tayın düzeni. */
  | { type: 'setRationPolicy'; policy: RationPolicy }
  | { type: 'setNightStance'; stance: NightStance }
  /** Oyuncu yokken devreye girecek otomatik idare koşulunu açar veya kapatır. */
  | { type: 'toggleAutoRule'; rule: AutoRuleId; enabled: boolean }
  /** Elektrik şebekesindeki cihazın şalterini açar veya kapatır. */
  | { type: 'setPowerSwitch'; device: PowerSwitchId; enabled: boolean }
  /** Sığınağın stratejik doktrinini seçer veya değiştirir. */
  | { type: 'setDoctrine'; doctrine: ShelterDoctrineId }
  /** Seçili stratejik doktrini bir üst kademeye (2 veya 3) yükseltir. */
  | { type: 'upgradeDoctrine' }
  /** Kapı önündeki karı sobada eritir; boil ise kaynatıp temiz su yapar. */
  | { type: 'meltSnow'; boil: boolean }
  /** Çatıdaki güneş panellerinin üzerindeki karı temizler (karakter o gün üretim yapamaz). */
  | { type: 'clearSolarPanels'; charId?: string }
  | { type: 'acceptNewcomer' }
  | { type: 'rejectNewcomer' }
  | { type: 'resolveNightTactic'; event: import('./nightTactics').NightTacticEvent; choiceId: string }
  | {
      type: 'instantKitchenAction';
      recipeId:
        | 'cook_meal'
        | 'cook_veggie_stew'
        | 'can_food'
        | 'filter_water'
        | 'filter_water_charcoal'
        | 'build_stove'
        | 'build_waterFilter'
        | 'build_rainCollector';
      charId?: string;
    }
  /** Üzgün, çökkün veya kırılmış bir arkadaşla konuşup moralini toparlama (This War of Mine teselli eylemi). */
  | { type: 'consoleCharacter'; helperId: string; targetId: string }
  /** Sığınak kapısını çalan gündüz ziyaretçisine karar verme. */
  | { type: 'resolveDoorVisitor'; choiceId: string };

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

export interface WeaponAllocation {
  scavengers: Record<string, { weapon: WeaponChoice; hasAmmo: boolean }>;
  defenders: Record<string, { weapon: WeaponChoice; hasAmmo: boolean }>;
  remainingKnives: number;
  remainingPistols: number;
  remainingRifles: number;
  remainingAmmo: number;
}

// ============================================================================
// MULTIPLAYER SHARED CITY TYPES
// ============================================================================

/**
 * Şehirdeki bir oyuncu sığınağının herkese açık görünüşü. Depo ve kesin savunma puanı yayınlanmaz;
 * dışarıdan yalnızca kaba savunma izlenimi, kalabalık ve alarm kutusu görülür.
 */
export interface OnlinePlayerShelter {
  playerId: string;
  playerName: string;
  shelterName: string;
  district: string;
  mapX: number;
  mapZ: number;
  /** Oyuncunun kendi sezonundaki günü. */
  day: number;
  survivorCount: number;
  defenseEstimate: 'Düşük' | 'Orta' | 'Yüksek' | 'Tahkimatlı';
  /** Savunma puanı (src/rules/score.ts). */
  defenseScore?: number;
  /** Bilgisayarın yönettiği sığınak. */
  bot?: boolean;
  moralTier: 'İnsancıl' | 'Temkinli' | 'Acımasız';
  /** Koruma kalkanı bu turun sonuna kadar sürer mi (sunucu hesaplar). */
  shielded: boolean;
  /** Kalkanın kalan tur sayısı (0 = kalkan yok). */
  shieldTurnsLeft: number;
  hasTrapAlarm: boolean;
  online: boolean;
  readyForNextTurn: boolean;
  /** Sezonu bitti (ekip öldü ya da ateşkes). */
  finished: boolean;
  /** Sezona geç katıldı; bir sonraki sezonu bekliyor (oynamıyor, hedef olamaz). */
  waiting?: boolean;
  /** Sığınağın seçtiği stratejik doktrin ve kademesi. */
  doctrine?: ShelterDoctrineId;
  doctrineLevel?: DoctrineLevel;
  /** Hakim olduğu mahalle sayısı. */
  controlledDistricts?: number;
  /** Önceki sezonlardan kazanılmış kalıcı ün unvanları. */
  titles?: string[];
}

export interface CityTradeOffer {
  id: string;
  sellerId: string;
  sellerName: string;
  offerItem: ItemId;
  offerQty: number;
  requestItem: ItemId;
  requestQty: number;
  /** İlanın açıldığı şehir turu. Verilen eşya ilan açıkken sunucuda emanette durur. */
  createdAtTurn: number;
}

export interface RadioMessage {
  id: string;
  senderId: string;
  senderName: string;
  frequency: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  /** Kanal türü: ortak şehir frekansı, ittifak içi gizli hat veya iki sığınak arası özel telsiz. */
  channel?: RadioChannel;
  recipientId?: string;
  recipientName?: string;
}

export interface RaidLogEntry {
  id: string;
  /** Baskının olduğu şehir turu. */
  turn: number;
  attackerId: string;
  attackerName: string;
  defenderId: string;
  defenderName: string;
  success: boolean;
  witnessIdentified: boolean;
  loot: Partial<Record<ItemId, number>>;
  summary: string;
}

export interface MultiplayerCityState {
  cityName: string;
  /** Ortak şehir turu: her gece sunucuda herkes için birlikte çözülür. */
  turn: number;
  /** Bu turun gecesinin çözüleceği an (Unix ms). */
  nextNightAt: number;
  /** Bir turun uzunluğu (saniye). */
  turnSeconds: number;
  /** Herkes hazır olunca gece erken çöker mi. */
  earlyWhenAllReady: boolean;
  shelters: OnlinePlayerShelter[];
  tradeOffers: CityTradeOffer[];
  radioMessages: RadioMessage[];
  raidLogs: RaidLogEntry[];
  /** Yürürlükteki anlaşmalar (herkes görür). */
  pacts?: CityPact[];
  /** Mahallelerin sığınaklar arası stratejik hakimiyet durumu. */
  districtControl?: Record<DistrictId, DistrictControlInfo>;
  /** Sezon bilgisi: kaçıncı sezon, kaç tur sürer, katılımın son turu. */
  season?: SeasonInfo;
  /** Bu sezonun anlık sıralaması. */
  scoreboard?: SeasonScore[];
  /** Biten sezonların sonuçları (en yenisi başta). */
  history?: SeasonResult[];
}

export interface SeasonInfo {
  number: number;
  /** Sezonun son turu; bu tur çözülünce sezon biter. */
  lastTurn: number;
  /** Bu tura kadar katılan normal başlar; sonra gelen mülteci olarak girer (bkz. lateJoinUntilTurn). */
  joinUntilTurn: number;
  /** Bu tura kadar gelen mülteci olarak (tek kişi, yarım erzak) katılır; sonra yeni sezonu bekler. */
  lateJoinUntilTurn?: number;
}

export interface SeasonScore {
  playerId: string;
  name: string;
  score: number;
  survivors: number;
  day: number;
  moralRecord: number;
  /** ceasefire: ateşkese ulaştı; dead: herkes öldü; null: sürüyor. */
  outcome: 'ceasefire' | 'dead' | null;
  /** Hakim olduğu mahalle sayısı. */
  districtsHeld?: number;
  /** Seçili stratejik doktrin. */
  doctrine?: ShelterDoctrineId;
  /** Sezona katılım süresinden sonra mülteci olarak girdi. */
  lateJoin?: boolean;
  /** Sezonlar arası taşınan kalıcı ün unvanları. */
  titles?: string[];
}

export interface SeasonResult {
  number: number;
  endedAtTurn: number;
  ranking: SeasonScore[];
}
