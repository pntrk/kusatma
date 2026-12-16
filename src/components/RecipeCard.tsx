import {
  ITEMS,
  RECIPES_BY_ID,
  STRUCTURES,
  count,
  craftBlocker,
  previewRecipeImpact,
  type GameState,
  type ItemId,
  type Recipe,
} from '@kusatma/rules';
import { ITEM_IMAGES, STRUCTURE_IMAGES } from '../art';
import { itemUses } from '../inventory';
import { itemLinks, recipeOutputName } from '../itemGraph';
import { expectedWork, recipeReadiness, type RecipeReadiness } from '../plan';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';

const READY_LABEL: Record<RecipeReadiness, string> = {
  ready: '✓ Yapılabilir',
  near: 'Tek eksik',
  far: 'Malzeme eksik',
  done: 'Tamam',
};

/** Tarifin kalıcı işlevi (yapı açıklaması ya da eşyanın ilk kullanımı) ve şu anki etkisi. */
export function recipePurpose(state: GameState, r: Recipe): { what: string; now: string | null } {
  const what =
    r.output.kind === 'structure' ? STRUCTURES[r.output.structure].description : (itemUses(r.output.item)[0] ?? '');
  const impact = previewRecipeImpact(state, r.id);
  // "Sığınak yapısı kurar" gibi genel önizlemeler bilgi katmaz
  const now = impact && impact !== what && !/(yapısı kurar|üretir)$/.test(impact) ? impact : null;
  return { what: what || impact, now };
}

/** Eksik girdinin nereden geleceği: mekân adı, yoksa üreten tarif. */
function sourceHint(item: ItemId): string | null {
  const links = itemLinks(item);
  if (links.foundAt.length > 0) return `Bulunur: ${links.foundAt.slice(0, 2).map((l) => l.name).join(', ')}`;
  if (links.madeBy.length > 0) return `Üretilir: ${recipeOutputName(links.madeBy[0]!)}`;
  if (links.salvagedFrom.length > 0) return `Sökülür: ${ITEMS[links.salvagedFrom[0]!].name}`;
  return null;
}

/** Kuyruktaki işlerle birlikte bu tarifin kaç günde biteceği (null: atölyede kimse yok). */
export function recipeEta(state: GameState, r: Recipe): number | null {
  const perDay = expectedWork(state);
  if (perDay <= 0) return null;
  const ahead = state.craftQueue.reduce((sum, j) => sum + Math.max(0, (RECIPES_BY_ID[j.recipeId]?.work ?? 0) - j.progress), 0);
  return Math.max(1, Math.ceil((ahead + r.work) / perDay));
}

export function RecipeCard({ state, recipe, dispatch }: { state: GameState; recipe: Recipe; dispatch: Dispatch }) {
  const blocker = craftBlocker(state, recipe.id);
  const readiness = recipeReadiness(state, recipe);
  const out = recipe.output;
  const img = out.kind === 'structure' ? STRUCTURE_IMAGES[out.structure] : ITEM_IMAGES[out.item];
  const inputs = Object.entries(recipe.inputs) as [ItemId, number][];
  const stationMissing = !!recipe.requires && (state.structures[recipe.requires] ?? 0) === 0;
  const eta = recipeEta(state, recipe);
  const built = out.kind === 'structure' ? (state.structures[out.structure] ?? 0) : count(state.inventory, out.item);

  return (
    <article className={`rc-card is-${readiness}`}>
      <header className="rc-head">
        <div className="rc-art">
          {img ? <img src={img} alt="" /> : <span aria-hidden="true">⚒</span>}
          {out.kind === 'item' && out.qty > 1 && <em className="rc-qty">×{out.qty}</em>}
        </div>
        <div className="rc-title">
          <span className={`rc-badge is-${readiness}`}>{READY_LABEL[readiness]}</span>
          <strong>{recipeOutputName(recipe)}</strong>
          <span className="small muted">
            {out.kind === 'structure' ? 'Yapı' : 'Eşya'}
            {built > 0 ? ` · elde ${built}` : ''} · {recipe.work} iş puanı
          </span>
        </div>
      </header>

      {(() => {
        const p = recipePurpose(state, recipe);
        return (
          <>
            <p className="rc-purpose">{p.what}</p>
            {p.now && <p className="rc-now small">Şu an: {p.now}</p>}
          </>
        );
      })()}

      <div className="rc-inputs" aria-label="Gereken malzemeler">
        {inputs.map(([item, need]) => {
          const have = count(state.inventory, item);
          const short = have < need;
          const hint = short ? sourceHint(item) : null;
          return (
            <div key={item} className={`rc-input ${short ? 'is-short' : ''}`} title={hint ?? ITEMS[item].name}>
              <ItemThumb item={item} size={30} dimmed={short} />
              <span className="rc-input-text">
                <span>{ITEMS[item].name}</span>
                <b className="mono">
                  {have}/{need}
                </b>
                {hint && <em>{hint}</em>}
              </span>
            </div>
          );
        })}
        {stationMissing && recipe.requires && (
          <div className="rc-input is-short is-station">
            <span className="rc-station-icon" aria-hidden="true">⚒</span>
            <span className="rc-input-text">
              <span>{STRUCTURES[recipe.requires].name}</span>
              <em>Önce bu yapı kurulmalı</em>
            </span>
          </div>
        )}
      </div>

      <footer className="rc-foot">
        <span className="small muted">
          {blocker
            ? blocker
            : eta === null
              ? 'Atölyede kimse yok: gündüz birini Atölye’ye ver'
              : `Kuyruğa eklenirse ~${eta} günde biter`}
        </span>
        <button
          type="button"
          className={`small ${blocker ? '' : 'primary'}`}
          disabled={!!blocker}
          onClick={() => dispatch({ type: 'enqueueCraft', recipeId: recipe.id })}
          title={blocker ?? `${recipeOutputName(recipe)}: kuyruğa ekle`}
        >
          + Kuyruğa ekle
        </button>
      </footer>
    </article>
  );
}

const ORDER: Record<RecipeReadiness, number> = { ready: 0, near: 1, far: 2, done: 3 };

/** Önce yapılabilenler, sonra tek eksiği kalanlar; azami sayıya ulaşmışlar en sonda. */
export function sortRecipes(state: GameState, list: Recipe[]): Recipe[] {
  return [...list].sort((a, b) => ORDER[recipeReadiness(state, a)] - ORDER[recipeReadiness(state, b)]);
}
