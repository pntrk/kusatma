// Tur akışı: bir turda yapılacak dört işin durumu (saf, test edilir).
// Amaç: oyuncu ekranlar arasında neyin eksik kaldığını aklında tutmak zorunda kalmasın.
import { RECIPES, activeCharacters, goalViews, isBroken, type GameState } from '@kusatma/rules';
import type { Screen } from './alerts';
import { expectedWork, recipeReadiness } from './plan';
import { planChecks } from './planChecks';

export type StepTone = 'done' | 'todo' | 'warn';

export interface TurnStep {
  id: 'plan' | 'craft' | 'night' | 'goal';
  label: string;
  detail: string;
  tone: StepTone;
  screen: Screen;
}

export function turnSteps(state: GameState): TurnStep[] {
  const crew = activeCharacters(state);
  const checks = planChecks(state);
  const warns = checks.filter((c) => c.tone === 'warn');

  // Plan: görev dağılımında uyarı var mı
  const plan: TurnStep = {
    id: 'plan',
    label: 'Görevler',
    detail: warns.length > 0 ? `${warns.length} uyarı` : `${crew.length} kişi hazır`,
    tone: warns.length > 0 ? 'warn' : 'done',
    screen: 'shelter',
  };

  // Üretim: kuyrukta iş ve atölyede biri var mı; boşsa elde yapılabilecek bir şey var mı
  const ready = RECIPES.filter((r) => recipeReadiness(state, r) === 'ready').length;
  const work = expectedWork(state);
  const queue = state.craftQueue.length;
  const craft: TurnStep =
    queue > 0 && work > 0
      ? { id: 'craft', label: 'Üretim', detail: `${queue} iş · günde +${work}`, tone: 'done', screen: 'shelter' }
      : queue > 0
        ? { id: 'craft', label: 'Üretim', detail: `${queue} iş bekliyor, atölyede kimse yok`, tone: 'warn', screen: 'shelter' }
        : ready > 0
          ? { id: 'craft', label: 'Üretim', detail: `${ready} şey yapılabilir`, tone: 'todo', screen: 'shelter' }
          : { id: 'craft', label: 'Üretim', detail: 'malzeme yok', tone: 'done', screen: 'shelter' };

  // Gece: dışarı çıkan var mı
  const outs = crew.filter((c) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');
  const canGo = crew.some((c) => !isBroken(c));
  const night: TurnStep =
    outs.length > 0
      ? { id: 'night', label: 'Gece', detail: `${outs.length} kişi dışarıda`, tone: 'done', screen: 'city' }
      : { id: 'night', label: 'Gece', detail: canGo ? 'kimse yağmaya çıkmıyor' : 'herkes evde', tone: canGo ? 'todo' : 'done', screen: 'city' };

  // Hedef: en yakın son tarihli açık hedef
  const next = goalViews(state)
    .filter((v) => v.status === 'active')
    .sort((a, b) => a.deadline - b.deadline)[0];
  const goal: TurnStep = next
    ? {
        id: 'goal',
        label: 'Hedef',
        detail: `${next.goal.title} · ${next.daysLeft <= 0 ? 'son gün' : `${next.daysLeft} gün`}`,
        tone: next.daysLeft <= 2 ? 'warn' : 'todo',
        screen: 'command',
      }
    : { id: 'goal', label: 'Hedef', detail: 'açık hedef yok', tone: 'done', screen: 'command' };

  return [plan, craft, night, goal];
}
