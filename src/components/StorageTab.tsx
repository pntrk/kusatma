import {
  ITEMS,
  RECIPES,
  RECIPES_BY_ID,
  STRUCTURES,
  activeCharacters,
  count,
  craftBlocker,
  dailyPowerBalance,
  isBroken,
  itemDurability,
  riskLabel,
  type GameState,
  type ItemId,
  type Recipe,
  type StructureId,
} from '@kusatma/rules';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { useLatest } from '../fx';
import { STRUCTURE_IMAGES } from '../art';
import { expectedWork, recipeReadiness, type RecipeReadiness } from '../plan';
import { foldText, itemUses } from '../inventory';
import { itemLinks, itemTier, recipeOutputName } from '../itemGraph';
import type { Dispatch } from '../store';
import { Drawer } from './Drawer';
import { SlotPanel } from './SlotPanel';
import { BlueprintShelf, LevelBadge, UpgradeBlock } from './Upgrades';
import {
  ItemThumb,
  StructureThumb,
  findItemSources,
  findRecipesProducing,
} from './ItemMedia';
import { Chip, Segmented, Section } from './ui';


type RecipeFilter = 'all' | 'appliances' | 'structures' | 'provisions' | 'gear';

function matchRecipeFilter(r: Recipe, f: RecipeFilter): boolean {
  if (f === 'all') return true;
  if (f === 'appliances') {
    return r.output.kind === 'structure' && Boolean(STRUCTURES[r.output.structure]?.isAppliance);
  }
  if (f === 'structures') {
    return r.output.kind === 'structure' && !STRUCTURES[r.output.structure]?.isAppliance;
  }
  const provision = r.output.kind === 'item' && PROVISION_OUTPUTS.includes(r.output.item);
  if (f === 'provisions') return provision;
  return r.output.kind === 'item' && !provision;
}

/** Tarif adı, sonucu ya da malzemelerinden biri aramayla eşleşiyor mu. */
export function matchRecipeQuery(r: Recipe, query: string): boolean {
  const q = foldText(query.trim());
  if (!q) return true;
  const out = r.output.kind === 'structure' ? STRUCTURES[r.output.structure].name : ITEMS[r.output.item].name;
  const words = [r.name, out, ...Object.keys(r.inputs).map((id) => ITEMS[id as ItemId].name)];
  return q.split(/\s+/).every((part) => words.some((w) => foldText(w).includes(part)));
}

/** Tarif bu eşyayı üretiyor ya da kullanıyor mu. */
export function recipeTouches(r: Recipe, item: ItemId): boolean {
  return (r.inputs[item] ?? 0) > 0 || (r.output.kind === 'item' && r.output.item === item);
}

/** "Gıda, su ve yakıt" süzgecine giren tarif çıktıları. */
const PROVISION_OUTPUTS: ItemId[] = ['meal', 'cleanWater', 'vegetables', 'canned', 'seeds', 'charcoal', 'alcohol'];

const DURABLE_EQUIPMENT: ItemId[] = [
  'tacticalPack',
  'knife',
  'machete',
  'crossbow',
  'pistol',
  'shotgun',
  'rifle',
  'armorVest',
  'riotGear',
  'warmCoat',
  'motoJacket',
  'crowbar',
  'lockpick',
  'flashlight',
  'shovel',
  'nightScope',
];

const UPGRADEABLE_WEAPONS: { id: 'knife' | 'pistol' | 'rifle'; label: string; bonusDesc: string }[] = [
  { id: 'knife', label: 'Bıçak Modifikasyonu', bonusDesc: 'Sertleştirilmiş çelik ağız (+0.7 Savaş Gücü)' },
  { id: 'pistol', label: 'Tabanca Modifikasyonu', bonusDesc: 'Gece nişangahı ve tetik ayarı (+1.0 Savaş Gücü)' },
  { id: 'rifle', label: 'Tüfek Modifikasyonu', bonusDesc: 'Dürbün ve dengeleyici kundak (+1.5 Savaş Gücü)' },
];

export type WorkshopView = 'craft' | 'build' | 'gear';

export function StorageTab({
  state,
  dispatch,
  onJumpToMap,
  view,
  onInspectItem,
}: {
  state: GameState;
  dispatch: Dispatch;
  onJumpToMap?: () => void;
  view: WorkshopView;
  /** Malzemeye basınca envanteri o eşyanın zinciriyle açar. */
  onInspectItem?: (item: ItemId) => void;
}) {
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilter>('all');
  const [query, setQuery] = useState('');
  /** Bağlantılı malzeme: seçilince yalnız o eşyayı üreten ya da kullanan tarifler görünür. */
  const [focusItem, setFocusItem] = useState<ItemId | null>(null);
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const shownStructure = useLatest(inspectedStructure);
  const closeStructure = useCallback(() => setInspectedStructure(null), []);

  const work = expectedWork(state);
  const crafters = activeCharacters(state).filter((c) => c.orders.day.kind === 'craft' && !isBroken(c));

  const searching = query.trim().length > 0 || !!focusItem;
  const visibleRecipes = RECIPES.filter(
    (r) =>
      (searching || matchRecipeFilter(r, recipeFilter)) &&
      matchRecipeQuery(r, query) &&
      (!focusItem || recipeTouches(r, focusItem)),
  );
  const powerBalance = dailyPowerBalance(state);
  const ownedEquipment = DURABLE_EQUIPMENT.filter((id) => count(state.inventory, id) > 0);
  const hasWorkbench = (state.structures.workbench ?? 0) > 0;

  const focusOn = (item: ItemId) => {
    setFocusItem(item);
    setQuery('');
  };

  return (
    <div className="stack">
      {/* Equipment Durability, Repair & Weapon Modifications */}
      {(view === 'gear') && (
      <Section
        title="Ekipman bakımı"
        subtitle="Gece keşiflerinde ve baskın savunmasında kullanılan silah, zırh, çanta ve aletler zamanla aşınır. Atölye tezgahında onarabilir veya silahları geliştirebilirsin."
        aside={
          <div className="chips">
            <Chip tone={count(state.inventory, 'parts') > 0 ? 'good' : 'neutral'}>
              Mekanik Parça: {count(state.inventory, 'parts')}
            </Chip>
            <Chip tone={count(state.inventory, 'weaponParts') > 0 ? 'good' : 'neutral'}>
              Silah Parçası: {count(state.inventory, 'weaponParts')}
            </Chip>
          </div>
        }
      >
        <div className="grid two">
          <div className="card">
            <div className="section-head">
              <h4>Ekipman dayanıklılığı ve onarım</h4>
              <span className="mono small muted">{ownedEquipment.length} ekipman</span>
            </div>
            {ownedEquipment.length === 0 ? (
              <p className="muted small">Depoda onarılacak silah, zırh, çanta veya alet bulunmuyor.</p>
            ) : (
              <ul className="trade-visual-list">
                {ownedEquipment.map((itemId) => {
                  const dur = itemDurability(state, itemId);
                  const canRepair =
                    hasWorkbench &&
                    dur < 100 &&
                    count(state.inventory, 'scrap') >= 1 &&
                    count(state.inventory, 'parts') >= 1;
                  return (
                    <li key={itemId} className="trade-visual-row">
                      <div className="trade-item-left">
                        <ItemThumb item={itemId} size={44} qty={count(state.inventory, itemId)} />
                        <div>
                          <strong>{ITEMS[itemId].name}</strong>
                          <div className="small mono">
                            Dayanıklılık:{' '}
                            <span className={dur >= 70 ? 'good-text' : dur >= 35 ? 'warn-text' : 'bad-text'}>
                              %{dur}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={dur < 100 && canRepair ? 'small primary' : 'small'}
                        disabled={dur >= 100 || !canRepair}
                        title={
                          !hasWorkbench
                            ? 'Atölye Tezgahı gerekli'
                            : dur >= 100
                              ? 'Ekipman tam sağlam'
                              : '1 Hurda + 1 Mekanik Parça harcayarak %100 dayanıklılığa onarır'
                        }
                        onClick={() => dispatch({ type: 'repairEquipment', item: itemId })}
                      >
                        {dur >= 100 ? 'Sağlam (%100)' : 'Onar (1 Hurda + 1 Parça)'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="section-head">
              <h4>Silah modifikasyonu</h4>
              <span className="mono small muted">{hasWorkbench ? 'Atölye Aktif' : 'Atölye Gerekli'}</span>
            </div>
            <ul className="trade-visual-list">
              {UPGRADEABLE_WEAPONS.map((w) => {
                const isUpgraded = Boolean(state.weaponUpgrades[w.id]);
                const haveWeapon = count(state.inventory, w.id) > 0;
                const canUpgrade =
                  hasWorkbench &&
                  haveWeapon &&
                  !isUpgraded &&
                  count(state.inventory, 'weaponParts') >= 1 &&
                  count(state.inventory, 'parts') >= 1;
                return (
                  <li key={w.id} className="trade-visual-row">
                    <div className="trade-item-left">
                      <ItemThumb item={w.id} size={44} qty={count(state.inventory, w.id)} dimmed={!haveWeapon} />
                      <div>
                        <strong>
                          {w.label}{' '}
                          <span className="mono accent-text">{isUpgraded ? '[Geliştirildi]' : '[Standart]'}</span>
                        </strong>
                        <div className="muted small">{w.bonusDesc}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={canUpgrade ? 'small primary' : 'small'}
                      disabled={!canUpgrade}
                      title={
                        !hasWorkbench
                          ? 'Önce Atölye Tezgahı inşa etmelisin'
                          : !haveWeapon
                            ? `Depoda ${ITEMS[w.id].name} yok`
                            : isUpgraded
                              ? 'Bu silah zaten modifiye edildi'
                              : '1 Silah Parçası + 1 Mekanik Parça gerekir'
                      }
                      onClick={() => dispatch({ type: 'upgradeWeapon', weapon: w.id })}
                    >
                      {isUpgraded ? 'Modifiye Edildi' : 'Modifiye Et'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Section>
      )}

      {/* Shelter Structures, Home Appliances & Power Grid Summary */}
      {(view === 'build') && (
      <Section
        title="Yapılar"
        subtitle="Bodrumda kurulu istasyonlar, tasarlanan ev aletleri (Buhar Kazanı, Dinamo, Erzak Dolabı, Hava Filtresi, Projektör) ve savunma tahkimatı."
        aside={
          <div className="chips">
            <Chip tone={state.powerStorage > 15 ? 'good' : 'warn'}>
              Akü Deposu: {state.powerStorage}/{state.maxPowerStorage} kWh
            </Chip>
            <Chip tone={powerBalance.net >= 0 ? 'good' : 'bad'}>
              Günlük Enerji Dengesi: {powerBalance.net >= 0 ? `+${powerBalance.net}` : powerBalance.net} kWh/gün
            </Chip>
          </div>
        }
      >
        <div className="structures-grid">
          {(Object.keys(STRUCTURES) as StructureId[]).map((id) => {
            const def = STRUCTURES[id];
            const n = state.structures[id] ?? 0;
            const buildRecipe = RECIPES.find((r) => r.output.kind === 'structure' && r.output.structure === id);
            const blocker = buildRecipe ? craftBlocker(state, buildRecipe.id) : null;
            return (
              <article
                key={id}
                data-guide={`build-${id}`}
                className={`card facility-card-illustrated ${n > 0 ? 'built' : 'unbuilt'}`}
              >
                <button
                  type="button"
                  className="struct-open"
                  data-struct-open={id}
                  onClick={() => setInspectedStructure(id)}
                  aria-label={`${def.name} panelini aç`}
                >
                  <StructureThumb id={id} dimmed={n === 0} />
                  <span className="struct-open-hint">Ayrıntı ›</span>
                </button>
                <div className="facility-card-body">
                  <div className="facility-head">
                    <strong>{def.name}</strong>
                    <Chip tone={n > 0 ? 'good' : 'neutral'}>
                      {n}/{def.max}
                    </Chip>
                    <LevelBadge state={state} id={id} />
                  </div>
                  <p className="muted small">{def.description}</p>
                  {def.powerDelta !== undefined && def.powerDelta !== 0 && (
                    <span className={`mono small ${def.powerDelta > 0 ? 'good-text' : 'warn-text'}`}>
                      Enerji: {def.powerDelta > 0 ? `+${def.powerDelta}` : def.powerDelta} kWh/gün
                    </span>
                  )}
                  {buildRecipe && n < def.max && (
                    <button
                      type="button"
                      className={blocker ? 'small' : 'small soft'}
                      disabled={!!blocker}
                      title={blocker ?? ''}
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: buildRecipe.id })}
                    >
                      {blocker ?? `+ İnşa et (${buildRecipe.work} iş)`}
                    </button>
                  )}
                  <UpgradeBlock state={state} id={id} dispatch={dispatch} compact />
                </div>
              </article>
            );
          })}
        </div>
        <BlueprintShelf state={state} />
      </Section>
      )}

      {(view === 'craft' || view === 'build') && (
      <Section
        title="Üretim kuyruğu"
        subtitle={
          crafters.length > 0
            ? `Gündüz atölyede çalışanlar: ${crafters.map((c) => c.name).join(', ')}.`
            : 'Üretimin ilerlemesi için Sığınak sekmesinden en az bir kişiye gündüz "Atölye" görevi ver.'
        }
        aside={<Chip tone={work > 0 ? 'good' : 'warn'}>Yarınki iş gücü: {work} puan</Chip>}
      >
        {state.craftQueue.length === 0 ? (
          <p className="muted small empty-queue-line">Kuyruk boş. Aşağıdaki tariflerden iş ekle.</p>
        ) : (
          <ol className="queue-cards" data-fly="queue">
            {state.craftQueue.map((job, i) => {
              const r = RECIPES_BY_ID[job.recipeId]!;
              const pct = Math.min(100, Math.round((job.progress / r.work) * 100));
              return (
                <li key={i} className="card queue-item">
                  {r.output.kind === 'structure' ? (
                    <img className="queue-struct-img" src={STRUCTURE_IMAGES[r.output.structure]} alt={r.name} />
                  ) : (
                    <ItemThumb item={r.output.item} size={46} qty={r.output.qty} />
                  )}
                  <div className="queue-info">
                    <div className="inline-icon">
                      <span className="mono muted">#{i + 1}</span>
                      <strong>{r.name}</strong>
                      <span className="muted small mono">
                        ({job.progress}/{r.work} iş puanı)
                      </span>
                    </div>
                    <div className="meter-bar">
                      <div className="meter-fill ok" style={{ width: `${Math.max(6, pct)}%` }} />
                    </div>
                  </div>
                  <button className="small" onClick={() => dispatch({ type: 'cancelCraft', index: i })}>
                    İptal (iade al)
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {state.craftQueue.length > 0 && work === 0 && (
          <p className="warning">Kimse gündüz "Atölye" görevinde değil! Kuyruktaki işler yarın ilerlemeyecek.</p>
        )}
      </Section>
      )}

      {(view === 'craft') && (
      <Section
        title="Tarifler"
        subtitle="Yeşil çerçeveli malzemeler depoda yeterli, kırmızı olanlar eksik."
        aside={
          <div className="recipe-filter">
          <Segmented<RecipeFilter>
            value={recipeFilter}
            options={[
              { value: 'all', label: `Tümü (${RECIPES.length})` },
              {
                value: 'appliances',
                label: `Ev Aletleri (${RECIPES.filter((r) => matchRecipeFilter(r, 'appliances')).length})`,
              },
              {
                value: 'structures',
                label: `Yapılar (${RECIPES.filter((r) => matchRecipeFilter(r, 'structures')).length})`,
              },
              {
                value: 'provisions',
                label: `Gıda, Su & Yakıt (${RECIPES.filter((r) => matchRecipeFilter(r, 'provisions')).length})`,
              },
              {
                value: 'gear',
                label: `Çanta & Ekipman (${RECIPES.filter((r) => matchRecipeFilter(r, 'gear')).length})`,
              },
            ]}
            onChange={(f) => {
              setRecipeFilter(f);
              setQuery('');
              setFocusItem(null);
            }}
          />
          </div>
        }
      >
        <div className="recipe-toolbar">
          <input
            type="search"
            className="recipe-search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setFocusItem(null);
            }}
            placeholder="Ara: tarif, malzeme ya da sonuç (ör. su, pil, bıçak)"
            aria-label="Tariflerde ara"
          />
          {searching && (
            <span className="small muted">
              {visibleRecipes.length} tarif
              {query && (
                <button type="button" className="text-btn" onClick={() => setQuery('')}>
                  {' '}
                  · temizle
                </button>
              )}
            </span>
          )}
        </div>
        {focusItem && (
          <FocusBanner
            state={state}
            item={focusItem}
            dispatch={dispatch}
            onClear={() => setFocusItem(null)}
            onInspectItem={onInspectItem}
            onJumpToMap={onJumpToMap}
          />
        )}
        {searching && visibleRecipes.length === 0 && (
          <p className="muted small recipe-empty">Bu aramayla eşleşen tarif yok. Eşyayı envanterde aramayı dene.</p>
        )}
        <RecipeGroups
          recipes={visibleRecipes}
          state={state}
          openAll={searching}
          render={(r) => {
            const blocker = craftBlocker(state, r.id);
            const inputs = Object.entries(r.inputs) as [ItemId, number][];
            return (
              <div key={r.id} className={`card recipe-card ${blocker ? 'blocked' : 'craftable'}`}>
                <div className="recipe-top">
                  {r.output.kind === 'structure' ? (
                    <button
                      type="button"
                      className="struct-open recipe-struct-btn"
                      onClick={() => r.output.kind === 'structure' && setInspectedStructure(r.output.structure)}
                      aria-label={`${r.name}: yapı panelini aç`}
                    >
                      <img className="recipe-struct-art" src={STRUCTURE_IMAGES[r.output.structure]} alt={r.name} />
                    </button>
                  ) : (
                    <ItemThumb item={r.output.item} size={58} qty={r.output.qty} />
                  )}
                  <div className="recipe-title-col">
                    <div className="recipe-head">
                      <strong>{r.name}</strong>
                      <span className="mono muted small">{r.work} iş</span>
                    </div>
                    <p className="muted small">
                      {r.output.kind === 'structure'
                        ? STRUCTURES[r.output.structure].description
                        : `Sonuç: ${r.output.qty} adet ${ITEMS[r.output.item].name}`}
                    </p>
                    {r.output.kind === 'item' && (
                      <RecipeOutputHint item={r.output.item} onInspect={onInspectItem} />
                    )}
                    {r.requires && (
                      <div className="small muted">
                        İstasyon:{' '}
                        <span className={(state.structures[r.requires] ?? 0) > 0 ? 'good-text' : 'bad-text'}>
                          {STRUCTURES[r.requires].name}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="recipe-ingredients">
                  {inputs.map(([itemId, need]) => {
                    const have = count(state.inventory, itemId);
                    const ok = have >= need;
                    return (
                      <button
                        key={itemId}
                        type="button"
                        className={`ingredient-chip ${ok ? 'ok' : 'missing'} ${focusItem === itemId ? 'is-focus' : ''}`}
                        onClick={() => focusOn(itemId)}
                        title={`${ITEMS[itemId].name}: depoda ${have}, gereken ${need}. Tıkla: bu malzemeyi yapan ve kullanan tarifler, nerede bulunduğu.`}
                      >
                        <ItemThumb item={itemId} size={30} />
                        <span>
                          {ITEMS[itemId].name}{' '}
                          <strong className="mono">
                            {have}/{need}
                          </strong>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  // Köprü: eksik malzeme atölyede şimdi yapılabiliyorsa tek tıkla önce onu kuyruğa ekle.
                  const bridge = inputs
                    .filter(([id, need]) => count(state.inventory, id) < need)
                    .map(([id]) => ({ id, recipe: findRecipesProducing(id).find((p) => !craftBlocker(state, p.id)) }))
                    .find((x) => x.recipe);
                  if (!bridge?.recipe) return null;
                  return (
                    <button
                      type="button"
                      className="small soft recipe-bridge"
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: bridge.recipe!.id })}
                      title={`${ITEMS[bridge.id].name} eksik; atölyede şimdi yapılabilir.`}
                    >
                      ↳ Önce yap: {bridge.recipe.name}
                    </button>
                  );
                })()}

                <button
                  className={blocker ? 'small' : 'small soft'}
                  data-guide={blocker ? undefined : 'craft-ready'}
                  disabled={!!blocker}
                  title={blocker ?? ''}
                  onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                >
                  {blocker ?? '+ Kuyruğa ekle'}
                </button>
              </div>
            );
          }}
        />
      </Section>
      )}
      <Drawer open={!!inspectedStructure} onClose={closeStructure} label={shownStructure ? STRUCTURES[shownStructure].name : 'Yapı'}>
        {shownStructure && (
          <SlotPanel state={state} id={shownStructure} dispatch={dispatch} onOpenWorkshop={closeStructure} />
        )}
      </Drawer>
    </div>
  );
}

/** Tarif kartında çıktının zincirdeki yeri: ara ürünse neye girdiği, son ürünse ne işe yaradığı. */
function RecipeOutputHint({ item, onInspect }: { item: ItemId; onInspect?: (item: ItemId) => void }) {
  const tier = itemTier(item);
  const next = itemLinks(item).usedIn;
  const text =
    tier === 'intermediate'
      ? `Ara ürün → ${[...new Set(next.map(recipeOutputName))].slice(0, 3).join(', ')}${next.length > 3 ? '…' : ''}`
      : (itemUses(item)[0] ?? '');
  if (!text) return null;
  return (
    <p className={`small recipe-hint tier-${tier}`}>
      {onInspect ? (
        <button type="button" className="text-btn" onClick={() => onInspect(item)}>
          {text}
        </button>
      ) : (
        text
      )}
    </p>
  );
}

const READINESS_GROUPS: { id: RecipeReadiness; title: string; hint: string; open: boolean }[] = [
  { id: 'ready', title: 'Şimdi yapılabilir', hint: 'Malzeme ve istasyon hazır; kuyruğa ekleyebilirsin.', open: true },
  { id: 'near', title: 'Tek eksik kaldı', hint: 'Bir malzeme ya da istasyon eksik; bu gece aranacak şey bu olabilir.', open: false },
  { id: 'far', title: 'Henüz uzak', hint: 'Birden fazla eksik var.', open: false },
  { id: 'done', title: 'Tamamlanan yapılar', hint: 'Azami sayıda kurulu.', open: false },
];

/** Tarifleri "şimdi ne yapabilirim" sırasına göre gruplar; uzak olanlar kapalı başlar. */
function RecipeGroups({
  recipes,
  state,
  render,
  openAll = false,
}: {
  recipes: Recipe[];
  state: GameState;
  render: (r: Recipe) => ReactNode;
  /** Aramada eşleşen her şey görünsün diye tüm gruplar açık. */
  openAll?: boolean;
}) {
  const byGroup = new Map<RecipeReadiness, Recipe[]>();
  for (const r of recipes) {
    const g = recipeReadiness(state, r);
    byGroup.set(g, [...(byGroup.get(g) ?? []), r]);
  }
  return (
    <div className="recipe-groups">
      {READINESS_GROUPS.map((g) => {
        const list = byGroup.get(g.id) ?? [];
        if (list.length === 0) {
          return g.id === 'ready' && !openAll ? (
            <p key={g.id} className="muted small recipe-empty">
              Şu an elindeki malzemeyle yapılabilecek bir tarif yok. Aşağıda tek eksiği kalanlara bak.
            </p>
          ) : null;
        }
        return (
          <details
            key={g.id}
            className={`recipe-group group-${g.id}`}
            open={openAll || (g.id === 'near' ? (byGroup.get('ready') ?? []).length === 0 : g.open)}
          >
            <summary>
              <strong>{g.title}</strong> <span className="mono small muted">({list.length})</span>
              <span className="small muted recipe-group-hint">{g.hint}</span>
            </summary>
            <div className="grid">{list.map((r) => <Fragment key={r.id}>{render(r)}</Fragment>)}</div>
          </details>
        );
      })}
    </div>
  );
}

/** Seçili malzemenin özeti: stok, nerede bulunur, nasıl yapılır; envanterdeki zincire ve haritaya köprü. */
function FocusBanner({
  state,
  item,
  dispatch,
  onClear,
  onInspectItem,
  onJumpToMap,
}: {
  state: GameState;
  item: ItemId;
  dispatch: Dispatch;
  onClear: () => void;
  onInspectItem?: (item: ItemId) => void;
  onJumpToMap?: () => void;
}) {
  const have = count(state.inventory, item);
  const sources = findItemSources(item);
  const makers = findRecipesProducing(item);
  return (
    <div className="card focus-banner" role="status">
      <ItemThumb item={item} size={52} qty={have} dimmed={have === 0} />
      <div className="focus-body">
        <div className="focus-head">
          <strong>{ITEMS[item].name}</strong>
          <span className="small muted">depoda {have} · aşağıda bunu yapan ve kullanan tarifler</span>
        </div>
        <div className="small focus-line">
          <span className="muted">Bulunur: </span>
          {sources.length === 0
            ? 'yalnız atölyede yapılır'
            : sources.slice(0, 4).map((loc, i) => (
                <span key={loc.id}>
                  {i > 0 && ', '}
                  <button type="button" className="text-btn" onClick={onJumpToMap}>
                    {loc.name}
                  </button>{' '}
                  <span className="muted">({riskLabel(loc.risk).toLocaleLowerCase('tr')})</span>
                </span>
              ))}
          {sources.length > 4 && <span className="muted"> +{sources.length - 4}</span>}
        </div>
        {makers.length > 0 && (
          <div className="focus-makers">
            {makers.map((r) => {
              const blocker = craftBlocker(state, r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={blocker ? 'small' : 'small soft'}
                  disabled={!!blocker}
                  title={blocker ?? 'Kuyruğa ekle'}
                  onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                >
                  + {r.name}
                  {blocker ? ` (${blocker.toLocaleLowerCase('tr')})` : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="focus-actions">
        {onInspectItem && (
          <button type="button" className="small" onClick={() => onInspectItem(item)}>
            Envanterde aç
          </button>
        )}
        <button type="button" className="small" onClick={onClear} aria-label="Seçimi kaldır">
          ✕
        </button>
      </div>
    </div>
  );
}
