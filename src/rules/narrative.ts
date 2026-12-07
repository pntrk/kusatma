// Hikâye Bölüm Sinematikleri, Dallanan Çoklu Sonlar ve Sığınak İçi Canlı Diyalog Motoru
import { HOME_DISTRICT } from './content';
import { activeCharacters, isWinter } from './helpers';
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
