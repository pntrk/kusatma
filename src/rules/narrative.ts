// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
import { activeCharacters, isWinter } from './helpers';
import { neighbors } from './territory';
import type { ArchetypeId, Character, GameState } from './types';

export type ChapterId =
  | 'firstRaid'
  | 'firstStranger'
  | 'firstLoss'
  | 'winterArrives'
  | 'frontlineClose'
  | 'bridgeRestored'
  | 'lastWeek';
export type EndingId = 'hope' | 'ironFist' | 'ashes' | 'silence';

export interface StoryChapterCin {
  id: ChapterId;
  /** Bölüm etiketi; sıra numarası oyuncunun gördüğü sıraya göre arayüzde eklenir (bkz. chapterEyebrow). */
  eyebrow: string;
  title: string;
  mood: 'fire' | 'snow' | 'ash' | 'rain';
  lines: string[];
  /** Bölüm sonunda ekranda belirecek kısa stratejik not */
  tacticalNote: string;
}

export const STORY_CHAPTERS: Record<ChapterId, StoryChapterCin> = {
  firstRaid: {
    id: 'firstRaid',
    eyebrow: 'İLK BASKIN',
    title: 'Kapının ardındaki gölgeler',
    mood: 'fire',
    lines: [
      'Şehirde açlık büyüdükçe gecenin sessizliği de bitti. Artık yalnızca soğuk değil, karanlıktan gelen ayak sesleri de kapıyı yokluyor.',
      'Merdiven boşluğunda bırakılan her iz, yanık unutulan her ışık başka bir sığınağa davetiye çıkarıyor.',
      'Bu gece anladınız: barikat yalnızca tahtadan değil, nöbet tutanların iradesinden yapılır.',
    ],
    tacticalNote: 'Barikat, Çevre Projektörü ve Nöbetçi düzeni gece baskınlarının kaderini belirler.',
  },
  firstStranger: {
    id: 'firstStranger',
    eyebrow: 'KAPIDAKİ YABANCI',
    title: 'Bir tabak daha',
    mood: 'rain',
    lines: [
      'Islak bir paltonun içinden titreyen bir ses adını söyledi. Kapıyı aralamak, karanlığa güvenmek demekti; kapatmak ise bir daha aynaya bakamamak.',
      'Sofraya bir tabak daha kondu. Konserve aynı konserveydi ama ilk kez biri "afiyet olsun" dedi.',
      'Bodrum artık bir saklanma yeri değil; birbirine tutunan insanların evi.',
    ],
    tacticalNote: 'Her yeni kişi bir çift el ve bir ağız demek: tayınları, yatakları ve nöbet çizelgesini yeniden düşün.',
  },
  firstLoss: {
    id: 'firstLoss',
    eyebrow: 'İLK KAYIP',
    title: 'Duvardaki ilk isim',
    mood: 'ash',
    lines: [
      'Sabah kimse konuşmadı. Ranzanın üstündeki battaniye katlanmış, çaydanlığın yanındaki fincan ters çevrilmişti.',
      'Avludaki donmuş toprağı kazmak bir öğleden sonra sürdü. Mezar taşı yerine kırık bir tuğlaya tebeşirle bir ad yazıldı.',
      'Kuşatma artık yalnızca açlık ve soğuk değil; geride kalanların taşıdığı bir yas.',
    ],
    tacticalNote: 'Yas moralleri düşürür. Dinlenme, sıcak yemek ve birbirine yakın insanlar çöküşü önler.',
  },
  winterArrives: {
    id: 'winterArrives',
    eyebrow: 'KIŞ BASTIRIYOR',
    title: 'Beyaz kuşatma',
    mood: 'snow',
    lines: [
      'Sabah pencere pervazında buz çiçekleri açtı. Kuşatma altındaki şehrin üstüne kurşun gibi ağır bir kar örtüsü iniyor.',
      'Kömür ve odun artık cephaneden değerli. Dışarıda bırakılan her ayak izi karda sığınağa kadar uzanan bir haritaya dönüşüyor.',
      'Sobanın közü sönmezse bodrum nefes almaya devam edecek.',
    ],
    tacticalNote: 'Yalıtım, Soba ayarı ve Kalın Palto ekibi donma ve zatürreden korur.',
  },
  frontlineClose: {
    id: 'frontlineClose',
    eyebrow: 'CEPHE YAKLAŞIYOR',
    title: 'Duvarları titreten ufuk',
    mood: 'ash',
    lines: [
      'Topçu ateşi artık uzak bir gök gürültüsü değil; tavan sıvaları her sarsıntıda masaların üstüne dökülüyor.',
      'Fraksiyonlar komşu mahalleler için sokak sokak çarpışırken güvenli rotalar birer birer daralıyor.',
      'Ateşkes gününe kadar hem sığınağı hem de insanlığınızı ayakta tutmak zorundasınız.',
    ],
    tacticalNote: 'Haritada cephe hatlarını takip edin; fraksiyon diplomasisi ve takviyeli savunma kritik.',
  },
  bridgeRestored: {
    id: 'bridgeRestored',
    eyebrow: 'DÖNÜM NOKTASI · DEMİR KÖPRÜ',
    title: 'Nehrin öte yakası açıldı',
    mood: 'rain',
    lines: [
      'Çöken kirişlerin arasına uzatılan kalaslar ve çelik halatlar sisin içinde yeni bir geçit kurdu.',
      'Karşı yakadaki Hastane, Sanayi ve Ticaret Meydanı artık erişilebilir — ama orada bekleyen tehlikeler de çok daha sert.',
    ],
    tacticalNote: 'Doğu yakasında nadir tıbbi malzeme ve ekipman bulunur; güçlü silah ve zırhla gidin.',
  },
  lastWeek: {
    id: 'lastWeek',
    eyebrow: 'SON HAFTA · ATEŞKES SÖYLENTİSİ',
    title: 'Telsizdeki cızırtı',
    mood: 'rain',
    lines: [
      'Gece yarısı telsizin cızırtısı arasında yabancı bir dilde, sonra bizim dilimizde tek bir kelime duyuldu: müzakere.',
      'Kimse inanmak istemedi; inanıp da yanılmak, açlıktan daha çok acıtırdı. Yine de o gece biri duvardaki çentikleri saymaya başladı.',
      'Son günler en tehlikelileridir: cephe çekilirken geride kalan herkes elindekini kapmaya çalışır.',
    ],
    tacticalNote: 'Ateşkese birkaç gün kaldı. Hayatta kalan her kişi puan getirir; gereksiz riske girme, vicdanını da elden bırakma.',
  },
};

/** Sığınağın kendi kapısına gelen bir baskını anlatan rapor satırları (şehrin başka yerindeki çatışmalar değil). */
const HOME_RAID_RE = /kapıya dayandı|kapını zorladı|savunmayı aştı|bodruma sızdı|sığınağına baskın yaptı|kapıdaki pusu işe yaradı/i;

function homeRaidReported(state: GameState): boolean {
  return state.reports.some((r) => r.entries.some((e) => e.tag === 'defense' && HOME_RAID_RE.test(e.text)));
}

/** Prolog I. bölümdür; sonraki bölümler oyuncunun onları gördüğü sırayla numaralanır. */
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function chapterEyebrow(id: ChapterId, seen: readonly ChapterId[]): string {
  const chapter = STORY_CHAPTERS[id];
  if (id === 'bridgeRestored') return chapter.eyebrow;
  const order = seen.filter((c) => c !== 'bridgeRestored');
  const idx = order.indexOf(id);
  const n = (idx >= 0 ? idx : order.length) + 2;
  return `BÖLÜM ${ROMAN[n - 1] ?? n} · ${chapter.eyebrow}`;
}

export function isChapterId(id: unknown): id is ChapterId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(STORY_CHAPTERS, id);
}

/**
 * Önceki ve sonraki durum arasında yeni tetiklenen bir bölüm sinematiği olup olmadığını kontrol eder.
 * Bir gecede yalnızca bir bölüm gösterilir; aynı gece birden fazla dönüm noktası yaşanırsa
 * kalıcı koşullu olanlar (ilk baskın, ilk kayıp, ilk yabancı, son hafta) sonraki gecelere ertelenir.
 */
export function detectStoryChapter(
  before: GameState,
  after: GameState,
  seen: readonly ChapterId[],
): ChapterId | null {
  if (after.gameOver) return null;
  const fresh = (id: ChapterId) => !seen.includes(id);

  // 1. Kışın ilk günü (yalnızca geçiş gecesinde doğru olduğu için önce gelir)
  if (fresh('winterArrives') && !isWinter(before) && isWinter(after)) {
    return 'winterArrives';
  }

  // 2. İlk kayıp: bir karakter öldü
  if (fresh('firstLoss') && after.characters.some((c) => c.status === 'dead')) {
    return 'firstLoss';
  }

  // 3. Sığınağın kapısına gelen ilk baskın
  if (fresh('firstRaid') && homeRaidReported(after)) {
    return 'firstRaid';
  }

  // 4. Cephe komşu mahalleye veya Eski Mahalle'ye dayandığında
  const nearDistricts = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
  const nearOffensive = (after.offensives ?? []).some(
    (o) => o.startDay <= after.day && o.endDay >= after.day && nearDistricts.has(o.target),
  );
  if (fresh('frontlineClose') && nearOffensive && after.day >= 6) {
    return 'frontlineClose';
  }

  // 5. Köprü yeni onarıldıysa
  if (fresh('bridgeRestored') && !before.bridgeRepaired && after.bridgeRepaired) {
    return 'bridgeRestored';
  }

  // 6. Sonradan katılan ilk kişi
  if (fresh('firstStranger') && after.characters.some((c) => c.joinedDay > 1)) {
    return 'firstStranger';
  }

  // 7. Ateşkese bir hafta kala
  if (fresh('lastWeek') && after.day >= after.seasonLength - 6) {
    return 'lastWeek';
  }

  return null;
}

export interface CharacterEpilogue {
  charId: string;
  name: string;
  archetype: ArchetypeId;
  status: Character['status'];
  line: string;
}

export interface BranchingEnding {
  id: EndingId;
  eyebrow: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  epilogues: CharacterEpilogue[];
}

const SURVIVOR_EPILOGUES: Record<ArchetypeId, Record<Exclude<EndingId, 'silence'>, string>> = {
  doctor: {
    hope: 'Ateşkes sabahı mahalle revirini ilk kuran o oldu; nöbet çizelgesinde bu kez yeni doğanların adları yazıyordu.',
    ironFist: 'Herkesi hayatta tuttu ama geceleri kilitli kapıların ardında bıraktıkları sesler uzun süre peşini bırakmadı.',
    ashes: 'Çantasındaki son sargıyı komşu apartmandaki bir çocuğa verdi ve yeniden hastanenin yolunu tuttu.',
  },
  mechanic: {
    hope: 'Hurdadan kurduğu sobayı mahalle meydanına taşıdı; oğlundan gelen ilk mektubu tamirhanesinin önünde okudu.',
    ironFist: 'Bodrumun çelik kapısını sökmeyi reddetti; elindeki anahtar takımı artık barış zamanına ağır geliyordu.',
    ashes: 'Kırık jeneratörleri onararak şehrin ilk sokak lambasını yaktı; elleri hâlâ yağ içinde ama yüzünde sakin bir iz var.',
  },
  cook: {
    hope: 'Kuşatma bitince tencereyi sokağa çıkardı; bir avuç bulgurla başlayan sofra yeniden bütün mahalleyi topladı.',
    ironFist: 'Kilerdeki stokla ekibi kıştan çıkardı ama tarif defterinin son sayfalarını kimseye göstermeden kapattı.',
    ashes: 'Aşevinin camlarını naylonla kapatıp yeniden sıcak çorba kaynatmaya başladı.',
  },
  veteran: {
    hope: 'Nehir kıyısında yıkılan köprünün yeniden inşasında çalıştı; yıllar sonra ilk kez nöbet tutmadan uyudu.',
    ironFist: 'Sığınağı bir kale gibi savundu; ateşkes ilan edildiğinde bile tüfeğini kapı yanından kaldırmadı.',
    ashes: 'Üniformasız bir sessizlikle köprü ayağına baktı; bu kez kurtardığı hayatlar o gecenin ağırlığını biraz hafifletti.',
  },
  engineer: {
    hope: 'Çatıdaki röleyi şehrin ana iletişim hattına bağladı; karanlık sokaklara ışığı ilk getiren ekipteydi.',
    ironFist: 'Şebekeyi ayakta tuttu ama telsiz frekansını yalnızca kendi güvendiği birkaç kişiye açık bıraktı.',
    ashes: 'El çizimi şebeke haritasını belediye mühendislerine teslim edip mahallenin elektriğini geri getirdi.',
  },
  merchant: {
    hope: 'Eski veresiye defterini açıp hayatta kalan bütün komşuların borcunu tek kalemde sildi.',
    ironFist: 'Kuşatma boyunca kurduğu ağ onu şehrin en güçlü tüccarı yaptı; ama masasında artık eski dostları yoktu.',
    ashes: 'Çarşının külleri arasında küçük bir hırdavat tezgâhı açtı; bu kez çiviyle birlikte umut da dağıttı.',
  },
  athlete: {
    hope: 'Enkaz kaldırma ekiplerine öncülük etti; sırtında taşıdığı ağırlık bu kez yeni bir hayatın taşlarıydı.',
    ironFist: 'En tehlikeli gecelerden sağ çıktı ama sessiz sokaklarda bile gölgeleri izlemeyi bırakmadı.',
    ashes: 'Yıpranmış tırmanış ipini duvara astı; kırk beş günün yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine yazıp gönderemediği kırk beş mektubu ilk postayla ulaştırdı.',
  },
  retiree: {
    hope: 'Ceplerindeki tohum zarfları baharda mahalle bahçesinde filizlendi; bodrumdaki lamba artık güneşle yer değiştirdi.',
    ironFist: 'Tohumlarını kilitli kasada saklayıp kıştan çıkardı; toprağa yeniden güvenmesi zaman aldı.',
    ashes: 'Bodrum köşesinde büyüttüğü ilk fideleri yıkık avlunun toprağına dikti.',
  },
};

/** Sonun altına eklenen, oyuncunun kendi sezonundan çıkan kısa anma ve iyilik satırları. */
function seasonEcho(state: GameState, id: EndingId): string[] {
  const out: string[] = [];
  const dead = state.characters.filter((c) => c.status === 'dead');
  const left = state.characters.filter((c) => c.status === 'left');
  if (dead.length === 1) {
    out.push(`Bodrum duvarındaki çentiklerin yanına tek bir ad kazındı: ${dead[0]!.name}. Her sabah ilk o duvara bakıldı.`);
  } else if (dead.length > 1) {
    const names = dead.map((c) => c.name);
    out.push(
      `Bodrum duvarındaki çentiklerin yanına ${dead.length} ad kazındı: ${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}. Kimse o duvarı boyamaya razı olmadı.`,
    );
  }
  if (left.length > 0) {
    out.push(
      left.length === 1
        ? `${left[0]!.name} bir gece kapıdan çıkıp gitti. Ateşkesten sonra panolara asılan kayıp ilanlarında onun yüzü de vardı.`
        : `${left.length} kişi yükü taşıyamayıp karanlığa yürüdü. Ateşkesten sonra panolara asılan kayıp ilanlarında onların yüzleri de vardı.`,
    );
  }
  if (state.helped >= 5) {
    out.push(`Kuşatma boyunca kapınızdan ${state.helped} kez yardım çıktı. Mahallede adınız artık bir sığınak değil, bir söz olarak anılıyor.`);
  } else if (state.helped === 0 && id !== 'hope' && id !== 'silence') {
    out.push('Kimseye kapı açılmadı, kimseyle lokma bölüşülmedi. Hayatta kaldınız; ama şehir sizi hatırlamayacak.');
  }
  return out;
}

/** Oyun sonu durumuna, ahlaki kayda ve ekip kaderine göre 4 dallanan sondan birini hesaplar. */
export function computeBranchingEnding(state: GameState): BranchingEnding {
  const survivors = activeCharacters(state);
  const churchRep = state.factions?.church?.reputation ?? 0;

  let id: EndingId;
  if (state.gameOver?.reason === 'allDead' || survivors.length === 0) {
    id = 'silence';
  } else if (state.moralRecord >= 2 && (state.helped >= 2 || churchRep >= 20)) {
    id = 'hope';
  } else if (state.moralRecord <= -2) {
    id = 'ironFist';
  } else {
    id = 'ashes';
  }

  const epilogues: CharacterEpilogue[] = state.characters.map((c) => {
    if (c.status === 'dead') {
      return {
        charId: c.id,
        name: c.name,
        archetype: c.archetype,
        status: c.status,
        line: `${c.endedDay ?? state.day}. günde kuşatma onu aldı; bodrum duvarındaki çentikte adı sessizce kaldı.`,
      };
    }
    if (c.status === 'left') {
      return {
        charId: c.id,
        name: c.name,
        archetype: c.archetype,
        status: c.status,
        line: `${c.endedDay ?? state.day}. günde ağırlığa dayanamayıp karanlığa karıştı; ateşkes sonrası izine rastlanmadı.`,
      };
    }
    const line =
      id === 'silence'
        ? 'Bodrumda yalnızca soğuyan bir soba kaldı.'
        : SURVIVOR_EPILOGUES[c.archetype][id];
    return {
      charId: c.id,
      name: c.name,
      archetype: c.archetype,
      status: c.status,
      line,
    };
  });

  if (id === 'hope') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · ATEŞKES VE UMUT SONU`,
      title: 'Şafakta Açılan Kapı',
      subtitle: 'İnsanlığınızı kaybetmeden kuşatmadan çıktınız.',
      paragraphs: [
        `${state.seasonLength} günlük karanlığın ardından telsizde ilk kez silah sesleri değil, ateşkes bildirisi yankılandı. Bodrum kapısı dışarı açıldığında avluda komşularınızın yüzleri vardı.`,
        `Paylaştığınız lokmalar, geri çevirmediğiniz kapılar ve zor gecelerde koruduğunuz vicdan bu şehri yeniden ayağa kaldıracak ilk harç oldu. ${survivors.length} kişi güneşin altına başı dik çıktı.`,
        ...seasonEcho(state, id),
      ],
      epilogues,
    };
  }

  if (id === 'ironFist') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · DEMİR YUMRUK SONU`,
      title: 'Soğuk Kalenin Hayatta Kalanları',
      subtitle: 'Hayatta kaldınız — ama bunun bedeli ağır oldu.',
      paragraphs: [
        `Ateşkes ilan edildiğinde bodrumunuz hâlâ ayaktaydı; barikatlar sağlam, depolar doluydu. Fakat nefes almak için kapattığınız kapılar ve sert kararlar duvarların arasında ağır bir sessizlik bıraktı.`,
        `${survivors.length} kişi kuşatmayı atlattı. Şehir yeniden kurulacak, ancak geceleri verilen emirlerin yankısı kolay kolay silinmeyecek.`,
        ...seasonEcho(state, id),
      ],
      epilogues,
    };
  }

  if (id === 'ashes') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · KÜLLERİN ORTASINDA SON`,
      title: 'Kırk Beş Günün Ardından',
      subtitle: 'Ne aziz ne zalim — yalnızca hayatta kalan insanlar.',
      paragraphs: [
        `Silahlar sustuğunda gökyüzünden hâlâ ince bir kül yağıyordu. Bazı geceler merhamet ettiniz, bazı geceler yalnızca ertesi sabahı görmek için gözünüzü yumdunuz.`,
        `Bodrumdan çıkan ${survivors.length} kişi, yıkık sokaklara bakarken tek bir şeyi biliyordu: en zor kış geride kaldı.`,
        ...seasonEcho(state, id),
      ],
      epilogues,
    };
  }

  return {
    id: 'silence',
    eyebrow: `${state.day}. GÜN · SESSİZLİK SONU`,
    title: 'Sığınak Sessizliğe Büründü',
    subtitle: 'Soba söndü, duvardaki çentikler yarım kaldı.',
    paragraphs: [
      `Kuşatmanın ${state.day}. gününde bodrumun son lambası da titreyip söndü. Pencereden süzülen rüzgâr boş ranzaların ve yarım kalmış not defterlerinin üzerinden geçti.`,
      `Ateşkes haftalar sonra ilan edildiğinde bu kapıyı içeriden açacak kimse kalmamıştı.`,
      ...seasonEcho(state, 'silence'),
    ],
    epilogues,
  };
}

/** Sığınak içi karakter konuşma balonu ve bağlamsal fısıltı seçici (sayısız, ikonsuz, doğal 1. tekil insan cümleleri) */
export function pickShelterBubble(char: Character, state: GameState, tick: number): string {
  if (char.lastPoseAction?.label) {
    return char.lastPoseAction.label;
  }

  const winter = isWinter(state);
  const lines: string[] = [];

  if (char.traumaNote) {
    lines.push(char.traumaNote);
  }
  if (char.morale <= 20) {
    lines.push(
      'Artık dayanamıyorum… biriyle konuşmaya ihtiyacım var.',
      'Her şey anlamsız geliyor, nefes almak bile ağır.',
      'Gözümü kapatsam o sesler gitmiyor…',
    );
  } else if (char.morale <= 42) {
    lines.push(
      'İçim daralıyor, bu kuşatma hiç bitmeyecekmiş gibi.',
      'Biraz dertleşecek biri olsa belki kafam dağılır.',
      'Ellerim titriyor, kendimi toparlamam lazım…',
    );
  }

  if (char.thirst >= 70 && char.thirst >= char.hunger) {
    lines.push(
      'Boğazım kurudu, bir yudum su iyi gelirdi…',
      'Dilim damağım kurudu, mataramda tek damla kalmadı.',
      'Çok susadım, bir bardak temiz su olsa kendime gelirdim.',
    );
  } else if (char.hunger >= 70) {
    lines.push(
      'Karnım kazınıyor, açlıktan başım dönmeye başladı.',
      'Midem zil çalıyor, sıcak bir lokma olsa keşke.',
      'Açlık fena bastırdı, bir şeyler atıştırmam lazım.',
    );
  } else if (char.thirst >= 50 && char.thirst >= char.hunger) {
    lines.push(
      'Susadım, ağzım kuruyor…',
      'Bir bardak su içsem iyi olacak.',
      'Su fıçısında biraz temiz su kaldı mı acaba?',
    );
  } else if (char.hunger >= 50) {
    lines.push(
      'Karnım acıktı, mutfakta yiyecek bir şey kaldı mı?',
      'Biraz acıktım, bir iki lokma bir şey yesem iyi gelir.',
      'Ocakta sıcak bir şey kaynatsak hepimize iyi gelir.',
    );
  }

  if (char.wound > 0) lines.push('Sargıyı değiştirmem gerek, yaram sızlıyor.');
  if (char.illness > 0) lines.push('Üşütmüşüm, biraz dinlensem geçer.');
  if (char.fatigue >= 72) lines.push('Gözlerim kapanıyor, ayakta duracak halim kalmadı…');
  if (winter && state.heaterMode === 'off') lines.push('Burası buz gibi, sobayı yaksak iyi olacak.');
  if (state.powerStorage <= 0) {
    lines.push(
      'Akü tamamen boşaldı, kameralar ve alarm devre dışı kaldı.',
      'Zifiri karanlıkta oturmak sinirlerimi bozuyor, aküyü şarj etmeliyiz.',
    );
  } else if (!(state.powerSwitches?.nightLights ?? true)) {
    lines.push('Akü bitmesin diye lambaları kapattık ama karanlık içimi daraltıyor.');
  } else if (state.powerStorage <= 6) {
    lines.push('Akü zayıflıyor, lambalar titremeye başladı.');
  }

  if (lines.length === 0) {
    if (char.orders.night.kind === 'guard') {
      lines.push('Kapıda gözüm açık, rahat uyuyun.', 'Barikatın takozunu bir kez daha kontrol edeyim.');
    } else if (char.orders.night.kind === 'scavenge') {
      lines.push('Çantayı hazırladım, hava kararsın çıkacağım.', 'Bu gece sessiz girip çıkmam gerek.');
    } else if (char.orders.day.kind === 'craft') {
      lines.push('Şu parçayı yerine oturtursam tamamdır.', 'Tezgâhta elden geçecek çok iş var.');
    } else if (char.orders.day.kind === 'garden') {
      lines.push('Filizler ışığı sevdi, yakında toparlar.', 'Toprak nemini koruyor, tohumlar tuttu.');
    } else if (char.orders.day.kind === 'radio') {
      lines.push('Doğu yakasından zayıf bir sinyal geliyor.', 'Frekans şimdilik temiz, dinlemedeyim.');
    } else if (char.orders.day.kind === 'treat') {
      lines.push('Sargılar temiz, enfeksiyona izin vermeyelim.', 'Ateşin düşüyor, biraz daha dinlen.');
    } else if ((state.structures.stove ?? 0) > 0 && char.archetype === 'cook') {
      lines.push('Tencerenin altını kısayım da dibi tutmasın.', 'Elimizdeki erzağı idareli kullanırsak kışı çıkarırız.');
    } else {
      const rel = state.relationships.find((r) => r.charA === char.id || r.charB === char.id);
      if (rel?.lastDialogue) {
        lines.push(rel.lastDialogue.length > 58 ? `${rel.lastDialogue.slice(0, 55)}…` : rel.lastDialogue);
      }
      if (char.morale >= 65) {
        lines.push('Birlikte kalırsak bu kışı da atlatırız.', 'Çay demlenecek sakin günler de gelecek.');
      } else {
        lines.push('Duvardaki çentikler her gün biraz daha uzuyor…', 'Dışarıda yine derinden top sesleri geliyor.');
      }
    }
  }

  const idx = Math.abs((tick + char.id.charCodeAt(char.id.length - 1)) % lines.length);
  return lines[idx]!;
}

/** Sığınakta karşılaşan iki karakter arasında karşılıklı (Soru → Cevap) diyalog üretir */
export function pickPairDialogue(
  charA: Character,
  charB: Character,
  state: GameState,
  tick: number,
): { lineA: string; lineB: string } {
  const firstA = charA.name.replace(/^Dr\. /, '').split(' ')[0]!;
  const firstB = charB.name.replace(/^Dr\. /, '').split(' ')[0]!;
  const winter = isWinter(state);
  const rel = state.relationships.find(
    (r) =>
      (r.charA === charA.id && r.charB === charB.id) ||
      (r.charA === charB.id && r.charB === charA.id),
  );

  const pairs: Array<{ lineA: string; lineB: string }> = [];

  if (charA.wound > 0 || charB.wound > 0) {
    const hurt = charA.wound > 0 ? firstA : firstB;
    pairs.push({
      lineA: `${hurt}, sargın kan sızdırıyor; zorlama kendini.`,
      lineB: 'Biraz sızlıyor ama ayaktayım, merak etme.',
    });
  }

  if (winter) {
    pairs.push(
      {
        lineA: `${firstB}, rüzgâr baca deliğinden uğulduyor; odun yetecek mi?`,
        lineB: `İdareli yakarsak sabaha çıkarız ${firstA}, közü söndürmeyelim.`,
      },
      {
        lineA: 'Ellerim uyuştu… sobanın yanına geçelim mi biraz?',
        lineB: 'Gel, çaydanlıkta sıcak su kaldı, içimiz ısınsın.',
      },
    );
  }

  if (charA.orders.night.kind === 'scavenge' || charB.orders.night.kind === 'scavenge') {
    pairs.push({
      lineA: 'Bu gece devriyeler sıklaşmış diyorlar, çantan hazır mı?',
      lineB: 'Feneri ve levyeyi kontrol ettim; gölgelerden ayrılmayacağım.',
    });
  }

  if (rel?.status === 'bonded') {
    pairs.push({
      lineA: `İyi ki buradasın ${firstB}, tek başıma bu bodrumda dayanamazdım.`,
      lineB: `Beraber çıkacağız buradan ${firstA}, az kaldı.`,
    });
  } else if (rel?.status === 'tense' || rel?.status === 'conflicted') {
    pairs.push({
      lineA: 'Erzak hesabını tekrar kontrol ettim, payları dikkatli dağıtalım.',
      lineB: 'Herkes kendi nöbetini aksatmasın yeter.',
    });
  }

  pairs.push(
    {
      lineA: `${firstB}, dışarıdaki top sesleri bugün daha mı yakın?`,
      lineB: `Kuzey mahallesinden geliyor ${firstA}, kemer sağlam duruyor.`,
    },
    {
      lineA: 'Telsizde ateşkes söylentisi dolaşıyor, sence doğru mu?',
      lineB: 'Umudu kaybetmeyelim ama barikatı da gevşetmeyelim.',
    },
  );

  const idx = Math.abs((tick + charA.id.charCodeAt(0) + charB.id.charCodeAt(0)) % pairs.length);
  return pairs[idx]!;
}
