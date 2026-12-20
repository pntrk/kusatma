// Kişisel sözler: her karakterin şehirde bir derdi var ve bu dert belli bir mekâna bağlı.
// Sabah biri derdini açar; söz verilirse o kişi süresi içinde o mekâna gece gitmelidir (sağ salim
// dönmesi yeter). Tutulan söz kalıcı bir ödül getirir, tutulmayan söz moral ve güven götürür.
// Hikâye, stratejiyle aynı kararın içindedir: tehlikeli mekân, zamanlama ve ekip seçimi.
import type { EventDef } from './events';
import type { GameState, LocationId, PersonId } from './types';

export interface ArcDef {
  person: PersonId;
  location: LocationId;
  /** Sözün süresi (gece). */
  nights: number;
  title: string;
  text: string;
  promise: string;
  decline: string;
  declineText: string;
  promiseText: string;
  /** Gece sahnesinde, aranan bulunduğunda. */
  found: string;
  doneTitle: string;
  doneText: string;
  done: EventDef['choices'][number]['effect'];
  failTitle: string;
  failText: string;
  /** Kısa adı: arayüzde "Elif'in annesi" gibi. */
  short: string;
}

export const ARCS: Record<PersonId, ArcDef> = {
  doctor: {
    person: 'doctor',
    location: 'hospital',
    nights: 6,
    short: 'annesi',
    title: '{ad} annesini arıyor',
    text: 'Telsizde Devlet hastanesindeki hastaların listesi okundu. {ad} bir adı duyunca bardağı elinden düşürdü: annesi. "Hastane askerlerin elinde, biliyorum. Ama bir kez bakmam lazım. Bir kez."',
    promise: 'Söz ver: 6 gece içinde {ad} hastaneye gidecek',
    promiseText: '{ad} başını salladı. O gece ilk kez erken uyudu.',
    decline: 'Şimdi olmaz, çok tehlikeli',
    declineText: '{ad} bir şey demedi. Listeyi yazdığı kâğıdı katlayıp cebine koydu.',
    found: '{ad} koğuşların arasında annesini buldu.',
    doneTitle: '{ad} annesini buldu',
    doneText: 'Annesi bir koğuşta, bir askerin battaniyesine sarılı yatıyordu. Çok konuşamadılar. Annesi kızının elini avucuna aldı, sonra yastığın altından bir bez çanta çıkardı: hemşirelerin ona sakladığı ilaçlar.',
    done: { stock: { meds: 4 }, morale: 3, person: { morale: 30, xp: ['care', 4] }, text: 'Çantada dört kutu ilaç vardı. {ad} bütün gece annesinin sesini anlattı.' },
    failTitle: '{ad} hastaneye gidemedi',
    failText: 'Liste ertesi hafta yeniden okunduğunda o ad yoktu. {ad} bütün gün kimseyle konuşmadı.',
  },
  mechanic: {
    person: 'mechanic',
    location: 'factory',
    nights: 6,
    short: 'babasının aletleri',
    title: '{adın} babasının aletleri',
    text: '{ad} babasının otuz yıl bakım şefi olduğu tekstil fabrikasını anlatıyor. "Dolabında bir alet çantası vardı, adını kazımıştı. Şimdi kimin elinde, bilmiyorum. Belki hâlâ orada."',
    promise: 'Söz ver: 6 gece içinde {ad} fabrikaya gidecek',
    promiseText: '{ad} anahtarını parmağında çevirdi. "Dolabın şifresi doğum günüm."',
    decline: 'Fabrika şimdi değil',
    declineText: '{ad} omuz silkti ama o akşam hiçbir şeyi tamir etmedi.',
    found: '{ad} babasının dolabını açtı; çanta oradaydı.',
    doneTitle: '{ad} babasının çantasını getirdi',
    doneText: 'Pas tutmuş bir metal çanta. Kapağında kazınmış bir ad. {ad} içindekileri tek tek masaya dizdi, her birinin ne işe yaradığını anlattı.',
    done: { tools: 1, stock: { parts: 3 }, person: { morale: 25, xp: ['craft', 4] }, text: 'Bir levye, tam takım anahtar ve bir kutu vida. Atölye artık başka.' },
    failTitle: 'Fabrika yağmalandı',
    failText: 'Fabrikanın bakım katı bir gece yandı, dumanı buradan görüldü. {ad} pencereden uzun süre baktı.',
  },
  cook: {
    person: 'cook',
    location: 'bakery',
    nights: 6,
    short: 'ekşi mayası',
    title: '{adın} mayası',
    text: '{ad} gençliğinde çıraklık yaptığı fırının bodrumunu anlatıyor. "Ustamın kırk yıllık ekşi mayası oradaydı. Kurumadıysa, unla suyla yeniden canlanır. Ekmek, gerçek ekmek."',
    promise: 'Söz ver: 6 gece içinde {ad} fırına gidecek',
    promiseText: '{ad} gülümsedi: "Bir kavanoz, bir de bez lazım. Gerisini bana bırakın."',
    decline: 'Ekmek bekleyebilir',
    declineText: '{ad} "Haklısın" dedi. Ama sesi öyle demiyordu.',
    found: '{ad} fırının bodrumunda mayanın kavanozunu buldu, kapağı hâlâ sıkıydı.',
    doneTitle: 'Bodrumda ekmek kokusu',
    doneText: 'Maya iki günde kabardı. {ad} sobanın üstünde, bir tencerenin içinde ilk somunu pişirdi. Koku bütün merdiven boşluğuna yayıldı; üst kattan biri kapıyı çalıp ne olduğunu sordu.',
    done: { stock: { food: 5 }, morale: 6, person: { morale: 20 }, likes: ['retiree', 'student'], text: 'Herkes bir dilim aldı. Kimse konuşmadı, gerek yoktu.' },
    failTitle: 'Fırın çöktü',
    failText: 'Fırının bulunduğu sokağa bir top mermisi düştü. {ad} o gün yemekleri her zamankinden tuzsuz yaptı.',
  },
  veteran: {
    person: 'veteran',
    location: 'checkpoint',
    nights: 7,
    short: 'mektubu',
    title: '{ad} bir mektup taşıyor',
    text: 'Eski bölük arkadaşının oğlu kontrol noktasında er olarak nöbet tutuyor. Babası ölmeden önce {ad} için bir mektup bırakmış: "Oğluma ver." {ad} mektubu göğüs cebinde taşıyor. "Kontrol noktası şehrin en tehlikeli yeri. Ama söz sözdür."',
    promise: 'Söz ver: 7 gece içinde {ad} kontrol noktasına gidecek',
    promiseText: '{ad} mektubu cebine geri koydu ve düğmeyi kapattı.',
    decline: 'O mektup bekler',
    declineText: '{ad} "Bekler" dedi. "Ölüler aceleci değildir."',
    found: '{ad} nöbetçi kulübesinde genç eri buldu ve mektubu eline verdi.',
    doneTitle: 'Mektup yerine ulaştı',
    doneText: 'Genç er mektubu okurken ağladı, sonra {adın} elini sıktı. Ertesi gece kontrol noktasından bir paket geldi; üstünde "Babamın arkadaşına" yazıyordu.',
    done: { weapons: 1, rep: { military: 2 }, person: { morale: 25 }, text: 'Pakette bir tabanca ve iki şarjör vardı. Kontrol noktası sizi artık tanıyor.' },
    failTitle: 'Mektup ulaşmadı',
    failText: 'Kontrol noktasındaki birlik başka cepheye kaydırıldı. {ad} mektubu sobaya atmadı; ama bir daha da çıkarmadı.',
  },
  engineer: {
    person: 'engineer',
    location: 'railyard',
    nights: 6,
    short: 'kardeşinin defteri',
    title: '{ad} kardeşini arıyor',
    text: '{adın} kardeşi tren garında makasçıydı; kuşatmanın ilk günü haber alınamadı. "Her vardiyayı bir deftere yazardı. Defteri bulursam, son gün nereye gittiğini bilirim."',
    promise: 'Söz ver: 6 gece içinde {ad} gara gidecek',
    promiseText: '{ad} garın krokisini çizmeye başladı, bütün gece.',
    decline: 'Gar çetenin elinde, olmaz',
    declineText: '{ad} krokiyi yarım bıraktı ve kâğıdı katladı.',
    found: '{ad} makas kulübesinde kardeşinin defterini buldu.',
    doneTitle: 'Makasçının defteri',
    doneText: 'Son sayfada kardeşinin el yazısı: "Bugün son tren. Yolcuları güneye götürüyoruz." {ad} defteri göğsüne bastırdı. Kardeşi yaşıyor olabilir. Kulübede bir de unutulmuş yakıt bidonları vardı.',
    done: { stock: { fuel: 5, parts: 2 }, morale: 2, person: { morale: 30 }, text: 'Yakıt bidonları da geldi. Ama asıl getirilen umuttu.' },
    failTitle: 'Gar yandı',
    failText: 'Çete garın kulübelerini ateşe verdi. {ad} krokiyi yırtmadı, sadece katladı ve bir daha açmadı.',
  },
  merchant: {
    person: 'merchant',
    location: 'hardware',
    nights: 5,
    short: 'dükkânındaki zula',
    title: '{adın} zulası',
    text: '{adın} dükkânı Hırdavatçının bitişiğinde. "Arka duvarda sahte bir pano var, arkasında zula. Kimse bilmez. Bilen bir ben, bir de rahmetli babam."',
    promise: 'Söz ver: 5 gece içinde {ad} çarşıya gidecek',
    promiseText: '{ad} ellerini ovuşturdu: "Yarısı sizin. Esnaf sözü."',
    decline: 'Zula kaçmaz',
    declineText: '{ad} "Kaçmaz ama bulan olur" diye söylendi.',
    found: '{ad} sahte panoyu söktü; zula yerindeydi.',
    doneTitle: 'Esnaf sözü',
    doneText: 'Zulada konserveler, bir kutu ilaç ve vida kavanozları vardı. {ad} hepsini masaya döktü, sonra bir kısmını ayırdı: "Bu da Hilal apartmanına. Babam öyle yapardı."',
    done: { stock: { food: 4, meds: 1, parts: 3 }, rep: { neighbors: 1 }, person: { morale: 20 }, likes: ['doctor', 'retiree'], text: 'Mahallede {adın} adı ilk kez iyi anıldı.' },
    failTitle: 'Zula bulundu',
    failText: 'Çarşıdan dönen biri {adın} dükkânının duvarının yıkıldığını söyledi. {ad} gülmeye çalıştı, olmadı.',
  },
  athlete: {
    person: 'athlete',
    location: 'gasStation',
    nights: 5,
    short: 'antrenörü',
    title: '{adın} antrenörü',
    text: '{adın} çocukluktan beri antrenörü olan adam, benzinliğin üstündeki dairede tek başına yaşıyor. Yaşlı, şeker hastası. "Bana koşmayı o öğretti. Şimdi merdiven bile inemez."',
    promise: 'Söz ver: 5 gece içinde {ad} benzinliğe gidecek',
    promiseText: '{ad} ayakkabılarını bağladı, çözdü, yeniden bağladı.',
    decline: 'Kendimize zor yetiyoruz',
    declineText: '{ad} o gece merdivenleri yüz kez inip çıktı.',
    found: '{ad} benzinliğin üstündeki dairede antrenörüne ulaştı.',
    doneTitle: 'Eski antrenör',
    doneText: 'Yaşlı adam kapıdaki genci önce tanımadı, sonra güldü: "Hâlâ sol ayağını içe basıyorsun." Gitmek istemedi; ama benzinliğin deposunda sakladığı bidonları gösterdi: "Benim işime yaramaz artık."',
    done: { stock: { fuel: 4 }, person: { morale: 25, xp: ['fight', 3] }, text: 'Bidonlar sırtta geldi. {ad} dönüşte hiç durmadan koştu.' },
    failTitle: 'Penceredeki ışık',
    failText: 'Benzinliğin üstündeki dairenin penceresinde mum yanardı her gece. Bir gece yanmadı. {ad} ertesi sabah koşmadı.',
  },
  journalist: {
    person: 'journalist',
    location: 'apartment',
    nights: 5,
    short: 'defterleri',
    title: '{adın} defterleri',
    text: '{adın} evi yıkık apartmanın dördüncü katında. "Kaynaklarımın notları, kontrol noktalarının vardiya saatleri, depoların yerleri… Hepsi o defterlerde. Bulursam şehri yeniden görürüz."',
    promise: 'Söz ver: 5 gece içinde {ad} apartmana gidecek',
    promiseText: '{ad} kalemini kulağının arkasına sıkıştırdı. "Dördüncü kat, soldaki kapı."',
    decline: 'Bina her an çökebilir',
    declineText: '{ad} "Haber bekler" dedi, inanmadan.',
    found: '{ad} çöken dairesinin enkazından defterlerini çıkardı.',
    doneTitle: 'Şehrin haritası',
    doneText: 'Islanmış, köşeleri yanmış üç defter. {ad} bütün gece sayfaları sobanın başında kuruttu, sonra duvara bir harita çizdi: hangi depoda ne var, hangi kapıyı kim tutuyor.',
    done: { revealAll: true, morale: 2, person: { morale: 25, xp: ['scav', 3] }, text: 'Bütün mekânların stokları haritada. Bir süre için şehir sizin için karanlık değil.' },
    failTitle: 'Apartman çöktü',
    failText: 'Yıkık apartmanın kalan katları bir gece gürültüyle çöktü. {ad} "Bir kopyası kafamda" dedi. Yoktu.',
  },
  student: {
    person: 'student',
    location: 'elderly',
    nights: 6,
    short: 'babaannesi',
    title: '{adın} babaannesi',
    text: '{adın} babaannesi huzurevinde. Kuşatmadan beri haber yok. "Bana her bayram aynı mendili verirdi, içine para sarardı. Sadece iyi olduğunu bilmek istiyorum."',
    promise: 'Söz ver: 6 gece içinde {ad} huzurevine gidecek',
    promiseText: '{ad} mendilini çıkarıp katladı, açtı, yeniden katladı.',
    decline: 'Huzurevi bizi istemez',
    declineText: '{ad} o gece battaniyesinin altında sessizce ağladı.',
    found: '{ad} huzurevinin koridorunda babaannesine sarıldı.',
    doneTitle: 'Babaanne',
    doneText: 'Babaannesi onu sesinden tanıdı. Huzurevinin bakıcıları gece yarısı gelen gençlere kızmadı; bir torba erzak bile verdiler. "Mahalle mahalleye bakar" dedi müdire.',
    done: { stock: { food: 2, meds: 1 }, rep: { neighbors: 2 }, person: { morale: 30 }, likes: ['retiree', 'cook'], text: '{ad} döndüğünde cebinde yeni bir mendil vardı.' },
    failTitle: 'Huzurevinden haber',
    failText: 'Huzurevinden gelen biri yaşlıların bir kısmının tahliye edildiğini söyledi. Nereye, bilen yok. {ad} mendilini sıkıca tuttu.',
  },
  retiree: {
    person: 'retiree',
    location: 'school',
    nights: 6,
    short: 'yoklama defteri',
    title: '{adın} yoklama defteri',
    text: '{ad} kırk yıl öğretmenlik yaptığı ilkokulu anlatıyor. "Son sınıfımın yoklama defteri öğretmenler odasında kaldı. Otuz iki isim. Biri onların adını bilmeli, hangisi sağ, hangisi değil."',
    promise: 'Söz ver: 6 gece içinde {ad} okula gidecek',
    promiseText: '{ad} gözlüğünü sildi. "Teşekkür ederim, evladım."',
    decline: 'Defter yük olur',
    declineText: '{ad} başını salladı ve konuyu değiştirdi.',
    found: '{ad} öğretmenler odasında yoklama defterini buldu.',
    doneTitle: 'Otuz iki isim',
    doneText: '{ad} defteri açtı ve isimleri tek tek, yüksek sesle okudu. Her ismin yanına bir şey anlattı: kim yaramazdı, kim şiir yazardı. Bodrumda kimse uyumadı.',
    done: { morale: 7, person: { morale: 20 }, likes: ['student', 'journalist', 'doctor'], text: 'O gece herkes biraz daha insan hissetti.' },
    failTitle: 'Okul yandı',
    failText: 'İlkokul bir gece yandı. {ad} sabah pencereden dumanı izledi ve "Otuz iki" dedi, başka hiçbir şey demedi.',
  },
};

const ok = (s: GameState, id: PersonId) => s.people.find((p) => p.id === id && p.status === 'ok' && p.injury < 2);

/** Aktif bir söz yokken, kişi ayaktaysa ve sözü tutmaya vakit varsa derdini açar. */
function canOpen(s: GameState, a: ArcDef): boolean {
  return !(s.vows ?? []).length && s.day + a.nights <= 29 && !!ok(s, a.person);
}

/** Her karakter için üç olay: dert (destede), tutulan söz ve tutulmayan söz (anılar). */
export const ARC_EVENTS: EventDef[] = Object.values(ARCS).flatMap((a): EventDef[] => [
  {
    id: `arc_${a.person}`,
    title: a.title,
    text: a.text,
    deck: true,
    weight: 6,
    minDay: 3,
    condition: (s) => canOpen(s, a),
    needsPerson: (s) => ok(s, a.person),
    choices: [
      { label: a.promise, effect: { vow: { location: a.location, nights: a.nights }, person: { morale: 6 }, text: a.promiseText } },
      { label: a.decline, effect: { person: { morale: -10 }, text: a.declineText } },
    ],
  },
  {
    id: `arc_${a.person}_done`,
    title: a.doneTitle,
    text: a.doneText,
    choices: [{ label: 'Devam', effect: a.done! }],
  },
  {
    id: `arc_${a.person}_fail`,
    title: a.failTitle,
    text: a.failText,
    choices: [{ label: 'Devam', effect: { morale: -3, person: { morale: -22 }, text: 'Söz tutulmadı. Bunu kimse yüksek sesle söylemedi.' } }],
  },
]);

/** Sözün kalan gecesi (bu gece dahil). */
export function vowNightsLeft(s: GameState, v: NonNullable<GameState['vows']>[number]): number {
  return Math.max(0, v.dueDay - s.day + 1);
}
