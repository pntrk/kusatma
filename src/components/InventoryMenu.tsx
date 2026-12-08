import {
  ARCHETYPES,
  CATEGORY_NAMES,
  ITEMS,
  STRUCTURES,
  activeCharacters,
  count,
  craftBlocker,
  itemDurability,
  sellPrice,
  totalUnits,
  type GameState,
  type ItemId,
  type Recipe,
  ITEM_RARITY,
  RARITY_LABELS,
} from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES } from '../art';
import { usePresence } from '../fx';
import {
  EQUIP_SLOT_NAMES,
  INVENTORY_FILTERS,
  equippedBy,
  filterItems,
  isUsable,
  matchItemQuery,
  itemActions,
  itemUses,
  salvageInfo,
  type EquipSlot,
  type InventoryFilter,
} from '../inventory';
import { CONTESTED_AT, TIER_LABELS, competingOutputs, demandCount, itemLinks, itemTier } from '../itemGraph';
import type { Dispatch } from '../store';
import { CATEGORY_ACCENTS, ITEM_FLAVOR } from './ItemMedia';

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'tool', 'pack'];
/** Izgara 9 (masaüstü) ve 6 (telefon) sütunun ortak katına tamamlanır; boş kutular da görünür. */
const PAD_STEP = 18;

function Slot({
  item,
  qty,
  selected,
  worn,
  dur,
  onPick,
}: {
  item: ItemId;
  qty: number;
  selected: boolean;
  worn: number;
  dur: number;
  onPick: () => void;
}) {
  const def = ITEMS[item];
  return (
    <button
      type="button"
      className={`inv-slot ${CATEGORY_ACCENTS[def.category]} ${selected ? 'is-selected' : ''} ${qty === 0 ? 'is-out' : ''}`}
      onClick={onPick}
      aria-pressed={selected}
      aria-label={`${def.name}, ${qty} adet`}
      data-item={item}
      title={def.name}
    >
      <img src={ITEM_IMAGES[item]} alt="" draggable={false} />
      {worn > 0 && <span className="inv-worn" title={`${worn} kişide takılı`} />}
      {isUsable(item) && <span className="inv-usable" aria-hidden="true" />}
      <em className="inv-qty">{qty}</em>
      {dur < 100 && (
        <span className="inv-dur" aria-hidden="true">
          <span style={{ width: `${dur}%` }} className={dur < 35 ? 'low' : ''} />
        </span>
      )}
    </button>
  );
}

export function InventoryMenu({
  open,
  state,
  dispatch,
  onClose,
  focusItem,
}: {
  open: boolean;
  state: GameState;
  dispatch: Dispatch;
  onClose: () => void;
  /** Açılırken seçilecek eşya (ör. atölyede bir malzemeye tıklanınca). */
  focusItem?: { item: ItemId; nonce: number } | null;
}) {
  const { mounted, closing } = usePresence(open, 220);
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [selected, setSelected] = useState<ItemId | null>(null);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        // Telefonda önce alttan açılan ayrıntı kapanır; masaüstünde doğrudan menü.
        if (sheet && window.matchMedia('(max-width: 760px)').matches) setSheet(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, sheet, onClose]);

  useEffect(() => {
    if (open) panelRef.current?.focus();
    else setSheet(false);
  }, [open]);

  useEffect(() => {
    if (!focusItem) return;
    setSelected(focusItem.item);
    setSheet(true);
    if (count(state.inventory, focusItem.item) <= 0) setFilter('catalog');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusItem]);

  // Aramada elde olmayan eşyalar da çıkar: "nerede bulurum, nasıl yaparım" sorusu için.
  const items = useMemo(
    () => (query.trim() ? filterItems(state, 'catalog').filter((id) => matchItemQuery(id, query)) : filterItems(state, filter)),
    [state, filter, query],
  );
  const counts = useMemo(
    () => Object.fromEntries(INVENTORY_FILTERS.map((f) => [f.id, filterItems(state, f.id).length])),
    [state],
  );
  const crew = activeCharacters(state);

  if (!mounted || typeof document === 'undefined') return null;

  // Zincirde gezinirken stokta olmayan eşya da seçilebilir; seçim yoksa listedeki ilk eşya.
  const current: ItemId | null = selected ?? items[0] ?? null;
  const padded = Math.max(PAD_STEP * 2, Math.ceil(items.length / PAD_STEP) * PAD_STEP);

  const pick = (id: ItemId) => {
    setSelected(id);
    setSheet(true);
  };

  const pickFromSlot = (slot: EquipSlot, value: string | undefined) => {
    if (value && value !== 'none') pick(value as ItemId);
    else setFilter(slot === 'weapon' ? 'weapon' : 'gear');
  };

  const durOf = (id: ItemId) => (ITEMS[id].equippable ? itemDurability(state, id) : 100);

  return createPortal(
    <div className={`inv-root ${closing ? 'is-closing' : ''}`}>
      <div className="inv-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`inv-panel ${sheet && current ? 'has-sheet' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Envanter"
      >
        <header className="inv-head">
          <div>
            <h2>Envanter</h2>
            <span className="mono small muted">
              {counts.all} çeşit · {totalUnits(state.inventory)} birim · akü {Math.round(state.powerStorage)}/
              {state.maxPowerStorage} kWh
            </span>
          </div>
          <button type="button" className="inv-close" onClick={onClose} aria-label="Kapat" title="Kapat (Esc)">
            ×
          </button>
        </header>

        <div className="inv-searchbar">
          <input
            type="search"
            className="inv-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Eşya ara (ör. pil, kumaş, ilaç); elinde olmayanlar da çıkar"
            aria-label="Envanterde ara"
          />
          {query.trim() && <span className="small muted">{items.length} eşya</span>}
        </div>
        <div className={`inv-filters ${query.trim() ? 'is-muted' : ''}`} role="tablist" aria-label="Eşya türü">
          {INVENTORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={!query.trim() && filter === f.id}
              className={!query.trim() && filter === f.id ? 'on' : ''}
              disabled={counts[f.id] === 0 && f.id !== 'all'}
              onClick={() => {
                setFilter(f.id);
                setQuery('');
              }}
            >
              {f.label}
              <em>{counts[f.id]}</em>
            </button>
          ))}
        </div>

        <div className="inv-body">
          <div className="inv-left">
            <div className="inv-grid">
              {items.map((id) => (
                <Slot
                  key={id}
                  item={id}
                  qty={count(state.inventory, id)}
                  selected={id === current}
                  worn={equippedBy(state, id).length}
                  dur={durOf(id)}
                  onPick={() => pick(id)}
                />
              ))}
              {Array.from({ length: padded - items.length }, (_, i) => (
                <span key={`e${i}`} className="inv-slot is-empty" aria-hidden="true" />
              ))}
            </div>
            <p className="inv-legend small muted">
              <span className="inv-legend-dot usable" /> kullanılabilir <span className="inv-legend-dot worn" /> birinde
              takılı · alttaki çubuk dayanıklılık
            </p>

            <h3 className="inv-sub">Ekip kuşanımı</h3>
            <div className="inv-crew">
              {crew.map((c) => (
                <div key={c.id} className="inv-person">
                  <img className="inv-portrait" src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                  <div className="inv-person-name">
                    <strong>{c.name}</strong>
                    <span className="small muted">{ARCHETYPES[c.archetype].name}</span>
                  </div>
                  <div className="inv-person-slots">
                    {SLOTS.map((slot) => {
                      const v = c.equipment[slot] as string | undefined;
                      const has = v && v !== 'none';
                      return (
                        <button
                          key={slot}
                          type="button"
                          className={`inv-mini ${has ? '' : 'is-empty'} ${has && v === current ? 'is-selected' : ''}`}
                          onClick={() => pickFromSlot(slot, v)}
                          title={has ? `${EQUIP_SLOT_NAMES[slot]}: ${ITEMS[v as ItemId].name}` : `${EQUIP_SLOT_NAMES[slot]} yuvası boş`}
                          aria-label={has ? `${c.name} ${EQUIP_SLOT_NAMES[slot]}: ${ITEMS[v as ItemId].name}` : `${c.name} ${EQUIP_SLOT_NAMES[slot]} boş`}
                        >
                          {has ? <img src={ITEM_IMAGES[v as ItemId]} alt="" /> : <span>{EQUIP_SLOT_NAMES[slot]}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {current ? (
            <ItemDetail
              key={current}
              state={state}
              item={current}
              dur={durOf(current)}
              dispatch={dispatch}
              onHide={() => setSheet(false)}
              onNavigate={(id) => {
                setSelected(id);
                if (!items.includes(id)) setFilter(count(state.inventory, id) > 0 ? 'all' : 'catalog');
              }}
            />
          ) : (
            <aside className="inv-detail is-blank">
              <p className="muted">Bu türde eşya yok.</p>
            </aside>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ItemDetail({
  state,
  item,
  dur,
  dispatch,
  onHide,
  onNavigate,
}: {
  state: GameState;
  item: ItemId;
  dur: number;
  dispatch: Dispatch;
  onHide: () => void;
  onNavigate: (id: ItemId) => void;
}) {
  const def = ITEMS[item];
  const qty = count(state.inventory, item);
  const uses = itemUses(item);
  const acts = itemActions(state, item);
  const links = itemLinks(item);
  const tier = itemTier(item);
  const demand = demandCount(item);
  const salvage = salvageInfo(state, item);
  const portraits = Object.fromEntries(activeCharacters(state).map((c) => [c.id, ARCHETYPE_PORTRAITS[c.archetype]]));

  return (
    <aside className="inv-detail" aria-live="polite">
      <button type="button" className="inv-sheet-close" onClick={onHide} aria-label="Ayrıntıyı kapat">
        ×
      </button>
      <div className="inv-detail-top">
        <span className={`inv-detail-art ${CATEGORY_ACCENTS[def.category]}`}>
          <img src={ITEM_IMAGES[item]} alt={def.name} />
        </span>
        <div>
          <h3>{def.name}</h3>
          <span className="small muted">
            {CATEGORY_NAMES[def.category]} · <span className={`inv-tier tier-${tier}`}>{TIER_LABELS[tier]}</span>
          </span>
          <div className="inv-stats mono small">
            <span>Stok {qty}</span>
            <span>Değer {sellPrice(state, item)}</span>
            {def.equippable && <span className={dur < 35 ? 'bad-text' : ''}>Dayanım %{dur}</span>}
          </div>
        </div>
      </div>

      <p className="inv-flavor">{ITEM_FLAVOR[item]}</p>

      {uses.length > 0 && (
        <>
          <h4 className="inv-sub">Ne işe yarar?</h4>
          <ul className="inv-uses">
            {uses.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </>
      )}

      {demand >= CONTESTED_AT && (
        <p className="inv-contested small">
          <strong>Rekabetli kaynak:</strong> {demand} farklı şey bunu istiyor ({competingOutputs(item).join(', ')}
          {demand > 4 ? '…' : ''}). Neye harcayacağını seç.
        </p>
      )}

      {acts.kind !== 'none' && (
        <div className="inv-actions">
          <h4 className="inv-sub">{acts.title}</h4>
          {acts.direct && (
            <button
              type="button"
              className="primary"
              disabled={!!acts.direct.disabledReason}
              onClick={() => dispatch(acts.direct!.action)}
            >
              {acts.direct.disabledReason ?? acts.direct.label}
            </button>
          )}
          {acts.people.map((p) => (
            <div key={p.charId} className={`inv-row ${p.active ? 'is-on' : ''}`}>
              <img src={portraits[p.charId]} alt="" />
              <div>
                <strong>{p.name}</strong>
                <span className="small muted">{p.note}</span>
              </div>
              <button
                type="button"
                className={p.active || p.disabledReason ? 'small' : 'small primary'}
                disabled={!!p.disabledReason}
                onClick={() => p.action && dispatch(p.action)}
              >
                {p.disabledReason ?? p.label}
              </button>
            </div>
          ))}
          {acts.kind === 'eat' && (
            <p className="small muted">Seçim yalnızca bu akşamki yemeği belirler; "Seçili"ye tekrar basınca otomatik seçime döner.</p>
          )}
          {acts.kind === 'medicine' && (
            <p className="small muted">Tedavisi açık kişiye gece, ihtiyacına göre uygun ilaç kendiliğinden verilir.</p>
          )}
        </div>
      )}

      <section className="inv-chain" aria-label="Üretim zinciri">
        <h4 className="inv-sub">Nereden gelir?</h4>
        {links.foundAt.length > 0 && (
          <p className="small">
            <span className="muted">Bulunur ({RARITY_LABELS[ITEM_RARITY[item]].toLocaleLowerCase('tr')}): </span>
            {links.foundAt.map((l) => l.name).join(', ')}
          </p>
        )}
        {links.madeBy.map((r) => (
          <ChainRow key={r.id} recipe={r} state={state} focus={item} onNavigate={onNavigate} dispatch={dispatch} canQueue />
        ))}
        {links.salvagedFrom.length > 0 && (
          <p className="small">
            <span className="muted">Sökülerek: </span>
            {links.salvagedFrom.map((id, i) => (
              <span key={id}>
                {i > 0 && ', '}
                <button type="button" className="text-btn" onClick={() => onNavigate(id)}>
                  {ITEMS[id].name}
                </button>
              </span>
            ))}
          </p>
        )}
        {links.foundAt.length === 0 && links.madeBy.length === 0 && links.salvagedFrom.length === 0 && (
          <p className="small muted">Yalnızca takasla ya da olaylarda ele geçer.</p>
        )}

        {links.usedIn.length > 0 && (
          <>
            <h4 className="inv-sub">Neye dönüşür? ({links.usedIn.length})</h4>
            {links.usedIn.map((r) => (
              <ChainRow key={r.id} recipe={r} state={state} focus={item} onNavigate={onNavigate} dispatch={dispatch} />
            ))}
          </>
        )}

        {salvage && (
          <div className="inv-salvage">
            <h4 className="inv-sub">Söküm</h4>
            <div className="inv-chain-row">
              <span className="inv-chain-in">
                <ChainNode id={item} label="1" onNavigate={onNavigate} isFocus />
              </span>
              <span className="inv-chain-arrow" aria-hidden="true">→</span>
              <span className="inv-chain-in">
                {salvage.yields.map(([id, n]) => (
                  <ChainNode key={id} id={id} label={`${n}`} onNavigate={onNavigate} />
                ))}
              </span>
              <button
                type="button"
                className="small"
                disabled={!!salvage.disabledReason}
                onClick={() => dispatch(salvage.action)}
              >
                {salvage.disabledReason ?? 'Sök'}
              </button>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}

function ChainNode({
  id,
  label,
  onNavigate,
  isFocus,
  missing,
}: {
  id: ItemId;
  label: string;
  onNavigate: (id: ItemId) => void;
  isFocus?: boolean;
  missing?: boolean;
}) {
  return (
    <button
      type="button"
      className={`inv-node ${isFocus ? 'is-focus' : ''} ${missing ? 'is-missing' : ''}`}
      onClick={() => !isFocus && onNavigate(id)}
      title={ITEMS[id].name}
      aria-label={`${ITEMS[id].name} ${label}`}
    >
      <img src={ITEM_IMAGES[id]} alt="" draggable={false} />
      <em>{label}</em>
    </button>
  );
}

/** Bir tarif satırı: girdiler → çıktı. Girdiye ya da çıktıya basınca o eşyaya gidilir. */
function ChainRow({
  recipe,
  state,
  focus,
  onNavigate,
  dispatch,
  canQueue,
}: {
  recipe: Recipe;
  state: GameState;
  focus: ItemId;
  onNavigate: (id: ItemId) => void;
  dispatch: Dispatch;
  canQueue?: boolean;
}) {
  const inputs = Object.entries(recipe.inputs) as [ItemId, number][];
  const blocker = craftBlocker(state, recipe.id);
  const out = recipe.output;
  return (
    <div className="inv-chain-row">
      <span className="inv-chain-in">
        {inputs.map(([id, n]) => (
          <ChainNode
            key={id}
            id={id}
            label={`${count(state.inventory, id)}/${n}`}
            onNavigate={onNavigate}
            isFocus={id === focus}
            missing={count(state.inventory, id) < n}
          />
        ))}
      </span>
      <span className="inv-chain-arrow" aria-hidden="true">→</span>
      {out.kind === 'item' ? (
        <ChainNode id={out.item} label={`×${out.qty}`} onNavigate={onNavigate} isFocus={out.item === focus} />
      ) : (
        <span className="inv-chain-struct">{STRUCTURES[out.structure].name}</span>
      )}
      <span className="inv-chain-meta small muted">
        {recipe.name} · {recipe.work} iş{recipe.requires ? ` · ${STRUCTURES[recipe.requires].name}` : ''}
      </span>
      {canQueue && (
        <button
          type="button"
          className={blocker ? 'small' : 'small soft'}
          disabled={!!blocker}
          title={blocker ?? 'Atölye kuyruğuna ekle'}
          onClick={() => dispatch({ type: 'enqueueCraft', recipeId: recipe.id })}
        >
          {blocker ?? 'Kuyruğa ekle'}
        </button>
      )}
    </div>
  );
}
