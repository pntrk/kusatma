// Kişisel hikâye sahneleri: her karakterin geçmişindeki yarım kalmış iş (stories.ts) bir gün kapıya gelir.
// Sahne, yalnız o kişi sığınaktayken ve aklı başındayken açılır; kararın sonucu hafızaya yazılır
// ve bazıları günler sonra ikinci bir sahneyle geri döner (PERSONAL_ECHOES).
// Metinlerde {char} sahnenin sahibidir; ekler (’ın, ’ı, ’a) ada göre uyumlanır.
import type { ArchetypeId, DilemmaTemplate } from './types';

export interface PersonalScene extends DilemmaTemplate {
  locationId: 'home';
  /** Sahnenin sahibi: bu mesleğin asıl karakteri (ARCHETYPES[..].canonicalName). */
  person: ArchetypeId;
  /** Köprü onarılmadan çıkmaz (karşı yakadan gelen haber). */
  needsBridge?: boolean;
}

export const PERSONAL_SCENES: PersonalScene[] = [
  {
    id: 'kisisel_elif_cizelge',
    locationId: 'home',
    person: 'doctor',
    minDay: 6,
    title: 'Çizelgedeki İsim',
    description:
      'Kapıda koltuk değnekli bir adam. {char}’ı görünce duraksıyor: “Doktor hanım… Kuşatmanın ilk gecesi el fenerini bana değil, yan yataktakine tuttunuz.” Bacağı dizden kesik. Elinde bir torba var.',
    choices: [
      {
        id: 'ozur',
        label: 'Onunla oturup konuşsun',
        summary:
          '{char} çizelgeyi çıkardı; adamın adının üstü çizili değildi, yalnızca soru işareti vardı. Uzun süre konuştular. Giderken torbayı bıraktı: hastaneden kurtardığı ilaçlar.',
        moralDelta: 1,
        moraleDelta: 4,
        rewardItems: { painkillers: 2, bandage: 1 },
        healthDelta: 0,
        memory: '{char}, kuşatmanın ilk gecesi seçemediği hastayla yüzleşti; çizelgedeki soru işaretini sildi.',
      },
      {
        id: 'muayene',
        label: 'Güdüğünü muayene et, pansumanını yenile',
        summary: '{char} yarayı temizleyip sardı. Adam tek kelime etmeden torbayı kapının önüne bıraktı.',
        moralDelta: 2,
        moraleDelta: 2,
        costItems: { bandage: 1 },
        rewardItems: { painkillers: 2, antibiotics: 1 },
        memory: '{char}, ilk gece seçemediği hastanın yarasını bu kez kendi elleriyle sardı.',
        echo: { scene: 'elif_mektup', minDays: 4, maxDays: 8, chance: 0.7 },
      },
      {
        id: 'kapat',
        label: 'Kapıyı kapat; geçmiş geçmişte kalsın',
        summary: '{char} sürgüyü çekti. O gece çizelgeyi defalarca açıp kapadı, uyuyamadı.',
        moralDelta: -1,
        moraleDelta: -6,
      },
    ],
  },
  {
    id: 'kisisel_mert_oglu',
    locationId: 'home',
    person: 'mechanic',
    minDay: 8,
    title: 'Tahliye Listesi',
    description:
      'Kaçak bir telsizci kapıda: askerî frekanstan kopyaladığı bir tahliye listesi var, kuşatmanın ilk haftası şehirden çıkarılan çocukların adları. “Bir isme bakmak bir kutu konserve,” diyor. {char}’ın elleri titriyor.',
    choices: [
      {
        id: 'bak',
        label: 'Konserveyi ver, listeye baksın',
        summary:
          '{char} listeyi parmağıyla satır satır taradı. Oğlunun adı oradaydı: “teyzesiyle, köy otobüsü, 3. gün.” Bodrumda o gece ilk kez kahkaha duyuldu.',
        moralDelta: 0,
        moraleDelta: 10,
        costItems: { canned: 1 },
        memory: '{char}, tahliye listesinde oğlunun adını buldu.',
        echo: { scene: 'mert_telsiz', minDays: 5, maxDays: 10, chance: 0.6 },
      },
      {
        id: 'tamir',
        label: 'Konserve yerine telsizcinin bozuk vericisini onar',
        summary:
          '{char} vericiyi bir saatte ayağa kaldırdı. Telsizci listeyi uzattı: oğlunun adı oradaydı. Giderken “Ustam,” dedi, “borcum var.”',
        moralDelta: 1,
        moraleDelta: 9,
        costItems: { electronics: 1 },
        factionId: 'trader',
        factionDelta: 4,
        memory: '{char}, bir telsizcinin vericisini onarıp tahliye listesinde oğlunun adını buldu.',
        echo: { scene: 'mert_telsiz', minDays: 4, maxDays: 8, chance: 0.8 },
      },
      {
        id: 'bakma',
        label: 'Bakmasın; ya adı yoksa?',
        summary: '{char} listeye bakmadı. Atölye tezgâhında sabaha kadar bir şey söktü, taktı, yeniden söktü.',
        moralDelta: 0,
        moraleDelta: -4,
      },
    ],
  },
  {
    id: 'kisisel_sevgi_kuyruk',
    locationId: 'home',
    person: 'cook',
    minDay: 5,
    title: 'Dördüncü Günün Hesabı',
    description:
      'Kapıdaki adamı {char} tanıyor: aşevinin kapandığı gün tabak vermediği adam. “Yalnızca çocuklara, demiştin,” diyor. “Kızım hasta. Şimdi o da bir çocuk.”',
    choices: [
      {
        id: 'tencere',
        label: 'Tencereden bir kap sıcak yemek ver',
        summary: '{char} kabı ağzına kadar doldurdu. Adam bir şey demeden aldı; kapıdan çıkarken başını eğdi.',
        moralDelta: 2,
        moraleDelta: 5,
        costItems: { meal: 1 },
        factionId: 'church',
        factionDelta: 4,
        memory: '{char}, aşevinin kapısından çevirdiği adamın kızına sıcak yemek verdi.',
        echo: { scene: 'sevgi_odun', minDays: 3, maxDays: 6, chance: 0.75 },
      },
      {
        id: 'konserve',
        label: 'Konserve ver, ama içeri alma',
        summary: '{char} konserveyi kapı aralığından uzattı. “Bu sefer herkese,” dedi.',
        moralDelta: 1,
        moraleDelta: 2,
        costItems: { canned: 1 },
        memory: '{char}, eski bir hesabı bir kutu konserveyle kapattı.',
      },
      {
        id: 'yok',
        label: '“Bizim de çocuklarımız var.”',
        summary: 'Adam güldü; acı bir gülüştü. {char} o akşam tencereyi kimseye karıştırtmadı.',
        moralDelta: -1,
        moraleDelta: -5,
      },
    ],
  },
  {
    id: 'kisisel_tuna_kopru',
    locationId: 'home',
    person: 'veteran',
    minDay: 9,
    title: 'Köprüyü Kim Uçurdu?',
    description:
      'Siyahlar içinde bir kadın sığınak sığınak dolaşıyor: “O gece köprüyü uçuranı arıyorum. Kocam geçmeye çalışıyordu.” Kimin yaptığını bilmiyor. {char} kapının pervazına tutunmuş, yüzü bembeyaz.',
    choices: [
      {
        id: 'itiraf',
        label: 'Gerçeği söylesin',
        summary:
          '{char} “Fitili ben çektim,” dedi. Kadın uzun süre bir şey söylemedi. Sonra “Emir miydi?” diye sordu. “Emirdi,” dedi {char}. “Ama elim benimdi.”',
        moralDelta: 3,
        moraleDelta: -3,
        memory: '{char}, köprünün ayağında kocasını yitiren kadına fitili kendisinin çektiğini söyledi.',
        echo: { scene: 'tuna_pusula', minDays: 5, maxDays: 10, chance: 0.6 },
      },
      {
        id: 'sus_yardim',
        label: 'Sussun ama kadına erzak versin',
        summary: '{char} tek kelime etmeden kadının çantasına konserve koydu. Kadın teşekkür etti; o teşekkür {char}’ı her şeyden çok yaktı.',
        moralDelta: 0,
        moraleDelta: -2,
        costItems: { canned: 1 },
        memory: '{char}, köprünün bedelini soran kadına sustu; çantasına konserve koydu.',
      },
      {
        id: 'kov',
        label: '“Burada öyle biri yok.”',
        summary: 'Kadın bir sonraki kapıya yürüdü. {char} gece boyunca köprü ayağına bakan pencereden ayrılmadı.',
        moralDelta: -1,
        moraleDelta: -6,
        healthDelta: -4,
      },
    ],
  },
  {
    id: 'kisisel_defne_role',
    locationId: 'home',
    person: 'engineer',
    minDay: 7,
    title: 'Aynı Ses',
    description:
      'Gece yarısı röle cızırdıyor. Kuşatmanın ilk gecesi telsizde duyulan çocuk sesi bu kez daha büyük: “Burası Kuzey. Annem yürüyemiyor. Biri duyuyor mu?” {char} kulaklığı kavramış, akünün göstergesine bakıyor.',
    choices: [
      {
        id: 'yonlendir',
        label: 'Bütün gece telsizden yol tarif etsin',
        summary:
          '{char} sabaha kadar sokak sokak tarif etti: hangi avludan geçilir, hangi köşede keskin nişancı var. Şafakta röle sustu; son duyulan “geldik” oldu.',
        moralDelta: 2,
        moraleDelta: 6,
        costItems: { battery: 1 },
        memory: '{char}, telsizden bir çocuğa ve annesine bütün gece yol tarif etti.',
        echo: { scene: 'defne_kuzey', minDays: 3, maxDays: 7, chance: 0.8 },
      },
      {
        id: 'kilise',
        label: 'Kilisenin frekansına aktarsın',
        summary: '{char} çağrıyı cemaatin frekansına bağladı. Gerisi onların elindeydi.',
        moralDelta: 1,
        moraleDelta: 1,
        factionId: 'church',
        factionDelta: 5,
      },
      {
        id: 'kapat',
        label: 'Aküyü korumak için kapatsın',
        summary: '{char} şalteri indirdi. Sessizlik telsizden daha yüksek sesliydi.',
        moralDelta: -1,
        moraleDelta: -7,
      },
    ],
  },
  {
    id: 'kisisel_kerem_veresiye',
    locationId: 'home',
    person: 'merchant',
    minDay: 6,
    title: 'Veresiye Defteri',
    description:
      'Kapıda yaşlıca bir kadın: “Rahmetli eşim dükkânınıza borçlu ölmüş, {char} Bey. Defterde adı var.” Avucunda bir şişe ev rakısı ve bir paket sigara. “Borcumuzu ödemeye geldim.”',
    choices: [
      {
        id: 'sil',
        label: 'Sayfayı yırtsın, kadını uğurlasın',
        summary: '{char} sayfayı kadının gözü önünde yırttı. “Borç ölünce biter,” dedi. Kadın ağladı; {char} de.',
        moralDelta: 2,
        moraleDelta: 5,
        factionId: 'church',
        factionDelta: 3,
        memory: '{char}, veresiye defterinden ölmüş bir müşterisinin sayfasını yırttı.',
        echo: { scene: 'kerem_tohum', minDays: 6, maxDays: 12, chance: 0.6 },
      },
      {
        id: 'al',
        label: 'Ödemeyi kabul etsin; hesap hesaptır',
        summary: '{char} şişeyle paketi aldı, defterdeki satıra “ödendi” yazdı. Kadın rahatlamış gibiydi.',
        moralDelta: -1,
        moraleDelta: 0,
        rewardItems: { alcohol: 1, cigarettes: 2 },
        memory: '{char}, ölmüş bir müşterisinin borcunu dul eşinden tahsil etti.',
      },
      {
        id: 'sonra',
        label: '“Savaş bitince gelin, o zaman konuşuruz.”',
        summary: 'Kadın başını salladı. {char} defteri kapattı ama o sayfanın köşesini kıvırdı.',
        moralDelta: 1,
        moraleDelta: 2,
      },
    ],
  },
  {
    id: 'kisisel_burak_tikirti',
    locationId: 'home',
    person: 'athlete',
    minDay: 6,
    title: 'Moloz Altındaki Tıkırtı',
    description:
      'Gece nöbetinde {char} bir şey duyuyor: iki sokak ötedeki yıkıntıdan ritmik bir tıkırtı. Üç kısa, üç uzun. Kimse duymamış. “Bu sefer geç kalmayacağım,” diyor ve ipini omzuna alıyor.',
    choices: [
      {
        id: 'git',
        label: 'Gitsin; en az bir kişi onunla gelsin',
        summary:
          '{char} sabaha kadar kazdı. Molozun altından bir yaşlı adam ve kedisi çıktı. {char}’ın elleri kan içindeydi ama ilk kez gülüyordu.',
        moralDelta: 3,
        moraleDelta: 8,
        healthDelta: -8,
        factionId: 'church',
        factionDelta: 4,
        memory: '{char}, moloz altındaki tıkırtıya gitti ve bir yaşlı adamı enkazdan çıkardı.',
        echo: { scene: 'burak_kedi', minDays: 3, maxDays: 6, chance: 0.7 },
      },
      {
        id: 'sabah',
        label: 'Sabahı beklesin, gece tek başına gitmesin',
        summary: 'Şafakta gittiklerinde tıkırtı susmuştu. {char} bir saat boyunca molozun başında oturdu.',
        moralDelta: 0,
        moraleDelta: -6,
      },
      {
        id: 'ruya',
        label: '“Kafanda, Burak. Yine o gece.”',
        summary: '{char} itiraz etmedi. Ama o gece hiç uyumadı; tıkırtıyı saydı durdu.',
        moralDelta: -1,
        moraleDelta: -4,
        healthDelta: -3,
      },
    ],
  },
  {
    id: 'kisisel_zeynep_kayit',
    locationId: 'home',
    person: 'journalist',
    minDay: 5,
    title: 'Kuşatmanın Arşivi',
    description:
      'Yabancı bir ajansın aracısı kapıda: {char}’ın kuşatma kayıtlarını istiyor. “Dünyanın bunu duyması lazım,” diyor; karşılığında konserve ve pil teklif ediyor. Kayıtlarda sığınaktakilerin sesleri de var.',
    choices: [
      {
        id: 'ver',
        label: 'Kayıtların kopyasını versin',
        summary: '{char} kasetleri tek tek kopyaladı; isimleri kesip çıkardı. Aracı erzakı bırakıp gece karanlığına karıştı.',
        moralDelta: 1,
        moraleDelta: 3,
        rewardItems: { canned: 2, battery: 1 },
        memory: '{char}, kuşatmanın kayıtlarını isimleri silerek dışarıya ulaştırdı.',
      },
      {
        id: 'sat',
        label: 'Ham kayıtları olduğu gibi satsın',
        summary: 'Aracı fazladan pil bıraktı. Gece telsizde, kayıttaki kendi sesini duyan biri ağlıyordu.',
        moralDelta: -2,
        moraleDelta: -3,
        rewardItems: { canned: 3, battery: 2 },
      },
      {
        id: 'sakla',
        label: '“Bunlar satılık değil.”',
        summary: '{char} kasetleri yeniden zulaya koydu. “Önce Ece dinleyecek,” dedi.',
        moralDelta: 0,
        moraleDelta: 2,
      },
    ],
  },
  {
    id: 'kisisel_zeynep_ece',
    locationId: 'home',
    person: 'journalist',
    needsBridge: true,
    minDay: 10,
    title: 'Karşı Yakadan Kartpostal',
    description:
      'Köprü açıldıktan sonra karşı yakadan gelen bir kadın, buruşmuş bir kartpostal uzatıyor. El yazısı {char}’ın kartpostalındakiyle aynı: “Yurt boşaltıldı. Cemaatin bodrumundayım. Şarkını her sabah dinliyorum. — E.”',
    choices: [
      {
        id: 'yayin',
        label: 'O sabah yayında Ece’ye seslensin',
        summary: '{char} mikrofona eğildi, şarkıyı çaldı ve ilk kez araya bir şey söyledi: “Ece, köprü açık.” Telsiz sessizdi. Sonra iki kez cızırdadı.',
        moralDelta: 1,
        moraleDelta: 8,
        costItems: { battery: 1 },
        memory: '{char}, köprü açıldığında yayında kız kardeşine seslendi.',
        echo: { scene: 'zeynep_ece_kapida', minDays: 3, maxDays: 6, chance: 0.75 },
      },
      {
        id: 'git',
        label: 'Gece köprüyü geçip cemaat bodrumuna gitsin',
        summary: '{char} sabaha karşı döndü; yüzü yara bere içinde ama gözleri parlıyordu. “Yaşıyor,” dedi sadece.',
        moralDelta: 1,
        moraleDelta: 10,
        healthDelta: -10,
        factionId: 'church',
        factionDelta: 3,
        memory: '{char}, köprüyü gece geçti ve kız kardeşini cemaatin bodrumunda buldu.',
      },
      {
        id: 'bekle',
        label: 'Kartı saklasın, ateşkesi beklesin',
        summary: '{char} kartı kendi kartpostalının yanına koydu. İki el yazısı yan yana.',
        moralDelta: 0,
        moraleDelta: 4,
      },
    ],
  },
  {
    id: 'kisisel_irem_mektup',
    locationId: 'home',
    person: 'student',
    minDay: 7,
    title: 'Gönderilmeyen Mektuplar',
    description:
      'Bir postacı! Kuşatmada eski çantasıyla sığınak sığınak dolaşan bir adam, cemaatin şehir dışına giden konvoyuna mektup topluyor. {char}’ın defterinde gönderemediği otuz mektup var. Adam mektup başına bir şey istiyor.',
    choices: [
      {
        id: 'hepsi',
        label: 'Bütün mektupları göndersin',
        summary: '{char} mektupları bir iple bağlayıp adama verdi. Karşılığında defterinin son formüllerini öğretti: adam bir kavanoz tentürle gitti.',
        moralDelta: 1,
        moraleDelta: 7,
        costItems: { chemicals: 1 },
        memory: '{char}, ailesine yazdığı otuz mektubu kuşatmanın dışına yolladı.',
        echo: { scene: 'irem_cevap', minDays: 7, maxDays: 12, chance: 0.6 },
      },
      {
        id: 'bir',
        label: 'Yalnızca birini, en kısasını',
        summary: '{char} tek sayfa yazdı: “Yaşıyorum. Okuyorum. Sizi seviyorum.” Gerisini defterde bıraktı.',
        moralDelta: 0,
        moraleDelta: 4,
        costItems: { coffee: 1 },
      },
      {
        id: 'yakma',
        label: 'Mektupları sobada yaksın; umut ağırlık yapıyor',
        summary: '{char} sayfaları tek tek sobaya attı. Oda bir saat kadar ısındı.',
        moralDelta: 0,
        moraleDelta: -6,
        rewardItems: { wood: 1 },
      },
    ],
  },
  {
    id: 'kisisel_hasan_tohum',
    locationId: 'home',
    person: 'retiree',
    minDay: 10,
    title: 'Tohum Arşivi',
    description:
      'Belediyenin eski park bahçıvanı kapıda, sırtında bir çuval: “Hocam, siz misiniz? Seranızdan fide almıştım.” Bodrum katında donmak üzere olan yerli tohumlar varmış; arşive katmak için {char}’dan bir ısı kaynağı istiyor.',
    choices: [
      {
        id: 'ortak',
        label: 'Tohumları sığınakta birlikte saklasınlar',
        summary: '{char} sobanın yanına bir raf kurdu; iki yaşlı adam bütün gece zarfları etiketledi.',
        moralDelta: 2,
        moraleDelta: 5,
        costItems: { wood: 2 },
        rewardItems: { seeds: 3 },
        memory: '{char}, şehrin son yerli tohumlarını sığınağın sobası başında kurtardı.',
        echo: { scene: 'hasan_fide', minDays: 6, maxDays: 10, chance: 0.8 },
      },
      {
        id: 'paylas',
        label: 'Kendi arşivinden yarısını ona versin',
        summary: '{char} zarfların yarısını adamın çuvalına koydu. “Bir yerde kaybolursa, öbür yerde kalır,” dedi.',
        moralDelta: 1,
        moraleDelta: 3,
        costItems: { seeds: 1 },
        factionId: 'church',
        factionDelta: 3,
      },
      {
        id: 'hayir',
        label: 'Yakacak yok; geri çevirsin',
        summary: 'Adam çuvalı sırtlayıp gitti. {char} o gece tohum zarflarını tek tek saydı.',
        moralDelta: 0,
        moraleDelta: -4,
      },
    ],
  },
];

/** Kişisel sahnelerin geri dönüşleri; ECHO_SCENES içine eklenir. */
export const PERSONAL_ECHOES: Record<string, Omit<DilemmaTemplate, 'id' | 'locationId' | 'minDay'>> = {
  elif_mektup: {
    title: 'Koltuk Değnekli Adamın Mektubu',
    description:
      'Kapının altından bir zarf. İçinde iki satır: “Doktor hanım, o gece fenerinizi tuttuğunuz yataktaki çocuk benim yeğenimdi. Yaşıyor. Size söylemek istedim.” Zarfın dibinde bir paket steril gazlı bez.',
    choices: [
      {
        id: 'oku',
        label: 'Mektubu çizelgenin arasına koy',
        summary: '{char} mektubu çizelgenin en üstüne iliştirdi. O gece ilk kez erkenden uyudu.',
        moralDelta: 0,
        moraleDelta: 8,
        rewardItems: { sterileKit: 1 },
      },
    ],
  },
  mert_telsiz: {
    title: 'Köyden Gelen Ses',
    description:
      'Telsizci geri geldi; bu sefer elinde bir not var. Köy muhtarlığının frekansından yazılmış: “Usta Mert’in oğlu burada. Babasına söyleyin: cıvataları hâlâ boylarına göre diziyor.”',
    choices: [
      {
        id: 'cevap',
        label: 'Telsizle bir cevap yolla',
        summary: '{char} tek cümle söyledi, sesi titremesin diye üç kez denedi. Sonra atölyeye gidip uzun süre çıkmadı.',
        moralDelta: 0,
        moraleDelta: 12,
        costItems: { battery: 1 },
      },
      {
        id: 'not',
        label: 'Notu anahtar takımının kutusuna koy',
        summary: '{char} notu katlayıp oğlunun adının kazındığı anahtarın yanına koydu.',
        moralDelta: 0,
        moraleDelta: 9,
      },
    ],
  },
  sevgi_odun: {
    title: 'Kapının Önündeki Odun',
    description:
      'Sabah kapının önünde düzgünce istiflenmiş odun ve bir çocuk çizimi: kocaman bir tencere, etrafında çöp adamlar. Altında eğri harflerle: “Teşekkürler Sevgi Teyze.”',
    choices: [
      {
        id: 'as',
        label: 'Çizimi ocağın üstüne as',
        summary: 'Çizim o günden sonra ocağın üstünde durdu. {char} her tencerede ona bir bakış attı.',
        moralDelta: 0,
        moraleDelta: 7,
        rewardItems: { wood: 4 },
      },
    ],
  },
  tuna_pusula: {
    title: 'Pusula',
    description:
      'Siyahlı kadın yeniden kapıda. Affetmeye gelmemiş. “Affedemem,” diyor. “Ama kocam bunu sana vermemi isterdi: o da köprü yapardı.” Avucunda eski bir mühendis pusulası.',
    choices: [
      {
        id: 'al',
        label: 'Pusulayı al',
        summary: '{char} pusulayı aldı. Kadın gitti. {char} o gece ilk kez köprü ayağına bakan pencereden uzaklaştı.',
        moralDelta: 1,
        moraleDelta: 6,
        rewardItems: { flashlight: 1 },
      },
      {
        id: 'geri',
        label: '“Bunu taşıyamam.”',
        summary: 'Kadın pusulayı kapının eşiğine bırakıp gitti. Sabah hâlâ oradaydı.',
        moralDelta: 0,
        moraleDelta: 2,
      },
    ],
  },
  defne_kuzey: {
    title: 'Kuzey',
    description:
      'Kapıda on bir yaşlarında bir oğlan, yanında koltuk değneğiyle annesi. “Telsizdeki abla burada mı? Ben Kuzey.” Annesinin elinde, evlerinden kurtardıkları bir kutu.',
    choices: [
      {
        id: 'icerde',
        label: 'Bir gece misafir et',
        summary: 'Kuzey bütün gece {char}’ın telsizini kurcaladı. Sabah giderken kutuyu bıraktılar: tohum, ilaç ve bir el feneri pili.',
        moralDelta: 2,
        moraleDelta: 8,
        costItems: { canned: 1 },
        rewardItems: { seeds: 2, meds: 1, battery: 1 },
      },
      {
        id: 'kapida',
        label: 'Kapıda konuş, yollarına uğurla',
        summary: 'Kuzey {char}’a sarıldı. Annesi kutuyu eşiğe bıraktı.',
        moralDelta: 1,
        moraleDelta: 6,
        rewardItems: { seeds: 1, battery: 1 },
      },
    ],
  },
  kerem_tohum: {
    title: 'Ödenen Borç',
    description:
      'Veresiye defterinden sayfası yırtılan kadın geri gelmiş; yanında torunu. “Borcu siz sildiniz ama biz silmedik,” diyor. Torunun sırtında bir çuval: kendi bahçelerinden son patatesler.',
    choices: [
      {
        id: 'kabul',
        label: 'Bu sefer kabul et',
        summary: '{char} çuvalı aldı ve deftere yeni bir satır yazdı: “Hediye. Borç değil.”',
        moralDelta: 1,
        moraleDelta: 6,
        rewardItems: { vegetables: 3, seeds: 1 },
      },
    ],
  },
  burak_kedi: {
    title: 'Enkazdan Çıkan Adam',
    description:
      'Molozun altından çıkarılan yaşlı adam, kucağında kedisiyle kapıda. “Ben bu mahallenin kaloriferciydim,” diyor. “Size borcumu soba borusuyla ödeyeyim.”',
    choices: [
      {
        id: 'boru',
        label: 'Teşekkür et, malzemeyi al',
        summary: 'Adam soba borularını taşıdı, kedisi {char}’ın kucağında uyudu.',
        moralDelta: 0,
        moraleDelta: 7,
        rewardItems: { scrap: 3, parts: 1 },
      },
    ],
  },
  zeynep_ece_kapida: {
    title: 'Ece',
    description:
      'Kapı tıklatılıyor; üç kısa, bir uzun. Radyodaki sabah kuşağının jeneriği. {char} kapıyı açmadan kimin geldiğini biliyor. Ece, sırtında yurttan kalma bir çantayla eşikte duruyor.',
    choices: [
      {
        id: 'sarıl',
        label: 'Kapıyı aç',
        summary:
          'İki kardeş eşikte uzun süre sarılı kaldı. Ece cemaatle karşı yakada kalmayı seçti ama çantasındakileri bıraktı. “Şarkıyı çalmaya devam et,” dedi.',
        moralDelta: 1,
        moraleDelta: 14,
        rewardItems: { antibiotics: 1, coffee: 2 },
      },
    ],
  },
  irem_cevap: {
    title: 'Cevap',
    description:
      'Cemaat konvoyu geri döndü. Postacının çantasında, {char}’ın adına tek bir zarf var. İçinde bir fotoğraf ve annesinin el yazısı: “Hepimiz iyiyiz. Sınavlarını sonra verirsin.”',
    choices: [
      {
        id: 'oku',
        label: 'Herkese yüksek sesle oku',
        summary: '{char} mektubu iki kez okudu; ikincisinde bodrumdaki herkes gülüyordu.',
        moralDelta: 0,
        moraleDelta: 10,
      },
    ],
  },
  hasan_fide: {
    title: 'İlk Fideler',
    description:
      'Bodrum lambasının altında, iki yaşlı adamın etiketlediği zarflardan ilk yeşiller çıkmış. Park bahçıvanı kapıda; payını almaya değil, görmeye gelmiş.',
    choices: [
      {
        id: 'paylas',
        label: 'Fidelerin yarısını ona ver',
        summary: 'Fideler iki sığınağa bölündü. {char} “Bahar iki yerde birden gelecek,” dedi.',
        moralDelta: 1,
        moraleDelta: 7,
        rewardItems: { vegetables: 2, seeds: 2 },
        factionId: 'church',
        factionDelta: 2,
      },
      {
        id: 'sakla',
        label: 'Hepsini sığınakta tut',
        summary: 'Bahçıvan anlayışla başını salladı. Fidelerin hepsi bodrumda kaldı.',
        moralDelta: 0,
        moraleDelta: 4,
        rewardItems: { vegetables: 3, seeds: 3 },
      },
    ],
  },
};
