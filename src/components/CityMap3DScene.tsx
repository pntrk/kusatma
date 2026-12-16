import {
  ABUNDANCE_LABELS,
  BRIDGE_COST,
  DISTRICTS,
  DISTRICT_IDS,
  LOCATIONS,
  LOCATION_IDS,
  ROUTES,
  roadStates,
  activeCharacters,
  factionAttitude,
  isBridgeAccessible,
  isBroken,
  isContested,
  isOffensiveActive,
  isWinter,
  offensiveOrigin,
  planRoute,
  riskLabel,
  type DistrictId,
  type GameState,
  type LocationId,
  type MultiplayerCityState,
} from '@kusatma/rules';
import {
  ATTITUDE_LABELS,
  DISTRICT_ANCHORS,
  FACTION_COLORS,
  FACTION_SHORT,
  INDEPENDENT_COLOR,
  controllerColor,
  controllerShort,
} from '../territoryUi';
import { useMemo, useState } from 'react';
import { LOCATION_2D_COORDS, SHELTER_2D_COORD, edgePath, edgePoints, routePath, scoutPath, sx, sy } from '../mapGeometry';
import { ScenePan } from './ScenePan';
import { SceneCanvas } from '../scene/SceneCanvas';
import { cityInput, citySceneSpec, patrolEdges } from '../scene/cityScene';
import { useMotion } from '../scene/motion';
import { MapPatrol, MapPerson, MapSentry, MapSkirmish, MapTruck, Mover, ScoutBadge, type MapPersonKind } from './StreetActors';
import { DISTRICT_DOORS, LOCATION_DOORS, MAP_ENTRIES, MAP_SCALE, pathD, pathLength, pointAt, streetPath, type Pt } from '../streets';
import {
  ARCHETYPE_PORTRAITS,
  HUB_IMAGES,
  LOCATION_IMAGES,
  LOCATION_MAP_META,
  SCENE_ILLUSTRATIONS,
} from '../art';
import type { CityPlace } from './HubPanels';
import { lootKinds, type TargetIntel } from '../expedition';

type MapRegionFocus = 'iso' | 'west' | 'bridge' | 'east';

const MAP_ZOOM_PRESETS: Record<MapRegionFocus, { label: string; transform: string }> = {
  iso: { label: 'Tüm şehir', transform: 'scale(1) translate(0%, 0%)' },
  west: { label: 'Batı yakası', transform: 'scale(1.36) translate(16%, 2%)' },
  bridge: { label: 'Köprü', transform: 'scale(1.42) translate(-8%, -2%)' },
  east: { label: 'Doğu yakası', transform: 'scale(1.38) translate(-21%, 2%)' },
};

const TRADER_2D_COORD = { xPct: 22, yPct: 82 };
const CHURCH_2D_COORD = { xPct: 49, yPct: 37 };
const BRIDGE_2D_COORD = { xPct: 63.5, yPct: 51 };

/** Kamyon haritanın dışından, en kısa sokak yoluyla gelir. */
function convoyPath(target: Pt): Pt[] {
  let best: Pt[] = [];
  let bl = Infinity;
  for (const e of MAP_ENTRIES) {
    const p = streetPath(e, target);
    const l = pathLength(p);
    if (l < bl) {
      bl = l;
      best = p;
    }
  }
  return best;
}

/** Sakin sokaklarda yürüyen siviller: kuyudan su, enkazdan odun taşıyanlar. */
const AMBIENT_WALKERS: {
  district: DistrictId;
  pts: Pt[];
  kind: MapPersonKind;
  coat: string;
  pace: number;
  dwell: number;
  phase: number;
}[] = [
  { district: 'oldQuarter', pts: [[100, 256], [150, 287], [200, 320]], kind: 'civilian-f', coat: '#5b4a42', pace: 0.8, dwell: 7, phase: 0.1 },
  { district: 'oldQuarter', pts: [[255, 368], [300, 398], [345, 428]], kind: 'civilian-m', coat: '#3f4650', pace: 0.9, dwell: 5, phase: 0.55 },
  { district: 'deadEnd', pts: [[200, 405], [150, 440], [120, 461]], kind: 'civilian-m', coat: '#55503f', pace: 0.7, dwell: 9, phase: 0.3 },
  { district: 'centralBlvd', pts: [[548, 330], [540, 385], [534, 420]], kind: 'civilian-f', coat: '#4a3f48', pace: 0.85, dwell: 6, phase: 0.75 },
];

function onlineShelterTo2D(mapX: number, mapZ: number, index: number): { xPct: number; yPct: number } {
  const presets = [
    // Mekân pinlerinden uzak boş noktalar (eskiden ikisi Fırın ve Karakol'un üstüne düşüyordu)
    { xPct: 15, yPct: 22 },
    { xPct: 62, yPct: 90 },
    { xPct: 70, yPct: 10 },
    { xPct: 68, yPct: 64 },
  ];
  if (index < presets.length) return presets[index]!;
  const xPct = Math.max(10, Math.min(90, 50 + mapX * 2.1));
  const yPct = Math.max(14, Math.min(86, 50 + mapZ * 3.2));
  return { xPct, yPct };
}

export function CityMap3DScene({
  state,
  previous,
  cityState,
  selectedId,
  onSelectLocation,
  onSelectHidden,
  onSelectPlace,
  onSelectPlayerShelter,
  onRepairBridge,
  pinIntel,
  intelFor,
  hideInspector,
}: {
  /** Seçili kişi için her mekânın başarı ve ganimet özeti (pin rozetleri). */
  pinIntel?: Partial<Record<LocationId, TargetIntel>>;
  /** Rozetlerin kimin için hesaplandığı (pin başlığında görünür). */
  intelFor?: string;
  /** Alt bilgi çubuğunda mekân özetini gizler (hedef kartı ayrıca gösteriliyorsa). */
  hideInspector?: boolean;
  state: GameState;
  previous: GameState | null;
  cityState: MultiplayerCityState | null;
  selectedId: LocationId;
  onSelectLocation: (id: LocationId) => void;
  onSelectHidden?: (district: DistrictId) => void;
  onSelectPlace?: (place: CityPlace) => void;
  onSelectPlayerShelter?: (shelterId: string) => void;
  onRepairBridge: () => void;
}) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [camMode, setCamMode] = useState<MapRegionFocus>('iso');
  const [showHubs, setShowHubs] = useState(true);

  const winter = isWinter(state);
  const motion = useMotion();
  const reduceMotion = motion === 'off';
  const sceneKey = JSON.stringify(cityInput(state, previous));
  const sceneSpec = useMemo(() => citySceneSpec(JSON.parse(sceneKey)), [sceneKey]);
  const patrols = motion !== 'off' ? patrolEdges(state, ROUTES) : [];
  const roads = roadStates(state);
  const active = activeCharacters(state);
  const scouts = active.filter((c) => c.orders.night.kind === 'scavenge' && !isBroken(c));
  const convoyLoc = state.cityEvents.find((e) => e.kind === 'convoy')?.targetLocation;

  const selDef = LOCATIONS[selectedId];
  const selMeta = LOCATION_MAP_META[selectedId];
  const selState = state.locations.find((l) => l.id === selectedId);
  const bridgeOk = isBridgeAccessible(state, selectedId);
  const selDistrict = state.districts[selDef.district];
  const selRoute = planRoute(state, selectedId);
  const scoutedCount = DISTRICT_IDS.filter((id) => state.districts[id].fog === 'scouted').length;
  // Dünden bu yana sisi kalkan ve el değiştiren mahalleler (bir kerelik animasyonlar için)
  const prevDistricts = previous && previous.day === state.day - 1 ? previous.districts : null;
  const lifted = prevDistricts
    ? DISTRICT_IDS.filter((id) => prevDistricts[id] && prevDistricts[id].fog !== state.districts[id].fog)
    : [];
  const captured = prevDistricts
    ? DISTRICT_IDS.filter((id) => prevDistricts[id] && prevDistricts[id].controller !== state.districts[id].controller)
    : [];

  const onlineOthers = (cityState?.shelters ?? []).filter(
    (sh) => Math.abs(sh.mapX + 7.5) > 0.6 || Math.abs(sh.mapZ - 1.5) > 0.6,
  );

  return (
    <div className={`scene2d-shell city-map-2d-shell ${winter ? 'winter' : ''}`}>
      {/* Top Status & Controls Header */}
      <div className="scene3d-top-hud">
        <div className="scene3d-title-cluster">
          <span className="mono small accent-text">
            {cityState?.cityName ?? 'Kuşatma hattı'}
          </span>
          <h3>{selDef.name}</h3>
        </div>

        <div className="scene3d-kpis">
          <span className="chip neutral" title="Keşfedilen mahalle sayısı">
            Keşif {scoutedCount}/{DISTRICT_IDS.length}
          </span>
          {!state.bridgeRepaired && (
            <button
              type="button"
              className="small primary"
              onClick={onRepairBridge}
              title={`${BRIDGE_COST.wood} Odun + ${BRIDGE_COST.scrap} Hurda Metal ile Yıkık Köprü'yü kalıcı olarak onar`}
            >
              Köprüyü onar
            </button>
          )}
          <button
            type="button"
            className="toggle small"
            aria-pressed={showHubs}
            onClick={() => setShowHubs((v) => !v)}
            title="Tüccar, kilise ve diğer sığınakların işaretlerini göster ya da gizle"
          >
            <span className="toggle-switch" aria-hidden="true" />
            Tüccar ve sığınaklar
          </button>
        </div>
      </div>

      {/* 2D Hand-Drawn Besieged City Map Board */}
      <div className="city-2d-viewport" data-guide="city-map">
        <ScenePan focusX={0.35}>
        <div
          className="city-2d-stage"
          style={{
            transform: MAP_ZOOM_PRESETS[camMode].transform,
          }}
        >
          {/* Arka plan katmanı: harita çizimi ve canlı sahne (yangın, duman, nehir, projektör, çatışma) */}
          <div className="city-2d-art">
            <img
              className="city-2d-map-img"
              src={winter ? SCENE_ILLUSTRATIONS.cityTacticalMapWinter : SCENE_ILLUSTRATIONS.cityTacticalMap}
              alt="Kuşatma altındaki şehir haritası"
              draggable={false}
              referrerPolicy="no-referrer"
            />

            {winter && <div className="city-2d-winter-tint" />}
            <SceneCanvas spec={sceneSpec} />
          </div>

          {/* Çizimle birebir hizalı katman: çizim gibi "cover" ölçeklenir, böylece sokaklar ve işaretler kaymaz */}
          <div className="city-2d-cover">
          {/* SVG Tactical Cartography Overlay: Hand-Drawn Ink Routes, Armed Patrols, Convoys, Sentries & Skirmishers */}
          <svg
            className="city-2d-svg-overlay"
            viewBox="0 0 1000 560"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <filter id="inkGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.85" />
              </filter>
              <marker id="frontHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" fill="#e5533d" />
              </marker>
              <clipPath id="walkerBadgeClip">
                <circle r="6" cx="0" cy="0" />
              </clipPath>
            </defs>

            {/* Yol ağı: yalnızca haritada bilinen mahalleler arasındaki yollar */}
            {ROUTES.map((edge) => {
              const fa = state.districts[edge.a].fog;
              const fb = state.districts[edge.b].fog;
              if (fa === 'hidden' || fb === 'hidden') return null;
              const known = fa === 'scouted' && fb === 'scouted';
              const snow = roads.get(edge) ?? 'open';
              const mid = pointAt(edgePoints(edge, edge.a), 0.5);
              return (
                <g key={`road_${edge.a}_${edge.b}`} className={`city-road snow-${snow}`} data-road={edge.name}>
                  <path
                    d={edgePath(edge, edge.a)}
                    fill="none"
                    stroke={
                      snow === 'closed'
                        ? 'rgba(214, 232, 248, 0.9)'
                        : snow === 'deep'
                          ? 'rgba(200, 222, 242, 0.6)'
                          : known
                            ? 'rgba(222, 216, 204, 0.42)'
                            : 'rgba(222, 216, 204, 0.2)'
                    }
                    strokeWidth={snow === 'closed' ? 4 : snow === 'deep' ? 3 : known ? 2 : 1.5}
                    strokeDasharray={snow === 'closed' ? '1 6' : known ? '6 6' : '2 7'}
                    strokeLinecap="round"
                    filter="url(#inkGlow)"
                  >
                    <title>
                      {edge.name}
                      {snow === 'closed' ? ': karla kapalı' : snow === 'deep' ? ': derin kar, yorucu' : ''}
                    </title>
                  </path>
                  {snow === 'closed' && (
                    <text
                      x={mid.x}
                      y={mid.y - 6}
                      textAnchor="middle"
                      className="city-road-snow"
                      aria-label={`${edge.name} karla kapalı`}
                    >
                      ❄✕
                    </text>
                  )}
                </g>
              );
            })}

            {/* Kontrol noktası ve köprü başında kum torbası siperindeki nöbetçiler (gerçek ölçek) */}
            {state.districts.northFront.fog !== 'hidden' && (
              <MapSentry x={LOCATION_DOORS.checkpoint[0] - 6} y={LOCATION_DOORS.checkpoint[1] + 2} color={controllerColor(state.districts.northFront.controller)} lamp={false} />
            )}
            <MapSentry x={566} y={279} color={state.bridgeRepaired ? '#5f7e52' : '#6f5a45'} lamp={false} />

            {/* Sokaklardan geçen devriyeler: üç asker tek sıra, yürüme hızında */}
            {!reduceMotion &&
              patrols.map((edge, i) => (
                <g key={`patrol_${edge.a}_${edge.b}`} className="city-patrol" aria-hidden="true">
                  <Mover
                    pts={edgePoints(edge, edge.a)}
                    speed={MAP_SCALE.walkSpeed}
                    dwell={6}
                    phase={(i * 0.37) % 1}
                  >
                    <MapPatrol color={controllerColor(state.districts[edge.a].controller)} lamp={false} />
                  </Mover>
                </g>
              ))}

            {/* Sokakta su ve odun taşıyan siviller (bilinen, sakin sokaklarda) */}
            {!reduceMotion &&
              AMBIENT_WALKERS.filter((w) => state.districts[w.district].fog !== 'hidden').map((w, i) => (
                <g key={`civ_${i}`} className="city-civilian" aria-hidden="true">
                  <Mover pts={w.pts} speed={MAP_SCALE.walkSpeed * w.pace} dwell={w.dwell} phase={w.phase}>
                    <MapPerson kind={w.kind} coat={w.coat} />
                  </Mover>
                </g>
              ))}

            {/* Askerî ikmal kamyonu: haritanın dışından ana caddelerden gelir, boşaltır, geri döner */}
            {!reduceMotion &&
              (() => {
                const targetLoc: LocationId =
                  convoyLoc && state.districts[LOCATIONS[convoyLoc].district].fog !== 'hidden'
                    ? convoyLoc
                    : state.districts.centralBlvd.fog !== 'hidden'
                      ? 'supermarket'
                      : 'school';
                const pts = convoyPath(LOCATION_DOORS[targetLoc]);
                return (
                  <g className="city-convoy-unit" aria-hidden="true">
                    {convoyLoc && (
                      <path d={pathD(pts)} fill="none" stroke="rgba(127, 186, 232, 0.38)" strokeWidth="2" strokeDasharray="5 7" />
                    )}
                    <Mover pts={pts} speed={MAP_SCALE.truckSpeed} dwell={10} endDwell={8} orient="tilt">
                      <MapTruck lights={false} />
                    </Mover>
                  </g>
                );
              })()}

            {/* Fraksiyon Saldırıları ve Çatışma Bölgelerinde Siper Alıp Ateş Eden Birlikler */}
            {(state.offensives ?? []).map((o) => {
              if (state.districts[o.target].fog === 'hidden') return null;
              const from = offensiveOrigin(state.districts, o);
              if (!from) return null;
              const a = DISTRICT_ANCHORS[from];
              const b = DISTRICT_ANCHORS[o.target];
              const activeOff = isOffensiveActive(o, state.day);
              const mx = (sx(a) + sx(b)) / 2;
              const my = (sy(a) + sy(b)) / 2 - 34;
              const ex = sx(b) + (mx - sx(b)) * 0.18;
              const ey = sy(b) + (my - sy(b)) * 0.18;
              const curve = `M ${sx(a)} ${sy(a)} Q ${mx} ${my} ${ex} ${ey}`;
              const attackerColor = controllerColor(o.attacker);
              const defenderColor = controllerColor(state.districts[o.target].controller);
              return (
                <g key={`front_${o.id}`} className={`front-group ${activeOff ? 'is-active' : 'is-planned'}`}>
                  <path
                    className={`front-arrow ${activeOff ? 'active' : 'planned'}`}
                    d={curve}
                    fill="none"
                    stroke="#e5533d"
                    strokeWidth={activeOff ? 5 : 3}
                    strokeDasharray={activeOff ? '14 8' : '8 7'}
                    strokeLinecap="round"
                    markerEnd="url(#frontHead)"
                    filter="url(#inkGlow)"
                  />
                  {activeOff && !reduceMotion && (
                    <>
                      <circle className="front-clash-ring" cx={sx(b)} cy={sy(b)} r="16" />
                      <MapSkirmish
                        x={DISTRICT_DOORS[o.target][0]}
                        y={DISTRICT_DOORS[o.target][1]}
                        attackerColor={attackerColor}
                        defenderColor={defenderColor}
                      />
                    </>
                  )}
                </g>
              );
            })}

            {/* Çekişmeli (contested) mahallelerde siper çatışması */}
            {!reduceMotion &&
              DISTRICT_IDS.filter(
                (id) =>
                  state.districts[id].fog !== 'hidden' &&
                  isContested(state.districts[id]) &&
                  !(state.offensives ?? []).some((o) => o.target === id && isOffensiveActive(o, state.day)),
              ).map((id) => {
                const door = DISTRICT_DOORS[id];
                return (
                  <MapSkirmish
                    key={`skirmish_${id}`}
                    x={door[0]}
                    y={door[1]}
                    attackerColor="#b84b3e"
                    defenderColor={controllerColor(state.districts[id].controller)}
                  />
                );
              })}

            {/* Seçili hedefe giden rota */}
            {selRoute.hops > 0 && state.districts[selDef.district].fog !== 'hidden' && (
              <path
                className="city-route-selected"
                d={routePath(selRoute.districts, selRoute.edges)}
                fill="none"
                stroke="rgba(255, 148, 87, 0.9)"
                strokeWidth={3.2}
                strokeDasharray="9 5"
                filter="url(#inkGlow)"
              />
            )}

            {/* Gece keşfine atananlar: sığınaktan çıkıp sokaklardan hedefe yürür, arar, geri döner */}
            {scouts.map((c, idx) => {
              if (c.orders.night.kind !== 'scavenge') return null;
              const { d, pts, end } = scoutPath(state, c.orders.night.locationId);
              return (
                <g key={`route_${c.id}`}>
                  <path className="city-route-active" d={d} fill="none" stroke="#ff8a47" strokeWidth="2.6" strokeDasharray="8 6" filter="url(#inkGlow)" />
                  <circle cx={sx(end)} cy={sy(end)} r="4" fill="#ff8a47" />
                  {!reduceMotion && (
                    <g className="city-walker">
                      <Mover
                        pts={pts}
                        speed={MAP_SCALE.walkSpeed}
                        mode="trip"
                        dwell={4}
                        endDwell={9}
                        phase={idx * 0.13}
                        badge={<ScoutBadge href={ARCHETYPE_PORTRAITS[c.archetype]} stroke="#ff8a47" clipId="walkerBadgeClip" />}
                      >
                        <MapPerson kind="scout" coat="#4a4038" />
                      </Mover>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Yıkık Demir Köprü Interactive 2D Crossing Marker */}
          <button
            type="button"
            className={`city-2d-bridge-badge ${state.bridgeRepaired ? 'repaired' : 'ruined'}`}
            style={{ left: `${BRIDGE_2D_COORD.xPct}%`, top: `${BRIDGE_2D_COORD.yPct}%` }}
            onClick={() => {
              if (!state.bridgeRepaired) onRepairBridge();
            }}
            title={
              state.bridgeRepaired
                ? 'Demir köprü onarıldı, doğu yakasına geçiş açık'
                : `Yıkık köprü: onarmak için tıkla (${BRIDGE_COST.wood} odun, ${BRIDGE_COST.scrap} hurda). Kürek+levye ya da fraksiyon izniyle de geçilir.`
            }
          >
            <span className="bridge-icon">🌉</span>
            <div className="bridge-meta">
              <strong>{state.bridgeRepaired ? 'Demir köprü' : 'Yıkık köprü'}</strong>
              <span>{state.bridgeRepaired ? 'Doğu yakasına geçiş açık' : 'Onarmak için tıkla'}</span>
            </div>
          </button>

          {/* Player's Own Shelter Home Node */}
          <button
            type="button"
            data-place="home"
            className="city-2d-hub-node home"
            style={{ left: `${SHELTER_2D_COORD.xPct}%`, top: `${SHELTER_2D_COORD.yPct}%` }}
            title={`Sığınağın (${active.length} sivil)`}
            onClick={() => onSelectPlace?.({ kind: 'home' })}
          >
            <div className="hub-medallion">
              <img
                src={winter ? HUB_IMAGES.shelterWinter : HUB_IMAGES.shelter}
                alt="Sığınağın"
                draggable={false}
              />
              <span className="hub-count-pip">{active.length}</span>
            </div>
            <span className="hub-label">SIĞINAĞIN (EV)</span>
          </button>

          {/* Black Market Trader & St. Nicholas Church Hubs */}
          {showHubs && (
            <>
              <button
                type="button"
                data-place="trader"
                className="city-2d-hub-node trader"
                style={{ left: `${TRADER_2D_COORD.xPct}%`, top: `${TRADER_2D_COORD.yPct}%` }}
                title="Kara Borsa Takas Tezgahı"
                onClick={() => onSelectPlace?.({ kind: 'trader' })}
              >
                <div className="hub-medallion small">
                  <img src={HUB_IMAGES.trader} alt="Kara Borsa" draggable={false} />
                </div>
                <span className="hub-label">Kara Borsa</span>
              </button>

              <button
                type="button"
                data-place="church"
                className="city-2d-hub-node church"
                style={{ left: `${CHURCH_2D_COORD.xPct}%`, top: `${CHURCH_2D_COORD.yPct}%` }}
                title="Aziz Nikola Kilisesi Mahzeni"
                onClick={() => onSelectPlace?.({ kind: 'church' })}
              >
                <div className="hub-medallion small">
                  <img src={HUB_IMAGES.church} alt="Aziz Nikola Kilisesi" draggable={false} />
                </div>
                <span className="hub-label">Aziz Nikola Kilisesi</span>
              </button>

              {/* Online Player Shelters in the Shared City */}
              {onlineOthers.map((sh, idx) => {
                const pos = onlineShelterTo2D(sh.mapX, sh.mapZ, idx);
                const isProtected = sh.shielded;
                return (
                  <button
                    key={sh.playerId}
                    type="button"
                    className={`city-2d-player-node ${isProtected ? 'shielded' : 'raidable'}`}
                    style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                    onClick={() => onSelectPlayerShelter?.(sh.playerId)}
                    title={`Oyuncu Sığınağı: ${sh.playerName} (${sh.district}) · Savunma: ${sh.defenseEstimate}`}
                  >
                    <span className="player-node-icon">{isProtected ? '🛡' : '📻'}</span>
                    <div className="player-node-meta">
                      <strong>{sh.playerName}</strong>
                      <span>{isProtected ? 'Kalkan Aktif' : `Savunma: ${sh.defenseEstimate}`}</span>
                    </div>
                  </button>
                );
              })}
            </>
          )}

          {/* Sis: bilinmeyen mahalleler */}
          {DISTRICT_IDS.filter((id) => state.districts[id].fog === 'hidden').map((id) => {
            const p = DISTRICT_ANCHORS[id];
            return (
              <button
                type="button"
                key={`fog_${id}`}
                className="city-fog is-clickable"
                style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
                onClick={() => onSelectHidden?.(id)}
                title="Bilinmeyen bölge: nasıl açılacağını görmek için tıkla"
              >
                <span>?</span>
                <em>Bilinmeyen bölge</em>
              </button>
            );
          })}

          {/* Dün gece kalkan sis */}
          {lifted.map((id) => {
            const p = DISTRICT_ANCHORS[id];
            return (
              <div
                key={`lift_${id}_${state.day}`}
                className="city-fog lifting"
                style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
                aria-hidden="true"
              >
                <span>?</span>
              </div>
            );
          })}

          {/* Mahalle kontrol işaretleri */}
          {DISTRICT_IDS.filter((id) => state.districts[id].fog !== 'hidden' && !DISTRICTS[id].home).map((id) => {
            const d = state.districts[id];
            const p = DISTRICT_ANCHORS[id];
            const off = (state.offensives ?? []).find((o) => o.target === id);
            const attacked = !!off && isOffensiveActive(off, state.day);
            const threatened = !!off && !attacked;
            return (
              <button
                type="button"
                key={`ctl_${id}`}
                data-place={`district-${id}`}
                onClick={() => onSelectPlace?.({ kind: 'district', id })}
                className={`city-ctl-flag ${attacked ? 'under-attack' : ''} ${threatened ? 'threatened' : ''} ${isContested(d) ? 'contested' : ''} ${d.fog === 'rumored' ? 'rumored' : ''} ${captured.includes(id) ? 'captured' : ''}`}
                style={{ left: `${p.xPct}%`, top: `${p.yPct}%`, ['--ctl' as string]: controllerColor(d.controller) }}
                title={`${DISTRICTS[id].name}: ${controllerShort(d.controller)}${d.controller ? ` (${ATTITUDE_LABELS[factionAttitude(state, d.controller)]})` : ''} · hakimiyet ${d.hold}${isContested(d) ? ' · çekişmeli' : ''}`}
              >
                {attacked ? '🔥 ' : threatened ? '⚠ ' : isContested(d) ? '⚔ ' : ''}
                {controllerShort(d.controller)}
              </button>
            );
          })}

          {/* 8 Interactive 2D Hand-Drawn Location Vignettes */}
          {LOCATION_IDS.map((id) => {
            const def = LOCATIONS[id];
            const fog = state.districts[def.district].fog;
            if (fog === 'hidden') return null;
            const rumored = fog === 'rumored';
            const locState = state.locations.find((l) => l.id === id);
            const pos = LOCATION_2D_COORDS[id];
            const isSel = id === selectedId;
            const bridgeAccess = isBridgeAccessible(state, id);
            const assignedHere = scouts.filter(
              (c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === id,
            );
            const riskTone = !bridgeAccess ? 'locked' : def.risk < 0.2 ? 'low' : def.risk < 0.38 ? 'med' : 'high';
            const hasConvoy = convoyLoc === id;
            const intel = pinIntel?.[id];

            return (
              <button
                key={id}
                type="button"
                data-loc-pin={id}
                data-guide={id === 'apartment' ? 'scout-pin' : undefined}
                className={`city-2d-loc-pin risk-${riskTone} ${isSel ? 'selected' : ''} ${rumored ? 'rumored' : ''} ${
                  intel ? `has-intel intel-${intel.tone}` : ''
                } ${intel?.best ? 'is-best' : ''} ${assignedHere.length > 0 ? 'is-assigned' : ''}`}
                aria-label={
                  intel
                    ? `${def.name}: ${intel.blocker ?? `${intelFor ?? 'seçili kişi'} için başarı %${intel.successPct}, yaklaşık ${intel.lootExp} eşya`}`
                    : def.name
                }
                style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                onClick={() => {
                  onSelectLocation(id);
                  setDockCollapsed(false);
                }}
              >
                <div className="loc-pin-vignette">
                  <img src={LOCATION_IMAGES[id]} alt={def.name} draggable={false} />
                  <span className={`loc-risk-pip ${riskTone}`}>
                    {!bridgeAccess ? '🔒' : rumored ? '?' : `%${Math.round(def.risk * 100)}`}
                  </span>
                  {hasConvoy && <span className="loc-convoy-pip">📦 Konvoy</span>}
                  {lifted.includes(def.district) && state.districts[def.district].fog === 'scouted' && (
                    <span className="loc-new-pip">Yeni</span>
                  )}
                </div>

                <div className="loc-pin-caption">
                  <strong>{def.name}</strong>
                  <span>
                    {rumored
                      ? 'Keşfedilmedi'
                      : locState?.lastSeenAbundance
                        ? `Stok: ${ABUNDANCE_LABELS[locState.lastSeenAbundance]}`
                        : riskLabel(def.risk)}
                  </span>
                </div>

                {intel && (
                  <div className="loc-pin-intel" aria-hidden="true">
                    {intel.blocker ? (
                      <span className="loc-pin-odds">🔒 {intel.blocker}</span>
                    ) : (
                      <span className="loc-pin-odds">
                        {intel.best && <span className="loc-pin-star">★</span>}
                        {!rumored && <span className="loc-pin-kinds">{lootKinds(id).map((k) => k.icon).join('')}</span>}
                        <b>%{intel.successPct}</b>
                        <span className="loc-pin-bag">🎒{rumored ? '?' : intel.lootExp}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Assigned Survivor Portraits on this Target */}
                {assignedHere.length > 0 && (
                  <div className="loc-pin-scouts">
                    {assignedHere.map((c) => (
                      <img
                        key={c.id}
                        src={ARCHETYPE_PORTRAITS[c.archetype]}
                        alt={c.name}
                        title={`${c.name} bu gece buraya sızacak`}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
          </div>
        </div>
        </ScenePan>
        <div className="city-legend" aria-label="Bölge kontrolü renkleri">
          {(Object.keys(FACTION_COLORS) as (keyof typeof FACTION_COLORS)[]).map((f) => (
            <span key={f}>
              <i style={{ background: FACTION_COLORS[f] }} />
              {FACTION_SHORT[f]}
            </span>
          ))}
          <span>
            <i style={{ background: INDEPENDENT_COLOR }} />
            Bağımsız
          </span>
          <span>⚔ çekişmeli</span>
        </div>
      </div>

      {/* Collapsible Bottom Control & Illustrated Location Dock */}
      <div className={`scene3d-bottom-dock ${dockCollapsed ? 'collapsed' : ''}`}>
        <button
          type="button"
          className="dock-collapse-toggle"
          onClick={() => setDockCollapsed((c) => !c)}
        >
          {dockCollapsed ? '▲ Ayrıntıları göster' : '▼ Ayrıntıları gizle'}
        </button>

        {!dockCollapsed && (
          <div className="dock-inner">
            {!hideInspector && (
            <div className="dock-inspector">
              <div className="dock-illustrated-row">
                <img
                  className="dock-illustration-thumb"
                  src={LOCATION_IMAGES[selectedId]}
                  alt={selDef.name}
                />
                <div>
                  <div className="dock-inspector-head">
                    <strong>{selDef.name}</strong>
                    <span className="archetype-tag">{selMeta.district}</span>
                    <span className={`chip ${bridgeOk ? 'good' : 'bad'}`}>
                      {bridgeOk ? 'Erişilebilir' : 'Köprü kapalı: onarım, kürek+levye ya da izin gerekir'}
                    </span>
                    {selState?.lastSeenAbundance && selDistrict.fog === 'scouted' && (
                      <span className="chip neutral">
                        Stok: {ABUNDANCE_LABELS[selState.lastSeenAbundance]}
                      </span>
                    )}
                    <span className="chip neutral" style={{ borderColor: controllerColor(selDistrict.controller) }}>
                      {controllerShort(selDistrict.controller)}
                      {selDistrict.controller ? ` · ${ATTITUDE_LABELS[factionAttitude(state, selDistrict.controller)]}` : ''} · hakimiyet{' '}
                      {selDistrict.hold}
                    </span>
                    <span className={`chip ${selRoute.danger >= 0.15 ? 'bad' : selRoute.danger >= 0.07 ? 'warn' : 'good'}`}>
                      {selRoute.hops === 0
                        ? 'Ev mahallesi · yol riski yok'
                        : `${selRoute.hops} durak · yol riski %${Math.round(selRoute.danger * 100)}${selRoute.fatigue ? ` · +${selRoute.fatigue} yorgunluk` : ''}`}
                    </span>
                  </div>
                  <p className="small muted no-margin">{selDef.description}</p>
                </div>
              </div>
            </div>
            )}

            <div className="dock-camera-strip">
              {(Object.keys(MAP_ZOOM_PRESETS) as MapRegionFocus[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`small ${camMode === mode ? 'primary' : ''}`}
                  onClick={() => setCamMode(mode)}
                >
                  {MAP_ZOOM_PRESETS[mode].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
