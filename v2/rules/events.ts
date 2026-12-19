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
      { label: 'Üç öğün yiyecek ver', requires: { food: 3 }, effect: { stock: { food: -3 }, rep: { gang: 1 }, morale: -1, likes: ['merchant'], text: 'Çuvalı alıp gittiler. "Haftaya yine geliriz."' } },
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
      { label: 'Biri sabaha kadar yanında otursun', effect: { person: { morale: 9, tired: false }, likes: ['doctor', 'retiree'], text: 'Mumun ışığında eski bir şarkıyı fısıldayarak saydılar. {ad} sonunda uyudu.' } },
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
      { label: 'Besle, içeri al', requires: { food: 1 }, effect: { stock: { food: -1 }, morale: 4, fortify: { nights: 6, bonus: 1 }, likes: ['student', 'retiree', 'athlete'], dislikes: ['merchant'], text: 'Adını Paşa koydunuz. Geceleri kapının dibinde yatıp en ufak seste hırlıyor.' } },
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
      { label: 'Çekmesine izin ver', effect: { stock: { meds: 2, food: 2 }, rep: { military: -1 }, homeNoise: 2, likes: ['journalist', 'student'], dislikes: ['veteran'], text: 'Bir saat konuştunuz. Giderken çantasındaki ilaçları ve çikolataları bıraktı.' } },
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
  // ---- Uzun hikâyeler: seçimin sonucu günler sonra kapıyı çalar ----
  {
    id: 'deserter',
    title: 'Kömürlükteki asker',
    text: 'Kömürlükte, üniforması yırtık, on dokuz yaşında bir er saklanıyor. Elinde tüfeği, gözleri kan çanağı. "Cepheye geri dönmem" diyor, "dönersem ölürüm."',
    deck: true,
    minDay: 9,
    choices: [
      { label: 'Sakla, sivil giysi ver', requires: { food: 1 }, effect: { stock: { food: -1 }, likes: ['doctor', 'student', 'journalist'], dislikes: ['veteran'], memory: { eventId: 'deserterLeaves', inDays: 3 }, text: 'Babanızdan kalma bir kazakla pantolon buldunuz. Er üniformasını sobada yaktı.' } },
      { label: 'Devriyeye teslim et', effect: { rep: { military: 1 }, morale: -3, likes: ['veteran'], dislikes: ['doctor', 'student', 'journalist'], text: 'Askerler onu kollarından tutup götürdü. Giderken size bakmadı bile.' } },
      { label: 'Bir ekmek ver, yoluna gitsin', requires: { food: 1 }, effect: { stock: { food: -1 }, text: 'Ekmeği koynuna sokup karanlıkta kayboldu.' } },
    ],
  },
  {
    id: 'deserterLeaves',
    title: 'Erin vedası',
    text: 'Üç gündür kömürlükte yatan er gece yarısı sizi uyandırdı: nehrin öbür yakasına geçen bir kayıkçı bulmuş. Tüfeğini masaya bıraktı: "Bana artık lazım değil."',
    choices: [
      { label: 'Tüfeği sakla', effect: { weapons: 1, likes: ['veteran', 'athlete'], dislikes: ['retiree'], text: 'Tüfeği yağlı bir beze sarıp döşemenin altına koydunuz.' } },
      { label: 'Tüfeği nehre at, iz kalmasın', effect: { morale: 2, rep: { military: 1 }, likes: ['retiree', 'doctor'], text: 'Sabaha karşı köprüden aşağı bir şıpırtı. Artık ortada ne asker var ne tüfek.' } },
    ],
  },
  {
    id: 'midwife',
    title: 'Gece yarısı doğum',
    text: 'Komşu sığınaktan bir genç soluk soluğa geldi: "Yengemin sancısı başladı, ebe yok, hastaneye yol kapalı." Gözleri {adın} üstünde.',
    deck: true,
    minDay: 5,
    needsNeighbor: (s) => s.neighbors.find((n) => n.alive && n.attitude > -2),
    needsPerson: (s) => okPeople(s).find((p) => p.skills.care >= 2 && p.injury < 2),
    choices: [
      {
        label: '{ad} gitsin',
        gamble: {
          p: 0.7,
          win: { neighborAttitude: 2, rep: { neighbors: 1 }, morale: 4, person: { tired: true, morale: 10, xp: ['care', 2] }, likes: ['doctor', 'retiree', 'cook'], memory: { eventId: 'babyNamed', inDays: 7 }, text: 'Sabaha karşı bir bebek ağladı. {ad} döndüğünde ellerini yıkamadan oturdu ve gülümsedi.' },
          lose: { neighborAttitude: 1, person: { tired: true, morale: -12 }, morale: -2, text: 'Anne kurtuldu ama bebek nefes almadı. {ad} döndüğünde kimseyle konuşmadı.' },
        },
      },
      { label: 'Gece sokağa çıkmak delilik', effect: { neighborAttitude: -1, person: { morale: -6 }, dislikes: ['doctor'], text: 'Genç bir şey demeden döndü. Sabaha kadar uzaktan bir kadın sesi geldi.' } },
    ],
  },
  {
    id: 'babyNamed',
    title: 'Bebeğe ad kondu',
    text: 'Komşu sığınaktan bir tepsi geldi. Üstünde bir not: "Kızımıza, onu dünyaya getirenin adını verdik."',
    choices: [{ label: 'Tepsiyi al', effect: { stock: { food: 2, parts: 2 }, neighborAttitude: 1, morale: 5, text: 'Tepside kuru üzüm, bir avuç çivi ve el örgüsü bir patik vardı. Patiği duvara astınız.' } }],
  },
  {
    id: 'generator',
    title: 'Komşunun jeneratörü',
    text: 'Komşu sığınağın jeneratörü sustu; içeride ilaç soğutması gereken bir şeker hastası var. "{ad} bakabilir mi?" diye soruyorlar.',
    deck: true,
    minDay: 4,
    needsNeighbor: (s) => s.neighbors.find((n) => n.alive && n.attitude > -2),
    needsPerson: (s) => okPeople(s).find((p) => p.skills.craft >= 2 && p.injury < 2),
    choices: [
      { label: '{ad} tamir etsin (2 parça)', requires: { parts: 2 }, effect: { stock: { parts: -2, food: 3 }, neighborAttitude: 2, person: { tired: true, xp: ['craft', 2], morale: 5 }, likes: ['mechanic', 'engineer'], text: 'Bütün gün yağa bulandı. Akşam jeneratör öksürdü, sonra düzenli bir homurtuyla çalıştı. Dönerken elinde üç kavanoz turşu vardı.' } },
      { label: 'Parçalar bize lazım', effect: { neighborAttitude: -1, text: 'Habercinin yüzü düştü. "Anlıyoruz" dedi, anlamadığı belliydi.' } },
    ],
  },
  {
    id: 'postman',
    title: '{ad} için mektup',
    text: 'Postacı Rıza Efendi bisikletini merdivene dayadı. Kuşatmanın başından beri dağıtamadığı mektupları hâlâ çantasında taşıyor. Biri {ad} için.',
    deck: true,
    weight: 0.8,
    minDay: 3,
    needsPerson: (s, r) => pickBy(okPeople(s), r),
    choices: [
      { label: 'Postacıya bir ekmek ver', requires: { food: 1 }, effect: { stock: { food: -1 }, rep: { neighbors: 1 }, person: { morale: 12 }, morale: 2, likes: ['retiree', 'cook'], text: 'Rıza Efendi ekmeği öptü, alnına koydu. Mektup savaştan önce yazılmıştı; {ad} onu üç kez okudu.' } },
      { label: 'Teşekkür et, uğurla', effect: { person: { morale: 8 }, text: 'Zarfın kenarı ıslanmış, mürekkep dağılmıştı. {ad} okunabilen satırları ezberledi.' } },
    ],
  },
  {
    id: 'sniperAlley',
    title: 'Çeşme yolunda nişancı',
    text: 'Mahalle çeşmesine giden sokağı bir keskin nişancı tutuyor. Sabah bir kadın bidonuyla ortada kaldı; kimse yanına gidemedi.',
    deck: true,
    minDay: 5,
    choices: [
      { label: 'Gece, karanlıkta geç', gamble: { p: 0.75, win: { stock: { water: 4 }, text: 'Duvar diplerinden sürünerek gidip geldiniz. Dört bidon, tek bir kurşun sesi bile yok.' }, lose: { stock: { water: 1 }, woundRandom: true, text: 'Dönüşte bir kurşun bidonu deldi, bir diğeri kolu sıyırdı.' } } },
      { label: 'Mahalleyle çarşaf perdesi ger (2 parça)', requires: { parts: 2 }, effect: { stock: { parts: -2, water: 3 }, rep: { neighbors: 1 }, homeNoise: 1, likes: ['engineer', 'student'], text: 'Balkonlar arasına teller, tellere çarşaflar. Nişancı artık kimin geçtiğini göremiyor; kuyruğun başında size yer açtılar.' } },
      { label: 'Bugün suya çıkılmaz', effect: { morale: -1, text: 'Akşam, çeşmenin başındaki bidon hâlâ oradaydı.' } },
    ],
  },
  {
    id: 'basementSchool',
    title: 'Bodrumda okul',
    text: 'Mahallenin çocukları aylardır okula gitmiyor. {ad} "Günde iki saat, alfabe ve hesap" diye öneriyor. Ama kalabalık ses yapar.',
    deck: true,
    minDay: 4,
    needsPerson: (s) => okPeople(s).find((p) => p.id === 'retiree' && p.injury < 2) ?? okPeople(s).find((p) => p.id === 'student' && p.injury < 2),
    choices: [
      { label: 'Ders başlasın', effect: { rep: { neighbors: 1 }, homeNoise: 1, morale: 3, person: { morale: 10 }, likes: ['retiree', 'student', 'doctor'], dislikes: ['veteran'], memory: { eventId: 'childrenGift', inDays: 6 }, text: 'İlk gün yedi çocuk geldi. Duvara tebeşirle "KUŞATMA" yerine "KAR" yazmayı öğrendiler.' } },
      { label: 'Kalabalık tehlikeli', effect: { person: { morale: -6 }, likes: ['veteran'], text: '{ad} kitaplarını yeniden çantasına koydu.' } },
    ],
  },
  {
    id: 'childrenGift',
    title: 'Çocukların hediyesi',
    text: 'Derse gelen çocuklar kapıda sıraya girdi. Ellerinde resimler: bodrum, soba, ve hepinizin çöp adam hâli.',
    choices: [{ label: 'Resimleri duvara as', effect: { stock: { food: 2 }, morale: 6, rep: { neighbors: 1 }, text: 'Resimlerin arasından bir torba ceviz çıktı. "Annem gönderdi" dedi en küçükleri.' } }],
  },
  {
    id: 'lastFlour',
    title: 'Çuvalın dibindeki un',
    text: '{ad} kilerin arkasında unutulmuş bir çuval buldu: dibinde biraz un, biraz da kurumuş maya. "Bir sobam olsa ekmek yaparım" diyor.',
    deck: true,
    condition: (s) => hasStructure(s, 'stove'),
    needsPerson: (s) => okPeople(s).find((p) => p.id === 'cook' && p.injury < 2),
    choices: [
      { label: 'Pişir (1 yakıt)', requires: { fuel: 1 }, effect: { stock: { fuel: -1, food: 3 }, morale: 4, person: { morale: 6 }, text: 'Bodruma taze ekmek kokusu yayıldı. Bir an kimse savaşı hatırlamadı.' } },
      { label: 'Pişir, yarısı komşulara (1 yakıt)', requires: { fuel: 1 }, effect: { stock: { fuel: -1, food: 1 }, rep: { neighbors: 2 }, morale: 3, likes: ['doctor', 'retiree'], dislikes: ['merchant'], text: 'Somunların yarısı bir sepetle merdivenden yukarı çıktı. Akşam kapıya bir kavanoz pekmez bırakılmıştı.' } },
      { label: 'Yakıt sobaya lazım, unu sakla', effect: { person: { morale: -3 }, text: '{ad} unu bir kavanoza doldurup rafın en üstüne koydu. "Bir gün" dedi.' } },
    ],
  },
  {
    id: 'oldComrade',
    title: '{adın} eski silah arkadaşı',
    text: 'Kontrol noktasındaki yüzbaşının, {adın} yıllar önce aynı koğuşta yattığı adam olduğu öğrenildi.',
    deck: true,
    minDay: 6,
    needsPerson: (s) => okPeople(s).find((p) => p.id === 'veteran' && p.injury < 2),
    choices: [
      { label: 'Ziyaret etsin', gamble: { p: 0.7, win: { rep: { military: 2 }, stock: { meds: 1 }, person: { morale: 8 }, text: 'Yüzbaşı onu kucakladı, çay ısmarladı. Dönüşte cebinde bir kutu antibiyotik vardı.' }, lose: { rep: { military: -1 }, person: { morale: -8 }, text: 'Yüzbaşı onu tanımazdan geldi. Nöbetçiler kapıdan bile sokmadı.' } } },
      { label: 'Eski defterleri açma', effect: { person: { morale: -2 }, text: '{ad} bir şey demedi, sadece bir süre pencereden kontrol noktasına baktı.' } },
    ],
  },
  {
    id: 'tapes',
    title: '{adın} kasetleri',
    text: '{ad} haftalardır bodrumdakileri, komşuları, kuyruktakileri kayda alıyor. Yabancı bir radyo kasetleri şehirden kaçırabileceğini söylüyor.',
    deck: true,
    minDay: 8,
    needsPerson: (s) => okPeople(s).find((p) => p.id === 'journalist'),
    choices: [
      { label: 'Kasetleri gönder', effect: { rep: { military: -1 }, morale: 3, person: { morale: 12 }, likes: ['journalist', 'student', 'doctor'], dislikes: ['veteran'], memory: { eventId: 'heardAbroad', inDays: 5 }, text: 'Kasetler bir ekmek torbasının dibinde, bir kadın gazetecinin çantasında yola çıktı.' } },
      { label: 'Şimdi değil, saklasın', effect: { person: { morale: -6 }, text: '{ad} kasetleri bir kurabiye kutusuna koyup yatağının altına itti.' } },
    ],
  },
  {
    id: 'heardAbroad',
    title: 'Dünya duydu',
    text: 'Telsizde, yabancı bir istasyonda, bodrumdakilerin sesleri çalındı. Ertesi sabah bir yardım kuruluşu kapınıza adınızla geldi.',
    choices: [{ label: 'Koliyi al', effect: { stock: { meds: 2, food: 2 }, morale: 5, text: 'Kolide ilaç, kuru gıda ve elle yazılmış bir kart: "Yalnız değilsiniz."' } }],
  },
  {
    id: 'ceasefireRumor',
    title: 'Ateşkes söylentisi',
    text: 'Su kuyruğunda herkes aynı şeyi fısıldıyor: "Yarın ateşkes imzalanıyor." Kimin söylediğini bilen yok.',
    deck: true,
    minDay: 19,
    choices: [
      { label: 'Kutlayalım: tam bir sofra (3 yiyecek)', requires: { food: 3 }, effect: { stock: { food: -3 }, morale: 8, likes: ['cook', 'student'], memory: { eventId: 'rumorFalse', inDays: 1 }, text: 'Son konserveler açıldı, birinin sakladığı kolonya elden ele dolaştı.' } },
      { label: 'İnanma, işine bak', effect: { morale: -2, likes: ['veteran'], text: 'Kimse bir şey demedi ama herkes kulağını telsize verdi.' } },
    ],
  },
  {
    id: 'rumorFalse',
    title: 'Söylenti boş çıktı',
    text: 'Sabah yine top sesleriyle başladı. Ateşkes imzalanmamıştı.',
    choices: [{ label: 'Masayı topla', effect: { morale: -4, text: 'Yine de dün gece güldünüz. Bunu kimse sizden alamaz.' } }],
  },
  {
    id: 'thaw',
    title: 'Karlar eriyor',
    text: 'Havalar ısındı, karlar eriyor. Erime suyu merdivenden bodruma süzülüyor; raflar ıslanmaya başladı.',
    deck: true,
    minDay: 23,
    choices: [
      { label: 'Rafları yükselt (2 parça)', requires: { parts: 2 }, effect: { stock: { parts: -2 }, text: 'Tuğlaların üstüne kalaslar. Erzak kuru kaldı.' } },
      { label: 'Kovalarla boşalt', effect: { morale: -2, sickChance: 0.15, text: 'Sabaha kadar kova taşıdınız. Ayaklar ıslak, burunlar akıyor.' } },
      { label: 'Kendiliğinden çekilir', gamble: { p: 0.5, win: { text: 'Su eşikte durdu, içeri girmedi.' }, lose: { stock: { food: -2, meds: -1 }, text: 'Sabah alt raftaki un çuvalı hamura dönmüştü.' } } },
    ],
  },
  // Takvimin büyük olayları (telsiz önceden duyurur).
  {
    id: 'firstSnow',
    title: 'İlk kar',
    text: 'Gece boyunca kar yağdı. Sokaklar beyaz, bodrumun duvarları buz gibi. Kış başladı.',
    choices: [
      { label: 'Sobayı hazırla', effect: { text: 'Bundan sonra soba gündüz gece yanacak; yakıt eskisinin üç katı gidecek.' } },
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
