/**
 * Sığınak Kapısı Ziyaretçileri (This War of Mine tarzı):
 * Gündüz vakti çelik kapı çalınır — yardım isteyen komşular, gezgin takasçı,
 * yaralı yabancılar veya ilaç arayan aileler gelir.
 *
 * Deterministik karma (hashString) ile üretilir; böylece mevcut RNG zincirini
 * ve altın sezon anlık görüntülerini bozmaz, sunucu ve istemcide birebir aynı
 * ziyaretçiyi doğrular.
 */
import { ITEMS } from './content';
import { hashString } from './dilemmas';
import { activeCharacters, count } from './helpers';
import { addItem, clamp, removeItem } from './internal';
import type { ActionResult, ArchetypeId, GameState, ItemId } from './types';

export type DoorVisitorKind = 'neighbor' | 'trader' | 'refugee' | 'family';

export interface DoorVisitorChoice {
  id: string;
  label: string;
  detail: string;
  cost?: Partial<Record<ItemId, number>>;
  reward?: Partial<Record<ItemId, number>>;
  moralDelta: number;
  moraleDelta: number;
  empatheticPenalty?: number;
  resultText: string;
}

export interface DoorVisitor {
  id: string;
  day: number;
  kind: DoorVisitorKind;
  visitorName: string;
  roleLabel: string;
  /** Kapı sahnesindeki 3B görünüm (kişi modeli). */
  look: ArchetypeId;
  /** Yaralı gelir (topallar). */
  hurt?: boolean;
  appearHour: number;
  greeting: string;
  choices: DoorVisitorChoice[];
}

interface VisitorTemplate {
  id: string;
  kind: DoorVisitorKind;
  minDay: number;
  visitorName: string;
  roleLabel: string;
  look: ArchetypeId;
  hurt?: boolean;
  appearHour: number;
  greeting: string;
  choices: DoorVisitorChoice[];
}

const VISITOR_TEMPLATES: VisitorTemplate[] = [
  {
    id: 'neighbor_bandage',
    kind: 'neighbor',
    minDay: 1,
    visitorName: 'Ayşe Teyze',
    look: 'cook',
    roleLabel: 'Yan Apartmandan Komşu',
    appearHour: 9,
    greeting:
      'Kapıyı usulca tıklatıyor, sesi titriyor: "Komşu, oğlum cam kırığında kolunu kesti. Bir sargı beziniz varsa ne olur, yarına kalmaz mikrop kapar..."',
    choices: [
      {
        id: 'help',
        label: '1 Sargı Bezi ver',
        detail: '1 Sargı Bezi verir · Moral +10 · Ahlak +2',
        cost: { bandage: 1 },
        moralDelta: 2,
        moraleDelta: 10,
        resultText: 'Ayşe Teyze sargı bezini göğsüne bastırıp dua ederek merdivenlerden indi. Sığınakta herkesin içi biraz olsun ısındı.',
      },
      {
        id: 'trade_help',
        label: 'Sargı ver, karşılığında odun iste',
        detail: '1 Sargı Bezi → 3 Odun · Ahlak 0',
        cost: { bandage: 1 },
        reward: { wood: 3 },
        moralDelta: 0,
        moraleDelta: 2,
        resultText: 'Ayşe Teyze bodrumundan topladığı üç parça kuru tahtayı bırakıp sargı bezini aldı.',
      },
      {
        id: 'refuse',
        label: 'Kapıyı kapat',
        detail: 'Eşya gitmez · Empatik ekip moral −8',
        moralDelta: -1,
        moraleDelta: -2,
        empatheticPenalty: 8,
        resultText: 'Çelik kapının sürgüsü çekildi. Koridorda uzaklaşan ağır adımlar uzun süre sessizliği bozdu.',
      },
    ],
  },
  {
    id: 'wandering_trader_barter',
    kind: 'trader',
    minDay: 1,
    visitorName: 'Gezgin Seyyar (Salih)',
    look: 'merchant',
    roleLabel: 'Kapı Önü Takasçısı',
    appearHour: 11,
    greeting:
      'Sırtında ağır bir çuvalla nefes nefese: "Sokaklar keskin nişancı kaynıyor, çarşıya inemedim. Çantamda ilaç ve konserve var, odun ya da parça verirsen hemen el sıkışalım."',
    choices: [
      {
        id: 'buy_meds',
        label: '4 Parça ver → 1 İlaç al',
        detail: '4 Parça → 1 İlaç',
        cost: { parts: 4 },
        reward: { meds: 1 },
        moralDelta: 0,
        moraleDelta: 2,
        resultText: 'Salih çantasının dibinden mühürlü bir ilaç kutusu çıkardı; parçaları tartıp hızla sokağa karıştı.',
      },
      {
        id: 'buy_food',
        label: '4 Odun ver → 2 Konserve al',
        detail: '4 Odun → 2 Konserve',
        cost: { wood: 4 },
        reward: { canned: 2 },
        moralDelta: 0,
        moraleDelta: 3,
        resultText: 'İki teneke konserve kilerde yerini aldı. Salih odunları çuvalına bağlayıp yoluna devam etti.',
      },
      {
        id: 'buy_coffee',
        label: '3 Hurda ver → 2 Kahve & 1 Sigara al',
        detail: '3 Hurda → 2 Kahve, 1 Sigara',
        cost: { scrap: 3 },
        reward: { coffee: 2, cigarettes: 1 },
        moralDelta: 0,
        moraleDelta: 4,
        resultText: 'Sığınakta kahve kokusu umudu yeniden canlandırdı.',
      },
      {
        id: 'dismiss',
        label: 'Bugün takas yapma',
        detail: 'Ziyaretçiyi kibarca uğurla',
        moralDelta: 0,
        moraleDelta: 0,
        resultText: 'Salih başını sallayıp omuz silkerek sokağın sisinde kayboldu.',
      },
    ],
  },
  {
    id: 'hungry_children',
    kind: 'family',
    minDay: 2,
    visitorName: 'İki Kardeş (Elif ve Can)',
    look: 'student',
    roleLabel: 'Arka Sokaktan Çocuklar',
    appearHour: 13,
    greeting:
      'Kapının aralığından küçük bir kız fısıldıyor: "Annem iki gündür yataktan kalkamıyor, ateşi var. Bir kutu yiyecek ya da temiz su verebilir misiniz?"',
    choices: [
      {
        id: 'give_food',
        label: '1 Konserve ve 1 Temiz Su ver',
        detail: '1 Konserve, 1 Temiz Su · Moral +14 · Ahlak +3',
        cost: { canned: 1, cleanWater: 1 },
        moralDelta: 3,
        moraleDelta: 14,
        resultText: 'Elif konserveyi ve su şişesini sıkıca kavrayıp kardeşinin elinden tuttu. "Sağ olun abi" sesi bodrumun soğuğunu kırdı.',
      },
      {
        id: 'give_water',
        label: 'Sadece 1 Temiz Su ver',
        detail: '1 Temiz Su · Moral +6 · Ahlak +1',
        cost: { cleanWater: 1 },
        moralDelta: 1,
        moraleDelta: 6,
        resultText: 'Su şişesini alıp hızla koşarak uzaklaştılar. En azından elleri boş dönmediler.',
      },
      {
        id: 'turn_away',
        label: 'Kendimize bile yetmiyor de',
        detail: 'Eşya gitmez · Moral −6 · Empatik −12',
        moralDelta: -2,
        moraleDelta: -6,
        empatheticPenalty: 12,
        resultText: 'İki kardeş bir an kapıya baktı, sonra tek kelime etmeden döndü. Akşama kadar kimse birbirinin yüzüne bakamadı.',
      },
    ],
  },
  {
    id: 'wounded_stranger',
    kind: 'refugee',
    minDay: 3,
    visitorName: 'Yaralı Genç (Tarik)',
    look: 'athlete',
    hurt: true,
    roleLabel: 'Kuzey Cephesinden Kaçan Sivil',
    appearHour: 15,
    greeting:
      'Duvara yaslanarak nefes alıyor, omzundan kan sızıyor: "Kontrol noktasında ateş açtılar... Sadece bir sargı veya ağrı kesici, karşılığında yanımdaki elektronik parçaları bırakırım."',
    choices: [
      {
        id: 'treat_free',
        label: 'Karşılıksız 1 Sargı ver',
        detail: '1 Sargı Bezi · Moral +12 · Ahlak +3',
        cost: { bandage: 1 },
        moralDelta: 3,
        moraleDelta: 12,
        resultText: 'Yarasını sarıp dinlenmesi için bir bardak su verdiniz. Tarik minnetle başını eğip karanlık çökmeden yola çıktı.',
      },
      {
        id: 'exchange_electronics',
        label: '1 Ağrı Kesici karşılığı 2 Elektronik al',
        detail: '1 Ağrı Kesici → 2 Elektronik, 2 Parça',
        cost: { painkillers: 1 },
        reward: { electronics: 2, parts: 2 },
        moralDelta: 0,
        moraleDelta: 1,
        resultText: 'Tarik cebindeki devre kartlarını masaya bırakıp ağrı kesiciyi yuttu.',
      },
      {
        id: 'refuse',
        label: 'İçeri alma, kapıyı kilitle',
        detail: 'Eşya gitmez · Empatik −10 · Ahlak −1',
        moralDelta: -1,
        moraleDelta: -3,
        empatheticPenalty: 10,
        resultText: 'Kapının önünden birkaç dakika boğuk öksürük sesi geldi, sonra sokak yeniden sessizleşti.',
      },
    ],
  },
  {
    id: 'neighbor_barricade',
    kind: 'neighbor',
    minDay: 4,
    visitorName: 'Mimar Kenan',
    look: 'mechanic',
    roleLabel: 'Karşı Sokaktan Komşu',
    appearHour: 10,
    greeting:
      'Elinde çekiçle kapıda bekliyor: "Dün gece bizim apartmana yağmacılar girdi. Camları kapatmak için biraz tahta lazım; karşılığında elimdeki konserve ya da temiz suyu paylaşırım."',
    choices: [
      {
        id: 'gift_wood',
        label: '3 Odun hediye et',
        detail: '3 Odun · Moral +10 · Ahlak +2',
        cost: { wood: 3 },
        moralDelta: 2,
        moraleDelta: 10,
        resultText: 'Kenan tahtaları omuzlayıp gülümsedi: "Bu mahallede hâlâ insan kaldığını bilmek güzel."',
      },
      {
        id: 'swap_food',
        label: '3 Odun ver → 1 Konserve ve 1 Temiz Su al',
        detail: '3 Odun → 1 Konserve, 1 Temiz Su',
        cost: { wood: 3 },
        reward: { canned: 1, cleanWater: 1 },
        moralDelta: 1,
        moraleDelta: 4,
        resultText: 'Adil bir takasla iki sığınak da geceye daha güçlü hazırlanmış oldu.',
      },
      {
        id: 'decline',
        label: 'Yakacak kendimize lazım de',
        detail: 'Eşya gitmez · Ahlak 0',
        moralDelta: 0,
        moraleDelta: -1,
        resultText: 'Kenan anlayışla başını sallayıp karşı apartmana döndü.',
      },
    ],
  },
  {
    id: 'winter_fuel_trader',
    kind: 'trader',
    minDay: 6,
    visitorName: 'Kömürcü Hakkı',
    look: 'retiree',
    roleLabel: 'Gezgin Yakıt Satıcısı',
    appearHour: 14,
    greeting:
      'El arabasının üstü branda ile örtülü: "Ayaz bastırmadan kömür ve yakıt getirdim. İlaç ya da cephane verirsen sobanı sabaha kadar söndürmezsin."',
    choices: [
      {
        id: 'buy_charcoal',
        label: '1 İlaç ver → 4 Odun Kömürü ve 2 Odun al',
        detail: '1 İlaç → 4 Odun Kömürü, 2 Odun',
        cost: { meds: 1 },
        reward: { charcoal: 4, wood: 2 },
        moralDelta: 0,
        moraleDelta: 4,
        resultText: 'Kömür çuvalı sobanın yanına indirildi; bodrumda herkes rahat bir nefes aldı.',
      },
      {
        id: 'buy_wood_ammo',
        label: '2 Mermi ver → 5 Odun al',
        detail: '2 Mermi → 5 Odun',
        cost: { ammo: 2 },
        reward: { wood: 5 },
        moralDelta: 0,
        moraleDelta: 2,
        resultText: 'Beş kuru kalas kapıdan içeri alındı; en azından bu gece ateş yanacak.',
      },
      {
        id: 'dismiss',
        label: 'Şimdilik ihtiyacımız yok',
        detail: 'Kapıyı kapat',
        moralDelta: 0,
        moraleDelta: 0,
        resultText: 'Hakkı el arabasının gıcırtısıyla ara sokağa yöneldi.',
      },
    ],
  },
];

/**
 * Bugünün kapı ziyaretçisini deterministik olarak hesaplar.
 * Ziyaretçi bugün zaten karşılandıysa veya ekip hayatta değilse null döner.
 */
export function doorVisitorForDay(state: GameState): DoorVisitor | null {
  if (state.gameOver) return null;
  if (state.doorVisitorResolvedDay === state.day) return null;
  if (activeCharacters(state).length === 0) return null;

  const h = hashString(`door-visitor:${state.seed}:${state.day}`);
  // 1. günden itibaren yüksek olasılıkla (~%72) kapı çalınır; 1. ve 2. günde garantili
  if (state.day > 2 && h % 100 >= 72) return null;

  const eligible = VISITOR_TEMPLATES.filter((t) => t.minDay <= state.day);
  if (eligible.length === 0) return null;
  const tpl = eligible[(h >>> 4) % eligible.length]!;
  return {
    id: `dv_${state.day}_${tpl.id}`,
    day: state.day,
    kind: tpl.kind,
    visitorName: tpl.visitorName,
    roleLabel: tpl.roleLabel,
    look: tpl.look,
    ...(tpl.hurt ? { hurt: true } : {}),
    appearHour: tpl.appearHour,
    greeting: tpl.greeting,
    choices: tpl.choices,
  };
}

/** Kapı ziyaretçisine verilen kararı doğrular ve uygular. */
export function applyDoorVisitorChoice(state: GameState, choiceId: string): ActionResult {
  const visitor = doorVisitorForDay(state);
  if (!visitor) return { ok: false, error: 'Şu an kapıda bekleyen bir ziyaretçi yok.' };
  const choice = visitor.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, error: 'Geçersiz kapı kararı.' };

  const inv = { ...state.inventory };
  if (choice.cost) {
    for (const [item, qty] of Object.entries(choice.cost) as [ItemId, number][]) {
      if (count(inv, item) < qty) {
        return { ok: false, error: `Bunun için depoda ${qty} ${ITEMS[item].name} gerekiyor.` };
      }
    }
    for (const [item, qty] of Object.entries(choice.cost) as [ItemId, number][]) {
      removeItem(inv, item, qty);
    }
  }
  if (choice.reward) {
    for (const [item, qty] of Object.entries(choice.reward) as [ItemId, number][]) {
      addItem(inv, item, qty);
    }
  }

  const characters = state.characters.map((c) => {
    if (c.status !== 'active') return c;
    let delta = choice.moraleDelta;
    if (choice.empatheticPenalty && c.traits.includes('empathetic')) {
      delta -= choice.empatheticPenalty;
    }
    if (choice.moralDelta > 0 && c.traits.includes('empathetic')) {
      delta += 4;
    }
    const traumaNote =
      delta <= -8
        ? `${visitor.visitorName} kapıdan çevrildi; hâlâ gözümün önünden gitmiyor.`
        : delta >= 10
          ? `${visitor.visitorName} için yaptığımız yardım içimi biraz rahatlattı.`
          : c.traumaNote;
    return {
      ...c,
      morale: clamp(c.morale + delta),
      ...(traumaNote ? { traumaNote } : {}),
    };
  });

  const latestReport = state.reports[0];
  const tone = choice.moralDelta > 0 ? ('good' as const) : choice.moralDelta < 0 ? ('bad' as const) : ('event' as const);
  const entry = { tone, text: `Kapı (${visitor.visitorName}): ${choice.resultText}` };
  const reports = latestReport
    ? [{ ...latestReport, entries: [...latestReport.entries, entry] }, ...state.reports.slice(1)]
    : [{ day: state.day, entries: [entry] }];

  return {
    ok: true,
    state: {
      ...state,
      inventory: inv,
      characters,
      moralRecord: state.moralRecord + choice.moralDelta,
      helped: choice.moralDelta > 0 ? state.helped + 1 : state.helped,
      doorVisitorResolvedDay: state.day,
      reports,
    },
  };
}
