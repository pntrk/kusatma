import type {
  Abundance,
  AmmoId,
  ArmorChoice,
  RivalShelter,
  WeaponChoice,
  ArchetypeDef,
  ArchetypeId,
  BlueprintDef,
  BlueprintId,
  DistrictDef,
  DistrictId,
  EngineeringBlueprint,
  FactionId,
  FactionStanding,
  Hostility,
  ItemCategory,
  ItemDef,
  ItemId,
  LocationDef,
  LocationId,
  Rarity,
  Recipe,
  RouteDef,
  SearchFocus,
  SpecialCondition,
  StructureDef,
  StructureId,
  StructureUpgradeLevel,
  TraitDef,
  TraitId,
  ShelterDoctrineId,
} from './types';

/** Bir sığınakta en çok kaç kişi kalabilir (yatak, yiyecek ve gece planı buna göre ölçülü). */
export const CREW_MAX = 3;

/** Mutfak iş bölümü (src/rules/kitchen.ts). */
export const KITCHEN = {
  /** Aşçı başına günlük tarif sayısı (aşçı mesleği +1). */
  runs: 2,
  /** Kişi başına hedeflenen içme suyu stoğu. */
  waterPerPerson: 2,
  /** Kişi başına en çok hazır sıcak yemek (fazlası bozulmasın diye pişirilmez). */
  mealsPerPerson: 3,
  /** Aşçı mesleğinden gelen ek porsiyon (pişirme başına). */
  cookBonus: 1,
  fatigue: 6,
} as const;

export const RAID_GRACE_DAYS = 5;

/** Hayatta kalma ihtiyaçlarının denge sayıları. Değiştirince `npm run sim` ile etkisine bak. */
export const SURVIVAL = {
  /**
   * Su saklama: bidonlar, tencereler ve şişeler `base` birim tutar; her su deposu `perTank` ekler.
   * Sığmayan su (yağmur, kar, çeşme, ganimet) gün sonunda dökülür; önce ham su gider.
   */
  waterStorage: { base: 14, perTank: 25 },
  /**
   * Açlıktan bitkinlik: üst üste `days` gün orta açlıkta (≥ hunger.moderate) kalan zayıf düşer.
   * Bitkin: çanta −slots, savaş gücü −power, atölyede −work puan. Açlık recoverBelow altında kaldıkça
   * sayaç her gün 1 azalır; yani bir kez düşen birkaç gün iyi beslenmeden toparlanmaz.
   */
  /** Çanta artık tehlikesiz gecede tam dolu döndüğü için taban çanta yuvası bu kadar azaltılır (sırt çantası ~8–10 kg). */
  carryTrim: 2,
  weakness: { days: 3, recoverBelow: 40, max: 6, slots: 2, power: 1.2, work: 1 },
  /**
   * Gece kilerden gizlice yemek: morali çökmek üzere (< moraleBelow) ya da bencil ve aç biri, uyanık
   * nöbetçi yoksa `chance` olasılıkla bir porsiyon yer. Fark edilirse ekibin morali düşer.
   */
  pilfer: { moraleBelow: 30, hungerAbove: 55, chance: 0.35, guardStops: 0.85, othersMorale: -4 },
  hunger: {
    dailyGain: 21,
    athleteGain: 24,
    retireeGain: 14,
    /** Otomatik yemekte bu açlığın üstünde yer. */
    eatThreshold: 20,
    severe: 90,
    severeHealthLoss: 15,
    severeMoraleLoss: 10,
    moderate: 65,
    moderateHealthLoss: 4,
  },
  /**
   * Tayın düzeni. eatAt: otomatik yiyen bu açlıkta yer. Ölçülüde porsiyon boşa gitmez
   * (açlık 0'ın altına inmez) ve ertesi gün "orta açlık" eşiğine varılmaz.
   * Kısıntıda porsiyon küçülür: açlık daha yavaş giderilir ama vücut idare eder (hungerGainMult),
   * karşılığında iş gücü (workMult) ve moral düşer, yorgunluk birikir.
   */
  rations: {
    generous: { eatAt: 20, moraleIfAte: 2, hungerGainMult: 1, workMult: 1, dailyMorale: 0, dailyFatigue: 0 },
    measured: { eatAt: 40, moraleIfAte: 0, hungerGainMult: 1, workMult: 1, dailyMorale: 0, dailyFatigue: 0 },
    strict: { eatAt: 45, moraleIfAte: 0, hungerGainMult: 0.75, workMult: 0.8, dailyMorale: -3, dailyFatigue: 4 },
  },
  thirst: {
    dailyGain: 23,
    athleteGain: 26,
    /** Otomatik içmede bu susuzluğun üstünde içer. */
    drinkThreshold: 25,
    cleanWaterRelief: 50,
    dirtyWaterRelief: 40,
    /** Temiz su yokken ham su içenin hastalanma olasılığı. */
    dirtyWaterIllnessChance: 0.3,
    /**
     * Kirli su günde bir kez, bütün grup için bir tencerede kaynatılır (ocak/sobada boilFuel, açık ateşte
     * boilFuelOpenFire yakıt). Kaynamış su temiz su sayılır; yalnızca kül/yakıt kirlenmesinde
     * (waterTaint) kimyasal kalır ve boiledIllnessMult kadar risk sürer.
     */
    boilFuel: 1,
    boilFuelOpenFire: 2,
    boiledIllnessMult: 0.5,
    /**
     * Gündüz mahalle çeşmesinden/cami şadırvanından su taşıma: getirilen su kaynatılarak içilir.
     * Kuyrukta ve yolda küçük bir yaralanma riski; keskin nişancı ya da bombardıman günü çok daha büyük.
     */
    waterRun: { min: 2, max: 4, fatigue: 12, woundChance: 0.04, dangerWoundChance: 0.3 },
    severe: 90,
    severeHealthLoss: 18,
    severeMoraleLoss: 8,
    moderate: 65,
    moderateHealthLoss: 5,
    moderateFatigueGain: 6,
  },
} as const;

/** Çok katmanlı kıtlık: hava, bozulma, ısınma, kuşatmanın sıkılaşması ve kirlenen su. */
export const SCARCITY = {
  weather: {
    /** Kış dışı günlerde yağmur ve kapalı hava olasılıkları (kalanı kuru). */
    rain: 0.45,
    overcast: 0.33,
    /** Üç günlük bir dönemin tamamen kuru geçme olasılığı. */
    droughtChance: 0.2,
    /** Kıştan önceki ayazlı günler. */
    frostLeadDays: 2,
    /** Kış günlerinde kar olasılığı (kalanı ayaz). */
    snowChance: 0.5,
  },
  rainYield: {
    rain: [2, 3] as const,
    /** Kapalı havada toplayıcı başına 1 birim gelme olasılığı. */
    overcastChance: 0.5,
    /** Karlı gecede soba yanıyorsa toplayıcı başına eriyen kar. */
    snowmelt: 1,
  },
  /** Bir birimin bir gecede bozulma olasılığı. */
  spoil: { meal: 0.15, rawFood: 0.12, vegetables: 0.08 } as Partial<Record<ItemId, number>>,
  /** Çalışan erzak dolabı ve kış soğuğu bozulmayı yavaşlatır. */
  coolerSpoilMult: 0.25,
  winterSpoilMult: 0.5,

  /** Kuşatma uzadıkça şehirde yiyecek daha zor yenilenir. */
  /**
   * Kuşatma sıkılaşır: şehirde yiyecek ve ilaç günden güne daha zor yenilenir (aranmış, boşaltılmış
   * evler, kapanan eczaneler). İlaç da aynı eğriyi izler.
   */
  siege: { foodRegenDecayPerDay: 0.025, minFoodRegenMult: 0.1 },
  /** Savaş enflasyonu: kara borsada alış fiyatı her gün bu oranda artar (en çok maxMult kat). */
  inflation: { perDay: 0.02, fromDay: 6, maxMult: 1.8 },
  /**
   * Bakılmayan yara mikrop kapar: o gün bandaj/kit/doktor görmeyen yaralının enfeksiyon olasılığı
   * (hafif / ağır yara). Enfeksiyon her gün sağlık yer; antibiyotik ya da steril kit ister.
   */
  woundInfection: { light: 0.2, heavy: 0.35 },
  /**
   * Göze batan sığınak: sobayı sıcakta yakmak bacadan duman çıkarır; kiler dolu diye söylenti yayılır.
   * hoardPerPerson: kişi başı bu kadar yiyecek+ilaçtan fazlası söylentiye yol açar.
   */
  exposure: { smoke: 0.05, hoardPerPerson: 8, hoard: 0.05, lights: 0.04 },
  /** Topçu bombardımanı: avludaki bir düzeneğin isabet alma olasılığı ve o gece sokak riskinin çarpanı. */
  shelling: { hitChance: 0.45, encounterMult: 1.35 },
  taint: { days: 3, illnessMult: 2 },
} as const;

/**
 * Ortak şehir (çevrimiçi): bütün sığınaklar aynı mekânları arar, aynı tüccardan alır.
 * - regenPerPlayer: mekânların yenilenme hızı, sezonu süren sığınak başına tek oyunculu hızın bu katı.
 *   Mekânların en çok stoku değişmez: kalabalık şehirde raflar daha sık boşalır.
 *   Ölçüm (scripts/sim-city.ts, baskın ve takas yapmayan botlar): tek oyunculuda ateşkes ~%50 iken
 *   3–10 sığınaklı şehirde ~%25–30. 0,8 ile 1,0 arası fark gürültü içinde kalıyor; asıl sertlik paylaşılan
 *   başlangıç stoğundan ve aynı mekândaki rakiplerden geliyor.
 * - rivalRisk: aynı gece aynı mekânı arayan başka sığınaktan her kişi için karşılaşma riski çarpanı
 *   (en çok rivalMax kişi sayılır).
 * - traderPerPlayer: tüccarın getirdiği malın oyuncu sayısıyla ölçeklenmesi (az gelir, çabuk tükenir).
 * - traderRestockTurns: tüccar kaç turda bir yenilenir.
 */
export const SHARED_CITY = {
  regenPerPlayer: 0.8,
  rivalRisk: 0.1,
  rivalMax: 3,
  traderPerPlayer: 0.5,
  traderRestockTurns: 4,
  /**
   * Mekân raflarının alabileceği en çok mal, sezonu süren sığınak başına bu kat büyür (en az 1).
   * Kalabalık şehirde depo ve marketlerin arka odaları, evlerin kilerleri de aranır.
   */
  shelfPerPlayer: 0.5,
  /** Ortak şehirde sokak yağmacılarının (bot olmayan) eve baskın olasılığı katı. */
  npcRaidMult: 0.5,
} as const;

/**
 * Çevrimiçi şehrin piyasası (yalnız ortak şehirde; tek oyunculu fiyatlar değişmez).
 * - Her eşyanın bir talep baskısı var: tüccardan alınan her birim baskıyı buyPush artırır, satılan her
 *   birim sellPush azaltır; her gece baskı decay oranında söner. Fiyat katı = 1 + baskı (min–max arası).
 * - Kıtlık: şehrin mekânlarındaki yiyecek/ilaç başlangıç stoğuna göre azaldıkça bu eşyalar pahalanır
 *   (stok sıfırda +scarcityWeight).
 * - Satılan mal ortak tüccarın tezgâhına geçer (başka sığınak alabilir). Tüccar sattığı fiyatın en çok
 *   sellMargin katını öder: al-sat döngüsüyle kredi üretilemez.
 */
export const MARKET = {
  buyPush: 0.06,
  sellPush: 0.05,
  decay: 0.3,
  minMult: 0.6,
  maxMult: 2.5,
  scarcityWeight: 0.8,
  sellMargin: 0.7,
} as const;

/**
 * Sığınaklar arası anlaşmalar (yalnız çevrimiçi şehir).
 * - allianceMax: bir ittifakta en çok kaç sığınak.
 * - minTurns/maxTurns: ateşkes ve haraç süresi.
 * - tributeMaxQty: haraçta gece başına en çok adet.
 * - breakMoral: ateşkesi ya da ittifakı bozanın sicil kaybı (haracı bozmak da sayılır).
 * - maxPending: bir sığınağın aynı anda bekleyen en çok önerisi.
 */
export const PACTS = {
  allianceMax: 3,
  minTurns: 2,
  maxTurns: 10,
  tributeMaxQty: 5,
  breakMoral: -3,
  maxPending: 4,
} as const;

/**
 * Çevrimiçi sezon puanı (sıralama): yaşayan kişi başına survivor, ateşkese ulaşana ceasefire,
 * dayanılan her gün day, ahlak sicilinin her puanı moral. Barışçıl ama zayıf kalan da, acımasız ama
 * kalabalık kalan da öne geçebilsin diye birden çok ölçü karışır.
 */
export const SEASON_SCORE = {
  survivor: 100,
  ceasefire: 150,
  day: 2,
  moral: 5,
  district: 25,
} as const;

/**
 * Sığınak Stratejik Doktrinleri (Uzmanlık Ağacı).
 * İlk seçim ücretsizdir; daha sonra doktrin değiştirmek switchCost XP, mevcut doktrini
 * Seviye 2 ve 3'e yükseltmek upgradeCosts XP harcar.
 */
export interface DoctrineDef {
  id: ShelterDoctrineId;
  name: string;
  short: string;
  icon: string;
  tagline: string;
  tiers: {
    1: { title: string; summary: string };
    2: { title: string; summary: string };
    3: { title: string; summary: string };
  };
  combatMult: [number, number, number];
  defenseMult: [number, number, number];
  carryBonus: [number, number, number];
  tradeDiscount: [number, number, number];
  craftMult: [number, number, number];
  powerMult: [number, number, number];
  stealthBonus: [number, number, number];
}

export const DOCTRINE_COSTS = {
  switchCost: 15,
  upgrade: { 2: 20, 3: 45 } as const,
} as const;

export const DOCTRINES: Record<ShelterDoctrineId, DoctrineDef> = {
  military: {
    id: 'military',
    name: 'Askeri Vurucu Güç',
    short: 'Askeri',
    icon: '⚔',
    tagline: 'Baskın, ortak harekât ve sıcak çatışma üstünlüğü.',
    tiers: {
      1: { title: 'Saha Disiplini', summary: 'Saldırı ve nöbet gücü +%15.' },
      2: { title: 'Hücum Timleri', summary: 'Saldırı gücü +%25, baskın/yağma taşıma kapasitesi +1 slot.' },
      3: { title: 'Kuşatma Komutanlığı', summary: 'Saldırı gücü +%35, taşıma +2 slot, kapı kırma gücü +1.0.' },
    },
    combatMult: [1.15, 1.25, 1.35],
    defenseMult: [1.05, 1.1, 1.15],
    carryBonus: [0, 1, 2],
    tradeDiscount: [0, 0, 0],
    craftMult: [1, 1, 1],
    powerMult: [1, 1, 1],
    stealthBonus: [0, 0, 0],
  },
  trade: {
    id: 'trade',
    name: 'Ticaret ve Lojistik',
    short: 'Lojistik',
    icon: '⚖',
    tagline: 'Borsa hakimiyeti, geniş ikmal çantaları ve mahalle temettüsü.',
    tiers: {
      1: { title: 'Karaborsa Ağı', summary: 'Tüccar alım/satım avantajı %15, çanta kapasitesi +1 slot.' },
      2: { title: 'İkmal Konvoyları', summary: 'Tüccar avantajı %25, çanta kapasitesi +2 slot, bölge temettüsü +1 malzeme.' },
      3: { title: 'Şehir Sendikası', summary: 'Tüccar avantajı %35, çanta kapasitesi +3 slot, bölge temettüsü iki kat.' },
    },
    combatMult: [1, 1, 1.05],
    defenseMult: [1, 1, 1.05],
    carryBonus: [1, 2, 3],
    tradeDiscount: [0.15, 0.25, 0.35],
    craftMult: [1, 1.1, 1.15],
    powerMult: [1, 1, 1],
    stealthBonus: [0, 0.04, 0.08],
  },
  engineering: {
    id: 'engineering',
    name: 'Mühendislik ve Tahkimat',
    short: 'Tahkimat',
    icon: '⚙',
    tagline: 'Aşılmaz sığınak savunması, yüksek akü üretimi ve hızlı atölye.',
    tiers: {
      1: { title: 'Takviyeli İstihkâm', summary: 'Yapı ve tuzak savunması +%15, elektrik üretimi +%15, atölye hızı +%15.' },
      2: { title: 'Şebeke Otomasyonu', summary: 'Savunma +%25, elektrik üretimi +%25, atölye hızı +%25.' },
      3: { title: 'Yeraltı Kalesi', summary: 'Savunma +%35, elektrik üretimi +%40, atölye hızı +%35.' },
    },
    combatMult: [1, 1.05, 1.1],
    defenseMult: [1.15, 1.25, 1.35],
    carryBonus: [0, 0, 1],
    tradeDiscount: [0, 0, 0],
    craftMult: [1.15, 1.25, 1.35],
    powerMult: [1.15, 1.25, 1.4],
    stealthBonus: [0, 0, 0],
  },
  shadow: {
    id: 'shadow',
    name: 'Gölge ve İstihbarat',
    short: 'Gölge',
    icon: '👁',
    tagline: 'Derin casusluk, şebeke/tuzak sabotajı ve düşük fark edilme.',
    tiers: {
      1: { title: 'Sessiz Sızma', summary: 'Casusluk ve sabotaj gizliliği +%15, gece karşılaşma riski −%15.' },
      2: { title: 'Sabotaj Hücresi', summary: 'Sabotaj ve casusluk +%25, karşı-istihbarat: rakip casus yakalama +%25.' },
      3: { title: 'Hayalet Şebeke', summary: 'Sabotaj hasarı iki kat, gizlilik +%35, gece karşılaşma riski −%30.' },
    },
    combatMult: [1.05, 1.1, 1.15],
    defenseMult: [1.05, 1.1, 1.15],
    carryBonus: [0, 1, 1],
    tradeDiscount: [0, 0.05, 0.1],
    craftMult: [1, 1, 1],
    powerMult: [1, 1, 1],
    stealthBonus: [0.15, 0.25, 0.35],
  },
};

export const DOCTRINE_IDS: ShelterDoctrineId[] = ['military', 'trade', 'engineering', 'shadow'];

/**
 * Çok oyunculu şehirde mahalle hakimiyetinin (District Control) her gece başında
 * hakim sığınağa sağladığı stratejik kaynak temettüsü.
 */
export const DISTRICT_DIVIDENDS: Record<DistrictId, Partial<Record<ItemId, number>>> = {
  oldQuarter: { canned: 1, cleanWater: 1 },
  deadEnd: { wood: 2, scrap: 1 },
  centralBlvd: { bandage: 1, meds: 1 },
  riverbank: { cleanWater: 2, vegetables: 1 },
  marketSq: { canned: 1, coffee: 1 },
  industrial: { scrap: 2, parts: 1 },
  northFront: { ammo: 2, fuel: 1 },
};

/**
 * Oyuncular arası gece baskını (yalnız çevrimiçi şehir). Baskın gece emriyle verilir ve bütün
 * gecelerle birlikte çözülür; savunan evinde olduğu için güçlüdür.
 * - homeAdvantage: savunma gücünün katı (sim-pvp, 10. gün: 1,3 → eşit güçte %42–46, 1,5 → %34–35; hedef %35–40).
 * - repeatWindow / repeatLootDecay: aynı sığınak bu kadar tur içinde yeniden soyulursa her
 *   önceki başarılı baskın için ganimet bu katla azalır (zayıfı sürekli sağmak kârsızlaşır).
 * - bullyRatio: saldıranın yaşayan kişi sayısı savunanın bu katı ya da fazlasıysa "zayıfı ezme"
 *   sayılır: ek vicdan (bullyMoral) ve ekipte ek moral kaybı (bullyMorale).
 * - maxTargetsPerNight: bir sığınak bir gecede en çok bu kadar sığınağa baskın yapabilir.
 */
export const PVP_RAID = {
  homeAdvantage: 1.75,
  repeatWindow: 6,
  repeatLootDecay: 0.5,
  bullyRatio: 2,
  bullyMoral: -3,
  bullyMorale: 6,
  maxTargetsPerNight: 1,
  /** Tek baskında depodan gidebilecek en büyük pay (parça sayısı) ve en az tavan. */
  lootCapShare: 0.35,
  lootCapMin: 4,
  sabotage: {
    baseChance: 0.68,
    powerDrain: 14,
    trapsDisarmed: 2,
    barricadeDamage: 1,
    fatigue: 20,
    xp: 8,
  },
} as const;

/**
 * Gece savunma duruşları (GameState.nightStance). Taş-kâğıt-makas: uyanık nöbet baskını zorlaştırır
 * ama ekibi yorar; saklamak ganimeti küçültür ama işi yavaşlatır; pusu saldıranı yaralar ama baskın
 * gelmezse boşa gider. Saldıran gözetleme (scout) ile duruşu öğrenip hedef seçer.
 * - defenseMult: savunma gücü katı (ev avantajının üstüne).
 * - lootMult: çalınabilecek miktarın katı.
 * - homeFatigue: evde gece geçirenlerin ek yorgunluğu (her gece).
 * - workMult: gündüz atölye işi katı.
 * - attackerDamage: pusuya düşen her saldırana verilen hasar aralığı.
 * - idleFatigue / idleMorale: pusu kurulup baskın gelmezse evdekilere ek yorgunluk ve moral kaybı.
 */
export const NIGHT_STANCE = {
  watch: { defenseMult: 1.35, lootMult: 1, homeFatigue: 6, workMult: 1 },
  hide: { defenseMult: 1, lootMult: 0.4, homeFatigue: 0, workMult: 0.8 },
  ambush: { defenseMult: 1.1, lootMult: 1, homeFatigue: 0, workMult: 1, attackerDamage: [10, 18] as const, idleFatigue: 10, idleMorale: 3 },
} as const;

export const NIGHT_STANCE_INFO: Record<'none' | 'watch' | 'hide' | 'ambush', { name: string; short: string }> = {
  none: { name: 'Olağan gece', short: 'Ek önlem yok.' },
  watch: { name: 'Nöbet uyanık', short: 'Baskına karşı savunma ×1,35; evdekiler her gece biraz daha yorgun.' },
  hide: { name: 'Malları sakla', short: 'Baskında çalınan %60 azalır; gündüz atölye işi %20 yavaş.' },
  ambush: { name: 'Kapıda pusu', short: 'Baskına gelen herkes yaralanır; kimse gelmezse bekleyenler yorulur ve morali düşer.' },
};

export const AUTO_RULE_IDS = ['lowFoodScavenge', 'lowHealthRest', 'lowFuelHeaterOff'] as const;

export const AUTO_RULE_INFO: Record<
  (typeof AUTO_RULE_IDS)[number],
  { name: string; short: string }
> = {
  lowFoodScavenge: {
    name: 'Erzak 3 porsiyonun altına inerse yiyecek aramaya çık',
    short: 'Sen yokken yiyecek tükenmek üzereyse en dinç kişi gece en yakın gıda noktasına temkinli çıkar.',
  },
  lowHealthRest: {
    name: 'Sağlığı 40’ın altındaysa dinlendir',
    short: 'Sen yokken ağır yaralı veya bitkin kişi o gün çalışmaz ve gece dışarı gönderilmez.',
  },
  lowFuelHeaterOff: {
    name: 'Yakıt tükeniyorsa sobayı kapat',
    short: 'Sen yokken depoda 1 birim veya daha az yakıt kaldıysa soba son odunu yakmadan kapanır.',
  },
};

/**
 * Sıcaklık ve kar: dış hava, bodrumun ısısı, sobanın ayarı, sıcaklığın sağlığa etkisi,
 * kar birikmesi, karla kapanan yollar ve kar eritme. Değiştirince `npm run sim` ile bak.
 */
export const CLIMATE = {
  /** Gece dış sıcaklığı (°C) aralıkları. Sonbahar kışa yaklaştıkça soğur. */
  outdoor: {
    autumnStart: [10, 17] as const,
    autumnEnd: [2, 9] as const,
    frostLead: [-6, -1] as const,
    winterFrost: [-20, -9] as const,
    winterSnow: [-10, -3] as const,
    thaw: [1, 9] as const,
    rainDelta: -2,
    dryDelta: 1,
  },
  room: {
    /** Toprak altındaki bodrumun kendi ısısı ve dış havadan etkilenme oranı.
     *  base = toprak ısısı (~10°C) × (1 − outdoorShare): ılık günde bodrum dışarıdan
     *  soğuk ama abartısız (15°C'de ~14°C), kışta dışarıdan belirgin ılık kalır. */
    base: 5.5,
    outdoorShare: 0.45,
    /** Her kişinin bedeni odayı ısıtır (en çok maxCrowd kişi sayılır). */
    perPerson: 0.8,
    maxCrowd: 8,
    /** Her yalıtım keçesinin odaya kattığı ısı ve yakıt verimine eklediği. */
    insulationWarmth: 2.5,
    insulationPerFuel: 0.5,
    /** Bir odun değerinin odayı kaç derece ısıttığı; soba seviyesi başına ek. */
    heatPerFuel: 3,
    heatPerFuelPerLevel: 0.75,
    /** Sobanın bir gecede en çok yakabileceği (odun değeri); seviye başına +1. */
    capacity: 5,
  },
  /** Soba ayarlarının hedef oda sıcaklığı. */
  targets: { off: -99, save: 10, warm: 16 } as const,
  /** Oda sıcaklığı eşikleri: sıcak, serin, soğuk, çok soğuk (altı donuyor). */
  bands: { warm: 15, cool: 8, cold: 3, veryCold: -2 },
  effects: {
    warm: { morale: 1, health: 1, illness: 0, hunger: 0 },
    cool: { morale: 0, health: 0, illness: 0, hunger: 0 },
    cold: { morale: -2, health: -1, illness: 0.05, hunger: 3 },
    veryCold: { morale: -5, health: -4, illness: 0.2, hunger: 6 },
    freezing: { morale: -7, health: -6, illness: 0.3, hunger: 8 },
  },
  /** effects.hunger: soğukta beden ısınmak için daha çok yakar (açlık artar). */
  /** Yaşlı ve astımlıların soğuk algınlığı çarpanı. */
  vulnerableMult: 1.75,
  /** Soğuk ve kalabalık odada hastalığın yayılma olasılığı (hasta başına, kişi başına). */
  /**
   * Bulaşıcı hastalık: her hasta (ayrı yatırılmamışsa) her sağlam kişiye `base` olasılıkla bulaştırır;
   * soğuk (below altı) ve kalabalık (minCrowd+) odada `chance`. Ayrı yatan hasta bulaştırmaz ama
   * her gün `isolationMorale` moral kaybeder ve `isolationFatigue` yorgun uyanır.
   */
  contagion: { below: 8, minCrowd: 4, chance: 0.1, base: 0.05, isolationMorale: -3, isolationFatigue: 4 },
  /** Sıcak odada hipotermi geçer, donmanın iyileşme olasılığı. */
  frostbiteHealChance: 0.25,
  frostbiteHealthLoss: 3,
  /** Gece dışarıda olanlar: bu sıcaklığın altında her derece donma olasılığını artırır. */
  exposure: { below: -4, perDegree: 0.025, max: 0.35, coatMult: 0.3, jacketMult: 0.65, moraleLoss: 2 },
  snow: {
    /** Karlı bir gecede yağan kar (cm). */
    fall: [6, 14] as const,
    /** Kar her gece sıkışıp oturur: kalan oran. */
    settle: 0.86,
    /** Kış bittikten sonra her gece eriyen (cm); yağmurda daha çok. */
    thawMelt: 6,
    thawRainMelt: 12,
    /** Yolun yarı eşiğini geçen karda yürümenin ek yorgunluğu ve riski. */
    deepFatigue: 3,
    deepDanger: 0.01,
    /** Taze kar izleri örter; yerde kar varken yağmayan gecede iz kalır. */
    freshSnowTrail: -0.06,
    oldSnowTrail: 0.12,
  },
  /** Yolların karla kapandığı derinlik (cm). */
  roadLimit: { bridge: 28, boulevard: 34, normal: 42, alley: 60 },
  /** Kar eritme: bir odun değerine kar suyu; kaynatmak bir odun daha ister. */
  melt: { minSnow: 4, fuel: 1, boilFuel: 1, water: 3, perDay: 2 },
} as const;

export const LEVEL_XP = [0, 35, 90, 170, 270, 400, 560, 760];

export const CATEGORY_NAMES: Record<ItemCategory, string> = {
  raw: 'Ham Maddeler',
  food: 'Gıda ve Su',
  medical: 'Tıbbi Malzeme',
  luxury: 'Takas, Enerji ve Moral',
  tool: 'Çanta, Alet ve Zırh',
  weapon: 'Silah ve Mühimmat',
};

export const ITEMS: Record<ItemId, ItemDef> = {
  wood: { id: 'wood', name: 'Odun', category: 'raw', baseValue: 3 },
  scrap: { id: 'scrap', name: 'Hurda Metal', category: 'raw', baseValue: 3 },
  parts: { id: 'parts', name: 'Mekanik Parça', category: 'raw', baseValue: 6 },
  electronics: { id: 'electronics', name: 'Elektronik Parça', category: 'raw', baseValue: 10 },
  cloth: { id: 'cloth', name: 'Kumaş', category: 'raw', baseValue: 3 },
  chemicals: { id: 'chemicals', name: 'Kimyasal', category: 'raw', baseValue: 7 },
  dirtyWater: { id: 'dirtyWater', name: 'Ham Su', category: 'raw', baseValue: 1 },
  seeds: { id: 'seeds', name: 'Sebze Tohumu', category: 'raw', baseValue: 5 },
  fuel: { id: 'fuel', name: 'Yakıt Bidonu', category: 'raw', baseValue: 9, powerCharge: 35 },
  weaponParts: { id: 'weaponParts', name: 'Silah Parçası', category: 'raw', baseValue: 12 },
  charcoal: { id: 'charcoal', name: 'Odun Kömürü', category: 'raw', baseValue: 5 },
  gunpowder: { id: 'gunpowder', name: 'Kara Barut', category: 'raw', baseValue: 8 },

  cleanWater: { id: 'cleanWater', name: 'İçme Suyu', category: 'food', baseValue: 4 },
  canned: { id: 'canned', name: 'Konserve', category: 'food', baseValue: 9, nutrition: 35 },
  rawFood: { id: 'rawFood', name: 'Çiğ Yiyecek', category: 'food', baseValue: 5, nutrition: 20 },
  vegetables: { id: 'vegetables', name: 'Taze Sebze', category: 'food', baseValue: 7, nutrition: 30 },
  meal: { id: 'meal', name: 'Pişmiş Yemek', category: 'food', baseValue: 11, nutrition: 45 },

  bandage: { id: 'bandage', name: 'Bandaj', category: 'medical', baseValue: 8 },
  meds: { id: 'meds', name: 'Bitkisel İlaç', category: 'medical', baseValue: 14 },
  antibiotics: { id: 'antibiotics', name: 'Antibiyotik', category: 'medical', baseValue: 20 },
  insulin: { id: 'insulin', name: 'İnsülin Dozu', category: 'medical', baseValue: 22 },
  painkillers: { id: 'painkillers', name: 'Ağrı Kesici', category: 'medical', baseValue: 12 },
  sterileKit: { id: 'sterileKit', name: 'Steril Müdahale Kiti', category: 'medical', baseValue: 24 },
  alcohol: { id: 'alcohol', name: 'Damıtılmış Alkol', category: 'medical', baseValue: 10 },

  cigarettes: { id: 'cigarettes', name: 'Sigara', category: 'luxury', baseValue: 7 },
  coffee: { id: 'coffee', name: 'Kahve', category: 'luxury', baseValue: 8 },
  battery: { id: 'battery', name: 'Pil', category: 'luxury', baseValue: 9, powerCharge: 2 },
  powerbank: { id: 'powerbank', name: 'Şarjlı Powerbank', category: 'luxury', baseValue: 16, powerCharge: 8 },

  tacticalPack: {
    id: 'tacticalPack',
    name: 'Takviyeli Sırt Çantası',
    category: 'tool',
    baseValue: 20,
    equippable: 'pack',
    slotBonus: 3,
  },
  crowbar: { id: 'crowbar', name: 'Levye', category: 'tool', baseValue: 12, equippable: 'tool', slotBonus: 1 },
  lockpick: { id: 'lockpick', name: 'Maymuncuk Seti', category: 'tool', baseValue: 10, equippable: 'tool' },
  flashlight: { id: 'flashlight', name: 'El Feneri', category: 'tool', baseValue: 11, equippable: 'tool', slotBonus: 1 },
  shovel: { id: 'shovel', name: 'Kürek', category: 'tool', baseValue: 13, equippable: 'tool', slotBonus: 1 },
  armorVest: { id: 'armorVest', name: 'Çelik Yelek', category: 'tool', baseValue: 26, equippable: 'armor' },
  shockTrapMod: { id: 'shockTrapMod', name: 'Şok Tuzak Modülü', category: 'tool', baseValue: 18 },
  riotGear: { id: 'riotGear', name: 'Çevik Kuvvet Zırhı', category: 'tool', baseValue: 34, equippable: 'armor' },
  warmCoat: { id: 'warmCoat', name: 'Kalın Palto', category: 'tool', baseValue: 14, equippable: 'armor' },
  motoJacket: { id: 'motoJacket', name: 'Korumalı Motor Montu', category: 'tool', baseValue: 18, equippable: 'armor' },
  nightScope: { id: 'nightScope', name: 'Gece Dürbünü', category: 'tool', baseValue: 22, equippable: 'tool' },
  breachCharge: { id: 'breachCharge', name: 'Kapı Patlayıcısı', category: 'tool', baseValue: 16 },
  bearTrap: { id: 'bearTrap', name: 'Ayı Kapanı', category: 'tool', baseValue: 12 },
  barbedWire: { id: 'barbedWire', name: 'Dikenli Tel', category: 'tool', baseValue: 9 },
  plasticTank: { id: 'plasticTank', name: 'Plastik Su Deposu', category: 'raw', baseValue: 12 },

  knife: { id: 'knife', name: 'Bıçak', category: 'weapon', baseValue: 10, equippable: 'weapon' },
  pistol: { id: 'pistol', name: 'Tabanca', category: 'weapon', baseValue: 24, equippable: 'weapon' },
  rifle: { id: 'rifle', name: 'Taarruz Tüfeği', category: 'weapon', baseValue: 38, equippable: 'weapon' },
  ammo: { id: 'ammo', name: 'Mermi', category: 'weapon', baseValue: 5 },
  machete: { id: 'machete', name: 'Pala', category: 'weapon', baseValue: 16, equippable: 'weapon' },
  crossbow: { id: 'crossbow', name: 'Tatar Yayı', category: 'weapon', baseValue: 28, equippable: 'weapon' },
  bolts: { id: 'bolts', name: 'Cıvata Ok', category: 'weapon', baseValue: 3 },
  shotgun: { id: 'shotgun', name: 'Pompalı Tüfek', category: 'weapon', baseValue: 32, equippable: 'weapon' },
  shells: { id: 'shells', name: 'Saçma Fişeği', category: 'weapon', baseValue: 5 },
  molotov: { id: 'molotov', name: 'Molotof', category: 'weapon', baseValue: 8 },
};

/**
 * Silahların savaş değerleri. Tek kaynak: güç hesabı, silah dağıtımı, baskın ve arayüz buradan okur.
 * - power: cephaneyle (ya da cephane istemiyorsa her zaman) savaş gücüne eklenen.
 * - dryPower: cephanesi bitmişse (dipçik, sopa gibi kullanılır).
 * - homeMult: sığınak savunmasında çarpan (dar koridorda pompalı daha etkili).
 * - noise: baskında fark edilme riskine katkı (0 sessiz).
 * - recover: atıştan sonra cephanenin geri toplanma olasılığı (cıvata).
 * - upgrade: atölye modifikasyonunun eklediği güç.
 */
export interface WeaponStats {
  name: string;
  power: number;
  dryPower: number;
  ammo?: AmmoId;
  homeMult: number;
  noise: number;
  recover?: number;
  upgrade?: number;
  /** Silah dağıtımında öncelik (büyük önce). */
  rank: number;
}

export const WEAPONS: Record<Exclude<WeaponChoice, 'none'>, WeaponStats> = {
  knife: { name: 'Bıçak', power: 1.6, dryPower: 1.6, homeMult: 1, noise: 0, upgrade: 0.7, rank: 1 },
  machete: { name: 'Pala', power: 2.4, dryPower: 2.4, homeMult: 1.1, noise: 0, rank: 2 },
  crossbow: { name: 'Tatar Yayı', power: 3.0, dryPower: 0.6, ammo: 'bolts', homeMult: 1, noise: 0, recover: 0.6, rank: 3 },
  pistol: { name: 'Tabanca', power: 3.5, dryPower: 0.8, ammo: 'ammo', homeMult: 1, noise: 1, upgrade: 1.0, rank: 4 },
  shotgun: { name: 'Pompalı Tüfek', power: 4.2, dryPower: 1.0, ammo: 'shells', homeMult: 1.35, noise: 2, rank: 5 },
  rifle: { name: 'Taarruz Tüfeği', power: 5.2, dryPower: 1.0, ammo: 'ammo', homeMult: 1, noise: 2, upgrade: 1.5, rank: 6 },
};

export const WEAPON_IDS = (Object.keys(WEAPONS) as Exclude<WeaponChoice, 'none'>[]).sort(
  (a, b) => WEAPONS[b].rank - WEAPONS[a].rank,
);

/** Zırhlar: güç katkısı, hasar çarpanı ve baskında gürültü. */
export const ARMORS: Record<Exclude<ArmorChoice, 'none'>, { name: string; power: number; mitigation: number; noise: number }> = {
  armorVest: { name: 'Çelik Yelek', power: 1.5, mitigation: 0.55, noise: 0 },
  riotGear: { name: 'Çevik Kuvvet Zırhı', power: 2.2, mitigation: 0.4, noise: 1 },
  /** Zırh değil ama ayazda gece görevinde donmayı büyük ölçüde önler (CLIMATE.exposure). */
  warmCoat: { name: 'Kalın Palto', power: 0.2, mitigation: 0.9, noise: 0 },
  /** Kurye ve motorcu montu: dirsek, omuz, sırt korumalı. Yelek kadar değil ama hafif ve sessiz. */
  motoJacket: { name: 'Korumalı Motor Montu', power: 0.6, mitigation: 0.72, noise: 0 },
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/** Envanterden elle aküye bağlanabilen güç eşyaları (yakıt jeneratörde kendiliğinden yanar). */
export const MANUAL_POWER_ITEMS: ItemId[] = ['battery', 'powerbank'];

/**
 * Bir kişiye elden verilebilen keyif eşyaları (envanterde "Kullan").
 * Tiryakiler bunları akşam kendiliğinden tüketir; burada herkese bilerek verilir.
 */
export const PERSONAL_USES: Partial<Record<ItemId, { morale: number; fatigue: number; health: number; text: string }>> = {
  coffee: { morale: 2, fatigue: -20, health: 0, text: 'yorgunluk −20, moral +2' },
  cigarettes: { morale: 6, fatigue: 0, health: -1, text: 'moral +6, sağlık −1' },
  alcohol: { morale: 10, fatigue: 6, health: -2, text: 'moral +10, yorgunluk +6, sağlık −2' },
};

/** Gece dürbünü takan kişinin gece görevinde karşılaşma riski çarpanı. */
export const NIGHT_SCOPE_RISK = 0.8;

/**
 * Az kullanılan eşyalara somut görev: her eşya bir karara etki etsin.
 * - Maymuncuk: kapıyı kırmadan açar; keşifte iz bırakma olasılığı azalır.
 * - Kahve: nöbetçi gece kahveyle uyanık kalır; baskını fark etme artar, yorgunluk azalır (nöbetçi başı 1).
 * - Alkol: bandaj yoksa yara alkolle temizlenir; mikrop kapma olasılığı düşer (yaralı başı 1).
 * - Ağrı kesici: yaralı biri gece dışarı çıkarken alır; yaranın güç cezası yarıya iner (kişi başı 1).
 */
export const ITEM_ROLES = {
  lockpickTrailMult: 0.5,
  coffeeGuard: { detect: 0.05, fatigue: -6 },
  alcoholInfectionMult: 0.4,
  painkillerWoundMult: 0.5,
} as const;

/** Sobada yanan yakıtlar ve bir biriminin kaç odun yerine geçtiği. Önce kömür yakılır. */
export const HEAT_FUEL: { item: ItemId; heat: number }[] = [
  { item: 'charcoal', heat: 2 },
  { item: 'wood', heat: 1 },
];

/**
 * Söküm: elde fazla kalan ya da aşınmış eşya, atölyeye gerek olmadan parçalarına ayrılır.
 * Kural: söküm hiçbir zaman eşyanın üretim girdisinden fazlasını geri vermez (content.test.ts denetler).
 */
export const SALVAGE: Partial<Record<ItemId, Partial<Record<ItemId, number>>>> = {
  knife: { scrap: 1 },
  machete: { scrap: 2 },
  crossbow: { wood: 1, parts: 1, scrap: 1 },
  pistol: { weaponParts: 1, parts: 1 },
  shotgun: { weaponParts: 1, parts: 1, scrap: 1 },
  rifle: { weaponParts: 2, parts: 1 },
  crowbar: { scrap: 2 },
  shovel: { wood: 1, scrap: 1 },
  flashlight: { electronics: 1 },
  nightScope: { electronics: 1, parts: 1 },
  armorVest: { cloth: 2, scrap: 2 },
  riotGear: { armorVest: 1, scrap: 1 },
  warmCoat: { cloth: 2 },
  motoJacket: { cloth: 1, scrap: 1 },
  tacticalPack: { cloth: 2, parts: 1 },
  shockTrapMod: { electronics: 1, scrap: 1 },
  bearTrap: { scrap: 2 },
  breachCharge: { gunpowder: 1, scrap: 1 },
  powerbank: { electronics: 1 },
};

/**
 * Bulunabilirlik: her eşyanın şehirdeki nadirliği. Arama sırasında bir birimin seçilme ağırlığı
 * (mekândaki adet × nadirlik × arama önceliği) ve mekânın bir gecede o eşyayı yenileme olasılığı
 * buradan gelir. Yeni eşya eklenince buraya da eklenmeli (content.test denetler).
 */
export const ITEM_RARITY: Record<ItemId, Rarity> = {
  wood: 'common',
  scrap: 'common',
  parts: 'common',
  electronics: 'uncommon',
  cloth: 'common',
  chemicals: 'common',
  dirtyWater: 'common',
  seeds: 'common',
  fuel: 'uncommon',
  weaponParts: 'uncommon',
  charcoal: 'uncommon',
  gunpowder: 'uncommon',

  cleanWater: 'common',
  canned: 'common',
  rawFood: 'common',
  vegetables: 'uncommon',
  meal: 'common',

  bandage: 'common',
  meds: 'uncommon',
  antibiotics: 'uncommon',
  insulin: 'uncommon',
  painkillers: 'uncommon',
  sterileKit: 'rare',
  alcohol: 'uncommon',

  cigarettes: 'common',
  coffee: 'common',
  battery: 'common',
  powerbank: 'uncommon',

  tacticalPack: 'rare',
  crowbar: 'uncommon',
  lockpick: 'uncommon',
  flashlight: 'uncommon',
  shovel: 'uncommon',
  armorVest: 'rare',
  shockTrapMod: 'rare',
  riotGear: 'rare',
  warmCoat: 'uncommon',
  motoJacket: 'uncommon',
  nightScope: 'rare',
  breachCharge: 'rare',
  bearTrap: 'uncommon',
  barbedWire: 'uncommon',
  plasticTank: 'uncommon',

  knife: 'uncommon',
  pistol: 'rare',
  rifle: 'rare',
  ammo: 'uncommon',
  machete: 'uncommon',
  crossbow: 'rare',
  bolts: 'uncommon',
  shotgun: 'rare',
  shells: 'uncommon',
  molotov: 'uncommon',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Yaygın',
  uncommon: 'Az bulunur',
  rare: 'Nadir',
};

/** Arama öncelikleri ve kapsadıkları eşya türleri. */
export const SEARCH_FOCUS: Record<
  SearchFocus,
  { label: string; short: string; categories: ItemCategory[]; extra?: ItemId[] }
> = {
  any: { label: 'Karışık', short: 'Karışık', categories: [] },
  food: { label: 'Yiyecek ve su', short: 'Yiyecek', categories: ['food'], extra: ['dirtyWater', 'seeds'] },
  medical: { label: 'İlaç ve sargı', short: 'İlaç', categories: ['medical'], extra: ['chemicals'] },
  materials: { label: 'Malzeme ve takas', short: 'Malzeme', categories: ['raw', 'luxury'] },
  gear: { label: 'Teçhizat ve silah', short: 'Teçhizat', categories: ['tool', 'weapon'], extra: ['weaponParts', 'gunpowder'] },
};

export const SEARCH_FOCUS_IDS = Object.keys(SEARCH_FOCUS) as SearchFocus[];

/**
 * Arama ve yenilenme ayarları. Değiştirince `npm run sim` ile bak.
 * - weight: bir birimin seçilme ağırlığı çarpanı (nadir eşya kolay gözden kaçar).
 * - restock: mekânda eksik eşya türünün bir gecede 1 birim yenilenme olasılığı; mekânın o eşyadan
 *   tuttuğu en çok adede göre `restockScale` aralığında ölçeklenir (çok odun bulunan yerde odun
 *   daha çabuk birikir, tek tüfeklik yerde tüfek nadiren gelir).
 */
export const LOOT = {
  weight: { common: 1, uncommon: 0.75, rare: 0.4 } as Record<Rarity, number>,
  restock: { common: 0.2, uncommon: 0.12, rare: 0.05 } as Record<Rarity, number>,
  restockScale: { per: 6, min: 0.6, max: 2 },
  /** Öncelik verilen türün ağırlığı ve ötekilerin ağırlığı. */
  focus: { match: 3, other: 0.5 },
  /** Gözcü notları varsa nadir ve az bulunur eşyanın yeri bilinir: ağırlık cezası kalkar. */
  intelKnowsRare: true,
} as const;

export const STRUCTURES: Record<StructureId, StructureDef> = {
  workbench: {
    id: 'workbench',
    name: 'Atölye Tezgahı',
    description: 'Alet, ev aletleri tasarımı, silah modifikasyonu, tıbbi malzeme ve ekipman onarımı için temel çalışma istasyonu.',
    max: 1,
    room: 'workshop',
  },
  stove: {
    id: 'stove',
    name: 'Ocak',
    description: 'Çiğ erzağı ve sebzeyi sıcak yemeğe dönüştürerek besleyiciliği ve morali yükseltir.',
    max: 1,
    room: 'kitchen',
  },
  bed: {
    id: 'bed',
    name: 'Yatak',
    description: 'Gerçek bir yatak: üstünde uyuyan yorgunluğunu en iyi atar, yarası da daha hızlı kapanır. Her yatak bir kişilik.',
    max: 4,
    room: 'dorm',
  },
  sofa: {
    id: 'sofa',
    name: 'Çekyat',
    description: 'Üst kattaki daireden indirilmiş eski bir çekyat. Yatak kadar olmasa da uyunur; her çekyat bir kişilik.',
    max: 2,
    room: 'dorm',
  },
  tableChairs: {
    id: 'tableChairs',
    name: 'Masa ve Sandalyeler',
    description: 'Mutfak masası ve iki sandalye. Yatak yetmezse iki kişi başını masaya koyup oturduğu yerde uyuklar; dinlenmek zordur.',
    max: 1,
    room: 'kitchen',
  },
  batteryBank: {
    id: 'batteryBank',
    name: 'Akü Grubu',
    description: 'Hurda arabalardan sökülmüş iki araç aküsü ve küçük bir invertör. Panelin, jeneratörün ve dinamonun ürettiği elektrik ancak burada birikir: her grup 50 Ah tutar.',
    max: 4,
    room: 'utility',
  },
  waterFilter: {
    id: 'waterFilter',
    name: 'Su Filtresi',
    description: 'Yağmur ve birikintilerden gelen ham suyu içilebilir içme suyuna arıtır.',
    max: 1,
    room: 'utility',
  },
  rainCollector: {
    id: 'rainCollector',
    name: 'Yağmur Toplayıcı',
    description: 'Her gece sığınak için pasif olarak ham su biriktirir.',
    max: 2,
    room: 'utility',
  },
  heater: {
    id: 'heater',
    name: 'Soba',
    description: 'Bodrumdaki eski kuzine soba; onarılıp borusu dışarı çıkarılınca yanar. Odun ve kömür yakarak bodrumu ayarlanan sıcaklığa çıkarır; soğuk odada insanlar hastalanır ve donar. Yakıt azsa ancak yettiği kadar ısıtır.',
    max: 1,
    room: 'dorm',
  },
  barricade: {
    id: 'barricade',
    name: 'Barikat',
    description: 'Kapı ve pencere tahkimatı. Her kademesi ev savunmasına +2.5 güç katar.',
    max: 3,
    room: 'entry',
  },
  garden: {
    id: 'garden',
    name: 'Sebze Bahçesi',
    description: 'Apartman avlusunda, naylon örtülü toprak kasalar. Güneş alır, elektrik istemez; tohum ve su ile taze sebze verir. Ayazda ve karda verim yarıya düşer.',
    max: 2,
    room: 'surface',
  },
  radio: {
    id: 'radio',
    name: 'Telsiz İstasyonu',
    description: 'Üst kattaki küçük odada telsiz masası; anteni yıkık binanın tepesine çıkarılmış. Diğer sığınaklarla haberleşmeyi, fraksiyon istihbaratını ve konvoy sinyallerini açar.',
    max: 1,
    room: 'comms',
    powerDelta: -6,
  },
  solarPanel: {
    id: 'solarPanel',
    name: 'Güneş Paneli',
    description: 'Yıkık binanın açıkta kalan döşemesine kurulmuş panel; kablosu bodrumdaki akülere iner. Açık havada günde +14 Ah, bulutta ve yağmurda daha az, kar örtünce neredeyse hiç üretmez.',
    max: 2,
    room: 'surface',
    powerDelta: 14,
  },
  generator: {
    id: 'generator',
    name: 'Yakıt Jeneratörü',
    description: 'Giriş koridorunda, egzozu hortumla dışarı verilmiş jeneratör (kapalı bodrumda çalıştırmak zehirler). Aküler dolmamışsa günde 1 yakıt yakıp +28 Ah şarj eder; dolu akü için yakıt harcamaz.',
    max: 1,
    room: 'entry',
    powerDelta: 28,
  },
  trapAlarm: {
    id: 'trapAlarm',
    name: 'Tuzak, Alarm ve Kamera Sistemi',
    description: 'Giriş koridoru gece görüş kamerası, hareket sensörleri ve siren hattı. Aküden güç çekerek gece baskınlarında erken tespit, savunmaya +3.5 güç ve saldırgan kimlik kaydı sağlar.',
    max: 2,
    room: 'entry',
    powerDelta: -5,
  },
  distiller: {
    id: 'distiller',
    name: 'Buharlı Damıtma Kazanı',
    description: 'Tasarım Ev Aleti: Kirli suyu kaynatarak her gece otomatik +2 İçme Suyu arıtır; çiğ yiyecekten steril kit ve molotofa giren alkol damıtır.',
    max: 1,
    room: 'utility',
    isAppliance: true,
  },
  dynamo: {
    id: 'dynamo',
    name: 'El Kranklı Şarj Dinamosu',
    description: 'Tasarım Ev Aleti: Yakıt veya güneş olmadığında bile atölye vardiyasıyla aküye her gün +10 Ah acil elektrik üretir.',
    max: 1,
    room: 'workshop',
    powerDelta: 10,
    isAppliance: true,
  },
  cooler: {
    id: 'cooler',
    name: 'Yalıtımlı Erzak Dolabı',
    description: 'Tasarım Ev Aleti: Enerji varken pişmiş yemek, çiğ yiyecek ve sebzenin bozulmasını dörtte bire indirir; yemeklerin doyuruculuğunu +%25 artırır.',
    max: 1,
    room: 'kitchen',
    powerDelta: -4,
    isAppliance: true,
  },
  airPurifier: {
    id: 'airPurifier',
    name: 'Hava Filtresi & Buhar Apareyi',
    description: 'Tasarım Ev Aleti: Kışın soba dumanı ve astım krizlerini önler; revirde hastalık iyileşmesini hızlandırır.',
    max: 1,
    room: 'dorm',
    powerDelta: -3,
    isAppliance: true,
  },
  steelDoor: {
    id: 'steelDoor',
    name: 'Çelik Kapı',
    description: 'Bodrum girişine kaynaklı çelik kapı. Baskıncıların kırması gereken giriş dayanıklılığını yükseltir; yükseltildikçe sağlamlaşır.',
    max: 1,
    room: 'entry',
  },
  waterTank: {
    id: 'waterTank',
    name: 'Su Deposu',
    description: 'Apartman çatısından ya da hırdavattan getirilmiş 1 tonluk plastik depo; musluğu ve kapağı var. Bidon ve tencerelerin yetmediği suyu saklar: her depo 25 birim daha su tutar.',
    max: 2,
    room: 'utility',
  },
  insulation: {
    id: 'insulation',
    name: 'Yalıtım Keçesi',
    description: 'Duvarlara ve tavana çakılan keçe ve tahta. Bodrumu kendiliğinden 2.5°C ısıtır ve sobanın her yakıtından daha çok ısı tutar.',
    max: 2,
    room: 'dorm',
  },
  hiddenStash: {
    id: 'hiddenStash',
    name: 'Gizli Zula',
    description: 'Duvar arkasına kazılmış saklama bölmesi. Baskın başarılı olsa bile her yığının bir kısmı bulunamaz.',
    max: 1,
    room: 'utility',
  },
  floodlight: {
    id: 'floodlight',
    name: 'Çevre Projektörü & Siren',
    description: 'Tasarım Ev Aleti: Gece baskını riskini %-25 düşürür ve nöbetçilerin gece savunma gücüne +3.0 ekler.',
    max: 1,
    room: 'entry',
    powerDelta: -5,
    isAppliance: true,
  },
};

export const RECIPES: Recipe[] = [
  // Sığınak güvenliği
  {
    id: 'build_steelDoor',
    name: 'Çelik Kapı Tak',
    work: 3,
    requires: 'workbench',
    inputs: { scrap: 4, parts: 2 },
    output: { kind: 'structure', structure: 'steelDoor' },
  },
  {
    id: 'build_hiddenStash',
    name: 'Gizli Zula Kaz',
    work: 3,
    inputs: { wood: 3, cloth: 2 },
    output: { kind: 'structure', structure: 'hiddenStash' },
  },
  {
    id: 'craft_bearTrap',
    name: 'Ayı Kapanı Yap',
    work: 2,
    requires: 'workbench',
    inputs: { scrap: 3, parts: 1 },
    output: { kind: 'item', item: 'bearTrap', qty: 1 },
  },
  {
    id: 'craft_barbedWire',
    name: 'Dikenli Tel Ör',
    work: 1,
    requires: 'workbench',
    inputs: { scrap: 2 },
    output: { kind: 'item', item: 'barbedWire', qty: 1 },
  },
  {
    id: 'craft_molotov',
    name: 'Molotof Hazırla',
    work: 1,
    inputs: { fuel: 1, cloth: 1 },
    output: { kind: 'item', item: 'molotov', qty: 2 },
  },
  {
    id: 'craft_molotov_alcohol',
    name: 'Alkollü Molotof Hazırla',
    work: 1,
    inputs: { alcohol: 1, cloth: 1 },
    output: { kind: 'item', item: 'molotov', qty: 2 },
  },
  {
    id: 'craft_breachCharge',
    name: 'Kapı Patlayıcısı Kur',
    work: 2,
    requires: 'workbench',
    inputs: { gunpowder: 2, electronics: 1, scrap: 1 },
    output: { kind: 'item', item: 'breachCharge', qty: 1 },
  },
  // Silahlar
  {
    id: 'craft_machete',
    name: 'Pala Döv',
    work: 2,
    requires: 'workbench',
    inputs: { scrap: 3, wood: 1 },
    output: { kind: 'item', item: 'machete', qty: 1 },
  },
  {
    id: 'craft_crossbow',
    name: 'Tatar Yayı Kur',
    work: 4,
    requires: 'workbench',
    inputs: { wood: 2, parts: 2, scrap: 2, cloth: 1 },
    output: { kind: 'item', item: 'crossbow', qty: 1 },
  },
  {
    id: 'craft_bolts',
    name: 'Cıvata Ok Yap',
    work: 1,
    requires: 'workbench',
    inputs: { scrap: 1, wood: 1 },
    output: { kind: 'item', item: 'bolts', qty: 4 },
  },
  {
    id: 'craft_shotgun',
    name: 'Pompalı Tüfek Topla',
    work: 4,
    requires: 'workbench',
    inputs: { weaponParts: 2, parts: 2, scrap: 2 },
    output: { kind: 'item', item: 'shotgun', qty: 1 },
  },
  {
    id: 'craft_shells',
    name: 'Fişek Doldur',
    work: 1,
    requires: 'workbench',
    inputs: { gunpowder: 1, scrap: 1 },
    output: { kind: 'item', item: 'shells', qty: 3 },
  },
  {
    id: 'craft_ammo',
    name: 'Mermi Doldur',
    work: 1,
    requires: 'workbench',
    inputs: { gunpowder: 1, scrap: 1 },
    output: { kind: 'item', item: 'ammo', qty: 3 },
  },
  {
    id: 'craft_pistol',
    name: 'Tabanca Topla',
    work: 3,
    requires: 'workbench',
    inputs: { weaponParts: 2, parts: 1, scrap: 1 },
    output: { kind: 'item', item: 'pistol', qty: 1 },
  },
  {
    id: 'craft_riotGear',
    name: 'Çevik Kuvvet Zırhı Diz',
    work: 5,
    requires: 'workbench',
    inputs: { armorVest: 1, scrap: 3, cloth: 2 },
    output: { kind: 'item', item: 'riotGear', qty: 1 },
  },
  {
    id: 'craft_nightScope',
    name: 'Gece Dürbünü Monte Et',
    work: 3,
    requires: 'workbench',
    inputs: { electronics: 2, battery: 1, parts: 1 },
    output: { kind: 'item', item: 'nightScope', qty: 1 },
  },
  // Yapı tarifleri
  {
    id: 'build_stove',
    name: 'Ocak Kur',
    work: 3,
    inputs: { wood: 2, scrap: 4, parts: 1 },
    output: { kind: 'structure', structure: 'stove' },
  },
  {
    id: 'build_bed',
    name: 'Yatak Yap',
    work: 2,
    inputs: { wood: 3, cloth: 2 },
    output: { kind: 'structure', structure: 'bed' },
  },
  {
    id: 'build_sofa',
    name: 'Çekyatı Aşağı İndir',
    work: 2,
    inputs: { cloth: 1 },
    output: { kind: 'structure', structure: 'sofa' },
  },
  {
    id: 'build_tableChairs',
    name: 'Masa ve Sandalye Çak',
    work: 2,
    inputs: { wood: 2, scrap: 1 },
    output: { kind: 'structure', structure: 'tableChairs' },
  },
  {
    id: 'build_batteryBank',
    name: 'Akü Grubu Bağla',
    work: 3,
    inputs: { scrap: 2, electronics: 2, parts: 1 },
    output: { kind: 'structure', structure: 'batteryBank' },
  },
  {
    id: 'build_waterFilter',
    name: 'Su Filtresi Kur',
    work: 3,
    inputs: { scrap: 2, parts: 2, cloth: 1 },
    output: { kind: 'structure', structure: 'waterFilter' },
  },
  {
    id: 'build_rainCollector',
    name: 'Yağmur Toplayıcı Kur',
    work: 3,
    inputs: { wood: 3, scrap: 3, parts: 1 },
    output: { kind: 'structure', structure: 'rainCollector' },
  },
  {
    id: 'build_heater',
    name: 'Sobayı Onar ve Boruyu Çıkar',
    work: 4,
    inputs: { scrap: 5, parts: 2 },
    output: { kind: 'structure', structure: 'heater' },
  },
  {
    id: 'build_waterTank',
    name: 'Su Deposunu Yerleştir',
    work: 2,
    inputs: { plasticTank: 1, parts: 1 },
    output: { kind: 'structure', structure: 'waterTank' },
  },
  {
    id: 'build_insulation',
    name: 'Yalıtım Keçesi Çak',
    work: 3,
    inputs: { cloth: 3, wood: 2 },
    output: { kind: 'structure', structure: 'insulation' },
  },
  {
    id: 'build_barricade',
    name: 'Barikat Çek',
    work: 2,
    inputs: { wood: 3, scrap: 2 },
    output: { kind: 'structure', structure: 'barricade' },
  },
  {
    id: 'build_garden',
    name: 'Sebze Bahçesi Kur',
    work: 3,
    // Tahta kasa, naylon örtü, tohum ve can suyu: avluda elle kurulur, makine parçası gerekmez.
    inputs: { wood: 3, cloth: 1, cleanWater: 2, seeds: 2 },
    output: { kind: 'structure', structure: 'garden' },
  },
  {
    id: 'build_radio',
    name: 'Telsiz İstasyonu Kur',
    work: 3,
    inputs: { scrap: 3, electronics: 3, battery: 1 },
    output: { kind: 'structure', structure: 'radio' },
  },
  {
    id: 'build_solarPanel',
    name: 'Güneş Paneli Monte Et',
    work: 4,
    inputs: { scrap: 3, electronics: 4, parts: 2 },
    output: { kind: 'structure', structure: 'solarPanel' },
  },
  {
    id: 'build_generator',
    name: 'Jeneratör Kur',
    work: 4,
    inputs: { scrap: 5, parts: 4, electronics: 2 },
    output: { kind: 'structure', structure: 'generator' },
  },
  {
    id: 'build_trapAlarm',
    name: 'Tuzak ve Alarm Sistemi Kur',
    work: 3,
    inputs: { scrap: 3, parts: 2, electronics: 2 },
    output: { kind: 'structure', structure: 'trapAlarm' },
  },

  // Ev Aletleri (Home Appliances) tasarım tarifleri
  {
    id: 'build_distiller',
    name: 'Buharlı Damıtma Kazanı Tasarla',
    work: 3,
    requires: 'workbench',
    inputs: { scrap: 4, parts: 2, chemicals: 2 },
    output: { kind: 'structure', structure: 'distiller' },
  },
  {
    id: 'build_dynamo',
    name: 'El Kranklı Şarj Dinamosu Tasarla',
    work: 3,
    requires: 'workbench',
    inputs: { parts: 3, electronics: 2, scrap: 2 },
    output: { kind: 'structure', structure: 'dynamo' },
  },
  {
    id: 'build_cooler',
    name: 'Yalıtımlı Erzak Dolabı Tasarla',
    work: 3,
    requires: 'workbench',
    inputs: { wood: 3, scrap: 3, electronics: 2, cloth: 2 },
    output: { kind: 'structure', structure: 'cooler' },
  },
  {
    id: 'build_airPurifier',
    name: 'Hava Filtresi & Buhar Apareyi Tasarla',
    work: 3,
    requires: 'workbench',
    inputs: { electronics: 2, parts: 2, cloth: 3, chemicals: 1 },
    output: { kind: 'structure', structure: 'airPurifier' },
  },
  {
    id: 'build_floodlight',
    name: 'Çevre Projektörü & Siren Tasarla',
    work: 3,
    requires: 'workbench',
    inputs: { electronics: 3, battery: 2, scrap: 2 },
    output: { kind: 'structure', structure: 'floodlight' },
  },

  // Gıda & Su & Bahçe tarifleri
  {
    id: 'cook_meal',
    name: 'Sıcak Yemek Pişir',
    work: 1,
    requires: 'stove',
    inputs: { rawFood: 1, cleanWater: 1, wood: 1 },
    output: { kind: 'item', item: 'meal', qty: 2 },
  },
  {
    id: 'cook_veggie_stew',
    name: 'Sebze Yahnisi Pişir',
    work: 1,
    requires: 'stove',
    inputs: { vegetables: 1, rawFood: 1, cleanWater: 1 },
    output: { kind: 'item', item: 'meal', qty: 3 },
  },
  {
    id: 'can_food',
    name: 'Konserve Kapat',
    work: 1,
    requires: 'stove',
    inputs: { rawFood: 2, cleanWater: 1, scrap: 1, wood: 1 },
    output: { kind: 'item', item: 'canned', qty: 2 },
  },
  {
    id: 'save_seeds',
    name: 'Tohum Ayıkla',
    work: 1,
    inputs: { vegetables: 2 },
    output: { kind: 'item', item: 'seeds', qty: 2 },
  },
  {
    id: 'burn_charcoal',
    name: 'Kömür Yak',
    work: 1,
    requires: 'stove',
    inputs: { wood: 3 },
    output: { kind: 'item', item: 'charcoal', qty: 2 },
  },
  {
    id: 'filter_water_charcoal',
    name: 'Kömürle Su Süz',
    work: 1,
    requires: 'stove',
    inputs: { dirtyWater: 3, charcoal: 1 },
    output: { kind: 'item', item: 'cleanWater', qty: 3 },
  },
  {
    id: 'distill_alcohol',
    name: 'Alkol Damıt',
    work: 1,
    requires: 'distiller',
    inputs: { rawFood: 2, cleanWater: 1 },
    output: { kind: 'item', item: 'alcohol', qty: 2 },
  },
  {
    id: 'mix_gunpowder',
    name: 'Kara Barut Karıştır',
    work: 1,
    requires: 'workbench',
    inputs: { chemicals: 1, charcoal: 1 },
    output: { kind: 'item', item: 'gunpowder', qty: 2 },
  },
  {
    id: 'filter_water',
    name: 'İçme Suyu Arıt',
    work: 1,
    requires: 'waterFilter',
    inputs: { dirtyWater: 2 },
    output: { kind: 'item', item: 'cleanWater', qty: 2 },
  },
  {
    id: 'grow_vegetables',
    name: 'Sebze Hasadı Hazırla',
    work: 2,
    requires: 'garden',
    inputs: { seeds: 1, cleanWater: 2 },
    output: { kind: 'item', item: 'vegetables', qty: 4 },
  },

  // Tıbbi, Çanta, Ekipman & Silah tarifleri
  {
    id: 'craft_tacticalPack',
    name: 'Takviyeli Sırt Çantası Dik (+3 Çanta Slotu)',
    work: 2,
    requires: 'workbench',
    inputs: { cloth: 3, parts: 2, scrap: 1 },
    output: { kind: 'item', item: 'tacticalPack', qty: 1 },
  },
  {
    id: 'craft_sterileKit',
    name: 'Steril Müdahale Kiti Sentezle',
    work: 2,
    requires: 'workbench',
    inputs: { chemicals: 2, cleanWater: 1, cloth: 2 },
    output: { kind: 'item', item: 'sterileKit', qty: 1 },
  },
  {
    id: 'craft_sterileKit_alcohol',
    name: 'Alkollü Steril Kit Hazırla',
    work: 2,
    requires: 'workbench',
    inputs: { alcohol: 1, cloth: 2 },
    output: { kind: 'item', item: 'sterileKit', qty: 1 },
  },
  {
    id: 'craft_shockTrapMod',
    name: 'Şok Tuzak Modülü Monte Et',
    work: 2,
    requires: 'workbench',
    inputs: { electronics: 2, battery: 1, scrap: 2 },
    output: { kind: 'item', item: 'shockTrapMod', qty: 1 },
  },
  {
    id: 'craft_bandage',
    name: 'Bandaj Sar',
    work: 1,
    inputs: { cloth: 2 },
    output: { kind: 'item', item: 'bandage', qty: 1 },
  },
  {
    id: 'craft_meds',
    name: 'Bitkisel İlaç Hazırla',
    work: 2,
    requires: 'workbench',
    inputs: { chemicals: 2, cleanWater: 1 },
    output: { kind: 'item', item: 'meds', qty: 1 },
  },
  {
    id: 'craft_antibiotics',
    name: 'Antibiyotik Sentezle',
    work: 3,
    requires: 'workbench',
    inputs: { chemicals: 3, cleanWater: 1, meds: 1 },
    output: { kind: 'item', item: 'antibiotics', qty: 1 },
  },
  {
    id: 'craft_painkillers',
    name: 'Ağrı Kesici Tablet Üret',
    work: 2,
    requires: 'workbench',
    inputs: { chemicals: 2 },
    output: { kind: 'item', item: 'painkillers', qty: 2 },
  },
  {
    id: 'craft_knife',
    name: 'Bıçak Üret',
    work: 2,
    requires: 'workbench',
    inputs: { scrap: 2, wood: 1 },
    output: { kind: 'item', item: 'knife', qty: 1 },
  },
  {
    id: 'craft_crowbar',
    name: 'Levye Yap',
    work: 2,
    requires: 'workbench',
    inputs: { scrap: 3, parts: 1 },
    output: { kind: 'item', item: 'crowbar', qty: 1 },
  },
  {
    id: 'craft_lockpick',
    name: 'Maymuncuk Seti Yap',
    work: 1,
    requires: 'workbench',
    inputs: { scrap: 1, parts: 1 },
    output: { kind: 'item', item: 'lockpick', qty: 2 },
  },
  {
    id: 'craft_shovel',
    name: 'Kürek Üret',
    work: 2,
    requires: 'workbench',
    inputs: { wood: 2, scrap: 2 },
    output: { kind: 'item', item: 'shovel', qty: 1 },
  },
  {
    id: 'craft_flashlight',
    name: 'El Feneri Monte Et',
    work: 2,
    requires: 'workbench',
    inputs: { electronics: 1, battery: 1, scrap: 1 },
    output: { kind: 'item', item: 'flashlight', qty: 1 },
  },
  {
    id: 'craft_armorVest',
    name: 'Takviyeli Çelik Yelek',
    work: 4,
    requires: 'workbench',
    inputs: { cloth: 4, scrap: 4, parts: 2 },
    output: { kind: 'item', item: 'armorVest', qty: 1 },
  },
  {
    id: 'craft_warmCoat',
    name: 'Kalın Palto Dik',
    work: 2,
    inputs: { cloth: 3 },
    output: { kind: 'item', item: 'warmCoat', qty: 1 },
  },
];

export const RECIPES_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export const ENGINEERING_BLUEPRINTS: EngineeringBlueprint[] = [
  {
    id: 'bp_tactical_pack',
    name: 'Takviyeli Taktik Sırt Çantası',
    category: 'pack_gear',
    summary: 'Kumaş, mekanik toka ve metal çerçeve birleştirilerek keşifçinin ganimet kapasitesini +3 Çanta Slotu artırır.',
    strategicRole: '+3 Çanta Envanter Slotu (Keşifte daha fazla ganimet taşıma)',
    components: ['cloth', 'parts', 'scrap'],
    inputs: { cloth: 3, parts: 2, scrap: 1 },
    recipeId: 'craft_tacticalPack',
  },
  {
    id: 'bp_distiller',
    name: 'Buharlı Damıtma Kazanı (Ev Aleti)',
    category: 'appliance',
    summary: 'Hurda varil, bakır boru ve kimyasal filtreyle her gece ham suyu kaynatıp otomatik +2 İçme Suyu üretir.',
    strategicRole: 'Pasif +2 İçme Suyu/gece & İlaç Sentez Desteği',
    components: ['scrap', 'parts', 'chemicals'],
    inputs: { scrap: 4, parts: 2, chemicals: 2 },
    recipeId: 'build_distiller',
  },
  {
    id: 'bp_dynamo',
    name: 'El Kranklı Şarj Dinamosu (Ev Aleti)',
    category: 'appliance',
    summary: 'Mekanik dişliler ve bakır sargılarla güneş veya yakıt yokken bile sığınak aküsüne +10 Ah/gün elektrik basar.',
    strategicRole: 'Kesintisiz +10 Ah/gün Acil Elektrik Üretimi',
    components: ['parts', 'electronics', 'scrap'],
    inputs: { parts: 3, electronics: 2, scrap: 2 },
    recipeId: 'build_dynamo',
  },
  {
    id: 'bp_cooler',
    name: 'Yalıtımlı Erzak Dolabı (Ev Aleti)',
    category: 'appliance',
    summary: 'Ahşap kasa, sac levha ve soğutucu devreyle gıda bozulmasını durdurur, yemek doyuruculuğunu +%25 artırır.',
    strategicRole: 'Tüm Yemeklerde +%25 Doyuruculuk & Erzak Koruması',
    components: ['wood', 'scrap', 'electronics'],
    inputs: { wood: 3, scrap: 3, electronics: 2, cloth: 2 },
    recipeId: 'build_cooler',
  },
  {
    id: 'bp_air_purifier',
    name: 'Hava Filtresi & Buhar Apareyi (Ev Aleti)',
    category: 'appliance',
    summary: 'Kumaş filtre katmanları ve fan devresiyle kışın soba dumanı/astım krizlerini önler, hastalıkları hızla iyileştirir.',
    strategicRole: 'Astım/Solunum Koruması & Revirde Hızlı İyileşme',
    components: ['electronics', 'cloth', 'chemicals'],
    inputs: { electronics: 2, parts: 2, cloth: 3, chemicals: 1 },
    recipeId: 'build_airPurifier',
  },
  {
    id: 'bp_floodlight',
    name: 'Çevre Projektörü & Erken Uyarı Sireni (Ev Aleti)',
    category: 'appliance',
    summary: 'Yüksek güçlü projektör ve mekanik siren ile gece baskını olasılığını %-25 düşürür, savunmaya +3.0 güç katar.',
    strategicRole: '+3.0 Ev Savunması & %-25 Gece Baskın Riski',
    components: ['electronics', 'battery', 'scrap'],
    inputs: { electronics: 3, battery: 2, scrap: 2 },
    recipeId: 'build_floodlight',
  },
  {
    id: 'bp_sterile_kit',
    name: 'Steril Cerrahi Müdahale Kiti',
    category: 'medical_tech',
    summary: 'Saflaştırılmış kimyasal, temiz su ve sargı bezini birleştirerek tek kullanımda hem ağır yarayı hem enfeksiyonu iyileştirir.',
    strategicRole: 'Ağır Yara + Enfeksiyon Tek Hamlede Tedavi',
    components: ['chemicals', 'cleanWater', 'cloth'],
    inputs: { chemicals: 2, cleanWater: 1, cloth: 2 },
    recipeId: 'craft_sterileKit',
  },
  {
    id: 'bp_shock_trap',
    name: 'Elektro-Şok Tuzak Modülü',
    category: 'defense_mod',
    summary: 'Kapasitör ve pil devresiyle sığınak girişindeki tuzaklara yüksek voltaj verir; her modül savunmaya +2.0 ekler.',
    strategicRole: 'Depoda Bulundukça Gece Savunmasına +2.0 Güç',
    components: ['electronics', 'battery', 'scrap'],
    inputs: { electronics: 2, battery: 1, scrap: 2 },
    recipeId: 'craft_shockTrapMod',
  },
];

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  doctor: {
    id: 'doctor',
    name: 'Doktor / Hemşire',
    canonicalName: 'Dr. Elif Karaca',
    gender: 'Kadın',
    canonicalAge: 34,
    canonicalBackstory:
      'Şehir Hastanesi acil servis hekimi. Kuşatma başladığında son antibiyotik ve cerrahi çantasıyla eski mahalleye sığındı.',
    basePower: 4.5,
    baseBackpackSlots: 9,
    scavengeSpecialty: 'Tıbbi malzeme ve ilaç aramalarında +1 ekstra ganimet',
    strength: 'Revirde enfeksiyon ve yaraları hızla iyileştirir, antibiyotik/insülin verimini artırır',
    weakness: 'Şiddet ve hırsızlık sonrası ağır moral kaybı yaşar',
    carryBonus: 0,
    combatBonus: -0.3,
  },
  mechanic: {
    id: 'mechanic',
    name: 'Tamirci',
    canonicalName: 'Mert Ustaoğlu',
    gender: 'Erkek',
    canonicalAge: 41,
    canonicalBackstory:
      'Savaştan önce sanayi sitesinde ağır makine ve motor tamirhanesi işletiyordu; hurdadan çalışan cihaz üretmekte ustadır.',
    basePower: 7.5,
    baseBackpackSlots: 11,
    scavengeSpecialty: 'Hurda ve mekanik parça sökümünde +1 ekstra ganimet',
    strength: 'Atölyede +1 iş puanı üretir, ekipman onarımında parça tasarrufu sağlar',
    weakness: '—',
    carryBonus: 2,
    combatBonus: 0.8,
  },
  cook: {
    id: 'cook',
    name: 'Aşçı',
    canonicalName: 'Sevgi Demir',
    gender: 'Kadın',
    canonicalAge: 52,
    canonicalBackstory:
      'Mahalle aşevinin emektar ustası. Kıtlıkta bile eldeki son erzağı sıcak aşa dönüştürüp sığınaktakileri ayakta tutar.',
    basePower: 5.0,
    baseBackpackSlots: 9,
    scavengeSpecialty: 'Konserve ve gıda aramalarında bozulmamış erzak seçer (+1 gıda)',
    strength: 'Yemek yediğinde ekstra tokluk ve moral desteği sağlar, sebze bahçesini verimli işler',
    weakness: '—',
    carryBonus: 0,
    combatBonus: 0,
  },
  veteran: {
    id: 'veteran',
    name: 'Eski Asker',
    canonicalName: 'Tuna Bozkurt',
    gender: 'Erkek',
    canonicalAge: 44,
    canonicalBackstory:
      'Eski istihkâm çavuşu. Kuşatma öncesi gece vardiyasında köprülerin havaya uçurulduğunu gördü; savunma ve tahkimat uzmanıdır.',
    basePower: 9.0,
    baseBackpackSlots: 11,
    scavengeSpecialty: 'Mühimmat ve silah parçası aramalarında +%25 verim, yüksek çatışma gücü',
    strength: 'Çatışma ve gece nöbetinde +2.0 güç, tüfek ve tabancada yüksek isabet',
    weakness: 'Savaş travması nedeniyle ara sıra moral düşüşü yaşar',
    carryBonus: 2,
    combatBonus: 2.0,
  },
  engineer: {
    id: 'engineer',
    name: 'Mühendis / IT',
    canonicalName: 'Defne Yalçın',
    gender: 'Kadın',
    canonicalAge: 29,
    canonicalBackstory:
      'Trafo ve haberleşme sistemleri mühendisi. Elektrik şebekesi çökmeden hemen önce mahallenin son telsiz rölesini kurdu.',
    basePower: 4.0,
    baseBackpackSlots: 8,
    scavengeSpecialty: 'Elektronik devre, pil ve güç ünitesi sökümünde +1 ekstra parça',
    strength: 'Güneş paneli, dinamo, telsiz ve jeneratör verimini artırır; elektronik ve pili ×2 değerden satar',
    weakness: 'Fiziksel olarak zayıf (8 çanta slotu, düşük yakın dövüş gücü)',
    carryBonus: -1,
    combatBonus: -0.5,
  },
  merchant: {
    id: 'merchant',
    name: 'Esnaf',
    canonicalName: 'Kerem Çelik',
    gender: 'Erkek',
    canonicalAge: 46,
    canonicalBackstory:
      'Merkez çarşıda hırdavat ve tedarik dükkânı vardı; şehirdeki her kaçakçıyı, takas noktasını ve gizli zulayı tanır.',
    basePower: 5.5,
    baseBackpackSlots: 10,
    scavengeSpecialty: 'Kahve, sigara ve değerli takas mallarını zulalardan bulup çıkarır',
    strength: 'Kara borsa tüccarında ve fraksiyon diplomasisinde daha kârlı anlaşmalar yapar',
    weakness: '—',
    carryBonus: 1,
    combatBonus: 0.2,
  },
  athlete: {
    id: 'athlete',
    name: 'Sporcu',
    canonicalName: 'Burak Kaya',
    gender: 'Erkek',
    canonicalAge: 26,
    canonicalBackstory:
      'Eski dağcı ve arama-kurtarma gönüllüsü. İlk bombardımanda çöken apartman enkazından komşularını sırtında çıkardı.',
    basePower: 7.0,
    baseBackpackSlots: 14,
    scavengeSpecialty: 'En geniş çanta kapasitesi (14 slot) ve pusulardan hızlı sıyrılma',
    strength: 'Çanta kapasitesi 14 slot, keşifte pusulardan kolay sıyrılır',
    weakness: 'Günlük açlık artışı daha yüksektir',
    carryBonus: 5,
    combatBonus: 0.7,
  },
  journalist: {
    id: 'journalist',
    name: 'Gazeteci',
    canonicalName: 'Zeynep Aksoy',
    gender: 'Kadın',
    canonicalAge: 31,
    canonicalBackstory:
      'Kuşatma muhabiri ve yerel radyo yayıncısı. Kız kardeşi nehrin öbür yakasında kaldığından beri telsiz başından ayrılmıyor.',
    basePower: 5.0,
    baseBackpackSlots: 10,
    scavengeSpecialty: 'Bölge stoklarını ve aktif şehir olaylarını her sabah haritaya işler',
    strength: 'Her sabah tüm bölgelerin stoklarını ve aktif şehir olaylarını telsizle raporlar',
    weakness: 'Tehlikeli çatışma bölgelerinde risk almaya yatkındır',
    carryBonus: 1,
    combatBonus: -0.2,
  },
  student: {
    id: 'student',
    name: 'Öğrenci',
    canonicalName: 'İrem Sönmez',
    gender: 'Kadın',
    canonicalAge: 21,
    canonicalBackstory:
      'Üniversite kimya bölümü öğrencisi. Kampüs laboratuvarı vurulunca yalnızca sırt çantası ve not defteriyle sığınağa ulaştı.',
    basePower: 4.5,
    baseBackpackSlots: 9,
    scavengeSpecialty: 'Gece sessiz sızma (+%18) ve kimyasal/tohum aramalarında uzman',
    strength: 'Eylemlerden +25% XP kazanır ve gece harabelerde sessiz hareket eder',
    weakness: 'Deneyimsiz olduğu için ağır silahlı çatışmada zayıftır',
    carryBonus: 0,
    combatBonus: -0.4,
  },
  retiree: {
    id: 'retiree',
    name: 'Emekli',
    canonicalName: 'Hasan Erdem',
    gender: 'Erkek',
    canonicalAge: 66,
    canonicalBackstory:
      'Emekli ziraat öğretmeni. Yıllarca biriktirdiği tohum arşivi ve tecrübesiyle bodrumun bilge dayanağı oldu.',
    basePower: 3.5,
    baseBackpackSlots: 8,
    scavengeSpecialty: 'Sığınak içi morali korur, soba ve sebze bahçesi verimini artırır',
    strength: 'Varlığı sığınak moralini ve ilişkileri dengeler, sebze bahçesinde uzmandır',
    weakness: 'Soğuk havalarda hastalığa daha yatkındır ve ağır keşiflerde çabuk yorulur',
    carryBonus: -1,
    combatBonus: -0.6,
  },
};

export const TRAITS: Record<TraitId, TraitDef> = {
  brave: {
    id: 'brave',
    name: 'Cesur',
    kind: 'positive',
    description: 'Çatışma gücüne +1.0 ekler ve baskınlarda soğukkanlı kalır.',
    absent: 'Yaralıyken bile aramaya çıkar; kimse durduramaz.',
  },
  empathetic: {
    id: 'empathetic',
    name: 'Empatik',
    kind: 'positive',
    description: 'Yardım ve bağışlarda ekstra moral kazanır; sığınak içi bağları güçlendirir.',
    absent: 'Yiyecek azalınca payını en aç olana verir, kendisi aç yatar.',
  },
  silentStep: {
    id: 'silentStep',
    name: 'Sessiz Adım',
    kind: 'positive',
    description: 'Gece keşfinde fark edilme ve çatışma riskini azaltır.',
    absent: 'Kendi başına bir şey değiştirmez; verilen işi sessizce yapar.',
  },
  strongBack: {
    id: 'strongBack',
    name: 'Güçlü Sırt',
    kind: 'positive',
    description: 'Keşifte çanta envanter kapasitesine +2 slot ve +0.5 fiziksel güç ekler.',
    absent: 'Kendi başına bir şey değiştirmez; ağır işi her zamanki gibi üstlenir.',
  },
  resourceful: {
    id: 'resourceful',
    name: 'Pratik Zekâ',
    kind: 'positive',
    description: 'Harabelerde gözden kaçan ekstra malzeme ve tohum bulma şansı verir.',
    absent: 'Atölyedeyse hurdadan arada bir parça çıkarır.',
  },
  optimist: {
    id: 'optimist',
    name: 'İyimser',
    kind: 'positive',
    description: 'Karanlık günlerde grup arkadaşlarının moralini ve ilişki uyumunu korur.',
    absent: 'Akşamları herkesi toplar, moral verir.',
  },
  coward: {
    id: 'coward',
    name: 'Korkak',
    kind: 'negative',
    description: 'Çatışma gücü -0.8 düşer; tehlikeli gecelerde morali sarsılır.',
    absent: 'Gece tehlikeliyse aramaya çıkmaz, evde kalır.',
  },
  selfish: {
    id: 'selfish',
    name: 'Bencil',
    kind: 'negative',
    description: 'Kıtlıkta grup içi tartışma çıkarır ve morali diğerlerinden hızlı bozulur.',
    absent: 'Yiyecek azalınca gizlice fazladan yer; ötekilerin morali bozulur.',
  },
  cynic: {
    id: 'cynic',
    name: 'Kinik',
    kind: 'negative',
    description: 'İyi haberlere zor inanır; moral artışı daha yavaştır.',
    absent: 'Morali düşükse işi bırakır, bütün gün yatar.',
  },
  insomniac: {
    id: 'insomniac',
    name: 'Uykusuz',
    kind: 'negative',
    description: 'Gece uykusunda yorgunluğu daha az azalır.',
    absent: 'Kimse nöbette değilse geceyi kendiliğinden kapıda geçirir.',
  },
  asthma: {
    id: 'asthma',
    name: 'Astım',
    kind: 'negative',
    description: 'Soğuk kış gecelerinde solunum krizine daha kolay yakalanır (Hava Filtresi ile önlenir).',
    absent: 'İlaç kuralına göre davranır; soğukta ve ilaçsız hızla kötüleşir.',
  },
  diabetic: {
    id: 'diabetic',
    name: 'Diyabet Hastası',
    kind: 'negative',
    description: 'Düzenli insülin dozu gerektirir; insülin bulunamazsa diyabet krizi başlar.',
    absent: 'İnsülini kurala göre kendisi alır; insülin biterse kriz gelir.',
  },
  smoker: {
    id: 'smoker',
    name: 'Sigara Tiryakisi',
    kind: 'addiction',
    description: 'Günde 1 sigara tüketir; stokta yoksa morali düşer.',
    absent: 'Stokta sigara varsa kendisi içer; yoksa huzursuzlanır.',
  },
  coffeeAddict: {
    id: 'coffeeAddict',
    name: 'Kahve Bağımlısı',
    kind: 'addiction',
    description: 'Günde 1 kahve tüketir; yoksa yorgunluğu ve huzursuzluğu artar.',
    absent: 'Stokta kahve varsa kendisi içer; yoksa yorgunluğu artar.',
  },
};

/**
 * Oyuncu yokken (turn/absent.ts). Olasılık: baseChance + perDay × (yokluk günü − 1), en çok maxChance.
 * - shortFoodDays: depodaki yiyecek bu kadar günden azsa "kıtlık" sayılır (bencil/empatik devreye girer).
 * - hurtHealth: sağlık bunun altındaysa yaralı sayılır (cesur olmayan dışarı çıkmaz).
 * - cowardThreat: gece tehdidi bu seviye ve üstündeyse korkak çıkmaz.
 * - cynicMorale: moral bunun altındaysa kinik işi bırakır.
 */
export const ABSENCE = {
  baseChance: 0.35,
  perDay: 0.15,
  maxChance: 0.9,
  shortFoodDays: 2,
  hurtHealth: 45,
  cowardThreat: 3,
  cynicMorale: 35,
  selfishMeal: 18,
  selfishMorale: 3,
  empathyHunger: 55,
  empathyShare: 12,
  optimistMorale: 2,
  resourcefulShare: 0.5,
} as const;

/** Yiyeceklerin depodan alınma sırası (önce bozulacak olan). */
export const FOOD_PRIORITY = ['vegetables', 'rawFood', 'meal', 'canned'] as const satisfies readonly ItemId[];

export const SPECIAL_CONDITION_LABELS: Record<SpecialCondition, string> = {
  none: 'Normal',
  infection: 'Ağır Enfeksiyon (Antibiyotik / Steril Kit Gerekli)',
  diabeticCrisis: 'Diyabet Krizi (İnsülin Gerekli)',
  hypothermia: 'Hipotermi (Sıcak Oda Gerekli)',
  frostbite: 'Donma (Bandaj ya da Sıcak Oda)',
  trauma: 'Psikolojik Travma (Ağrı Kesici & Dinlenme)',
};

export const INITIAL_FACTIONS: Record<FactionId, FactionStanding> = {
  trader: {
    id: 'trader',
    name: 'Kara Borsa Loncası',
    description: 'Kemer altındaki kaçakçılar. İtibar yükseldikçe nadir elektronik, silah parçası ve yakıt indirimleri sunarlar.',
    reputation: 10,
  },
  church: {
    id: 'church',
    name: 'Aziz Nikola Cemaati',
    description: 'Mahzende sığınan aileler ve gönüllü hekimler. Yardımlaşma karşılığında tohum, sargı ve moral desteği verirler.',
    reputation: 15,
  },
  gang: {
    id: 'gang',
    name: 'Demir Köprü Çetesi',
    description: 'AVM ve sanayi hattını tutan silahlı grup. Haraç veya silah ticaretiyle çatışmasız geçiş izni satarlar.',
    reputation: -15,
  },
  military: {
    id: 'military',
    name: 'Kuzey Garnizon Birliği',
    description: 'Kontrol noktasını ve yardım konvoylarını denetleyen askerî birlik. İstihbarat paylaşımıyla köprü geçiş izni verir.',
    reputation: 0,
  },
};

export const LOCATIONS: Record<LocationId, LocationDef> = {
  apartment: {
    id: 'apartment',
    name: 'Terk Edilmiş Apartman',
    description: 'Pencereleri kırık dört katlı bina. Dolaplarda kışlık giysi, mutfak bıçakları ve ecza dolaplarında ağrı kesici kalmış olabilir; molozların arkasındaki odalar için kürek işe yarar.',
    risk: 0.12,
    hostility: 'safe',
    district: 'oldQuarter',
    recommendedTool: 'shovel',
    stock: { wood: 14, cloth: 10, scrap: 8, canned: 5, dirtyWater: 6, plasticTank: 1, seeds: 2, knife: 2, warmCoat: 1, motoJacket: 1, bandage: 2, painkillers: 1, battery: 2, coffee: 2 },
  },
  school: {
    id: 'school',
    name: 'Yıkık Okul',
    description: 'Kimya laboratuvarı, kilitli revir dolapları, kantin deposu, çatıdaki su deposu ve bodrumdaki tohum arşivi. Hademe odasında bahçe küreği olabilir.',
    risk: 0.16,
    hostility: 'safe',
    district: 'oldQuarter',
    recommendedTool: 'lockpick',
    stock: { wood: 8, cloth: 6, chemicals: 6, bandage: 4, coffee: 3, battery: 4, seeds: 5, painkillers: 2, dirtyWater: 4, plasticTank: 1, shovel: 1, canned: 3 },
  },
  elderly: {
    id: 'elderly',
    name: 'Yaşlı Çiftin Evi',
    description: 'Bodrumda kışlık erzak, ıhlamur ve adaçayı, insülin ve kolonya olan savunmasız iki yaşlı. Almak kolay, vicdan yükü ağır.',
    risk: 0.1,
    hostility: 'vulnerable',
    district: 'deadEnd',
    controllingFaction: 'church',
    stock: { canned: 6, vegetables: 4, meds: 5, insulin: 3, bandage: 4, wood: 6, coffee: 3, warmCoat: 1, seeds: 2, rawFood: 3, painkillers: 2, alcohol: 1 },
  },
  supermarket: {
    id: 'supermarket',
    name: 'Yağmalanmış Süpermarket',
    description: 'Karanlık depolarda hâlâ gıda, tohum, temizlik ürünleri, bitki çayları ve kolonya var. El feneri aramayı hızlandırır.',
    risk: 0.28,
    hostility: 'cautious',
    district: 'centralBlvd',
    recommendedTool: 'flashlight',
    controllingFaction: 'trader',
    stock: { canned: 10, rawFood: 9, cleanWater: 6, cigarettes: 6, coffee: 6, seeds: 4, powerbank: 2, battery: 3, flashlight: 1, chemicals: 3, meds: 3, alcohol: 2 },
  },
  hospital: {
    id: 'hospital',
    name: 'Şehir Hastanesi',
    description: 'Yıkık Köprü’nün öte yakasında. Antibiyotik, insülin ve sargı bezleri var; ancak koridorlar tehlikeli.',
    risk: 0.34,
    hostility: 'cautious',
    district: 'riverbank',
    acrossBridge: true,
    recommendedTool: 'lockpick',
    controllingFaction: 'church',
    stock: { antibiotics: 6, insulin: 5, painkillers: 7, bandage: 10, chemicals: 8, cleanWater: 5, alcohol: 3, cloth: 4, sterileKit: 2 },
  },
  factory: {
    id: 'factory',
    name: 'Eski Fabrika',
    description: 'Nehrin doğusundaki ağır sanayi bölgesi. Hurda, mekanik parça, yakıt, silah parçası ve soğutma havuzlarında su bulunur.',
    risk: 0.32,
    hostility: 'hostile',
    district: 'industrial',
    acrossBridge: true,
    recommendedTool: 'crowbar',
    controllingFaction: 'gang',
    stock: { scrap: 16, parts: 12, fuel: 6, weaponParts: 4, electronics: 5, crowbar: 2, shovel: 2, barbedWire: 3, motoJacket: 2, charcoal: 4, wood: 4, dirtyWater: 4, chemicals: 3, plasticTank: 1 },
  },
  mall: {
    id: 'mall',
    name: 'Merkez AVM',
    description: 'Köprünün öte yakasındaki elektronik mağazaları, giyim reyonları ve bir av-kamp mağazası. Çete devriyeleri nöbet tutuyor.',
    risk: 0.42,
    hostility: 'hostile',
    district: 'marketSq',
    acrossBridge: true,
    recommendedTool: 'flashlight',
    controllingFaction: 'gang',
    stock: { electronics: 10, battery: 8, powerbank: 4, cigarettes: 7, coffee: 6, canned: 5, nightScope: 1, warmCoat: 2, motoJacket: 1, cloth: 4, flashlight: 2, tacticalPack: 1, shells: 3, gunpowder: 2 },
  },
  checkpoint: {
    id: 'checkpoint',
    name: 'Askeri Kontrol Noktası',
    description: 'Kuzey cephe hattında terk edilmiş zırhlı araçlar. Tüfek, tabanca, mermi, çelik yelek ve patlayıcı için en riskli nokta.',
    risk: 0.6,
    hostility: 'hostile',
    district: 'northFront',
    acrossBridge: true,
    recommendedTool: 'crowbar',
    controllingFaction: 'military',
    stock: { ammo: 16, pistol: 3, rifle: 2, armorVest: 2, weaponParts: 5, canned: 8, antibiotics: 3, fuel: 4, shells: 6, shotgun: 1, riotGear: 1, nightScope: 1, breachCharge: 1, bandage: 3 },
  },
  hardware: {
    id: 'hardware',
    name: 'Hırdavatçı Dükkânı',
    description: 'Kepengi yarı inik mahalle nalburu. Raflarda vida, menteşe, el feneri, pil, dikenli tel rulosu ve plastik su bidonları; kepengi maymuncukla açmak gürültüsüzdür.',
    risk: 0.18,
    hostility: 'safe',
    district: 'oldQuarter',
    recommendedTool: 'lockpick',
    stock: { parts: 10, scrap: 6, chemicals: 4, crowbar: 2, shovel: 2, flashlight: 2, battery: 5, barbedWire: 4, plasticTank: 3, cloth: 3, electronics: 3 },
  },
  bakery: {
    id: 'bakery',
    name: 'Mahalle Fırını',
    description: 'Fırın Sokak’taki taş fırın. Depoda un çuvalları ve fırın odunu, ocağın yanında torba torba kömür. Çöken tavanın altı kürekle açılır.',
    risk: 0.14,
    hostility: 'safe',
    district: 'oldQuarter',
    recommendedTool: 'shovel',
    stock: { rawFood: 10, wood: 10, charcoal: 5, canned: 2, dirtyWater: 3, cloth: 2, seeds: 1, coffee: 1 },
  },
  pharmacy: {
    id: 'pharmacy',
    name: 'Köşe Eczanesi',
    description: 'Bulvarın köşesindeki eczane. Vitrin yağmalanmış ama arkadaki kilitli dolaplarda sargı bezi, ağrı kesici, insülin, bitki çayları ve kolonya kalmış olabilir. Kaçakçılar kapısını gözlüyor.',
    risk: 0.26,
    hostility: 'cautious',
    district: 'centralBlvd',
    recommendedTool: 'lockpick',
    controllingFaction: 'trader',
    stock: { bandage: 8, painkillers: 6, meds: 6, insulin: 4, alcohol: 4, antibiotics: 2, sterileKit: 1, cleanWater: 2 },
  },
  gasStation: {
    id: 'gasStation',
    name: 'Akaryakıt İstasyonu',
    description: 'Rıhtım yolundaki benzinlik. Tanklarda biraz yakıt, market reyonunda sigara, konserve ve pil, yağ deposunda antifriz. Karanlık market için el feneri gerekir.',
    risk: 0.3,
    hostility: 'cautious',
    district: 'centralBlvd',
    recommendedTool: 'flashlight',
    controllingFaction: 'trader',
    stock: { fuel: 8, cigarettes: 8, canned: 4, coffee: 4, battery: 4, chemicals: 3, cleanWater: 4, scrap: 4, powerbank: 1 },
  },
  railyard: {
    id: 'railyard',
    name: 'Tren Garı Deposu',
    description: 'İstasyonun yük deposu ve devrilmiş vagonlar. Kömür vagonu, travers odunu, konserve yüklü kasalar. Silahlı kaçaklar vagonlarda yaşıyor, tehlikeli.',
    risk: 0.46,
    hostility: 'hostile',
    district: 'oldQuarter',
    recommendedTool: 'crowbar',
    stock: { charcoal: 8, wood: 12, scrap: 12, parts: 6, canned: 6, fuel: 3, cloth: 4, weaponParts: 2, dirtyWater: 4 },
  },
  policeStation: {
    id: 'policeStation',
    name: 'Terk Edilmiş Karakol',
    description: 'Çetenin ele geçirdiği eski karakol. Cephanelikte mermi, tabanca, pompalı tüfek, çelik yelek ve çevik kuvvet teçhizatı kalmış; nöbetçiler var, çok tehlikeli.',
    risk: 0.55,
    hostility: 'hostile',
    district: 'marketSq',
    acrossBridge: true,
    recommendedTool: 'crowbar',
    controllingFaction: 'gang',
    stock: { ammo: 10, pistol: 2, shotgun: 1, shells: 4, armorVest: 3, riotGear: 2, bandage: 3, flashlight: 2, canned: 3, cigarettes: 3 },
  },
};

export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];

export const DISTRICTS: Record<DistrictId, DistrictDef> = {
  oldQuarter: {
    id: 'oldQuarter',
    name: 'Eski Mahalle',
    description: 'Sığınağın bulunduğu dar sokaklı mahalle. Bağımsız sivillerin direnişi ayakta tutuyor.',
    home: true,
    initialController: null,
    initialHold: 50,
  },
  deadEnd: {
    id: 'deadEnd',
    name: 'Çıkmaz Sokak',
    description: 'Cemaatin gözettiği sessiz arka sokaklar.',
    initialController: 'church',
    initialHold: 55,
  },
  centralBlvd: {
    id: 'centralBlvd',
    name: 'Merkez Bulvar',
    description: 'Kaçakçıların tuttuğu geniş bulvar. Keskin nişancılar burayı sever.',
    initialController: 'trader',
    initialHold: 50,
  },
  riverbank: {
    id: 'riverbank',
    name: 'Nehir Kıyısı',
    description: 'Hastanenin çevresi. Cemaat gönüllüleri koridorları korumaya çalışıyor.',
    initialController: 'church',
    initialHold: 55,
  },
  marketSq: {
    id: 'marketSq',
    name: 'Ticaret Meydanı',
    description: 'Çetenin doğu yakasındaki karargâhı. Devriyeler her köşede.',
    initialController: 'gang',
    initialHold: 65,
  },
  industrial: {
    id: 'industrial',
    name: 'Sanayi Bölgesi',
    description: 'Fabrikalar ve depolar; çetenin silah atölyeleri.',
    initialController: 'gang',
    initialHold: 70,
  },
  northFront: {
    id: 'northFront',
    name: 'Kuzey Cephe Hattı',
    description: 'Garnizonun kontrol noktaları ve mayınlı geçitler.',
    initialController: 'military',
    initialHold: 80,
  },
};

export const DISTRICT_IDS = Object.keys(DISTRICTS) as DistrictId[];

export const HOME_DISTRICT: DistrictId = 'oldQuarter';

/** Mahalleler arası yollar. Sığınaktan bir bölgeye en kısa yol bu ağ üzerinden bulunur. */
export const ROUTES: RouteDef[] = [
  { a: 'oldQuarter', b: 'deadEnd', name: 'Arka sokaklar', danger: 0.03 },
  { a: 'oldQuarter', b: 'centralBlvd', name: 'Bulvar geçidi', danger: 0.06, boulevard: true },
  { a: 'centralBlvd', b: 'riverbank', name: 'Yıkık Köprü (kuzey ayağı)', danger: 0.07, bridge: true },
  { a: 'centralBlvd', b: 'marketSq', name: 'Demir Köprü', danger: 0.08, bridge: true, boulevard: true },
  { a: 'riverbank', b: 'marketSq', name: 'Rıhtım yolu', danger: 0.05 },
  { a: 'riverbank', b: 'northFront', name: 'Mayınlı set', danger: 0.1 },
  { a: 'marketSq', b: 'industrial', name: 'Fabrika caddesi', danger: 0.06 },
  { a: 'marketSq', b: 'northFront', name: 'Barikat hattı', danger: 0.09 },
];

/** Harita, yol ve bölge kontrolü ayarları. */
export const TERRITORY = {
  /** Her ek durak için yorgunluk (ilk durak serbest). */
  fatiguePerExtraHop: 4,
  winterFatiguePerHop: 2,
  winterDangerPerHop: 0.01,
  /** Düşman bölgeden geçmenin ek riski. */
  hostileTransitDanger: 0.05,
  maxRouteDanger: 0.5,
  friendlyRep: 25,
  hostileRep: -20,
  /** Bilinmeyen bölgeye ilk gidiş riski çarpanı. */
  unscoutedRisk: 1.2,
  hostileRisk: 1.3,
  friendlyRisk: 0.5,
  contestedHold: 35,
  contestedRisk: 1.15,
  holdRegen: 1,
  maxHold: 80,
  pushChance: 0.28,
  pushStartDay: 4,
  pushDamage: [10, 22] as const,
  captureHold: 30,
  /** Fraksiyonların saldırganlık ağırlığı (0 = asla saldırmaz). */
  aggression: { gang: 3, military: 2, trader: 1, church: 0 } as Record<FactionId, number>,
  aggressiveRepLoss: 3,
  aggressiveHoldLoss: 5,
  supportHoldGain: 8,
  homeRaid: { hostile: 0.06, gang: 0.03, friendly: -0.05 },
} as const;

/** Gece görev türleri, ikili çıkış, iz ve yol olayları ayarları. */
export const NIGHT_MISSIONS = {
  /** Yolda silahsız giden: dönüş yolunda daha sık yakalanır, yakalanınca daha ağır yaralanır. */
  unarmed: { roadMult: 1.6, dmgMult: 1.4, woundChance: 0.4 },
  scout: {
    /** Karşılaşma riski çarpanı (sessiz gözetleme). */
    riskMult: 0.45,
    fatigue: 16,
    /** Gözcü notlarının geçerli olduğu gün sayısı. */
    intelDays: 3,
    dilemmaChance: 0.15,
    /** Komşu, duyulmuş bir mahalleyi uzaktan haritaya işleme olasılığı. */
    peekChance: 0.6,
    routeDangerMult: 0.7,
    xp: 6,
  },
  /** Gözcü notları varken yapılan arama. */
  intel: { riskMult: 0.7, capBonus: 1 },
  support: {
    /** Cephede karşılaşma riski en az bu kadardır. */
    minRisk: 0.32,
    riskMult: 1.2,
    fatigue: 26,
    hold: 12,
    defenderRep: 6,
    attackerRep: 8,
    rewardChance: 0.55,
    xp: 10,
  },
  patrol: {
    /** Bölge hakimiyet devriyesi: mahallede sığınak nüfuzunu artırır, sokak güvenliğini sağlar. */
    riskMult: 0.85,
    fatigue: 18,
    influenceGain: 3,
    holdGain: 4,
    lootShare: 0.55,
    xp: 8,
  },
  /** Aynı mekâna birlikte giden ekip. */
  pair: { riskMult: 0.8, escapeBonus: 0.1, powerPerPartner: 0.6, maxPowerBonus: 1.2 },
  trail: {
    aggressive: 0.3,
    /** Bu kadar ve fazla yük taşıyınca iz olasılığı artar. */
    heavyAt: 5,
    heavy: 0.15,
    cautious: 0.08,
    /** Dönüş yolunda takip edilmek. */
    followed: 0.35,
    /** Her iz bu gecenin baskın olasılığına eklenir. */
    raidPerTrail: 0.12,
    maxRaid: 0.65,
  },
  road: { base: 0.1, perHop: 0.05 },
} as const;

/** Yapı yükseltmeleri: 2. seviye malzemeyle, 3. seviye ayrıca şemayla. */
export const STRUCTURE_UPGRADES: Partial<Record<StructureId, StructureUpgradeLevel[]>> = {
  workbench: [
    { level: 2, name: 'Mengeneli tezgâh', effect: 'Atölyedeki iş puanı +%25.', cost: { scrap: 4, parts: 2 } },
    {
      level: 3,
      name: 'Makine atölyesi',
      effect: 'Atölyedeki iş puanı +%50.',
      cost: { parts: 3, electronics: 2 },
      blueprint: 'bp_machineShop',
    },
  ],
  heater: [
    { level: 2, name: 'Döküm gövde', effect: 'Her yakıt odayı 0.75°C daha çok ısıtır, bir gecede 1 odun fazla yakabilir.', cost: { scrap: 5, parts: 1 } },
    {
      level: 3,
      name: 'Isı borulu soba',
      effect: 'Her yakıt odayı 1.5°C daha çok ısıtır, bir gecede 2 odun fazla yakabilir.',
      cost: { scrap: 4, parts: 2 },
      blueprint: 'bp_castStove',
    },
  ],
  stove: [
    { level: 2, name: 'Çift gözlü ocak', effect: 'Sıcak yemek tarifi 1 porsiyon fazla verir.', cost: { scrap: 3, wood: 2 } },
    {
      level: 3,
      name: 'Sahra mutfağı',
      effect: 'Sıcak yemek tarifi 2 porsiyon fazla verir.',
      cost: { scrap: 3, parts: 2 },
      blueprint: 'bp_fieldKitchen',
    },
  ],
  waterFilter: [
    { level: 2, name: 'Kum ve kömür katmanı', effect: 'Filtre her gece 1 ham suyu kendiliğinden arıtır.', cost: { cloth: 3, chemicals: 1 } },
    {
      level: 3,
      name: 'Basınçlı arıtma',
      effect: 'Filtre her gece 2 ham suyu kendiliğinden arıtır.',
      cost: { chemicals: 2, parts: 2 },
      blueprint: 'bp_waterWorks',
    },
  ],
  steelDoor: [
    { level: 2, name: 'Takviyeli kasa', effect: 'Giriş dayanıklılığı 4 → 7.', cost: { scrap: 5, parts: 2 } },
    {
      level: 3,
      name: 'Kasa kapısı',
      effect: 'Giriş dayanıklılığı 7 → 10; patlayıcı etkisi yarıya iner.',
      cost: { scrap: 4, parts: 3, electronics: 1 },
      blueprint: 'bp_vaultDoor',
    },
  ],
  hiddenStash: [
    { level: 2, name: 'Çift bölme', effect: 'Her yığının %35’i bulunamaz (önce %20).', cost: { wood: 3, scrap: 2 } },
    {
      level: 3,
      name: 'Sahte duvar',
      effect: 'Her yığının %50’si bulunamaz.',
      cost: { wood: 2, scrap: 3, cloth: 2 },
      blueprint: 'bp_falseWall',
    },
  ],
  rainCollector: [
    {
      level: 2,
      name: 'Geniş huni',
      effect: 'Yağmurda toplayıcı başına 1 su fazla; kapalı havada daha sık su gelir.',
      cost: { cloth: 2, scrap: 2 },
    },
    {
      level: 3,
      name: 'Çiy tuzağı',
      effect: 'Kuru gecelerde de toplayıcı başına 1 su yoğuşur.',
      cost: { scrap: 3, parts: 1, cloth: 2 },
      blueprint: 'bp_dewTrap',
    },
  ],
};

export const BLUEPRINTS: Record<BlueprintId, BlueprintDef> = {
  bp_vaultDoor: {
    id: 'bp_vaultDoor',
    name: 'Banka kasa kapısı çizimi',
    description: 'Sürgülü pimleri ve menteşe yuvalarıyla bir kasa dairesi kapısının teknik çizimi.',
    unlocks: 'steelDoor',
    foundAt: ['mall', 'checkpoint'],
  },
  bp_falseWall: {
    id: 'bp_falseWall',
    name: 'Sahte duvar krokisi',
    description: 'Savaş zamanı bir apartman sakininin çizdiği, sıvayla gizlenen çift duvar planı.',
    unlocks: 'hiddenStash',
    foundAt: ['apartment', 'elderly'],
  },
  bp_machineShop: {
    id: 'bp_machineShop',
    name: 'Makine atölyesi şeması',
    description: 'Fabrikanın bakım ustasının yağlı defteri: tezgâha takılacak dişli düzenekleri.',
    unlocks: 'workbench',
    foundAt: ['factory', 'mall'],
  },
  bp_castStove: {
    id: 'bp_castStove',
    name: 'Döküm soba çizimi',
    description: 'Isı borularıyla dumanın sıcaklığını odaya geri veren eski bir dökümhane çizimi.',
    unlocks: 'heater',
    foundAt: ['factory', 'apartment'],
  },
  bp_fieldKitchen: {
    id: 'bp_fieldKitchen',
    name: 'Sahra mutfağı kılavuzu',
    description: 'Garnizonun az odunla çok kişiyi doyurma talimatnamesi.',
    unlocks: 'stove',
    foundAt: ['checkpoint', 'supermarket'],
  },
  bp_waterWorks: {
    id: 'bp_waterWorks',
    name: 'Belediye su arıtma planı',
    description: 'Basınçlı filtre katmanlarını gösteren, mühürlü bir belediye planı.',
    unlocks: 'waterFilter',
    foundAt: ['hospital', 'school'],
  },
  bp_dewTrap: {
    id: 'bp_dewTrap',
    name: 'Çiy tuzağı notları',
    description: 'Bir öğretmenin çocuklar için çizdiği, geceleri havadan su toplayan düzenek.',
    unlocks: 'rainCollector',
    foundAt: ['school', 'elderly'],
  },
};

export const BLUEPRINT_IDS = Object.keys(BLUEPRINTS) as BlueprintId[];

/** Şema bulma olasılığı (mekânda bulunmamış şema varsa). */
export const BLUEPRINT_FIND = { search: 0.07, scout: 0.22 } as const;

export const WOUND_LABELS: Record<0 | 1 | 2, string> = {
  0: 'Sağlam',
  1: 'Hafif yaralı',
  2: 'Ağır yaralı',
};

export const ILLNESS_LABELS: Record<0 | 1 | 2, string> = {
  0: 'Sağlıklı',
  1: 'Hasta',
  2: 'Ağır hasta',
};

export const ABUNDANCE_LABELS: Record<Abundance, string> = {
  rich: 'Bol',
  medium: 'Orta',
  scarce: 'Az',
  empty: 'Tükenmiş',
};

export const HOSTILITY_NAMES: Record<Hostility, string> = {
  safe: 'Terk edilmiş',
  vulnerable: 'Savunmasız sakinler',
  cautious: 'Diğer hayatta kalanlar',
  hostile: 'Silahlı çete / tehlike',
};

export const STANCE_LABELS: Record<'cautious' | 'aggressive', string> = {
  cautious: 'Temkinli',
  aggressive: 'Agresif',
};

export const CHARACTER_NAMES = Object.values(ARCHETYPES).map((a) => a.canonicalName);

export const BACKSTORIES = Object.values(ARCHETYPES).map((a) => a.canonicalBackstory);

/**
 * Gece baskını denge sayıları. Çözümleme src/rules/raid.ts; değiştirince `npm run sim` ile bak.
 */
export const RAID = {
  /** Kapı seviyesine göre giriş dayanıklılığı (0 = çelik kapı yok, ahşap kapı). */
  doorByLevel: [1.5, 4, 7, 10],
  barricadePerLevel: 2.5,
  /** Kasa kapısında patlayıcının etkisi. */
  vaultChargeMult: 0.5,
  breach: { base: 0.6, crowbar: 2, shovel: 1, lockpick: 1.5, charge: 6, molotov: 1.5 },
  /** Kapı aşılamazsa: açık kalan her puan saldırı gücünden bu kadar düşer; bu farkın üstündeyse geri çekilirler. */
  breachShortfallPenalty: 0.45,
  breachGiveUp: 6,
  detect: { base: 0.12, perGuard: 0.14, perAlarm: 0.16, floodlight: 0.12, perNoise: 0.05, scope: 0.12, silentStep: 0.08 },
  /** Fark edilmeden girilirse uyuyanların katkısı; fark edilirse. */
  sleeperShare: { surprised: 0.4, alerted: 0.8 },
  surpriseBonus: 1.1,
  /** Tuzaklar. */
  bearTrap: { chance: 0.55, damage: [12, 20] as const, power: 1.4 },
  barbedWire: { power: 0.7, damage: [3, 7] as const, max: 4 },
  shock: { chance: 0.6, power: 1.8 },
  molotov: { attack: 1.4, defense: 1.8 },
  floodlightPower: 3,
  alarmPower: 1.5,
  /** Kazanma olasılığı: a^k / (a^k + d^k). */
  sharpness: 1.8,
  winClamp: [0.04, 0.96] as const,
  injury: { winner: 0.18, loser: 0.42, damage: [6, 16] as const },
  /** Başarıda her yığının en fazla bu kadarı alınır; zula payı bunun dışında kalır. */
  maxStackShare: 0.4,
  hiddenShare: [0, 0.2, 0.35, 0.5],
  /** Soyulan sığınağa tanınan koruma (gün). */
  shieldDays: 2,
  /** Baskın gecesi yorgunluğu. */
  fatigue: 26,
  scoutFatigue: 16,
  /** Gözetlenen sığınağın savunması bu kadar gün görünür. */
  intelDays: 3,
  /** Kin: tanınan baskın, tanınmayan; günlük sönme. */
  grudge: { identified: 45, anonymous: 15, decay: 4, retaliate: 50 },
  /** Kin yüksekse ev baskını olasılığına eklenen. */
  retaliationChance: 0.18,
  /** Sivil sığınağı soymanın ahlak bedeli. */
  moral: { tier1: -3, tier2: -2, tier3: -1 },
  /** Bot sığınaklar her gece stoğa bunu ekler (kademe başına). */
  restock: 0.35,
  /** Bot sığınaklar arası gece baskını olasılığı: taban + gece tehdidi seviyesi başına; yağmacı payı. */
  rivalWar: { base: 0.08, perThreat: 0.04, npcShare: 0.6 },
} as const;

/** Taşınamayan ya da yağmada dokunulmayan eşyalar (kuşanılmış silah/zırh ayrıca korunur). */
export const RAID_UNSTEALABLE: ItemId[] = ['dirtyWater'];

type RivalTemplate = Omit<RivalShelter, 'shieldUntil' | 'grudge' | 'knowsYou' | 'lastRaidedDay' | 'intelUntil'>;

/** Şehirdeki bot sığınaklar. Çok oyunculuda bunların yerini gerçek oyuncuların anlık görüntüleri alır. */
export const RIVAL_SHELTERS: RivalTemplate[] = [
  {
    id: 'rv_bakery',
    name: 'Fırıncının Bodrumu',
    leader: 'Nermin',
    district: 'deadEnd',
    blurb: 'Bir fırıncı ailesi ve komşuları. Unları, suları var; silahları yok denecek kadar az.',
    tier: 1,
    crew: 3,
    stash: { canned: 5, rawFood: 6, cleanWater: 6, wood: 6, cloth: 3, bandage: 2, coffee: 2, seeds: 3 },
    defense: { steelDoor: 0, barricade: 1, trapAlarm: 0, floodlight: false, hiddenStash: 1, bearTrap: 0, barbedWire: 1, molotov: 0, arms: ['knife'], armor: 0 },
  },
  {
    id: 'rv_depot',
    name: 'Demiryolu Deposu',
    leader: 'Kemal Usta',
    district: 'centralBlvd',
    blurb: 'Makinistlerin tuttuğu vagon deposu. Parça ve yakıt dolu; kapıları kaynaklı.',
    tier: 2,
    crew: 4,
    stash: { scrap: 10, parts: 6, fuel: 4, electronics: 3, canned: 4, cleanWater: 4, battery: 2, ammo: 4, shells: 3 },
    defense: { steelDoor: 2, barricade: 1, trapAlarm: 1, floodlight: false, hiddenStash: 1, bearTrap: 1, barbedWire: 2, molotov: 2, arms: ['shotgun', 'machete', 'knife'], armor: 1 },
  },
  {
    id: 'rv_clinic',
    name: 'Mahalle Kliniği',
    leader: 'Dr. Selim',
    district: 'riverbank',
    blurb: 'Gönüllü hemşirelerin tuttuğu klinik. İlaç dolu ama yaralıları da besliyorlar.',
    tier: 1,
    crew: 3,
    stash: { meds: 4, antibiotics: 2, bandage: 6, painkillers: 3, chemicals: 4, cleanWater: 5, canned: 3 },
    defense: { steelDoor: 1, barricade: 1, trapAlarm: 1, floodlight: false, hiddenStash: 2, bearTrap: 0, barbedWire: 0, molotov: 0, arms: ['crossbow', 'knife'], armor: 0 },
  },
  {
    id: 'rv_precinct',
    name: 'Eski Karakol',
    leader: 'Komiser Ayten',
    district: 'northFront',
    blurb: 'Dağılan polis biriminin artıkları. Silah dolabı dolu, projektörleri hiç sönmüyor.',
    tier: 3,
    crew: 5,
    stash: { ammo: 12, pistol: 1, rifle: 1, armorVest: 1, canned: 8, cleanWater: 6, fuel: 3, weaponParts: 2, antibiotics: 2 },
    defense: { steelDoor: 3, barricade: 2, trapAlarm: 2, floodlight: true, hiddenStash: 1, bearTrap: 2, barbedWire: 3, molotov: 3, arms: ['rifle', 'pistol', 'shotgun', 'pistol', 'machete'], armor: 3 },
  },
];

/**
 * Uyku yerleri: yatak > çekyat > masa başı > yer. Gece uyuyan herkes en iyi boş yere yerleşir;
 * önce yaralı, hasta ve en yorgun olanlar. recovery: yorgunluk düşüşü, health: sağlık artışı.
 */
export const SLEEP = {
  spots: {
    bed: { name: 'Yatak', recovery: 32, health: 5 },
    sofa: { name: 'Çekyat', recovery: 22, health: 3 },
    table: { name: 'Masa başı', recovery: 14, health: 1 },
    floor: { name: 'Yer', recovery: 9, health: 0 },
  },
  /** Bir masa kaç kişiye yer verir. */
  tableSeats: 2,
  /** Soğuk odada (soğuk ve altı) yerde yatan daha az dinlenir. */
  coldFloorPenalty: 5,
  /** Uykusuz (insomniac) ve emekli düzeltmeleri. */
  insomniac: -8,
  retiree: 4,
  /** Fark edilen ya da kapıyı aşan baskın uyuyanları kaldırır: dinlenmenin bir kısmı gider. */
  raidWake: 10,
  /** Gündüz dinlenme: yatakta ve çekyatta uzanan daha çok toparlanır. */
  dayRest: {
    bed: { fatigue: 18, health: 4 },
    sofa: { fatigue: 16, health: 3 },
    table: { fatigue: 11, health: 2 },
    floor: { fatigue: 10, health: 1 },
  },
} as const;

/**
 * Elektrik: üretim (panel, jeneratör, dinamo) ancak akülerde birikir. Birim Ah (12 V araç aküsü).
 * Güneş paneli havaya bağlıdır; kar panelleri örter.
 */
export const POWER = {
  /** Bir akü grubunun tuttuğu enerji. */
  batteryCapacity: 50,
  solarPerPanel: 14,
  solarWeather: { dry: 1, overcast: 0.55, rain: 0.35, frost: 0.85, snow: 0.2 } as Record<'dry' | 'overcast' | 'rain' | 'frost' | 'snow', number>,
  generator: 28,
  dynamo: 10,
  /** Elle aküye bağlanan powerbank, akü kritik düşünce. */
  powerbankAuto: 8,
  /** Cihazların günlük (gecelik) elektrik tüketimi (Ah). */
  costs: {
    nightLights: 2,
    trapAlarm: 5,
    floodlight: 5,
    airPurifier: 3,
    cooler: 4,
    radio: 6,
  },
  /** Gece iç aydınlatma kapalıyken veya akü bittiğinde karanlık moral kaybı. */
  darknessMoraleLoss: 4,
} as const;

/** Avlu bahçesi: ayaz ve karda verim çarpanı. */
/**
 * Avlu bahçesi. Günlük hasat = min(maxDaily, bahçıvan + bahçe sayısı) + ustalık; ayazda/karda coldYield.
 * Hedef (çevrimiçi plan, Aşama 2): bahçesine bakan sığınak yiyeceğinin önemli bir kısmını kendisi üretsin.
 */
export const GARDEN = {
  coldYield: 0.65,
  maxDaily: 5,
} as const;
