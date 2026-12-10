import {
  ARCHETYPES,
  ITEMS,
  RECIPES_BY_ID,
  STRUCTURES,
  STRUCTURE_UPGRADES,
  SURVIVAL,
  WEATHER_LABELS,
  activeCharacters,
  count,
  craftBlocker,
  dailyFoodUse,
  filterPassive,
  rainYieldRange,
  recipeBonus,
  roomClimate,
  structureLevel,
  weatherOn,
  type GameState,
  type ItemId,
  type RationPolicy,
} from '@kusatma/rules';
import { ARCHETYPE_PORTRAITS, STRUCTURE_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';
import { LevelBadge, UpgradeBlock } from './Upgrades';

const FOOD_ORDER: ItemId[] = ['meal', 'canned', 'vegetables', 'rawFood'];

const KITCHEN_RECIPES: {
  id: 'cook_meal' | 'cook_veggie_stew' | 'can_food';
  icon: string;
  label: string;
  desc: string;
}[] = [
  {
    id: 'cook_meal',
    icon: '🍲',
    label: 'Sıcak Yemek Pişir',
    desc: 'Çiğ gıdayı ocakta kaynatarak besleyici ve moral veren sıcak yemeğe dönüştürür.',
  },
  {
    id: 'cook_veggie_stew',
    icon: '🥘',
    label: 'Sebze Yahnisi Pişir',
    desc: 'Bahçe sebzelerinden bereketli tencere yemeği pişirir.',
  },
  {
    id: 'can_food',
    icon: '🥫',
    label: 'Konserve Kapat',
    desc: 'Çiğ yiyeceği steril kavanozlara kapatıp bozulmayan konserve yapar.',
  },
];

const WATER_RECIPES: {
  id: 'filter_water' | 'filter_water_charcoal';
  icon: string;
  label: string;
  desc: string;
}[] = [
  {
    id: 'filter_water',
    icon: '💧',
    label: 'Kirli Suyu Filtrele',
    desc: 'Su filtresinden geçirerek 2 kirli suyu anında 2 temiz içme suyuna arıtır.',
  },
  {
    id: 'filter_water_charcoal',
    icon: '🔥',
    label: 'Kömürle Su Süz',
    desc: 'Odun kömürü kullanarak 2 kirli suyu hızla 2 temiz suya dönüştürür.',
  },
];

const RATION_LABELS: Record<RationPolicy, string> = { generous: 'Doyurucu', measured: 'Ölçülü', strict: 'Kısıntı' };
const RATION_HINTS: Record<RationPolicy, string> = {
  generous: 'Herkes her gün yer. Moral +2, ama porsiyonun bir kısmı boşa gider: yiyecek çabuk biter.',
  measured: 'Açlık 40\'a gelince yenir; porsiyon boşa gitmez, kimse orta açlığa düşmez. Yiyecek bitince tampon az.',
  strict: 'Küçük porsiyon: yiyecek %25 daha uzun gider. Bedeli her gün moral −3, yorgunluk +4 ve atölyede %20 yavaş iş.',
};

/** Tayın düzeni: yiyecek ile moral/iş gücü arasındaki denge. Kendi tayınını seçen kişi düzenin dışındadır. */
function RationPicker({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const policy: RationPolicy = state.rationPolicy ?? 'measured';
  const totalFood = FOOD_ORDER.reduce((sum, id) => sum + count(state.inventory, id), 0);
  const use = dailyFoodUse(state);
  const days = use > 0 ? Math.floor(totalFood / use) : null;
  return (
    <div className="kw-ration" role="group" aria-label="Tayın düzeni">
      <span className="kw-ration-label">Tayın düzeni</span>
      <div className="seg" role="radiogroup" aria-label="Tayın düzeni">
        {(['generous', 'measured', 'strict'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={policy === p}
            className={`seg-btn ${policy === p ? 'on' : ''}`}
            title={RATION_HINTS[p]}
            onClick={() => dispatch({ type: 'setRationPolicy', policy: p })}
          >
            {RATION_LABELS[p]}
          </button>
        ))}
      </div>
      <span className="kw-ration-note small">
        {RATION_HINTS[policy]}{' '}
        <strong className="mono">
          ~{use.toLocaleString('tr-TR')} porsiyon/gün{days !== null ? ` · ${days} gün yeter` : ''}
        </strong>
      </span>
    </div>
  );
}

export function KitchenWaterPanel({
  state,
  dispatch,
  compact = false,
}: {
  state: GameState;
  dispatch: Dispatch;
  compact?: boolean;
}) {
  const crew = activeCharacters(state);
  const stoveCount = state.structures.stove ?? 0;
  const stoveLvl = structureLevel(state, 'stove');
  const stoveTierName =
    stoveLvl === 0
      ? 'Kurulu değil'
      : stoveLvl === 1
        ? 'Seviye 1 · Tüp Ocak'
        : stoveLvl === 2
          ? STRUCTURE_UPGRADES.stove?.[0]?.name ?? 'Seviye 2 · Çift Gözlü Ocak'
          : STRUCTURE_UPGRADES.stove?.[1]?.name ?? 'Seviye 3 · Sahra Mutfağı';

  const rainCount = state.structures.rainCollector ?? 0;
  const filterCount = state.structures.waterFilter ?? 0;
  const filterLvl = structureLevel(state, 'waterFilter');

  const weather = weatherOn(state, state.day);
  const [rainMin, rainMax] = rainYieldRange(state, roomClimate(state).burn > 0);
  const expectedRainTonight = rainMax;
  const expectedRainText =
    rainMax === 0 ? '0' : rainMin === rainMax ? `+${rainMax}` : `+${rainMin}–${rainMax}`;
  const passiveFilterTonight = filterCount > 0 ? filterPassive(state) : 0;

  const buildStoveBlocker = craftBlocker(state, 'build_stove');
  const buildRainBlocker = craftBlocker(state, 'build_rainCollector');
  const buildFilterBlocker = craftBlocker(state, 'build_waterFilter');

  return (
    <div className={`kitchen-water-panel ${compact ? 'is-compact' : ''}`}>
      {/* ÜST ÖZET: STOKLAR VE HIZLI BESLEME ŞERİDİ */}
      <section className="kw-crew-strip card">
        <div className="kw-section-head">
          <div>
            <h3>🍽 Ekip Beslenme &amp; Su İçirme</h3>
            <p className="muted small no-margin">
              Tıkladığın anda seçtiğin kişi konserve/pişmiş yemeği yer veya suyunu içer; sahnede mutfağa ve su odasına yönelir.
            </p>
          </div>
          <div className="kw-stock-pills">
            {FOOD_ORDER.map((id) => (
              <span key={id} className={`kw-stock-pill ${count(state.inventory, id) > 0 ? 'has-stock' : 'empty'}`}>
                <ItemThumb item={id} size={22} />
                <span>{ITEMS[id].name}</span>
                <strong className="mono">{count(state.inventory, id)}</strong>
              </span>
            ))}
            <span className={`kw-stock-pill water ${count(state.inventory, 'cleanWater') > 0 ? 'has-stock' : 'empty'}`}>
              <ItemThumb item="cleanWater" size={22} />
              <span>Temiz Su</span>
              <strong className="mono">{count(state.inventory, 'cleanWater')}</strong>
            </span>
            <span className={`kw-stock-pill dirty ${count(state.inventory, 'dirtyWater') > 0 ? 'has-stock' : 'empty'}`}>
              <ItemThumb item="dirtyWater" size={22} />
              <span>Kirli Su</span>
              <strong className="mono">{count(state.inventory, 'dirtyWater')}</strong>
            </span>
          </div>
        </div>

        <RationPicker state={state} dispatch={dispatch} />

        <div className="kw-crew-grid">
          {crew.map((c) => {
            const hungry = c.hunger >= 50;
            const thirsty = c.thirst >= 50;
            const cleanQty = count(state.inventory, 'cleanWater');
            const dirtyQty = count(state.inventory, 'dirtyWater');
            return (
              <div
                key={c.id}
                className={`kw-person-card ${hungry || thirsty ? 'needs-attention' : ''}`}
              >
                <div className="kw-person-top">
                  <img
                    className="kw-person-avatar"
                    src={ARCHETYPE_PORTRAITS[c.archetype]}
                    alt={c.name}
                  />
                  <div className="kw-person-info">
                    <strong>{c.name}</strong>
                    <span className="muted small">{ARCHETYPES[c.archetype].name}</span>
                    {c.lastPoseAction && (
                      <span className="kw-pose-tag">{c.lastPoseAction.label}</span>
                    )}
                  </div>
                  <div className="kw-person-meters">
                    <span className={`kw-need-chip ${c.hunger >= 70 ? 'bad' : c.hunger >= 45 ? 'warn' : 'ok'}`}>
                      🍽 Açlık: <strong>{Math.round(c.hunger)}</strong>
                    </span>
                    <span className={`kw-need-chip ${c.thirst >= 70 ? 'bad' : c.thirst >= 45 ? 'warn' : 'ok'}`}>
                      💧 Susuzluk: <strong>{Math.round(c.thirst)}</strong>
                    </span>
                  </div>
                </div>

                <div className="kw-person-actions">
                  {FOOD_ORDER.map((foodId) => {
                    const qty = count(state.inventory, foodId);
                    const def = ITEMS[foodId];
                    const icon =
                      foodId === 'meal'
                        ? '🍲'
                        : foodId === 'canned'
                          ? '🥫'
                          : foodId === 'vegetables'
                            ? '🥕'
                            : '🥩';
                    return (
                      <button
                        key={foodId}
                        type="button"
                        className={`small kw-feed-btn ${qty > 0 && hungry ? 'primary' : ''}`}
                        disabled={qty <= 0}
                        onClick={() => dispatch({ type: 'useItem', item: foodId, charId: c.id })}
                        title={`${def.name} yedir (Açlık −${def.nutrition ?? 25})`}
                      >
                        {icon} {def.name} ({qty})
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className={`small kw-water-btn ${cleanQty > 0 && thirsty ? 'primary' : ''}`}
                    disabled={cleanQty <= 0}
                    onClick={() => dispatch({ type: 'useItem', item: 'cleanWater', charId: c.id })}
                    title={`Temiz Su içir (Susuzluk −${SURVIVAL.thirst.cleanWaterRelief})`}
                  >
                    💧 Su İçir ({cleanQty})
                  </button>

                  {cleanQty === 0 && dirtyQty > 0 && (
                    <button
                      type="button"
                      className="small kw-water-btn warn"
                      onClick={() => dispatch({ type: 'useItem', item: 'dirtyWater', charId: c.id })}
                      title={`Kirli Su içir (Susuzluk −${SURVIVAL.thirst.dirtyWaterRelief})`}
                    >
                      🚰 Kirli Su ({dirtyQty})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ALT İKİ SÜTUN: 1) OCAK KURMA / YÜKSELTME / PİŞİRME  2) YAĞMUR SUYU & SU FİLTRESİ */}
      <div className="kw-stations-grid">
        {/* 1) OCAK & MUTFAK İSTASYONU */}
        <section className="card kw-station-card">
          <header className="kw-station-head">
            <img
              className={`kw-station-thumb ${stoveCount > 0 ? '' : 'dim'}`}
              src={STRUCTURE_IMAGES.stove}
              alt="Ocak"
            />
            <div className="kw-station-title">
              <div className="kw-title-row">
                <h3>🔥 Ocak &amp; Sıcak Mutfak</h3>
                <span className={`chip ${stoveCount > 0 ? 'good' : 'warn'}`}>{stoveTierName}</span>
                <LevelBadge state={state} id="stove" />
              </div>
              <p className="muted small no-margin">
                {stoveCount === 0
                  ? 'Ocak kurarak çiğ yiyecek ve sebzeleri doyurucu sıcak yemeğe veya konserve stoğuna dönüştür.'
                  : stoveLvl === 1
                    ? 'Tüp ocak kurulu. Yükselterek tek pişirmede +1 veya +2 fazladan porsiyon sıcak yemek çıkarabilirsin.'
                    : `Yükseltilmiş ocak aktif: Her sıcak yemek pişirmede +${stoveLvl - 1} fazladan porsiyon verir!`}
              </p>
            </div>
          </header>

          {stoveCount === 0 ? (
            <div className="kw-build-box">
              <div className="kw-build-reqs">
                <span className="mono small">Gerekli:</span>
                {Object.entries(RECIPES_BY_ID.build_stove?.inputs ?? {}).map(([item, need]) => {
                  const have = count(state.inventory, item as ItemId);
                  return (
                    <span
                      key={item}
                      className={`kw-req-pill ${have >= (need ?? 0) ? 'ok' : 'short'}`}
                    >
                      <ItemThumb item={item as ItemId} size={20} />
                      <span>{ITEMS[item as ItemId].name}</span>
                      <strong className="mono">
                        {have}/{need}
                      </strong>
                    </span>
                  );
                })}
              </div>
              <button
                type="button"
                className={`primary ${buildStoveBlocker ? '' : 'pulse-subtle'}`}
                disabled={!!buildStoveBlocker}
                onClick={() => dispatch({ type: 'instantKitchenAction', recipeId: 'build_stove' })}
                title={buildStoveBlocker ?? 'Ocağı mutfağa hemen kur'}
              >
                {buildStoveBlocker ? `Ocak Kurulamıyor (${buildStoveBlocker})` : '🔥 Ocağı Hemen Kur'}
              </button>
            </div>
          ) : (
            <UpgradeBlock state={state} id="stove" dispatch={dispatch} />
          )}

          <div className="kw-recipe-list">
            {KITCHEN_RECIPES.map((kr) => {
              const recipe = RECIPES_BY_ID[kr.id];
              if (!recipe || recipe.output.kind !== 'item') return null;
              const blocker = craftBlocker(state, kr.id);
              const bonus =
                recipeBonus(state, kr.id) ||
                (kr.id === 'cook_veggie_stew' ? Math.max(0, stoveLvl - 1) : 0);
              const totalOut = recipe.output.qty + bonus;
              return (
                <div key={kr.id} className={`kw-recipe-row ${blocker ? 'is-blocked' : 'is-ready'}`}>
                  <div className="kw-recipe-info">
                    <div className="kw-recipe-title">
                      <span>
                        {kr.icon} <strong>{kr.label}</strong>
                      </span>
                      <span className="chip good">
                        +{totalOut} {ITEMS[recipe.output.item].name}
                        {bonus > 0 ? ` (Ocak Sv.${stoveLvl} +${bonus})` : ''}
                      </span>
                    </div>
                    <p className="muted small no-margin">{kr.desc}</p>
                    <div className="kw-recipe-inputs">
                      {Object.entries(recipe.inputs).map(([inItem, need]) => {
                        const have = count(state.inventory, inItem as ItemId);
                        return (
                          <span
                            key={inItem}
                            className={`kw-req-pill ${have >= (need ?? 0) ? 'ok' : 'short'}`}
                          >
                            <ItemThumb item={inItem as ItemId} size={18} />
                            <span>
                              {ITEMS[inItem as ItemId].name} {have}/{need}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={blocker ? 'small' : 'small primary'}
                    disabled={!!blocker}
                    onClick={() => dispatch({ type: 'instantKitchenAction', recipeId: kr.id })}
                    title={blocker ?? 'Ocakta hemen pişir'}
                  >
                    {blocker ? 'Eksik' : '🔥 Hemen Pişir'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2) YAĞMUR SUYU BİRİKTİRME & SU FİLTRESİ İSTASYONU */}
        <section className="card kw-station-card">
          <header className="kw-station-head">
            <img
              className={`kw-station-thumb ${filterCount > 0 || rainCount > 0 ? '' : 'dim'}`}
              src={STRUCTURE_IMAGES.waterFilter}
              alt="Su Filtresi ve Yağmur Toplayıcı"
            />
            <div className="kw-station-title">
              <div className="kw-title-row">
                <h3>🌧 Yağmur Suyu &amp; Arıtma İstasyonu</h3>
                <span className="chip neutral">Hava: {WEATHER_LABELS[weather]}</span>
                {expectedRainTonight > 0 && (
                  <span className="chip good">Bu gece {expectedRainText} Kirli Su</span>
                )}
              </div>
              <p className="muted small no-margin">
                Avludaki yağmur toplayıcılar yağışlı gecelerde kirli su biriktirir; su filtresi ise kirli suyu hem gece otomatik hem de tek tıkla anında temiz içme suyuna arıtır.
              </p>
            </div>
          </header>

          {/* Yağmur Suyu Toplayıcı Durumu */}
          <div className="kw-substation">
            <div className="kw-substation-head">
              <div>
                <strong>🌧 {STRUCTURES.rainCollector.name}</strong>
                <span className="mono small muted">
                  {' '}
                  · Kurulu: {rainCount}/{STRUCTURES.rainCollector.max} · Bu gece verim: {expectedRainText} kirli su
                </span>
              </div>
              <div className="kw-substation-badges">
                <LevelBadge state={state} id="rainCollector" />
                {rainCount < STRUCTURES.rainCollector.max && (
                  <button
                    type="button"
                    className={`small ${buildRainBlocker ? '' : 'primary'}`}
                    disabled={!!buildRainBlocker}
                    onClick={() => dispatch({ type: 'instantKitchenAction', recipeId: 'build_rainCollector' })}
                    title={buildRainBlocker ?? 'Yağmur Suyu Toplayıcıyı hemen kur'}
                  >
                    {buildRainBlocker ? 'Malzeme Eksik' : '+ Yağmur Toplayıcı Kur'}
                  </button>
                )}
              </div>
            </div>
            {rainCount === 0 && buildRainBlocker && (
              <div className="kw-recipe-inputs">
                {Object.entries(RECIPES_BY_ID.build_rainCollector?.inputs ?? {}).map(([inItem, need]) => {
                  const have = count(state.inventory, inItem as ItemId);
                  return (
                    <span key={inItem} className={`kw-req-pill ${have >= (need ?? 0) ? 'ok' : 'short'}`}>
                      <ItemThumb item={inItem as ItemId} size={18} />
                      <span>
                        {ITEMS[inItem as ItemId].name} {have}/{need}
                      </span>
                    </span>
                  );
                })}
              </div>
            )}
            {rainCount > 0 && <UpgradeBlock state={state} id="rainCollector" dispatch={dispatch} />}
          </div>

          {/* Su Filtresi Durumu */}
          <div className="kw-substation">
            <div className="kw-substation-head">
              <div>
                <strong>🚰 {STRUCTURES.waterFilter.name}</strong>
                <span className="mono small muted">
                  {' '}
                  · {filterCount > 0 ? 'Kurulu' : 'Kurulu değil'}
                  {passiveFilterTonight > 0 ? ` · Gece otomatik +${passiveFilterTonight} su arıtır` : ''}
                </span>
              </div>
              <div className="kw-substation-badges">
                <LevelBadge state={state} id="waterFilter" />
                {filterCount === 0 && (
                  <button
                    type="button"
                    className={`small ${buildFilterBlocker ? '' : 'primary'}`}
                    disabled={!!buildFilterBlocker}
                    onClick={() => dispatch({ type: 'instantKitchenAction', recipeId: 'build_waterFilter' })}
                    title={buildFilterBlocker ?? 'Su Filtresini hemen kur'}
                  >
                    {buildFilterBlocker ? 'Malzeme Eksik' : '+ Su Filtresi Kur'}
                  </button>
                )}
              </div>
            </div>
            {filterCount === 0 && buildFilterBlocker && (
              <div className="kw-recipe-inputs">
                {Object.entries(RECIPES_BY_ID.build_waterFilter?.inputs ?? {}).map(([inItem, need]) => {
                  const have = count(state.inventory, inItem as ItemId);
                  return (
                    <span key={inItem} className={`kw-req-pill ${have >= (need ?? 0) ? 'ok' : 'short'}`}>
                      <ItemThumb item={inItem as ItemId} size={18} />
                      <span>
                        {ITEMS[inItem as ItemId].name} {have}/{need}
                      </span>
                    </span>
                  );
                })}
              </div>
            )}
            {filterCount > 0 && <UpgradeBlock state={state} id="waterFilter" dispatch={dispatch} />}
          </div>

          {/* Anında Su Arıtma İşlemleri */}
          <div className="kw-recipe-list">
            {WATER_RECIPES.map((wr) => {
              const recipe = RECIPES_BY_ID[wr.id];
              if (!recipe || recipe.output.kind !== 'item') return null;
              const blocker = craftBlocker(state, wr.id);
              return (
                <div key={wr.id} className={`kw-recipe-row ${blocker ? 'is-blocked' : 'is-ready'}`}>
                  <div className="kw-recipe-info">
                    <div className="kw-recipe-title">
                      <span>
                        {wr.icon} <strong>{wr.label}</strong>
                      </span>
                      <span className="chip good">
                        +{recipe.output.qty} {ITEMS[recipe.output.item].name}
                        {filterLvl > 1 && wr.id === 'filter_water' ? ` (Filtre Sv.${filterLvl})` : ''}
                      </span>
                    </div>
                    <p className="muted small no-margin">{wr.desc}</p>
                    <div className="kw-recipe-inputs">
                      {Object.entries(recipe.inputs).map(([inItem, need]) => {
                        const have = count(state.inventory, inItem as ItemId);
                        return (
                          <span
                            key={inItem}
                            className={`kw-req-pill ${have >= (need ?? 0) ? 'ok' : 'short'}`}
                          >
                            <ItemThumb item={inItem as ItemId} size={18} />
                            <span>
                              {ITEMS[inItem as ItemId].name} {have}/{need}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={blocker ? 'small' : 'small primary'}
                    disabled={!!blocker}
                    onClick={() => dispatch({ type: 'instantKitchenAction', recipeId: wr.id })}
                    title={blocker ?? 'Kirli suyu hemen temiz suya arıt'}
                  >
                    {blocker ? 'Eksik' : '💧 Hemen Arıt'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
