// İkilemler ve geri dönen sonuçlar.
// Keşifte ya da sığınağın kapısında karşılaşılan sahneler; bazı kararlar
// hafızaya yazılır ve günler sonra yeni bir sahne olarak kapıya geri gelir.
// Metinlerde {char}, kararı veren ya da sahneyi yaşayan kişinin adıdır.
import type { DilemmaTemplate } from './types';

export const DILEMMA_TEMPLATES: DilemmaTemplate[] = [
  // ---------------------------------------------------------------- Hastane
  {
    id: 'yarali_baba',
    locationId: 'hospital',
    title: 'Hastane Koridorunda Yaralı Baba',
    description:
      'Karanlık acil serviste bacağından vurulmuş bir adam, kızına götürmek için bulduğu son antibiyotik kutusunu göğsüne bastırıyor. {char} el fenerini ona çevirdiğinde adam ağlamaya başlıyor.',
    choices: [
      {
        id: 'leave_and_bandage',
        label: 'Yarasını sar, ilacı ona bırak',
        summary: '{char} yarayı sardı. Adam minnetle gizli bir insülin zulasını tarif etti.',
        moralDelta: 2,
        moraleDelta: 10,
        factionId: 'church',
        factionDelta: 12,
        costItems: { bandage: 1 },
        rewardItems: { insulin: 1, cleanWater: 2 },
        memory: '{char}, hastanedeki yaralı babanın yarasını sardı ve ilacını ona bıraktı.',
        echo: { scene: 'baba_kizi', minDays: 3, maxDays: 6, chance: 0.85 },
      },
      {
        id: 'split_meds',
        label: 'Kutuyu yarı yarıya paylaşmayı teklif et',
        summary: 'Kimseyi çaresiz bırakmadan ilaçları paylaştınız.',
        moralDelta: 1,
        moraleDelta: 4,
        factionId: 'church',
        factionDelta: 5,
        rewardItems: { antibiotics: 1 },
        memory: '{char}, yaralı bir babayla antibiyotiğini paylaştı.',
      },
      {
        id: 'take_by_force',
        label: 'Antibiyotiği ve çantasını zorla al',
        summary: '{char} çaresiz adamın elinden tüm ilaçları aldı. Sığınaktakiler bunu kolay unutmayacak.',
        moralDelta: -3,
        moraleDelta: -14,
        factionId: 'church',
        factionDelta: -18,
        rewardItems: { antibiotics: 2, painkillers: 1, canned: 1 },
        memory: '{char}, hastanede yaralı bir babanın ilaçlarını zorla aldı.',
        echo: { scene: 'baba_kardesler', minDays: 4, maxDays: 8, chance: 0.75 },
      },
    ],
  },
  {
    id: 'cerrah_yakit',
    locationId: 'hospital',
    title: 'Son Cerrah',
    description:
      'Ameliyathanede tek başına kalan bir cerrah, {char}’ın çantasındaki yakıt bidonunu görüyor: “Jeneratör bu gece durursa yoğun bakımdaki üç hasta ölür.” Aynı anda eczane deposunun kapısı açık duruyor.',
    choices: [
      {
        id: 'yakit_ver',
        label: 'Yakıtı jeneratöre ver',
        summary: '{char} bidonu jeneratöre boşalttı. Monitörlerin sesi gece boyu sürdü.',
        moralDelta: 3,
        moraleDelta: 6,
        factionId: 'church',
        factionDelta: 8,
        costItems: { fuel: 1 },
        memory: '{char}, hastanenin jeneratörü için yakıtını verdi.',
        echo: { scene: 'cerrah_ziyaret', minDays: 3, maxDays: 7 },
      },
      {
        id: 'yakit_takas',
        label: 'Yakıtı ilaç karşılığında takas et',
        summary: 'Cerrah ağır bir sesle kabul etti; yakıtı aldı, sana ilaç verdi.',
        moralDelta: 0,
        moraleDelta: 1,
        costItems: { fuel: 1 },
        rewardItems: { antibiotics: 2, painkillers: 1 },
      },
      {
        id: 'eczaneyi_bosalt',
        label: 'O ameliyattayken eczaneyi boşalt',
        summary: '{char} rafları çantaya süpürdü. Arkasından jeneratörün öksürüp sustuğunu duydu.',
        moralDelta: -3,
        moraleDelta: -8,
        rewardItems: { antibiotics: 2, painkillers: 2, bandage: 2 },
        memory: '{char}, cerrah ameliyattayken hastane eczanesini boşalttı.',
        echo: { scene: 'hastane_olumler', minDays: 1, maxDays: 2 },
      },
    ],
  },
  // ------------------------------------------------------------- Süpermarket
  {
    id: 'soguk_depo',
    locationId: 'supermarket',
    title: 'Kilitli Soğuk Hava Deposu',
    description:
      'Süpermarketin arka koridorunda başka bir sığınaktan iki genç, sıkışmış depo kapısını açmaya çalışıyor. İçeride konserve ve tohum kolileri var. {char}’ı görünce donup kalıyorlar.',
    choices: [
      {
        id: 'cooperate_open',
        label: 'Birlikte açıp ganimeti eşit bölüşün',
        summary: 'Omuz omuza verip kapıyı açtınız ve erzağı adilce paylaştınız.',
        moralDelta: 1,
        moraleDelta: 7,
        factionId: 'trader',
        factionDelta: 8,
        rewardItems: { canned: 2, seeds: 2, vegetables: 1 },
        memory: '{char}, süpermarketteki iki gençle depoyu birlikte açıp paylaştı.',
        echo: { scene: 'gencler_ortaklik', minDays: 4, maxDays: 7, chance: 0.8 },
      },
      {
        id: 'scare_off',
        label: 'Silah gösterip onları kov ve hepsini al',
        summary: 'Gençler korkup kaçtı; depodaki tüm kolileri çantana doldurdun.',
        moralDelta: -2,
        moraleDelta: -10,
        factionId: 'trader',
        factionDelta: -10,
        rewardItems: { canned: 4, seeds: 3, coffee: 2 },
        memory: '{char}, süpermarketteki iki genci silahla kovup erzaklarını aldı.',
        echo: { scene: 'gencler_lider', minDays: 3, maxDays: 6, chance: 0.75 },
      },
      {
        id: 'retreat_quietly',
        label: 'Risk almadan sessizce yan odaları ara',
        summary: 'Karşılaşmadan kaçınıp yalnızca raflarda kalan ufak tefek malzemeleri topladın.',
        moralDelta: 0,
        moraleDelta: 0,
        rewardItems: { rawFood: 1, dirtyWater: 2 },
      },
    ],
  },
  {
    id: 'un_kuyrugu',
    locationId: 'supermarket',
    title: 'Un Kuyruğu',
    description:
      'Bir yardım kamyonu süpermarketin önünde un dağıtıyor. Kuyruk dağılmak üzere; gençler itişiyor, bir yaşlı kadın yere düşmüş. Kamyondaki adam “Son yirmi torba!” diye bağırıyor.',
    choices: [
      {
        id: 'duzen_sagla',
        label: 'Kuyruğu düzene sok, yaşlıları öne al',
        summary: '{char} kalabalığın ortasına girdi; itiş kakış durdu ama bir dirsek yedi.',
        moralDelta: 2,
        moraleDelta: 6,
        factionId: 'church',
        factionDelta: 6,
        healthDelta: -5,
        rewardItems: { rawFood: 1 },
        memory: '{char}, un kuyruğunu düzene soktu ve yaşlıları öne aldı.',
        echo: { scene: 'yasli_orgu', minDays: 4, maxDays: 8, chance: 0.7 },
      },
      {
        id: 'one_gec',
        label: 'Karmaşadan yararlanıp öne geç',
        summary: '{char} omuzlarla yolunu açtı, üç torba kaptı. Arkadan küfürler yükseldi.',
        moralDelta: -1,
        moraleDelta: -3,
        rewardItems: { rawFood: 3 },
      },
      {
        id: 'payini_ver',
        label: 'Kendi payını yerdeki kadına ver',
        summary: 'Kadın torbayı göğsüne bastırdı ve {char}’ın elini öptü.',
        moralDelta: 2,
        moraleDelta: 5,
        factionId: 'church',
        factionDelta: 4,
        memory: '{char}, un payını yere düşen yaşlı bir kadına verdi.',
        echo: { scene: 'yasli_orgu', minDays: 4, maxDays: 8 },
      },
    ],
  },
  // ---------------------------------------------------------- Kontrol noktası
  {
    id: 'devrik_kamyon',
    locationId: 'checkpoint',
    title: 'Yoldan Çıkmış Yardım Kamyonu',
    description:
      'Kuzey kontrol noktasının yakınında devrilmiş bir konvoy aracı var. Askerî devriye yaklaşırken içeriden yakıt ve silah sandıkları görünüyor; kabinde yaralı bir asker inliyor.',
    choices: [
      {
        id: 'signal_military',
        label: 'Devriyeyi uyarıp yaralı askere yardım et',
        summary: 'Komutan yardımlarınız karşılığında size erzak verdi ve adını not etti.',
        moralDelta: 2,
        moraleDelta: 8,
        factionId: 'military',
        factionDelta: 20,
        rewardItems: { canned: 2, antibiotics: 1, fuel: 1 },
        memory: '{char}, devrilen kamyondaki yaralı askere yardım etti.',
        echo: { scene: 'yuzbasi_borcu', minDays: 4, maxDays: 8, chance: 0.8 },
      },
      {
        id: 'grab_crates',
        label: 'Devriye gelmeden silah sandığını kapıp kaç',
        summary: 'Karanlıkta sandığı söküp aldın ama arkandan açılan ateş yüzünden sıyrık aldın.',
        moralDelta: -1,
        moraleDelta: -3,
        factionId: 'military',
        factionDelta: -15,
        rewardItems: { ammo: 6, weaponParts: 2, fuel: 2 },
        healthDelta: -10,
        memory: '{char}, devrilen askerî kamyondan silah sandığı çaldı.',
        echo: { scene: 'garnizon_arama', minDays: 2, maxDays: 5, chance: 0.7 },
      },
    ],
  },
  {
    id: 'belgesiz_aile',
    locationId: 'checkpoint',
    title: 'Belgesiz Aile',
    description:
      'Kontrol noktasında iki çocuklu bir aile, belgeleri olmadığı için geri çevriliyor. Nöbetçi asker {char}’a göz kırpıp fısıldıyor: “Bir paket sigara görürsem görmem.”',
    choices: [
      {
        id: 'sigarayi_ver',
        label: 'Sigarayı ver, aileyi geçir',
        summary: 'Asker paketi cebine koydu. Aile arkasına bakmadan bariyeri geçti.',
        moralDelta: 3,
        moraleDelta: 6,
        costItems: { cigarettes: 1 },
        memory: '{char}, belgesiz bir ailenin kontrol noktasından geçmesi için rüşvet verdi.',
        echo: { scene: 'aile_mektup', minDays: 6, maxDays: 10, chance: 0.8 },
      },
      {
        id: 'kendine_izin',
        label: 'Sigarayı kendi geçiş iznin için kullan',
        summary: 'Asker adını listeye yazdı. Aile hâlâ bariyerin önünde bekliyordu.',
        moralDelta: -1,
        moraleDelta: -2,
        factionId: 'military',
        factionDelta: 10,
        costItems: { cigarettes: 1 },
      },
      {
        id: 'karisma',
        label: 'Karışma, yoluna devam et',
        summary: '{char} başını önüne eğip yürüdü. Çocuklardan biri ağlıyordu.',
        moralDelta: 0,
        moraleDelta: -4,
      },
    ],
  },
  // --------------------------------------------------------------------- AVM
  {
    id: 'cete_pusu',
    locationId: 'mall',
    title: 'Demir Köprü Çetesinin Pususu',
    description:
      'AVM’nin zemin katında çete gözcüsü {char}’ın yolunu kesti. Geçiş için haraç istiyor ya da elindeki elektroniklere göz dikiyor.',
    choices: [
      {
        id: 'pay_toll',
        label: 'Haracı ödeyip elektronik mağazasına gir',
        summary: 'Gözcü sigarayı alıp yolu açtı; mağazadan sağlam batarya ve devre topladın.',
        moralDelta: 0,
        moraleDelta: 2,
        factionId: 'gang',
        factionDelta: 12,
        costItems: { cigarettes: 1 },
        rewardItems: { electronics: 3, powerbank: 1, battery: 2 },
        memory: '{char}, AVM’de çeteye haraç ödedi.',
        echo: { scene: 'cete_teklif', minDays: 3, maxDays: 6, chance: 0.7 },
      },
      {
        id: 'fight_through',
        label: 'Gözcüyü etkisiz hale getirip zorla geç',
        summary: 'Kısa bir boğuşmayla gözcüyü aştın ancak çeteyle aran iyice açıldı.',
        moralDelta: -1,
        moraleDelta: -5,
        factionId: 'gang',
        factionDelta: -20,
        rewardItems: { electronics: 2, ammo: 3, knife: 1 },
        healthDelta: -12,
        memory: '{char}, AVM’de çetenin gözcüsünü dövüp geçti.',
        echo: { scene: 'cete_hesap', minDays: 3, maxDays: 6, chance: 0.85 },
      },
    ],
  },
  {
    id: 'otopark_kiz',
    locationId: 'mall',
    title: 'Otoparktaki Çığlık',
    description:
      'AVM otoparkında iki çeteci genç bir kızı kovalıyor. Kız {char}’ı görünce “Lütfen!” diye bağırıyor. Çetecilerin elinde sopa var, silah görünmüyor.',
    choices: [
      {
        id: 'kurtar',
        label: 'Araya gir, kızı kurtar',
        summary: '{char} sopayı kolundan yedi ama kız kaçmayı başardı.',
        moralDelta: 3,
        moraleDelta: 6,
        factionId: 'gang',
        factionDelta: -15,
        healthDelta: -10,
        memory: '{char}, AVM otoparkında çetenin kovaladığı bir kızı kurtardı.',
        echo: { scene: 'kiz_babasi', minDays: 3, maxDays: 6 },
      },
      {
        id: 'pazarlik',
        label: 'Çetecilerle pazarlık et',
        summary: 'Bir paket sigara el değiştirdi. Kız kurtuldu, çete seni tanıdı.',
        moralDelta: 1,
        moraleDelta: 2,
        factionId: 'gang',
        factionDelta: 5,
        costItems: { cigarettes: 1 },
      },
      {
        id: 'saklan',
        label: 'Arabanın arkasına saklan',
        summary: '{char} nefesini tuttu. Çığlıklar uzaklaştı, sonra sustu.',
        moralDelta: -1,
        moraleDelta: -8,
        memory: '{char}, otoparkta yardım isteyen bir kızı duymazdan geldi.',
        echo: { scene: 'kabus', minDays: 2, maxDays: 4, chance: 0.7 },
      },
    ],
  },
  // --------------------------------------------------------------- Apartman
  {
    id: 'yasli_kadin',
    locationId: 'apartment',
    title: 'Kapısı Kilitli Daire',
    description:
      'Dördüncü kattaki dairede yalnız yaşayan yaşlı bir kadın, {char}’ı oğlu sanıp içeri çağırıyor. Mutfakta son konserveler, duvarda kocasının av tüfeği asılı.',
    choices: [
      {
        id: 'oglu_gibi',
        label: 'Bir saat yanında otur, su bırak',
        summary: '{char} kadının ellerini tuttu, eski fotoğraflara baktılar. Giderken su bıraktı.',
        moralDelta: 2,
        moraleDelta: 6,
        costItems: { cleanWater: 1 },
        memory: '{char}, apartmandaki yalnız yaşlı kadının yanında oturdu ve su bıraktı.',
        echo: { scene: 'kadin_hediye', minDays: 3, maxDays: 6 },
      },
      {
        id: 'davet_et',
        label: 'Gerçeği söyle, mahalleye haber ver',
        summary: '{char} kim olduğunu anlattı ve cemaate kadının yerini bildirdi.',
        moralDelta: 1,
        moraleDelta: 3,
        factionId: 'church',
        factionDelta: 6,
      },
      {
        id: 'tufegi_al',
        label: 'Uyuyunca tüfeği ve konserveleri al',
        summary: '{char} tüfeği omzuna attı. Kapıyı kapatırken kadın hâlâ oğlunun adını sayıklıyordu.',
        moralDelta: -3,
        moraleDelta: -8,
        rewardItems: { rifle: 1, ammo: 3, canned: 2 },
        memory: '{char}, apartmandaki yaşlı kadının tüfeğini ve yiyeceğini aldı.',
        echo: { scene: 'kadin_oldu', minDays: 3, maxDays: 5, chance: 0.85 },
      },
    ],
  },
  {
    id: 'saklanan_cocuk',
    locationId: 'apartment',
    title: 'Yatağın Altındaki Çocuk',
    description:
      'Duvarları çocuk çizimleriyle dolu bir dairede, yatağın altında saklanmış ateşler içinde bir çocuk buluyorsun. Ailesinden iz yok.',
    choices: [
      {
        id: 'ilac_birak',
        label: 'Ateş düşürücü ver, cemaate haber ver',
        summary: '{char} ilacı verdi, çocuğun alnına ıslak bez koydu ve kiliseye koştu.',
        moralDelta: 2,
        moraleDelta: 5,
        factionId: 'church',
        factionDelta: 10,
        costItems: { painkillers: 1 },
        memory: '{char}, apartmanda saklanan hasta bir çocuğu cemaate teslim etti.',
        echo: { scene: 'cocuk_iyilesti', minDays: 4, maxDays: 7 },
      },
      {
        id: 'sirtla',
        label: 'Çocuğu sırtla, kiliseye taşı',
        summary: '{char} çocuğu karanlık sokaklardan taşıdı; omuzları hâlâ sızlıyor.',
        moralDelta: 3,
        moraleDelta: 7,
        factionId: 'church',
        factionDelta: 14,
        healthDelta: -8,
        memory: '{char}, hasta bir çocuğu sırtında kiliseye taşıdı.',
        echo: { scene: 'cocuk_iyilesti', minDays: 4, maxDays: 7 },
      },
      {
        id: 'gormezden_gel',
        label: 'Görmezden gel, odaları topla',
        summary: '{char} çekmeceleri boşalttı. Çıkarken yatağın altından gelen öksürüğü duymamaya çalıştı.',
        moralDelta: -2,
        moraleDelta: -6,
        rewardItems: { cloth: 2, battery: 1 },
        memory: '{char}, hasta bir çocuğu yatağın altında bırakıp gitti.',
        echo: { scene: 'kabus', minDays: 2, maxDays: 4 },
      },
    ],
  },
  // ------------------------------------------------------------------- Okul
  {
    id: 'ogretmen_odun',
    locationId: 'school',
    title: 'Spor Salonundaki Sınıf',
    description:
      'Okulun spor salonunda bir öğretmen, sekiz çocuğu tek bir sobayla ısıtmaya çalışıyor. Odun bitmek üzere. Çocuklar {char}’a çekinerek bakıyor.',
    choices: [
      {
        id: 'odun_ver',
        label: 'Odunlarını bırak',
        summary: 'Soba yeniden harladı. Çocuklardan biri {char}’a kâğıttan bir kuş verdi.',
        moralDelta: 2,
        moraleDelta: 7,
        factionId: 'church',
        factionDelta: 6,
        costItems: { wood: 3 },
        memory: '{char}, okuldaki çocuklar için odunlarını bıraktı.',
        echo: { scene: 'ogretmen_tesekkur', minDays: 4, maxDays: 7 },
      },
      {
        id: 'lab_anahtari',
        label: 'Odun karşılığı laboratuvar anahtarını iste',
        summary: 'Öğretmen anahtarı uzattı. Laboratuvardan kimyasallar topladın.',
        moralDelta: 0,
        moraleDelta: 1,
        costItems: { wood: 2 },
        rewardItems: { chemicals: 3, bandage: 1 },
      },
      {
        id: 'komuru_al',
        label: 'Onlar uyurken kazan dairesindeki kömürü al',
        summary: '{char} karanlıkta kazan dairesini boşalttı. Sabaha karşı salonda soba sönmüştü.',
        moralDelta: -3,
        moraleDelta: -10,
        rewardItems: { wood: 4, fuel: 1 },
        memory: '{char}, okuldaki çocukların kömürünü aldı.',
        echo: { scene: 'ogretmen_dondu', minDays: 2, maxDays: 4, chance: 0.6 },
      },
    ],
  },
  {
    id: 'firari_asker',
    locationId: 'school',
    title: 'Laboratuvardaki Firari',
    description:
      'Kimya laboratuvarında, kolunda Garnizon bandı olan genç bir asker saklanıyor. Titreyerek “Cepheye geri dönmem, beni görmedin” diyor. Belindeki tabanca yere düşmüş.',
    choices: [
      {
        id: 'sakla',
        label: 'Ona yiyecek bırak, kimseye söyleme',
        summary: '{char} konserveyi bıraktı. Asker ağlayarak teşekkür etti.',
        moralDelta: 2,
        moraleDelta: 3,
        costItems: { canned: 1 },
        memory: '{char}, okulda saklanan firari bir askeri ele vermedi.',
        echo: { scene: 'firari_arayis', minDays: 2, maxDays: 4, chance: 0.8 },
      },
      {
        id: 'teslim_et',
        label: 'Garnizona haber ver',
        summary: 'Devriye geldi ve askeri götürdü. Komutan sana erzak verdi.',
        moralDelta: -2,
        moraleDelta: -6,
        factionId: 'military',
        factionDelta: 15,
        rewardItems: { ammo: 4, canned: 2 },
        memory: '{char}, okulda saklanan firari askeri Garnizona teslim etti.',
        echo: { scene: 'firari_mektup', minDays: 5, maxDays: 8, chance: 0.6 },
      },
      {
        id: 'tufegini_al',
        label: 'Tabancasını al, git',
        summary: 'Asker itiraz etmedi; belki de kurtulduğuna sevindi.',
        moralDelta: -1,
        moraleDelta: -1,
        rewardItems: { pistol: 1, ammo: 2 },
      },
    ],
  },
  // ---------------------------------------------------------- Kişisel sahneler (ekipteki birinin geçmişi kapıya gelir)
  {
    id: 'kisisel_anahtar',
    locationId: 'home',
    archetype: 'mechanic',
    minDay: 12,
    title: 'Listedeki Çocuk',
    description:
      'Kızılay bandı takmış bir kurye kapıda soluklanıyor. Elinde güneydeki kampa tahliye edilen çocukların listesi var. {char} listeyi titreyen parmaklarla tarıyor; bir satırda oğlunun adı, yanında teyzesinin soyadı. Kurye kampa dönmeden önce bir mektup götürebileceğini söylüyor, ama yolun bedelini de soruyor.',
    choices: [
      {
        id: 'mektubu_gonder',
        label: 'Erzak ver, mektubu götürsün',
        summary: '{char} bütün gece yazdı, sabah zarfı kuryenin göğüs cebine kendi eliyle koydu. Sonra uzun zamandır ilk kez sobanın başında şarkı mırıldandı.',
        moralDelta: 1,
        moraleDelta: 10,
        costItems: { canned: 2, cleanWater: 1 },
        memory: '{char}, güney kampındaki oğluna kuryeyle bir mektup gönderdi.',
      },
      {
        id: 'adini_bil',
        label: 'Bedeli yok; yalnızca adını bilmek yeter',
        summary: 'Kurye listeyi katladı. “Yaşıyor,” dedi, “bu kadarını bedava söylerim.” {char} kapıyı kapattıktan sonra kimseyle konuşmadan anahtar takımını sildi durdu.',
        moralDelta: 0,
        moraleDelta: 5,
      },
    ],
  },
  {
    id: 'kisisel_frekans',
    locationId: 'home',
    archetype: 'journalist',
    minDay: 16,
    title: 'Karşı Yakadan Bir Şarkı',
    description:
      'Gece yarısı telsiz kendi kendine cızırdadı. Karşı yakadaki yurdun korsan yayınında biri, {char}’ın yıllarca sabah kuşağında çaldığı şarkıyı istiyor. Sesi Ece’ye benziyor. Cevap vermek için aküden uzun bir yayın gerekir.',
    choices: [
      {
        id: 'yayina_cik',
        label: 'Yayına çık, şarkıyı çal (pil harcar)',
        summary: '{char} mikrofona eğildi, şarkının ilk notası bodrumu doldurdu. Karşıdan tek bir kelime geldi: “Abla.” Sonra yayın kesildi.',
        moralDelta: 1,
        moraleDelta: 12,
        costItems: { battery: 1 },
        memory: '{char}, telsizden karşı yakadaki kız kardeşine o eski şarkıyı çaldı.',
      },
      {
        id: 'sessiz_dinle',
        label: 'Telsizi kıs, yalnızca dinle',
        summary: '{char} kulaklığı taktı ve yayın bitene kadar kıpırdamadı. Defterine tek bir satır yazdı: “Bugün sesini duydum.”',
        moralDelta: 0,
        moraleDelta: 3,
      },
    ],
  },
  {
    id: 'kisisel_kopru',
    locationId: 'home',
    archetype: 'veteran',
    minDay: 10,
    title: 'Köprüden Gelen Kadın',
    description:
      'Kapıdaki kadının bir kolu sargılı. Kuşatmanın ilk gecesi köprüden geçmeye çalışan ailelerdenmiş; patlamada kocasını kaybetmiş. {char}’ı tanımıyor. Yalnızca ilaç istiyor. {char} kapı aralığında taş gibi duruyor.',
    choices: [
      {
        id: 'itiraf_et_ilac',
        label: 'İlacı ver, gerçeği anlat',
        summary: 'Kadın ilacı aldı, dinledi, uzun süre sustu. Giderken “Emri veren sen değildin,” dedi. {char} o gece ilk kez nöbet tutmadan uyudu.',
        moralDelta: 2,
        moraleDelta: 8,
        costItems: { painkillers: 1, bandage: 1 },
        memory: '{char}, köprü gecesi kocasını kaybeden kadına ilaç verip gerçeği anlattı.',
      },
      {
        id: 'sadece_ilac',
        label: 'Konuşmadan ilacı ver',
        summary: 'Kadın teşekkür edip uzaklaştı. {char} sabaha kadar köprü ayağına bakan pencereden ayrılmadı.',
        moralDelta: 1,
        moraleDelta: -2,
        costItems: { painkillers: 1 },
      },
      {
        id: 'kapiyi_kapa',
        label: 'Kapıyı kapat',
        summary: '{char} kapıyı kapattı ve sürgüyü iki kez kontrol etti. Kimse ne olduğunu sormaya cesaret edemedi.',
        moralDelta: -1,
        moraleDelta: -6,
      },
    ],
  },
  {
    id: 'kisisel_veresiye',
    locationId: 'home',
    archetype: 'merchant',
    minDay: 14,
    title: 'Borcunu Ödemeye Gelen',
    description:
      'Kapıda ıslak bir palto, elinde bir torba. Adam {char}’ın veresiye defterindeki eski bir isim: “Dükkândan çivi almıştım, hiç ödeyemedim. Kızımı o çivilerle çaktığım barakada büyüttüm.” Torbada iki kutu konserve var; adamın kendisi bir deri bir kemik.',
    choices: [
      {
        id: 'borcu_sil',
        label: 'Borcunu sil, torbayı geri ver',
        summary: '{char} defteri açtı, adamın satırının üstünü kalın bir çizgiyle çizdi. “Hesap kapandı,” dedi. Adam ağlayarak gitti; {char} defteri ilk kez gülümseyerek kapattı.',
        moralDelta: 2,
        moraleDelta: 6,
        memory: '{char}, borcunu ödemeye gelen eski müşterisinin hesabını sildi.',
      },
      {
        id: 'borcu_al',
        label: 'Borç borçtur, torbayı al',
        summary: '{char} torbayı aldı, satırın yanına “ödendi” yazdı. Ekip o akşam konserveyi sessizce yedi.',
        moralDelta: -1,
        moraleDelta: -2,
        rewardItems: { canned: 2 },
      },
    ],
  },
  // ---------------------------------------------------------- Yaşlı çiftin evi
  {
    id: 'tavuklar',
    locationId: 'elderly',
    title: 'Bodrumdaki Tavuklar',
    description:
      'Yaşlı çift bodrumlarında üç tavuk besliyor. Kadının tansiyon ilacı bitmiş; yumurta karşılığı ilaç istiyorlar. Adamın gözü {char}’ın çantasında.',
    choices: [
      {
        id: 'ilac_yumurta',
        label: 'İlaç ver, yumurta al',
        summary: 'Kadın ilacı hemen yuttu. Adam yumurtaları gazeteye sardı.',
        moralDelta: 1,
        moraleDelta: 3,
        costItems: { meds: 1 },
        rewardItems: { rawFood: 3 },
        memory: '{char}, yaşlı çifte ilaç verip yumurta aldı.',
        echo: { scene: 'ciftci_duzenli', minDays: 5, maxDays: 8 },
      },
      {
        id: 'tavuk_cal',
        label: 'Gece gelip tavukları çal',
        summary: '{char} iki tavuğu çuvala koydu. Bodrumdan yaşlı adamın öfkeli bağırışları yükseldi.',
        moralDelta: -2,
        moraleDelta: -5,
        rewardItems: { rawFood: 4 },
        memory: '{char}, yaşlı çiftin tavuklarını çaldı.',
        echo: { scene: 'ciftci_oglu', minDays: 3, maxDays: 5, chance: 0.7 },
      },
      {
        id: 'bos_ver',
        label: 'Kibarca reddet',
        summary: 'Çift başını salladı. Yumurtalar başka birine gidecek.',
        moralDelta: 0,
        moraleDelta: 0,
      },
    ],
  },
  {
    id: 'donmus_toprak',
    locationId: 'elderly',
    title: 'Donmuş Toprak',
    description:
      'Bahçede yaşlı adam, karısını gömmeye çalışıyor. Toprak donmuş, küreği kırık. {char}’ı görünce durup soluklanıyor ama yardım istemiyor.',
    choices: [
      {
        id: 'mezar_kaz',
        label: 'Kazmasına yardım et',
        summary: '{char} iki saat kazdı. Adam mezarın başında bir şarkı mırıldandı.',
        moralDelta: 2,
        moraleDelta: 5,
        healthDelta: -5,
        memory: '{char}, yaşlı adamın karısını gömmesine yardım etti.',
        echo: { scene: 'ciftci_miras', minDays: 3, maxDays: 6, chance: 0.8 },
      },
      {
        id: 'gec_git',
        label: 'Başsağlığı dile, yoluna devam et',
        summary: '{char} birkaç söz söyleyip uzaklaştı. Kürek sesi arkasından uzun süre duyuldu.',
        moralDelta: 0,
        moraleDelta: -2,
      },
    ],
  },
  // ---------------------------------------------------------------- Fabrika
  {
    id: 'fabrika_iscileri',
    locationId: 'factory',
    title: 'Makineleri Sökenler',
    description:
      'Eski fabrikada bir grup işçi makineleri söküp satmaya çalışıyor. Uzaktan Garnizon kamyonunun sesi geliyor; yakalanırlarsa yağmacı diye vurulacaklar.',
    choices: [
      {
        id: 'uyar',
        label: 'İşçileri uyar',
        summary: 'İşçiler son anda kaçtı. Biri dönüp {char}’a başıyla selam verdi.',
        moralDelta: 2,
        moraleDelta: 4,
        factionId: 'military',
        factionDelta: -6,
        memory: '{char}, fabrikada yakalanmak üzere olan işçileri uyardı.',
        echo: { scene: 'isci_hediye', minDays: 4, maxDays: 7 },
      },
      {
        id: 'ihbar',
        label: 'Kamyona işaret ver',
        summary: 'Askerler işçileri duvara dizdi. Komutan sana mermi uzattı.',
        moralDelta: -3,
        moraleDelta: -8,
        factionId: 'military',
        factionDelta: 15,
        rewardItems: { ammo: 3, canned: 1 },
        memory: '{char}, fabrikadaki işçileri Garnizona ihbar etti.',
        echo: { scene: 'isci_dul', minDays: 4, maxDays: 8, chance: 0.7 },
      },
      {
        id: 'parcalari_kap',
        label: 'Kargaşada parçaları kap',
        summary: '{char} sökülmüş parçaları çantaya doldurup arka kapıdan çıktı.',
        moralDelta: -1,
        moraleDelta: 0,
        rewardItems: { parts: 3, weaponParts: 1 },
      },
    ],
  },
  {
    id: 'klor_tanki',
    locationId: 'factory',
    title: 'Sızan Tank',
    description:
      'Çatlamış bir tanktan sızan klor gazı, aşağıdaki başka bir sığınağın havalandırmasına doğru akıyor. Vanayı kapatmak için birinin dumanın içine girmesi gerek.',
    choices: [
      {
        id: 'vanayi_kapat',
        label: 'Bezi ağzına bağla, vanayı kapat',
        summary: '{char} öksürerek vanayı çevirdi. Gözleri hâlâ yanıyor ama gaz kesildi.',
        moralDelta: 3,
        moraleDelta: 8,
        factionId: 'church',
        factionDelta: 10,
        healthDelta: -15,
        memory: '{char}, fabrikada sızan klor tankının vanasını kapattı.',
        echo: { scene: 'klor_minnet', minDays: 2, maxDays: 5 },
      },
      {
        id: 'haber_ver',
        label: 'Koşup aşağıdakileri uyar',
        summary: 'Aşağıdakiler sığınağı boşalttı. Kimse ölmedi ama eşyalarını bıraktılar.',
        moralDelta: 1,
        moraleDelta: 2,
      },
      {
        id: 'kimyasal_topla',
        label: 'Şişeleri doldur, sessizce çık',
        summary: '{char} kimyasalları topladı ve arkasına bakmadı.',
        moralDelta: -2,
        moraleDelta: -6,
        rewardItems: { chemicals: 3 },
        memory: '{char}, sızan klor tankını bırakıp kimyasal topladı.',
        echo: { scene: 'klor_olum', minDays: 1, maxDays: 2, chance: 0.7 },
      },
    ],
  },
  // ------------------------------------------------- Sığınağın kapısı (gece)
  {
    id: 'kapi_dusman_asker',
    locationId: 'home',
    minDay: 4,
    title: 'Kapıdaki Düşman Askeri',
    description:
      'Gece yarısı kapı tıklatılıyor. Karşı tarafın üniformasını giymiş, karnından yaralı genç bir asker. Silahını yere bırakmış, “Su” diyor sadece.',
    choices: [
      {
        id: 'iceri_al',
        label: 'İçeri al, yarasını sar',
        summary: '{char} yarayı sardı. Asker sabaha karşı sessizce gitti; kapının önüne pusulasını bırakmıştı.',
        moralDelta: 3,
        moraleDelta: 2,
        costItems: { bandage: 1, cleanWater: 1 },
        rewardItems: { flashlight: 1 },
        memory: '{char}, kapıya gelen yaralı düşman askerini içeri alıp yarasını sardı.',
        echo: { scene: 'asker_ihbar', minDays: 2, maxDays: 5, chance: 0.5 },
      },
      {
        id: 'su_ver',
        label: 'Kapının aralığından su ver',
        summary: 'Asker suyu içti, başıyla teşekkür edip karanlığa karıştı.',
        moralDelta: 1,
        moraleDelta: 0,
        costItems: { cleanWater: 1 },
      },
      {
        id: 'silahini_al',
        label: 'Silahını al, kapıyı kapat',
        summary: '{char} tabancayı aldı ve sürgüyü çekti. Sabah kapının önü boştu.',
        moralDelta: -2,
        moraleDelta: -5,
        rewardItems: { pistol: 1, ammo: 2 },
        memory: '{char}, yaralı düşman askerinin silahını alıp kapıyı yüzüne kapattı.',
        echo: { scene: 'kabus', minDays: 2, maxDays: 4, chance: 0.6 },
      },
    ],
  },
  {
    id: 'kapi_anne_bebek',
    locationId: 'home',
    minDay: 3,
    title: 'Bebekli Anne',
    description:
      'Sabaha karşı kapıda bebeğini battaniyeye sarmış bir kadın. Sütü kesilmiş; bebek için temiz su ve biraz yiyecek istiyor. Arkasında kimse yok gibi görünüyor.',
    choices: [
      {
        id: 'su_yemek_ver',
        label: 'Temiz su ve yiyecek ver',
        summary: 'Kadın bebeğe suyu damla damla içirdi. Giderken {char}’ın adını sordu.',
        moralDelta: 3,
        moraleDelta: 6,
        costItems: { cleanWater: 2, canned: 1 },
        memory: '{char}, kapıya gelen bebekli anneye su ve yiyecek verdi.',
        echo: { scene: 'anne_doner', minDays: 5, maxDays: 9, chance: 0.75 },
      },
      {
        id: 'biraz_ver',
        label: 'Sadece biraz su ver',
        summary: 'Kadın teşekkür etti ama gözleri çantadaki konservedeydi.',
        moralDelta: 1,
        moraleDelta: 1,
        costItems: { cleanWater: 1 },
      },
      {
        id: 'kapiyi_kapat',
        label: 'Kapıyı açma',
        summary: 'Bebeğin ağlaması bir süre kapının önünde sürdü, sonra uzaklaştı.',
        moralDelta: -2,
        moraleDelta: -9,
        memory: '{char}, bebekli bir anneye kapıyı açmadı.',
        echo: { scene: 'kabus', minDays: 2, maxDays: 5, chance: 0.6 },
      },
    ],
  },
  {
    id: 'kapi_haraci',
    locationId: 'home',
    minDay: 6,
    title: 'Koruma Parası',
    description:
      'Demir Köprü Çetesinden iki adam kapıya dayanıyor: “Bu mahalle artık bizim. Haftalık koruma payı: üç konserve. Ödemeyenlerin kapısı gece açık kalır.”',
    choices: [
      {
        id: 'ode',
        label: 'Öde',
        summary: 'Adamlar konserveleri aldı. “Akıllı adamsın” dedi biri.',
        moralDelta: 0,
        moraleDelta: -3,
        factionId: 'gang',
        factionDelta: 12,
        costItems: { canned: 3 },
        memory: 'Sığınak, Demir Köprü Çetesine koruma parası ödedi.',
        echo: { scene: 'cete_ikinci_hafta', minDays: 6, maxDays: 8, chance: 0.7 },
      },
      {
        id: 'pazarlik_et',
        label: 'Pazarlık et: sigarayla öde',
        summary: 'Adamlar sigarayı koklayıp kabul etti. Bu sefer.',
        moralDelta: 0,
        moraleDelta: 0,
        factionId: 'gang',
        factionDelta: 6,
        costItems: { cigarettes: 2 },
      },
      {
        id: 'reddet',
        label: 'Reddet, kapıyı yüzlerine kapat',
        summary: '“Göreceğiz” dediler. Ekipte kimse o gece rahat uyumadı.',
        moralDelta: 0,
        moraleDelta: 4,
        factionId: 'gang',
        factionDelta: -15,
        memory: 'Sığınak, Demir Köprü Çetesinin haraç isteğini reddetti.',
        echo: { scene: 'cete_baskini', minDays: 2, maxDays: 4, chance: 0.75 },
      },
    ],
  },
  {
    id: 'kapi_komsu_ihbar',
    locationId: 'home',
    minDay: 5,
    title: 'Komşunun Teklifi',
    description:
      'Karşı apartmandan bir komşu fısıldıyor: “Aşağı sokaktaki aile yiyecek saklıyor, yerini biliyorum. İlaç verirsen söylerim. Zaten ihtiyaçları yok.”',
    choices: [
      {
        id: 'bilgiyi_al',
        label: 'İlaç ver, zulayı öğren',
        summary: '{char} gece zulaya gitti. Bodrum gerçekten doluydu; ve bir çocuk uyuyordu.',
        moralDelta: -2,
        moraleDelta: -4,
        costItems: { meds: 1 },
        rewardItems: { canned: 3, rawFood: 2 },
        memory: '{char}, komşunun ihbarıyla bir ailenin yiyecek zulasını boşalttı.',
        echo: { scene: 'aile_ac_kaldi', minDays: 3, maxDays: 6, chance: 0.7 },
      },
      {
        id: 'aileyi_uyar',
        label: 'Komşuyu kov, aileyi uyar',
        summary: '{char} aileye zulayı taşımalarını söyledi. Aile kapıda bir kavanoz reçel bıraktı.',
        moralDelta: 2,
        moraleDelta: 4,
        rewardItems: { canned: 1 },
        memory: '{char}, bir aileyi zulalarını ihbar eden komşuya karşı uyardı.',
      },
      {
        id: 'ilgilenme',
        label: 'İlgilenme',
        summary: 'Komşu omuz silkip gitti. Başka kapıları çalacak.',
        moralDelta: 0,
        moraleDelta: 0,
      },
    ],
  },
  {
    id: 'kis_multecileri',
    locationId: 'home',
    minDay: 16,
    title: 'Tipide Kapı Çalınıyor',
    description:
      'Ayazın en sert gecesinde bodrum kapısında bir anne ve ateşler içindeki oğlu titriyor. “Sadece sabaha kadar ısınalım, birkaç odun ve su verin; karşılığını öderim” diyor. Kendi yakıtın da ucu ucuna.',
    choices: [
      {
        id: 'multeci_al',
        label: 'Yakıt ve su paylaş, sabaha kadar ısıt',
        summary: '{char} sobaya odun attı ve sıcak su verdi. Sabah gitmeden önce kadın eski bir eczacı olduğunu fısıldadı.',
        moralDelta: 3,
        moraleDelta: 8,
        factionId: 'church',
        factionDelta: 10,
        costItems: { wood: 3, cleanWater: 2 },
        memory: '{char}, tipide donmak üzere olan anne ve çocuğa yakıt ile su paylaştı.',
        echo: { scene: 'multeci_minnet', minDays: 4, maxDays: 7, chance: 0.9 },
      },
      {
        id: 'multeci_ilac_karsiligi',
        label: 'Sadece karşılığında erzak/ilaç alabilirsen yardım et',
        summary: 'Kadın son gümüş kolyesini ve yarım kutu ağrı kesiciyi bıraktı; {char} onlara biraz su verdi.',
        moralDelta: -1,
        moraleDelta: -2,
        costItems: { cleanWater: 1, wood: 1 },
        rewardItems: { painkillers: 1, bandage: 1 },
      },
      {
        id: 'multeci_cevir',
        label: 'Yakıtımız kendimize yetmiyor, kapıyı kapat',
        summary: 'Sürgü çekildi. Kapı arkasından hıçkırıklar bir süre daha duyuldu, sonra kar sesi her şeyi örttü.',
        moralDelta: -3,
        moraleDelta: -9,
        memory: '{char}, ayaz gecesinde yardım isteyen anne ve çocuğa kapıyı kapattı.',
        echo: { scene: 'donmus_kapikolu', minDays: 3, maxDays: 6, chance: 0.8 },
      },
    ],
  },
  {
    id: 'kuyu_paylasimi',
    locationId: 'home',
    minDay: 19,
    title: 'Donan Mahalle Çeşmesi',
    description:
      'Sokaktaki son çeşme dondu. Yan apartmandan üç kişi bidonlarla kapıya gelmiş: “Sizin sobada kar erittiğinizi, filtre kurduğunuzu duyduk. Üç bidon temiz su verin, gece sokağı birlikte gözetleyelim.”',
    choices: [
      {
        id: 'su_paylas',
        label: 'Temiz su paylaş, mahalle dayanışması kur',
        summary: '{char} üç bidon temiz suyu doldurdu. Komşular sokak başlarında göz kulak olacaklarına söz verdi.',
        moralDelta: 2,
        moraleDelta: 7,
        factionId: 'church',
        factionDelta: 8,
        costItems: { cleanWater: 3 },
        memory: '{char}, donan çeşmeden sonra mahalleyle temiz suyunu paylaştı.',
        echo: { scene: 'mahalle_nobeti', minDays: 3, maxDays: 6, chance: 0.9 },
      },
      {
        id: 'su_sat',
        label: 'Suyu yalnızca odun ve hurda karşılığı ver',
        summary: 'Komşular dişlerini sıkıp söktükleri kapı tahtalarını bıraktı, suyu alıp gittiler.',
        moralDelta: -1,
        moraleDelta: -2,
        costItems: { cleanWater: 2 },
        rewardItems: { wood: 3, scrap: 2 },
      },
      {
        id: 'su_verme',
        label: 'Suyumuz yok de ve avluyu kilitle',
        summary: 'Kalabalık öfkeyle dağıldı. İçlerinden biri avlunun tellerine gözünü dikmişti.',
        moralDelta: -2,
        moraleDelta: -5,
        memory: '{char}, susuz kalan komşuları kapıdan geri çevirdi.',
        echo: { scene: 'gece_sabotaj', minDays: 2, maxDays: 5, chance: 0.85 },
      },
    ],
  },
  {
    id: 'karantina_krizi',
    locationId: 'home',
    minDay: 23,
    title: 'Ateşli Kurye',
    description:
      'Merdiven boşluğunda öksüren, çantası mühürlü bir hastane kuryesi yığılmış. “İçeride antibiyotik ve şifre defteri var, beni bir gece saklayın, yarısı sizin” diyor ama gözleri kıpkırmızı, yüksek ateşi var.',
    choices: [
      {
        id: 'kurye_tedavi',
        label: 'İçeri al, bandaj ve sıcak suyla müdahale et',
        summary: '{char} kuryeyi köşeye yatırdı. Çantadan çıkan ilaçların yarısını aldınız ama salgın riski eve girdi.',
        moralDelta: 2,
        moraleDelta: 5,
        costItems: { cleanWater: 1, bandage: 1 },
        rewardItems: { antibiotics: 2, sterileKit: 1 },
        healthDelta: -8,
        memory: '{char}, ateşli hastane kuryesini salgın riskine rağmen sığınağa aldı.',
        echo: { scene: 'salgin_kuryesi', minDays: 4, maxDays: 7, chance: 0.85 },
      },
      {
        id: 'kurye_takas',
        label: 'Kapı eşiğinden yakıt verip yalnız ilacı al',
        summary: 'Kurye içeri girmedi; {char} kapı aralığından bir tutam odun uzatıp bir kutu antibiyotik aldı.',
        moralDelta: 0,
        moraleDelta: -1,
        costItems: { wood: 2, canned: 1 },
        rewardItems: { antibiotics: 1, meds: 1 },
      },
      {
        id: 'kurye_uzaklastir',
        label: 'Salgın bulaşmasın, kapıdan uzaklaştır',
        summary: '{char} kuryeyi kapıdan çevirdi. Bodrum şimdilik temiz ama ilaç fırsatı kaçtı.',
        moralDelta: -1,
        moraleDelta: -4,
      },
    ],
  },
  {
    id: 'kusatma_ultimatomu',
    locationId: 'home',
    minDay: 28,
    title: 'Kuşatma Sonu Ültimatomu',
    description:
      'Karanlık çökerken avluda dört silahlı adam beliriyor. Liderleri kapıya dipçikle vuruyor: “Şehirde yiyecek bitti. Ya kışlık payımızı verirsiniz — konserve ve odun — ya da iki gece sonra bu kapıyı patlatırız.”',
    choices: [
      {
        id: 'harac_ode',
        label: 'Ağır haracı öde, kan dökülmesin',
        summary: 'Erzak ve yakıt stoğu ağır darbe aldı ama çete şimdilik mahalleyi terk etti.',
        moralDelta: -1,
        moraleDelta: -8,
        factionId: 'gang',
        factionDelta: 12,
        costItems: { canned: 3, wood: 3 },
        memory: '{char}, silahlı çetenin kuşatma sonu haracını ödemek zorunda kaldı.',
      },
      {
        id: 'cephane_pazarlik',
        label: 'Yiyecek yerine cephane ve alkol teklif et',
        summary: 'Çete lideri homurdandı ama mermileri görünce geri adım attı.',
        moralDelta: 0,
        moraleDelta: -3,
        factionId: 'gang',
        factionDelta: 4,
        costItems: { ammo: 4, alcohol: 1 },
      },
      {
        id: 'ultimatom_reddet',
        label: 'Reddet ve silahları hazırla',
        summary: '{char} namluyu mazgaldan gösterdi. “İki gece sonra görüşürüz” diye bağırarak çekildiler.',
        moralDelta: 1,
        moraleDelta: 6,
        factionId: 'gang',
        factionDelta: -22,
        memory: '{char}, silahlı çetenin ağır kış ültimatomunu reddetti.',
        echo: { scene: 'ultimatom_saldirisi', minDays: 2, maxDays: 3, chance: 1 },
      },
    ],
  },
  {
    id: 'son_hafta_konvoyu',
    locationId: 'home',
    minDay: 34,
    title: 'Ateşkes İşareti',
    description:
      'Telsizde ateşkes gözlemcilerinin kuzey hattına yaklaştığı konuşuluyor. Yakın sığınaklar çatıya işaret ateşi yakmak için herkesin yakıt ve pil katkısı vermesini istiyor. Son on güne girerken her parça hayati.',
    choices: [
      {
        id: 'isaret_katki',
        label: 'Yakıt ve pil ver, ortak işarete katıl',
        summary: '{char} son rezervden pay verdi. Gece göğünde yükselen duman ve radyo sinyali şehre umut verdi.',
        moralDelta: 3,
        moraleDelta: 10,
        factionId: 'military',
        factionDelta: 12,
        costItems: { wood: 3, battery: 1 },
        memory: '{char}, ateşkes gözlemcileri için ortak işaret ateşine yakıt ve pil verdi.',
        echo: { scene: 'ateskes_sinyali', minDays: 3, maxDays: 5, chance: 0.95 },
      },
      {
        id: 'sessiz_bekle',
        label: 'Rezervini sakla, karanlıkta bekle',
        summary: 'Kendi yakıtını korudun ama civar sığınaklar sessizliğini fark etti.',
        moralDelta: -1,
        moraleDelta: -5,
        factionId: 'trader',
        factionDelta: -6,
      },
    ],
  },
];

/** Geri dönen sonuç sahneleri: hepsi sığınağın kapısında geçer. */
export const ECHO_SCENES: Record<string, Omit<DilemmaTemplate, 'id' | 'locationId' | 'minDay'>> = {
  baba_kizi: {
    title: 'Hastanedeki Babanın Kızı',
    description:
      'Kapıda on iki yaşlarında bir kız. “Babam iyileşti” diyor, “sizi bulmamı istedi.” Elinde katlanmış bir kâğıt var: bir eczane deposunun krokisi.',
    choices: [
      {
        id: 'krokiyi_al',
        label: 'Krokiyi al, kıza yiyecek ver',
        summary: 'Kız konserveyi çantasına koyup koştu. Kroki doğru çıktı.',
        moralDelta: 1,
        moraleDelta: 8,
        costItems: { canned: 1 },
        rewardItems: { antibiotics: 2, bandage: 2, painkillers: 1 },
      },
      {
        id: 'sadece_tesekkur',
        label: 'Teşekkür et, krokiyi al',
        summary: 'Kız gülümseyip gitti.',
        moralDelta: 0,
        moraleDelta: 6,
        rewardItems: { antibiotics: 1, bandage: 1 },
      },
    ],
  },
  baba_kardesler: {
    title: 'Hesap Sormaya Gelenler',
    description:
      'Üç adam kapıda. Ortadaki: “Hastanede kardeşimin ilacını alan sizdiniz. Kızı iki gün ateşler içinde yattı.” Ellerinde demir çubuklar var.',
    choices: [
      {
        id: 'geri_ode',
        label: 'Özür dile, ilaçları geri ver',
        summary: 'Adamlar ilaçları alıp gitti. Biri giderken yere tükürdü.',
        moralDelta: 2,
        moraleDelta: -2,
        factionId: 'church',
        factionDelta: 8,
        costItems: { antibiotics: 2, painkillers: 1 },
      },
      {
        id: 'direnmek',
        label: 'Kapıyı tut, geri püskürt',
        summary: 'Kısa ama sert bir kavga oldu. {char} kaşından yaralandı; adamlar bir şeyler alarak kaçtı.',
        moralDelta: -1,
        moraleDelta: -8,
        healthDelta: -18,
        takeItems: { canned: 2, cleanWater: 1 },
      },
    ],
  },
  cerrah_ziyaret: {
    title: 'Cerrahın Ziyareti',
    description:
      'Hastanedeki cerrah kapıda, çantasıyla. “Üçü de yaşıyor” diyor. “Borcumu ödemeye geldim. Yaralınız varsa bakayım.”',
    choices: [
      {
        id: 'muayene',
        label: 'İçeri buyur et',
        summary: 'Cerrah herkesi muayene etti, steril kit ve ilaç bıraktı.',
        moralDelta: 1,
        moraleDelta: 10,
        rewardItems: { sterileKit: 1, antibiotics: 1, bandage: 2 },
      },
    ],
  },
  hastane_olumler: {
    title: 'Telsizdeki Haber',
    description:
      'Sabah telsizinde cemaatin sesi: “Dün gece şehir hastanesinin eczanesi yağmalandı. Jeneratör durdu. Yoğun bakımdaki üç hastamızı kaybettik.” {char} telsizi kapatıyor; kimse konuşmuyor.',
    choices: [
      {
        id: 'itiraf',
        label: 'Ekibe gerçeği anlat',
        summary: '{char} anlattı. Sessizlik uzun sürdü ama kimse yalanla yaşamak zorunda kalmadı.',
        moralDelta: 1,
        moraleDelta: -6,
        factionId: 'church',
        factionDelta: -10,
      },
      {
        id: 'sakla_haberi',
        label: 'Hiçbir şey söyleme',
        summary: '{char} sustu. O günden sonra yemeğini yalnız yedi.',
        moralDelta: -1,
        moraleDelta: -3,
        healthDelta: -5,
      },
    ],
  },
  gencler_ortaklik: {
    title: 'Süpermarketteki Gençler',
    description:
      'Süpermarkette depoyu birlikte açtığınız iki genç kapıda. “Bizim sığınak sizinle takas yapmak istiyor” diyorlar. “Tohumumuz çok, ilacımız yok.”',
    choices: [
      {
        id: 'takas',
        label: 'İlaç karşılığı tohum ve sebze al',
        summary: 'Takas iki tarafı da güldürdü. Gençler yeni bir yol da tarif etti.',
        moralDelta: 1,
        moraleDelta: 6,
        factionId: 'trader',
        factionDelta: 6,
        costItems: { meds: 1 },
        rewardItems: { seeds: 3, vegetables: 3 },
      },
      {
        id: 'hediye',
        label: 'Karşılıksız biraz su ver',
        summary: 'Gençler şaşırdı; giderken bir paket kahve bıraktılar.',
        moralDelta: 2,
        moraleDelta: 5,
        costItems: { cleanWater: 1 },
        rewardItems: { coffee: 1 },
      },
      {
        id: 'simdilik_yok',
        label: 'Şimdilik verecek bir şeyimiz yok',
        summary: 'Gençler anlayışla karşıladı: “Başka zaman.”',
        moralDelta: 0,
        moraleDelta: 1,
      },
    ],
  },
  gencler_lider: {
    title: 'Diğer Sığınağın Lideri',
    description:
      'Süpermarkette silahla kovduğunuz gençlerin sığınağından bir kadın kapıda. Sakin: “Çocuklarımın yiyeceğini aldınız. Ya yarısını geri verirsiniz ya da bundan sonra pazarda kimse sizinle konuşmaz.”',
    choices: [
      {
        id: 'yarisini_ver',
        label: 'Yarısını geri ver',
        summary: 'Kadın konserveleri saydı, başını salladı ve gitti.',
        moralDelta: 1,
        moraleDelta: 2,
        factionId: 'trader',
        factionDelta: 8,
        costItems: { canned: 2, seeds: 1 },
      },
      {
        id: 'reddet_lider',
        label: 'Reddet',
        summary: 'Kadın arkasını döndü. Ertesi gün tüccarlar seninle konuşurken fiyatı yükseltti.',
        moralDelta: -1,
        moraleDelta: -4,
        factionId: 'trader',
        factionDelta: -15,
      },
    ],
  },
  yasli_orgu: {
    title: 'Örgü Atkılar',
    description:
      'Un kuyruğundaki yaşlı kadın kapıda, kolunda bir torba. “Gözlerim iyi görmüyor ama ellerim hatırlıyor” diyor. Torbada herkese bir atkı var.',
    choices: [
      {
        id: 'atkilari_al',
        label: 'Teşekkür et, çay ikram et',
        summary: 'Kadın bir saat oturdu, eski şehri anlattı. Atkılar kış gecelerinde iş görecek.',
        moralDelta: 1,
        moraleDelta: 10,
        factionId: 'church',
        factionDelta: 5,
        rewardItems: { cloth: 3 },
      },
    ],
  },
  yuzbasi_borcu: {
    title: 'Yüzbaşının Borcu',
    description:
      'Devrilen kamyonda yardım ettiğiniz asker artık yüzbaşı. Kapıda bir sandıkla duruyor: “Cephe değişiyor. Garnizon yakında bu mahalleden çekilecek; bunlar size lazım olur.”',
    choices: [
      {
        id: 'sandigi_al',
        label: 'Sandığı al',
        summary: 'Sandıkta mermi, yakıt ve bir zırh yeleği vardı.',
        moralDelta: 0,
        moraleDelta: 6,
        factionId: 'military',
        factionDelta: 8,
        rewardItems: { ammo: 6, fuel: 2, armorVest: 1 },
      },
      {
        id: 'cemaate_yonlendir',
        label: 'Sandığı cemaatin yaralılarına gönder',
        summary: 'Yüzbaşı şaşırdı ama kabul etti. Cemaat bunu duyunca kapına ekmek bıraktı.',
        moralDelta: 3,
        moraleDelta: 8,
        factionId: 'church',
        factionDelta: 15,
        rewardItems: { rawFood: 2 },
      },
    ],
  },
  garnizon_arama: {
    title: 'Garnizon Araması',
    description:
      'Sabah erken saatte Garnizon askerleri sığınağı basıyor: “Çalınan silah sandığını arıyoruz.” Komutan defterine bakıyor; {char}’ın adı yazıyor.',
    choices: [
      {
        id: 'teslim_et_sandik',
        label: 'Sandıktakileri teslim et',
        summary: 'Askerler mermileri ve yakıtı aldı. Komutan uyarıyla yetindi.',
        moralDelta: 1,
        moraleDelta: -4,
        factionId: 'military',
        factionDelta: 10,
        takeItems: { ammo: 6, fuel: 2, weaponParts: 2 },
      },
      {
        id: 'rusvet',
        label: 'Sigarayla rüşvet ver',
        summary: 'Komutan paketi aldı, defteri kapattı.',
        moralDelta: -1,
        moraleDelta: 0,
        costItems: { cigarettes: 2 },
      },
      {
        id: 'inkar',
        label: 'İnkâr et',
        summary: 'Askerler sığınağı altüst etti, bulduklarını götürdü ve {char}’ı sorguda hırpaladı.',
        moralDelta: 0,
        moraleDelta: -8,
        factionId: 'military',
        factionDelta: -10,
        healthDelta: -12,
        takeItems: { ammo: 3, fuel: 1, canned: 2 },
      },
    ],
  },
  aile_mektup: {
    title: 'Şehrin Dışından Bir Mektup',
    description:
      'Bir tüccar buruşuk bir zarf getiriyor. Kontrol noktasından geçirdiğiniz aileden: “Sınırı geçtik. Çocuklar okula başladı. Adınızı sormadık ama her akşam sizi anıyoruz.”',
    choices: [
      {
        id: 'mektubu_oku',
        label: 'Mektubu herkese oku',
        summary: 'Bodrumda uzun zamandır duyulmayan bir şey oldu: biri güldü.',
        moralDelta: 1,
        moraleDelta: 12,
      },
    ],
  },
  cete_teklif: {
    title: 'Çetenin Teklifi',
    description:
      'AVM’de haraç ödediğiniz gözcü kapıda, bu sefer gülümseyerek: “Patron seni sevdi. Bizim için bir paket taşı, kimse sormasın içinde ne var. Karşılığında mermi.”',
    choices: [
      {
        id: 'paketi_tasi',
        label: 'Paketi taşı',
        summary: '{char} paketi kontrol noktasının yanından geçirdi. Kalbi hâlâ hızlı atıyor.',
        moralDelta: -2,
        moraleDelta: -2,
        factionId: 'gang',
        factionDelta: 15,
        rewardItems: { ammo: 5, cigarettes: 2 },
      },
      {
        id: 'nazikce_reddet',
        label: 'Nazikçe reddet',
        summary: 'Gözcü omuz silkti: “Teklif bir kere yapılır.”',
        moralDelta: 0,
        moraleDelta: 0,
        factionId: 'gang',
        factionDelta: -5,
      },
    ],
  },
  cete_hesap: {
    title: 'Çete Hesap Soruyor',
    description:
      'AVM’de dövdüğünüz gözcü, yanında dört adamla kapıda. Yüzündeki morluk hâlâ duruyor. “Ya bedelini ödersin ya da bu gece burada kimse uyumaz.”',
    choices: [
      {
        id: 'bedel_ode',
        label: 'Bedel öde',
        summary: 'Adamlar istediklerini aldı ve gitti.',
        moralDelta: 0,
        moraleDelta: -5,
        factionId: 'gang',
        factionDelta: 10,
        takeItems: { canned: 3, ammo: 3, cigarettes: 2 },
      },
      {
        id: 'direnis',
        label: 'Kapıyı barikatla, direnin',
        summary: 'Gece boyu kapıya taş ve demir yağdı. Sabah {char}’ın kolu sarılıydı ama kapı yerindeydi.',
        moralDelta: 0,
        moraleDelta: 3,
        healthDelta: -20,
        factionId: 'gang',
        factionDelta: -10,
      },
    ],
  },
  kiz_babasi: {
    title: 'Kurtarılan Kızın Babası',
    description:
      'Otoparkta kurtardığınız kızın babası kapıda. Kara borsada tezgâhı olan bir tüccar. “Kızımın hayatına bir fiyat biçemem” diyor, “ama bunu kabul edin.”',
    choices: [
      {
        id: 'hediyeyi_al',
        label: 'Hediyeyi kabul et',
        summary: 'Torbada kahve, pil ve sigara vardı. Lonca seni artık tanıyor.',
        moralDelta: 0,
        moraleDelta: 8,
        factionId: 'trader',
        factionDelta: 18,
        rewardItems: { coffee: 2, battery: 2, cigarettes: 2 },
      },
    ],
  },
  kabus: {
    title: 'Uyku Gelmeyen Gece',
    description:
      '{char} gece yarısı ter içinde uyanıyor. Gözünü kapatınca o anı yeniden görüyor. Sığınakta herkes uyuyor; ya da uyuyor gibi yapıyor.',
    choices: [
      {
        id: 'anlat',
        label: 'Birini uyandır, anlat',
        summary: 'Konuştular, sabaha kadar. Bir kahve paylaşıldı; yük biraz hafifledi.',
        moralDelta: 0,
        moraleDelta: 4,
        costItems: { coffee: 1 },
      },
      {
        id: 'icine_at',
        label: 'Kimseye söyleme',
        summary: '{char} sabaha kadar tavana baktı. Ertesi gün elleri titriyordu.',
        moralDelta: 0,
        moraleDelta: -6,
        healthDelta: -8,
      },
    ],
  },
  kadin_hediye: {
    title: 'Apartmandan Bir Çocuk',
    description:
      'Apartmandaki yaşlı kadının komşusunun oğlu kapıda: “Teyze sizin için gönderdi.” Elinde kocasının av tüfeğinin mermileri ve bir kavanoz turşu.',
    choices: [
      {
        id: 'hediyeyi_al_kadin',
        label: 'Al, teyzeye selam söyle',
        summary: 'Çocuk koşarak gitti. Turşu herkesin yüzünü güldürdü.',
        moralDelta: 0,
        moraleDelta: 8,
        rewardItems: { ammo: 3, canned: 2 },
      },
    ],
  },
  kadin_oldu: {
    title: 'Dördüncü Kattaki Kadın',
    description:
      'Cemaatten bir rahibe kapıda: “Apartmandaki yaşlı kadın donarak ölmüş. Komşular, birinin tüfeğini ve yiyeceğini aldığını gördü. {char} diye birini anıyorlar.”',
    choices: [
      {
        id: 'itiraf_kadin',
        label: 'İtiraf et, yiyecek bağışla',
        summary: '{char} her şeyi anlattı. Rahibe konserveleri aldı, bir şey demeden gitti.',
        moralDelta: 1,
        moraleDelta: -4,
        factionId: 'church',
        factionDelta: 5,
        costItems: { canned: 2 },
      },
      {
        id: 'inkar_kadin',
        label: 'İnkâr et',
        summary: 'Rahibe uzun uzun baktı. Cemaat artık sığınağınızın adını farklı anıyor.',
        moralDelta: -1,
        moraleDelta: -6,
        factionId: 'church',
        factionDelta: -15,
      },
    ],
  },
  cocuk_iyilesti: {
    title: 'İyileşen Çocuk',
    description:
      'Cemaatten bir rahibe, apartmanda bulduğunuz çocukla birlikte kapıda. Çocuğun ateşi düşmüş; size bir resim çizmiş: bodrum, bir soba ve gülen insanlar.',
    choices: [
      {
        id: 'resmi_as',
        label: 'Resmi duvara as',
        summary: 'Rahibe giderken bir torba tohum ve bandaj bıraktı. Resim artık sığınağın duvarında.',
        moralDelta: 1,
        moraleDelta: 12,
        factionId: 'church',
        factionDelta: 8,
        rewardItems: { seeds: 2, bandage: 2 },
      },
    ],
  },
  ogretmen_tesekkur: {
    title: 'Okuldan Gelenler',
    description:
      'Öğretmen ve iki çocuk kapıda. Çocuklar laboratuvarda yaptıkları ilkel bir su filtresini getirmiş: “Fen dersinde öğrendik!”',
    choices: [
      {
        id: 'filtreyi_al',
        label: 'Filtreyi al, çocuklara konserve ver',
        summary: 'Çocuklar konserveleri kucaklayıp koştu. Filtre birkaç bidon suyu temizledi.',
        moralDelta: 1,
        moraleDelta: 10,
        costItems: { canned: 1 },
        rewardItems: { cleanWater: 4 },
      },
      {
        id: 'sadece_al',
        label: 'Teşekkür et, filtreyi al',
        summary: 'Öğretmen gülümsedi. Filtre işe yaradı.',
        moralDelta: 0,
        moraleDelta: 6,
        rewardItems: { cleanWater: 3 },
      },
    ],
  },
  ogretmen_dondu: {
    title: 'Okuldaki Soba',
    description:
      'Telsizde cemaat: “Okul spor salonunda soba söndü. İki çocuk zatürreyle kiliseye getirildi. Kömürü kim aldıysa…” Yayın orada kesiliyor.',
    choices: [
      {
        id: 'odun_gonder',
        label: 'Kiliseye odun gönder',
        summary: 'Odunlar gece kiliseye ulaştı. Kimse kimden geldiğini sormadı.',
        moralDelta: 2,
        moraleDelta: -2,
        factionId: 'church',
        factionDelta: 6,
        costItems: { wood: 3 },
      },
      {
        id: 'sus_okul',
        label: 'Hiçbir şey yapma',
        summary: 'Telsiz susunca bodrumun sessizliği daha da ağırlaştı.',
        moralDelta: -1,
        moraleDelta: -8,
      },
    ],
  },
  firari_arayis: {
    title: 'Firariyi Arayan Devriye',
    description:
      'Garnizon devriyesi kapıda: “Okulda saklanan bir firari arıyoruz. Biri sizin oradan çıktığınızı gördü.” Çavuş kapı aralığından içeri bakıyor.',
    choices: [
      {
        id: 'yalan_soyle',
        label: 'Hiçbir şey görmedim de',
        summary: 'Çavuş inanmadı ama gidecek başka kapılar vardı.',
        moralDelta: 1,
        moraleDelta: 3,
        factionId: 'military',
        factionDelta: -10,
      },
      {
        id: 'yerini_soyle',
        label: 'Yerini söyle',
        summary: 'Devriye okula yöneldi. Çavuş sana bir şişe su uzattı.',
        moralDelta: -2,
        moraleDelta: -6,
        factionId: 'military',
        factionDelta: 12,
        rewardItems: { cleanWater: 2, ammo: 2 },
      },
      {
        id: 'rusvetle_gonder',
        label: 'Sigara ver, başka yere yönlendir',
        summary: 'Çavuş paketi aldı ve “Nehir tarafına bakalım” dedi.',
        moralDelta: 1,
        moraleDelta: 1,
        costItems: { cigarettes: 2 },
      },
    ],
  },
  firari_mektup: {
    title: 'Firarinin Mektubu',
    description:
      'Okul laboratuvarında yerde bir zarf bulunmuş ve cemaat size getirmiş: firari askerin annesine yazdığı, hiç gönderilemeyen mektup. Sonunda “Eve dönüyorum anne” yazıyor.',
    choices: [
      {
        id: 'mektubu_sakla',
        label: 'Mektubu sakla',
        summary: '{char} mektubu bir kutuya koydu. Bazı yükler bırakılmıyor.',
        moralDelta: 0,
        moraleDelta: -6,
      },
      {
        id: 'cemaate_ver',
        label: 'Cemaate ver, annesine ulaştırsınlar',
        summary: 'Rahibe mektubu aldı. “Elimizden geleni yapacağız” dedi.',
        moralDelta: 1,
        moraleDelta: -2,
        factionId: 'church',
        factionDelta: 5,
      },
    ],
  },
  ciftci_duzenli: {
    title: 'Yaşlı Çiftin Sepeti',
    description:
      'Yaşlı çiftin adamı kapıda, bastonuna dayanmış. Sepette yumurta ve birkaç kök sebze. “Karım sizi sordu. İlaç kaldıysa yine takas ederiz.”',
    choices: [
      {
        id: 'yine_takas',
        label: 'Bir ilaç daha ver',
        summary: 'Sepet bodruma indi. Haftalık bir alışkanlık doğuyor.',
        moralDelta: 1,
        moraleDelta: 6,
        costItems: { meds: 1 },
        rewardItems: { rawFood: 3, vegetables: 2 },
      },
      {
        id: 'karsiliksiz',
        label: 'Bu sefer karşılık isteme',
        summary: 'Adam sepeti yine de bıraktı. “Komşuluk böyle olur” dedi.',
        moralDelta: 1,
        moraleDelta: 5,
        rewardItems: { rawFood: 2 },
      },
    ],
  },
  ciftci_oglu: {
    title: 'Çiftin Oğlu',
    description:
      'Yaşlı çiftin oğlu kapıda; boynunda Demir Köprü Çetesinin dövmesi. “Annemin tavuklarını çalan sizmişsiniz. Babam ağladı. Ben ağlamam.”',
    choices: [
      {
        id: 'tazmin_et',
        label: 'Tazmin et',
        summary: 'Oğul yiyecekleri aldı. “Bir daha yaklaşmayın” dedi.',
        moralDelta: 1,
        moraleDelta: -3,
        factionId: 'gang',
        factionDelta: 4,
        takeItems: { rawFood: 3, canned: 1 },
      },
      {
        id: 'kapat',
        label: 'Kapıyı kapat',
        summary: 'Ertesi gün çete sokakta {char}’ın yolunu kesti.',
        moralDelta: -1,
        moraleDelta: -5,
        factionId: 'gang',
        factionDelta: -15,
        healthDelta: -10,
      },
    ],
  },
  ciftci_miras: {
    title: 'Yaşlı Adamın Mirası',
    description:
      'Komşulardan biri haber getiriyor: yaşlı adam karısının yanına gömülmek istemiş, dün gece ölmüş. Size bir not bırakmış: “Aletlerim ve tohumlarım, mezarı kazan dosta.”',
    choices: [
      {
        id: 'mirasi_al',
        label: 'Mirası al',
        summary: 'Kürek, tohum ve bir el feneri. {char} mezarın başına bir taş koydu.',
        moralDelta: 1,
        moraleDelta: 4,
        rewardItems: { shovel: 1, seeds: 3, flashlight: 1 },
      },
    ],
  },
  isci_hediye: {
    title: 'Fabrika İşçileri',
    description:
      'Fabrikada uyardığınız işçilerden biri kapıda, sırtında bir çuval. “O gün bizi kurtardın. Sattığımız makinelerden kalanlar bunlar.”',
    choices: [
      {
        id: 'cuvali_al',
        label: 'Çuvalı al',
        summary: 'Çuvalda parçalar ve devre kartları vardı.',
        moralDelta: 0,
        moraleDelta: 6,
        rewardItems: { parts: 3, electronics: 2 },
      },
    ],
  },
  isci_dul: {
    title: 'Kapıdaki Dul',
    description:
      'Siyahlar giymiş bir kadın kapıda, yanında iki çocuk. “Kocam fabrikada vuruldu” diyor. “Biri işaret vermiş. Ben sadece çocuklarım için yiyecek istiyorum.” Kim olduğunuzu bilmiyor.',
    choices: [
      {
        id: 'yiyecek_ver_dul',
        label: 'Yiyecek ver',
        summary: 'Kadın konserveleri aldı. {char} gözlerine bakamadı.',
        moralDelta: 2,
        moraleDelta: -2,
        costItems: { canned: 2 },
      },
      {
        id: 'kapiyi_kapat_dul',
        label: 'Kapıyı kapat',
        summary: 'Çocuklardan birinin sesi uzun süre kulaklarda kaldı.',
        moralDelta: -2,
        moraleDelta: -9,
      },
    ],
  },
  klor_minnet: {
    title: 'Aşağıdaki Sığınaktan',
    description:
      'Fabrikanın altındaki sığınaktan üç kişi kapıda. “Vanayı kapatan sendin” diyorlar {char}’a. “Çocuklarımız o gece orada uyuyordu.”',
    choices: [
      {
        id: 'minneti_kabul',
        label: 'İçeri buyur et',
        summary: 'Su, konserve ve bir sobadan arta kalan odun getirmişlerdi. Bir ittifak doğdu.',
        moralDelta: 1,
        moraleDelta: 10,
        rewardItems: { cleanWater: 3, canned: 3, wood: 2 },
      },
    ],
  },
  klor_olum: {
    title: 'Klor Haberi',
    description:
      'Telsizde: “Fabrika altındaki sığınakta gaz zehirlenmesi. Altı kişi hastanede.” {char} başını ellerinin arasına alıyor.',
    choices: [
      {
        id: 'hastaneye_ilac',
        label: 'Hastaneye ilaç gönder',
        summary: 'İlaçlar gitti. Vicdan bir ilaçla susmaz ama…',
        moralDelta: 1,
        moraleDelta: -4,
        factionId: 'church',
        factionDelta: 6,
        costItems: { antibiotics: 1, painkillers: 1 },
      },
      {
        id: 'hicbir_sey',
        label: 'Hiçbir şey yapma',
        summary: 'Herkes telsizi duydu. Kimse bir şey demedi; demeleri gerekmiyordu.',
        moralDelta: -1,
        moraleDelta: -10,
      },
    ],
  },
  asker_ihbar: {
    title: 'Pusula',
    description:
      'Garnizon subayı kapıda, elinde düşman pusulasıyla: “Bu sizin kapının önünde bulundu. Düşmana yardım edenleri biliyoruz.” Arkasında iki asker.',
    choices: [
      {
        id: 'acikla',
        label: 'Yaralı birine su verdiğini anlat',
        summary: 'Subay bir süre düşündü: “İnsanlık suç değil. Ama bir dahakine bize haber verin.”',
        moralDelta: 1,
        moraleDelta: 0,
        factionId: 'military',
        factionDelta: -5,
      },
      {
        id: 'rusvet_asker',
        label: 'Rüşvet ver',
        summary: 'Subay paketleri aldı, pusulayı da yanında götürdü.',
        moralDelta: -1,
        moraleDelta: 0,
        costItems: { cigarettes: 2 },
      },
    ],
  },
  anne_doner: {
    title: 'Bebekli Annenin Dönüşü',
    description:
      'Kapıya su ve yiyecek verdiğiniz kadın, bebeği kucağında. Bebek gülüyor. “Kocam garnizonda aşçı” diyor, “size bunları yolladı.”',
    choices: [
      {
        id: 'torbayi_al',
        label: 'Torbayı al, bebeği sev',
        summary: 'Torbada konserve, kahve ve bir parça yağ vardı. Bebek {char}’ın parmağını bırakmadı.',
        moralDelta: 0,
        moraleDelta: 12,
        factionId: 'military',
        factionDelta: 6,
        rewardItems: { canned: 3, coffee: 1, meal: 2 },
      },
    ],
  },
  cete_ikinci_hafta: {
    title: 'İkinci Hafta',
    description:
      'Çetenin adamları yine kapıda, bu sefer üç kişiler. “Fiyat arttı: beş konserve. Mahalle tehlikeli, koruma pahalı.”',
    choices: [
      {
        id: 'yine_ode',
        label: 'Yine öde',
        summary: 'Konserveler gitti. Haraç bir kez başlayınca durmaz.',
        moralDelta: 0,
        moraleDelta: -6,
        factionId: 'gang',
        factionDelta: 6,
        costItems: { canned: 5 },
      },
      {
        id: 'artik_yeter',
        label: 'Artık yeter, reddet',
        summary: 'Adamlar tehditler savurarak gitti. Ekip ilk kez birlikte bir şeye karşı durdu.',
        moralDelta: 0,
        moraleDelta: 5,
        factionId: 'gang',
        factionDelta: -18,
      },
    ],
  },
  cete_baskini: {
    title: 'Gece Saldırısı',
    description:
      'Haraç vermeyi reddettiğiniz çete gece geliyor. Kapıya molotof atılıyor, pencereden biri içeri girmeye çalışıyor. {char} ilk uyanan.',
    choices: [
      {
        id: 'savun',
        label: 'Kapıda savun',
        summary: '{char} kapıyı tuttu, ekip yangını söndürdü. Sabah kapı kara ama yerinde.',
        moralDelta: 0,
        moraleDelta: 4,
        healthDelta: -15,
        takeItems: { cleanWater: 1 },
      },
      {
        id: 'erzagi_ver',
        label: 'Erzak torbasını pencereden at',
        summary: 'Torbayı alıp gittiler. Kimse yaralanmadı.',
        moralDelta: 0,
        moraleDelta: -6,
        takeItems: { canned: 3, rawFood: 2 },
      },
    ],
  },
  aile_ac_kaldi: {
    title: 'Zulası Boşalan Aile',
    description:
      'Zulasını boşalttığınız aileden baba, sokakta {char}’a yaklaşıyor. Tanımıyor. “Kızım iki gündür yemedi. Bir şey var mı?”',
    choices: [
      {
        id: 'geri_ver_aile',
        label: 'Aldıklarının bir kısmını geri ver',
        summary: 'Adam şaşırdı. {char} hiçbir şey açıklamadı.',
        moralDelta: 2,
        moraleDelta: 2,
        costItems: { canned: 2 },
      },
      {
        id: 'yok_de',
        label: 'Yok de',
        summary: 'Adam başını eğip gitti.',
        moralDelta: -1,
        moraleDelta: -7,
      },
    ],
  },
  multeci_minnet: {
    title: 'Eczacının Minneti',
    description:
      'Tipide içeri aldığınız anne kapıda; çocuğun ateşi düşmüş. “Eski çalıştığım kliniğin bodrum anahtarını saklıyordum” deyip ağır bir çanta uzatıyor.',
    choices: [
      {
        id: 'cantayi_al',
        label: 'Çantayı al ve teşekkür et',
        summary: 'Çantadan antibiyotik, bandaj ve sıcak konserve çıktı. Soğuk gecedeki fedakârlık karşılığını buldu.',
        moralDelta: 1,
        moraleDelta: 10,
        rewardItems: { antibiotics: 2, bandage: 2, canned: 2, charcoal: 2 },
      },
    ],
  },
  donmus_kapikolu: {
    title: 'Sabah Ayazında Haber',
    description:
      'Karşı binadan bir komşu kapıya vurup sertçe bakıyor: “Dün gece kapıdan çevirdiğiniz kadın ve çocuk yan sokaktaki yıkıntıda donmak üzereyken bulundu. Herkes duydu.”',
    choices: [
      {
        id: 'sessiz_kal',
        label: 'Sessizce kapıyı kapat',
        summary: 'Sığınakta gün boyu kimse kimsenin yüzüne bakmadı; komşular artık mesafeli.',
        moralDelta: -1,
        moraleDelta: -10,
        factionId: 'church',
        factionDelta: -10,
      },
      {
        id: 'ilac_yolla',
        label: 'Hemen ilaç ve yakıt gönder',
        summary: 'Geç de olsa bir paket gönderdin; ekipteki ağırlık bir nebze hafifledi.',
        moralDelta: 1,
        moraleDelta: -2,
        costItems: { meds: 1, wood: 2 },
      },
    ],
  },
  mahalle_nobeti: {
    title: 'Komşuların Uyarısı',
    description:
      'Su paylaştığınız komşular nefes nefese kapıda: “Aşağı caddede yağmacılar toplanıyor, sizin sokağa bakıyorlardı. Biz gürültü çıkarıp dikkatlerini dağıttık, bunları da yoldan topladık.”',
    choices: [
      {
        id: 'uyariyi_al',
        label: 'Bilgiyi ve erzağı kabul et',
        summary: 'Komşuların nöbeti sayesinde yakıt ve konserve kazandınız, ekip moral buldu.',
        moralDelta: 1,
        moraleDelta: 9,
        rewardItems: { wood: 3, canned: 2, ammo: 2 },
      },
    ],
  },
  gece_sabotaj: {
    title: 'Avluda Sabotaj',
    description:
      'Su vermediğiniz öfkeli komşulardan birkaçı gece karanlığında avluya sızmış. Sabah çıktığınızda dışarıdaki bidonlar devrilmiş, odun yığınından bir kısım götürülmüş.',
    choices: [
      {
        id: 'hasari_topla',
        label: 'Kalanları topla ve nöbeti sıkılaştır',
        summary: 'Bir miktar su ve yakıt kaybedildi; {char} dış kapıyı yeniden sürgüledi.',
        moralDelta: 0,
        moraleDelta: -7,
        takeItems: { cleanWater: 2, wood: 2 },
      },
    ],
  },
  salgin_kuryesi: {
    title: 'Kuryenin Şifreli Paketi',
    description:
      'Tedavi ettiğiniz kurye toparlanmış; ayrılırken şifreli telsiz frekanslarını ve acil tıbbi zulayı teslim ediyor. “Bu şehirde hâlâ insan kalanlar varmış.”',
    choices: [
      {
        id: 'paketi_al',
        label: 'Tıbbi zulayı ve erzağı al',
        summary: 'Steril malzeme, ilaç ve konserve depoya eklendi.',
        moralDelta: 1,
        moraleDelta: 8,
        factionId: 'trader',
        factionDelta: 10,
        rewardItems: { antibiotics: 1, meds: 2, canned: 2, fuel: 1 },
      },
    ],
  },
  ultimatom_saldirisi: {
    title: 'Sözlerini Tuttular: Gece Baskını',
    description:
      'İki gece önce kovduğunuz silahlı çete gece yarısı avluya daldı. Kapıya levyelerle yükleniyorlar, içeride barut ve duman kokusu var. {char} savunma hattında.',
    choices: [
      {
        id: 'sert_direnis',
        label: 'Sonuna kadar diren, eşyaları verme',
        summary: 'Sert çatışmada yaralar alındı ve mermi yakıldı ama çete geri çekilmek zorunda kaldı.',
        moralDelta: 1,
        moraleDelta: 5,
        healthDelta: -18,
        takeItems: { ammo: 3, bandage: 1 },
      },
      {
        id: 'zuladan_ver',
        label: 'Çatışmayı kes, erzak ve yakıtı atıp kurtul',
        summary: 'Ekibin canını korudun ama çete kışlık deponun ciddi bir bölümünü sırtlayıp gitti.',
        moralDelta: 0,
        moraleDelta: -9,
        takeItems: { canned: 4, wood: 4, antibiotics: 1 },
      },
    ],
  },
  ateskes_sinyali: {
    title: 'Gözlemci İkmal Paketi',
    description:
      'Yaktığınız işaret ateşi işe yaradı! Kuzey koridorundan geçen yardım aracı sokağın başına erzak ve yakıt sandığı bıraktı.',
    choices: [
      {
        id: 'yardimi_al',
        label: 'Sandığı sığınağa çek',
        summary: 'Son haftaya girerken konserve, temiz su, kömür ve antibiyotik elinize ulaştı.',
        moralDelta: 1,
        moraleDelta: 12,
        rewardItems: { canned: 3, cleanWater: 3, charcoal: 3, antibiotics: 1 },
      },
    ],
  },
};

/** Bir hafıza kaydının tonu, kararın sicil etkisinden çıkar. */
export function memoryTone(moralDelta: number): 'kind' | 'cruel' | 'neutral' {
  return moralDelta > 0 ? 'kind' : moralDelta < 0 ? 'cruel' : 'neutral';
}

/** Addaki son ünlü (ünlü uyumu için); ünlü yoksa kalın 'a' sayılır. */
function lastVowel(word: string): string {
  const m = word.toLocaleLowerCase('tr').match(/[aeıioöuü](?=[^aeıioöuü]*$)/);
  return m ? m[0] : 'a';
}

/**
 * Özel ada Türkçe hâl eki getirir: ilgi (ın), belirtme (ı), yönelme (a).
 * Ünlü uyumu ve kaynaştırma harfleriyle: Elif’in, Sevgi’nin, Tuna’yı, Mert’e, Hasan’a.
 */
export function nameWithCase(name: string, kind: 'ın' | 'ı' | 'a'): string {
  const v = lastVowel(name);
  const endsVowel = /[aeıioöuü]$/i.test(name);
  if (kind === 'a') return `${name}’${endsVowel ? 'y' : ''}${'aıou'.includes(v) ? 'a' : 'e'}`;
  const narrow = v === 'a' || v === 'ı' ? 'ı' : v === 'e' || v === 'i' ? 'i' : v === 'o' || v === 'u' ? 'u' : 'ü';
  if (kind === 'ı') return `${name}’${endsVowel ? 'y' : ''}${narrow}`;
  return `${name}’${endsVowel ? 'n' : ''}${narrow}n`;
}

/**
 * Metindeki {char} yerine ilk adı koyar ("Dr." unvanı atlanır). Şablondaki {char}’ın / {char}’ı / {char}’a
 * ekleri addaki ünlü uyumuna göre yeniden çekilir.
 */
export function fillChar(text: string, charName: string): string {
  const first = charName.replace(/^Dr\.\s*/, '').split(' ')[0] || charName;
  return text
    .replace(/\{char\}['’](ın|ı|a)(?![a-zçğıöşü])/g, (_m, k: 'ın' | 'ı' | 'a') => nameWithCase(first, k))
    .replaceAll('{char}', first);
}

/** Basit ve deterministik bir karma: aynı gün aynı karar hep aynı sonucu verir. */
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
