// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
import { activeCharacters, isWinter } from './helpers';
import { neighbors } from './territory';
import type { ArchetypeId, Character, GameState } from './types';

export type ChapterId =
  | 'firstRaid'
  | 'firstLoss'
  | 'winterArrives'
  | 'thaw'
  | 'frontlineClose'
  | 'bridgeRestored'
  | 'lastDays';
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
    eyebrow: 'DÖNÜM NOKTASI · İLK BASKIN',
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
    eyebrow: 'DÖNÜM NOKTASI · KIŞ BASTIRIYOR',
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
    eyebrow: 'DÖNÜM NOKTASI · CEPHE YAKLAŞIYOR',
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
    eyebrow: 'DÖNÜM NOKTASI · İLK KAYIP',
    title: 'Duvardaki ilk çentik',
    mood: 'ash',
    lines: [
      'Sabah kimse sofraya oturmadı. Boş kalan şiltenin üstüne katlanmış bir battaniye bıraktınız; kimse onu kaldırmaya cesaret edemedi.',
      'Bodrum duvarına bir bıçak ucuyla ilk adı kazıdınız. Herkes bir şey söylemek istedi, ama yalnızca sobanın çıtırtısı konuştu.',
      'Yas tutmak için vakit yok; yine de bu sessizlik, kalanların birbirine biraz daha sıkı tutunmasına yol açtı.',
    ],
    tacticalNote: 'Kayıptan sonra moral düşer. Yemek, sıcak oda ve dinlenme ekibi ayakta tutar; bağ kuran ikililer yası birlikte taşır.',
  },
  thaw: {
    id: 'thaw',
    eyebrow: 'DÖNÜM NOKTASI · ÇÖZÜLME',
    title: 'Saçaklardan damlayan su',
    mood: 'rain',
    lines: [
      'Gece boyunca saçaklardan su damladı. Sabah kapının önündeki kar yığını bir avuç çamura dönmüştü.',
      'Kış sizi öldürmedi. Ama çözülen kar, altında bıraktığı her şeyi de ortaya çıkarıyor: kayıp eşyaları, eski izleri, unutulmuş cesetleri.',
      'Yollar yeniden açılıyor. Siz dışarı çıkabildiğiniz gibi başkaları da kapınıza gelebilir.',
    ],
    tacticalNote: 'Kar eritmeye gerek kalmadı; su yeniden toplanmalı. Açılan yollarla birlikte gece baskınları da artabilir.',
  },
  lastDays: {
    id: 'lastDays',
    eyebrow: 'DÖNÜM NOKTASI · SON GÜNLER',
    title: 'Telsizdeki cızırtı',
    mood: 'rain',
    lines: [
      'Gece yarısı telsizde, parazitin arasından tanımadığınız bir ses tek bir kelime tekrarladı: müzakere.',
      'Kimse yüksek sesle umut etmeye cesaret edemiyor. Ama biri duvardaki çentikleri yeniden saydı; geriye kalan günler artık bir elin parmaklarına sığıyor.',
      'Kuşatmanın son günleri en tehlikelileridir: herkes ateşkesten önce son bir kez almak ister.',
    ],
    tacticalNote: 'Ateşkese birkaç gün kaldı. Hayatta kalan herkes sezon puanına yazılır; şimdi gereksiz risk almanın zamanı değil.',
  },
};

/** Bu kadar gün kala ateşkes söylentisi bölümü açılır. */
export const LAST_DAYS_WINDOW = 4;

/** Önceki ve sonraki durum arasında yeni tetiklenen bir bölüm sinematiği olup olmadığını kontrol eder. */
export function detectStoryChapter(
  before: GameState,
  after: GameState,
  seen: readonly ChapterId[],
): ChapterId | null {
  if (after.gameOver) return null;

  // 1. Kışın ilk günü
  if (!seen.includes('winterArrives') && !isWinter(before) && isWinter(after)) {
    return 'winterArrives';
  }

  // 2. Sığınağın kapısına dayanılan ilk gece. Yalnızca eve yapılan baskın sayılır ('defense');
  // başka sığınakların yağmalandığı haberleri ya da ekibin kendi baskınları ('raid') bu bölümü açmaz.
  // Aynı gece başka bir bölüm gösterildiyse sonraki gece yine yakalansın diye bütün raporlara bakılır.
  const hadRaid = after.reports.some((r) => r.entries.some((e) => e.tag === 'defense'));
  if (!seen.includes('firstRaid') && hadRaid) {
    return 'firstRaid';
  }

  // 3. Cephe komşu mahalleye veya Eski Mahalle'ye dayandığında
  const nearDistricts = new Set([HOME_DISTRICT, ...neighbors(HOME_DISTRICT)]);
  const nearOffensive = (after.offensives ?? []).some(
    (o) => o.startDay <= after.day && o.endDay >= after.day && nearDistricts.has(o.target),
  );
  if (!seen.includes('frontlineClose') && nearOffensive && after.day >= 6) {
    return 'frontlineClose';
  }

  // 4. Köprü yeni onarıldıysa
  if (!seen.includes('bridgeRestored') && !before.bridgeRepaired && after.bridgeRepaired) {
    return 'bridgeRestored';
  }

  // 5. Ekipten biri ilk kez öldüğünde (hayatta kalan biri varken)
  const anyDead = after.characters.some((c) => c.status === 'dead');
  if (!seen.includes('firstLoss') && anyDead && activeCharacters(after).length > 0) {
    return 'firstLoss';
  }

  // 6. Kış bittiğinde
  if (!seen.includes('thaw') && seen.includes('winterArrives') && !isWinter(after) && after.day > after.winterEnd) {
    return 'thaw';
  }

  // 7. Ateşkese birkaç gün kala
  if (!seen.includes('lastDays') && after.day >= after.seasonLength - LAST_DAYS_WINDOW + 1) {
    return 'lastDays';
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
    ashes: 'Yıpranmış tırmanış ipini duvara astı; kuşatmanın bütün yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine yazıp gönderemediği, her güne bir tane düşen mektupları ilk postayla ulaştırdı.',
  },
  retiree: {
    hope: 'Ceplerindeki tohum zarfları baharda mahalle bahçesinde filizlendi; bodrumdaki lamba artık güneşle yer değiştirdi.',
    ironFist: 'Tohumlarını kilitli kasada saklayıp kıştan çıkardı; toprağa yeniden güvenmesi zaman aldı.',
    ashes: 'Bodrum köşesinde büyüttüğü ilk fideleri yıkık avlunun toprağına dikti.',
  },
};

/** Ölenler ve ayrılanlar için kişiye özgü anma cümleleri. {day} günle değiştirilir. */
const FALLEN_LINES: Record<ArchetypeId, { dead: string; left: string }> = {
  doctor: {
    dead: '{day}. günde kuşatma onu aldı. Nöbet çizelgesini kimse atmadı; en alta, kendi el yazısıyla olmayan bir isim eklendi: onunki.',
    left: '{day}. günde cerrahi çantasını alıp hastanenin yolunu tuttu. Biri onu doğu kanadının yıkıntısında yaralılara bakarken gördüğünü söyledi.',
  },
  mechanic: {
    dead: '{day}. günde kuşatma onu aldı. Anahtar takımı hâlâ tezgâhın üstünde, oğlunun adı yukarı bakacak şekilde duruyor.',
    left: '{day}. günde oğlunu aramak için sanayi hattına yürüdü. Ateşkesten sonra tamirhanenin kepengi bir sabah yarıya kadar açık bulundu.',
  },
  cook: {
    dead: '{day}. günde kuşatma onu aldı. Tarif defterinin son sayfasına kimse dokunmadı; ocağın başında hâlâ onun karıştırdığı kepçe asılı.',
    left: '{day}. günde bir tencere çorbayı aşevine taşıdı ve geri dönmedi. Sonra aşevinin kuyruğunda onun tarifini tanıyanlar oldu.',
  },
  veteran: {
    dead: '{day}. günde kuşatma onu aldı. Boş el bombasını kapının üstüne astınız; nöbete kalkan herkes geçerken ona dokundu.',
    left: '{day}. günde gece nöbetinden dönmedi. Kapının önünde, pimi olmayan el bombası özenle bırakılmıştı.',
  },
  engineer: {
    dead: '{day}. günde kuşatma onu aldı. Elle çizdiği şebeke şeması duvarda; çizgilerin bir kısmını artık başkaları tamamlıyor.',
    left: '{day}. günde telsizi omzuna alıp çatılara çıktı. Bazı geceler frekansta onun sesine benzeyen bir cızırtı duyuldu.',
  },
  merchant: {
    dead: '{day}. günde kuşatma onu aldı. Veresiye defterini açtığınızda son sayfaya yazılmış tek bir satır buldunuz: "Herkesin borcu silindi."',
    left: '{day}. günde kemer altına indi ve bir daha görülmedi. Kara borsada adı hâlâ fısıltıyla anılıyor.',
  },
  athlete: {
    dead: '{day}. günde kuşatma onu aldı. Tırmanış ipini merdiven boşluğuna gerdiniz; inip çıkan herkes ona tutunuyor.',
    left: '{day}. günde kimseye haber vermeden koşarak gitti. Nehrin öbür yakasına geçtiğini söyleyenler oldu.',
  },
  journalist: {
    dead: '{day}. günde kuşatma onu aldı. Defteri yarım kaldı; son sayfada Ece\'ye yazılmış ama gönderilmemiş bir mektup vardı.',
    left: '{day}. günde kız kardeşini aramak için köprüye yürüdü. Kartpostal, yastığının altında bırakılmıştı.',
  },
  student: {
    dead: '{day}. günde kuşatma onu aldı. Kareli defterindeki formüllerle hâlâ su arıtıyorsunuz; her sayfada onun el yazısı var.',
    left: '{day}. günde ailesine ulaşmak için yola çıktı. Defterini, "işinize yarar" notuyla masada bıraktı.',
  },
  retiree: {
    dead: '{day}. günde kuşatma onu aldı. Tohum zarflarını baharda toprağa verdiniz; çıkan ilk filiz onun adını taşıyor.',
    left: '{day}. günde kimseye yük olmamak için sessizce ayrıldı. Tohum zarfları, her biri bir isimle etiketlenmiş halde rafta bekliyordu.',
  },
};

function fallenLine(c: Character, day: number): string {
  const tpl = FALLEN_LINES[c.archetype]?.[c.status === 'dead' ? 'dead' : 'left'];
  return (tpl ?? '{day}. günde kuşatma onu aldı.').replace('{day}', String(day));
}

function firstName(c: Character): string {
  return c.name.replace(/^Dr\. /, '').split(' ')[0] ?? c.name;
}

/** Hayatta kalan biri, kaybettiği en yakın dostunu anar. */
function mourningNote(c: Character, state: GameState): string {
  const lost = state.relationships
    .filter((r) => (r.charA === c.id || r.charB === c.id) && r.status === 'bonded')
    .map((r) => state.characters.find((x) => x.id === (r.charA === c.id ? r.charB : r.charA)))
    .find((x) => x && x.status !== 'active');
  if (!lost) return '';
  return lost.status === 'dead'
    ? ` Yitirdiği dostu ${firstName(lost)} için her yıl o gün bir mum yaktı.`
    : ` Ayrılan dostu ${firstName(lost)} için her mektuba bir satır ekledi; belki bir gün okur diye.`;
}

/** Günlükteki kararlardan sona yansıyan bir paragraf. */
function diaryParagraph(state: GameState): string | null {
  const mems = (state.memories ?? []).filter((m) => m.tone !== 'neutral');
  if (mems.length === 0) return null;
  const kind = mems.filter((m) => m.tone === 'kind').length;
  const cruel = mems.length - kind;
  const latest = [...mems].sort((a, b) => b.day - a.day)[0]!;
  const balance =
    kind > cruel * 2
      ? 'Günlüğün sayfaları çoğunlukla açılan kapılarla doluydu.'
      : cruel > kind * 2
        ? 'Günlüğün sayfaları çoğunlukla kapanan kapılarla doluydu.'
        : 'Günlükte merhametle sertlik yan yana yazılmıştı.';
  return `${balance} En son satır ${latest.day}. güne aitti: "${latest.text}"`;
}

/** Ölenleri adlarıyla anan paragraf. */
function memorialParagraph(state: GameState, silent: boolean): string | null {
  const dead = state.characters.filter((c) => c.status === 'dead');
  if (dead.length === 0) return null;
  const names = dead.map((c) => c.name);
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`;
  if (silent) return `Duvardaki çentiklerin yanında kazılı isimler kaldı: ${list}. Onları okuyacak kimse yoktu.`;
  return dead.length === 1
    ? `Bodrum duvarında tek bir çentik var: ${list}. Kapıdan çıkarken herkes elini o isme sürdü.`
    : `Bodrum duvarında ${dead.length} isim kazılı: ${list}. Kapıdan çıkarken herkes elini o isimlere sürdü.`;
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

  const extras = [memorialParagraph(state, id === 'silence'), diaryParagraph(state)].filter((p): p is string => Boolean(p));

  const epilogues: CharacterEpilogue[] = state.characters.map((c) => {
    if (c.status !== 'active') {
      return {
        charId: c.id,
        name: c.name,
        archetype: c.archetype,
        status: c.status,
        line: fallenLine(c, c.endedDay ?? state.day),
      };
    }
    const line =
      id === 'silence'
        ? 'Bodrumda yalnızca soğuyan bir soba kaldı.'
        : SURVIVOR_EPILOGUES[c.archetype][id] + mourningNote(c, state);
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
        ...extras,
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
        ...extras,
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
        `Bodrumdan çıkan ${survivors.length} kişi, yıkık sokaklara bakarken tek bir şeyi biliyordu: en zor kış geride kaldı.`,
        ...extras,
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
      ...extras,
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
