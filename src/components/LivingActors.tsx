// Sığınaktaki karakterlerin poz/yürüyüş kararları ve hızlı emir halkası.
// Figürün kendisi SurvivorFigure.tsx'te, şehir haritası figürleri StreetActors.tsx'te.
import {
  ARCHETYPES,
  ITEMS,
  SURVIVAL,
  activeCharacters,
  count,
  heatStock,
  isBroken,
  craftBlocker,
  type Character,
  type DayTask,
  type GameState,
  type ItemId,
} from '@kusatma/rules';
import { play } from '../sound';
import type { Dispatch } from '../store';

export type ActorPose =
  | 'walk'
  | 'climb'
  | 'chat'
  | 'guard'
  | 'craft'
  | 'garden'
  | 'radio'
  | 'treat'
  | 'warm'
  | 'rest'
  | 'scavenge'
  | 'cook'
  | 'eat'
  | 'drink'
  | 'water'
  | 'clearPanels'
  // Gece keşfi (canlı keşif sahnesi)
  | 'run'
  | 'sneak'
  | 'crouch'
  | 'search'
  | 'searchLow'
  | 'listen'
  | 'forceDoor'
  // Kapıdaki ziyaretçi
  | 'knock';

export type ActorGait = 'normal' | 'limp' | 'slouch' | 'shiver';

export function resolveActorGait(c: Character): ActorGait {
  if (c.wound > 0 || c.health < 45) return 'limp';
  if (c.specialCondition === 'hypothermia' || c.specialCondition === 'frostbite' || c.illness > 0) return 'shiver';
  if (c.fatigue >= 68 || c.hunger >= 70 || c.thirst >= 70) return 'slouch';
  return 'normal';
}

export function resolveActorPose(
  c: Character,
  isWalking: boolean,
  isChatting: boolean,
  state?: GameState,
): ActorPose {
  if (isChatting) return 'chat';
  if (isWalking) return 'walk';
  if (c.lastPoseAction) {
    return c.lastPoseAction.pose === 'console' ? 'chat' : c.lastPoseAction.pose;
  }
  if (c.thirst >= 50 && c.thirst >= c.hunger) return 'drink';
  if (c.hunger >= 50) return 'eat';
  const dayKind = c.orders.day.kind;
  if (dayKind === 'clearPanels') return 'clearPanels';
  if (dayKind === 'water') return 'water';
  if (
    dayKind === 'cook' ||
    ((state?.structures.stove ?? 0) > 0 &&
      (c.archetype === 'cook' || (dayKind === 'rest' && c.hunger >= 35)))
  ) {
    return 'cook';
  }
  // Gündüz sahnesi: önce gündüz işi. Gece nöbeti tutacak biri gündüz atölyedeyse atölyede görünür;
  // yalnız gündüz dinlenen nöbetçi ve keşifçi kapı başında hazırlanır.
  if (dayKind === 'craft') return 'craft';
  if (dayKind === 'garden') return 'garden';
  if (dayKind === 'radio') return 'radio';
  if (dayKind === 'treat') return 'treat';
  if (c.orders.night.kind === 'guard') return 'guard';
  if (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer') return 'scavenge';
  return 'warm';
}

/** Depoda bulunan en besleyici yiyeceği döndürür. */
export function pickBestFoodInStock(state: GameState): ItemId | null {
  const order: ItemId[] = ['meal', 'canned', 'vegetables', 'rawFood'];
  for (const id of order) {
    if (count(state.inventory, id) > 0) return id;
  }
  return null;
}

/** Depoda bulunan en iyi içme suyunu döndürür. */
export function pickBestWaterInStock(state: GameState): 'cleanWater' | 'dirtyWater' | null {
  if (count(state.inventory, 'cleanWater') > 0) return 'cleanWater';
  if (count(state.inventory, 'dirtyWater') > 0 && heatStock(state.inventory) >= boilFuelFor(state)) return 'dirtyWater';
  return null;
}

/** Bir tencere suyu kaynatmanın yakıt bedeli (ocak/soba varsa 1, açık ateşte 2). */
export function boilFuelFor(state: GameState): number {
  const cooker = (state.structures.stove ?? 0) > 0 || (state.structures.heater ?? 0) > 0;
  return cooker ? SURVIVAL.thirst.boilFuel : SURVIVAL.thirst.boilFuelOpenFire;
}

/** Toplam su (içme suyu + ham su). */
export function totalWater(state: GameState): number {
  return count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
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
    { kind: 'cook', label: 'Mutfak', icon: '🍲' },
    { kind: 'water', label: 'Su Taşı', icon: '🪣' },
    ...((state.structures.solarPanel ?? 0) > 0
      ? ([{ kind: 'clearPanels', label: 'Panel Kar', icon: '❄' }] as const)
      : []),
    { kind: 'garden', label: 'Bahçe', icon: '🌱' },
    { kind: 'radio', label: 'Telsiz', icon: '📻' },
    { kind: 'treat', label: 'Revir', icon: '✚' },
  ];

  const hasCoffee = count(state.inventory, 'coffee') > 0;
  const hasCigs = count(state.inventory, 'cigarettes') > 0;
  const bestFood = pickBestFoodInStock(state);
  const bestWater = pickBestWaterInStock(state);
  const canCookMeal = !craftBlocker(state, 'cook_meal');
  const canFilterWater = !craftBlocker(state, 'filter_water');
  const activeCrew = activeCharacters(state);
  const consoledToday = state.consoledToday ?? [];
  const canBeConsoled = character.morale < 70 && !consoledToday.includes(character.id);
  const availableHelpers = canBeConsoled
    ? activeCrew.filter((h) => h.id !== character.id && !isBroken(h))
    : [];
  const sadFriendsToConsole = !isBroken(character)
    ? activeCrew.filter((t) => t.id !== character.id && t.morale < 70 && !consoledToday.includes(t.id))
    : [];

  return (
    <div
      className="actor-quick-ring"
      role="dialog"
      aria-label={`${character.name} hızlı emir halkası`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="quick-ring-head">
        <strong>{character.name}</strong>
        <span className="mono small">
          {ARCHETYPES[character.archetype].name} · Açlık {Math.round(character.hunger)} · Susuzluk{' '}
          {Math.round(character.thirst)} · Moral {Math.round(character.morale)}
        </span>
        <button type="button" className="quick-ring-close" onClick={onClose} aria-label="Kapat">
          ✕
        </button>
      </div>
      {character.traumaNote && (
        <div className="quick-ring-trauma small">
          “{character.traumaNote}”
        </div>
      )}

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">BESLENME & SU</span>
        <div className="quick-ring-btns">
          {(['meal', 'canned', 'vegetables', 'rawFood'] as ItemId[]).map((foodId) => {
            const qty = count(state.inventory, foodId);
            if (qty <= 0 && foodId !== bestFood) return null;
            const def = ITEMS[foodId];
            return (
              <button
                key={foodId}
                type="button"
                className={`quick-ring-btn ${character.hunger >= 50 && qty > 0 ? 'active' : ''}`}
                disabled={qty <= 0}
                onClick={() => dispatch({ type: 'useItem', item: foodId, charId: character.id })}
                title={`${def.name} yedir (Stok: ${qty})`}
              >
                <span>{foodId === 'meal' ? '🍲' : foodId === 'canned' ? '🥫' : foodId === 'vegetables' ? '🥕' : '🥩'}</span>
                <em>
                  {def.name} ({qty}) −{def.nutrition ?? 25} açlık
                </em>
              </button>
            );
          })}
          {!bestFood && (
            <span className="muted small">Depoda hazır yiyecek yok</span>
          )}
          <button
            type="button"
            className={`quick-ring-btn ${character.thirst >= 50 && bestWater ? 'active' : ''}`}
            disabled={!bestWater}
            onClick={() =>
              bestWater && dispatch({ type: 'useItem', item: bestWater, charId: character.id })
            }
            title={
              bestWater
                ? `${ITEMS[bestWater].name} içir`
                : 'İçilecek su yok ya da kaynatacak yakıt yok: gündüz birini çeşmeye su taşımaya gönder'
            }
          >
            <span>💧</span>
            <em>
              {bestWater
                ? `Su İçir (${totalWater(state)}) −${SURVIVAL.thirst.cleanWaterRelief}`
                : `Su Yok (${totalWater(state)})`}
            </em>
          </button>
          {canCookMeal && (
            <button
              type="button"
              className="quick-ring-btn"
              onClick={() =>
                dispatch({ type: 'instantKitchenAction', recipeId: 'cook_meal', charId: character.id })
              }
              title="Ocakta hemen sıcak yemek pişir"
            >
              <span>🔥</span>
              <em>Ocakta Pişir</em>
            </button>
          )}
          {canFilterWater && (
            <button
              type="button"
              className="quick-ring-btn"
              onClick={() =>
                dispatch({ type: 'instantKitchenAction', recipeId: 'filter_water', charId: character.id })
              }
              title="Su filtresinde ham suyu hemen içme suyuna arıt"
            >
              <span>🚰</span>
              <em>Suyu Filtrele</em>
            </button>
          )}
        </div>
      </div>

      <div className="quick-ring-row">
        <span className="quick-ring-label mono">GÜNDÜZ</span>
        <div className="quick-ring-btns">
          {dayTasks.map((t) => (
            <button
              key={t.kind}
              type="button"
              className={`quick-ring-btn ${character.orders.day.kind === t.kind ? 'active' : ''}`}
              onClick={() =>
                t.kind === 'clearPanels'
                  ? dispatch({ type: 'clearSolarPanels', charId: character.id })
                  : dispatch({ type: 'setDayTask', charId: character.id, task: { kind: t.kind } })
              }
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

      {(hasCoffee || hasCigs || availableHelpers.length > 0 || sadFriendsToConsole.length > 0) && (
        <div className="quick-ring-row">
          <span className="quick-ring-label mono">TESELLİ &amp; MORAL</span>
          <div className="quick-ring-btns">
            {availableHelpers.map((helper) => (
              <button
                key={`h-${helper.id}`}
                type="button"
                className="quick-ring-btn console-btn active"
                onClick={() => {
                  play('console');
                  dispatch({ type: 'consoleCharacter', helperId: helper.id, targetId: character.id });
                }}
                title={`${helper.name} yanına oturup konuşsun (Moral +16, travmayı hafifletir)`}
              >
                <span>🤝</span>
                <em>{helper.name.split(' ')[0]} Teselli Etsin</em>
              </button>
            ))}
            {sadFriendsToConsole.map((target) => (
              <button
                key={`t-${target.id}`}
                type="button"
                className="quick-ring-btn console-btn"
                onClick={() => {
                  play('console');
                  dispatch({ type: 'consoleCharacter', helperId: character.id, targetId: target.id });
                }}
                title={`${character.name}, ${target.name} ile konuşsun (Moral +16)`}
              >
                <span>💬</span>
                <em>{target.name.split(' ')[0]} ile Konuş</em>
              </button>
            ))}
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
