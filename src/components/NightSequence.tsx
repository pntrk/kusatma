// "Geceyi başlat"tan sonra oynayan etkileşimli gece sahnesi ve ardından gelen sabah raporu.
// Kritik gece anlarında saat duraklar, oyuncu anlık taktik müdahale kararı verir ve sonuç sabaha işlenir.
import { play } from '../sound';
import {
  ARCHETYPES,
  ITEMS,
  ITEM_RARITY,
  LOCATIONS,
  ROUTES,
  buildNightTactic,
  canAffordTacticChoice,
  count,
  isWinter,
  missionOf,
  type Character,
  type GameState,
  type Inventory,
  type ItemId,
  type LocationId,
  type NightTacticChoice,
  type NightTacticEvent,
  type NightLog,
  raidTargetName,
} from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES, SCENE_ILLUSTRATIONS } from '../art';
import { LOCATION_2D_COORDS, SHELTER_2D_COORD, edgePoints, scoutPath, sx, sy } from '../mapGeometry';
import { cityInput, nightCitySpec, patrolEdges } from '../scene/cityScene';
import { getMotion } from '../scene/motion';
import { SceneCanvas } from '../scene/SceneCanvas';
import { controllerColor } from '../territoryUi';
import { MapPatrol, Mover } from './StreetActors';
import { NightScout, useNightClock } from './NightScouts';
import { planNightTrip } from '../scene/nightTrip';
import { MAP_SCALE } from '../streets';
import { EntryTag } from './MissionPicker';
import { DISTANT_HOUR_IDX, NightShelterStage, RAID_HOUR_IDX } from './NightShelterStage';
import { ThreatBadge } from './NightThreat';
import { DISTRICT_ANCHORS } from '../territoryUi';
import { itemShortUse } from '../itemGraph';
import { ItemThumb } from './ItemMedia';
import { NightFilm, filmShots } from './NightFilm';
import { ItemIcon, StatIcon } from './icons';

const FOOD = ['meal', 'canned', 'vegetables', 'rawFood'] as const;
const MEDS = ['bandage', 'meds', 'antibiotics', 'insulin', 'painkillers', 'sterileKit'] as const;
const sum = (inv: Inventory, ids: readonly string[]) => ids.reduce((s, id) => s + count(inv, id as never), 0);

const HOURS = [22, 23, 0, 1, 2, 3, 4, 5, 6];
const HOUR_MS = 460;
/** Dışarıda yağmacı varken saat daha ağır akar: köşede durup kolaçan etmesi, eğilerek yaklaşması görülsün. */
const SCOUT_HOUR_MS = 700;
/** Gece sahnesinin temel süresi (1x hızda, son saatten sonraki bekleme dahil). */
const NIGHT_MS = (HOURS.length - 1) * HOUR_MS + 650;

const prefersReducedMotion = () =>
  getMotion() === 'off' ||
  (typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const MISSION_STROKE = { search: '#ff8a47', scout: '#9cc7e8', support: '#e5533d', patrol: '#6bd389' } as const;

/** Gece haritası: ekip, gerçek yollarından tam boy keşifçi figürüyle hedefe yürür; devriye askerleri sokakları tarar. */
function NightMap({
  before,
  after,
  highlightLoc,
  cue,
  log,
  hourIdx,
  stepMs,
  running,
}: {
  before: GameState;
  after: GameState;
  highlightLoc: LocationId | 'home' | null;
  cue: NightTacticChoice['visualCue'] | null;
  log: NightLog | null;
  /** Gecenin saati (0 = 22:00) ve bu saatin süresi: figürler gece saatiyle birlikte yürür. */
  hourIdx: number;
  stepMs: number;
  running: boolean;
}) {
  const spec = useMemo(() => nightCitySpec(cityInput(before, null)), [before]);
  const scouts = useMemo(
    () => before.characters.filter((c) => c.status === 'active' && c.orders.night.kind === 'scavenge'),
    [before],
  );
  const patrols = useMemo(() => patrolEdges(before, ROUTES), [before]);
  const clock = useNightClock(hourIdx, stepMs, running);
  // Her yağmacının gece planı: yolu, köşe durakları, dönüş yürüyüşü (yaralı, yüklü, kaçan)
  const trips = useMemo(
    () =>
      scouts.map((c, i) => {
        const n = c.orders.night;
        if (n.kind !== 'scavenge') return null;
        const enc = log?.encounters.find((e) => e.charId === c.id);
        const now = after.characters.find((x) => x.id === c.id);
        const hurt = !now || now.status !== 'active' || now.health < c.health - 4;
        const loot = log?.scoutLoot?.find((r) => r.charId === c.id);
        const loaded = !!loot && Object.values(loot.items).some((q) => (q ?? 0) > 0);
        const { pts, end } = scoutPath(before, n.locationId);
        return {
          c,
          enc,
          hurt,
          end,
          stroke: MISSION_STROKE[missionOf(n)],
          plan: planNightTrip(pts, { index: i, hurt, escaped: enc?.kind === 'escaped', loaded }),
        };
      }),
    [scouts, before, after, log],
  );
  // Yağmacılar hedefe varınca (01:00) olanlar haritada görünür
  const arrived = hourIdx >= 3;

  const highlightCoord =
    highlightLoc === 'home'
      ? SHELTER_2D_COORD
      : highlightLoc
        ? LOCATION_2D_COORDS[highlightLoc]
        : null;

  return (
    <div className={`ns-map ${cue ? `ns-cue-${cue}` : ''}`} aria-hidden="true">
      <div className="ns-map-layer" style={{ animationDuration: `${NIGHT_MS + 1500}ms` }}>
        <img
          className="ns-map-img"
          src={isWinter(before) ? SCENE_ILLUSTRATIONS.cityTacticalMapWinter : SCENE_ILLUSTRATIONS.cityTacticalMap}
          alt=""
          draggable={false}
        />
        <div className="ns-map-tint" />
        <SceneCanvas spec={spec} />
        <svg className="ns-map-svg" viewBox="0 0 1000 560" preserveAspectRatio="none">
          <defs>
            <clipPath id="nsFaceClip">
              <circle r="12" cx="0" cy="0" />
            </clipPath>
            <clipPath id="walkerBadgeClip">
              <circle r="6" cx="0" cy="0" />
            </clipPath>
          </defs>
          <g className="ns-home-pin" transform={`translate(${sx(SHELTER_2D_COORD)} ${sy(SHELTER_2D_COORD)})`}>
            <circle className="ns-home-ring" r="16" />
            <circle r="6" />
          </g>
          {highlightCoord && (
            <g className="ns-tactic-beacon" transform={`translate(${sx(highlightCoord)} ${sy(highlightCoord)})`}>
              <circle className="ns-beacon-ring" r="24" />
              <circle className="ns-beacon-ring delay" r="16" />
              <circle r="7" fill="#ff9e4a" />
            </g>
          )}
          {/* Gece sokaklarında fenerleriyle devriye gezen fraksiyon askerleri */}
          {patrols.map((edge, i) => {
            const color = controllerColor(before.districts[edge.a].controller);
            return (
              <g key={`ns_patrol_${edge.a}_${edge.b}`} className="city-patrol">
                <Mover
                  pts={edgePoints(edge, edge.a)}
                  speed={MAP_SCALE.walkSpeed * 2.6}
                  dwell={1.6}
                  phase={(i * 0.37) % 1}
                >
                  <MapPatrol color={color} lamp />
                </Mover>
              </g>
            );
          })}
          {/* Öbür sığınaklarda baskın: uzak mahallede ateş ve namlu ışıkları */}
          {hourIdx >= DISTANT_HOUR_IDX && (log?.rivalRaids ?? []).map((r) => {
            const rival = before.rivals?.find((x) => x.id === r.targetId);
            const a = rival ? DISTRICT_ANCHORS[rival.district] : null;
            if (!a) return null;
            return (
              <g
                key={`rw_${r.targetId}`}
                className={`ns-rival-raid ${r.success ? 'lost' : 'held'}`}
                transform={`translate(${sx(a)} ${sy(a) - 14})`}
              >
                <circle className="ns-rr-glow" r="22" />
                <circle className="ns-rr-flash f1" cx="-8" cy="-4" r="3" />
                <circle className="ns-rr-flash f2" cx="7" cy="3" r="2.6" />
                <circle className="ns-rr-flash f3" cx="0" cy="-10" r="2.2" />
              </g>
            );
          })}
          {/* Eve baskın: sığınağın işareti kırmızı yanıp söner */}
          {log?.homeRaid && hourIdx >= RAID_HOUR_IDX && (
            <g
              className={`ns-home-raid ${log.homeRaid.success ? 'lost' : 'held'}`}
              transform={`translate(${sx(SHELTER_2D_COORD)} ${sy(SHELTER_2D_COORD)})`}
            >
              <circle r="26" />
              <circle className="delay" r="18" />
            </g>
          )}
          {trips.map((t) => {
            if (!t) return null;
            const { c, enc, end, stroke, hurt, plan } = t;
            return (
              <g key={c.id}>
                <circle className="ns-target" cx={sx(end)} cy={sy(end)} r="7" fill={stroke} />
                {arrived && enc && (enc.kind === 'won' || enc.kind === 'lost' || enc.kind === 'ambushed') && (
                  <g className={`ns-clash ${enc.kind}`} transform={`translate(${sx(end)} ${sy(end)})`}>
                    <circle className="f1" cx="-9" cy="-6" r="3.4" />
                    <circle className="f2" cx="8" cy="-2" r="3" />
                    <circle className="f3" cx="-2" cy="7" r="2.6" />
                  </g>
                )}
                {arrived && enc && enc.kind === 'escaped' && (
                  <circle className="ns-escape" cx={sx(end)} cy={sy(end)} r="9" style={{ animationDelay: '200ms' }} />
                )}
                {arrived && hurt && (
                  <circle className="ns-hit" cx={sx(end)} cy={sy(end)} r="10" style={{ animationDelay: '320ms' }} />
                )}
                <NightScout
                  plan={plan}
                  stroke={stroke}
                  portrait={ARCHETYPE_PORTRAITS[c.archetype]}
                  clipId="walkerBadgeClip"
                  clock={clock}
                />
              </g>
            );
          })}
        </svg>
      </div>
      {cue && <div className={`ns-cue-flash cue-${cue}`} />}
    </div>
  );
}

/** Bu gecenin özeti (yalnızca bu geceye aitse). */
function nightLogOf(before: GameState, after: GameState): NightLog | null {
  const log = after.nightLog;
  return log && log.day === before.day ? log : null;
}

/** Baskın saatlerinde gece yavaşlar: kapıdaki çatışma görülebilsin. */
const RAID_HOLD = 3.2;

const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];

function NightScene({
  before,
  after,
  tactic,
  tacticResolved,
  onPickTactic,
  onDone,
  onSkipToMorning,
}: {
  before: GameState;
  after: GameState;
  tactic: NightTacticEvent | null;
  tacticResolved: boolean;
  onPickTactic: (choice: NightTacticChoice) => void;
  onDone: () => void;
  onSkipToMorning: () => void;
}) {
  const [hourIdx, setHourIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [cue, setCue] = useState<NightTacticChoice['visualCue'] | null>(null);
  const [tacticFeedback, setTacticFeedback] = useState<string | null>(null);

  const crew = before.characters.filter((c) => c.status === 'active');
  const scouts = crew.filter((c) => c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer');

  const log = useMemo(() => nightLogOf(before, after), [before, after]);
  const raidNight = !!log?.homeRaid;
  const currentHour = HOURS[hourIdx]!;
  const tacticActive = !!tactic && !tacticResolved && currentHour === tactic.triggerHour;

  // Baskın saatlerinde ve yağmacıların dönüşünde gece yavaşlar: kapıdaki çatışma ve eve dönüş görülsün.
  const hold =
    raidNight && hourIdx === RAID_HOUR_IDX
      ? RAID_HOLD * 2
      : raidNight && hourIdx === RAID_HOUR_IDX - 1
        ? RAID_HOLD
        : scouts.length > 0 && hourIdx === HOURS.length - 2
          ? 1.7
          : 1;
  const stepMs = Math.round(((scouts.length > 0 ? SCOUT_HOUR_MS : HOUR_MS) * hold) / speed);
  const clockRunning = !paused && !tacticActive;

  useEffect(() => {
    if (paused || tacticActive) return;
    if (hourIdx >= HOURS.length - 1) {
      const t = setTimeout(onDone, Math.round((scouts.length > 0 ? 1100 : 650) / speed));
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setHourIdx((i) => i + 1), stepMs);
    return () => clearTimeout(t);
  }, [hourIdx, onDone, paused, speed, tacticActive, stepMs, scouts.length]);

  const handleChoose = (choice: NightTacticChoice) => {
    onPickTactic(choice);
    setCue(choice.visualCue);
    setTacticFeedback(choice.resultText);
    play(choice.visualCue === 'gunfire' ? 'error' : 'dawn');
    window.setTimeout(() => setCue(null), 1000);
  };

  const handleSkip = () => {
    if (tactic && !tacticResolved) {
      const idx = HOURS.indexOf(tactic.triggerHour);
      if (idx >= 0) {
        setPaused(false);
        setHourIdx(idx);
        return;
      }
    }
    onSkipToMorning();
  };

  const progress = hourIdx / (HOURS.length - 1);
  const hour = String(currentHour).padStart(2, '0');

  return (
    <div className={`ns-night ${tacticActive ? 'is-tactic-paused' : ''}`} style={{ ['--dawn' as string]: progress }}>
      <div className="ns-dusk" aria-hidden="true" />
      <div className="ns-stars" aria-hidden="true" />
      <div
        className="ns-moon"
        aria-hidden="true"
        style={{ transform: `translate(${progress * 60}vw, ${Math.sin(progress * Math.PI) * -40}px)` }}
      />
      <div className="ns-night-inner has-stage">
        <div className="ns-header-row">
          <p className="ns-eyebrow">{before.day}. gece</p>
          {tacticActive && <span className="ns-alert-tag mono">TAKTİK MÜDAHALE</span>}
          {!tacticActive && raidNight && hourIdx >= RAID_HOUR_IDX - 1 && hourIdx <= RAID_HOUR_IDX && (
            <span className="ns-alert-tag ns-raid-tag mono">BASKIN</span>
          )}
          <ThreatBadge day={before.day} />
        </div>
        <p className="ns-clock" aria-live="off">
          {hour}:00
        </p>

        <div className="ns-col ns-col-map">
          <NightMap
            before={before}
            after={after}
            highlightLoc={tacticActive && tactic ? tactic.locationId : null}
            cue={cue}
            log={log}
            hourIdx={hourIdx}
            stepMs={stepMs}
            running={clockRunning}
          />

          {scouts.length > 0 ? (
            <ul className="ns-lanes">
              {scouts.map((c, i) => {
                const n = c.orders.night;
                if (n.kind === 'raidPlayer') {
                  const rName = raidTargetName(before, n.targetPlayerId);
                  return (
                    <li key={c.id} className="ns-lane ns-raid" style={{ animationDelay: `${i * 120}ms` }}>
                      <img className="ns-face" src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                      <span className="ns-path" aria-hidden="true">
                        <span className="ns-walker" style={{ animationDelay: `${i * 180}ms` }} />
                      </span>
                      <span className="ns-dest">
                        <img src={LOCATION_IMAGES.apartment} alt="" />
                        <span>
                          <strong>{firstName(c)}</strong> {rName ?? 'Sığınak'}
                          <em>{n.mode === 'scout' ? 'gözetleme' : 'baskın'}</em>
                        </span>
                      </span>
                    </li>
                  );
                }
                if (n.kind !== 'scavenge') return null;
                const scoutLootRecord = log?.scoutLoot?.find((s) => s.charId === c.id);
                const lootEntries =
                  hourIdx >= 4 && scoutLootRecord
                    ? (Object.entries(scoutLootRecord.items) as [ItemId, number][]).filter(([, q]) => q > 0)
                    : [];
                return (
                  <li key={c.id} className="ns-lane" style={{ animationDelay: `${i * 120}ms` }}>
                    <img className="ns-face" src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                    <span className="ns-path" aria-hidden="true">
                      <span className="ns-walker" style={{ animationDelay: `${i * 180}ms` }} />
                    </span>
                    <span className="ns-dest">
                      <img src={LOCATION_IMAGES[n.locationId]} alt="" />
                      <span>
                        <strong>{firstName(c)}</strong> {LOCATIONS[n.locationId].name}
                        <em>
                          {missionOf(n) === 'scout'
                            ? 'gözetleme'
                            : missionOf(n) === 'support'
                              ? 'cephe desteği'
                              : n.stance === 'aggressive'
                                ? 'agresif'
                                : 'temkinli'}
                        </em>
                      </span>
                    </span>
                    {lootEntries.length > 0 && (
                      <div className="ns-lane-loot" aria-label={`${firstName(c)} topladığı ganimetler`}>
                        {lootEntries.map(([itemId, qty]) => (
                          <span key={itemId} className="ns-lane-loot-chip" title={`${ITEMS[itemId].name} (+${qty})`}>
                            <ItemThumb item={itemId} size={22} />
                            <b className="mono">+{qty}</b>
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="ns-quiet">Bu gece kimse dışarı çıkmadı.</p>
          )}
        </div>

        <div className="ns-col ns-col-home">
          <NightShelterStage before={before} after={after} hourIdx={hourIdx} speed={speed} log={log} holdRaid={tacticActive} />

          {tacticActive && tactic && (
            <section className="ns-tactic-card" aria-label={tactic.title}>
              <div className="ns-tactic-head">
                <span className="mono ns-tactic-sub">{tactic.subtitle}</span>
                <h3>{tactic.title}</h3>
                <p>{tactic.description}</p>
              </div>
              <div className="ns-tactic-choices">
                {tactic.choices.map((ch) => {
                  const afford = canAffordTacticChoice(after, ch);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`ns-tactic-btn ${!afford.ok ? 'disabled' : ''}`}
                      disabled={!afford.ok}
                      onClick={() => handleChoose(ch)}
                      title={afford.ok ? ch.detail : afford.reason}
                    >
                      <span className="ns-tactic-btn-top">
                        <strong>{ch.label}</strong>
                        {ch.costLabel && (
                          <span className={`ns-tactic-cost mono ${!afford.ok ? 'bad-text' : ''}`}>
                            {ch.costLabel}
                          </span>
                        )}
                      </span>
                      <span className="ns-tactic-btn-detail">{afford.ok ? ch.detail : afford.reason}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {tacticFeedback && !tacticActive && (
            <p className="ns-tactic-feedback" role="status">
              {tacticFeedback}
            </p>
          )}
        </div>
      </div>

      <div className="ns-controls">
        {!tacticActive && (
          <>
            <button type="button" className="ns-ctrl-btn" onClick={() => setPaused((p) => !p)}>
              {paused ? '▶ Devam' : '❚❚ Duraklat'}
            </button>
            <button
              type="button"
              className="ns-ctrl-btn mono"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              title="Gece akış hızını değiştir"
            >
              {speed}×
            </button>
          </>
        )}
        <button type="button" className="ns-ctrl-btn ns-ctrl-skip" onClick={handleSkip}>
          {tactic && !tacticResolved && !tacticActive ? 'Kritik ana atla' : tacticActive ? 'Karar bekleniyor' : 'Atla'}
        </button>
      </div>
    </div>
  );
}

function MorningReport({ before, after, onClose }: { before: GameState; after: GameState; onClose: () => void }) {
  const report = after.reports[0];
  const log = nightLogOf(before, after);
  const resources = [
    { id: 'food', label: 'Gıda', icon: <StatIcon kind="hunger" size={18} />, a: sum(before.inventory, FOOD), b: sum(after.inventory, FOOD) },
    { id: 'water', label: 'Su', icon: <StatIcon kind="thirst" size={18} />, a: count(before.inventory, 'cleanWater'), b: count(after.inventory, 'cleanWater') },
    { id: 'meds', label: 'İlaç', icon: <ItemIcon item="meds" size={18} />, a: sum(before.inventory, MEDS), b: sum(after.inventory, MEDS) },
    { id: 'wood', label: 'Odun', icon: <ItemIcon item="wood" size={18} />, a: count(before.inventory, 'wood'), b: count(after.inventory, 'wood') },
  ];
  const people = before.characters
    .filter((c) => c.status === 'active')
    .map((c) => ({ c, now: after.characters.find((x) => x.id === c.id) ?? c }));

  const scoutLootList = (log?.scoutLoot ?? []).map((record) => {
    const char = before.characters.find((c) => c.id === record.charId);
    const items = (Object.entries(record.items) as [ItemId, number][]).filter(([, q]) => q > 0);
    return { record, char, items };
  });

  const homeRaid = log?.homeRaid ?? null;
  const stolenPairs = homeRaid?.stolenItems
    ? (Object.entries(homeRaid.stolenItems) as [ItemId, number][]).filter(([, q]) => q > 0)
    : [];

  return (
    <div className="ns-morning">
      <div className="ns-morning-inner">
        <header className="ns-morning-head">
          <p className="ns-eyebrow">Sabah raporu</p>
          <h2>{after.day}. gün</h2>
        </header>

        <ul className="ns-res">
          {resources.map((r) => {
            const d = r.b - r.a;
            return (
              <li key={r.id} data-res={r.id}>
                <span className="ns-res-icon">{r.icon}</span>
                <span className="ns-res-label">{r.label}</span>
                <strong>{r.b}</strong>
                {d !== 0 && <span className={`ns-res-d ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? `+${d}` : d}</span>}
              </li>
            );
          })}
        </ul>

        {/* Gece Keşifçilerinin Topladığı Ganimetlerin Görsel Kart Listesi */}
        {scoutLootList.length > 0 && (
          <section className="ns-loot-showcase" aria-label="Gece keşif ganimetleri">
            <h3 className="ns-section-title">Keşiften gelenler</h3>
            <div className="ns-scout-loot-list">
              {scoutLootList.map(({ record, char, items }) => {
                if (!char) return null;
                const totalUnits = items.reduce((s, [, q]) => s + q, 0);
                return (
                  <div key={record.charId} className="ns-scout-loot-block">
                    <div className="ns-scout-loot-head">
                      <img className="ns-scout-avatar" src={ARCHETYPE_PORTRAITS[char.archetype]} alt={char.name} />
                      <div className="ns-scout-meta">
                        <strong>{char.name}</strong>
                        <span>
                          {LOCATIONS[record.locationId].name} · {totalUnits > 0 ? `${totalUnits} parça ganimet` : 'Eli boş döndü'}
                        </span>
                      </div>
                    </div>
                    {items.length > 0 ? (
                      <div className="ns-loot-grid">
                        {items.map(([itemId, qty]) => (
                          <div key={itemId} className={`ns-loot-card rarity-${ITEM_RARITY[itemId]}`}>
                            <ItemThumb item={itemId} size={36} />
                            <div className="ns-loot-card-info">
                              <span className="ns-loot-name">{ITEMS[itemId].name}</span>
                              <em className="ns-loot-use">{itemShortUse(itemId)}</em>
                              <strong className="ns-loot-qty mono good-text">+{qty}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="small muted no-margin">Bu bölgeden malzeme çıkarılamadı.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Gece Sığınak Baskını Görsel Soygun & Savunma Dökümü */}
        {homeRaid && (
          <section className={`ns-raid-showcase ${homeRaid.success ? 'breached' : 'repelled'}`} aria-label="Sığınak baskını raporu">
            <div className="ns-raid-head">
              <div>
                <span className="mono small">{homeRaid.success ? '⚠ SIĞINAK SOYGUNU' : '🛡 BASKIN PÜSKÜRTÜLDÜ'}</span>
                <h3>{homeRaid.attackers} ({homeRaid.size} kişi)</h3>
              </div>
              <div className="ns-raid-badges">
                {(homeRaid.savedByDefense ?? 0) > 0 && (
                  <span className="ns-def-badge good">
                    🛡 Savunma puanı {homeRaid.savedByDefense} eşyayı kurtardı
                  </span>
                )}
                {(homeRaid.hiddenSaved ?? 0) > 0 && (
                  <span className="ns-def-badge neutral">
                    🔒 Gizli zula {homeRaid.hiddenSaved} eşyayı sakladı
                  </span>
                )}
              </div>
            </div>
            {stolenPairs.length > 0 ? (
              <div className="ns-loot-grid stolen">
                {stolenPairs.map(([itemId, qty]) => (
                  <div key={itemId} className="ns-loot-card is-stolen">
                    <ItemThumb item={itemId} size={36} />
                    <div className="ns-loot-card-info">
                      <span className="ns-loot-name">{ITEMS[itemId].name}</span>
                      <strong className="ns-loot-qty mono bad-text">-{qty}</strong>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="small good-text no-margin">
                {homeRaid.success
                  ? 'Savunma direnci sayesinde yağmacılar depodan hiçbir eşya çalamadan kaçtı!'
                  : 'Sığınak savunması yağmacıları kapıdan geri püskürttü; depodan tek bir eşya bile eksilmedi.'}
              </p>
            )}
          </section>
        )}

        <ul className="ns-people">
          {people.map(({ c, now }) => {
            const dh = now.health - c.health;
            const gone = now.status !== 'active';
            return (
              <li key={c.id} className={gone ? `gone ${now.status}` : ''}>
                <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                <span className="ns-person">
                  <strong>{firstName(c)}</strong>
                  <span>
                    {now.status === 'dead'
                      ? 'Hayatını kaybetti'
                      : now.status === 'left'
                        ? 'Sığınağı terk etti'
                        : ARCHETYPES[c.archetype].name}
                  </span>
                </span>
                {!gone && dh !== 0 && (
                  <span className={`ns-hp ${dh > 0 ? 'up' : 'down'}`} title="Sağlık değişimi">
                    {dh > 0 ? `+${dh}` : dh} sağlık
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <ol className="ns-entries">
          {(report?.entries.length ? report.entries : [{ tone: 'neutral' as const, text: 'Sessiz bir gece geçti.' }]).map((e, i) => (
            <li key={i} className={`ns-entry ${e.tone}`}>
              <EntryTag tag={'tag' in e ? e.tag : undefined} />
              {e.text}
            </li>
          ))}
        </ol>

        <button className="ns-start" onClick={onClose} autoFocus>
          Güne başla
        </button>
      </div>
    </div>
  );
}

export function NightSequence({
  before,
  after,
  onResolveTactic,
  onClose,
  closing,
}: {
  before: GameState;
  after: GameState;
  onResolveTactic?: (event: NightTacticEvent, choiceId: string) => void;
  onClose: () => void;
  closing?: boolean;
}) {
  // Kritik taktik olayı gece başında bir kez belirlenir; müdahale sonrası yeniden tetiklenmez.
  const [tactic] = useState<NightTacticEvent | null>(() => buildNightTactic(before, after));
  const [tacticResolved, setTacticResolved] = useState(false);
  // Gece filmi: yağmaya çıkanların gecesi, harita ile sabah raporu arasında
  const [shots] = useState(() => filmShots(before, after));
  // Film içeriktir, süs değil: yalnız oyuncu hareketi tamamen kapattıysa atlanır
  const afterNight = (): 'film' | 'morning' => (shots.length > 0 && getMotion() !== 'off' ? 'film' : 'morning');
  const [phase, setPhase] = useState<'night' | 'film' | 'morning'>(() =>
    prefersReducedMotion() && !buildNightTactic(before, after) ? 'morning' : 'night',
  );
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (phase !== 'film') play(phase === 'night' ? 'night' : 'dawn');
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (phase === 'night' && tactic && !tacticResolved) return;
      setPhase((p) => {
        if (p === 'night') return afterNight();
        if (p === 'film') return 'morning';
        closeRef.current();
        return p;
      });
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [phase, tactic, tacticResolved]);

  const handlePickTactic = (choice: NightTacticChoice) => {
    if (!tactic || tacticResolved) return;
    setTacticResolved(true);
    onResolveTactic?.(tactic, choice.id);
  };

  return (
    <div
      className={`ns ns-${phase}-phase ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Gece ve sabah raporu"
    >
      {phase === 'night' ? (
        <NightScene
          before={before}
          after={after}
          tactic={tactic}
          tacticResolved={tacticResolved}
          onPickTactic={handlePickTactic}
          onDone={() => setPhase(afterNight())}
          onSkipToMorning={() => setPhase('morning')}
        />
      ) : phase === 'film' ? (
        <NightFilm shots={shots} onDone={() => setPhase('morning')} />
      ) : (
        <MorningReport before={before} after={after} onClose={onClose} />
      )}
    </div>
  );
}
