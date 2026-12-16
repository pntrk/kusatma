// Sezon hedefleri: kuşatmanın stratejik yol haritası.
// Her hedef birden çok sistemi birbirine bağlar (yağma → malzeme → üretim → yapı → son tarih)
// ve sezon puanına girer. Tek ve çok oyunculu puan aynı hedefleri sayar. Saf modül.
import { heatStock } from './scarcity';
import type { GameState, StructureId } from './types';

/** Yıkık köprü iskelesinin onarım bedeli (kurallar ve arayüz aynı sayıyı okur). */
export const BRIDGE_COST = { wood: 3, scrap: 3 } as const;

export type GoalId = 'water' | 'door' | 'winter' | 'crew' | 'bridge';

export interface GoalDef {
  id: GoalId;
  title: string;
  /** Neden önemli: hangi tehdide karşı hazırlık. */
  why: string;
  /** Son gün (bu günün gecesine kadar tamamlanmalı). */
  deadline: (s: GameState) => number;
  /** Tamamlandı mı (o anki duruma göre). */
  met: (s: GameState) => boolean;
  /** İlerleme 0..1 (kart çubuğu için). */
  progress: (s: GameState) => number;
  /** Hedefe giden yolda kurulması gereken yapılar (biri yeterli). */
  structures?: StructureId[];
  reward: number;
}

const active = (s: GameState) => s.characters.filter((c) => c.status === 'active').length;
const built = (s: GameState, ids: StructureId[]) => ids.some((id) => (s.structures[id] ?? 0) > 0);

/** Kışa girerken sobayı en az bu kadar gece yakacak yakıt. */
export const WINTER_FUEL = 10;

export const GOALS: GoalDef[] = [
  {
    id: 'water',
    title: 'Temiz su kaynağı',
    why: 'Çeşme tehlikeli ve ham su hasta eder; filtre ya da yağmur toplayıcı suyu güvenli kılar.',
    deadline: () => 12,
    met: (s) => built(s, ['waterFilter', 'rainCollector']),
    progress: (s) => (built(s, ['waterFilter', 'rainCollector']) ? 1 : 0),
    structures: ['waterFilter', 'rainCollector'],
    reward: 40,
  },
  {
    id: 'door',
    title: 'Kapıyı sağlamlaştır',
    why: 'Yağmacı koruması bitince baskınlar sıklaşır; sağlam kapı ya da barikat çoğunu kapıda durdurur.',
    deadline: () => 16,
    met: (s) => built(s, ['steelDoor', 'barricade']),
    progress: (s) => (built(s, ['steelDoor', 'barricade']) ? 1 : 0),
    structures: ['steelDoor', 'barricade'],
    reward: 40,
  },
  {
    id: 'winter',
    title: 'Kışa hazır ol',
    why: `Derin kışta sobasız ev donar. Kış gelmeden soba kur ve en az ${WINTER_FUEL} birim yakıt biriktir.`,
    deadline: (s) => Math.max(2, s.winterStart - 1),
    met: (s) => (s.structures.heater ?? 0) > 0 && heatStock(s.inventory) >= WINTER_FUEL,
    progress: (s) =>
      ((s.structures.heater ?? 0) > 0 ? 0.5 : 0) + 0.5 * Math.min(1, heatStock(s.inventory) / WINTER_FUEL),
    structures: ['heater'],
    reward: 60,
  },
  {
    id: 'crew',
    title: 'Ekibi üç kişiye çıkar',
    why: 'İki kişi aynı anda nöbet tutup yağmaya çıkamaz. Kapıya gelenleri kabul et, hastaları ayakta tut.',
    deadline: () => 20,
    met: (s) => active(s) >= 3,
    progress: (s) => Math.min(1, active(s) / 3),
    reward: 40,
  },
  {
    id: 'bridge',
    title: 'Köprüyü aç',
    why: 'Doğu yakasındaki hastane, fabrika ve AVM, batıdaki raflar boşaldığında hayat kurtarır.',
    deadline: (s) => Math.min(s.seasonLength, 26),
    met: (s) => !!s.bridgeRepaired,
    progress: (s) => (s.bridgeRepaired ? 1 : 0),
    reward: 30,
  },
];

export const GOALS_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g])) as Record<GoalId, GoalDef>;

export type GoalStatus = 'done' | 'failed' | 'active';

export interface GoalView {
  goal: GoalDef;
  status: GoalStatus;
  deadline: number;
  /** Son güne kalan gün (0 = bugün son gün; negatif = geçti). */
  daysLeft: number;
  progress: number;
  /** Tamamlandığı gün. */
  doneDay?: number;
}

/** Hedeflerin bugünkü durumu. Kayıtlı başarı (goalsDone) kalıcıdır. */
export function goalViews(s: GameState): GoalView[] {
  return GOALS.map((goal) => {
    const deadline = goal.deadline(s);
    const doneDay = s.goalsDone?.[goal.id];
    const daysLeft = deadline - s.day;
    const status: GoalStatus = doneDay != null ? 'done' : daysLeft < 0 ? 'failed' : 'active';
    return { goal, status, deadline, daysLeft, progress: status === 'done' ? 1 : goal.progress(s), doneDay };
  });
}

/**
 * Gece sonunda: son günü geçmemiş ve koşulu sağlanan hedefleri bu günle kaydeder.
 * Yeni kayıt yoksa aynı nesneyi döndürür.
 */
export function recordGoals(s: GameState, day: number): Partial<Record<GoalId, number>> | undefined {
  let next = s.goalsDone;
  for (const goal of GOALS) {
    if (next?.[goal.id] != null) continue;
    if (day > goal.deadline(s)) continue;
    if (!goal.met(s)) continue;
    next = { ...(next ?? {}), [goal.id]: day };
  }
  return next;
}

/** Tamamlanan hedeflerin sezon puanı. */
export function goalScore(s: GameState): number {
  return GOALS.reduce((sum, g) => sum + (s.goalsDone?.[g.id] != null ? g.reward : 0), 0);
}
