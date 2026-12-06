import {
  ARCHETYPES,
  CATEGORY_NAMES,
  ITEMS,
  activeCharacters,
  count,
  itemDurability,
  sellPrice,
  totalUnits,
  type GameState,
  type ItemId,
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
  itemActions,
  itemUses,
  type EquipSlot,
  type InventoryFilter,
} from '../inventory';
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
      className={`inv-slot ${CATEGORY_ACCENTS[def.category]} ${selected ? 'is-selected' : ''}`}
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
}: {
  open: boolean;
  state: GameState;
  dispatch: Dispatch;
  onClose: () => void;
}) {
  const { mounted, closing } = usePresence(open, 220);
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [selected, setSelected] = useState<ItemId | null>(null);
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

  const items = useMemo(() => filterItems(state, filter), [state, filter]);
  const counts = useMemo(
    () => Object.fromEntries(INVENTORY_FILTERS.map((f) => [f.id, filterItems(state, f.id).length])),
    [state],
  );
  const crew = activeCharacters(state);

  if (!mounted || typeof document === 'undefined') return null;

  // Seçili eşya stokta kalmadıysa (yendi, satıldı) ilk eşyaya geç.
  const current: ItemId | null =
    selected && count(state.inventory, selected) > 0 ? selected : (items[0] ?? null);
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

        <div className="inv-filters" role="tablist" aria-label="Eşya türü">
          {INVENTORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? 'on' : ''}
              disabled={counts[f.id] === 0 && f.id !== 'all'}
              onClick={() => setFilter(f.id)}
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
}: {
  state: GameState;
  item: ItemId;
  dur: number;
  dispatch: Dispatch;
  onHide: () => void;
}) {
  const def = ITEMS[item];
  const qty = count(state.inventory, item);
  const uses = itemUses(item);
  const acts = itemActions(state, item);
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
          <span className="small muted">{CATEGORY_NAMES[def.category]}</span>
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
    </aside>
  );
}
