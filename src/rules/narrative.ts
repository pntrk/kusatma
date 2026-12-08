// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT, INITIAL_FACTIONS } from './content';
import { activeCharacters, isWinter } from './helpers';
import { neighbors } from './territory';
import type { ArchetypeId, Character, GameState } from './types';

export type ChapterId =
  | 'firstRaid'
  | 'winterArrives'
  | 'frontlineClose'
  | 'bridgeRestored'
  | 'firstLoss'
  | 'lastStanding'
  | 'halfway'
  | 'thaw'
  | 'ceasefireEve';
export type EndingId = 'hope' | 'ironFist' | 'ashes' | 'silence';

export interface StoryChapterCin {
  id: ChapterId;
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
  firstLoss: {
    id: 'firstLoss',
    eyebrow: 'İLK KAYIP',
    title: 'Duvardaki ilk ad',
    mood: 'ash',
    lines: [
      'Sabah kimse ilk sözü söylemek istemedi. Çaydanlık ocakta kaynadı, soğudu, yeniden kaynadı.',
      'Bodrum duvarına günleri sayan çentiklerin yanına bu kez bir ad kazındı. Bıçağın ucu taşa her değdiğinde biri arkasını döndü.',
      'Kuşatma ilk kez burada, bu duvarların içinde birini aldı. Kalanlar artık yalnızca kendileri için değil, onun bıraktığı boşluk için de dayanacak.',
    ],
    tacticalNote: 'Yas moral düşürür. Bir süre ağır işleri dağıtın, ilişkisi güçlü olanları yalnız bırakmayın.',
  },
  lastStanding: {
    id: 'lastStanding',
    eyebrow: 'YALNIZ',
    title: 'Tek kişilik nöbet',
    mood: 'snow',
    lines: [
      'Bodrumda artık tek bir nefes sesi var. Yatakların çoğu boş, masada fazladan tabaklar duruyor; kimse onları kaldırmaya cesaret edemedi.',
      'Gece kapıyı da o tutacak, sabah suyu da o kaynatacak. Kimse sırasını devralmayacak.',
      'Ama telsiz hâlâ cızırdıyor ve kapının ardında hâlâ yardım isteyen sesler var. Yalnız kalmak, son kalmak demek değil.',
    ],
    tacticalNote: 'Tek kişiyle keşfe çıkmak sığınağı boş bırakır. Kapıya gelen yabancı, yeni bir ekibin başlangıcı olabilir.',
  },
  halfway: {
    id: 'halfway',
    eyebrow: 'YARI YOL',
    title: 'Çentiklerin ortası',
    mood: 'rain',
    lines: [
      'Duvardaki çentikler yarıyı geçti. Biri bunu fark edip yüksek sesle söyleyince bodrumda uzun bir sessizlik oldu.',
      'İlk günlerin korkusu yerini başka bir şeye bıraktı: alışkanlığa. Suyun kaç kova olduğu, kimin hangi gece nöbet tuttuğu, hangi merdivenin gıcırdadığı artık ezber.',
      'Ateşkes hâlâ yalnızca bir söylenti. Ama söylentiye inanan insanlar, inanmayanlardan bir gün daha uzun dayanıyor.',
    ],
    tacticalNote: 'İkinci yarı daha sert geçer: bölgeler tükenir, fraksiyonlar sertleşir. Depoyu ve tohumu şimdiden düşünün.',
  },
  thaw: {
    id: 'thaw',
    eyebrow: 'KIŞ KIRILIYOR',
    title: 'Saçaklardan damlayan su',
    mood: 'rain',
    lines: [
      'Gece boyunca saçaklardan su damladı. Sabah pencere pervazındaki buz çiçekleri yerine çamurlu bir ışık vardı.',
      'Kış kimilerini aldı, kimilerini sertleştirdi. Ama sobanın başında birbirine sokulan insanlar, birbirlerinin adını artık daha yumuşak söylüyor.',
      'Eriyen kar sokaklardaki izleri de siliyor; yollar yeniden açılıyor, çamur da yeni tehlikeleri.',
    ],
    tacticalNote: 'Karla kapanan yollar açılıyor, yakıt ihtiyacı azalıyor. Bahçe ve yağmur suyu yeniden işe yarar.',
  },
  ceasefireEve: {
    id: 'ceasefireEve',
    eyebrow: 'ATEŞKES ARİFESİ',
    title: 'Telsizdeki tarih',
    mood: 'fire',
    lines: [
      'Telsizde bu kez söylenti değil, bir tarih okundu. Spiker sesini titretmemeye çalışıyordu.',
      'Bodrumda kimse sevinç çığlığı atmadı. Herkes biliyor: bir savaşın son geceleri, kimsenin bir şey kaybetmek istemediği, bu yüzden herkesin en çok şeyi kaybedebildiği gecelerdir.',
      'Son birkaç gece. Kapıyı tutun, birbirinizi tutun.',
    ],
    tacticalNote: 'Son günlerde gereksiz riske girmeyin: hayatta kalan her kişi sezon puanına ve sona yazılır.',
  },
};

/** Önceki ve sonraki durum arasında yeni tetiklenen bir bölüm sinematiği olup olmadığını kontrol eder.
 *  Bir gecede en çok bir bölüm gösterilir; güne bağlı bölümler (`>=` ile) kaçarsa ertesi gece gelir. */
export function detectStoryChapter(
  before: GameState,
  after: GameState,
  seen: readonly ChapterId[],
): ChapterId | null {
  if (after.gameOver) return null;
  const fresh = (id: ChapterId) => !seen.includes(id);
  const aliveBefore = activeCharacters(before).length;
  const aliveAfter = activeCharacters(after).length;

  // 1. Sığınaktan geriye tek kişi kaldı (ilk kayıptan daha ağır basar)
  if (fresh('lastStanding') && aliveBefore > 1 && aliveAfter === 1) return 'lastStanding';

  // 2. İlk ölüm
  const deadBefore = before.characters.some((c) => c.status === 'dead');
  const deadAfter = after.characters.some((c) => c.status === 'dead');
  if (fresh('firstLoss') && !deadBefore && deadAfter) return 'firstLoss';

  // 3. Kışın ilk günü
  if (fresh('winterArrives') && isWinter(after)) return 'winterArrives';

  // 4. İlk gece baskını: yalnızca sığınağın kapısına gerçekten biri geldiyse.
  // (`raid` etiketi bizim yaptığımız ve şehirde başkaları arasında geçen baskınları işaretler.)
  if (fresh('firstRaid') && after.nightLog?.homeRaid) return 'firstRaid';

  // 5. Kış bitti
  if (fresh('thaw') && seen.includes('winterArrives') && after.day > after.winterEnd) return 'thaw';

  // 6. Cephe komşu mahalleye veya Eski Mahalle'ye dayandığında
  const nearDistricts = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
  const nearOffensive = (after.offensives ?? []).some(
    (o) => o.startDay <= after.day && o.endDay >= after.day && nearDistricts.has(o.target),
  );
  if (fresh('frontlineClose') && nearOffensive && after.day >= 6) return 'frontlineClose';

  // 7. Köprü yeni onarıldıysa (genelde gündüz eylemiyle App tarafında yakalanır)
  if (fresh('bridgeRestored') && !before.bridgeRepaired && after.bridgeRepaired) return 'bridgeRestored';

  // 8. Ateşkes arifesi: son üç gün
  if (fresh('ceasefireEve') && after.day >= after.seasonLength - 2) return 'ceasefireEve';

  // 9. Yarı yol
  if (fresh('halfway') && after.day > Math.floor(after.seasonLength / 2) && after.day < after.seasonLength - 2) {
    return 'halfway';
  }

  return null;
}

/** Bölümün ekranda gösterilecek hâli: günü ve o anki ekibe göre kişisel bir satırı ekler. */
export function chapterView(id: ChapterId, state: GameState): StoryChapterCin {
  const base = STORY_CHAPTERS[id];
  const lines = [...base.lines];
  const crew = activeCharacters(state);
  const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0]!;

  if (id === 'firstLoss') {
    const lost = [...state.characters]
      .filter((c) => c.status === 'dead')
      .sort((a, b) => (b.endedDay ?? 0) - (a.endedDay ?? 0))[0];
    if (lost) lines.splice(1, 0, `${lost.name} artık aramızda değil. ${LOSS_LINES[lost.archetype]}`);
  } else if (id === 'lastStanding' && crew[0]) {
    lines.splice(1, 0, `${crew[0].name} masadaki fazla tabakları saydı ve hiçbirini kaldırmadı.`);
  } else if (id === 'halfway' || id === 'ceasefireEve') {
    const lost = state.characters.filter((c) => c.status === 'dead').length;
    if (lost > 0) lines.push(`Bu sayıma ${lost === 1 ? 'bir ad' : `${lost} ad`} artık katılmıyor. Onların payı da kalanların omzunda.`);
    else if (crew.length > 1) lines.push(`${crew.length} kişi hâlâ aynı sofrada. Bu kuşatmada bu, küçük bir mucize.`);
  } else if (id === 'winterArrives' && crew.length > 0) {
    const old = crew.find((c) => c.archetype === 'retiree');
    if (old) lines.push(`${firstName(old)} sobanın yanındaki yeri gençlere bıraktı: “Ben bu şehrin kışlarını bilirim” dedi.`);
  }

  return { ...base, eyebrow: `${state.day}. GÜN · ${base.eyebrow}`, lines };
}

/** İlk kaybın ardından, kaybedilenin mesleğine göre bodrumda kalan iz. */
const LOSS_LINES: Record<ArchetypeId, string> = {
  doctor: 'Cerrahi çantası kapının yanında duruyor; içindeki çizelgede bu kez kendi adı yok, ama herkes oraya bakıyor.',
  mechanic: 'Tezgâhta yarım kalmış bir soba borusu var. Anahtar takımı, oğlunun adı yukarı bakacak şekilde bırakıldı.',
  cook: 'Ocağın başında kimse durmak istemedi. O gün çorba biraz tuzsuz oldu ve kimse bir şey demedi.',
  veteran: 'Nöbet yerinde katlanmış bir battaniye duruyor. Bu gece kapıyı tutan, onun sırasını da tutuyor.',
  engineer: 'Telsiz hâlâ onun ayarladığı frekansta cızırdıyor. Kimse düğmeyi çevirmeye elini sürmüyor.',
  merchant: 'Veresiye defteri masada açık kaldı. Son sayfada kimseye borç yazılmamış.',
  athlete: 'Kapının yanındaki boş çanta artık kimsenin sırtına göre ayarlı değil.',
  journalist: 'Defterinin son sayfası yarım. Biri onun yerine o günün tarihini ve tek bir cümle yazdı.',
  student: 'Kareli defterinde formüller arasına sıkıştırılmış gönderilmemiş bir mektup bulundu.',
  retiree: 'Bodrum köşesindeki fidelere biri su verdi. Onun yaptığı gibi, önce toprağa dokunarak.',
};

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
    ashes: 'Yıpranmış tırmanış ipini duvara astı; kuşatma günlerinin yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine her akşam yazıp gönderemediği mektupların hepsini ilk postayla ulaştırdı.',
  },
  retiree: {
    hope: 'Ceplerindeki tohum zarfları baharda mahalle bahçesinde filizlendi; bodrumdaki lamba artık güneşle yer değiştirdi.',
    ironFist: 'Tohumlarını kilitli kasada saklayıp kıştan çıkardı; toprağa yeniden güvenmesi zaman aldı.',
    ashes: 'Bodrum köşesinde büyüttüğü ilk fideleri yıkık avlunun toprağına dikti.',
  },
};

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
    let line =
      id === 'silence'
        ? 'Bodrumda yalnızca soğuyan bir soba kaldı.'
        : SURVIVOR_EPILOGUES[c.archetype][id];
    // Gazetecinin kız kardeşi karşı yakada kaldı: köprü onarılmadıysa buluşma köprü başında olamaz.
    if (c.archetype === 'journalist' && id === 'hope' && !state.bridgeRepaired) {
      line = 'Tuttuğu günlükler şehrin hafızası oldu. Köprü hâlâ yıkıktı ama ilk açık telsiz yayınında karşı yakadan bir ses o eski şarkıyı istedi.';
    }
    const partner = bondedPartner(state, c);
    if (partner && id !== 'silence') {
      line +=
        partner.status === 'active'
          ? ` ${partner.name} ile aynı sofraya oturmayı hiç bırakmadılar.`
          : ` ${partner.name} için her yıl o bodrumun kapısına bir mum bıraktı.`;
    }
    return {
      charId: c.id,
      name: c.name,
      archetype: c.archetype,
      status: c.status,
      line,
    };
  });

  const extra = endingDetails(state, id, survivors);

  if (id === 'hope') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · ATEŞKES VE UMUT SONU`,
      title: 'Şafakta Açılan Kapı',
      subtitle: 'İnsanlığınızı kaybetmeden kuşatmadan çıktınız.',
      paragraphs: [
        `${state.seasonLength} günlük karanlığın ardından telsizde ilk kez silah sesleri değil, ateşkes bildirisi yankılandı. Bodrum kapısı dışarı açıldığında avluda komşularınızın yüzleri vardı.`,
        `Paylaştığınız lokmalar, geri çevirmediğiniz kapılar ve zor gecelerde koruduğunuz vicdan bu şehri yeniden ayağa kaldıracak ilk harç oldu. ${survivors.length === 1 ? 'Kapıdan tek kişi çıktı ama başı dikti.' : `${survivors.length} kişi güneşin altına başı dik çıktı.`}`,
        ...extra,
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
        `${survivors.length === 1 ? 'Tek bir kişi' : `${survivors.length} kişi`} kuşatmayı atlattı. Şehir yeniden kurulacak, ancak geceleri verilen emirlerin yankısı kolay kolay silinmeyecek.`,
        ...extra,
      ],
      epilogues,
    };
  }

  if (id === 'ashes') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · KÜLLERİN ORTASINDA SON`,
      title: `${state.seasonLength} Günün Ardından`,
      subtitle: 'Ne aziz ne zalim — yalnızca hayatta kalan insanlar.',
      paragraphs: [
        `Silahlar sustuğunda gökyüzünden hâlâ ince bir kül yağıyordu. Bazı geceler merhamet ettiniz, bazı geceler yalnızca ertesi sabahı görmek için gözünüzü yumdunuz.`,
        survivors.length === 1
          ? `Bodrumdan tek başına çıkan ${survivors[0]!.name}, yıkık sokaklara bakarken tek bir şeyi biliyordu: en zor kış geride kaldı.`
          : `Bodrumdan çıkan ${survivors.length} kişi, yıkık sokaklara bakarken tek bir şeyi biliyordu: en zor kış geride kaldı.`,
        ...extra,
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
      ...extra,
    ],
    epilogues,
  };
}

/** İki kişi arasında kurulmuş güçlü bağ varsa diğer kişiyi döndürür. */
function bondedPartner(state: GameState, c: Character): Character | undefined {
  const rel = state.relationships.find(
    (r) => r.status === 'bonded' && (r.charA === c.id || r.charB === c.id),
  );
  if (!rel) return undefined;
  const otherId = rel.charA === c.id ? rel.charB : rel.charA;
  return state.characters.find((o) => o.id === otherId);
}

/** Sonu kişiselleştiren paragraflar: kaybedilenler, akılda kalan kararlar, şehirle kurulan bağ. */
function endingDetails(state: GameState, id: EndingId, survivors: Character[]): string[] {
  const out: string[] = [];

  const lost = state.characters.filter((c) => c.status === 'dead');
  if (lost.length > 0 && id !== 'silence') {
    const names = lost.map((c) => c.name);
    const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} ve ${names.at(-1)!}`;
    out.push(
      `Kapıdan çıkarken duvardaki adlara son bir kez baktılar: ${list}. ${lost.length === 1 ? 'O' : 'Onlar'} ateşkesi göremedi, ama bu sabah ${lost.length === 1 ? 'onun' : 'onların'} da sabahıydı.`,
    );
  }

  // Kuşatmadan akılda kalan en fazla iki karar: biri merhamet, biri karanlık (varsa).
  const memories = state.memories ?? [];
  const kind = memories.filter((m) => m.tone === 'kind').at(-1);
  const cruel = memories.filter((m) => m.tone === 'cruel').at(-1);
  const recalled = [kind, cruel].filter((m): m is NonNullable<typeof m> => !!m);
  if (recalled.length > 0) {
    const lead =
      id === 'silence'
        ? 'Bodrumda kalan defterde son yazılanlar şunlardı:'
        : 'Yıllar sonra o günleri anlatırken hep aynı gecelere döndüler:';
    out.push(`${lead} ${recalled.map((m) => `${m.day}. gün: ${m.text.replace(/\.$/, '')}.`).join(' ')}`);
  }

  if (id !== 'silence' && survivors.length > 0) {
    const standings = Object.values(state.factions ?? INITIAL_FACTIONS);
    const best = [...standings].sort((a, b) => b.reputation - a.reputation)[0];
    const worst = [...standings].sort((a, b) => a.reputation - b.reputation)[0];
    if (best && best.reputation >= 40) {
      out.push(`${best.name} ateşkes sabahı kapınızı ilk çalan oldu; kuşatmada kurulan bağ barışta da sürecekti.`);
    } else if (worst && worst.reputation <= -40) {
      out.push(`${worst.name} sizi unutmadı. Ateşkes silahları susturdu ama bazı hesapların barışta da kapanmayacağı belliydi.`);
    }
  }

  return out;
}

/** Her arketipin geçmişinden sığınakta ara sıra dökülen cümleler (bkz. src/stories.ts). */
const ARCHETYPE_BUBBLES: Record<ArchetypeId, string[]> = {
  doctor: ['Çizelgede bir ad daha çizmeyeceğim.', 'Antibiyotiği kimseye boşa verdirmem.'],
  mechanic: ['Oğlum da şimdi bir sobanın başındadır, eminim.', 'Bu vida yuvası bozuk ama idare eder.'],
  cook: ['Bir tutam tuz olsa bu çorba başka olurdu.', 'Annem kıtlıkta kabuğundan çorba yapardı.'],
  veteran: ['Ses gelmiyor. Asıl o zaman dikkat.', 'Nöbet uzun, gece daha uzun.'],
  engineer: ['Akünün voltajını bir daha ölçeyim.', 'Bu devreyi bir pil kutusuyla toparlarım.'],
  merchant: ['Her şeyin bir fiyatı var. İnsanınki hariç.', 'Pazarda sigara yine değer kazanmış.'],
  athlete: ['Merdivenleri iki kez inip çıktım, bacaklar ısındı.', 'Çantayı biraz daha ağır yükleyebilirim.'],
  journalist: ['Bugünün tarihini deftere yazdım.', 'Bir gün Ece bu kayıtları dinleyecek.'],
  student: ['Bugün de bir mektup yazdım, yine gönderemedim.', 'Su arıtma formülünü bir daha hesapladım.'],
  retiree: ['Bu kış da geçer, ben çok kış gördüm.', 'Tohumları kuru yerde tutun, bahar gelecek.'],
};

/** Sığınak içi karakter konuşma balonu ve bağlamsal fısıltı seçici */
export function pickShelterBubble(char: Character, state: GameState, tick: number): string {
  const winter = isWinter(state);
  const lines: string[] = [];

  if (char.hunger >= 68) lines.push('Midem kazınıyor… bir tas çorba olsa.');
  if (char.thirst >= 65) lines.push('Boğazım kurudu, arıtma çalışıyor mu?');
  if (char.wound > 0) lines.push('Sargıyı değiştirmem gerek, sızlıyor.');
  if (char.illness > 0) lines.push('Üşütmüşüm, biraz dinlensem geçer.');
  if (char.fatigue >= 72) lines.push('Gözlerim kapanıyor…');
  if (winter && state.heaterMode === 'off') lines.push('Burası buz gibi, sobayı yaksak mı?');
  if (state.powerStorage <= 6) lines.push('Akü bitmek üzere, ışıkları kısın.');

  if (lines.length === 0) {
    if (char.orders.night.kind === 'guard') {
      lines.push('Kapıda gözüm açık, rahat uyuyun.', 'Barikatın takozunu bir daha kontrol edeyim.');
    } else if (char.orders.night.kind === 'scavenge') {
      lines.push('Çantayı hazırladım, hava kararsın.', 'Bu gece sessiz girip çıkacağım.');
    } else if (char.orders.day.kind === 'craft') {
      lines.push('Şu parçayı oturtursam tamamdır.', 'Tezgâhta iş bitmiyor.');
    } else if (char.orders.day.kind === 'garden') {
      lines.push('Filizler ışığı sevdi, yakında hasat var.', 'Toprak nemli, tohumlar tuttu.');
    } else if (char.orders.day.kind === 'radio') {
      lines.push('104.8 MHz… doğu yakasından zayıf bir sinyal.', 'Frekans temiz, dinlemedeyim.');
    } else if (char.orders.day.kind === 'treat') {
      lines.push('Sargılar temiz, enfeksiyona izin yok.', 'Ateşin düşüyor, merak etme.');
    } else {
      // İlişki diyaloğu veya arketip repliği
      const rel = state.relationships.find((r) => r.charA === char.id || r.charB === char.id);
      if (rel?.lastDialogue) {
        lines.push(rel.lastDialogue.length > 54 ? `${rel.lastDialogue.slice(0, 51)}…` : rel.lastDialogue);
      }
      if (char.morale >= 65) {
        lines.push('Birlikte kalırsak bu kışı atlatırız.', 'Çay demlenecek günler de gelecek.');
      } else {
        lines.push('Duvardaki çentikler uzuyor…', 'Dışarıda yine top sesi var.');
      }
      // Kişinin kendi geçmişinden bir cümle
      lines.push(...ARCHETYPE_BUBBLES[char.archetype]);
      // Kaybedilenler unutulmaz
      const lost = state.characters.filter((c) => c.status === 'dead' && c.id !== char.id);
      if (lost.length > 0) {
        const who = lost[Math.abs(tick) % lost.length]!;
        const first = who.name.replace(/^Dr\. /, '').split(' ')[0]!;
        lines.push(`${first} olsaydı şimdi ne derdi acaba…`, `${first} için bir tabak daha koymuşum yine.`);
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

  const lost = state.characters.filter((c) => c.status === 'dead');
  if (lost.length > 0) {
    const who = lost[Math.abs(tick) % lost.length]!;
    const first = who.name.replace(/^Dr\. /, '').split(' ')[0]!;
    pairs.push({
      lineA: `Bazen ${first} hâlâ kapıdan girecekmiş gibi geliyor.`,
      lineB: `Bana da ${firstA}. Onun sırasını da biz tutacağız.`,
    });
  }

  if (state.day > state.seasonLength - 5) {
    pairs.push({
      lineA: 'Ateşkesten sonra ilk ne yapacaksın?',
      lineB: `Güneşe çıkıp bir saat hiçbir şey yapmadan oturacağım ${firstA}. Sonra düşünürüm.`,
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
