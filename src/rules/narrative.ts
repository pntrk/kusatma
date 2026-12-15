// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
import { firstNameOf, trNameSuffix } from './dilemmas';
import { activeCharacters, isWinter } from './helpers';
import { neighbors } from './territory';
import type { ArchetypeId, Character, GameState } from './types';

export type ChapterId =
  | 'firstRaid'
  | 'firstLoss'
  | 'winterArrives'
  | 'frontlineClose'
  | 'bridgeRestored'
  | 'thaw'
  | 'lastDays';
export type EndingId = 'hope' | 'ironFist' | 'ashes' | 'lastWatch' | 'silence';

export interface StoryChapterCin {
  id: ChapterId;
  /** Bölüm numarasız üst başlık; numara görülme sırasına göre eklenir (Bölüm I önsözdür). */
  eyebrow: string;
  /** false: numarasız dönüm noktası (ör. köprü). */
  numbered: boolean;
  title: string;
  mood: 'fire' | 'snow' | 'ash' | 'rain';
  /** {name}, {day}, {left}, {crew}, {ceasefire} yer tutucuları `chapterView` ile doldurulur. */
  lines: string[];
  /** Bölüm sonunda ekranda belirecek kısa stratejik not */
  tacticalNote: string;
}

export const STORY_CHAPTERS: Record<ChapterId, StoryChapterCin> = {
  firstRaid: {
    id: 'firstRaid',
    eyebrow: 'İLK BASKIN',
    numbered: true,
    title: 'Kapının ardındaki gölgeler',
    mood: 'fire',
    lines: [
      'Şehirde açlık büyüdükçe gecenin sessizliği de bitti. Artık yalnızca soğuk değil, karanlıktan gelen ayak sesleri de kapıyı yokluyor.',
      'Merdiven boşluğunda bırakılan her iz, yanık unutulan her ışık başka bir sığınağa davetiye çıkarıyor.',
      'Bu gece anladınız: barikat yalnızca tahtadan değil, nöbet tutanların iradesinden yapılır.',
    ],
    tacticalNote: 'Barikat, Çevre Projektörü ve Nöbetçi düzeni gece baskınlarının kaderini belirler.',
  },
  firstLoss: {
    id: 'firstLoss',
    eyebrow: 'İLK KAYIP',
    numbered: true,
    title: 'Duvardaki ilk isim',
    mood: 'ash',
    lines: [
      '{name} artık aramızda değil. Bodrum duvarındaki çentiklerin yanına, kömürle ilk kez bir isim yazıldı.',
      'Kimse yüksek sesle söylemiyor ama herkes aynı şeyi düşünüyor: sıradaki kim olacak?',
      'Yas tutmaya vakit yok. Yine de o akşam sofrada boş kalan yere kimse oturmadı.',
    ],
    tacticalNote: 'Bir kayıp ekibin moralini sarsar; moral çöken karakter sığınağı terk edebilir. Teselli et, dinlendir, birbirine bağlı ikilileri bir arada tut.',
  },
  winterArrives: {
    id: 'winterArrives',
    eyebrow: 'KIŞ BASTIRIYOR',
    numbered: true,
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
    numbered: true,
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
    numbered: false,
    title: 'Nehrin öte yakası açıldı',
    mood: 'rain',
    lines: [
      'Çöken kirişlerin arasına uzatılan kalaslar ve çelik halatlar sisin içinde yeni bir geçit kurdu.',
      'Kuşatmanın ilk gecesinden beri ilk kez biri nehrin karşısına yürüyerek geçebilecek. Karşı yakada kalan babalar, kız kardeşler, oğullar… belki bir haber.',
      'Karşı yakadaki Hastane, Sanayi ve Ticaret Meydanı artık erişilebilir — ama orada bekleyen tehlikeler de çok daha sert.',
    ],
    tacticalNote: 'Doğu yakasında nadir tıbbi malzeme ve ekipman bulunur; güçlü silah ve zırhla gidin.',
  },
  thaw: {
    id: 'thaw',
    eyebrow: 'ÇÖZÜLME',
    numbered: true,
    title: 'Saçaklardan damlayan zaman',
    mood: 'rain',
    lines: [
      'Sabah ilk kez damla sesleriyle uyandınız. Saçaklardaki buzlar eriyor, sokaklardaki kar kirli bir çamura dönüşüyor.',
      'Kışı atlattınız ama şehir de sizin gibi tükendi: raflar boş, mahallelerde çaresizlik kardan daha derin.',
      'Ateşkese {left} gece kaldı. Telsizdeki cızırtının arasından ilk kez "müzakere" kelimesi duyuldu.',
    ],
    tacticalNote: 'Yollar açılıyor ama bölgeler tükendi. Kalan erzağı son geceye yetecek şekilde böl, gereksiz riske girme.',
  },
  lastDays: {
    id: 'lastDays',
    eyebrow: 'ATEŞKES ARİFESİ',
    numbered: true,
    title: 'Son çentikler',
    mood: 'fire',
    lines: [
      'Telsizde aynı bildiri saatte bir tekrarlanıyor: {ceasefire}. günün gecesi bittiğinde silahlar susacak.',
      'Ama son günler en tehlikelisi. Fraksiyonlar masaya güçlü oturmak için son mahalleleri almaya çalışıyor; yağmacılar kaybedecek bir şeyi kalmayanların cesaretiyle geziyor.',
      'Duvarda yalnızca {left} çentiklik yer kaldı. {crew} kişi, o kapının açılacağı sabahı görmek için nefesini tutuyor.',
    ],
    tacticalNote: 'Son günlerde verdiğin kararlar hangi sonla çıkacağını belirler: vicdan kaydı, yardım ettiğin insanlar ve hayatta kalanlar.',
  },
};

/** Bölümün görülme sırasındaki numarası (Bölüm I önsözdür); numarasız bölüm için null. */
export function chapterNumber(id: ChapterId, seen: readonly ChapterId[]): number | null {
  if (!STORY_CHAPTERS[id].numbered) return null;
  const order = seen.filter((c) => STORY_CHAPTERS[c].numbered);
  const idx = order.indexOf(id);
  return (idx < 0 ? order.length : idx) + 2;
}

const ROMAN: Array<[number, string]> = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];
export function toRoman(n: number): string {
  let out = '';
  let rest = Math.max(1, Math.floor(n));
  for (const [v, r] of ROMAN) {
    while (rest >= v) {
      out += r;
      rest -= v;
    }
  }
  return out;
}

/** Sığınaktan ilk ayrılan (ölen ya da terk eden) karakter. */
function firstLost(state: GameState): Character | undefined {
  return state.characters
    .filter((c) => c.status !== 'active')
    .sort((a, b) => (a.endedDay ?? 0) - (b.endedDay ?? 0))[0];
}

/** Bölümün ekranda gösterilecek hâli: numaralı üst başlık ve doldurulmuş satırlar. */
export function chapterView(
  id: ChapterId,
  state: GameState,
  seen: readonly ChapterId[],
): { eyebrow: string; title: string; mood: StoryChapterCin['mood']; lines: string[]; tacticalNote: string } {
  const ch = STORY_CHAPTERS[id];
  const num = chapterNumber(id, seen);
  const lost = firstLost(state);
  const left = Math.max(1, state.seasonLength - state.day + 1);
  const fill = (t: string) =>
    t
      .replaceAll('{name}', lost?.name ?? 'Biri')
      .replaceAll('{day}', String(state.day))
      .replaceAll('{left}', String(left))
      .replaceAll('{crew}', String(activeCharacters(state).length))
      .replaceAll('{ceasefire}', String(state.seasonLength));
  let lines = ch.lines.map(fill);
  if (id === 'firstLoss' && lost?.status === 'left') {
    lines = [
      fill('{name} bir gece yarısı çantasını aldı ve tek kelime etmeden karanlığa yürüdü. Arkasında yalnızca katlanmış bir battaniye kaldı.'),
      'Kimse onu suçlamıyor; her biriniz o kapıya en az bir kez bakıp aynı şeyi düşündünüz.',
      'Bodrum biraz daha sessiz, biraz daha soğuk. Kalanlar birbirine daha sıkı tutunmak zorunda.',
    ];
  }
  return {
    eyebrow: num === null ? ch.eyebrow : `BÖLÜM ${toRoman(num)} · ${ch.eyebrow}`,
    title: ch.title,
    mood: ch.mood,
    lines,
    tacticalNote: ch.tacticalNote,
  };
}

/**
 * Bu gecenin ardından gösterilecek bölüm sinematiği. Gece başına bir bölüm gösterilir;
 * yalnızca o geceye ait olaylar (baskın) önce gelir, kalıcı durumlar (kış, cephe, kayıp,
 * köprü) gösterilmedikçe sonraki gecelerde de tetiklenmeye devam eder, böylece aynı
 * gece birden çok dönüm noktası çakışırsa hiçbiri kaybolmaz.
 */
export function detectStoryChapter(
  before: GameState,
  after: GameState,
  seen: readonly ChapterId[],
): ChapterId | null {
  if (after.gameOver) return null;
  const unseen = (id: ChapterId) => !seen.includes(id);

  // 1. Sığınağa ilk gece baskını (yalnızca bu geceye ait; bizim rakibe yaptığımız baskın sayılmaz)
  const log = after.nightLog;
  if (unseen('firstRaid') && log?.homeRaid && log.day === before.day) return 'firstRaid';

  // 2. İlk kayıp: ekipten biri öldü ya da sığınağı terk etti
  if (unseen('firstLoss') && after.characters.some((c) => c.status !== 'active')) return 'firstLoss';

  // 3. Kış
  if (unseen('winterArrives') && isWinter(after)) return 'winterArrives';

  // 4. Köprü onarıldı
  if (unseen('bridgeRestored') && after.bridgeRepaired) return 'bridgeRestored';

  // 5. Cephe komşu mahalleye veya Eski Mahalle'ye dayandığında
  const nearDistricts = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
  const nearOffensive = (after.offensives ?? []).some(
    (o) => o.startDay <= after.day && o.endDay >= after.day && nearDistricts.has(o.target),
  );
  if (unseen('frontlineClose') && nearOffensive && after.day >= 6) return 'frontlineClose';

  // 6. Çözülme
  if (unseen('thaw') && after.day > after.winterEnd) return 'thaw';

  // 7. Ateşkes arifesi: son dört gün
  if (unseen('lastDays') && after.day >= after.seasonLength - 3) return 'lastDays';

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

const SURVIVOR_EPILOGUES: Record<ArchetypeId, Record<'hope' | 'ironFist' | 'ashes' | 'lastWatch', string>> = {
  doctor: {
    hope: 'Ateşkes sabahı mahalle revirini ilk kuran o oldu; nöbet çizelgesinde bu kez yeni doğanların adları yazıyordu.',
    ironFist: 'Herkesi hayatta tuttu ama geceleri kilitli kapıların ardında bıraktıkları sesler uzun süre peşini bırakmadı.',
    ashes: 'Çantasındaki son sargıyı komşu apartmandaki bir çocuğa verdi ve yeniden hastanenin yolunu tuttu.',
    lastWatch: 'Revirde son hastasını da kaybettiği gece nöbet çizelgesini duvardan indirmedi; ateşkes sabahı üstü çizili bütün isimleri tek tek yeniden yazdı.',
  },
  mechanic: {
    hope: 'Hurdadan kurduğu sobayı mahalle meydanına taşıdı; oğlundan gelen ilk mektubu tamirhanesinin önünde okudu.',
    ironFist: 'Bodrumun çelik kapısını sökmeyi reddetti; elindeki anahtar takımı artık barış zamanına ağır geliyordu.',
    ashes: 'Kırık jeneratörleri onararak şehrin ilk sokak lambasını yaktı; elleri hâlâ yağ içinde ama yüzünde sakin bir iz var.',
    lastWatch: 'Bodrumdaki herkesin sobasını kendi elleriyle söktü ve sakladı; oğlunu bulduğunda ona anlatacak çok fazla ad vardı.',
  },
  cook: {
    hope: 'Kuşatma bitince tencereyi sokağa çıkardı; bir avuç bulgurla başlayan sofra yeniden bütün mahalleyi topladı.',
    ironFist: 'Kilerdeki stokla ekibi kıştan çıkardı ama tarif defterinin son sayfalarını kimseye göstermeden kapattı.',
    ashes: 'Aşevinin camlarını naylonla kapatıp yeniden sıcak çorba kaynatmaya başladı.',
    lastWatch: 'Ateşkes akşamı tencereyi yine altı kişilik kaynattı. Tabakları masaya dizip kapıyı açık bıraktı.',
  },
  veteran: {
    hope: 'Nehir kıyısında yıkılan köprünün yeniden inşasında çalıştı; yıllar sonra ilk kez nöbet tutmadan uyudu.',
    ironFist: 'Sığınağı bir kale gibi savundu; ateşkes ilan edildiğinde bile tüfeğini kapı yanından kaldırmadı.',
    ashes: 'Üniformasız bir sessizlikle köprü ayağına baktı; bu kez kurtardığı hayatlar o gecenin ağırlığını biraz hafifletti.',
    lastWatch: 'Son nöbeti tek başına tuttu. Ateşkes ilan edildiğinde silahını bodrum duvarındaki isimlerin altına bıraktı.',
  },
  engineer: {
    hope: 'Çatıdaki röleyi şehrin ana iletişim hattına bağladı; karanlık sokaklara ışığı ilk getiren ekipteydi.',
    ironFist: 'Şebekeyi ayakta tuttu ama telsiz frekansını yalnızca kendi güvendiği birkaç kişiye açık bıraktı.',
    ashes: 'El çizimi şebeke haritasını belediye mühendislerine teslim edip mahallenin elektriğini geri getirdi.',
    lastWatch: 'Telsizde aynı frekansı ateşkesten sonra da açık tuttu; bodrumdan cevap veren tek ses artık kendisiydi.',
  },
  merchant: {
    hope: 'Eski veresiye defterini açıp hayatta kalan bütün komşuların borcunu tek kalemde sildi.',
    ironFist: 'Kuşatma boyunca kurduğu ağ onu şehrin en güçlü tüccarı yaptı; ama masasında artık eski dostları yoktu.',
    ashes: 'Çarşının külleri arasında küçük bir hırdavat tezgâhı açtı; bu kez çiviyle birlikte umut da dağıttı.',
    lastWatch: 'Veresiye defterinin her sayfasına bir isim daha ekledi; hiçbirinin borcunu silmedi, çünkü silmek unutmak demekti.',
  },
  athlete: {
    hope: 'Enkaz kaldırma ekiplerine öncülük etti; sırtında taşıdığı ağırlık bu kez yeni bir hayatın taşlarıydı.',
    ironFist: 'En tehlikeli gecelerden sağ çıktı ama sessiz sokaklarda bile gölgeleri izlemeyi bırakmadı.',
    ashes: 'Yıpranmış tırmanış ipini duvara astı; kırk beş günün yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
    lastWatch: 'Kimseyi bırakmadı; enkazdan çıkardığı son kişi kendisiydi. Ateşkes sabahı ilk kez dinlenmesini söyleyecek kimse yoktu.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
    lastWatch: 'Defterin son sayfasına bodrumdaki herkesin adını yazdı ve ilk yayında hepsini tek tek okudu.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine yazıp gönderemediği kırk beş mektubu ilk postayla ulaştırdı.',
    lastWatch: 'Gönderemediği mektuplara artık bodrumdakilerin ailelerine yazdıklarını da ekledi; hepsini kendi eliyle teslim etmeye yemin etti.',
  },
  retiree: {
    hope: 'Ceplerindeki tohum zarfları baharda mahalle bahçesinde filizlendi; bodrumdaki lamba artık güneşle yer değiştirdi.',
    ironFist: 'Tohumlarını kilitli kasada saklayıp kıştan çıkardı; toprağa yeniden güvenmesi zaman aldı.',
    ashes: 'Bodrum köşesinde büyüttüğü ilk fideleri yıkık avlunun toprağına dikti.',
    lastWatch: 'Baharda avluya diktiği her fideye, kuşatmada kaybettiği bir arkadaşının adını verdi.',
  },
};

/** Hayatta kalanın, kuşatmada kaybettiği yakın arkadaşı (bağ kurmuş ilişki). */
function lostBond(state: GameState, c: Character): Character | undefined {
  for (const r of state.relationships ?? []) {
    if (r.status !== 'bonded') continue;
    const otherId = r.charA === c.id ? r.charB : r.charB === c.id ? r.charA : null;
    if (!otherId) continue;
    const other = state.characters.find((o) => o.id === otherId);
    if (other && other.status !== 'active') return other;
  }
  return undefined;
}

const firstName = firstNameOf;

/** Türkçe tamlayan (ilgi) eki: Mert'in, Burak'ın, Tuna'nın, Göksu'nun. */
export function genitive(name: string): string {
  return trNameSuffix(name, 'gen');
}

/** Ad listesini Türkçe doğal biçimde birleştirir: "A", "A ve B", "A, B ve C". */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`;
}

/** Oyun sonu durumuna, ahlaki kayda ve ekip kaderine göre 5 dallanan sondan birini hesaplar. */
export function computeBranchingEnding(state: GameState): BranchingEnding {
  const survivors = activeCharacters(state);
  const dead = state.characters.filter((c) => c.status === 'dead');
  const gone = state.characters.filter((c) => c.status === 'left');
  const churchRep = state.factions?.church?.reputation ?? 0;

  let id: EndingId;
  if (state.gameOver?.reason === 'allDead' || survivors.length === 0) {
    id = 'silence';
  } else if (state.moralRecord >= 2 && (state.helped >= 2 || churchRep >= 20)) {
    id = 'hope';
  } else if (survivors.length === 1 && dead.length + gone.length >= 2) {
    id = 'lastWatch';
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
    let line = id === 'silence' ? 'Bodrumda yalnızca soğuyan bir soba kaldı.' : SURVIVOR_EPILOGUES[c.archetype][id];
    if (id !== 'silence') {
      const bond = lostBond(state, c);
      if (bond) {
        line += bond.status === 'dead'
          ? ` ${genitive(firstName(bond.name))} boş kalan ranzasına bakmadan hâlâ uyuyamıyor.`
          : ` ${genitive(firstName(bond.name))} bir gün kapıyı yeniden çalacağına hâlâ inanıyor.`;
      }
    }
    return {
      charId: c.id,
      name: c.name,
      archetype: c.archetype,
      status: c.status,
      line,
    };
  });

  // Her sonun ortak, oyuna özgü hafıza satırları
  const details: string[] = [];
  if (dead.length > 0) {
    const names = dead.map((c) => firstName(c.name));
    details.push(
      dead.length === 1
        ? `Bodrum duvarındaki çentiklerin yanında tek bir ad var: ${names[0]}. Kapı açıldığında herkes önce o duvara baktı.`
        : `Bodrum duvarındaki çentiklerin yanında ${dead.length} ad var: ${joinNames(names)}. Kapı açıldığında herkes önce o duvara baktı.`,
    );
  }
  if (state.bridgeRepaired) {
    details.push('Sizin onardığınız Demir Köprü, ateşkes sabahı karşı yakaya geçen ilk kalabalığı taşıdı; nehrin iki yakası kırk beş gün sonra ilk kez birbirine sarıldı.');
  }
  const homeCtrl = state.districts?.[HOME_DISTRICT]?.controller;
  if (homeCtrl) {
    const fname = state.factions?.[homeCtrl]?.name ?? 'bir fraksiyon';
    details.push(`Eski Mahalle'nin sokakları ateşkes ilan edildiğinde ${fname} bayrağı altındaydı; yeni düzenin kimin kurallarıyla kurulacağı belirsiz.`);
  }
  if (state.helped >= 4) {
    details.push(`Kapınızı çalan ${state.helped} kişiye el uzattınız; onlardan bazıları ateşkes sabahı ellerinde çiçek ve ekmekle avluda bekliyordu.`);
  }

  if (id === 'hope') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · ATEŞKES VE UMUT SONU`,
      title: 'Şafakta Açılan Kapı',
      subtitle: 'İnsanlığınızı kaybetmeden kuşatmadan çıktınız.',
      paragraphs: [
        `${state.seasonLength} günlük karanlığın ardından telsizde ilk kez silah sesleri değil, ateşkes bildirisi yankılandı. Bodrum kapısı dışarı açıldığında avluda komşularınızın yüzleri vardı.`,
        `Paylaştığınız lokmalar, geri çevirmediğiniz kapılar ve zor gecelerde koruduğunuz vicdan bu şehri yeniden ayağa kaldıracak ilk harç oldu. ${survivors.length} kişi güneşin altına başı dik çıktı.`,
        ...details,
      ],
      epilogues,
    };
  }

  if (id === 'lastWatch') {
    const last = survivors[0]!;
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · SON NÖBETÇİ SONU`,
      title: 'Kapıyı Açan Tek Kişi',
      subtitle: 'Kuşatmadan çıktın — ama yalnız.',
      paragraphs: [
        `Ateşkes bildirisi telsizden okunduğunda bodrumda onu dinleyen tek kişi ${last.name} idi. Sobanın başındaki tabureler, duvara asılı montlar ve yarım kalmış bir iskambil eli olduğu gibi duruyordu.`,
        `${firstName(last.name)} kapıyı açmadan önce uzun süre bekledi; sanki biri arkasından "Ben de geliyorum," diyecekti. Sonra çentiklerin yanındaki adlara son bir kez dokunup güneşe yürüdü.`,
        ...details,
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
        ...details,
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
        ...details,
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
      `Duvardaki çentikler ${Math.max(0, state.seasonLength - state.day)} gün eksik kaldı. Ateşkes ilan edildiğinde bu kapıyı içeriden açacak kimse kalmamıştı.`,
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
  const firstA = firstNameOf(charA.name);
  const firstB = firstNameOf(charB.name);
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
