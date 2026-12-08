import {
  WEATHER_ICONS,
  WEATHER_LABELS,
  count,
  coolerRunning,
  expectedSpoilage,
  HEATER_MODE_LABELS,
  TEMP_BAND_HINTS,
  TEMP_BAND_LABELS,
  closedRoads,
  formatTemp,
  heatStock,
  isWinter,
  outdoorTemp,
  roomClimate,
  snowDepth,
  rainYieldRange,
  waterTainted,
  weatherOn,
  type GameState,
  type Inventory,
} from '@kusatma/rules';
import type { ReactNode } from 'react';
import type { Alert, Screen } from '../alerts';
import { ItemIcon, StatIcon } from './icons';
import { ThreatBadge } from './NightThreat';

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
  const room = roomClimate(state);
  const heaterLit = room.burn > 0;
  const [rainMin, rainMax] = rainYieldRange(state, heaterLit);
  const prevRoom = previous ? roomClimate(previous) : null;
  const spoil = expectedSpoilage(state);
  return [
    {
      id: 'food',
      label: 'Gıda',
      icon: <StatIcon kind="hunger" size={15} />,
      value: food,
      prev: pInv ? sum(pInv, FOOD) : null,
      tone: food === 0 ? 'bad' : food <= crew ? 'warn' : undefined,
      title: `Pişmiş yemek ${count(inv, 'meal')}, konserve ${count(inv, 'canned')}, sebze ${count(inv, 'vegetables')}, çiğ ${count(inv, 'rawFood')}. Bu gece ~${spoil.toFixed(1)} birim bozulabilir${coolerRunning(state) ? ' (erzak dolabı çalışıyor)' : ''}; konserve bozulmaz.`,
    },
    {
      id: 'water',
      label: 'Su',
      icon: <StatIcon kind="thirst" size={15} />,
      value: water,
      prev: pInv ? count(pInv, 'cleanWater') : null,
      tone: water === 0 ? 'bad' : water < crew ? 'warn' : undefined,
      title: `Temiz su ${water}, kirli su ${count(inv, 'dirtyWater')}.${
        (state.structures.rainCollector ?? 0) > 0 ? ` Toplayıcı bu gece ${rainMin === rainMax ? rainMin : `${rainMin}–${rainMax}`} kirli su getirir.` : ''
      }${waterTainted(state) ? ' Su kaynakları kirli: kirli su iki kat hastalık yapar.' : ''}`,
    },
    {
      id: 'meds',
      label: 'İlaç',
      icon: <ItemIcon item="meds" size={15} />,
      value: sum(inv, MEDS),
      prev: pInv ? sum(pInv, MEDS) : null,
      title: 'Bandaj, ilaç, antibiyotik, insülin, ağrı kesici ve steril kit',
    },
    {
      id: 'wood',
      label: 'Odun',
      icon: <ItemIcon item="wood" size={15} />,
      value: wood,
      prev: pInv ? count(pInv, 'wood') : null,
      tone: room.short ? 'bad' : heatStock(inv) < room.need * 3 && room.need > 0 ? 'warn' : undefined,
      title: `Odun ${wood}, kömür ${count(inv, 'charcoal')} (kömür 2 odun değeri). Soba bu gece ${room.need} odun değeri yakmak istiyor.`,
    },
    {
      id: 'temp',
      label: 'Oda',
      icon: <StatIcon kind={room.band === 'warm' ? 'warm' : 'winter'} size={15} />,
      value: room.temp,
      prev: prevRoom ? prevRoom.temp : null,
      unit: '°C',
      tone: room.band === 'freezing' || room.band === 'veryCold' ? 'bad' : room.band === 'cold' ? 'warn' : undefined,
      title: `Bu gece bodrum ${formatTemp(room.temp)} (${TEMP_BAND_LABELS[room.band]}): ${TEMP_BAND_HINTS[room.band]} Dışarısı ${formatTemp(room.outdoor)}; sobasız ${formatTemp(room.unheated)}.${
        room.hasHeater ? ` Soba ${HEATER_MODE_LABELS[room.mode].toLocaleLowerCase('tr')}: ${room.burn} odun değeri yakacak${room.short ? ', yakıt yetmiyor' : ''}.` : ' Soba yok.'
      }`,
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
  const today = weatherOn(state, state.day);
  const tomorrow = weatherOn(state, state.day + 1);
  const outside = outdoorTemp(state, state.day);
  const outsideTomorrow = outdoorTemp(state, state.day + 1);
  const snow = snowDepth(state, state.day);
  const closed = closedRoads(state).length;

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
            <ThreatBadge day={day} compact />
            <em>{seasonNote}</em>
          </div>
          <div className="tb-climate">
            <span
              className="tb-weather"
              title={`Bu gece: ${WEATHER_LABELS[today]}, ${formatTemp(outside)}. Yarın: ${WEATHER_LABELS[tomorrow]}, ${formatTemp(outsideTomorrow)}. Yağmur toplayıcı yalnızca yağmurda (kapalı havada az) su toplar; ayazda donar, karda soba yanıyorsa kar eritir.`}
            >
              {WEATHER_ICONS[today]} {WEATHER_LABELS[today]} <b className="tb-temp">{formatTemp(outside)}</b>
              <small>
                {' '}
                · yarın {WEATHER_ICONS[tomorrow]} {formatTemp(outsideTomorrow)}
              </small>
            </span>
            {snow > 0 && (
              <span
                className={`tb-snow ${closed > 0 ? 'closed' : ''}`}
                data-testid="snow-depth"
                title={`Yerde ${snow} cm kar. ${closed > 0 ? `${closed} yol karla kapalı; haritada kesik çizgiyle gösterilir.` : 'Yollar açık; derin karda yürümek yorar.'}`}
              >
                ❄ {snow} cm{closed > 0 ? ` · ${closed} kapalı` : ''}
              </span>
            )}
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
              <li key={r.id} className={`tb-pill ${r.tone ?? ''}`} data-res={r.id} title={r.title} aria-label={`${r.label}: ${r.value}${r.unit ? ` ${r.unit}` : ''}`}>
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
