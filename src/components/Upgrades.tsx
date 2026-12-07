import {
  BLUEPRINTS,
  BLUEPRINT_IDS,
  ITEMS,
  LOCATIONS,
  STRUCTURES,
  STRUCTURE_UPGRADES,
  count,
  hasBlueprint,
  maxStructureLevel,
  nextUpgrade,
  structureLevel,
  upgradeBlocker,
  type GameState,
  type ItemId,
  type StructureId,
} from '@kusatma/rules';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';

/** Yapı seviyesi rozeti: yükseltilebilir yapılarda "Sv. 2/3". */
export function LevelBadge({ state, id }: { state: GameState; id: StructureId }) {
  if (!STRUCTURE_UPGRADES[id]) return null;
  const level = structureLevel(state, id);
  if (level === 0) return null;
  return (
    <span className={`chip lvl-badge lvl-${level}`} title="Yapı seviyesi">
      Sv. {level}/{maxStructureLevel(id)}
    </span>
  );
}

/** Bir yapının seviye basamakları, bir sonraki yükseltmenin bedeli ve düğmesi. */
export function UpgradeBlock({
  state,
  id,
  dispatch,
  compact,
}: {
  state: GameState;
  id: StructureId;
  dispatch: Dispatch;
  compact?: boolean;
}) {
  const steps = STRUCTURE_UPGRADES[id];
  const level = structureLevel(state, id);
  if (!steps || level === 0) return null;
  const next = nextUpgrade(state, id);
  const blocker = upgradeBlocker(state, id);

  if (compact) {
    if (!next) return <span className="small good-text">En üst seviye</span>;
    return (
      <button
        type="button"
        className={`small ${blocker ? '' : 'primary'}`}
        disabled={!!blocker}
        title={blocker ?? `${next.name}: ${next.effect}`}
        onClick={() => dispatch({ type: 'upgradeStructure', structure: id })}
      >
        {blocker && next.blueprint && !hasBlueprint(state, next.blueprint) ? '📜 Şema gerekli' : `⬆ Sv. ${next.level}: ${next.name}`}
      </button>
    );
  }

  return (
    <section className="sp-block sp-upgrade">
      <h5>
        Seviye {level}/{maxStructureLevel(id)}
      </h5>
      <ol className="up-steps">
        <li className="done">
          <strong>Sv. 1</strong> <span>Temel</span>
        </li>
        {steps.map((u) => {
          const done = level >= u.level;
          const locked = !done && !!u.blueprint && !hasBlueprint(state, u.blueprint);
          return (
            <li key={u.level} className={done ? 'done' : u.level === level + 1 ? 'next' : 'later'}>
              <strong>Sv. {u.level}</strong> <span>{u.name}</span>
              {locked && <em title={BLUEPRINTS[u.blueprint!].name}> · 📜 şema gerekli</em>}
              <small>{u.effect}</small>
            </li>
          );
        })}
      </ol>
      {next ? (
        <>
          <ul className="sp-inputs">
            {(Object.entries(next.cost) as [ItemId, number][]).map(([item, need]) => {
              const have = count(state.inventory, item);
              return (
                <li key={item} className={have >= need ? 'ok' : 'short'}>
                  <ItemThumb item={item} size={30} />
                  <span className="sp-in-name">{ITEMS[item].name}</span>
                  <span className="mono">
                    {have}/{need}
                  </span>
                </li>
              );
            })}
          </ul>
          {next.blueprint && (
            <p className="sp-tip">
              📜 {BLUEPRINTS[next.blueprint].name}:{' '}
              {hasBlueprint(state, next.blueprint)
                ? 'elinde.'
                : `${BLUEPRINTS[next.blueprint].foundAt.map((l) => LOCATIONS[l].name).join(' ya da ')} içinde aranırken ya da gözetlenirken bulunabilir.`}
            </p>
          )}
          <div className="sp-build-row">
            <button
              type="button"
              className={`sp-build ${blocker ? '' : 'primary'}`}
              disabled={!!blocker}
              onClick={() => dispatch({ type: 'upgradeStructure', structure: id })}
            >
              {blocker ?? `Yükselt → ${next.name}`}
            </button>
          </div>
        </>
      ) : (
        <p className="sp-tip">{STRUCTURES[id].name} en üst seviyede.</p>
      )}
    </section>
  );
}

/** Bulunan ve henüz bulunmamış şemalar. */
export function BlueprintShelf({ state }: { state: GameState }) {
  return (
    <div className="bp-shelf">
      <h4>
        Şemalar <span className="muted small">({(state.blueprints ?? []).length}/{BLUEPRINT_IDS.length})</span>
      </h4>
      <p className="muted small">
        Şehirde aranırken ya da gözetlenirken eski çizimler bulunur; her biri bir yapının 3. seviyesini açar. Gözcülerin
        bulma şansı daha yüksek.
      </p>
      <ul className="bp-list">
        {BLUEPRINT_IDS.map((b) => {
          const def = BLUEPRINTS[b];
          const owned = hasBlueprint(state, b);
          return (
            <li key={b} className={owned ? 'owned' : 'missing'}>
              <span className="bp-icon" aria-hidden="true">
                {owned ? '📜' : '?'}
              </span>
              <span className="bp-text">
                <strong>{owned ? def.name : 'Bilinmeyen şema'}</strong>
                <em>
                  {STRUCTURES[def.unlocks].name} 3. seviye ·{' '}
                  {owned ? def.description : `İz: ${def.foundAt.map((l) => LOCATIONS[l].name).join(', ')}`}
                </em>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
