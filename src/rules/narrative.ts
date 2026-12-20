// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
import { activeCharacters, count, isBroken, isWinter } from './helpers';
import { neighbors } from './territory';
import type { ArchetypeId, Character, GameState } from './types';

export type ChapterId = 'firstRaid' | 'winterArrives' | 'frontlineClose' | 'bridgeRestored';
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
    eyebrow: 'BÖLÜM II · İLK BASKIN',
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
    eyebrow: 'BÖLÜM III · KIŞ BASTIRIYOR',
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
    eyebrow: 'BÖLÜM IV · CEPHE YAKLAŞIYOR',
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
};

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

  // 2. İlk gece baskını
  const latestEntries = after.reports[0]?.entries ?? [];
  const hadRaid = latestEntries.some(
    (e) => e.tag === 'raid' || /baskın|yağmacı|kapıyı zorladı/i.test(e.text),
  );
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
    ashes: 'Yıpranmış tırmanış ipini duvara astı; kırk beş günün yorgunluğunu ilk kez güneşli bir avluda bıraktı.',
  },
  journalist: {
    hope: 'Tuttuğu günlükler şehrin hafızası oldu; nehrin öte yakasından dönen kız kardeşiyle köprü başında buluştu.',
    ironFist: 'Defterine her şeyi yazdı — sığınağı kurtarmak için ödenen ağır bedelleri de satır satır sakladı.',
    ashes: 'Radyoda yeniden sabah yayınına başladı; ilk çaldığı parça hâlâ Ece için seçilmiş o eski şarkıydı.',
  },
  student: {
    hope: 'Kareli defterindeki su arıtma ve ilaç formülleriyle üniversiteye döndü; artık yalnızca ders değil hayat öğretiyor.',
    ironFist: 'Laboratuvardan kalan defteri sert kış günlerinde hayatta kalma kılavuzuna dönüştü; gençliği bodrumda kaldı.',
    ashes: 'Ailesine yazıp gönderemediği kırk beş mektubu ilk postayla ulaştırdı.',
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
    const line =
      id === 'silence'
        ? 'Bodrumda yalnızca soğuyan bir soba kaldı.'
        : SURVIVOR_EPILOGUES[c.archetype][id];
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
    ],
    epilogues,
  };
}

/** Her arketipin sığınak simülasyonundaki mizaç etiketi ve mesleki/insani iç ses bankası */
export const ARCHETYPE_TEMPERAMENTS: Record<ArchetypeId, string> = {
  doctor: 'Klinik Soğukkanlı · Şefkatli Hekim',
  mechanic: 'Pratik Zanaatkâr · Ağır İş Ustası',
  cook: 'Anaç Sofra Kurucu · İdareli',
  veteran: 'Disiplinli İstihkâmcı · Tetikte',
  engineer: 'Analitik Sistemci · Çözüm Odaklı',
  merchant: 'Pazarlıkçı Tedarikçi · Sokak Bilen',
  athlete: 'Çevik Arama-Kurtarmacı · Dayanıklı',
  journalist: 'Tanık Muhabir · Meraklı Gözlemci',
  student: 'Genç Kimyager · Hızlı Öğrenen',
  retiree: 'Bilge Ziraatçi · Sabırlı Dayanak',
};

const ARCHETYPE_VOICES: Record<
  ArchetypeId,
  { calm: readonly string[]; winter: readonly string[]; strained: readonly string[] }
> = {
  doctor: {
    calm: [
      'Sargı bezlerini kaynar suda steril ettim; enfeksiyon kurşundan daha sinsi ilerler.',
      'Ekibin nabzını ve solunumunu gözlüyorum, yorgunluk bağışıklığı düşürmemeli.',
    ],
    winter: [
      'Soğuk parmak uçlarındaki dolaşımı yavaşlatıyor; eldivensiz kimse dışarı çıkmasın.',
    ],
    strained: [
      'Hastane koridorunda bıraktığım hastalar hâlâ rüyama giriyor… burada kimseyi kaybetmemeliyim.',
    ],
  },
  mechanic: {
    calm: [
      'Menteşeleri yağlayıp soba borusunun ek yerini sıktım; duman kaçırmaz artık.',
      'Hurda yığını dedikleri şey doğru anahtarla çalışan bir makinedir.',
    ],
    winter: [
      'Sobanın hava klapesini yarım kıstım; köz sabaha kadar sönmeden dayanır.',
    ],
    strained: [
      'Ellerimdeki kurum çıkmıyor, oğlumdan haber alamadıkça çekiç bile ağır geliyor…',
    ],
  },
  cook: {
    calm: [
      'Bir tutam kuru ot bile kaynar suyu çorbaya çevirir; sıcak lokma insanın içini tutar.',
      'Kavanozları nemden uzağa dizdim, tek kırıntıyı bile ziyan etmeyiz.',
    ],
    winter: [
      'Tencerenin buharı hem mutfağı yumuşatıyor hem ekibin yüzüne kan getiriyor.',
    ],
    strained: [
      'Tencerenin dibi göründüğünde kimseye belli etmemek en zoruymuş…',
    ],
  },
  veteran: {
    calm: [
      'Giriş kemerinin görüş açısını kontrol ettim; kör nokta bırakmamamız lazım.',
      'Panik mermiden hızlı öldürür; nefesinizi ve nöbet sıranızı koruyun.',
    ],
    winter: [
      'Karda bırakılan ayak izi devriyeyi doğrudan kapıya getirir, eşiği süpürmeliyiz.',
    ],
    strained: [
      'Köprünün uçurulduğu o geceki uğultu kulaklarımdan hiç çekilmiyor…',
    ],
  },
  engineer: {
    calm: [
      'Akü kutup başlarını zımparaladım, voltaj kaybını en aza indirdik.',
      'Telsiz bobinindeki paraziti süzersem doğu yakasını daha net duyarız.',
    ],
    winter: [
      'Ayazda batarya kapasitesi düşer; gece tüketimini akıllı yönetmeliyiz.',
    ],
    strained: [
      'Şebeke çöktüğünde bütün şehir bir anda karardı… aynı karanlığa gömülmeyelim.',
    ],
  },
  merchant: {
    calm: [
      'Kuşatmada paranın hükmü kalmaz; bir kutu ilaçla iki paket kahve her kapıyı açar.',
      'Zulayı kuru köşede tutalım, yarın karaborsada neyin kıymete bineceğini iyi biliyorum.',
    ],
    winter: [
      'Kış bastırınca çarşıda bir çuval kömür altına eşdeğer olur, yakıtı sıkı tutalım.',
    ],
    strained: [
      'Eski dükkânımın kepengi kırılmış diyorlar… yılların emeği bir gecede kül oldu.',
    ],
  },
  athlete: {
    calm: [
      'Omuzlarımı esnettim; arka sokaktaki yıkık duvarı tek hamlede aşabilirim.',
      'Ağır yükü bana bırakın, dar geçitlerden hızla sıyrılmak benim işim.',
    ],
    winter: [
      'Buz tutmuş molozda taban kayar; adımı kısa ve dengeli atmak şart.',
    ],
    strained: [
      'Enkaz altından çıkardığım insanların yüzü aklımda… durursam düşerim.',
    ],
  },
  journalist: {
    calm: [
      'Deftere bugünün tarihini ve duyduğumuz frekansları not düştüm; hafıza silinmemeli.',
      'Radyodaki her cızırtının arkasında şehrin öbür ucunda bekleyen birileri var.',
    ],
    winter: [
      'Mürekkep soğuktan donmasın diye not defterini paltomun iç cebinde taşıyorum.',
    ],
    strained: [
      'Karşı yakadan hâlâ ses yok… Ece’nin iyi olduğunu bilsem nefes alacağım.',
    ],
  },
  student: {
    calm: [
      'Kareli defterimdeki aktif karbon oranıyla suyu çok daha berrak süzebiliriz.',
      'Burada her gün laboratuvarda öğrendiğimden daha gerçek bir sınav veriyoruz.',
    ],
    winter: [
      'Camdaki buz kristalleri çok güzel görünürdü… eğer bu kadar üşümeseydik.',
    ],
    strained: [
      'Annemlere yazdığım mektupları çantamda saklıyorum; bir gün okuyacaklarına inanmak istiyorum.',
    ],
  },
  retiree: {
    calm: [
      'Tohum zarflarını nemden korudum; toprak sabredene mutlaka karşılığını verir.',
      'Gençlerin omuzundaki yük ağır, bir çift sakin söz bazen ekmek kadar lazımdır.',
    ],
    winter: [
      'Eski kışları bilirim; ocağın közünü külle örtersen sabaha diri kalır.',
    ],
    strained: [
      'Kemiklerim sızlıyor ama gençlerin önünde yıkılmaya niyetim yok.',
    ],
  },
};

function traitLinesFor(char: Character, state: GameState, winter: boolean): string[] {
  const out: string[] = [];
  const inv = state.inventory;
  if (char.traits.includes('smoker')) {
    if (count(inv, 'cigarettes') <= 0) {
      out.push('Ceplerimi üç kez yokladım… tek dal sigara kalmamış, elim ayağım durmuyor.');
    } else {
      out.push('Merdiven başında iki nefes tütün çeksem zihnim durulacak.');
    }
  }
  if (char.traits.includes('coffeeAddict')) {
    if (count(inv, 'coffee') <= 0) {
      out.push('Bir yudum acı kahve olmayınca şakaklarım zonkluyor, gözümü açamıyorum.');
    } else {
      out.push('Cezvede bir fincan kahve kaynatsak yorgunluğum dağılır.');
    }
  }
  if (char.traits.includes('diabetic')) {
    if (count(inv, 'insulin') <= 0) {
      out.push('İnsülin kalmadı… başım dönüyor, bir an önce eczane ya da hastaneye bakmalıyız.');
    } else {
      out.push('İnsülin dozumu saatinde ayarlamalıyım, şekerim şakaya gelmez.');
    }
  }
  if (char.traits.includes('asthma')) {
    if ((state.structures.airPurifier ?? 0) > 0 && state.powerStorage > 0) {
      out.push('Hava filtresi çalıştığından beri göğsümdeki hırıltı epey hafifledi.');
    } else if (winter || state.heaterMode !== 'off') {
      out.push('Bodrumun isli soğuğu ciğerime oturuyor, nefesim daralmaya başladı…');
    }
  }
  if (char.traits.includes('insomniac') && char.fatigue >= 45) {
    out.push('Ne kadar yorulsam da gözümü kapattığım an uyku kaçıyor.');
  }
  if (char.traits.includes('optimist') && char.morale >= 40) {
    out.push('En karanlık gecenin bile bir sabahı var; dayanacağız.');
  }
  if (char.traits.includes('cynic')) {
    out.push('Ateşkes söylentilerine hemen bel bağlamayın, önce kileri dolu tutalım.');
  }
  if (char.traits.includes('empathetic')) {
    const hungryMate = activeCharacters(state).find((o) => o.id !== char.id && o.hunger >= 60);
    if (hungryMate) {
      const mateName = hungryMate.name.replace(/^Dr\. /, '').split(' ')[0]!;
      out.push(`${mateName} benden daha bitkin görünüyor, payımın yarısını ona ayırayım.`);
    }
  }
  if (char.traits.includes('selfish') && (char.hunger >= 45 || count(inv, 'canned') <= 2)) {
    out.push('Erzak suyunu çekiyor… herkes önce kendi başının çaresine bakmayı bilmeli.');
  }
  if (char.traits.includes('brave') && (state.nightLog?.homeRaid || char.orders.night.kind !== 'sleep')) {
    out.push('Gelsinler bakalım, bu eşiği kolay kolay kimseye çiğnetmem.');
  }
  if (char.traits.includes('coward') && char.orders.night.kind === 'scavenge') {
    out.push('Dışarıdaki karanlığı düşündükçe dizlerimin bağı çözülüyor…');
  }
  if (char.traits.includes('resourceful') && char.orders.day.kind === 'craft') {
    out.push('Eğri çivileri bile düzeltip ayırdım, bu atölyede hiçbir parça çöp değildir.');
  }
  return out;
}

export interface SimMoodSummary {
  label: string;
  tone: 'good' | 'warn' | 'bad';
  temperament: string;
  thought: string;
}

/** Karakterin anlık fiziksel, psikolojik ve mizaç durumunu tek bakışta özetler. */
export function describeSimMood(char: Character, state: GameState, tick = state.day): SimMoodSummary {
  const temperament = ARCHETYPE_TEMPERAMENTS[char.archetype];
  const thought = pickShelterBubble(char, state, tick);
  if (isBroken(char)) {
    return { label: 'Ruhsal Çöküş', tone: 'bad', temperament, thought };
  }
  if (char.specialCondition === 'diabeticCrisis') {
    return { label: 'Diyabet Krizi!', tone: 'bad', temperament, thought };
  }
  if (char.specialCondition === 'hypothermia' || char.specialCondition === 'frostbite') {
    return { label: 'Donma Tehlikesi', tone: 'bad', temperament, thought };
  }
  if (char.wound >= 2 || char.health <= 35) {
    return { label: 'Ağır Yaralı & Acı İçinde', tone: 'bad', temperament, thought };
  }
  if (char.hunger >= 75 || char.thirst >= 75) {
    return { label: char.thirst >= char.hunger ? 'Kurumuş & Bitkin' : 'Açlıktan Sarsılmış', tone: 'bad', temperament, thought };
  }
  if (char.traits.includes('smoker') && count(state.inventory, 'cigarettes') <= 0) {
    return { label: 'Nikotin Yoksunluğu', tone: 'warn', temperament, thought };
  }
  if (char.traits.includes('coffeeAddict') && count(state.inventory, 'coffee') <= 0) {
    return { label: 'Kafein Yoksunluğu', tone: 'warn', temperament, thought };
  }
  if (char.wound === 1 || char.illness > 0) {
    return { label: char.wound > 0 ? 'Yaralı ama Direniyor' : 'Ateşli & Halsiz', tone: 'warn', temperament, thought };
  }
  if (char.morale <= 38 || char.fatigue >= 72) {
    return { label: char.morale <= 38 ? 'Kaygılı & Yıpranmış' : 'Uykusuz & Yorgun', tone: 'warn', temperament, thought };
  }
  if (char.morale >= 72 && char.fatigue < 50) {
    return { label: 'Odaklı & Kararlı', tone: 'good', temperament, thought };
  }
  return { label: 'Dengeli & Tetikte', tone: 'good', temperament, thought };
}

/** Sığınak içi karakter konuşma balonu ve bağlamsal fısıltı seçici (sayısız, ikonsuz, doğal 1. tekil insan cümleleri) */
export function pickShelterBubble(char: Character, state: GameState, tick: number): string {
  if (char.lastPoseAction?.label) {
    return char.lastPoseAction.label;
  }

  const winter = isWinter(state);
  const voice = ARCHETYPE_VOICES[char.archetype];
  const lines: string[] = [];

  if (char.traumaNote) {
    lines.push(char.traumaNote);
  }
  if (char.morale <= 20) {
    lines.push(
      ...voice.strained,
      'Artık dayanamıyorum… biriyle konuşmaya ihtiyacım var.',
      'Gözümü kapatsam o sesler gitmiyor…',
    );
  } else if (char.morale <= 42) {
    lines.push(
      ...voice.strained,
      'İçim daralıyor, bu kuşatma hiç bitmeyecekmiş gibi.',
    );
  }

  // Bağımlılık ve belirgin kişilik özellikleri (sigara/kahve/insülin yokluğu vb.)
  const traitLines = traitLinesFor(char, state, winter);
  if (
    (char.traits.includes('diabetic') && count(state.inventory, 'insulin') <= 0) ||
    (char.traits.includes('smoker') && count(state.inventory, 'cigarettes') <= 0) ||
    (char.traits.includes('coffeeAddict') && count(state.inventory, 'coffee') <= 0)
  ) {
    lines.push(...traitLines);
  }

  if (char.thirst >= 70 && char.thirst >= char.hunger) {
    lines.push(
      'Boğazım kurudu, bir yudum su iyi gelirdi…',
      'Dilim damağım kurudu, mataramda tek damla kalmadı.',
    );
  } else if (char.hunger >= 70) {
    lines.push(
      'Karnım kazınıyor, açlıktan başım dönmeye başladı.',
      'Midem zil çalıyor, sıcak bir lokma olsa keşke.',
    );
  } else if (char.thirst >= 50 && char.thirst >= char.hunger) {
    lines.push(
      'Susadım, ağzım kuruyor…',
      'Su fıçısında biraz temiz su kaldı mı acaba?',
    );
  } else if (char.hunger >= 50) {
    lines.push(
      'Karnım acıktı, mutfakta yiyecek bir şey kaldı mı?',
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
    );
  } else if (!(state.powerSwitches?.nightLights ?? true)) {
    lines.push('Akü bitmesin diye lambaları kapattık ama karanlık içimi daraltıyor.');
  } else if (state.powerStorage <= 6) {
    lines.push('Akü zayıflıyor, lambalar titremeye başladı.');
  }

  if (lines.length === 0) {
    // Mesleki mizaç, özellikler ve görev durumu birlikte konuşur
    lines.push(...voice.calm);
    if (winter) lines.push(...voice.winter);
    lines.push(...traitLines);

    if (char.orders.night.kind === 'guard') {
      lines.push('Kapıda gözüm açık, rahat uyuyun.');
    } else if (char.orders.night.kind === 'scavenge') {
      lines.push('Çantayı hazırladım, hava kararsın çıkacağım.');
    } else if (char.orders.day.kind === 'craft') {
      lines.push('Şu parçayı yerine oturtursam tamamdır.');
    } else if (char.orders.day.kind === 'garden') {
      lines.push('Filizler ışığı sevdi, yakında toparlar.');
    } else if (char.orders.day.kind === 'radio') {
      lines.push('Doğu yakasından zayıf bir sinyal geliyor.');
    } else if (char.orders.day.kind === 'treat') {
      lines.push('Sargılar temiz, enfeksiyona izin vermeyelim.');
    }
    const rel = state.relationships.find((r) => r.charA === char.id || r.charB === char.id);
    if (rel?.lastDialogue) {
      lines.push(rel.lastDialogue.length > 58 ? `${rel.lastDialogue.slice(0, 55)}…` : rel.lastDialogue);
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

  // Arketip ikililerine özgü mesleki ve insani diyalog kimyası
  const pairSet = new Set<ArchetypeId>([charA.archetype, charB.archetype]);
  if (pairSet.has('doctor') && pairSet.has('veteran')) {
    pairs.push({
      lineA: charA.archetype === 'doctor' ? 'Nöbette hiç uyumadın, gözlerin kan çanağı olmuş.' : 'Kapı sağlam durdukça revire iş düşmez doktor.',
      lineB: charA.archetype === 'doctor' ? 'Kapı sağlam durdukça yorgunluk geçer doktor.' : 'Sen yine de yarım saat uzan, ayakta düşersen kim tutacak kapıyı?',
    });
  }
  if (pairSet.has('mechanic') && pairSet.has('engineer')) {
    pairs.push({
      lineA: charA.archetype === 'mechanic' ? 'Dinamonun dişlisini taşladım, sürtünme yarıya indi.' : 'Şarj regülatörünü lehimledim, aküye artık temiz akım gidiyor.',
      lineB: charA.archetype === 'mechanic' ? 'Harika, regülatör devresiyle birleştirirsek akü kaybı biter.' : 'Eline sağlık, dişliyi de sıkınca taş gibi çalışacak.',
    });
  }
  if (pairSet.has('cook') && pairSet.has('athlete')) {
    pairs.push({
      lineA: charA.archetype === 'cook' ? `${firstB}, bütün gece yük taşıdın; sıcak çorbadan bir kepçe daha koydum.` : 'Ocaktan gelen koku sokağın başından bile içimi ısıttı.',
      lineB: charA.archetype === 'cook' ? 'Hakkını nasıl öderim bilmiyorum, bu çorba can kurtarıyor.' : 'Yeter ki sağ salim dön, tencerenin dibinde payın hazır.',
    });
  }
  if (pairSet.has('retiree') && pairSet.has('student')) {
    pairs.push({
      lineA: charA.archetype === 'retiree' ? 'Defterindeki su süzme formülü fidelerin toprağına da yaradı kızım.' : 'Tohumları bu soğukta nasıl çimlendirdiniz hocam?',
      lineB: charA.archetype === 'retiree' ? 'Sizin tecrübeniz olmasa kâğıt üstünde kalırdı hocam.' : 'Toprağı soba külüyle ılıttım; bilimle sabır yan yana gelince olur.',
    });
  }
  if (pairSet.has('journalist') && pairSet.has('merchant')) {
    pairs.push({
      lineA: charA.archetype === 'journalist' ? 'Çarşı tarafında kaçakçılar ne konuşuyor, karşı yakadan haber var mı?' : 'Radyoda doğu mahallesinden yeni bir sinyal yakaladın mı?',
      lineB: charA.archetype === 'journalist' ? 'Köprü civarında devriye değişmiş diyorlar, kulağım delik.' : 'Gece yarısı kısa bir anons geçti, haritaya işaretledim.',
    });
  }

  // Özellik etkileşimi: iyimser ↔ kinik / korkak destekleşmesi
  if (charA.traits.includes('optimist') && (charB.traits.includes('cynic') || charB.traits.includes('coward'))) {
    pairs.push({
      lineA: `${firstB}, yüzün yine asılmış; bak bir günü daha sağ çıkardık.`,
      lineB: 'Senin şu inadın olmasa bu bodrum çekilmezdi zaten.',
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
