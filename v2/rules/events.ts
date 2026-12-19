// Olay destesi: sabahları gelen ikilemler ve takvimin büyük olayları.
// Seçimlerin bedeli "anı" olarak birkaç gün sonra geri dönebilir.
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
    title: 'Kapıda yaralı bir genç',
    text: 'Bacağından kan gelen bir genç kapıya yaslanmış. Arkasından kimse gelmiyor gibi.',
    deck: true,
    condition: (s) => s.laws.door !== 'closedDoor',
    choices: [
      { label: 'İçeri al, ilaç harca', requires: { meds: 1 }, effect: { stock: { meds: -1 }, recruit: true, morale: 2, likes: ['doctor'], text: 'Yarası temizlendi. Sabaha karşı adını söyledi ve kalmak istedi.' } },
      { label: 'Yarasını sar, yoluna gönder', effect: { morale: 1, memory: { eventId: 'strangerRepays', inDays: 6 }, text: 'Teşekkür edip topallayarak sokağın karanlığına karıştı. Giderken adınızı sordu.' } },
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
      { label: 'Bir ilaç ver', requires: { meds: 1 }, effect: { stock: { meds: -1 }, rep: { neighbors: 2 }, morale: 3, likes: ['doctor', 'retiree'], memory: { eventId: 'nurseReturns', inDays: 6 }, text: 'Hemşire ilacı paltosunun iç cebine koydu: "Unutmayacağız."' } },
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
      { label: 'Üç öğün yiyecek gönder', requires: { food: 3 }, effect: { stock: { food: -3 }, neighborAttitude: 2, morale: 2, likes: ['doctor', 'cook'], memory: { eventId: 'neighborThanks', inDays: 5 }, text: 'Çocuk çuvalı sırtlayıp koştu.' } },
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
      { label: 'Bir silahı sat: 5 yiyecek', requires: { weapons: 1 }, effect: { weapons: -1, stock: { food: 5 }, rep: { gang: 1, military: -1 }, likes: ['merchant'], dislikes: ['veteran'], text: 'Silahı bir bez parçasına sarıp götürdüler.' } },
      { label: 'Satma', effect: { text: 'Haberciye kapıyı kapattınız.' } },
    ],
  },
  // ---- Geri dönen anılar ----
  {
    id: 'gangTollAgain',
    title: 'Çete yine kapıda',
    text: 'Aynı iki adam, bu kez yanlarında üçüncü biri var. "Geçen sefer iyi anlaştık. Bu hafta pay büyüdü."',
    choices: [
      { label: 'Dört öğün yiyecek ver', requires: { food: 4 }, effect: { stock: { food: -4 }, rep: { gang: 1 }, morale: -3, dislikes: ['veteran', 'athlete'], text: 'Çuvalı tartar gibi elinde salladı. "Sizinle iş yapmak güzel."' } },
      { label: 'Bu son, de', effect: { rep: { gang: -1 }, morale: 1, likes: ['veteran', 'journalist'], memory: { eventId: 'gangRevenge', inDays: 2 }, text: 'Bir süre yüzünüze baktılar. Sonra hiçbir şey demeden merdivenleri çıktılar.' } },
      { label: 'Silahı göster', requires: { weapons: 1 }, effect: { rep: { gang: -1 }, homeNoise: 2, morale: 2, likes: ['veteran'], dislikes: ['retiree', 'cook'], text: 'Üçüncü adam elini belinden çekti. Geri geri çıktılar; ama sokağın başında durup kapıya uzun uzun baktılar.' } },
    ],
  },
  {
    id: 'strangerRepays',
    title: 'Topal genç geri geldi',
    text: 'Bacağını sardığınız genç, sopayla yürüyerek kapıya geldi. Bir kontrol noktasında iş bulmuş.',
    choices: [
      { label: 'İçeri buyur et', effect: { stock: { meds: 1, fuel: 2 }, rep: { military: 1 }, morale: 3, likes: ['doctor'], text: 'Çantasından bir kutu antibiyotik ve iki bidon mazot çıkardı: "Siz olmasanız bacağım gidecekti."' } },
    ],
  },
  {
    id: 'nurseReturns',
    title: 'Hemşireden haber',
    text: 'Huzurevindeki hemşire yine geldi; bu kez elinde bir sepet var. İlaç verdiğiniz yaşlılardan biri iyileşmiş.',
    choices: [
      { label: 'Sepeti al', effect: { stock: { food: 2, meds: 1 }, rep: { neighbors: 1 }, morale: 3, likes: ['doctor', 'retiree'], text: 'Sepette ev yapımı bir kavanoz reçel, bir somun ve bir şerit ağrı kesici vardı.' } },
      { label: 'Onlara kalsın de', effect: { rep: { neighbors: 2 }, morale: 4, likes: ['retiree', 'cook'], text: 'Hemşire bir an duraksadı, sonra sepeti sıkıca kavrayıp gülümsedi.' } },
    ],
  },
  {
    id: 'neighborThanks',
    title: 'Komşudan karşılık',
    text: 'Yiyecek gönderdiğiniz sığınaktan aynı çocuk geldi; sırtında bu kez başka bir çuval var.',
    choices: [
      { label: 'Çuvalı aç', effect: { stock: { parts: 3 }, neighborAttitude: 1, morale: 2, text: 'Menteşeler, bir rulo tel ve el yazısıyla bir not: "Ne zaman lazım olursa."' } },
    ],
  },
  {
    id: 'deserterGift',
    title: 'Merdivende bir paket',
    text: 'Sabah kapının önünde yağlı bir beze sarılı ağır bir paket buldunuz. Firari çocuk gece gitmiş.',
    choices: [{ label: 'Paketi aç', effect: { weapons: 1, morale: 1, text: 'İçinde bir tabanca ve iki şarjör vardı. Bezin üstüne kurşun kalemle "Sağ olun" yazılmış.' } }],
  },
  // ---- Yeni deste olayları ----
  {
    id: 'sniperStreet',
    title: 'Keskin nişancı',
    text: 'Bir nişancı sokağın başını tutuyor. Su dağıtım tankeri karşı kaldırımda, aradaki yol bomboş.',
    deck: true,
    minDay: 3,
    choices: [
      {
        label: 'Bidonlarla koşarak geç',
        gamble: {
          p: 0.6,
          win: { stock: { water: 4 }, morale: 1, likes: ['athlete'], text: 'Kurşun arkanızdaki duvara saplandı. Bidonlar dolu döndünüz.' },
          lose: { stock: { water: 1 }, woundRandom: true, text: 'Dönüşte bir kurşun bacağı sıyırdı. Bir bidonu kurtarabildiniz.' },
        },
      },
      { label: 'Karanlığı bekle', effect: { stock: { water: 1 }, morale: -1, text: 'Akşam karanlığında tankerin dibinde kalanı topladınız.' } },
    ],
  },
  {
    id: 'courierLetter',
    title: 'Kuryenin mektubu',
    text: 'Şehir dışına mektup taşıyan bir kurye bodrumun önünde durdu. Karşılığında bir öğün istiyor.',
    deck: true,
    minDay: 6,
    choices: [
      { label: 'Bir öğün ver, mektup yaz', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 5, likes: ['journalist', 'retiree', 'student'], text: 'Herkes birkaç satır yazdı. Kurye zarfı göğsüne sokup gece yarısı yola çıktı.' } },
      { label: 'Gerek yok', effect: { morale: -2, dislikes: ['student'], text: 'Kurye omuz silkip bir sonraki kapıya yürüdü.' } },
    ],
  },
  {
    id: 'deserter',
    title: 'Merdivenaltındaki asker',
    text: 'On dokuz yaşında bir er merdivenaltına saklanmış. Birliğinden kaçmış; titreyerek su istiyor.',
    deck: true,
    minDay: 8,
    choices: [
      { label: 'Sakla ve doyur', requires: { food: 1 }, effect: { stock: { food: -1, water: -1 }, rep: { military: -1 }, morale: 2, likes: ['doctor', 'journalist', 'student'], dislikes: ['veteran'], memory: { eventId: 'deserterGift', inDays: 3 }, text: 'Bir battaniye ve bir tabak çorba verdiniz. Çocuk köşede uyuyakaldı.' } },
      { label: 'Askerlere haber ver', effect: { rep: { military: 1 }, morale: -4, likes: ['veteran'], dislikes: ['doctor', 'journalist', 'student'], text: 'Bir saat sonra iki inzibat geldi. Çocuk arkasına bakmadan yürüdü.' } },
      { label: 'Görmezden gel', effect: { morale: -1, text: 'Sabah merdivenaltı boştu.' } },
    ],
  },
  {
    id: 'birthday',
    title: 'Bir doğum günü',
    text: 'İçinizden biri bugün bir yaş büyüdüğünü sessizce söyledi. Kimse hatırlamamıştı.',
    deck: true,
    minDay: 5,
    condition: (s) => crewSize(s) >= 2,
    choices: [
      { label: 'Fazladan bir öğün pişir', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 5, likes: ['cook'], text: 'Bir mum bulundu. Konserve fasulyenin üstüne dikip şarkı söylediniz.' } },
      { label: 'Sade geçsin', effect: { morale: -1, text: 'Kısa bir sarılma, o kadar.' } },
    ],
  },
  {
    id: 'frozenPipes',
    title: 'Donan tesisat',
    text: 'Gece eksi on beşi gördü. Binanın son çalışan musluğu da dondu; çatıda kalın bir kar tabakası var.',
    deck: true,
    minDay: 12,
    condition: (s) => s.day >= 12 && s.day <= 22,
    choices: [
      { label: 'Çatıdan kar topla', effect: { stock: { water: 3 }, sickChance: 0.12, text: 'Kova kova kar indirdiniz. Erimesi bir gün sürdü, dibinde kurum vardı.' } },
      { label: 'Boruyu yakıtla çöz (1 yakıt)', requires: { fuel: 1 }, effect: { stock: { fuel: -1, water: 4 }, likes: ['mechanic', 'engineer'], text: 'Kaynak lambasıyla boruyu ısıttınız. Musluk öksürerek su verdi.' } },
    ],
  },
  {
    id: 'overturnedTruck',
    title: 'Devrilmiş kamyon',
    text: 'Bulvarda gece devrilmiş bir erzak kamyonu varmış. Çete adamları da duymuş olmalı.',
    deck: true,
    minDay: 4,
    choices: [
      {
        label: 'Herkesten önce git',
        gamble: {
          p: 0.45,
          win: { stock: { food: 5, fuel: 2 }, morale: 2, text: 'Kasadan konserve ve iki bidon mazot kaptınız. Çete vardığında siz köşeyi dönmüştünüz.' },
          lose: { woundRandom: true, rep: { gang: -1 }, text: 'Çete sizden önce varmıştı. Kaçarken biri yere düşüp tekme yedi.' },
        },
      },
      { label: 'Uzak dur', effect: { text: 'Öğlene kadar kamyonun iskeleti kalmıştı.' } },
    ],
  },
  {
    id: 'childDrawing',
    title: 'Duvardaki resim',
    text: 'Bodrumun nemli duvarına biri kömürle bir pencere çizmiş: dışarıda güneş, ağaçlar, bir de ip atlayan bir çocuk.',
    deck: true,
    minDay: 9,
    choices: [
      { label: 'Herkes bir şey eklesin', effect: { morale: 4, likes: ['retiree', 'student', 'journalist'], text: 'Akşama kadar duvar bir sokağa dönüştü. Fırın, bir bakkal, bir kedi.' } },
      { label: 'Duvarı temizle', effect: { morale: -2, likes: ['veteran'], dislikes: ['student', 'retiree'], text: 'Islak bezle silindi. İzi hâlâ belli.' } },
    ],
  },
  // Takvimin büyük olayları (telsiz önceden duyurur).
  {
    id: 'firstSnow',
    title: 'İlk kar',
    text: 'Gece boyunca kar yağdı. Sokaklar beyaz, bodrumun duvarları buz gibi. Kış başladı.',
    choices: [
      { label: 'Sobayı hazırla', effect: { text: 'Bundan sonra her gün yakıt gerekecek.' } },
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
      { label: 'Kapıyı tahtayla güçlendir (4 parça)', requires: { parts: 4 }, effect: { stock: { parts: -4 }, fortify: { nights: 6, bonus: 3 }, text: 'Kapının arkasına çapraz kalaslar çaktınız. Ateşkese kadar dayanmalı.' } },
      { label: 'Bodrumun dibine çekil', effect: { morale: -3, fortify: { nights: 6, bonus: 1 }, text: 'Işıkları söndürüp nefesinizi tuttunuz.' } },
    ],
  },
];

export const EVENTS_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

/** Takvim olayları: gün → olay. */
export const CALENDAR_EVENTS: { day: number; id: string }[] = [
  { day: 11, id: 'firstSnow' },
  { day: 16, id: 'aidConvoy' },
  { day: 20, id: 'outbreak' },
  { day: 25, id: 'finalAssault' },
];
/** Sıradan bir sabah olay gelme olasılığı. */
export const EVENT_CHANCE = 0.4;
