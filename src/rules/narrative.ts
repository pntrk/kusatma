// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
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
  | 'lastWeek';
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
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · İLK BASKIN',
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
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · İLK KAYIP',
    title: 'Duvardaki ilk çentik',
    mood: 'ash',
    lines: [
      'Sabah sofrada bir tabak fazla kaldı. Kimse onu kaldırmaya elini uzatmadı.',
      'Bodrum duvarına bir isim kazındı; altına gün sayısı, yanına küçük bir çizgi. Kuşatma artık yalnızca dışarıda değil, içerideki boşlukta da sürüyor.',
      'Yas tutmaya vakit yok, ama unutmaya da hakkınız yok. Kalanların moralini ayakta tutmak, erzak kadar hayati.',
    ],
    tacticalNote: 'Moral düşük olanları dinlendirin; sıcak yemek, ilaç ve birlikte geçen akşamlar ekibin dağılmasını önler.',
  },
  winterArrives: {
    id: 'winterArrives',
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · KIŞ BASTIRIYOR',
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
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · CEPHE YAKLAŞIYOR',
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
  thaw: {
    id: 'thaw',
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · KAR SULARI',
    title: 'Oluklardan akan kış',
    mood: 'rain',
    lines: [
      'Gece boyunca çatı olukları damla damla konuştu. Sabah avludaki kar, gri bir çamura dönmüştü.',
      'Kışı çıkardınız. Ama eriyen kar, aylardır altında bekleyen enkazı, mayınları ve kokuyu da ortaya çıkarıyor.',
      'Yollar açılıyor; açılan her yol hem yağmacılara hem size yeni bir fırsat demek.',
    ],
    tacticalNote: 'Karla kapanan yollar açılıyor; uzak mahallelere yeniden keşfe çıkılabilir. Geceler hâlâ serin; yakıtı tümüyle bırakmayın.',
  },
  lastWeek: {
    id: 'lastWeek',
    eyebrow: 'KUŞATMA GÜNLÜĞÜ · SON HAFTA',
    title: 'Telsizdeki cızırtılı söz',
    mood: 'fire',
    lines: [
      'Gece yarısı telsizin cızırtısı arasından bir cümle çekildi: “…görüşmeler sürüyor… yedi gün içinde…”',
      'Kimse yüksek sesle söylemeye cesaret edemiyor, ama herkes gün saymaya başladı. Umut, açlıktan bile daha uykusuz bırakıyor insanı.',
      'Son günler en tehlikeli günlerdir: fraksiyonlar ellerindeki son mahalleyi, yağmacılar son depoyu kapmak için acele ediyor.',
    ],
    tacticalNote: 'Gereksiz risk almayın; ateşkese ulaşan her kişi sezon puanına en çok katkıyı sağlar.',
  },
};

/**
 * Önceki ve sonraki durum arasında yeni tetiklenen bir bölüm sinematiği olup olmadığını kontrol eder.
 * Aynı gece birden fazla bölüm hak edilirse en önemlisi gösterilir; ötekiler kalıcı koşullara
 * bağlı olduğu için sonraki gecelerde sırayla gelir (gündüz onarılan köprü gibi).
 */
export function detectStoryChapter(
  before: GameState,
  after: GameState,
  seen: readonly ChapterId[],
): ChapterId | null {
  if (after.gameOver) return null;
  const unseen = (id: ChapterId) => !seen.includes(id);

  // 1. İlk kayıp: bu gece biri öldü ya da sığınağı terk etti.
  if (unseen('firstLoss')) {
    const lostTonight = after.characters.some(
      (c) => c.status !== 'active' && before.characters.some((b) => b.id === c.id && b.status === 'active'),
    );
    if (lostTonight) return 'firstLoss';
  }

  // 2. Kışın ilk günü (kış ortasında yüklenen kayıtta da bir kez gösterilir).
  if (unseen('winterArrives') && isWinter(after)) return 'winterArrives';

  // 3. Sığınağa ilk gece baskını. Başka sığınakların çatışmaları ve bizim çıktığımız baskınlar sayılmaz.
  if (unseen('firstRaid')) {
    const homeRaid =
      after.nightLog?.homeRaid != null ||
      (after.reports[0]?.entries ?? []).some((e) => e.tag === 'defense' && /kapı(n|y)ı zorladı|savunmayı aştı|bodruma sızdı|kapıya dayandı/i.test(e.text));
    if (homeRaid) return 'firstRaid';
  }

  // 4. Cephe komşu mahalleye veya Eski Mahalle'ye dayandığında
  if (unseen('frontlineClose') && after.day >= 6) {
    const nearDistricts = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
    const nearOffensive = (after.offensives ?? []).some(
      (o) => o.startDay <= after.day && o.endDay >= after.day && nearDistricts.has(o.target),
    );
    if (nearOffensive) return 'frontlineClose';
  }

  // 5. Köprü onarıldıysa. Onarım gündüz yapılır, yani gece öncesi durumda da köprü açıktır.
  if (unseen('bridgeRestored') && after.bridgeRepaired) return 'bridgeRestored';

  // 6. Kış bitti.
  if (unseen('thaw') && after.day > after.winterEnd && after.winterEnd < after.seasonLength) return 'thaw';

  // 7. Ateşkese bir hafta kala.
  if (unseen('lastWeek') && after.day >= after.seasonLength - 6) return 'lastWeek';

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
    ashes: 'Yıpranmış tırmanış ipini duvara astı; {gün} günün yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine yazıp gönderemediği {gün} mektubu ilk postayla ulaştırdı.',
  },
  retiree: {
    hope: 'Ceplerindeki tohum zarfları baharda mahalle bahçesinde filizlendi; bodrumdaki lamba artık güneşle yer değiştirdi.',
    ironFist: 'Tohumlarını kilitli kasada saklayıp kıştan çıkardı; toprağa yeniden güvenmesi zaman aldı.',
    ashes: 'Bodrum köşesinde büyüttüğü ilk fideleri yıkık avlunun toprağına dikti.',
  },
};

/** Ölenlerin anısına archetipe özgü sonsöz satırları ({gün}: öldüğü gün). */
const FALLEN_EPILOGUES: Record<ArchetypeId, string> = {
  doctor: '{gün}. günde kuşatma onu aldı. Sargı bezlerinin arasında hâlâ onun el yazısıyla tutulmuş ilaç çizelgesi duruyor.',
  mechanic: '{gün}. günde kuşatma onu aldı. Tezgâhtaki anahtar takımına kimse dokunmadı; yerli yerinde, onu bekler gibi.',
  cook: '{gün}. günde kuşatma onu aldı. Ocağın başında artık başkası duruyor, ama tencereye hâlâ onun tuz ölçüsüyle tuz atılıyor.',
  veteran: '{gün}. günde kuşatma onu aldı. Kapının yanındaki nöbet sandalyesi o günden beri boş bırakıldı.',
  engineer: '{gün}. günde kuşatma onu aldı. Çatıdaki anten hâlâ onun bağladığı tellerle ayakta.',
  merchant: '{gün}. günde kuşatma onu aldı. Defterinin son sayfasında kimseye borç yazılmamış.',
  athlete: '{gün}. günde kuşatma onu aldı. Merdiven boşluğuna astığı ip, son dönüşünü bekliyor gibi sallanıyor.',
  journalist: '{gün}. günde kuşatma onu aldı. Defteri yarım kaldı; son satırını ekipten biri tamamladı.',
  student: '{gün}. günde kuşatma onu aldı. Kareli defterindeki formüller şimdi başka ellerde suyu temizliyor.',
  retiree: '{gün}. günde kuşatma onu aldı. Saksıdaki fide, onun bıraktığı tek vasiyet gibi büyümeye devam ediyor.',
};

/** Ahlaki sona ulaşmak için gereken eşikler. Sicil her iyi/kötü kararla ±1–2 oynar. */
export const ENDING_THRESHOLDS = {
  /** Umut sonu: sicil en az bu kadar ve en az `hopeHelped` kişiye yardım (ya da Kilise'nin güveni). */
  hopeMoral: 8,
  hopeHelped: 5,
  hopeChurchRep: 20,
  /** Demir yumruk sonu: sicil en fazla bu kadar. */
  ironFistMoral: -4,
} as const;

export function endingIdFor(state: GameState): EndingId {
  const survivors = activeCharacters(state);
  const churchRep = state.factions?.church?.reputation ?? 0;
  const T = ENDING_THRESHOLDS;
  if (state.gameOver?.reason === 'allDead' || survivors.length === 0) return 'silence';
  if (state.moralRecord >= T.hopeMoral && (state.helped >= T.hopeHelped || churchRep >= T.hopeChurchRep)) return 'hope';
  if (state.moralRecord <= T.ironFistMoral) return 'ironFist';
  return 'ashes';
}

/** Kaybedilenleri anan kısa paragraf (kimse ölmediyse ya da gitmediyse null). */
function memorialParagraph(state: GameState): string | null {
  const dead = state.characters.filter((c) => c.status === 'dead').map((c) => c.name);
  const left = state.characters.filter((c) => c.status === 'left').map((c) => c.name);
  if (dead.length === 0 && left.length === 0) {
    return 'Bodrum duvarında tek bir çentik bile yok: kapıdan giren herkes kapıdan sağ çıktı. Bu, kuşatmanın en nadir mucizesiydi.';
  }
  const parts: string[] = [];
  if (dead.length > 0) parts.push(`Duvardaki çentiklerin yanında ${listNames(dead)} adı yazılı kaldı.`);
  if (left.length > 0) parts.push(`${listNames(left)} bir gece kapıdan çıkıp gitti; dönüp dönmeyeceklerini kimse bilmiyor.`);
  return parts.join(' ');
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`;
}

/** Oyun sonu durumuna, ahlaki kayda ve ekip kaderine göre 4 dallanan sondan birini hesaplar. */
export function computeBranchingEnding(state: GameState): BranchingEnding {
  const survivors = activeCharacters(state);
  const id = endingIdFor(state);
  const days = String(state.seasonLength);

  const epilogues: CharacterEpilogue[] = state.characters.map((c) => {
    const ended = String(c.endedDay ?? state.day);
    let line: string;
    if (c.status === 'dead') {
      line = FALLEN_EPILOGUES[c.archetype].replace('{gün}', ended);
    } else if (c.status === 'left') {
      line = `${ended}. günde ağırlığa dayanamayıp karanlığa karıştı; ateşkes sonrası izine rastlanmadı.`;
    } else if (id === 'silence') {
      line = 'Bodrumda yalnızca soğuyan bir soba kaldı.';
    } else {
      line = SURVIVOR_EPILOGUES[c.archetype][id].replace('{gün}', days);
    }
    return { charId: c.id, name: c.name, archetype: c.archetype, status: c.status, line };
  });

  const memorial = id === 'silence' ? null : memorialParagraph(state);
  const withMemorial = (paragraphs: string[]) => (memorial ? [...paragraphs, memorial] : paragraphs);

  if (id === 'hope') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · ATEŞKES VE UMUT SONU`,
      title: 'Şafakta Açılan Kapı',
      subtitle: 'İnsanlığınızı kaybetmeden kuşatmadan çıktınız.',
      paragraphs: withMemorial([
        `${state.seasonLength} günlük karanlığın ardından telsizde ilk kez silah sesleri değil, ateşkes bildirisi yankılandı. Bodrum kapısı dışarı açıldığında avluda komşularınızın yüzleri vardı.`,
        `Paylaştığınız lokmalar, geri çevirmediğiniz kapılar ve zor gecelerde koruduğunuz vicdan bu şehri yeniden ayağa kaldıracak ilk harç oldu. Yardım ettiğiniz ${state.helped} kişiden bazıları o sabah kapınızı çaldı. ${survivors.length} kişi güneşin altına başı dik çıktı.`,
      ]),
      epilogues,
    };
  }

  if (id === 'ironFist') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · DEMİR YUMRUK SONU`,
      title: 'Soğuk Kalenin Hayatta Kalanları',
      subtitle: 'Hayatta kaldınız — ama bunun bedeli ağır oldu.',
      paragraphs: withMemorial([
        `Ateşkes ilan edildiğinde bodrumunuz hâlâ ayaktaydı; barikatlar sağlam, depolar doluydu. Fakat nefes almak için kapattığınız kapılar ve sert kararlar duvarların arasında ağır bir sessizlik bıraktı.`,
        `${survivors.length} kişi kuşatmayı atlattı. Şehir yeniden kurulacak, ancak geceleri verilen emirlerin yankısı kolay kolay silinmeyecek. Sokakta karşılaştığınız bazı yüzler başlarını çeviriyor; nedenini ikiniz de biliyorsunuz.`,
      ]),
      epilogues,
    };
  }

  if (id === 'ashes') {
    return {
      id,
      eyebrow: `${state.seasonLength}. GÜN · KÜLLERİN ORTASINDA SON`,
      title: `${state.seasonLength} Günün Ardından`,
      subtitle: 'Ne aziz ne zalim — yalnızca hayatta kalan insanlar.',
      paragraphs: withMemorial([
        `Silahlar sustuğunda gökyüzünden hâlâ ince bir kül yağıyordu. Bazı geceler merhamet ettiniz, bazı geceler yalnızca ertesi sabahı görmek için gözünüzü yumdunuz.`,
        `Bodrumdan çıkan ${survivors.length} kişi, yıkık sokaklara bakarken tek bir şeyi biliyordu: en zor kış geride kaldı.`,
      ]),
      epilogues,
    };
  }

  const lastDay = state.day - 1;
  return {
    id: 'silence',
    eyebrow: `${lastDay}. GÜN · SESSİZLİK SONU`,
    title: 'Sığınak Sessizliğe Büründü',
    subtitle: 'Soba söndü, duvardaki çentikler yarım kaldı.',
    paragraphs: [
      `Kuşatmanın ${lastDay}. gününde bodrumun son lambası da titreyip söndü. Pencereden süzülen rüzgâr boş ranzaların ve yarım kalmış not defterlerinin üzerinden geçti.`,
      state.seasonLength - lastDay > 0
        ? `Ateşkes ${state.seasonLength - lastDay} gün sonra ilan edildiğinde bu kapıyı içeriden açacak kimse kalmamıştı.`
        : 'Ateşkes ilan edildiğinde bu kapıyı içeriden açacak kimse kalmamıştı.',
    ],
    epilogues,
  };
}

/** Son birkaç gün içinde ölen ya da giden en yeni ekip üyesi (yas diyalogları için). */
function recentLoss(state: GameState, withinDays = 4): Character | undefined {
  return state.characters
    .filter((c) => c.status !== 'active' && c.endedDay !== undefined && state.day - c.endedDay <= withinDays)
    .sort((a, b) => (b.endedDay ?? 0) - (a.endedDay ?? 0))[0];
}

const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0]!;

/** Sığınak içi karakter konuşma balonu ve bağlamsal fısıltı seçici (sayısız, ikonsuz, doğal 1. tekil insan cümleleri) */
export function pickShelterBubble(char: Character, state: GameState, tick: number): string {
  if (char.lastPoseAction?.label) {
    return char.lastPoseAction.label;
  }

  const winter = isWinter(state);
  const lines: string[] = [];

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
      const lost = recentLoss(state);
      const daysLeft = state.seasonLength - state.day;
      if (lost) {
        const n = firstName(lost);
        lines.push(
          lost.status === 'dead' ? `Yatağını toplamaya kimsenin eli varmıyor; sanki ${n} birazdan dönecek.` : `${n} keşke gitmeseydi… nerede şimdi kim bilir.`,
          lost.status === 'dead' ? `${n} olsaydı şimdi bir espri patlatırdı.` : `Belki ${n} bir gün kapıyı yeniden çalar.`,
        );
      }
      if (daysLeft >= 0 && daysLeft <= 6) {
        lines.push(`${daysLeft === 0 ? 'Bugün' : `${daysLeft} gün`} kaldı diyorlar. Saymamaya çalışıyorum ama olmuyor.`, 'Ateşkes gelirse ilk iş güneşte oturacağım.');
      } else if (state.day > state.winterEnd && state.day - state.winterEnd <= 4) {
        lines.push('Oluklardan su sesi geliyor; kış gerçekten bitiyor mu?', 'Kar eriyince sokaklar başka türlü kokuyor.');
      }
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

  const lost = recentLoss(state);
  if (lost) {
    const n = firstName(lost);
    pairs.push(
      lost.status === 'dead'
        ? {
            lineA: `${firstB}, ${n} için ayırdığımız eşyaları ne yapacağız?`,
            lineB: `Bir süre dursun ${firstA}. Henüz hazır değilim.`,
          }
        : {
            lineA: `${n} gerçekten bir daha dönmeyecek mi?`,
            lineB: 'Bilmiyorum. Ama kapıyı geceleri kilitlemeden önce bir kez daha bakıyorum.',
          },
    );
  }

  const daysLeft = state.seasonLength - state.day;
  if (daysLeft >= 0 && daysLeft <= 6) {
    pairs.push({
      lineA: `Telsizdeki adam yine "yakında" dedi. Sence bu sefer doğru mu ${firstB}?`,
      lineB: `Son günlerde dikkatsiz olan ölür ${firstA}. Ateşkes ilan edilene kadar hiçbir şey bitmiş sayılmaz.`,
    });
  }

  if (Math.max(charA.hunger, charB.hunger) >= 60) {
    pairs.push({
      lineA: 'Dün akşamki çorbaya çorba demek zor. Su içinde üç mercimek.',
      lineB: 'Sıcaktı ama. Bu şehirde sıcak olan her şey nimet.',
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
