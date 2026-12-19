// Olay destesi: sabahları gelen ikilemler ve takvimin büyük olayları.
// Seçimlerin bedeli "anı" olarak birkaç gün sonra geri dönebilir.
import { phaseOf } from './content';
import type { Faction, GameState, PersonId, Stock, StructureId } from './types';

export interface Effect {
  stock?: Partial<Stock>;
  weapons?: number;
  rep?: Partial<Record<Faction, number>>;
  /** Herkesin moraline. */
  morale?: number;
  /** Seçimi seven/sevmeyen karakterlere ek moral (±6). */
  likes?: PersonId[];
  dislikes?: PersonId[];
  /** Herkesin sağlığına. */
  health?: number;
  /** Rastgele bir kişi hafif yaralanır. */
  woundRandom?: boolean;
  /** Her kişi bu olasılıkla hastalanır (filtre varsa yarısı). */
  sickChance?: number;
  /** Olayın konusu olan komşu sığınağın tutumu. */
  neighborAttitude?: number;
  /** Ev mahallesinin gürültüsü. */
  homeNoise?: number;
  /** Kullanılmayan bir karakter ekibe katılır. */
  recruit?: boolean;
  /** Birkaç gün sonra geri dönecek olay. */
  memory?: { eventId: string; inDays: number };
  /** Sonraki N gece eve baskın savunmasına ek. */
  fortify?: { nights: number; bonus: number };
  text: string;
}

export interface Choice {
  label: string;
  requires?: Partial<Stock> & { weapons?: number };
  /** Olasılıklı sonuç: p ile win, yoksa lose. */
  gamble?: { p: number; win: Effect; lose: Effect };
  effect?: Effect;
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  /** Desteye girer mi (anılar ve takvim olayları girmez). */
  deck?: boolean;
  weight?: number;
  minDay?: number;
  condition?: (s: GameState) => boolean;
  /** Olayın konusu bir komşu sığınaksa onu seçer. */
  needsNeighbor?: (s: GameState) => GameState['neighbors'][number] | undefined;
  choices: Choice[];
}

const hasStructure = (s: GameState, id: StructureId) => (s.structures[id] ?? 0) > 0;
const crewSize = (s: GameState) => s.people.filter((p) => p.status === 'ok').length;
/** Kişi aramızda ve ayakta mı (karaktere özel olaylar için). */
const hasPerson = (s: GameState, id: PersonId) => s.people.some((p) => p.id === id && p.status === 'ok' && p.injury < 2);
const isWinter = (s: GameState) => phaseOf(s.day) === 'winter';

export const EVENTS: EventDef[] = [
  {
    id: 'upstairsNeighbor',
    title: 'Üst kattaki komşu',
    text: 'Üçüncü kattaki Ayten Hanım kızıyla kapıda. İki gündür bir şey yememişler, ellerinde boş bir tencere var.',
    deck: true,
    choices: [
      { label: 'İki öğün yiyecek ver', requires: { food: 2 }, effect: { stock: { food: -2 }, rep: { neighbors: 1 }, morale: 2, likes: ['doctor', 'cook', 'retiree'], memory: { eventId: 'upstairsReturns', inDays: 5 }, text: 'Ayten Hanım ağlayarak teşekkür etti. Kızı tencereyi göğsüne bastırdı.' } },
      { label: 'Kapıyı açma', effect: { morale: -3, dislikes: ['doctor', 'journalist'], text: 'Merdivenden inen ayak sesleri uzun süre kulağınızda kaldı.' } },
    ],
  },
  {
    id: 'upstairsReturns',
    title: 'Ayten Hanım geri geldi',
    text: 'Ayten Hanım\'ın kocası cepheden döndü. Elinde bir çuval var: "O gün kapınızı açtınız."',
    choices: [{ label: 'Teşekkür et', effect: { stock: { parts: 3, fuel: 2 }, rep: { neighbors: 1 }, morale: 3, text: 'Çuvalda vida, tel ve iki şişe gazyağı vardı.' } }],
  },
  {
    id: 'woundedStranger',
    title: 'Kapıda yaralı biri',
    text: 'Bacağından kan gelen biri kapıya yaslanmış. Arkasından kimse gelmiyor gibi.',
    deck: true,
    condition: (s) => s.laws.door !== 'closedDoor',
    choices: [
      { label: 'İçeri al, ilaç harca', requires: { meds: 1 }, effect: { stock: { meds: -1 }, recruit: true, morale: 2, likes: ['doctor'], text: 'Yarası temizlendi. Sabaha karşı adını söyledi ve kalmak istedi.' } },
      { label: 'Yarasını sar, yoluna gönder', effect: { morale: 0, text: 'Teşekkür edip topallayarak sokağın karanlığına karıştı.' } },
      { label: 'Kapıyı kapat', effect: { morale: -4, dislikes: ['doctor', 'student', 'journalist'], text: 'Bir süre kapıyı tıklattı, sonra sesi kesildi.' } },
    ],
  },
  {
    id: 'soldierSearch',
    title: 'Askerler binayı arıyor',
    text: 'Bir tim apartmanı kat kat arıyor. "Yakıt ve ilaç toplatıyoruz" diyorlar.',
    deck: true,
    choices: [
      { label: 'İki bidon yakıt ver', requires: { fuel: 2 }, effect: { stock: { fuel: -2 }, rep: { military: 1 }, text: 'Çavuş başını salladı: "Kontrol noktasında adınızı söylerim."' } },
      {
        label: 'Bodrumu sakla, sesini çıkarma',
        gamble: {
          p: 0.55,
          win: { text: 'Sizi bulamadan bir üst kata çıktılar.' },
          lose: { stock: { parts: -3, meds: -1 }, rep: { military: -1 }, text: 'Saklanan malzemeyi buldular, hepsine el koydular.' },
        },
      },
    ],
  },
  {
    id: 'gangToll',
    title: 'Çete haraç istiyor',
    text: 'Çarşıdaki çetenin iki adamı kapıda. "Mahalle bizim koruma altımızda. Payımızı istiyoruz."',
    deck: true,
    minDay: 4,
    choices: [
      { label: 'Üç öğün yiyecek ver', requires: { food: 3 }, effect: { stock: { food: -3 }, rep: { gang: 1 }, morale: -1, likes: ['merchant'], memory: { eventId: 'gangTollAgain', inDays: 7 }, text: 'Çuvalı alıp gittiler. "Haftaya yine geliriz."' } },
      { label: 'Reddet', effect: { rep: { gang: -1 }, morale: 2, likes: ['veteran', 'athlete'], memory: { eventId: 'gangRevenge', inDays: 3 }, text: 'Tükürüp gittiler. Kapının önüne bir işaret çizdiler.' } },
      { label: 'Silahını göster', requires: { weapons: 1 }, effect: { morale: 3, homeNoise: 2, likes: ['veteran'], dislikes: ['retiree'], text: 'Namluyu görünce geri çekildiler. Sokakta herkes duydu.' } },
    ],
  },
  {
    id: 'gangRevenge',
    title: 'Çetenin intikamı',
    text: 'Gece kapıya benzin döküp ateşe vermeye çalıştılar.',
    choices: [
      {
        label: 'Yangını söndür',
        gamble: {
          p: 0.5,
          win: { stock: { water: -2 }, text: 'Kovalarla söndürdünüz. Kapının boyası kavruldu, o kadar.' },
          lose: { stock: { water: -2, food: -2, parts: -2 }, woundRandom: true, text: 'Duman bodruma doldu. Biri elini yaktı, raftaki erzağın bir kısmı mahvoldu.' },
        },
      },
    ],
  },
  {
    id: 'gangTollAgain',
    title: 'Çete yine kapıda',
    text: 'Dedikleri gibi bir hafta sonra geldiler. Bu sefer üç kişiler ve biri elindeki sopayı kapıya vuruyor: "Fiyatlar arttı."',
    choices: [
      { label: 'Dört öğün yiyecek ver', requires: { food: 4 }, effect: { stock: { food: -4 }, rep: { gang: 1 }, morale: -3, dislikes: ['veteran', 'athlete'], text: 'Çuvalı doldurup verdiniz. Gidip gitmeyeceklerini kimse bilmiyor.' } },
      { label: 'Artık yeter, reddet', effect: { rep: { gang: -1 }, morale: 2, likes: ['veteran', 'athlete'], memory: { eventId: 'gangRevenge', inDays: 2 }, text: '"Pişman olacaksınız." Kapının önüne yine o işareti çizdiler.' } },
    ],
  },
  {
    id: 'blackMarket',
    title: 'Seyyar takasçı',
    text: 'Sırtında koca bir çanta olan bir adam fısıldıyor: "Ne lazımsa var. Ne verirsin?"',
    deck: true,
    weight: 1.4,
    choices: [
      { label: '3 parça ver, 2 ilaç al', requires: { parts: 3 }, effect: { stock: { parts: -3, meds: 2 }, text: 'İlaçların son kullanma tarihi geçmiş ama kutular mühürlü.' } },
      { label: '2 bidon yakıt ver, 3 yiyecek al', requires: { fuel: 2 }, effect: { stock: { fuel: -2, food: 3 }, text: 'Üç kutu konserve. Etiketleri Rusça.' } },
      { label: '3 yiyecek ver, 4 parça al', requires: { food: 3 }, effect: { stock: { food: -3, parts: 4 }, text: 'Bir torba vida, menteşe ve bakır tel.' } },
      { label: 'Geç', effect: { text: 'Omuz silkip yürüdü.' } },
    ],
  },
  {
    id: 'burstPipe',
    title: 'Patlak boru',
    text: 'Sokağın başında bir şebeke borusu patlamış, su fışkırıyor. Kalabalık toplanıyor.',
    deck: true,
    choices: [
      { label: 'Bidonları doldur', effect: { stock: { water: 5 }, sickChance: 0.25, homeNoise: 1, text: 'Beş bidon doldu. Suyun rengi biraz bulanık.' } },
      { label: 'Kalabalığa karışma', effect: { text: 'Akşama kadar boru kurudu.' } },
    ],
  },
  {
    id: 'medsForElderly',
    title: 'Huzurevinden rica',
    text: 'Huzurevinde gönüllü çalışan bir hemşire geldi. Şeker hastası iki yaşlı için ilaç arıyor.',
    deck: true,
    choices: [
      { label: 'Bir ilaç ver', requires: { meds: 1 }, effect: { stock: { meds: -1 }, rep: { neighbors: 2 }, morale: 3, likes: ['doctor', 'retiree'], text: 'Hemşire ilacı paltosunun iç cebine koydu: "Unutmayacağız."' } },
      { label: 'Elimizde yok de', effect: { morale: -2, dislikes: ['doctor'], text: 'Başını eğip gitti.' } },
    ],
  },
  {
    id: 'insideTension',
    title: 'İçeride gerginlik',
    text: 'Dar bodrumda sinirler gerildi. Biri yiyeceğin gizlice azaldığını söylüyor.',
    deck: true,
    minDay: 5,
    condition: (s) => crewSize(s) >= 3,
    choices: [
      { label: 'Herkesi toplayıp konuş', effect: { morale: 3, likes: ['retiree', 'doctor'], text: 'Uzun bir gece oldu. Sonunda herkes payını gözünün önünde aldı.' } },
      { label: 'Erzağa kilit vur, nöbet koy', effect: { morale: -2, stock: { food: 1 }, likes: ['veteran', 'merchant'], dislikes: ['student'], text: 'Dolabın kapağına zincir taktınız. Kimse kimsenin gözüne bakmadı.' } },
    ],
  },
  {
    id: 'radioDrop',
    title: 'Telsizde dağıtım duyurusu',
    text: 'Belediye frekansında bir ses: "Yarın sabah caminin avlusunda ekmek dağıtılacak."',
    deck: true,
    condition: (s) => hasStructure(s, 'radio'),
    choices: [
      {
        label: 'Sabah erkenden birini gönder',
        gamble: {
          p: 0.65,
          win: { stock: { food: 4 }, rep: { neighbors: 1 }, text: 'Kuyrukta üç saat bekledi, dört somun ekmekle döndü.' },
          lose: { woundRandom: true, text: 'Kalabalıkta itiş kakış çıktı. Eli boş ve sendeleyerek döndü.' },
        },
      },
      { label: 'Riske girme', effect: { text: 'Telsizi kapattınız.' } },
    ],
  },
  {
    id: 'neighborBegs',
    title: 'Komşu sığınak yardım istiyor',
    text: 'Bir komşu sığınaktan çocuk yaşta biri geldi. Elinde bir not: "Yiyeceğimiz bitti."',
    deck: true,
    needsNeighbor: (s) => s.neighbors.filter((n) => n.alive && n.food < n.people * 2).sort((a, b) => a.food - b.food)[0],
    choices: [
      { label: 'Üç öğün yiyecek gönder', requires: { food: 3 }, effect: { stock: { food: -3 }, neighborAttitude: 2, morale: 2, likes: ['doctor', 'cook'], text: 'Çocuk çuvalı sırtlayıp koştu.' } },
      { label: 'Gönderemeyiz', effect: { neighborAttitude: -1, morale: -1, text: 'Not masanın üstünde kaldı.' } },
    ],
  },
  {
    id: 'gangOffer',
    title: 'Çeteden teklif',
    text: 'Çetenin başı haber yollamış: "Silahınız varsa iyi para veririz."',
    deck: true,
    condition: (s) => s.gear.weapons > 0,
    choices: [
      { label: 'Bir silahı sat: 5 yiyecek', effect: { weapons: -1, stock: { food: 5 }, rep: { gang: 1, military: -1 }, likes: ['merchant'], dislikes: ['veteran'], text: 'Silahı bir bez parçasına sarıp götürdüler.' } },
      { label: 'Satma', effect: { text: 'Haberciye kapıyı kapattınız.' } },
    ],
  },

  // ---- Karakterlere özel olaylar ve anı zincirleri ----
  {
    id: 'veteranNightmare',
    title: 'Gece bağıran adam',
    text: 'Tuna gece yarısı bağırarak uyandı. Karanlıkta sırtını duvara vermiş, bir isim sayıklıyor. Kimse ne yapacağını bilmiyor.',
    deck: true,
    minDay: 6,
    condition: (s) => hasPerson(s, 'veteran'),
    choices: [
      { label: 'Yanına otur, sabaha kadar konuş', effect: { morale: 1, likes: ['veteran', 'retiree'], text: 'Sabaha karşı anlattı: yirmi yıl önce bir köprüde kaybettiği bir arkadaşını. Sonra uyudu.' } },
      { label: 'Uyusun diye bir ağrı kesici ver', requires: { meds: 1 }, effect: { stock: { meds: -1 }, likes: ['veteran'], dislikes: ['doctor'], text: 'İlacı tek yudumda içti. Elif bir şey demedi ama kutuyu saydı.' } },
      { label: 'Herkes uyumaya çalışsın', effect: { morale: -2, dislikes: ['veteran'], text: 'Sabaha kadar kimse gözünü kırpmadı. Tuna kahvaltıda kimseye bakmadı.' } },
    ],
  },
  {
    id: 'journalistStory',
    title: 'Zeynep\'in haberi',
    text: 'Zeynep, kontrol noktasındaki askerlerin yardım kolilerini çeteye sattığını gözüyle görmüş. Defterine yazdı, bir yabancı muhabire ulaştırmak istiyor.',
    deck: true,
    minDay: 5,
    condition: (s) => hasPerson(s, 'journalist'),
    choices: [
      {
        label: 'Gönder, herkes bilsin',
        gamble: {
          p: 0.55,
          win: { rep: { neighbors: 2 }, morale: 3, likes: ['journalist', 'doctor'], text: 'Haber üç gün sonra bir yabancı radyoda okundu. Mahallede herkes Zeynep\'in adını fısıldıyor.' },
          lose: { rep: { military: -2, neighbors: 1 }, likes: ['journalist'], memory: { eventId: 'militaryVisit', inDays: 2 }, text: 'Haber çıktı ama kimin yazdığı da duyuldu.' },
        },
      },
      { label: 'Başımız belaya girmesin, sakla', effect: { morale: -2, dislikes: ['journalist'], text: 'Zeynep defteri kapattı. O akşam yemeğini yemedi.' } },
    ],
  },
  {
    id: 'militaryVisit',
    title: 'Askerler soru soruyor',
    text: 'Bir teğmen ve iki er kapıda: "Yabancı radyoya haber yollayan biri bu binadaymış. Kim olduğunu biliyor musunuz?"',
    choices: [
      { label: 'İki bidon yakıtla konuyu kapat', requires: { fuel: 2 }, effect: { stock: { fuel: -2 }, rep: { military: 1 }, dislikes: ['journalist'], text: 'Teğmen bidonları alıp defterine bir şey yazmadan gitti.' } },
      {
        label: 'Kimseyi tanımıyoruz de',
        gamble: {
          p: 0.6,
          win: { text: 'Bir süre yüzünüze baktılar, sonra merdivenden indiler.' },
          lose: { stock: { food: -2, parts: -2 }, woundRandom: true, text: 'Bodrumu altüst ettiler. Biri itilip merdivene çarptı.' },
        },
      },
    ],
  },
  {
    id: 'childrenLesson',
    title: 'Bodrumda okul',
    text: 'Hasan Hoca, apartmandaki çocukların aylardır okula gitmediğini söylüyor. Her sabah bir saat bodrumda ders vermek istiyor.',
    deck: true,
    condition: (s) => hasPerson(s, 'retiree'),
    choices: [
      { label: 'Kabul et, çocuklara bir şey de ikram et', requires: { food: 1 }, effect: { stock: { food: -1 }, rep: { neighbors: 1 }, morale: 4, likes: ['retiree', 'student', 'cook'], memory: { eventId: 'childDrawing', inDays: 6 }, text: 'Altı çocuk geldi. Tahta yerine kapının arkası kullanıldı.' } },
      { label: 'Kalabalık iz bırakır, olmaz', effect: { morale: -2, dislikes: ['retiree', 'student'], text: 'Hasan Hoca başını salladı. "Haklısınız" dedi, ama o gün hiç konuşmadı.' } },
    ],
  },
  {
    id: 'childDrawing',
    title: 'Bir resim ve bir kavanoz',
    text: 'Ders alan çocuklardan biri annesiyle geldi. Elinde bodrumu çizdiği bir resim var; annesinin elinde bir kavanoz.',
    choices: [{ label: 'Resmi duvara as', effect: { stock: { food: 2 }, rep: { neighbors: 1 }, morale: 4, text: 'Kavanozda turşu vardı. Resimde hepiniz el ele, sobanın etrafındasınız.' } }],
  },
  {
    id: 'doctorCalled',
    title: 'Gece çalınan kapı',
    text: 'Bir kadın nefes nefese kapıda: kocası şarapnel yarası almış, sokağın sonundaki binada kan kaybediyor. "Doktor sizdeymiş" diyor.',
    deck: true,
    minDay: 3,
    condition: (s) => hasPerson(s, 'doctor'),
    choices: [
      { label: 'Elif gitsin, ilaç da götürsün', requires: { meds: 1 }, effect: { stock: { meds: -1 }, rep: { neighbors: 2 }, morale: 3, likes: ['doctor'], memory: { eventId: 'surgeryThanks', inDays: 4 }, text: 'Elif sabaha karşı döndü, önlüğü kan içinde. "Yaşayacak" dedi ve yatağına yığıldı.' } },
      {
        label: 'Elif gitsin ama ilaçsız',
        gamble: {
          p: 0.45,
          win: { rep: { neighbors: 1 }, likes: ['doctor'], memory: { eventId: 'surgeryThanks', inDays: 4 }, text: 'Bir çarşaf ve kaynamış suyla yarayı kapattı. Adam sabahı gördü.' },
          lose: { morale: -4, dislikes: ['doctor'], text: 'Elif elinden geleni yaptı. Adam sabaha karşı öldü. Elif bütün gün duvara baktı.' },
        },
      },
      { label: 'Gidemez, burada lazım', effect: { morale: -3, rep: { neighbors: -1 }, dislikes: ['doctor', 'journalist'], text: 'Kadın bir şey demeden döndü. Elif o gece hiç uyumadı.' } },
    ],
  },
  {
    id: 'surgeryThanks',
    title: 'Hüseyin Usta',
    text: 'Kurtardığınız adam, sargılı koluyla kapıda. Kaynakçıymış: "Borcumu ödemeden rahat edemem."',
    choices: [{ label: 'Teşekkür et', effect: { stock: { parts: 3 }, fortify: { nights: 4, bonus: 2 }, morale: 3, text: 'Kapının menteşelerini kaynattı, arkasına bir demir sürgü taktı. Giderken üç parça da bıraktı.' } }],
  },
  {
    id: 'merchantKey',
    title: 'Deponun anahtarı',
    text: 'Kerem, eski bir müşterisinin un deposunun anahtarını bulduğunu söylüyor. Müşterisi şehirden kaçmış; depo kilitli duruyor.',
    deck: true,
    minDay: 4,
    condition: (s) => hasPerson(s, 'merchant'),
    choices: [
      { label: 'Hepsini al', effect: { stock: { food: 6 }, rep: { neighbors: -1 }, likes: ['merchant'], dislikes: ['doctor', 'retiree'], text: 'Altı çuval un. Komşular depodan çıkarken sizi gördü.' } },
      { label: 'Yarısını al, gerisini mahalleye dağıt', effect: { stock: { food: 3 }, rep: { neighbors: 2 }, morale: 2, likes: ['retiree', 'cook', 'doctor'], dislikes: ['merchant'], text: 'Un mahallede elden ele geçti. Kerem "Enayilik" diye söylendi.' } },
    ],
  },
  {
    id: 'studentFamily',
    title: 'Nehrin öbür yakası',
    text: 'İrem, karşı yakadan kaçıp gelen birinden ailesinin yaşadığını duymuş. Köprüden bir mektup geçirebilecek bir kaçakçı varmış.',
    deck: true,
    minDay: 6,
    condition: (s) => hasPerson(s, 'student'),
    choices: [
      { label: 'Kaçakçıya iki parça ver', requires: { parts: 2 }, effect: { stock: { parts: -2 }, morale: 2, likes: ['student', 'athlete', 'retiree'], memory: { eventId: 'studentReply', inDays: 5 }, text: 'İrem bütün gece yazdı. Mektup iki kez katlanıp bir sigara paketine kondu.' } },
      { label: 'Kaçakçılara güvenilmez', effect: { morale: -2, dislikes: ['student'], text: 'İrem mektubu yine de yazdı ve yastığının altına koydu.' } },
    ],
  },
  {
    id: 'studentReply',
    title: 'Cevap geldi',
    text: 'Kaçakçı sözünü tuttu. Islak bir zarf: İrem\'in annesinin el yazısı.',
    choices: [{ label: 'Okusun', effect: { morale: 5, likes: ['student'], text: 'Hepsi sağ. Annesi zarfa bir de kurutulmuş nane koymuş. İrem gülerek ağladı.' } }],
  },
  {
    id: 'strayDog',
    title: 'Avludaki köpek',
    text: 'Avluya kaburgaları sayılan bir köpek girdi. Kapının önüne oturdu, gitmiyor.',
    deck: true,
    choices: [
      { label: 'Bir öğün ver, kalsın', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 3, likes: ['athlete', 'student', 'retiree'], memory: { eventId: 'dogWarns', inDays: 3 }, text: 'Kuyruğunu sallayıp kapının önüne kıvrıldı. Adını Kömür koydunuz.' } },
      { label: 'Kovala', effect: { morale: -1, text: 'Taş atınca kaçtı. Akşam uzaktan ulumasını duydunuz.' } },
    ],
  },
  {
    id: 'dogWarns',
    title: 'Kömür havladı',
    text: 'Gece yarısı Kömür kapıda delice havlamaya başladı. Dışarıdan koşan ayak sesleri geldi, sonra sessizlik.',
    choices: [{ label: 'Sabah ona bir kemik bul', effect: { morale: 3, fortify: { nights: 6, bonus: 1 }, text: 'Kapıyı zorlamaya gelenler köpeği duyunca kaçmış. Kömür artık evin nöbetçisi.' } }],
  },
  {
    id: 'collapsedRoof',
    title: 'Çöken çatı',
    text: 'Karın ağırlığıyla binanın çatısı çöktü. Üst katlardan kırık kirişler ve mobilyalar avluya yağdı.',
    deck: true,
    condition: isWinter,
    choices: [
      {
        label: 'Kirişleri yakacak için topla',
        gamble: {
          p: 0.7,
          win: { stock: { fuel: 4 }, text: 'Bir günde dört bidonluk yakacak çıktı. Ellerinizde kıymık, sırtınızda ağrı.' },
          lose: { stock: { fuel: 2 }, woundRandom: true, text: 'Bir kiriş kayıp düştü. Biri altında kaldı; çekip çıkardınız.' },
        },
      },
      { label: 'Enkaza yaklaşma', effect: { text: 'Akşam başka bodrumlardan gelenler enkazı didik didik etti.' } },
    ],
  },
  {
    id: 'deserter',
    title: 'Kaçak asker',
    text: 'Üniforması yırtık, on dokuz yaşında bile olmayan bir er kapının dibinde titriyor: "Ateş etmek istemedim. Bir gece saklanayım, sonra giderim."',
    deck: true,
    minDay: 9,
    condition: (s) => s.laws.door !== 'closedDoor',
    choices: [
      {
        label: 'Bir gece sakla',
        gamble: {
          p: 0.7,
          win: { morale: 2, likes: ['doctor', 'student'], weapons: 1, text: 'Şafakta gitti. Yatağın altında tabancasını ve "Bana lazım değil" yazan bir not bıraktı.' },
          lose: { rep: { military: -2 }, morale: -2, text: 'Sabah devriye onu sokakta yakaladı. Askerler sizin kapıya uzun uzun baktı.' },
        },
      },
      { label: 'Askerlere teslim et', effect: { rep: { military: 2 }, morale: -4, likes: ['veteran'], dislikes: ['doctor', 'journalist', 'student'], text: 'Kollarından tutup götürdüler. Çocuk dönüp bir kez baktı.' } },
      { label: 'Biraz ekmek ver, yoluna gönder', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 1, text: 'Ekmeği koynuna sokup karanlığa koştu.' } },
    ],
  },
  {
    id: 'radioVoice',
    title: 'Telsizde bir ses',
    text: 'Gece frekansta bir kız çocuğu sesi: kardeşini arıyor, ikisi ayrı düşmüşler. Tarif ettiği yer sizin mahalle.',
    deck: true,
    condition: (s) => hasStructure(s, 'radio'),
    choices: [
      { label: 'Yayına çık, yeri tarif et', effect: { homeNoise: 1, rep: { neighbors: 1 }, morale: 4, likes: ['journalist', 'retiree', 'student'], text: 'Bir saat sonra frekansta iki çocuk sesi birden ağlıyordu. Bodrumda kimse konuşamadı.' } },
      { label: 'Frekans dinleniyor olabilir, kapat', effect: { morale: -2, dislikes: ['journalist'], text: 'Ses cızırtıya karıştı ve kayboldu.' } },
    ],
  },
  // Takvimin büyük olayları (telsiz önceden duyurur).
  {
    id: 'gridFlash',
    title: 'Elektrik geldi',
    text: 'Öğleden sonra ampul titreyerek yandı. Şebeke geri gelmiş; ne kadar süreceğini kimse bilmiyor. Herkes bir şey yapmak istiyor.',
    choices: [
      { label: 'Telefonları şarj et, yakınlara yaz', effect: { morale: 5, likes: ['student', 'journalist'], text: 'Kırk dakika sonra elektrik gitti. Ama mesajlar gitmişti; biri cevap bile verdi.' } },
      { label: 'Binanın su pompasını çalıştır', effect: { stock: { water: 5 }, likes: ['engineer', 'mechanic'], text: 'Depo dolana kadar pompa çalıştı. Beş bidon temiz su.' } },
    ],
  },
  {
    id: 'ceasefireEve',
    title: 'Son gece',
    text: 'Telsiz tekrar tekrar aynı cümleyi okuyor: "Yarın sabah altıda ateşkes yürürlüğe giriyor." Bir gece daha.',
    choices: [
      { label: 'Son konserveleri açın, kutlayın', requires: { food: 2 }, effect: { stock: { food: -2 }, morale: 8, likes: ['cook', 'athlete'], text: 'Biri eski bir şarkı tutturdu. Otuz günde ilk kez herkes aynı anda güldü.' } },
      { label: 'Komşuları çorbaya çağırın', requires: { food: 3 }, effect: { stock: { food: -3 }, rep: { neighbors: 2 }, morale: 6, likes: ['doctor', 'cook', 'retiree'], text: 'Bodrum hiç bu kadar kalabalık olmamıştı. Kimse kimin ne kadar yediğini saymadı.' } },
      { label: 'Kapıyı kilitleyin, son geceyi sağ çıkarın', effect: { fortify: { nights: 1, bonus: 2 }, likes: ['veteran'], text: 'Işıkları söndürüp sırt sırta oturdunuz. Sabahı beklemek hiç bu kadar uzun sürmemişti.' } },
    ],
  },
  {
    id: 'firstSnow',
    title: 'İlk kar',
    text: 'Gece boyunca kar yağdı. Sokaklar beyaz, bodrumun duvarları buz gibi. Kış başladı.',
    choices: [
      { label: 'Sobayı hazırla', effect: { text: 'Soba artık günde neredeyse iki bidon yakacak. Sobası olmayan bodrumlar bu kışı zor çıkarır.' } },
    ],
  },
  {
    id: 'aidConvoy',
    title: 'Yardım konvoyu',
    text: 'Kızılay kamyonları bulvara girdi. Askerler sırayla dağıtıyor ama kalabalık büyüyor.',
    choices: [
      {
        label: 'Kuyruğa gir',
        gamble: {
          p: 0.6,
          win: { stock: { food: 6, meds: 2 }, text: 'Bir koli konserve ve bir ilk yardım çantası aldınız.' },
          lose: { woundRandom: true, rep: { military: -1 }, text: 'Kalabalık kontrolden çıktı, askerler havaya ateş açtı. Eli boş döndünüz.' },
        },
      },
      { label: 'Komşulara haber ver', effect: { rep: { neighbors: 2 }, morale: 2, text: 'Haber mahallede yayıldı. Birkaç aile size dua etti.' } },
      { label: 'Gitme', effect: { text: 'Akşam konvoyun boşaldığını duydunuz.' } },
    ],
  },
  {
    id: 'outbreak',
    title: 'İshal salgını',
    text: 'Mahallede ishal salgını başladı. Kuyu suyu ve kaynatılmamış su suçlanıyor.',
    choices: [
      { label: 'Bütün suyu kaynat (3 yakıt)', requires: { fuel: 3 }, effect: { stock: { fuel: -3 }, text: 'Bir gün boyunca soba hiç sönmedi. Kimse hastalanmadı.' } },
      { label: 'Şansa bırak', effect: { sickChance: 0.45, text: 'Akşama doğru ilk karın ağrıları başladı.' } },
    ],
  },
  {
    id: 'finalAssault',
    title: 'Son taarruz',
    text: 'Telsizde ateşkes sözleri dolaşıyor ama önce son bir taarruz bekleniyor. Sokaklar çetelerle dolacak.',
    choices: [
      { label: 'Kapıyı tahtayla güçlendir (4 parça)', requires: { parts: 4 }, effect: { stock: { parts: -4 }, fortify: { nights: 5, bonus: 3 }, text: 'Kapının arkasına çapraz kalaslar çaktınız.' } },
      { label: 'Bodrumun dibine çekil', effect: { morale: -3, fortify: { nights: 5, bonus: 1 }, text: 'Işıkları söndürüp nefesinizi tuttunuz.' } },
    ],
  },
];

export const EVENTS_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

/** Takvim olayları: gün → olay. */
export const CALENDAR_EVENTS: { day: number; id: string }[] = [
  { day: 6, id: 'gridFlash' },
  { day: 11, id: 'firstSnow' },
  { day: 16, id: 'aidConvoy' },
  { day: 20, id: 'outbreak' },
  { day: 25, id: 'finalAssault' },
  { day: 30, id: 'ceasefireEve' },
];
/** Sıradan bir sabah olay gelme olasılığı. */
export const EVENT_CHANCE = 0.4;
