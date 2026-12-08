// Sığınaktaki karakterlerin poz/yürüyüş kararları ve hızlı emir halkası.
// Figürün kendisi SurvivorFigure.tsx'te, şehir haritası figürleri StreetActors.tsx'te.
import {
  ARCHETYPES,
  count,
  type Character,
  type DayTask,
  type GameState,
} from '@kusatma/rules';
import type { Dispatch } from '../store';

export type ActorPose =
  | 'walk'
  | 'chat'
  | 'guard'
  | 'craft'
  | 'garden'
  | 'radio'
  | 'treat'
  | 'warm'
  | 'rest'
  | 'scavenge';

export type ActorGait = 'normal' | 'limp' | 'slouch';

export function resolveActorGait(c: Character): ActorGait {
  if (c.wound > 0 || c.health < 45) return 'limp';
  if (c.fatigue >= 68 || c.hunger >= 70 || c.illness > 0) return 'slouch';
  return 'normal';
}

export function resolveActorPose(c: Character, isWalking: boolean, isChatting: boolean): ActorPose {
  if (isChatting) return 'chat';
  if (isWalking) return 'walk';
  // Gündüz sahnesi: önce gündüz işi. Gece nöbeti tutacak biri gündüz atölyedeyse atölyede görünür;
  // yalnız gündüz dinlenen nöbetçi ve keşifçi kapı başında hazırlanır.
  const dayKind = c.orders.day.kind;
  if (dayKind === 'craft') return 'craft';
  if (dayKind === 'garden') return 'garden';
  if (dayKind === 'radio') return 'radio';
  if (dayKind === 'treat') return 'treat';
  if (c.orders.night.kind === 'guard') return 'guard';
  if (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer') return 'scavenge';
  return 'warm';
}

export { SurvivorActorFigure } from './SurvivorFigure';

/**
 * Sığınakta bir karaktere tıklandığında etrafında açılan Hızlı Emir ve Etkileşim Halkası.
 */
export function QuickActionRing({
  character,
  state,
  dispatch,
  onClose,
  onOpenDetails,
}: {
  character: Character;
  state: GameState;
  dispatch: Dispatch;
  onClose: () => void;
  onOpenDetails?: () => void;
}) {
  const dayTasks: { kind: DayTask['kind']; label: string; icon: string }[] = [
    { kind: 'rest', label: 'Dinlen', icon: '💤' },
    { kind: 'craft', label: 'Atölye', icon: '🔨' },
    { kind: 'garden', label: 'Bahçe', icon: '🌱' },
    { kind: 'radio', label: 'Telsiz', icon: '📻' },
    { kind: 'treat', label: 'Revir', icon: '✚' },
  ];

  const hasCoffee = count(state.inventory, 'coffee') > 0;
  const hasCigs = count(state.inventory, 'cigarettes') > 0;

  return (
    <div
      className="actor-quick-ring"
      role="dialog"
      aria-label={`${character.name} hızlı emir halkası`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="quick-ring-head">
        <strong>{character.name}</strong>
        <span className="mono small">{ARCHETYPES[character.archetype].name}</span>
        <button type="button" className="quick-ring-close" onClick={onClose} aria-label="Kapat">
          ✕
        </button>
      </div>

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">GÜNDÜZ</span>
        <div className="quick-ring-btns">
          {dayTasks.map((t) => (
            <button
              key={t.kind}
              type="button"
              className={`quick-ring-btn ${character.orders.day.kind === t.kind ? 'active' : ''}`}
              onClick={() => dispatch({ type: 'setDayTask', charId: character.id, task: { kind: t.kind } })}
              title={`Gündüz: ${t.label}`}
            >
              <span>{t.icon}</span>
              <em>{t.label}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">GECE</span>
        <div className="quick-ring-btns">
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'sleep' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'setNightTask', charId: character.id, task: { kind: 'sleep' } })}
          >
            <span>🛌</span>
            <em>Uyu</em>
          </button>
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'guard' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'setNightTask', charId: character.id, task: { kind: 'guard' } })}
          >
            <span>🛡</span>
            <em>Nöbet</em>
          </button>
          <button
            type="button"
            className={`quick-ring-btn ${character.orders.night.kind === 'scavenge' ? 'active' : ''}`}
            onClick={() =>
              dispatch({
                type: 'setNightTask',
                charId: character.id,
                task: {
                  kind: 'scavenge',
                  locationId:
                    character.orders.night.kind === 'scavenge'
                      ? character.orders.night.locationId
                      : 'apartment',
                  stance: 'cautious',
                  weapon: character.equipment.weapon,
                },
              })
            }
          >
            <span>🎒</span>
            <em>Keşif</em>
          </button>
        </div>
      </div>

      {(hasCoffee || hasCigs) && (
        <div className="quick-ring-row">
          <span className="quick-ring-label mono">MORAL</span>
          <div className="quick-ring-btns">
            {hasCoffee && (
              <button
                type="button"
                className="quick-ring-btn"
                onClick={() => dispatch({ type: 'useItem', item: 'coffee', charId: character.id })}
              >
                <span>☕</span>
                <em>Kahve (−15 yorg.)</em>
              </button>
            )}
            {hasCigs && (
              <button
                type="button"
                className="quick-ring-btn"
                onClick={() => dispatch({ type: 'useItem', item: 'cigarettes', charId: character.id })}
              >
                <span>🚬</span>
                <em>Sigara (+12 moral)</em>
              </button>
            )}
          </div>
        </div>
      )}
      {onOpenDetails && (
        <button type="button" className="quick-ring-more" onClick={onOpenDetails}>
          Karakter kartı, ekipman ve hikâye →
        </button>
      )}
    </div>
  );
}
