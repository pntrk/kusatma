// Karakter hikâyeleri ve önsöz metinleri. Arayüz içeriğidir, kurallara dokunmaz.
// Hepsi bu oyuna özgüdür: her karakterin savaştan önceki hayatı, kuşatmanın ilk günü ve şimdi taşıdığı yük.
import type { ArchetypeId, LocationId } from '@kusatma/rules';

export type StoryMood = 'rain' | 'snow' | 'ash' | 'fire' | 'night';

export interface StoryChapter {
  title: string;
  text: string;
}

export interface CharacterStory {
  /** Önsözde ve kapıda tek cümlelik tanıtım. */
  hook: string;
  /** Kişinin taşıdığı nesne: hikâye sahnesinde küçük bir not olarak görünür. */
  keepsake: string;
  /** Arka plan görseli: kişinin hikâyesinin geçtiği yer. */
  place: LocationId;
  mood: StoryMood;
  chapters: [StoryChapter, StoryChapter, StoryChapter];
}

export const CHARACTER_STORIES: Record<ArchetypeId, CharacterStory> = {
  doctor: {
    hook: 'Hastaneden son çıkan doktor. Ardında bıraktığı hastaları hâlâ sayıyor.',
    keepsake: 'Kenarı kanlı bir nöbet çizelgesi',
    place: 'hospital',
    mood: 'rain',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Elif acil serviste on iki saatlik nöbetlerden sonra hastane bahçesinde soğumuş çayını içerdi. En büyük derdi, kapanmayan bir bekleme salonuydu.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Elektrik gidince jeneratör yalnızca ameliyathaneye yetti. Elif o gece kimin yaşayacağını bir el feneriyle seçti. Sabah hastanenin doğu kanadı yoktu.',
      },
      {
        title: 'Şimdi',
        text: 'Cerrahi çantasında üç kutu antibiyotik ve bir nöbet çizelgesi var. Çizelgedeki isimlerin çoğunun üstü çizili. Bu bodrumda kimsenin adını çizmemeye yemin etti.',
      },
    ],
  },
  mechanic: {
    hook: 'Hurdadan motor çıkaran usta. Atölyesini yağmalayanların yüzünü unutmadı.',
    keepsake: 'Oğlunun adı kazınmış bir anahtar takımı',
    place: 'factory',
    mood: 'ash',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Mert\'in sanayideki tamirhanesinde radyo hiç susmazdı. Oğlu okuldan sonra gelir, cıvataları boylarına göre dizerdi.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Sanayi sitesi ilk hafta cepheye dönüştü. Askerler kamyonları ve vinci el koyarak götürdü. Oğlunu, otobüsler kalkmadan önce teyzesine gönderebildi. Bir daha haber alamadı.',
      },
      {
        title: 'Şimdi',
        text: 'Elleri boş durursa düşünmeye başlıyor, bu yüzden hep bir şey söküyor. Hurdadan yaptığı her sobada, oğlunun bir yerlerde ısındığına inanmak istiyor.',
      },
    ],
  },
  cook: {
    hook: 'Mahallenin aşçısı. Son tencereyi kaynatmadan kimseyi aç yatırmaz.',
    keepsake: 'Yağlı sayfalı bir tarif defteri',
    place: 'supermarket',
    mood: 'snow',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Sevgi\'nin aşevinde perşembeleri bedava mercimek çorbası çıkardı. Kapının önündeki kuyruk, mahallenin dedikodu meclisiydi.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Market raflarının boşalması üç gün sürdü. Sevgi dördüncü gün aşevinin deposunu kapattı, anahtarı boynuna astı ve yalnızca çocuklara tabak verdi. Bu yüzden ona hâlâ kızanlar var.',
      },
      {
        title: 'Şimdi',
        text: 'Tarif defterinin yarısını yaktı, kalan sayfalara "bir avuç bulgurla altı kişi" gibi yeni tarifler yazıyor. Tencere kaynadığı sürece bodrum bir evdir, diyor.',
      },
    ],
  },
  veteran: {
    hook: 'Köprüleri havaya uçuran ekibin içindeydi. Bunu kimseye anlatmıyor.',
    keepsake: 'Pimi sökülmüş, boş bir el bombası',
    place: 'checkpoint',
    mood: 'night',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Tuna yirmi yıl istihkâmda çalıştı, emekliliğine bir yıl kalmıştı. Hafta sonları nehirde balık tutar, yakaladığını geri atardı.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'O gece emir telsizden geldi: köprüler düşmeden önce yıkılacak. Fitili kendisi çekti. Karşı yakadaki ailelerin geçmeye çalıştığını patlamadan sonra öğrendi.',
      },
      {
        title: 'Şimdi',
        text: 'Üniformasını yaktı ama nöbet tutmayı bırakamadı. Kapıyı herkesten iyi savunuyor. Uyuyamadığı gecelerde köprünün ayağına bakan pencereden ayrılmıyor.',
      },
    ],
  },
  engineer: {
    hook: 'Şehrin son telsiz rölesini kuran mühendis. Sinyal hâlâ onun elinde.',
    keepsake: 'Elle çizilmiş bir şebeke şeması',
    place: 'factory',
    mood: 'rain',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Defne trafo merkezinde gece vardiyasındaydı. Şehrin hangi semtinin kaçta uyuduğunu ekrandaki ışıklardan bilirdi.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Ekrandaki ışıklar semt semt söndü. Defne çatıya çıktı ve bir anten ile bir araba aküsüyle mahallenin son rölesini kurdu. O telsizden ilk duyduğu, yardım isteyen bir çocuğun sesiydi.',
      },
      {
        title: 'Şimdi',
        text: 'Her akşam aynı frekansı dinliyor. Kâğıda çizdiği şebeke şemasında, ışığı geri getireceği sokakları işaretliyor. Savaş bitince ilk iş elektriği açacak.',
      },
    ],
  },
  merchant: {
    hook: 'Çarşının kurt esnafı. Herkesin bir fiyatı olduğuna inanıyor, kendisininki hariç.',
    keepsake: 'Borçluların yazılı olduğu bir veresiye defteri',
    place: 'mall',
    mood: 'ash',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Kerem\'in hırdavat dükkânında veresiye defteri kalındı. Yarı mahalleye çivi, boya ve muşamba borç verirdi, çoğunu hiç istemezdi.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Çarşı yanarken dükkânın kepengini indirdi ve malları gece boyu bodrumlara taşıdı. Ertesi sabah bir kova çiviyi bir şişe suya değişti. Pazarlık o gün başladı.',
      },
      {
        title: 'Şimdi',
        text: 'Kaçakçılarla aynı masaya oturuyor ama veresiye defterini hâlâ saklıyor. Sayfalardaki isimlerin bazıları artık hayatta değil. Borçları silmiyor, "Ödemeye gelecekler," diyor.',
      },
    ],
  },
  athlete: {
    hook: 'Enkazdan komşularını sırtında çıkaran dağcı. Durmayı bilmiyor.',
    keepsake: 'Ucu yıpranmış bir tırmanış ipi',
    place: 'apartment',
    mood: 'ash',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Burak hafta sonlarını kayalıklarda, hafta içini spor salonunda geçirirdi. Arama-kurtarma gönüllüsüydü ama hiç gerçek bir enkaz görmemişti.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'İlk bombardımanda oturduğu apartman çöktü. Burak on bir saat boyunca molozu elleriyle kazdı ve dört komşusunu çıkardı. Beşincisine ulaştığında çok geçti.',
      },
      {
        title: 'Şimdi',
        text: 'En ağır çantayı o taşıyor, en uzak yere o gidiyor. Dinlenmesini söyleyenlere gülüyor. Geceleri hâlâ moloz altından gelen tıkırtıyı duyuyor.',
      },
    ],
  },
  journalist: {
    hook: 'Kuşatmayı kaydeden gazeteci. Kız kardeşi nehrin öbür yakasında kaldı.',
    keepsake: 'Kız kardeşinin el yazısıyla bir kartpostal',
    place: 'school',
    mood: 'rain',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Zeynep yerel radyoda sabah kuşağını sunardı. Trafik, hava durumu ve kız kardeşi Ece\'nin her sabah telefonla istediği şarkı.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Köprüler çöktüğünde Ece karşı yakadaki yurttaydı. Telefon hatları kesilmeden önceki son konuşmaları yarım kaldı. Zeynep o geceden beri kaydı hiç kapatmadı.',
      },
      {
        title: 'Şimdi',
        text: 'Gördüğü her şeyi deftere yazıyor, çünkü birilerinin bu şehirde ne olduğunu bilmesi gerektiğine inanıyor. Her yayında, bir gün Ece\'nin dinleyeceği umuduyla o şarkıyı çalıyor.',
      },
    ],
  },
  student: {
    hook: 'Kimya öğrencisi. Laboratuvardan kurtardığı tek şey not defteri.',
    keepsake: 'Formüllerle dolu bir kareli defter',
    place: 'school',
    mood: 'snow',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'İrem final haftasındaydı. Dert ettiği tek şey organik kimya sınavı ve yurt odasındaki su ısıtıcısının bozukluğuydu.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Kampüs laboratuvarı vurulduğunda İrem kütüphanedeydi. Sırt çantasını aldı, yanan binanın önünden koştu ve üç gün boyunca bodrumdan bodruma geçerek mahalleye ulaştı.',
      },
      {
        title: 'Şimdi',
        text: 'Defterindeki formüller artık sınav için değil: kirli suyu arıtmak, yara için tentür, soba için yakıt. Ailesine her gün bir mektup yazıyor, hiçbirini gönderemiyor.',
      },
    ],
  },
  retiree: {
    hook: 'Emekli öğretmen. Ceplerinde tohum, aklında bir sonraki bahar var.',
    keepsake: 'Etiketli küçük tohum zarfları',
    place: 'elderly',
    mood: 'snow',
    chapters: [
      {
        title: 'Savaştan önce',
        text: 'Hasan Hoca kırk yıl ziraat dersi verdi. Emekli olunca balkonunu bir seraya çevirdi ve mahallenin bütün çocuklarına domates fidesi dağıttı.',
      },
      {
        title: 'Kuşatmanın ilk günü',
        text: 'Huzurevine giden yol kesildiğinde Hasan Hoca yalnızca tohum arşivini yanına aldı. "İlaçlarını unuttun," dediler. "Bunlar ilaç," dedi.',
      },
      {
        title: 'Şimdi',
        text: 'Bodrumun köşesinde, bir lambanın altında filiz büyütüyor. Gençlere sabrı anlatıyor. Bu kış geçerse bahara ekilecek tohumlar hazır.',
      },
    ],
  },
};

/** Önsöz sahneleri: metin ve sahne türü. Görseller components/Prologue.tsx içinde çizilir. */
export type PrologueSceneId = 'before' | 'firstNight' | 'soldiers' | 'scarcity' | 'shelter' | 'radio';

export interface PrologueScene {
  id: PrologueSceneId;
  eyebrow: string;
  title: string;
  lines: string[];
}

export const PROLOGUE: PrologueScene[] = [
  {
    id: 'before',
    eyebrow: 'ÖNCE',
    title: 'Sıradan bir salı',
    lines: [
      'Akşam yedi tramvayı her zamanki gibi doluydu. Çocuklar okul çantalarıyla, kadınlar pazar fileleriyle eve dönüyordu.',
      'Arka sırada bir genç annesini aradı: "Yarın gelirim."',
      'O yarın hiç gelmedi.',
    ],
  },
  {
    id: 'firstNight',
    eyebrow: 'İLK GECE',
    title: 'Köprüler çöktü',
    lines: [
      'Patlamalar gece yarısından sonra başladı. Sabah nehrin üstünde tek köprü kalmamıştı.',
      'Babalar işte, kızlar yurtta, anneler hastanede karşı yakada kaldı. Telefonlar bir gün daha çaldı, sonra sustu.',
    ],
  },
  {
    id: 'soldiers',
    eyebrow: 'KUŞATMA',
    title: 'Koşarak geçilen sokak',
    lines: [
      'Artık karşıya geçmek bir karar. İnsanlar köşede durur, nefes alır ve koşar.',
      'Kaldırımda tebeşirle yazılmış: "DİKKAT, NİŞANCI." Koşamayan yaşlılar artık evden çıkmıyor.',
    ],
  },
  {
    id: 'scarcity',
    eyebrow: 'KITLIK',
    title: 'Gece üçte su kuyruğu',
    lines: [
      'Tanker sabah beşte gelir, kuyruk gece üçte başlar. Bidonlar sıraya dizilir, sahipleri duvar dibinde titreyerek bekler.',
      'Ekmek karneyle verilir. Anneler paylarını çocuklarına bölüp "Ben yedim," der.',
    ],
  },
  {
    id: 'shelter',
    eyebrow: 'SIĞINAK',
    title: 'Eski Mahalle, bir bodrum',
    lines: [
      'Pencereler naylonla kapandı, sobada kapı kanatları yanıyor. Birbirini tanımayan insanlar artık aynı battaniyeyi paylaşıyor.',
    ],
  },
  {
    id: 'radio',
    eyebrow: '1. GÜN',
    title: 'Kırk beş gün',
    lines: [
      'Telsizde cızırtılı bir ses önce ölenlerin adlarını okuyor, sonra ateşkes görüşmelerinin başladığını söylüyor.',
      'Duvara kömürle ilk çentiği atıyorsun. Kırk beş gün dayanmanız gerek. Kararlar artık senin.',
    ],
  },
];
