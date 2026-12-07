import {
  CATEGORY_NAMES,
  ENGINEERING_BLUEPRINTS,
  ITEMS,
  ITEM_IDS,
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
  sellPrice,
  totalUnits,
  type EngineeringBlueprint,
  type GameState,
  type ItemCategory,
  type ItemId,
  type Recipe,
  type StructureId,
} from '@kusatma/rules';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { useLatest } from '../fx';
import { STRUCTURE_IMAGES } from '../art';
import { expectedWork, recipeReadiness, type RecipeReadiness } from '../plan';
import { itemUses } from '../inventory';
import { itemLinks, itemTier, recipeOutputName } from '../itemGraph';
import type { Dispatch } from '../store';
import { CategoryIcon } from './icons';
import { Drawer } from './Drawer';
import { SlotPanel } from './SlotPanel';
import { BlueprintShelf, LevelBadge, UpgradeBlock } from './Upgrades';
import {
  ITEM_FLAVOR,
  ItemThumb,
  StructureThumb,
  findItemSources,
  findRecipesProducing,
  findRecipesUsing,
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
  'crowbar',
  'lockpick',
  'flashlight',
  'shovel',
  'nightScope',
];

const COMBINABLE_COMPONENTS: ItemId[] = [
  'scrap',
  'parts',
  'electronics',
  'cloth',
  'chemicals',
  'wood',
  'battery',
  'cleanWater',
];

const UPGRADEABLE_WEAPONS: { id: 'knife' | 'pistol' | 'rifle'; label: string; bonusDesc: string }[] = [
  { id: 'knife', label: 'Bıçak Modifikasyonu', bonusDesc: 'Sertleştirilmiş çelik ağız (+0.7 Savaş Gücü)' },
  { id: 'pistol', label: 'Tabanca Modifikasyonu', bonusDesc: 'Gece nişangahı ve tetik ayarı (+1.0 Savaş Gücü)' },
  { id: 'rifle', label: 'Tüfek Modifikasyonu', bonusDesc: 'Dürbün ve dengeleyici kundak (+1.5 Savaş Gücü)' },
];

export type WorkshopView = 'craft' | 'build' | 'design' | 'stash' | 'gear';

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
  const [showEmpty, setShowEmpty] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItemId>('tacticalPack');
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilter>('all');
  const [slotA, setSlotA] = useState<ItemId>('cloth');
  const [slotB, setSlotB] = useState<ItemId>('parts');
  const [slotC, setSlotC] = useState<ItemId>('scrap');
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const shownStructure = useLatest(inspectedStructure);
  const closeStructure = useCallback(() => setInspectedStructure(null), []);

  const categories = Object.keys(CATEGORY_NAMES) as ItemCategory[];
  const work = expectedWork(state);
  const crafters = activeCharacters(state).filter((c) => c.orders.day.kind === 'craft' && !isBroken(c));

  const inspectedDef = ITEMS[selectedItem];
  const inspectedQty = count(state.inventory, selectedItem);
  const inspectedSources = findItemSources(selectedItem);
  const usedIn = findRecipesUsing(selectedItem);
  const producedBy = findRecipesProducing(selectedItem);

  const visibleRecipes = RECIPES.filter((r) => matchRecipeFilter(r, recipeFilter));
  const powerBalance = dailyPowerBalance(state);
  const ownedEquipment = DURABLE_EQUIPMENT.filter((id) => count(state.inventory, id) > 0);
  const hasWorkbench = (state.structures.workbench ?? 0) > 0;

  // Component Combiner matching logic
  const selectedSet = new Set<ItemId>([slotA, slotB, slotC]);
  const matchedBlueprint: EngineeringBlueprint | null =
    ENGINEERING_BLUEPRINTS.find((bp) => bp.components.every((c) => selectedSet.has(c))) ?? null;

  const loadBlueprintIntoCombiner = (bp: EngineeringBlueprint) => {
    setSlotA(bp.components[0]);
    setSlotB(bp.components[1]);
    setSlotC(bp.components[2]);
  };

  return (
    <div className="stack">
      {/* Strategic Engineering, Component Combiner & Home Appliance Design Lab */}
      {(view === 'design') && (
      <Section
        title="Tasarım tezgâhı"
        subtitle="Eldeki ham maddeleri ve mekanik/elektronik parçaları birleştirerek sığınak için yeni ev aletleri, çanta genişletmeleri ve taktik cihazlar tasarla."
        aside={
          <div className="chips">
            <Chip tone={hasWorkbench ? 'good' : 'bad'}>
              {hasWorkbench ? 'Atölye Tezgahı Hazır' : 'Atölye Tezgahı Gerekli'}
            </Chip>
            <Chip tone={work > 0 ? 'good' : 'warn'}>Günlük Mühendislik Gücü: {work} iş puanı</Chip>
          </div>
        }
      >
        <div className="engineering-lab-layout">
          {/* Left: Interactive 3-Slot Component Combiner */}
          <div className="card combiner-card">
            <div className="section-head">
              <h4>Parça birleştirme (3 bileşen seç)</h4>
              <span className="mono small muted">Kombinasyon Analizi</span>
            </div>
            <p className="muted small">
              Üç bileşen slotuna malzeme yerleştirerek hangi ev aleti veya taktik ekipmanın üretilebileceğini test et; ya da sağdaki şemalardan birine tıklayarak parçaları otomatik diz.
            </p>

            <div className="combiner-slots-row">
              {[
                { label: '1. Parça / Madde', value: slotA, setValue: setSlotA },
                { label: '2. Parça / Madde', value: slotB, setValue: setSlotB },
                { label: '3. Parça / Madde', value: slotC, setValue: setSlotC },
              ].map((s, idx) => (
                <div key={idx} className="combiner-slot-box">
                  <span className="mono small muted">{s.label}</span>
                  <div className="combiner-slot-visual">
                    <ItemThumb item={s.value} size={46} qty={count(state.inventory, s.value)} dimmed={count(state.inventory, s.value) === 0} />
                    <select value={s.value} onChange={(e) => s.setValue(e.target.value as ItemId)}>
                      {COMBINABLE_COMPONENTS.map((cid) => (
                        <option key={cid} value={cid}>
                          {ITEMS[cid].name} (Stok: {count(state.inventory, cid)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            {matchedBlueprint ? (
              <div className="combiner-result-box matched">
                <div className="combiner-result-art">
                  {RECIPES_BY_ID[matchedBlueprint.recipeId]?.output.kind === 'structure' ? (
                    <img
                      src={
                        STRUCTURE_IMAGES[
                          (RECIPES_BY_ID[matchedBlueprint.recipeId]!.output as { kind: 'structure'; structure: StructureId })
                            .structure
                        ]
                      }
                      alt={matchedBlueprint.name}
                    />
                  ) : (
                    <ItemThumb
                      item={
                        (RECIPES_BY_ID[matchedBlueprint.recipeId]!.output as { kind: 'item'; item: ItemId; qty: number })
                          .item
                      }
                      size={68}
                    />
                  )}
                </div>
                <div className="combiner-result-body">
                  <span className="mono small accent-text">EŞLEŞEN TASARIM ŞEMASI BULUNDU</span>
                  <h4>{matchedBlueprint.name}</h4>
                  <p className="small muted">{matchedBlueprint.summary}</p>
                  <div className="small good-text">Stratejik Etki: {matchedBlueprint.strategicRole}</div>
                  <div className="recipe-ingredients">
                    {(Object.entries(matchedBlueprint.inputs) as [ItemId, number][]).map(([iid, need]) => {
                      const have = count(state.inventory, iid);
                      return (
                        <span key={iid} className={`ingredient-chip ${have >= need ? 'ok' : 'missing'}`}>
                          <ItemThumb item={iid} size={24} />
                          <span>
                            {ITEMS[iid].name} <strong className="mono">{have}/{need}</strong>
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="combiner-result-cta">
                  {(() => {
                    const blocker = craftBlocker(state, matchedBlueprint.recipeId);
                    return (
                      <button
                        type="button"
                        className={blocker ? 'small' : 'primary'}
                        disabled={!!blocker}
                        onClick={() => dispatch({ type: 'enqueueCraft', recipeId: matchedBlueprint.recipeId })}
                      >
                        {blocker ?? '+ Tasarımı Üretim Kuyruğuna Ekle'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div className="combiner-result-box empty">
                <span className="muted small">
                  Seçilen 3 bileşen ({ITEMS[slotA].name} + {ITEMS[slotB].name} + {ITEMS[slotC].name}) için doğrudan bir mühendislik şeması yok. Sağdaki şemalardan birini seçerek gerekli parçaları yükleyebilirsin.
                </span>
              </div>
            )}
          </div>

          {/* Right: 8 Engineering & Home Appliance Blueprints */}
          <div className="card blueprints-catalog-card">
            <div className="section-head">
              <h4>Ev Aletleri ve Taktik Ekipman Şemaları ({ENGINEERING_BLUEPRINTS.length})</h4>
              <span className="mono small muted">Şemaya tıkla → Tezgaha yükle</span>
            </div>
            <div className="blueprint-grid">
              {ENGINEERING_BLUEPRINTS.map((bp) => {
                const recipe = RECIPES_BY_ID[bp.recipeId]!;
                const blocker = craftBlocker(state, bp.recipeId);
                const isSelected = matchedBlueprint?.id === bp.id;
                const isBuiltStructure =
                  recipe.output.kind === 'structure' &&
                  (state.structures[recipe.output.structure] ?? 0) >= STRUCTURES[recipe.output.structure].max;

                return (
                  <div
                    key={bp.id}
                    className={`blueprint-item ${isSelected ? 'selected' : ''} ${isBuiltStructure ? 'completed' : ''}`}
                    onClick={() => loadBlueprintIntoCombiner(bp)}
                  >
                    <div className="blueprint-item-head">
                      <strong>{bp.name}</strong>
                      <Chip tone={isBuiltStructure ? 'good' : blocker ? 'neutral' : 'warn'}>
                        {isBuiltStructure ? 'Kurulu' : blocker ? 'Parça Eksik' : 'Üretilebilir'}
                      </Chip>
                    </div>
                    <div className="small good-text">{bp.strategicRole}</div>
                    <div className="blueprint-item-foot">
                      <span className="mono small muted">
                        Bileşenler: {bp.components.map((c) => ITEMS[c].name).join(' + ')}
                      </span>
                      <button
                        type="button"
                        className={blocker ? 'small' : 'small soft'}
                        disabled={!!blocker}
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch({ type: 'enqueueCraft', recipeId: bp.recipeId });
                        }}
                      >
                        {isBuiltStructure ? 'Tamamlandı' : blocker ?? '+ Üret'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Section>
      )}

      {(view === 'stash') && (
      <Section
        title="Depo"
        subtitle="Detaylarını, hangi gece bölgelerinde bulunduğunu ve tariflerini görmek için bir eşyaya tıkla."
        aside={
          <div className="row no-margin">
            <span className="mono muted small">Toplam {totalUnits(state.inventory)} birim</span>
            <button type="button" className="small" onClick={() => setShowEmpty((v) => !v)}>
              {showEmpty ? 'Sadece stoktakiler' : `Tüm eşyaları göster (${ITEM_IDS.length})`}
            </button>
          </div>
        }
      >
        {/* Selected Item Field Guide Inspector */}
        <div className="card item-inspector">
          <ItemThumb item={selectedItem} size={84} qty={inspectedQty} dimmed={inspectedQty === 0} />

          <div className="item-inspector-body">
            <div className="item-inspector-head">
              <div>
                <h3>{inspectedDef.name}</h3>
                <span className="muted small">{CATEGORY_NAMES[inspectedDef.category]}</span>
              </div>
              <div className="chips">
                <Chip tone={inspectedQty > 0 ? 'good' : 'neutral'}>Stok: {inspectedQty}</Chip>
                <Chip tone="warn">Takas değeri: +{sellPrice(state, selectedItem)}</Chip>
                {inspectedDef.nutrition && <Chip tone="good">Doyuruculuk: +{inspectedDef.nutrition}</Chip>}
                {inspectedDef.slotBonus && <Chip tone="good">Çanta Kapasitesi: +{inspectedDef.slotBonus} Slot</Chip>}
                {DURABLE_EQUIPMENT.includes(selectedItem) && (
                  <Chip tone={itemDurability(state, selectedItem) >= 50 ? 'good' : 'warn'}>
                    Dayanıklılık: %{itemDurability(state, selectedItem)}
                  </Chip>
                )}
              </div>
            </div>

            <p className="muted small">{ITEM_FLAVOR[selectedItem]}</p>

            <div className="item-inspector-links">
              <div>
                <span className="mono small muted">BULUNDUĞU BÖLGELER: </span>
                {inspectedSources.length === 0 ? (
                  <span className="small muted">Yalnızca sığınakta üretilir / tasarlanır</span>
                ) : (
                  inspectedSources.map((loc, idx) => (
                    <span key={loc.id} className="small">
                      {idx > 0 && ' · '}
                      <button type="button" className="text-btn" onClick={onJumpToMap}>
                        {loc.name}
                      </button>{' '}
                      <span className="muted">({riskLabel(loc.risk).toLowerCase()})</span>
                    </span>
                  ))
                )}
              </div>

              {(producedBy.length > 0 || usedIn.length > 0) && (
                <div className="small">
                  {producedBy.length > 0 && (
                    <span>
                      <span className="mono muted">ÜRETİM: </span>
                      {producedBy.map((r) => {
                        const blocker = craftBlocker(state, r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            className="small"
                            disabled={!!blocker}
                            title={blocker ?? 'Hemen kuyruğa ekle'}
                            onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                          >
                            + {r.name} ({r.work} iş)
                          </button>
                        );
                      })}
                    </span>
                  )}
                  {usedIn.length > 0 && (
                    <span className="muted">
                      {producedBy.length > 0 ? ' · ' : ''}
                      <span className="mono">KULLANILDIĞI TARİFLER: </span>
                      {usedIn.map((r) => r.name).join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Categorized Illustrated Inventory Grid */}
        <div className="stash-categories">
          {categories.map((cat) => {
            const catItems = ITEM_IDS.filter(
              (id) => ITEMS[id].category === cat && (showEmpty || count(state.inventory, id) > 0),
            );
            return (
              <div key={cat} className="card category-card">
                <header className="category-head">
                  <CategoryIcon category={cat} size={16} />
                  <h4>{CATEGORY_NAMES[cat]}</h4>
                </header>
                {catItems.length === 0 ? (
                  <p className="muted small">Stokta yok</p>
                ) : (
                  <div className="stash-slots">
                    {catItems.map((id) => {
                      const qty = count(state.inventory, id);
                      const isSel = id === selectedItem;
                      const isDurable = DURABLE_EQUIPMENT.includes(id);
                      const dur = isDurable ? itemDurability(state, id) : 100;
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`stash-slot ${isSel ? 'selected' : ''} ${qty === 0 ? 'empty' : ''}`}
                          onClick={() => setSelectedItem(id)}
                        >
                          <ItemThumb item={id} size={48} qty={qty} dimmed={qty === 0} />
                          <div className="stash-slot-meta">
                            <strong>{ITEMS[id].name}</strong>
                            <span className="muted small mono">
                              {ITEMS[id].slotBonus
                                ? `+${ITEMS[id].slotBonus} Çanta Slotu`
                                : ITEMS[id].nutrition
                                  ? `+${ITEMS[id].nutrition} tok`
                                  : isDurable
                                    ? `Dayanım %${dur}`
                                    : `Değer ${sellPrice(state, id)}`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>
      )}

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
          <div className="card empty-queue muted">
            Üretim kuyruğu boş. Yukarıdaki Parça Birleştirme Tezgahından veya aşağıdaki tariflerden iş ekleyebilirsin.
          </div>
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
            onChange={setRecipeFilter}
          />
        }
      >
        <RecipeGroups
          recipes={visibleRecipes}
          state={state}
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
                        className={`ingredient-chip ${ok ? 'ok' : 'missing'}`}
                        onClick={() => (onInspectItem ? onInspectItem(itemId) : setSelectedItem(itemId))}
                        title={`${ITEMS[itemId].name}: Depoda ${have} adet var, ${need} adet gerekiyor. Nereden bulunur, neye yarar: tıkla.`}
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
}: {
  recipes: Recipe[];
  state: GameState;
  render: (r: Recipe) => ReactNode;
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
          return g.id === 'ready' ? (
            <p key={g.id} className="muted small recipe-empty">
              Şu an elindeki malzemeyle yapılabilecek bir tarif yok. Aşağıda tek eksiği kalanlara bak.
            </p>
          ) : null;
        }
        return (
          <details
            key={g.id}
            className={`recipe-group group-${g.id}`}
            open={g.id === 'near' ? (byGroup.get('ready') ?? []).length === 0 : g.open}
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
