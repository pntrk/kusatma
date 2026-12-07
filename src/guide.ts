// Oyuncu rehberi: ilk günlerde adım adım yönlendirme. Saf fonksiyon, arayüzden bağımsız test edilir.
import { DISTRICT_IDS, INITIAL_FACTIONS, activeCharacters, type FactionId, type GameState } from '@kusatma/rules';
import type { Screen } from './alerts';

export type GuideView = 'map' | 'market' | 'diplomacy' | 'craft' | 'build';

export interface GuideStep {
  id: string;
  title: string;
  text: string;
  screen: Screen;
  view?: GuideView;
  /** Parlatılacak öğenin data-guide değeri. */
  target: string;
  done: (s: GameState) => boolean;
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'scout',
    title: 'Birini gece keşfe gönder',
    text: 'Malzeme gece toplanır. Şehir haritasında yakın bir yere tıkla, açılan panelde birini "Gönder" ile yola çıkar.',
    screen: 'city',
    view: 'map',
    target: 'scout-send|scout-pin',
    done: (s) => activeCharacters(s).some((c) => c.orders.night.kind === 'scavenge'),
  },
  {
    id: 'craft',
    title: 'Atölyede bir iş başlat',
    text: 'Gündüz "Üretim" işindeki kişiler kuyruktaki işleri bitirir. Malzemesi yeten bir tarifi kuyruğa ekle.',
    screen: 'workshop',
    view: 'craft',
    target: 'craft-ready',
    done: (s) => s.craftQueue.length > 0,
  },
  {
    id: 'night',
    title: 'Geceyi başlat',
    text: 'Emirler hazırsa geceyi başlat. Sabah raporunda kimin ne getirdiğini göreceksin.',
    screen: 'shelter',
    target: 'end-turn',
    done: (s) => s.day > 1,
  },
  {
    id: 'explore',
    title: 'Yeni bir mahalle keşfet',
    text: 'Şehrin çoğu sisin içinde. "Keşfedilmedi" yazan bir bölgeye ilk giden, orayı ve yeni yolları haritaya işler.',
    screen: 'city',
    view: 'map',
    target: 'city-map',
    done: (s) => DISTRICT_IDS.filter((id) => s.districts?.[id]?.fog === 'scouted').length >= 2,
  },
  {
    id: 'water',
    title: 'Su kaynağı kur',
    text: 'Temiz su olmadan herkes hastalanır. Yağmur toplayıcı ya da su filtresi kur.',
    screen: 'workshop',
    view: 'build',
    target: 'build-rainCollector',
    done: (s) => (s.structures.rainCollector ?? 0) > 0 || (s.structures.waterFilter ?? 0) > 0,
  },
  {
    id: 'heater',
    title: 'Kıştan önce soba kur',
    text: 'Kış en çok can alan dönem: soğuk odada herkes hastalanır ve acıkır. Kışa kadar bir soba kur, odun biriktir; yalıtım keçesi ve kalın palto da işe yarar.',
    screen: 'workshop',
    view: 'build',
    target: 'build-heater',
    done: (s) => (s.structures.heater ?? 0) > 0,
  },
  {
    id: 'faction',
    title: 'Bir fraksiyonla ilişki kur',
    text: 'Dost fraksiyonların bölgesinde keşif yarı riskli olur. Fraksiyonlar ekranından birine destek gönder.',
    screen: 'city',
    view: 'diplomacy',
    target: 'faction-actions',
    done: (s) =>
      (Object.keys(INITIAL_FACTIONS) as FactionId[]).some(
        (f) => (s.factions[f]?.reputation ?? 0) !== INITIAL_FACTIONS[f].reputation,
      ),
  },
];

export interface GuideProgress {
  steps: { step: GuideStep; done: boolean }[];
  current: GuideStep | null;
  doneCount: number;
}

/**
 * Rehber ilerlemesi. Bir kez tamamlanan adım (completed kümesinde) tamamlanmış sayılır;
 * örneğin keşifçi geri dönünce "keşfe gönder" adımı geri açılmaz.
 */
export function guideProgress(state: GameState, completed: ReadonlySet<string>): GuideProgress {
  const steps = GUIDE_STEPS.map((step) => ({ step, done: completed.has(step.id) || step.done(state) }));
  const current = steps.find((s) => !s.done)?.step ?? null;
  return { steps, current, doneCount: steps.filter((s) => s.done).length };
}
