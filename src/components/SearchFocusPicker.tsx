import {
  ITEMS,
  ITEM_RARITY,
  LOCATIONS,
  RARITY_LABELS,
  SEARCH_FOCUS,
  SEARCH_FOCUS_IDS,
  lootOdds,
  type GameState,
  type LocationId,
  type SearchFocus,
} from '@kusatma/rules';
import { ItemThumb } from './ItemMedia';
import { Segmented } from './ui';

/** Odds listesinde gösterilecek en çok eşya. */
const MAX_ODDS = 6;

/**
 * Arama önceliği seçici ve muhtemel buluntular.
 * Gözcü notları varken mekânın gerçek, anlık stoğu; yoksa mekânın tipik dağılımı gösterilir
 * (oyuncu görmediği stoğu bilmez).
 */
export function SearchFocusPicker({
  state,
  locationId,
  value,
  intel,
  onChange,
}: {
  state: GameState;
  locationId: LocationId;
  value: SearchFocus;
  intel: boolean;
  onChange: (f: SearchFocus) => void;
}) {
  const loc = state.locations.find((l) => l.id === locationId);
  const stock = intel && loc ? loc.stock : LOCATIONS[locationId].stock;
  const odds = lootOdds(stock, value, intel).slice(0, MAX_ODDS);
  return (
    <div className="search-focus">
      <span className="muted small search-focus-label">Öncelik</span>
      <Segmented<SearchFocus>
        value={value}
        options={SEARCH_FOCUS_IDS.map((f) => ({ value: f, label: SEARCH_FOCUS[f].short, title: SEARCH_FOCUS[f].label }))}
        onChange={onChange}
      />
      <div className="search-odds" aria-label="Muhtemel buluntular">
        <span className="muted small">{intel ? '👁 Gözcü notlarına göre' : 'Genelde çıkanlar'}</span>
        {odds.length === 0 ? (
          <span className="muted small">Mekân boşalmış.</span>
        ) : (
          <ul>
            {odds.map((o) => (
              <li
                key={o.item}
                className={`rarity-${ITEM_RARITY[o.item]}`}
                title={`${ITEMS[o.item].name} · ${RARITY_LABELS[ITEM_RARITY[o.item]]}`}
              >
                <ItemThumb item={o.item} size={22} />
                <span className="search-odds-name">{ITEMS[o.item].name}</span>
                <span className="mono small">%{Math.max(1, Math.round(o.share * 100))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
