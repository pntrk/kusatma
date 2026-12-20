// Gece sinematiğinin sesi: karakterlerin kendi ağızlarından replikler, mekânların atmosferi,
// sessiz gecelerde soba başı konuşmaları ve kaybedilenlerin anılması. Saf işlevler; test edilebilir.
import { PEOPLE, bondKey, phaseOf } from '../rules/content';
import type { GameState, LocationId, Person, PersonId } from '../rules/types';

export interface Line {
  who: PersonId;
  text: string;
}

interface Voice {
  /** Çıkmadan önce, kapının önünde (çıkan kişi). */
  depart: string[];
  /** Evde kalanın uğurlaması. */
  farewell: string[];
  /** İçeride, fısıltıyla (çıkan kişi). */
  inside: string[];
  /** Sorunsuz dönüş. */
  relief: string[];
  /** Evde kalanın dönenleri karşılaması. */
  welcome: string[];
  /** Yaralı dönüş ya da savunmada yaralanınca. */
  hurt: string[];
  /** Biri geri dönmediğinde (evde kalan). */
  mourn: string[];
  /** Baskında kapının önünde. */
  defend: string[];
  /** Sessiz gecede soba başında (kendinden, anılarından). */
  quiet: string[];
  /** Savunmasızdan alınan getirilince (vicdan). */
  guilt: string[];
}

export const VOICES: Record<PersonId, Voice> = {
  doctor: {
    depart: ['Sargı bezi bende. Kimse kahramanlık yapmasın.', 'Bir saat. Bir saat içinde dönmezsek beklemeyin.'],
    farewell: ['Kanaması olan olursa önce bastır, sonra koş. Sırası önemli.', 'Dikkat edin. Burada ameliyat yapacak alet yok.'],
    inside: ['Şşt… Raflara bak, son kullanma tarihine değil.', 'Antibiyotik görürsen hepsini al. Gerisi sonra.'],
    relief: ['Kimse kanamıyor. Bu gece için yeter.', 'Oturun. Önce ellerinizi görmem lazım, sonra çantaları.'],
    welcome: ['Gelin. Önce yaralar, sonra hikâyeler.', 'Herkes yürüyerek girdi. Güzel. Çok güzel.'],
    hurt: ['Kıpırdama. Bastırıyorum… bastırıyorum.', 'Derin değil. Değil, dedim. Bana bak.'],
    mourn: ['Elimden gelen bir şey yoktu. Bunu bilmek bile yetmiyor.', 'Saatini yazdım. Biri bir gün soracak.'],
    defend: ['Yaralıları arkaya alın! Ben buradayım.', 'Kimse kapıya yaslanmasın, kurşun tahtayı deler.'],
    quiet: ['Fakültede hocamız derdi ki: "İyileştiremediğin hastanın elini tut." O zaman anlamamıştım.', 'Annemi en son telefonda duydum. Hat kesildi, "yarın ararım" dedim.'],
    guilt: ['Bunlar o yaşlıların ilacıydı. Biliyorum. Biliyorum.', 'Ben iyileştirmek için okudum. Bu ne şimdi?'],
  },
  mechanic: {
    depart: ['Tornavida, tel, bant. Gerisi oradaki ne çıkarsa.', 'Menteşeler yağlı mı? Yağlı. Gidelim.'],
    farewell: ['Üç vuruşu duymadan kapıyı açmam. Unutmayın.', 'Bir şey kırılırsa bırak, ben yaparım. Sen kırılma.'],
    inside: ['Şu kabloya bak… bakır. Sar sar, ağır ama değer.', 'Sessiz… Paslı vida çığlık atar, yavaş çevir.'],
    relief: ['Çanta ağır. İyi ağır.', 'Bu parçalarla jeneratörü bir hafta daha döndürürüm.'],
    welcome: ['Üç vuruş, saydım. Hoş geldiniz.', 'Sürgüyü ben çekerim, siz oturun.'],
    hurt: ['Bir şey yok, metal sıyırdı. Bant ver, bant.', 'Anahtar elimden kaydı… önemli değil.'],
    mourn: ['Tamir edemediğim tek şey bu.', 'Aletlerini ben saklayacağım. Kimse dokunmasın.'],
    defend: ['Sürgü dayanır, menteşe dayanmaz. Menteşeye yüklenin!', 'Kapının arkasına masayı çekin, çabuk!'],
    quiet: ['Babamın dükkânında ilk tamir ettiğim şey bir radyoydu. Çalınca ağladım.', 'Bu soba üç kez söndü, üç kez yaktım. Dördüncüsü de olur.'],
    guilt: ['Tamir edilecek bir şey değil bu. Biliyorum.', 'Gözümün önünden gitmiyor o kapı.'],
  },
  cook: {
    depart: ['Un, tuz, ne bulursam. Bir de kibrit.', 'Aç dönmek yok. Boş dönmek de yok.'],
    farewell: ['Çorbanız ocakta, ılık tutarım. Erken gelin.', 'Allah\'a emanet. Bir de kendinize.'],
    inside: ['Şu kavanoz… turşu! Bunu kimse düşünmez, ben düşünürüm.', 'Dolabın arkası… insanlar hep arkaya saklar.'],
    relief: ['Gelin, gelin, otur şuraya. Ellerin buz gibi.', 'Bununla üç gün pişirirsem kimse aç yatmaz.'],
    welcome: ['Çorba ılık duruyor. Kaşıkları aldım bile.', 'Gelin yavrum, gelin. Üşüdünüz mü?'],
    hurt: ['Ah! Önemli değil… sadece yürüyemiyorum biraz.', 'Kolumu tutma, çantayı tut.'],
    mourn: ['Tabağını yine koydum. Elim alışmış.', 'Onun sevdiği yemeği yapacaktım. Malzeme bulmuştum.'],
    defend: ['Kaynar su hazır! Kim gelirse gelsin.', 'Çocukları arkaya! Ben buradayım.'],
    quiet: ['Annemin tarifinde hep "bir tutam" yazardı. Bir tutam neydi, hiç sormadım.', 'Barıştan sonra bir lokanta açacağım. Adını sizin adınızla koyacağım.'],
    guilt: ['Bu tencereden yemek yiyebilecek miyiz, bilmiyorum.', 'Annem görse… görmesin.'],
  },
  veteran: {
    depart: ['Konuşma yok, ayak sesi yok. Gidiyorum.', 'Yirmi dakika içeride, fazlası yok. Saati tutun.'],
    farewell: ['Rüzgârı arkana al, köpekler kokunu almasın.', 'Gölgeden gölgeye. Açıkta durma.'],
    inside: ['Dur. …Tamam. Devam.', 'Pencereden uzak dur. Gölgen sokağa düşüyor.'],
    relief: ['Kayıp yok. İyi iş.', 'Hepimiz buradayız. Sayın: herkes burada.'],
    welcome: ['Sayım: tamam. Kapıyı kapat.', 'Zamanında döndünüz. Bir dahakine de öyle.'],
    hurt: ['Sıyırdı. Devam edebilirim.', 'Daha kötülerini gördüm. Bastır, sonra konuşuruz.'],
    mourn: ['Dik durarak gitti. Bunu söyleyin, başka bir şey söylemeyin.', 'Benim nöbetimdeydi. Benim.'],
    defend: ['Yere yatın! Ateş etmeden önce görün!', 'Kapıdan uzak! Ben söylemeden kimse açmıyor!'],
    quiet: ['Bir kış dağda tipiye yakalandım, üç gün bir mağarada kaldım. O zaman da çıktım.', 'Kızımın fotoğrafı cüzdanımda. Her gece bakıyorum, sonra kaldırıyorum.'],
    guilt: ['Açlık vicdan dinlemez. Ama ben dinliyorum işte.', 'Avda bile yavruya ateş edilmez.'],
  },
  engineer: {
    depart: ['Kroki bende. Çıkış yolu iki tane, ikisini de ezberleyin.', 'Statik olarak o bina üç gün daha ayakta. Yeter.'],
    farewell: ['Tavan çatırdarsa durma, koş. Hesap sonra.', 'Kroki cebinde mi? Bir daha bak.'],
    inside: ['Şu kiriş çatlamış… duvar dibinden yürü.', 'Burası yük taşımıyor, rahat ol. Şurası taşıyor, dokunma.'],
    relief: ['Hesapladığım gibi. Hiç olmazsa bir şey hesapladığım gibi gitti.', 'Bunlarla filtreyi iki katına çıkarırım.'],
    welcome: ['Tahminimden on dakika erken. İyi.', 'Hiç uyumadım. Krokiye bakıp durdum.'],
    hurt: ['Molozdan… tamam, kemik değil. Muhtemelen.', 'Formülde bu yoktu.'],
    mourn: ['Bir yol daha vardı. Krokide vardı. Neden göstermedim?', 'Bazı şeyler hesaplanmıyor. Bunu kabul edemiyorum.'],
    defend: ['Kapının sol tarafı zayıf! Sola yüklenin!', 'Sürgü kırk kiloya dayanır. Daha fazlası gelirse dağılın.'],
    quiet: ['Mezuniyet projem bir köprüydü. Geçen hafta onu bombaladılar.', 'Bu bodrumun krokisini çizdim. Bir gün yeniden yaparsak buradan başlarız.'],
    guilt: ['Hesaplarda bu yoktu. Hiçbir hesapta yok.', 'Kimse bir şey demesin. Lütfen.'],
  },
  merchant: {
    depart: ['İyi mal görürsem bırakmam, haberiniz olsun.', 'Ne bulursak takasta iki katı eder. Gidelim.'],
    farewell: ['Pazarlık edeceğiniz kimse yok orada. Alın ve dönün.', 'Dönerken bir de sigara bulun, takasta altın değerinde.'],
    inside: ['Şuna bak… kimse fark etmemiş. Bizim oldu.', 'Ağır olanı bırak, değerli olanı al. Esnaf kuralı.'],
    relief: ['Hesap kitap sonra, önce çay. Var mı çay?', 'Bu gecenin kârı iyi. Çok iyi.'],
    welcome: ['E? Ne var ne yok, gösterin bakalım.', 'Sağ salim döndünüz ya, gerisi pazarlık.'],
    hurt: ['Ah… bunun hesabını kim ödeyecek?', 'Düştüm, çanta düşmedi. Önemli olan bu.'],
    mourn: ['Bana borcu vardı… unut gitsin. Hiçbir borcu yoktu.', 'Dükkânı açınca adını vitrine yazacağım.'],
    defend: ['Bir şey verelim, gitsinler! …Peki, peki, tutuyorum!', 'Kapının ardında ne var bilmiyorlar. Bilmesinler.'],
    quiet: ['Dükkânın anahtarı hâlâ cebimde. Kapısı yok, anahtarı var.', 'Dedem derdi: "Esnaf aç kalmaz, aç bırakmaz." İkincisini şimdi anlıyorum.'],
    guilt: ['Ticaret böyle bir şey. …Değil, biliyorum.', 'Karnımız doyacak. Başka bir şey düşünmeyeceğim.'],
  },
  athlete: {
    depart: ['Koşarım, ben yakalanmam. Merak etmeyin.', 'Ayakkabılar bağlı. Hadi.'],
    farewell: ['Gerekirse bırak çantayı, koş. Çanta geri gelir, sen gelmezsin.', 'Nefesini tut, köşeleri sayarak yürü.'],
    inside: ['Çabuk, çabuk. Dolu çanta ağırlaşıyor.', 'Arka kapı açık. Oradan çıkacağız, hatırla.'],
    relief: ['Rekor değil ama… sağ salim.', 'Bacaklarım titriyor. Koşudan değil.'],
    welcome: ['Merdivende sizi bekliyordum. Duramadım.', 'Ben de gelmeliydim. Bir dahakine ben giderim.'],
    hurt: ['Bileğim… koşamıyorum. Koşamıyorum!', 'Bir şey olmaz, hep sakatlanırdım. Hep geçti.'],
    mourn: ['Ben daha hızlıydım. Ben gitmeliydim.', 'Yarışlarda bitiş çizgisinde beklerdi beni.'],
    defend: ['Ben öndeyim! Kim girerse önce bana çarpar!', 'Omuz verin kapıya! Şimdi!'],
    quiet: ['Olimpiyat elemelerine iki ay vardı. Şimdi koşu bandı bile yok.', 'Her sabah merdivenleri inip çıkıyorum. Alışkanlık. Belki umut.'],
    guilt: ['Onlar koşamıyordu bile.', 'Bir daha oraya gitmem. Gönderseniz de gitmem.'],
  },
  journalist: {
    depart: ['Defterim bende. Gördüğümüz her şeyi yazacağım.', 'Biri bunu anlatmalı. Önce dönmeliyiz ama.'],
    farewell: ['Ne gördüğünüzü bana anlatın. Hepsini.', 'Kontrol noktasının değişim saati on ikide. Sonrasında çıkın.'],
    inside: ['Duvarda bir yazı var… "Buradaydık." Kim yazmış?', 'Not alıyorum. Kimse bilmeyecek bunu, bilmeli.'],
    relief: ['Bu geceyi yazacağım. İyi biten bir sayfa.', 'Hepiniz buradasınız. Bunu da yazıyorum.'],
    welcome: ['Anlatın. Hepsini, baştan.', 'Saati yazdım: döndünüz. Bu da bir haber.'],
    hurt: ['Elimi değil, defteri kurtar… şaka. Elimi kurtar.', 'Yazamıyorum şimdi. Sonra yazarım.'],
    mourn: ['Adını yazdım. Soyadını da. Doğum yerini bilmiyorum.', 'Bir haber olmasın istiyorum. Bir insan olsun.'],
    defend: ['Kim olduklarını görmeye çalışıyorum… çok karanlık!', 'Fener! Yüzlerine tutun, kim olduklarını bilelim!'],
    quiet: ['Son yazımın başlığı "Ateşkes yakın" idi. Altı ay önceydi.', 'Defterin son sayfasına sizin adlarınızı yazdım. Dua gibi.'],
    guilt: ['Bunu da yazacağım. Bunu da yazmak zorundayım.', 'Biz de onlardan biri olduk.'],
  },
  student: {
    depart: ['Korkuyorum. Ama gidiyorum.', 'Bir kitap bulursam onu da alırım, kızmayın.'],
    farewell: ['Lütfen dönün. Lütfen.', 'Üç vuruş, değil mi? Unutmam.'],
    inside: ['Kalbim o kadar hızlı ki duyacaklar diye korkuyorum.', 'Burası… sınıfımıza benziyor. Burada ders vardı.'],
    relief: ['Döndük! Gerçekten döndük.', 'Elim hâlâ titriyor. Tutar mısın?'],
    welcome: ['Geldiniz! Bütün gece uyumadım.', 'Üç vuruşu duyunca ağladım biraz. Söylemeyin.'],
    hurt: ['Acıyor… ama ağlamayacağım. Ağlamıyorum.', 'Bir şey yok, gerçekten bir şey yok.'],
    mourn: ['Bana kitap okumayı öğretti. Akşamları.', 'Neden o? Neden?'],
    defend: ['Ne yapayım? Söyleyin ne yapayım!', 'Feneri tutuyorum! Tutuyorum!'],
    quiet: ['Sınavım bu ay olacaktı. Komik, en çok onu düşünüyorum.', 'Arkadaşlarımdan haber yok. Hepsine mektup yazdım, gönderemiyorum.'],
    guilt: ['Babaannem de böyle bir yerde. Ya biri ona da…', 'Midem bulanıyor. Açlıktan değil.'],
  },
  retiree: {
    depart: ['Yaşlıyım ama gözüm keskin. Ben bakarım, siz taşıyın.', 'Gençler önde, tecrübe arkada.'],
    farewell: ['Ağır giden yol kısa sürer, evladım.', 'Sabır acıdır, meyvesi tatlı. Acele etmeyin.'],
    inside: ['Bu binada ders verdim yıllarca. Merdivenleri bilirim.', 'Yavaş… yaşlı kemikler gürültü yapar.'],
    relief: ['Şükür. Her dönüş bir bayram.', 'Oturun, oturun. Ben çay koyarım, varsa.'],
    welcome: ['Şükür. Çay demlendi, otur evladım.', 'Gözüm yolda kaldı. Hoş geldiniz.'],
    hurt: ['Benim yaşımda düşmek kalkmaktan kolay. Kaldırın beni.', 'Bir şey olmadı… biraz nefes.'],
    mourn: ['Gençler gitmemeli. Biz gitmeliyiz, sırası bizim.', 'Kırk yıl öğretmenlik yaptım. Bunu öğretemem.'],
    defend: ['Korkmayın! Korkan kapıyı kendi açar!', 'Bir arada durun. Bir arada!'],
    quiet: ['Öğrencilerimden biri şimdi cephede. Karnesinde "çok iyi" yazıyordu.', 'Balkonumdaki saksılar… su verecek kimse kalmadı.'],
    guilt: ['Kırk yıl çocuklara doğruyu öğrettim.', 'Benim yaşımdakilerin ekmeğiydi o.'],
  },
};

/** Mekânların içeriden görüntüsü: yağma sahnesinin ilk cümlesi. */
export const LOCATION_MOOD: Record<LocationId, string[]> = {
  apartment: ['Merdiven boşluğunda bir çocuk bisikleti, tekerleği hâlâ yavaşça dönüyor.', 'Bir dairenin kapısı açık; masada yarım kalmış bir yemek, tabaklar buz tutmuş.'],
  school: ['Kara tahtada son dersin tarihi hâlâ duruyor. Sıralar barikat için sürüklenmiş.', 'Koridorda çocuk resimleri. Birinde güneş, ev ve dört kişi var.'],
  elderly: ['Koridorda tekerlekli sandalyeler sıralanmış. Bir radyo, kısık sesle hâlâ çalıyor.', 'Duvarda bir pano: "Doğum günün kutlu olsun Nermin Hanım." Balonlar sönmüş.'],
  bakery: ['Fırının ağzı soğuk, ama hava hâlâ belli belirsiz un kokuyor.', 'Tezgâhın altında yarısı dolu bir çuval. Üstünde fare izleri.'],
  pharmacy: ['Raflar devrilmiş, yerde ezilmiş kutular. Camda çetenin işareti: kırmızı bir çarpı.', 'Kasanın üstünde bir reçete, kimsenin almaya gelmediği.'],
  hardware: ['Çiviler yere saçılmış, her adımda bir çıtırtı.', 'Duvarda boş çengeller. Aletlerin gölgesi hâlâ boyada duruyor.'],
  supermarket: ['Reyonlar boş, buzdolapları açık ve karanlık. Bir yerde bir alarm pil bitene kadar ötmüş.', 'Alışveriş arabaları girişe barikat yapılmış. Arkasında birinin uyuduğu bir yatak.'],
  gasStation: ['Benzin kokusu genze yapışıyor. Pompaların hortumları kesilmiş.', 'Marketin camı kırık; yerde bir harita, şehrin eski hâli.'],
  hospital: ['Koridor uzun ve beyaz; jeneratör uğulduyor. Bir yerde askerler gülüşüyor.', 'Sedyeler sıra sıra, çarşaflar katlanmış. Bir dosyanın üstünde "taburcu" damgası.'],
  factory: ['Dokuma tezgâhları sessiz devler gibi. Tavandan yağmur damlıyor, ritimle.', 'Yerde makaralar, iplikler; karanlıkta bir şey hışırdıyor. Kedi olsun diye umuyorlar.'],
  railyard: ['Vagonların arasında bir varilde ateş yanıyor, kimse başında değil. Şimdilik.', 'Raylar karda kaybolmuş. Uzakta bir lokomotifin iskeleti.'],
  checkpoint: ['Kum torbaları, dikenli tel ve bir projektörün dönen ışığı. Telsizde biri sayı sayıyor.', 'Nöbet kulübesinde bir termos, buharı hâlâ tütüyor. Az önce biri buradaydı.'],
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = <T,>(list: readonly T[], key: string): T => list[hash(key) % list.length]!;

const firstName = (n: string) => n.split(' ')[0]!;

/** Mekânın içeriden görüntüsü (gece ve hedefe göre sabit). */
export function locationMood(id: LocationId, day: number): string {
  return pick(LOCATION_MOOD[id], `${id}${day}`);
}

type Slot = keyof Voice;
export function voice(who: PersonId, slot: Slot, day: number): Line {
  return { who, text: pick(VOICES[who][slot], `${who}${slot}${day}`) };
}

const alive = (s: GameState) => s.people.filter((p) => p.status === 'ok');

/** Bu gece ölenler (önceki durumda ayaktaydı, şimdi değil). */
export function fallenTonight(prev: GameState, s: GameState): Person[] {
  return s.people.filter((p) => p.status === 'dead' && prev.people.find((q) => q.id === p.id)?.status === 'ok');
}

/** Akşam: çıkan kişinin sözü ve kapıda kalanın uğurlaması. */
export function departSay(prev: GameState): Line[] {
  const team = prev.night.team;
  if (!team.length) return [];
  const out: Line[] = [voice(team[0]!, 'depart', prev.day)];
  const stayer = alive(prev).find((p) => prev.guards.includes(p.id)) ?? alive(prev).find((p) => !team.includes(p.id));
  if (stayer) out.push(voice(stayer.id, 'farewell', prev.day));
  return out;
}

/** İçeride: ekipten birinin fısıltısı (ikinci kişi varsa o konuşur, sahne çeşitlensin). */
export function insideSay(prev: GameState): Line[] {
  const team = prev.night.team;
  if (!team.length) return [];
  return [voice(team[team.length - 1]!, 'inside', prev.day)];
}

/** Vicdan: savunmasızdan alınan getirildiyse en vicdanlı kişi konuşur. */
export function guiltSay(prev: GameState, harm: number): Line[] {
  if (!harm) return [];
  const p = alive(prev).sort((a, b) => PEOPLE[b.id].conscience - PEOPLE[a.id].conscience)[0];
  return p && PEOPLE[p.id].conscience > 0 ? [voice(p.id, 'guilt', prev.day)] : [];
}

/** Dönüş: yaralı ya da sağ salim; evde kalan biri karşılar. */
export function returnSay(prev: GameState, s: GameState, wounded: boolean): Line[] {
  const team = prev.night.team.filter((id) => s.people.find((p) => p.id === id)?.status === 'ok');
  if (!team.length) return [];
  const lines: Line[] = [];
  const hurt = team.find((id) => (s.people.find((p) => p.id === id)?.injury ?? 0) > (prev.people.find((p) => p.id === id)?.injury ?? 0));
  if (wounded && hurt) lines.push(voice(hurt, 'hurt', prev.day));
  else lines.push(voice(team[0]!, 'relief', prev.day));
  const greeter = alive(s).find((p) => !prev.night.team.includes(p.id));
  if (greeter) lines.push(voice(greeter.id, 'welcome', prev.day));
  return lines;
}

/** Yakalanma ya da kayıp: evde kalanlardan biri yas tutar. */
export function mournSay(prev: GameState, s: GameState): Line[] {
  const lost = fallenTonight(prev, s);
  if (!lost.length) return [];
  const mourner = alive(s).find((p) => !lost.some((l) => l.id === p.id));
  return mourner ? [voice(mourner.id, 'mourn', prev.day)] : [];
}

/** Baskın: kapıdaki savunucunun haykırışı; kaybedildiyse yaralananın sesi. */
export function raidSay(prev: GameState, defenders: Person[], lost: boolean): Line[] {
  const d = defenders[0];
  if (!d) return [];
  const lines: Line[] = [voice(d.id, 'defend', prev.day)];
  if (lost && defenders[1]) lines.push(voice(defenders[1].id, 'hurt', prev.day));
  return lines;
}

/**
 * Sessiz gece: soba başında iki kişi konuşur. Bağları iyiyse biri anısını açar, öteki karşılık verir;
 * kötüyse sessizlik. Bu sezon ölen biri varsa onu anarlar.
 */
export function quietScene(s: GameState): { lines: string[]; say: Line[] } {
  const people = alive(s);
  const winter = phaseOf(s.day) === 'winter';
  const open = winter
    ? 'Soba çıtırdadı, rüzgâr kapının altından ıslık çaldı. Herkes battaniyesine gömüldü.'
    : 'Gece uzun ve soğuktu. Uzaktan top sesleri geldi, sonra sustu.';
  if (people.length === 0) return { lines: [open], say: [] };
  const dead = s.people.filter((p) => p.status === 'dead');
  const k = hash(`quiet${s.day}`);
  if (dead.length && k % 3 === 0) {
    const d = dead[k % dead.length]!;
    const a = people[k % people.length]!;
    return {
      lines: [open, `Bir ara biri ${firstName(d.name)} için yaptığı köşeye bir mum dikti. Kimse bir şey demedi, ama herkes baktı.`],
      say: [voice(a.id, 'mourn', s.day)],
    };
  }
  if (people.length === 1) {
    const a = people[0]!;
    return { lines: [open, `${firstName(a.name)} sobanın başında yalnız oturdu. Kendi kendine, alçak sesle konuştu.`], say: [voice(a.id, 'quiet', s.day)] };
  }
  const ai = k % people.length;
  const a = people[ai]!;
  const other = people[(ai + 1 + ((k >> 4) % (people.length - 1))) % people.length]!;
  const bond = s.bonds[bondKey(a.id, other.id)] ?? 0;
  if (bond < 0) {
    return {
      lines: [open, `${firstName(a.name)} bir şey anlatmaya başladı. ${firstName(other.name)} sırtını dönüp battaniyeyi başına çekti. Cümle yarıda kaldı.`],
      say: [voice(a.id, 'quiet', s.day)],
    };
  }
  return {
    lines: [open, `${firstName(a.name)} ile ${firstName(other.name)} sobanın başında, alçak sesle konuştular.`],
    say: [voice(a.id, 'quiet', s.day), voice(other.id, 'quiet', s.day + 7)],
  };
}
