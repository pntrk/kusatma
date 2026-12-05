import { count, isWinter, type GameState, type Inventory } from '@kusatma/rules';
import type { ReactNode } from 'react';
import type { Alert, Screen } from '../alerts';
import { ITEM_IMAGES } from '../art';
import { StatIcon } from './icons';

const FOOD = ['meal', 'canned', 'vegetables', 'rawFood'] as const;
const MEDS = ['bandage', 'meds', 'antibiotics', 'insulin', 'painkillers', 'sterileKit'] as const;

const sum = (inv: Inventory, ids: readonly string[]) => ids.reduce((s, id) => s + count(inv, id as never), 0);

interface Resource {
  id: string;
  label: string;
  icon: ReactNode;
  value: number;
  prev: number | null;
  unit?: string;
  tone?: 'bad' | 'warn';
  title: string;
}

function resources(state: GameState, previous: GameState | null): Resource[] {
  const inv = state.inventory;
  const pInv = previous?.inventory;
  const crew = state.characters.filter((c) => c.status === 'active').length;
  const food = sum(inv, FOOD);
  const water = count(inv, 'cleanWater');
  const wood = count(inv, 'wood');
  const winter = isWinter(state);
  return [
    {
      id: 'food',
      label: 'Gıda',
      icon: <img src={ITEM_IMAGES.canned} alt="" />,
      value: food,
      prev: pInv ? sum(pInv, FOOD) : null,
      tone: food === 0 ? 'bad' : food <= crew ? 'warn' : undefined,
      title: `Pişmiş yemek ${count(inv, 'meal')}, konserve ${count(inv, 'canned')}, sebze ${count(inv, 'vegetables')}, çiğ ${count(inv, 'rawFood')}`,
    },
    {
      id: 'water',
      label: 'Su',
      icon: <img src={ITEM_IMAGES.cleanWater} alt="" />,
      value: water,
      prev: pInv ? count(pInv, 'cleanWater') : null,
      tone: water === 0 ? 'bad' : water < crew ? 'warn' : undefined,
      title: `Temiz su ${water}, kirli su ${count(inv, 'dirtyWater')}`,
    },
    {
      id: 'meds',
      label: 'İlaç',
      icon: <img src={ITEM_IMAGES.meds} alt="" />,
      value: sum(inv, MEDS),
      prev: pInv ? sum(pInv, MEDS) : null,
      title: 'Bandaj, ilaç, antibiyotik, insülin, ağrı kesici ve steril kit',
    },
    {
      id: 'wood',
      label: 'Odun',
      icon: <img src={ITEM_IMAGES.wood} alt="" />,
      value: wood,
      prev: pInv ? count(pInv, 'wood') : null,
      tone: winter && wood < 2 ? 'bad' : undefined,
      title: 'Kışın soba her gece 2 odun yakar',
    },
    {
      id: 'power',
      label: 'Enerji',
      icon: <StatIcon kind="power" size={15} />,
      value: state.powerStorage,
      prev: previous ? previous.powerStorage : null,
      unit: 'kWh',
      tone: state.powerStorage === 0 ? 'warn' : undefined,
      title: `Akü ${state.powerStorage}/${state.maxPowerStorage} kWh`,
    },
  ];
}

export function TopBar({
  state,
  previous,
  alerts,
  onEndTurn,
  onGo,
  canUndo,
  onUndo,
}: {
  state: GameState;
  previous: GameState | null;
  alerts: Alert[];
  onEndTurn: () => void;
  onGo: (s: Screen) => void;
  canUndo?: boolean;
  onUndo?: () => void;
}) {
  const day = Math.min(state.day, state.seasonLength);
  const span = Math.max(1, state.seasonLength - 1);
  const pct = ((day - 1) / span) * 100;
  const winterLeft = ((state.winterStart - 1) / span) * 100;
  const winterWidth = ((state.winterEnd - state.winterStart) / span) * 100;
  const winter = isWinter(state);
  const toWinter = state.winterStart - state.day;
  const seasonNote = winter
    ? `Kış · ${state.winterEnd - state.day + 1} gün daha`
    : toWinter > 0
      ? `Kışa ${toWinter} gün`
      : `Ateşkese ${state.seasonLength - state.day + 1} gün`;
  const top = alerts[0];

  return (
    <header className="tb">
      <div className="tb-row">
        <div className="tb-brand">
          <span className="tb-mark" aria-hidden="true">
            <StatIcon kind="morale" size={16} />
          </span>
          <span className="tb-name">Kuşatma</span>
        </div>

        <div className="tb-season" title={`Kış ${state.winterStart}–${state.winterEnd}. günler · Ateşkes ${state.seasonLength}. gün`}>
          <div className="tb-season-text">
            <strong>{day}. gün</strong>
            <span>/ {state.seasonLength}</span>
            <em>{seasonNote}</em>
          </div>
          <div className="tb-track">
            <span className="tb-winter" style={{ left: `${winterLeft}%`, width: `${winterWidth}%` }} />
            <span className="tb-progress" style={{ width: `${pct}%` }} />
            <span className="tb-cursor" style={{ left: `${pct}%` }} />
          </div>
        </div>

        <ul className="tb-res" aria-label="Kaynaklar">
          {resources(state, previous).map((r) => {
            const delta = r.prev === null ? 0 : r.value - r.prev;
            return (
              <li key={r.id} className={`tb-pill ${r.tone ?? ''}`} title={r.title}>
                <span className="tb-pill-icon">{r.icon}</span>
                <span className="tb-pill-label">{r.label}</span>
                <strong key={`${r.id}-${r.value}`} className="tb-pill-value">
                  {r.value}
                  {r.unit && <small>{r.unit}</small>}
                </strong>
                {delta !== 0 && (
                  <span key={`${r.id}-d-${state.day}`} className={`tb-delta ${delta > 0 ? 'up' : 'down'}`}>
                    {delta > 0 ? `+${delta}` : delta}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {onUndo && (
          <button
            type="button"
            className="tb-undo"
            disabled={!canUndo}
            onClick={onUndo}
            title="Son işlemi geri al (U ya da Ctrl+Z)"
            aria-label="Geri al"
          >
            ↶
          </button>
        )}
        <button
          className="tb-end"
          data-guide="end-turn"
          disabled={!!state.gameOver}
          onClick={onEndTurn}
          title="Kısayol: N"
        >
          <StatIcon kind="night" size={18} />
          <span>Geceyi başlat</span>
        </button>
      </div>

      {top && (
        <div className={`tb-alert ${top.tone}`} role="status">
          <span className="tb-alert-dot" aria-hidden="true" />
          <span>{top.text}</span>
          {alerts.length > 1 && <span className="tb-alert-more">+{alerts.length - 1} uyarı daha</span>}
          {top.screen && (
            <button type="button" className="tb-alert-go" onClick={() => onGo(top.screen!)}>
              Git →
            </button>
          )}
        </div>
      )}
    </header>
  );
}
