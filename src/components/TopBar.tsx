import {
  WEATHER_ICONS,
  WEATHER_LABELS,
  count,
  coolerRunning,
  dailyPowerBalance,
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
  waterCapacity,
  dailyFoodUse,
  SURVIVAL,
} from '@kusatma/rules';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Alert, Screen } from '../alerts';
import { MOTION_LABELS, nextMotion, setMotion, useMotion } from '../scene/motion';
import { SoundButton } from './SoundMenu';
import { ItemIcon, StatIcon } from './icons';
import { ThreatBadge } from './NightThreat';

const FOOD = ['meal', 'canned', 'vegetables', 'rawFood'] as const;
const MEDS = ['bandage', 'meds', 'antibiotics', 'insulin', 'painkillers', 'sterileKit'] as const;

const sum = (inv: Inventory, ids: readonly string[]) => ids.reduce((s, id) => s + count(inv, id as never), 0);

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'command', label: '1. Sabah' },
  { id: 'shelter', label: '2. Sığınak' },
  { id: 'city', label: '3. Gece' },
];

interface Resource {
  id: string;
  label: string;
  icon: ReactNode;
  value: number;
  prev: number | null;
  unit?: string;
  tone?: 'bad' | 'warn';
  title: string;
  /** Bu hızla kaç gün yeter (yaklaşık). */
  days?: number;
}

/** Günlük tüketime göre kalan gün; tüketim yoksa gösterilmez. */
function daysLeft(stock: number, perDay: number): number | undefined {
  if (perDay <= 0) return undefined;
  return Math.floor(stock / perDay);
}

function daysTone(days: number | undefined, tone: Resource['tone']): Resource['tone'] {
  if (tone || days === undefined) return tone;
  return days <= 1 ? 'bad' : days <= 2 ? 'warn' : undefined;
}

function resources(state: GameState, previous: GameState | null): Resource[] {
  const inv = state.inventory;
  const pInv = previous?.inventory;
  const crew = state.characters.filter((c) => c.status === 'active').length;
  const food = sum(inv, FOOD);
  // Su tek göstergede: içme suyu + ham su (yakıt varsa kaynatılıp içilir).
  const water = count(inv, 'cleanWater') + count(inv, 'dirtyWater');
  const wood = count(inv, 'wood');
  const room = roomClimate(state);
  const heaterLit = room.burn > 0;
  const [rainMin, rainMax] = rainYieldRange(state, heaterLit);
  const prevRoom = previous ? roomClimate(previous) : null;
  const spoil = expectedSpoilage(state);
  const pBal = dailyPowerBalance(state);
  const foodDays = daysLeft(food, dailyFoodUse(state));
  const waterDays = daysLeft(water, Math.max(1, Math.ceil((crew * SURVIVAL.thirst.dailyGain) / SURVIVAL.thirst.cleanWaterRelief)));
  const woodDays = daysLeft(heatStock(inv), room.need);
  const runway = (d: number | undefined) => (d === undefined ? '' : ` Bu hızla ~${d} gün yeter.`);
  return [
    {
      id: 'food',
      label: 'Gıda',
      icon: <StatIcon kind="hunger" size={15} />,
      value: food,
      prev: pInv ? sum(pInv, FOOD) : null,
      tone: daysTone(foodDays, food === 0 ? 'bad' : food <= crew ? 'warn' : undefined),
      days: foodDays,
      title: `${runway(foodDays).trim()} Pişmiş yemek ${count(inv, 'meal')}, konserve ${count(inv, 'canned')}, sebze ${count(inv, 'vegetables')}, çiğ ${count(inv, 'rawFood')}. Bu gece ~${spoil.toFixed(1)} birim bozulabilir${coolerRunning(state) ? ' (erzak dolabı çalışıyor)' : ''}; konserve bozulmaz.`,
    },
    {
      id: 'water',
      label: 'Su',
      icon: <StatIcon kind="thirst" size={15} />,
      value: water,
      prev: pInv ? count(pInv, 'cleanWater') + count(pInv, 'dirtyWater') : null,
      tone: daysTone(waterDays, water === 0 ? 'bad' : water < crew ? 'warn' : undefined),
      days: waterDays,
      title: `${runway(waterDays).trim()} Su ${water}/${waterCapacity(state.structures)}: ${count(inv, 'cleanWater')} içme suyu, ${count(inv, 'dirtyWater')} ham su (ocakta günde bir tencere, 1 odun). Fazlası dökülür; su deposu kapasiteyi artırır.${
        (state.structures.rainCollector ?? 0) > 0 ? ` Toplayıcı bu gece ${rainMin === rainMax ? rainMin : `${rainMin}–${rainMax}`} su getirir.` : ''
      }${waterTainted(state) ? ' Su kaynakları kül ve yakıtla kirli: kaynatmak da tam temizlemez.' : ''}`,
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
      days: woodDays,
      title: `${runway(woodDays).trim()} Odun ${wood}, kömür ${count(inv, 'charcoal')} (kömür 2 odun değeri). Soba bu gece ${room.need} odun değeri yakmak istiyor.`,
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
      unit: 'Ah',
      tone: state.powerStorage === 0 ? 'bad' : pBal.net < 0 ? 'warn' : undefined,
      title: `Akü ${state.powerStorage}/${state.maxPowerStorage} Ah · Günlük net ${pBal.net >= 0 ? `+${pBal.net}` : pBal.net} Ah/gün (Üretim +${pBal.produced} Ah, Tüketim −${pBal.consumed} Ah: Gece iç aydınlatması, tuzak/alarm ve kamera, projektör, hava filtresi, erzak dolabı, telsiz).`,
    },
  ];
}

export function TopBar({
  state,
  previous,
  alerts,
  screen = 'shelter',
  scouts = 0,
  onEndTurn,
  onGo,
  canUndo,
  onUndo,
  onOpenInventory,
  onOpenTrade,
  onOpenRadio,
  onOpenJournal,
  onOpenHelp,
  showGuideButton,
  onShowGuide,
  endTurnLabel = 'Geceyi başlat',
  endTurnDisabled = false,
}: {
  state: GameState;
  previous: GameState | null;
  alerts: Alert[];
  screen?: Screen;
  scouts?: number;
  onEndTurn: () => void;
  onGo: (s: Screen) => void;
  canUndo?: boolean;
  onUndo?: () => void;
  onOpenInventory?: () => void;
  onOpenTrade?: () => void;
  onOpenRadio?: () => void;
  onOpenJournal?: () => void;
  onOpenHelp?: () => void;
  showGuideButton?: boolean;
  onShowGuide?: () => void;
  /** Çevrimiçide gece herkes için birlikte çöktüğünden düğme "hazırım" anlamına gelir. */
  endTurnLabel?: string;
  endTurnDisabled?: boolean;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const motion = useMotion();

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  const day = Math.min(state.day, state.seasonLength);
  const span = Math.max(1, state.seasonLength - 1);
  const pct = ((day - 1) / span) * 100;
  const winterLeft = ((state.winterStart - 1) / span) * 100;
  const winterWidth = ((state.winterEnd - state.winterStart) / span) * 100;
  const winter = isWinter(state);
  const toWinter = state.winterStart - state.day;
  const seasonNote = winter
    ? `Kış · ${state.winterEnd - state.day + 1}g`
    : toWinter > 0
      ? `Kışa ${toWinter}g`
      : `Ateşkese ${state.seasonLength - state.day + 1}g`;
  const top = alerts[0];
  const today = weatherOn(state, state.day);
  const tomorrow = weatherOn(state, state.day + 1);
  const outside = outdoorTemp(state, state.day);
  const outsideTomorrow = outdoorTemp(state, state.day + 1);
  const snow = snowDepth(state, state.day);
  const closed = closedRoads(state).length;
  const roadSummary = closed > 0 ? 'Kapalı' : snow >= 15 ? 'Zor' : 'Açık';

  return (
    <header className="tb tb-unified">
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
            <span
              className="tb-weather"
              title={`Bu gece: ${WEATHER_LABELS[today]}, ${formatTemp(outside)}. Yarın: ${WEATHER_LABELS[tomorrow]}, ${formatTemp(outsideTomorrow)}.`}
            >
              {WEATHER_ICONS[today]} <b className="tb-temp">{formatTemp(outside)}</b>
            </span>
            {snow > 0 && (
              <span
                className={`tb-snow ${closed > 0 ? 'closed' : ''}`}
                data-testid="snow-depth"
                title={`Yol durumu: ${roadSummary}. ${closed > 0 ? `${closed} yol karla kapalı; haritada kesik çizgiyle gösterilir.` : snow >= 15 ? 'Derin kar yürüyüşü zorlaştırıyor.' : 'Yollar açık.'}`}
              >
                ❄ Yol: {roadSummary}
              </span>
            )}
          </div>
          <div className="tb-track">
            <span className="tb-winter" style={{ left: `${winterLeft}%`, width: `${winterWidth}%` }} />
            <span className="tb-progress" style={{ width: `${pct}%` }} />
            <span className="tb-cursor" style={{ left: `${pct}%` }} />
          </div>
        </div>

        <nav className="tb-screens" aria-label="Oyun bölümleri">
          {SCREENS.map((s) => (
            <button
              key={s.id}
              type="button"
              data-screen={s.id}
              className={`tb-screen-btn ${screen === s.id || (s.id === 'shelter' && screen === 'workshop') ? 'on' : ''}`}
              onClick={() => onGo(s.id)}
              title={`Kısayol: ${SCREENS.indexOf(s) + 1}`}
            >
              <span>{s.label}</span>
              {s.id === 'command' && state.pendingNewcomer && <em className="nav-badge alert">kapıda</em>}
              {s.id === 'shelter' && state.craftQueue.length > 0 && <em className="nav-badge">{state.craftQueue.length}</em>}
              {s.id === 'city' && scouts > 0 && <em className="nav-badge">{scouts}</em>}
            </button>
          ))}
        </nav>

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
                {r.days !== undefined && r.days < 30 && (
                  <span className="tb-days" title={`Bu hızla ~${r.days} gün yeter`}>
                    {r.days}g
                  </span>
                )}
                {delta !== 0 && (
                  <span key={`${r.id}-d-${state.day}`} className={`tb-delta ${delta > 0 ? 'up' : 'down'}`}>
                    {delta > 0 ? `+${delta}` : delta}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="tb-actions">
          {showGuideButton && onShowGuide && (
            <button type="button" className="tb-tool tb-guide-btn" onClick={onShowGuide} title="Rehberi göster">
              Rehber
            </button>
          )}
          {onOpenInventory && (
            <button
              type="button"
              className="tb-tool"
              onClick={onOpenInventory}
              title="Depo ve Envanter (Kısayol: E)"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path
                  d="M8 7V5.5a4 4 0 0 1 8 0V7M5 7h14l-1 13H6L5 7Zm4 4.5h6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="tb-tool-text">Depo</span>
            </button>
          )}
          {onOpenTrade && (
            <button
              type="button"
              className="tb-tool"
              onClick={onOpenTrade}
              title="Ticaret ve Fraksiyonlar (Kısayol: T)"
            >
              <span aria-hidden="true">⚖</span>
              <span className="tb-tool-text">Ticaret</span>
            </button>
          )}
          {onOpenRadio && (
            <button
              type="button"
              className="tb-tool"
              onClick={onOpenRadio}
              title="Telsiz ve İttifaklar (Kısayol: R)"
            >
              <span aria-hidden="true">📡</span>
              <span className="tb-tool-text">Telsiz</span>
            </button>
          )}
          {onOpenJournal && (
            <button
              type="button"
              className="tb-tool"
              onClick={onOpenJournal}
              title="Günlük ve Raporlar (Kısayol: G)"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path
                  d="M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Zm0 12.5a3 3 0 0 1 3-3h9.5M9 8.5h5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="tb-tool-text">Günlük</span>
            </button>
          )}

          <SoundButton />

          <div className="tb-more-wrap" ref={moreRef}>
            <button
              type="button"
              className="tb-tool tb-more-btn"
              aria-expanded={moreOpen}
              aria-label="Diğer araçlar"
              title="Hareket ayarları ve kısayollar"
              onClick={() => setMoreOpen((v) => !v)}
            >
              ⋯
            </button>
            {moreOpen && (
              <div className="tb-more-pop" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="tb-more-item"
                  data-level={motion}
                  onClick={() => setMotion(nextMotion(motion))}
                >
                  <span className="motion-dot" aria-hidden="true" />
                  <span>Sahne Hareketi: {MOTION_LABELS[motion]}</span>
                </button>
                {onOpenHelp && (
                  <button
                    type="button"
                    role="menuitem"
                    className="tb-more-item"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenHelp();
                    }}
                  >
                    <span>⌨ Klavye Kısayolları (?)</span>
                  </button>
                )}
              </div>
            )}
          </div>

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
            disabled={!!state.gameOver || endTurnDisabled}
            onClick={onEndTurn}
            title="Kısayol: N"
          >
            <StatIcon kind="night" size={16} />
            <span>{endTurnLabel}</span>
          </button>
        </div>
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
