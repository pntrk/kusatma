// Olay destesi: sabahları gelen ikilemler ve takvimin büyük olayları.
// Seçimlerin bedeli "anı" olarak birkaç gün sonra geri dönebilir.
import { genitive } from './ek';
import type { Faction, GameState, Person, PersonId, Skill, Stock, StructureId } from './types';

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
  /** Olayın konusu olan kişiye etki. */
  person?: { morale?: number; health?: number; sick?: boolean; wound?: boolean; tired?: boolean; leaves?: boolean; xp?: [Skill, number] };
  /** Metindeki {ad}, olayın konusu olan kişinin adıyla değişir. */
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
  /** Olayın konusu bir ekip üyesiyse onu seçer (rastgele sayı verilir, belirlenimci kalsın). */
  needsPerson?: (s: GameState, roll: number) => Person | undefined;
  choices: Choice[];
}

const hasStructure = (s: GameState, id: StructureId) => (s.structures[id] ?? 0) > 0;
const crewSize = (s: GameState) => s.people.filter((p) => p.status === 'ok').length;
const okPeople = (s: GameState) => s.people.filter((p) => p.status === 'ok');
const pickBy = (list: Person[], roll: number) => (list.length ? list[Math.floor(roll * list.length) % list.length] : undefined);
const inWinter = (s: GameState) => s.day >= 11 && s.day <= 22;

/** {ad} yer tutucusunu kişinin ilk adıyla doldurur. */
export function fillName(text: string, name?: string): string {
  if (!name) return text;
  const first = name.startsWith('Dr. ') ? name.split(' ').slice(0, 2).join(' ') : name.split(' ')[0]!;
  return text.replaceAll('{adın}', genitive(first)).replaceAll('{ad}', first);
}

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
      { label: 'Yarasını sar, yoluna gönder', effect: { morale: 0, memory: { eventId: 'strangerRepays', inDays: 5 }, text: 'Teşekkür edip topallayarak sokağın karanlığına karıştı.' } },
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
      { label: 'Silahını göster', requires: { weapons: 1 }, effect: { morale: 3, homeNoise: 2, rep: { gang: -1 }, likes: ['veteran'], dislikes: ['retiree'], text: 'Namluyu görünce geri çekildiler. Sokakta herkes duydu; çete de bunu unutmayacak.' } },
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
      { label: 'Üç öğün yiyecek gönder', requires: { food: 3 }, effect: { stock: { food: -3 }, neighborAttitude: 2, morale: 2, likes: ['doctor', 'cook'], memory: { eventId: 'neighborRepays', inDays: 6 }, text: 'Çocuk çuvalı sırtlayıp koştu.' } },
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
  // ---- Kişiye özel olaylar ({ad}: olayın konusu olan ekip üyesi) ----
  {
    id: 'familyRumor',
    title: '{ad} bir haber aldı',
    text: 'Su kuyruğunda biri, {adın} kız kardeşini nehrin öbür yakasında, bir okul sığınağında gördüğünü söylemiş. {ad} gece boyunca ayakkabılarını bağlayıp çözdü.',
    deck: true,
    minDay: 6,
    condition: (s) => crewSize(s) >= 3,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.injury < 2), r),
    choices: [
      { label: 'Gitmesine izin ver', effect: { person: { leaves: true }, morale: -2, stock: { food: -1 }, text: '{ad} bir somun ekmek ve el fenerini aldı. Kapıda dönüp bakmadı, bakarsa gidemeyecekti.' } },
      { label: 'Ateşkesi bekle, birlikte ararız', effect: { person: { morale: -12 }, likes: ['veteran', 'retiree'], text: '{ad} başını salladı ama o geceden sonra yemeğini yarım bıraktı.' } },
      { label: 'Biri yanında gitsin, şafakta dönsünler', gamble: { p: 0.55, win: { person: { morale: 15 }, morale: 3, text: 'Kardeşi oradaydı, sağdı. {ad} döndüğünde ilk kez güldü.' }, lose: { woundRandom: true, person: { morale: -6 }, text: 'Köprüde ateşe tutuldular. Kardeşinden iz yoktu; biri yaralı döndü.' } } },
    ],
  },
  {
    id: 'birthday',
    title: '{adın} doğum günü',
    text: 'Duvardaki takvime biri tükenmezle bir yıldız çizmiş. Bugün {adın} doğum günü, kendisi unutmuş gibi davranıyor.',
    deck: true,
    weight: 0.8,
    needsPerson: (s, r) => pickBy(okPeople(s), r),
    choices: [
      { label: 'Son kavanoz reçeli aç', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 5, person: { morale: 12 }, likes: ['cook'], text: 'Bir mum, bir kaşık reçel ve kısık sesle şarkı. {ad} ağladı, sonra herkes güldü.' } },
      { label: 'Kutlamaya hâlimiz yok', effect: { person: { morale: -5 }, text: 'Kimse bir şey demedi. {ad} akşam erkenden yattı.' } },
    ],
  },
  {
    id: 'nightmares',
    title: '{ad} geceleri bağırıyor',
    text: '{ad} üç gecedir bağırarak uyanıyor. Kimse uyuyamıyor, ama kimse de söylemeye cesaret edemiyor.',
    deck: true,
    minDay: 5,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.morale < 55), r),
    choices: [
      { label: 'Uyku ilacı ver', requires: { meds: 1 }, effect: { stock: { meds: -1 }, person: { morale: 14 }, morale: 2, text: '{ad} on iki saat deliksiz uyudu. Uyandığında aç olduğunu söyledi.' } },
      { label: 'Biri sabaha kadar yanında otursun', effect: { person: { morale: 9 }, likes: ['doctor', 'retiree'], text: 'Mumun ışığında eski bir şarkıyı fısıldayarak saydılar. {ad} sonunda uyudu.' } },
      { label: 'Görmezden gel', effect: { person: { morale: -8 }, morale: -2, text: 'Bağırışlar sürdü. Sabah herkesin gözleri kızarmıştı.' } },
    ],
  },
  {
    id: 'hiddenStash',
    title: '{adın} sakladığı',
    text: '{adın} yatağının altında bir torba bulundu: üç konserve ve bir paket bisküvi. "Kötü günler için" diyor, yüzü kıpkırmızı.',
    deck: true,
    minDay: 8,
    condition: (s) => crewSize(s) >= 3,
    needsPerson: (s, r) => pickBy(okPeople(s), r),
    choices: [
      { label: 'Ortaya koy, konuyu kapat', effect: { stock: { food: 3 }, person: { morale: 4 }, likes: ['retiree', 'doctor'], text: 'Torba rafa kondu. {ad} o akşam bulaşığı tek başına yıkadı.' } },
      { label: 'Herkesin önünde hesap sor', effect: { stock: { food: 3 }, person: { morale: -18 }, morale: 1, likes: ['veteran'], dislikes: ['student', 'retiree'], text: '{ad} tek kelime etmedi. Gece köşesine çekilip duvara döndü.' } },
    ],
  },
  {
    id: 'fever',
    title: '{ad} ateşlendi',
    text: '{adın} alnı yanıyor, dişleri birbirine vuruyor. Belki soğuk algınlığı, belki daha kötüsü.',
    deck: true,
    minDay: 4,
    weight: 1.2,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => !p.sick), r),
    choices: [
      { label: 'Antibiyotik ver', requires: { meds: 1 }, effect: { stock: { meds: -1 }, text: 'Ateş gece yarısı düştü. Sabah {ad} çorba istedi.' } },
      { label: 'Ihlamur kaynat, bekle', requires: { fuel: 1 }, gamble: { p: 0.6, win: { stock: { fuel: -1 }, text: 'İki gün terledi, sonra kendine geldi.' }, lose: { stock: { fuel: -1 }, person: { sick: true }, text: 'Ateş düşmedi. {ad} artık öksürüyor.' } } },
      { label: 'Kendiliğinden geçer', gamble: { p: 0.4, win: { text: 'Şanslıydı. Ateş bir gecede söndü.' }, lose: { person: { sick: true, health: -6 }, text: '{ad} sabah ayağa kalkamadı.' } } },
    ],
  },
  {
    id: 'lesson',
    title: '{ad} bir şey öğrenmek istiyor',
    text: '{ad} boş durmaktan sıkılmış. "Bana da öğretin" diyor: kilit açmayı, yara sarmayı, bir şey işte.',
    deck: true,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.skills.scav + p.skills.fight + p.skills.craft + p.skills.care <= 4), r),
    choices: [
      { label: 'Yara sarmayı öğret (1 ilaç)', requires: { meds: 1 }, effect: { stock: { meds: -1 }, person: { xp: ['care', 6], morale: 4 }, likes: ['doctor'], text: 'Son sargıyı alıştırma için harcadınız. {ad} artık turnike bağlayabiliyor.' } },
      { label: 'Tamir öğret (2 parça)', requires: { parts: 2 }, effect: { stock: { parts: -2 }, person: { xp: ['craft', 6], morale: 4 }, likes: ['mechanic', 'engineer'], text: 'Bir radyo söküp yeniden takıldı. {ad} tornavidayı bırakmıyor.' } },
      { label: 'Şimdi sırası değil', effect: { person: { morale: -3 }, text: '{ad} omuz silkip duvara yaslandı.' } },
    ],
  },
  // ---- Mahalle ve şehir ----
  {
    id: 'collapsedBuilding',
    title: 'Yan sokakta çöken bina',
    text: 'Gece düşen bir mermi yan sokaktaki dört katlı binayı çökertti. Molozun altından bir ses geliyor.',
    deck: true,
    minDay: 3,
    choices: [
      { label: 'Kazmaya yardım et', gamble: { p: 0.7, win: { rep: { neighbors: 2 }, morale: 4, likes: ['doctor', 'athlete', 'student'], memory: { eventId: 'rescuedReturns', inDays: 6 }, text: 'Saatler sonra bir adamı tozun içinden çıkardınız. Mahalle sizi alkışladı.' }, lose: { woundRandom: true, rep: { neighbors: 1 }, text: 'Bir duvar daha yıkıldı. Biriniz dizinden yaralandı, ses de kesildi.' } } },
      { label: 'Enkazdan malzeme topla', effect: { stock: { parts: 4, fuel: 1 }, rep: { neighbors: -1 }, dislikes: ['doctor', 'journalist'], text: 'Kalas, demir, bir kutu çivi. Arkanızdan bakanların gözlerini hissettiniz.' } },
      { label: 'Uzak dur', effect: { morale: -2, text: 'Ses öğleye doğru sustu.' } },
    ],
  },
  {
    id: 'rescuedReturns',
    title: 'Enkazdan çıkardığınız adam',
    text: 'Moloz altından çıkardığınız adam kolunda alçıyla kapıda. Kardeşi kontrol noktasında askermiş.',
    choices: [{ label: 'İçeri buyur et', effect: { stock: { meds: 2, food: 2 }, rep: { military: 1 }, morale: 3, text: 'İki kutu ilaç ve bir torba un getirdi. "Kardeşime adınızı verdim."' } }],
  },
  {
    id: 'strayDog',
    title: 'Kapıdaki köpek',
    text: 'Kirli sarı bir sokak köpeği üç gündür kapının önünde yatıyor. Kaburgaları sayılıyor.',
    deck: true,
    choices: [
      { label: 'Besle, içeri al', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 4, fortify: { nights: 6, bonus: 1 }, likes: ['student', 'retiree', 'athlete'], dislikes: ['merchant'], memory: { eventId: 'pasaFinds', inDays: 7 }, text: 'Adını Paşa koydunuz. Geceleri kapının dibinde yatıp en ufak seste hırlıyor.' } },
      { label: 'Kov', effect: { dislikes: ['student'], text: 'Bir taş attınız. Köpek dönüp dönüp bakarak uzaklaştı.' } },
    ],
  },
  {
    id: 'trenchDigging',
    title: 'Siper kazacak adam aranıyor',
    text: 'Bir teğmen kapıları dolaşıyor: "Bir gün siper kazana dört öğün erzak, bir de kontrol noktasında iyi bir söz."',
    deck: true,
    minDay: 4,
    condition: (s) => crewSize(s) >= 2,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.injury === 0 && !p.sick), r),
    choices: [
      { label: '{ad} gitsin', gamble: { p: 0.8, win: { stock: { food: 4 }, rep: { military: 1 }, person: { tired: true }, text: '{ad} akşam elleri su toplamış hâlde, sırtında erzak çuvalıyla döndü.' }, lose: { person: { wound: true }, rep: { military: 1 }, text: 'Siper hattına havan düştü. {ad} şarapnel yarasıyla geri getirildi.' } } },
      { label: 'Kimseyi veremeyiz', effect: { text: 'Teğmen deftere bir şey yazıp bir sonraki kapıya geçti.' } },
    ],
  },
  {
    id: 'foreignReporter',
    title: 'Yabancı muhabir',
    text: 'Kamerası olan yabancı bir muhabir ve çevirmeni bodrumu çekmek istiyor. "Dünya ne yaşadığınızı görmeli."',
    deck: true,
    minDay: 6,
    choices: [
      { label: 'Çekmesine izin ver', effect: { stock: { meds: 2, food: 2 }, rep: { military: -1 }, homeNoise: 2, likes: ['journalist', 'student'], dislikes: ['veteran'], memory: { eventId: 'reportAired', inDays: 6 }, text: 'Bir saat konuştunuz. Giderken çantasındaki ilaçları ve çikolataları bıraktı.' } },
      { label: 'Kapıyı açma', effect: { likes: ['veteran'], dislikes: ['journalist'], text: 'Kamera ışığı sokağın başında bir süre daha gezindi.' } },
    ],
  },
  {
    id: 'soupKitchen',
    title: 'Camide aşevi',
    text: 'Cami avlusunda kazanlar kurulmuş. İmam herkese bir kepçe mercimek çorbası veriyor, kuyruk köşeyi dönmüş.',
    deck: true,
    choices: [
      { label: 'Herkes gitsin', gamble: { p: 0.75, win: { morale: 4, health: 4, stock: { food: 1 }, text: 'Sıcak çorba, bir dilim ekmek. Dönüşte herkes ilk kez tok uyudu.' }, lose: { woundRandom: true, morale: 2, homeNoise: 1, text: 'Kuyrukta bir keskin nişancı ateş açtı. Kalabalık dağıldı, biri ezildi.' } } },
      { label: 'Sadece kaplarımızı gönder', effect: { stock: { food: 1 }, text: 'Bir tencere çorba eve geldi. Yarısı yolda soğumuştu.' } },
      { label: 'Kalabalığa girmeyelim', effect: { text: 'Akşam kazanların boşaldığını duydunuz.' } },
    ],
  },
  {
    id: 'shelling',
    title: 'Bütün gece bombardıman',
    text: 'Sabaha kadar top sesi. Tavandan sıva döküldü, lamba sallandı. Kimse uyuyamadı.',
    deck: true,
    minDay: 7,
    weight: 1.2,
    choices: [
      { label: 'Duvarı destekle (2 parça)', requires: { parts: 2 }, effect: { stock: { parts: -2 }, morale: -2, text: 'Çatlağın önüne kalas çaktınız. Duvar tuttu.' } },
      { label: 'Dua et, bekle', gamble: { p: 0.6, win: { morale: -3, text: 'Sabah ezanıyla birlikte sesler kesildi. Bodrum sağlamdı.' }, lose: { morale: -4, woundRandom: true, stock: { water: -2 }, text: 'Tavanın bir köşesi çöktü. Bir bidon patladı, biri başından yaralandı.' } } },
    ],
  },
  {
    id: 'pharmacist',
    title: 'Eczacının kapısı',
    text: 'Mahallenin eski eczacısı Nuri Bey dükkânın arka kapısını aralamış. Rafların dibinde kalanları takasla veriyor.',
    deck: true,
    choices: [
      { label: '4 parça ver, 2 ilaç al', requires: { parts: 4 }, effect: { stock: { parts: -4, meds: 2 }, rep: { neighbors: 1 }, text: 'Nuri Bey kutuları gazeteye sardı: "Ateşkesten sonra hesaplaşırız."' } },
      { label: '2 yakıt ver, 1 ilaç al', requires: { fuel: 2 }, effect: { stock: { fuel: -2, meds: 1 }, text: 'Bir kutu ağrı kesici. Son kutuymuş.' } },
      { label: 'Geç', effect: { text: 'Kapı yeniden kapandı.' } },
    ],
  },
  {
    id: 'lostChild',
    title: 'Kaybolmuş çocuk',
    text: 'Yedi sekiz yaşında bir oğlan merdivenin dibinde ağlıyor. Annesiyle su kuyruğunda kaybolmuş.',
    deck: true,
    choices: [
      { label: 'Huzurevine götür, orada arıyorlar', gamble: { p: 0.8, win: { rep: { neighbors: 2 }, morale: 4, likes: ['doctor', 'retiree', 'cook'], text: 'Annesi huzurevinin kapısında bekliyordu. Çocuğu kucaklarken dizleri tutmadı.' }, lose: { woundRandom: true, rep: { neighbors: 1 }, text: 'Yolda bir devriyeye denk geldiniz. Çocuğu teslim ettiniz ama biriniz dipçik yedi.' } } },
      { label: 'Ekmek ver, yolunu göster', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 1, text: 'Ekmeği iki eliyle tutup koştu.' } },
      { label: 'Bizim sorunumuz değil', effect: { morale: -4, dislikes: ['doctor', 'retiree', 'cook', 'student'], text: 'Ağlaması bir süre merdiven boşluğunda yankılandı.' } },
    ],
  },
  {
    id: 'frozenTank',
    title: 'Su deposu dondu',
    text: 'Gece eksi on beşi gördü. Bidonlardaki su buz tuttu, birinin plastiği çatladı.',
    deck: true,
    condition: inWinter,
    weight: 1.3,
    choices: [
      { label: 'Sobada erit (1 yakıt)', requires: { fuel: 1 }, effect: { stock: { fuel: -1 }, text: 'Buzlar tencerede yavaş yavaş eridi. Kayıp yok.' } },
      { label: 'Çatlayanı bırak', effect: { stock: { water: -3 }, text: 'Çatlak bidondaki su yere aktı, sabah buz pistine dönmüştü.' } },
    ],
  },
  {
    id: 'woodFromPark',
    title: 'Parktaki ağaçlar',
    text: 'Mahalleli parktaki çınarları kesiyor. Testereler sabahtan beri susmuyor, askerler henüz görmedi.',
    deck: true,
    condition: (s) => s.day >= 8,
    choices: [
      { label: 'Sen de kes', gamble: { p: 0.7, win: { stock: { fuel: 4 }, homeNoise: 1, likes: ['athlete'], text: 'Dört kucak odun. Kollarınız titriyor ama soba üç gün yanacak.' }, lose: { rep: { military: -1 }, stock: { fuel: 1 }, text: 'Devriye geldi, testereye el koydular. Yalnız bir kucak odun kurtardınız.' } } },
      { label: 'Yüz yıllık ağaç, dokunma', effect: { likes: ['retiree', 'journalist'], text: 'Akşam parkta yalnız kütükler kalmıştı.' } },
    ],
  },
  {
    id: 'oldRadioBroadcast',
    title: 'Eski bir şarkı',
    text: 'Pilli radyoda parazitin arasından bir şarkı yakalandı. Çocukluğunuzdan bir şarkı.',
    deck: true,
    weight: 0.7,
    choices: [
      { label: 'Sesini aç, pil gitsin (1 parça)', requires: { parts: 1 }, effect: { stock: { parts: -1 }, morale: 6, likes: ['retiree', 'cook'], text: 'Biri mırıldandı, sonra herkes. Bir an için bodrum bodrum değildi.' } },
      { label: 'Kapat, pil lazım', effect: { morale: -1, text: 'Sessizlik eskisinden de ağır geldi.' } },
    ],
  },
  // ---- Geri dönen anılar (desteye girmez) ----
  {
    id: 'gangTollAgain',
    title: 'Çete yine kapıda',
    text: '"Haftaya yine geliriz" demişlerdi, geldiler. Bu sefer üç kişiler ve dört öğün istiyorlar. Biri kapının pervazına bıçağıyla çentik atıyor, her ödeme için bir çentik.',
    choices: [
      { label: 'Dört öğün ver', requires: { food: 4 }, effect: { stock: { food: -4 }, rep: { gang: 1 }, morale: -3, likes: ['merchant'], dislikes: ['veteran', 'athlete'], text: 'Çuvalı tartar gibi elleriyle tarttılar. Giderken pervaza ikinci çentiği attılar.' } },
      { label: 'Artık yeter, de', effect: { rep: { gang: -1 }, morale: 3, likes: ['veteran', 'athlete'], dislikes: ['merchant'], memory: { eventId: 'gangRevenge', inDays: 3 }, text: 'Kapıyı yüzlerine kapattınız. Merdivende uzun süre küfürleri yankılandı.' } },
    ],
  },
  {
    id: 'strangerRepays',
    title: 'Topallayan genç',
    text: 'Geçen hafta yarasını sardığınız genç kapıda. Bacağı hâlâ sargılı ama yüzü gülüyor. Sırtında bir torba var.',
    choices: [{ label: 'İçeri al, bir bardak su ver', effect: { stock: { parts: 2, food: 1 }, morale: 2, likes: ['doctor'], text: '"Babamın dükkânının enkazından" dedi: bir torba vida, iki menteşe ve bir paket bisküvi. Suyu içip gitti.' } }],
  },
  {
    id: 'neighborRepays',
    title: 'Komşudan karşılık',
    text: 'Yiyecek gönderdiğiniz sığınaktan aynı çocuk geldi. Bu sefer elinde not yok, sırtında bir çuval var.',
    choices: [{ label: 'Çuvalı al', effect: { stock: { parts: 3 }, neighborAttitude: 1, morale: 2, text: 'Çuvalda tel, boru parçaları ve sökülmüş bir kapı kolu vardı. Çocuk "Annem selam söyledi" deyip koştu.' } }],
  },
  {
    id: 'pasaFinds',
    title: 'Paşa bir şey buldu',
    text: 'Paşa sabahtan beri avlunun köşesindeki moloz yığınını eşeliyor, havlayıp duruyor. Kimse önce ciddiye almadı.',
    choices: [{ label: 'Kazın bakalım', effect: { stock: { food: 2, parts: 1 }, morale: 3, likes: ['student', 'retiree'], text: 'Molozun altından eski bir bakkal sandığı çıktı: iki kavanoz turşu, bir kutu sardalye ve paslı bir çakı. Paşa payına düşen sardalyeyi hak etti.' } }],
  },
  {
    id: 'reportAired',
    title: 'Haber yayınlandı',
    text: 'Telsizde yabancı bir kanalın Türkçe yayını: bodrumunuzun görüntüleri dünyaya gitmiş. Öğleden sonra kapıya yelekli iki gönüllü geldi.',
    choices: [{ label: 'Kapıyı aç', effect: { stock: { food: 3, meds: 1 }, morale: 4, likes: ['journalist', 'student'], text: 'Bir koli kuru gıda ve bir ilk yardım çantası bıraktılar. "Sizi ekranda gördük" dediler, sanki eski bir tanıdıkmışsınız gibi.' } }],
  },
  {
    id: 'elderlyThanks',
    title: 'Huzurevinden haber',
    text: 'Huzurevindeki hemşire kapıda. Kalçası kırılan kadın ayağa kalkmış, değneğiyle koridorda yürüyormuş.',
    choices: [{ label: 'Haberi içeri taşı', effect: { stock: { food: 2, meds: 1 }, rep: { neighbors: 1 }, morale: 3, likes: ['doctor', 'retiree'], text: 'Hemşire bir kavanoz tarhana ve bir kutu ağrı kesici bıraktı: "Teyze kendi elleriyle yaptı."' } }],
  },
  // ---- Kişiye ve mesleğe özel ----
  {
    id: 'medicCalled',
    title: '{ad} çağrılıyor',
    text: 'Huzurevinden bir hemşire nefes nefese geldi: yaşlı bir kadın merdivenden düşmüş, kalçası kırık olabilir. "Sizde yara saran biri var diye duydum."',
    deck: true,
    minDay: 4,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.skills.care >= 2 && p.injury < 2), r),
    choices: [
      { label: '{ad} gitsin', effect: { person: { tired: true, xp: ['care', 2] }, rep: { neighbors: 2 }, morale: 2, likes: ['doctor', 'retiree'], memory: { eventId: 'elderlyThanks', inDays: 5 }, text: '{ad} bütün gün huzurevinde kaldı. Akşam döndüğünde ellerinden alçı kokusu çıkmıyordu.' } },
      { label: 'Bizim de hastalarımız var', effect: { rep: { neighbors: -1 }, dislikes: ['doctor'], person: { morale: -6 }, text: 'Hemşire bir şey demeden döndü. {ad} akşama kadar kimseyle konuşmadı.' } },
    ],
  },
  {
    id: 'generatorJob',
    title: 'Jeneratör çalışmıyor',
    text: 'Nalbant sokağındakiler eski bir jeneratörü çalıştıramıyor. Tamirden anlayan birini soruyorlar; herkesin aklına ilk {ad} geldi.',
    deck: true,
    minDay: 5,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.skills.craft >= 2 && p.injury < 2), r),
    choices: [
      {
        label: '{ad} gitsin',
        gamble: {
          p: 0.75,
          win: { stock: { parts: 3, fuel: 1 }, person: { tired: true, xp: ['craft', 3] }, rep: { neighbors: 1 }, text: 'Jeneratör öksürdü, sonra çalıştı. Bodrumda ilk kez bir ampul yandı ve çocuklar alkışladı. {ad} karşılığında bir torba parça ve bir bidon mazotla döndü.' },
          lose: { person: { wound: true }, text: 'Jeneratör geri tepti. {ad} elinde derin bir kesikle döndü.' },
        },
      },
      { label: 'Kendi işimiz yetiyor', effect: { text: 'Akşam Nalbant sokağından jeneratör sesi gelmedi.' } },
    ],
  },
  {
    id: 'oldComrade',
    title: '{ad} eski bir tanıdık gördü',
    text: '{ad} su kuyruğunda eski birliğinden bir çavuşla karşılaştı. Adam şimdi nehir kıyısındaki kontrol noktasında görevliymiş. "Bir uğra" demiş.',
    deck: true,
    minDay: 6,
    needsPerson: (s, r) => pickBy(okPeople(s).filter((p) => p.skills.fight >= 3), r),
    choices: [
      { label: 'Bir bidon gazyağıyla uğra', requires: { fuel: 1 }, effect: { stock: { fuel: -1 }, rep: { military: 2 }, person: { morale: 8 }, text: 'Bir çay içtiler, eski günleri andılar. Çavuş nöbet çizelgesini masada açık bıraktı ve bir sigara yakıp başını çevirdi.' } },
      { label: 'Eskiye dönmeyelim', effect: { person: { morale: -4 }, text: '{ad} bir şey söylemedi. Akşam uzun süre kapının aralığından sokağa baktı.' } },
    ],
  },
  {
    id: 'letterHome',
    title: '{ad} mektup yazıyor',
    text: '{ad} el fenerinin ışığında bir mektup yazıyor, kime ulaşacağını bilmeden. Bir sayfa doldu, ikinciye geçti.',
    deck: true,
    weight: 0.7,
    minDay: 9,
    needsPerson: (s, r) => pickBy(okPeople(s), r),
    choices: [
      { label: 'Yüksek sesle okusun', effect: { morale: 3, person: { morale: 6 }, likes: ['retiree', 'journalist'], text: 'Mektup bir evin mutfağını anlatıyordu: perdenin rengini, çaydanlığın sesini. Okuma bittiğinde kimse bir süre konuşmadı.' } },
      { label: 'Huzurevindeki postacıya ver', effect: { person: { morale: 10 }, rep: { neighbors: 1 }, text: 'Postacı mektubu deri çantasına koydu: "Ateşkesten sonra ilk iş." {ad} o gece rahat uyudu.' } },
    ],
  },
  // ---- Kış ve son baskı ----
  {
    id: 'deserter',
    title: 'Kaçak asker',
    text: 'Apoletlerini sökmüş, on dokuz yaşında bir asker merdiven boşluğunda titriyor. "Bir gece" diyor, "yalnız bir gece."',
    deck: true,
    minDay: 9,
    condition: (s) => s.laws.door !== 'closedDoor',
    choices: [
      {
        label: 'Bir gece sakla',
        gamble: {
          p: 0.7,
          win: { weapons: 1, morale: 2, likes: ['journalist', 'student', 'doctor'], dislikes: ['veteran'], text: 'Şafak sökmeden gitti. Yatağın altında, bir kazağa sarılmış tabancasını bırakmıştı.' },
          lose: { rep: { military: -2 }, stock: { food: -2 }, morale: -3, text: 'Sabah bir tim kapıya dayandı. Çocuğu götürdüler, giderken erzak rafını da boşalttılar.' },
        },
      },
      { label: 'Askerlere teslim et', effect: { rep: { military: 1 }, morale: -4, likes: ['veteran'], dislikes: ['journalist', 'student', 'doctor'], text: 'Kollarından tutup götürdüler. Merdivende bir kez dönüp size baktı.' } },
      { label: 'Yoluna gitsin', effect: { morale: -1, text: 'Başını eğip karanlığa yürüdü.' } },
    ],
  },
  {
    id: 'woolBlankets',
    title: 'Yün battaniyeler',
    text: 'Hilal apartmanında bir kadın eski kazakları söküp kalın battaniyeler örmüş. Yakıt karşılığı veriyor.',
    deck: true,
    condition: inWinter,
    choices: [
      { label: '2 yakıt ver, battaniyeleri al', requires: { fuel: 2 }, effect: { stock: { fuel: -2 }, health: 4, morale: 3, likes: ['retiree', 'cook'], text: 'Battaniyeler naftalin ve yün kokuyordu. O gece kimse dişlerini birbirine vurmadan uyudu.' } },
      { label: 'Yakıt daha değerli', effect: { text: 'Kadın battaniyeleri koltuğunun altına alıp bir sonraki kapıya geçti.' } },
    ],
  },
  {
    id: 'falseCeasefire',
    title: '"Ateşkes!"',
    text: 'Sabah biri merdivenlerden bağırarak indi: "Ateşkes ilan edilmiş!" Sokakta insanlar pencereleri açıyor, birileri dışarı çıkıyor.',
    deck: true,
    minDay: 23,
    condition: (s) => s.day <= 28,
    choices: [
      {
        label: 'Herkes sokağa çıksın',
        gamble: {
          p: 0.5,
          win: { morale: 5, text: 'Haber yanlıştı. Ama bir saat boyunca güneşin altında durdunuz, kimse ateş etmedi. Yabancılar birbirine sarıldı.' },
          lose: { woundRandom: true, morale: -5, homeNoise: 1, text: 'Kalabalığın ortasına bir havan düştü. Haber yalanmış. Koşarak bodruma döndünüz, biriniz kanlar içindeydi.' },
        },
      },
      { label: 'Telsizi bekleyin', effect: { morale: -1, likes: ['veteran'], text: 'Öğleye doğru haber yalanlandı. Sokaktan önce sevinç, sonra siren sesi geldi.' } },
    ],
  },
  // Takvimin büyük olayları (telsiz önceden duyurur).
  {
    id: 'firstSnow',
    title: 'İlk kar',
    text: 'Gece boyunca kar yağdı. Sokaklar beyaz, bodrumun duvarları buz gibi. Kış başladı.',
    choices: [
      { label: 'Sobayı hazırla', effect: { text: 'Soba artık sonbahardakinin üç katı yakıt yakacak. Sobasız bir gece bile can yakar.' } },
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
  { day: 11, id: 'firstSnow' },
  { day: 16, id: 'aidConvoy' },
  { day: 20, id: 'outbreak' },
  { day: 25, id: 'finalAssault' },
];
/** Sıradan bir sabah olay gelme olasılığı. */
export const EVENT_CHANCE = 0.4;
