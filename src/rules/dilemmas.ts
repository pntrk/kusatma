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
        rewardItems: { wood: 2, charcoal: 2 },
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
      'Kimya laboratuvarında, kolunda Garnizon bandı olan genç bir asker saklanıyor. Titreyerek “Cepheye geri dönmem, beni görmedin” diyor. Tabancası yerde duruyor.',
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
  // ---------------------------------------------------------- Yaşlı çiftin evi
  {
    id: 'tavuklar',
    locationId: 'elderly',
    notAfter: ['donmus_toprak'],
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
    minDay: 18,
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
  // ------------------------------------------------ Kuşatma uzadıkça (geç sahneler)
  // Bu sahneler belli bir günden sonra çıkar; şehrin sertleşen gecelerini ve
  // ateşkese doğru değişen havayı anlatır.
  {
    id: 'okul_yoklama',
    locationId: 'school',
    minDay: 4,
    title: 'Yoklama Defteri',
    description:
      'Müdür odasının yerdeki camları arasında on yaşlarında bir kız, sınıf yoklama defterlerini tek tek karıştırıyor. “Ağabeyimin adının yanına ‘nakil’ yazmışlar mı, bakıyorum” diyor. Defterlerin kâğıdı kuru; bir sobayı iki gece yakar.',
    choices: [
      {
        id: 'birlikte_ara',
        label: 'Onunla birlikte ara',
        summary: '{char} fenerle sayfaları tuttu. Adın yanında “Batı yakasına nakil” yazıyordu. Kız defteri göğsüne bastırıp gitti.',
        moralDelta: 1,
        moraleDelta: 6,
        memory: '{char}, okulda bir kızın ağabeyinin adını yoklama defterinde bulmasına yardım etti.',
      },
      {
        id: 'yiyecek_ver',
        label: 'Ona bir konserve ver, eve yolla',
        summary: 'Kız konserveyi cebine koydu ve karanlık koridorda koşarak kayboldu.',
        moralDelta: 2,
        moraleDelta: 5,
        factionId: 'church',
        factionDelta: 5,
        costItems: { canned: 1 },
      },
      {
        id: 'defterleri_al',
        label: 'Defterleri yakacak olarak al',
        summary: '{char} defterleri çantaya doldurdu. Kız boş rafın önünde kaldı; kimse yolda konuşmadı.',
        moralDelta: -1,
        moraleDelta: -5,
        rewardItems: { wood: 2 },
        memory: '{char}, okulda bir kızın aradığı yoklama defterlerini yakmak için aldı.',
      },
    ],
  },
  {
    id: 'cati_telsizcisi',
    locationId: 'apartment',
    minDay: 9,
    title: 'Çatıdaki Telsizci',
    description:
      'Apartmanın çatı katında yaşlı bir radyo amatörü, her gece şehirde hayatta kalanların adlarını kuşatma dışındaki akrabalarına okuyor. Akü bitmek üzere. {char}’ı görünce mikrofonu bırakmadan soruyor: “Sizden kimin adını okuyayım?”',
    choices: [
      {
        id: 'aku_ver',
        label: 'Akü ver, ekibin adlarını okusun',
        summary: 'Yaşlı adam ekibin adlarını tek tek, harf harf okudu. Hoparlörden cızırtıdan başka cevap gelmedi; şimdilik.',
        moralDelta: 1,
        moraleDelta: 8,
        costItems: { battery: 1 },
        memory: '{char}, çatıdaki telsizciye akü verdi; ekibin adları kuşatmanın dışına okundu.',
        echo: { scene: 'telsizci_haber', minDays: 4, maxDays: 9, chance: 0.85 },
      },
      {
        id: 'sadece_dinle',
        label: 'Bir süre oturup dinle',
        summary: '{char} yarım saat başka sığınakların adlarını dinledi. Dönüşte kimse bir şey sormadı ama herkes sordu.',
        moralDelta: 0,
        moraleDelta: 3,
      },
      {
        id: 'telsizi_sok',
        label: 'Telsizi parçaları için sök',
        summary: '{char} cihazı söktü. Yaşlı adam itiraz etmedi; yalnızca listesini katlayıp cebine koydu.',
        moralDelta: -2,
        moraleDelta: -7,
        rewardItems: { electronics: 2, battery: 1 },
        memory: '{char}, çatıdaki telsizcinin cihazını parçaları için söktü.',
      },
    ],
  },
  {
    id: 'kan_torbasi',
    locationId: 'hospital',
    minDay: 12,
    title: 'Kan Torbası',
    description:
      'Çocuk servisinde tek bir hemşire kalmış. Şarapnel yarası olan bir oğlan çocuğu kan kaybediyor; soğutucuda kan yok. “Sıfır Rh negatif biri lazım” diyor, “ya da en azından şu aküyü bırakmayın, soğutucu durursa ilaçlar da gider.” {char}, kolundaki eski kan bağışı bandını hatırlıyor.',
    choices: [
      {
        id: 'kan_ver',
        label: 'Kan ver',
        summary: '{char} sedyeye uzandı. Sabaha karşı çocuğun dudaklarına renk geldi; {char} ise dönüşte iki kez durup soluklandı.',
        moralDelta: 2,
        moraleDelta: 9,
        factionId: 'church',
        factionDelta: 10,
        healthDelta: -14,
        memory: '{char}, hastanede yaralı bir çocuğa kan verdi.',
        echo: { scene: 'hemsire_donus', minDays: 3, maxDays: 7, chance: 0.85 },
      },
      {
        id: 'ilac_takas',
        label: 'Ağrı kesici karşılığı bandaj iste',
        summary: 'Hemşire yorgun bir başla kabul etti; bandajları sayarak verdi.',
        moralDelta: 0,
        moraleDelta: 0,
        costItems: { painkillers: 1 },
        rewardItems: { bandage: 2 },
      },
      {
        id: 'akuyu_al',
        label: 'Soğutucunun aküsünü sök',
        summary: '{char} aküyü kucaklayıp merdivenlere yürüdü. Arkasında soğutucunun kompresörü son kez tıkırdadı.',
        moralDelta: -3,
        moraleDelta: -9,
        factionId: 'church',
        factionDelta: -10,
        rewardItems: { battery: 2, antibiotics: 1 },
        memory: '{char}, çocuk servisindeki ilaç soğutucusunun aküsünü söktü.',
      },
    ],
  },
  {
    id: 'yanan_magaza',
    locationId: 'mall',
    minDay: 18,
    title: 'Yanan Elektronik Mağazası',
    description:
      'AVM’nin ikinci katında bir mağaza için için yanıyor. Devrilen rafların altında bir adam sıkışmış; yanında pil ve telsiz dolu bir çuval var. Duman tavana birikiyor, {char}’ın bir iki dakikası var.',
    choices: [
      {
        id: 'adami_kurtar',
        label: 'Rafı kaldır, adamı çıkar',
        summary: '{char} rafı omzuyla kaldırdı, adamı dumanın dışına sürükledi. Adam öksürürken çuvaldan iki pil uzattı.',
        moralDelta: 2,
        moraleDelta: 7,
        healthDelta: -8,
        rewardItems: { battery: 1, electronics: 1 },
        memory: '{char}, yanan AVM mağazasında rafın altında kalan bir adamı kurtardı.',
        echo: { scene: 'kurtarilan_tamirci', minDays: 4, maxDays: 8, chance: 0.75 },
      },
      {
        id: 'cuvali_al',
        label: 'Çuvalı al ve çık',
        summary: '{char} çuvalı sırtladı. Merdiven boşluğunda arkasından gelen sesi duymamaya çalıştı.',
        moralDelta: -3,
        moraleDelta: -10,
        rewardItems: { battery: 3, electronics: 2 },
        memory: '{char}, yanan mağazada sıkışan bir adamı bırakıp çuvalını aldı.',
      },
      {
        id: 'geri_cekil',
        label: 'Duman çok, geri çekil',
        summary: '{char} gözleri yanarak merdivenlere döndü. Kimse onu suçlamadı.',
        moralDelta: 0,
        moraleDelta: -2,
      },
    ],
  },
  {
    id: 'piyano',
    locationId: 'elderly',
    notAfter: ['donmus_toprak'],
    minDay: 20,
    title: 'Son Konser',
    description:
      'Yaşlı çiftin salonunda piyano var. Adam baltayı kaldırmış ama indiremiyor: “Elli yıl bunun başında ders verdim. Ama karım üşüyor.” Kadın, “Önce bir şey çal” diyor. {char} kapıda duruyor.',
    choices: [
      {
        id: 'odun_ver',
        label: 'Odunumuzdan ver, piyano kalsın',
        summary: 'Adam o gece son kez çaldı. {char} dönüşte melodiyi ıslıkla çalıp durdu.',
        moralDelta: 2,
        moraleDelta: 8,
        costItems: { wood: 3 },
        memory: '{char}, yaşlı çiftin piyanosu yakılmasın diye odunumuzdan verdi.',
        echo: { scene: 'piyano_mektup', minDays: 5, maxDays: 10, chance: 0.7 },
      },
      {
        id: 'kirmaya_yardim',
        label: 'Önce dinle, sonra kırmasına yardım et',
        summary: 'Adam bir parça çaldı, sonra {char} ile birlikte kapağı söktüler. Soba harlandı; kimse konuşmadı.',
        moralDelta: 1,
        moraleDelta: 2,
        rewardItems: { scrap: 1 },
      },
      {
        id: 'teli_al',
        label: 'Telleri ve tahtayı kendine al',
        summary: '{char} piyanoyu söküp tahtasını ve tellerini çantaya doldurdu. Kadın battaniyeye sarınıp pencereye döndü.',
        moralDelta: -3,
        moraleDelta: -10,
        rewardItems: { wood: 3, scrap: 2 },
        memory: '{char}, üşüyen yaşlı çiftin piyanosunu kendi sobamız için söktü.',
      },
    ],
  },
  {
    id: 'son_un_cuvali',
    locationId: 'supermarket',
    minDay: 26,
    title: 'Son Un Çuvalı',
    description:
      'Boş rafların arasında iki sığınaktan adamlar tek bir un çuvalının başında birbirine silah doğrultmuş. Birinin arkasında zayıf bir kadın ve iki çocuk var. {char} karanlıktan çıkınca iki namlu birden ona dönüyor.',
    choices: [
      {
        id: 'araya_gir',
        label: 'Silahını indir, çuvalı üçe böl',
        summary: '{char} bıçakla çuvalı üçe ayırdı. Kimse ateş etmedi; biri giderken omzuna dokundu.',
        moralDelta: 2,
        moraleDelta: 6,
        healthDelta: -4,
        rewardItems: { rawFood: 2 },
        memory: '{char}, süpermarkette iki sığınağın un kavgasını kan dökülmeden böldü.',
      },
      {
        id: 'guclu_tarafa_gec',
        label: 'Silahlı tarafa katıl, payını al',
        summary: 'Kadın ve çocuklar karanlığa çekildi. Çuvalın yarısı sırtında, {char} geri dönmeden yürüdü.',
        moralDelta: -2,
        moraleDelta: -6,
        factionId: 'gang',
        factionDelta: 8,
        rewardItems: { rawFood: 4, canned: 1 },
        memory: '{char}, son un çuvalı için çocuklu bir ailenin karşısında silahlılara katıldı.',
        echo: { scene: 'aile_kapida_un', minDays: 3, maxDays: 6, chance: 0.7 },
      },
      {
        id: 'sessizce_cik',
        label: 'Ellerini kaldır, geri çekil',
        summary: '{char} geri geri yürüdü. Arkasında bir süre bağrışmalar, sonra tek bir el silah sesi geldi.',
        moralDelta: 0,
        moraleDelta: -4,
      },
    ],
  },
  {
    id: 'cephane_atolyesi',
    locationId: 'factory',
    minDay: 26,
    title: 'Çocukların Fişek Atölyesi',
    description:
      'Fabrikanın kazan dairesinde Demir Köprü Çetesi bir fişek atölyesi kurmuş. Barut tartanlar on üç yaşından büyük değil. Bekçi uyuyor. {char} kapıdan içeriye bakıyor; çocuklardan biri parmağını dudağına götürüyor.',
    choices: [
      {
        id: 'cocuklari_kacir',
        label: 'Çocukları arka kapıdan kaçır',
        summary: '{char} dört çocuğu tek sıra halinde kanaldan çıkardı. Arkalarında bekçinin küfürleri yankılandı.',
        moralDelta: 3,
        moraleDelta: 10,
        factionId: 'gang',
        factionDelta: -18,
        memory: '{char}, çetenin fişek atölyesinden dört çocuğu kaçırdı.',
        echo: { scene: 'atolye_cocuklari', minDays: 3, maxDays: 7, chance: 0.8 },
      },
      {
        id: 'fisek_satin_al',
        label: 'Bekçiyi uyandır, konserveyle fişek al',
        summary: 'Bekçi konserveleri sayıp bir avuç fişek verdi. Çocuklar başlarını kaldırmadı.',
        moralDelta: -1,
        moraleDelta: -3,
        factionId: 'gang',
        factionDelta: 6,
        costItems: { canned: 2 },
        rewardItems: { ammo: 4 },
      },
      {
        id: 'gormezden_gel',
        label: 'Görmemiş gibi yap',
        summary: '{char} kapıyı aralık bıraktığı gibi uzaklaştı. Barut kokusu dönüş yolunda da üstündeydi.',
        moralDelta: 0,
        moraleDelta: -3,
      },
    ],
  },
  {
    id: 'kapi_yarali_yagmaci',
    locationId: 'home',
    minDay: 27,
    title: 'Kapının Önündeki Yağmacı',
    description:
      'Şafakta {char} kapıyı araladığında merdivenlerde bir genç yatıyor: yüzünde kurum, bacağında turnike. Dün gece sokakta çatışan yağmacılardan biri; arkadaşları onu bırakıp kaçmış. Gözlerini açıyor: “Su…”',
    choices: [
      {
        id: 'yarasini_sar',
        label: 'İçeri al, yarasını sar',
        summary: '{char} genci merdiven altına taşıyıp sardı. Akşama doğru kendi ayaklarıyla gitti; giderken kapının sayısını ezberledi.',
        moralDelta: 2,
        moraleDelta: -2,
        costItems: { bandage: 1 },
        memory: '{char}, kapının önüne düşen yaralı bir yağmacının yarasını sardı.',
        echo: { scene: 'yagmaci_borcu', minDays: 3, maxDays: 6, chance: 0.8 },
      },
      {
        id: 'sorgula_birak',
        label: 'Su ver, ekibini sorgula, sonra bırak',
        summary: 'Genç, ekibinin hangi sokaktan geldiğini anlattı. {char} ona bir yudum su verip kapıyı kapattı.',
        moralDelta: 0,
        moraleDelta: 2,
        costItems: { cleanWater: 1 },
      },
      {
        id: 'ustunu_ara',
        label: 'Üstünü ara, merdivende bırak',
        summary: '{char} gencin kemerindeki fişekleri ve bıçağı aldı. Öğlene doğru merdiven boşalmıştı.',
        moralDelta: -2,
        moraleDelta: -5,
        rewardItems: { ammo: 2, cloth: 1 },
        memory: '{char}, kapının önündeki yaralı yağmacının üstünü arayıp onu merdivende bıraktı.',
      },
    ],
  },
  {
    id: 'tahliye_listesi',
    locationId: 'checkpoint',
    minDay: 34,
    title: 'Tahliye Listesi',
    description:
      'Kontrol noktasında bir teğmen, ateşkesle birlikte kalkacak ilk sivil konvoy için liste yazıyor. “Otuz koltuk var” diyor. “Bana bir şey getiren listeye girer. Ya da… nehir kıyısında silah saklayan bir sığınak biliyorsan, ona da bir koltuk.” {char}’ın aklına çatıdaki yaşlılar, okuldaki çocuklar geliyor.',
    choices: [
      {
        id: 'yaslilari_yazdir',
        label: 'Kendi yerine mahallenin yaşlılarını yazdır',
        summary: '{char} üç ismi heceleyerek söyledi. Teğmen kalemini bir an durdurup baktı, sonra yazdı.',
        moralDelta: 2,
        moraleDelta: 6,
        factionId: 'military',
        factionDelta: 3,
        memory: '{char}, tahliye listesine kendi yerine mahallenin yaşlılarını yazdırdı.',
        echo: { scene: 'konvoy_sabahi', minDays: 3, maxDays: 6 },
      },
      {
        id: 'rusvet',
        label: 'Sigarayla ekibin adlarını yazdır',
        summary: 'Teğmen paketleri cebine koydu ve ekibin adlarını listenin başına yazdı.',
        moralDelta: -1,
        moraleDelta: 6,
        factionId: 'military',
        factionDelta: 6,
        costItems: { cigarettes: 3 },
        memory: '{char}, tahliye listesine ekibin adlarını rüşvetle yazdırdı.',
      },
      {
        id: 'siginagi_sat',
        label: 'Silah saklayan sığınağın yerini söyle',
        summary: '{char} haritada bir noktayı gösterdi. Teğmen gülümsedi, bir kutu fişek ve konserve uzattı.',
        moralDelta: -3,
        moraleDelta: -6,
        factionId: 'military',
        factionDelta: 14,
        rewardItems: { ammo: 4, canned: 2 },
        memory: '{char}, garnizona başka bir sığınağın yerini sattı.',
        echo: { scene: 'ihbarin_bedeli', minDays: 2, maxDays: 5, chance: 0.8 },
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
        takeItems: { antibiotics: 2, painkillers: 1 },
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
        takeItems: { canned: 2, seeds: 1 },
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
        takeItems: { canned: 2 },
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
        takeItems: { wood: 3 },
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
        takeItems: { antibiotics: 1, painkillers: 1 },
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
        takeItems: { canned: 5 },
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
        takeItems: { canned: 2 },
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
  // ------------------------------------------------ Geç sahnelerin geri dönüşleri
  telsizci_haber: {
    title: 'Cızırtının İçinden Bir Ses',
    description:
      'Çatıdaki telsizci merdivenleri güçlükle inmiş, kapıda soluk soluğa: “Dün gece biri cevap verdi! Batı yakasından. Sizden {char}’ın adını duyunca ağlamış.” Elinde, karşı yakadan gelen mesajı yazdığı bir kâğıt var.',
    choices: [
      {
        id: 'mesaji_oku',
        label: 'Mesajı herkesin önünde oku',
        summary: 'Kâğıtta yalnızca dört kelime vardı: “Yaşıyoruz. Bekliyoruz. Dayanın.” Bodrumda o gece kimse erken yatmadı.',
        moralDelta: 0,
        moraleDelta: 12,
      },
      {
        id: 'yayina_aku',
        label: 'Yayın sürsün diye bir akü daha ver',
        summary: 'Yaşlı adam aküyü kucaklayıp gitti. O geceden sonra her yayın sığınağın adıyla başladı.',
        moralDelta: 1,
        moraleDelta: 14,
        factionId: 'church',
        factionDelta: 4,
        costItems: { battery: 1 },
      },
    ],
  },
  hemsire_donus: {
    title: 'Hemşirenin Ziyareti',
    description:
      'Çocuk servisindeki hemşire kapıda; yanında koltuk değnekli bir oğlan. “Ayağa kalktı” diyor. “Hastaneden son çıkan kutuyu size getirdim. {char} nasıl, kan değerleri düzeldi mi?”',
    choices: [
      {
        id: 'kiti_al',
        label: 'Kutuyu minnetle al',
        summary: 'Kutuda steril bir cerrahi kit vardı. Oğlan giderken {char}’ın elini sıktı.',
        moralDelta: 0,
        moraleDelta: 8,
        rewardItems: { sterileKit: 1 },
      },
      {
        id: 'servise_birak',
        label: 'Kiti servise geri gönder',
        summary: 'Hemşire bir an duraksadı, sonra kutuyu geri aldı. “Bunu unutmayacağız” dedi.',
        moralDelta: 1,
        moraleDelta: 6,
        factionId: 'church',
        factionDelta: 8,
      },
    ],
  },
  kurtarilan_tamirci: {
    title: 'Dumandan Çıkan Adam',
    description:
      'AVM’de rafın altından çekilen adam kapıda, ellerinde yanık izleri. “Elektronikçiydim” diyor. “Size borcum var. Bir gece bende kalan parçalarla telsizinizi, fenerinizi toplarım.”',
    choices: [
      {
        id: 'parcalari_al',
        label: 'Teklifini kabul et',
        summary: 'Adam sabaha kadar bodrumun köşesinde lehim kokusu içinde çalıştı; giderken bir masa dolusu parça bıraktı.',
        moralDelta: 0,
        moraleDelta: 6,
        rewardItems: { electronics: 2, parts: 2, battery: 1 },
      },
      {
        id: 'borcu_sil',
        label: '“Borcun yok” de, gönder',
        summary: 'Adam başını sallayıp gitti. Birkaç gün sonra mahallede sığınağın adı iyi anılıyordu.',
        moralDelta: 1,
        moraleDelta: 4,
        factionId: 'trader',
        factionDelta: 8,
      },
    ],
  },
  piyano_mektup: {
    title: 'Notalı Mektup',
    description:
      'Kapının altından bir zarf atılmış. İçinde, yaşlı adamın titrek eliyle yazdığı bir nota kâğıdı ve kısa bir not: “Karım geçen gece uykusunda gitti. Son duyduğu şey o melodiydi. Piyanoyu size bırakıyorum; kışı onunla geçirin.”',
    choices: [
      {
        id: 'piyanoyu_getir',
        label: 'Piyanoyu sökmeye git',
        summary: '{char} piyanoyu parça parça taşıdı. Nota kâğıdı sobanın üstündeki duvara iğnelendi.',
        moralDelta: 0,
        moraleDelta: 4,
        rewardItems: { wood: 4, scrap: 2 },
      },
      {
        id: 'cenazeye_git',
        label: 'Önce cenazeye git',
        summary: '{char} ve iki kişi donmuş toprağı birlikte kazdı. Dönüşte kimse konuşmadı ama herkes yan yana yürüdü.',
        moralDelta: 1,
        moraleDelta: 7,
        factionId: 'church',
        factionDelta: 6,
      },
    ],
  },
  aile_kapida_un: {
    title: 'Un Kokusu',
    description:
      'Süpermarketteki kadın kapıda, yanında yalnızca bir çocuk var. “Diğeri o geceden sonra ateşlendi” diyor. “Unun kokusunu merdivenden aldım. Bir avuç. Sadece bir avuç.”',
    choices: [
      {
        id: 'un_ver',
        label: 'Bir torba ver',
        summary: 'Kadın torbayı aldı, teşekkür etmedi. Etmesini de kimse beklemedi.',
        moralDelta: 1,
        moraleDelta: 2,
        costItems: { rawFood: 2 },
      },
      {
        id: 'kapiyi_kapat',
        label: 'Kapıyı kapat',
        summary: 'Kadın bir süre merdivende oturdu. Sonra çocuğun öksürüğü uzaklaştı.',
        moralDelta: -1,
        moraleDelta: -8,
      },
    ],
  },
  atolye_cocuklari: {
    title: 'Barut Kokan Çocuklar',
    description:
      'Fişek atölyesinden kaçırılan dört çocuk kapıda. En büyüğü cebinden avuç avuç pirinç kovan çıkarıyor: “Bunları biz yaptık, artık sizin. Cemaatin aşevi bizi almıyor, yer yok diyorlar.”',
    choices: [
      {
        id: 'doyur_gonder',
        label: 'Doyur ve cemaate bir not yaz',
        summary: 'Çocuklar sofrada sessizce yedi. {char}’ın yazdığı notla aşevinin kapısı açıldı.',
        moralDelta: 2,
        moraleDelta: 9,
        factionId: 'church',
        factionDelta: 8,
        costItems: { canned: 2 },
        rewardItems: { ammo: 3 },
      },
      {
        id: 'kovanlari_al',
        label: 'Kovanları al, yol göster',
        summary: 'Çocuklar kovanları bırakıp cemaatin yolunu tuttu. En küçüğü dönüp el salladı.',
        moralDelta: 0,
        moraleDelta: 3,
        rewardItems: { ammo: 3 },
      },
    ],
  },
  yagmaci_borcu: {
    title: 'Gecenin Uyarısı',
    description:
      'Gece yarısı kapıya üç hafif vuruş. Merdivendeki yaralı genç, bu kez topallamadan duruyor: “Benimkiler yarın gece bu sokağa inecek. Ben söylemedim.” Kemerinde dolu bir şarjör var.',
    choices: [
      {
        id: 'yiyecek_ver',
        label: 'Ona yiyecek ver, uyarı için teşekkür et',
        summary: 'Genç konserveyi alıp şarjörü eşiğe bıraktı. O gece nöbet iki kişiyle tutuldu.',
        moralDelta: 1,
        moraleDelta: 6,
        costItems: { canned: 1 },
        rewardItems: { ammo: 3 },
      },
      {
        id: 'sadece_dinle',
        label: 'Dinle ve kapıyı kapat',
        summary: 'Genç karanlığa karıştı. {char} barikatın takozlarını bir kez daha çaktı.',
        moralDelta: 0,
        moraleDelta: 3,
      },
    ],
  },
  konvoy_sabahi: {
    title: 'Konvoy Sabahı',
    description:
      'Kontrol noktasından bir asker kapıda: “Listeye yazdırdığınız yaşlılar ilk kamyonla çıkacak. Kadınlardan biri bunu size bıraktı.” Elinde bir anahtar ve kâğıda çizilmiş bir kiler planı var.',
    choices: [
      {
        id: 'anahtari_al',
        label: 'Anahtarı al',
        summary: 'Kilerde turşu kavanozları, bir çuval kuru fasulye ve bir kese tohum vardı.',
        moralDelta: 0,
        moraleDelta: 8,
        rewardItems: { canned: 2, seeds: 2, meds: 1 },
      },
      {
        id: 'komsulara_ver',
        label: 'Anahtarı mahalleye bırak',
        summary: 'Kiler o hafta sokaktaki üç aileyi doyurdu. Ateşkes sabahı kapının önüne biri bir saksı fesleğen koydu.',
        moralDelta: 2,
        moraleDelta: 6,
        factionId: 'church',
        factionDelta: 8,
      },
    ],
  },
  ihbarin_bedeli: {
    title: 'İhbarın Bedeli',
    description:
      'Nehir kıyısındaki sığınaktan kalanlar kapıda: iki adam, biri kolunu askıya almış. “Garnizon dün gece bizi bastı” diyor. “Kimin gösterdiğini teğmen kendisi söyledi. {char}’ı arıyoruz.”',
    choices: [
      {
        id: 'telafi_et',
        label: 'Suçu kabul et, erzakla telafi et',
        summary: 'Adamlar torbaları aldı. Giderken biri “Bu hesabı kapatmaz” dedi.',
        moralDelta: 1,
        moraleDelta: -4,
        takeItems: { canned: 3, ammo: 3 },
      },
      {
        id: 'inkar_et',
        label: 'İnkâr et, kapıyı kapat',
        summary: 'Kapıya bir süre taş yağdı. Sabah {char} dışarı çıktığında kapının üstüne “MUHBİR” yazılmıştı.',
        moralDelta: -1,
        moraleDelta: -8,
        healthDelta: -6,
      },
    ],
  },
};

/** Bir hafıza kaydının tonu, kararın sicil etkisinden çıkar. */
export function memoryTone(moralDelta: number): 'kind' | 'cruel' | 'neutral' {
  return moralDelta > 0 ? 'kind' : moralDelta < 0 ? 'cruel' : 'neutral';
}

/** Metindeki {char} yerine ilk adı koyar. */
export function fillChar(text: string, charName: string): string {
  const first = firstName(charName);
  return text
    .replace(/\{char\}[’'](ın|ı|a)(?![a-zçğıöşü])/g, (_, s: string) =>
      `${first}’${turkishCase(first, s === 'ın' ? 'gen' : s === 'ı' ? 'acc' : 'dat')}`,
    )
    .replaceAll('{char}', first);
}

/** Unvanı ("Dr.") atlayıp ilk adı verir. */
export function firstName(charName: string): string {
  const parts = charName.split(' ').filter((p) => p && !/^(dr|av|öğr)\.?$/i.test(p));
  return parts[0] ?? charName;
}

/**
 * Özel ada gelen hal eki (ünlü uyumuna göre): Mert’in / Sevgi’nin / Tuna’nın,
 * Elif’i / Defne’yi, Elif’e / Burak’a / Defne’ye.
 */
export function turkishCase(name: string, kind: 'gen' | 'acc' | 'dat'): string {
  const lower = name.toLocaleLowerCase('tr');
  const vowels = lower.match(/[aeıioöuü]/g);
  const last = vowels?.[vowels.length - 1] ?? 'e';
  const endsVowel = /[aeıioöuü]$/.test(lower);
  const v4 = ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' } as Record<string, string>)[last]!;
  const v2 = 'aıou'.includes(last) ? 'a' : 'e';
  if (kind === 'gen') return endsVowel ? `n${v4}n` : `${v4}n`;
  if (kind === 'acc') return endsVowel ? `y${v4}` : v4;
  return endsVowel ? `y${v2}` : v2;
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
