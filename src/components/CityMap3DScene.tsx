import {
  ABUNDANCE_LABELS,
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
import { LOCATION_2D_COORDS, SHELTER_2D_COORD, edgePath, routePath, scoutPath, sx, sy } from '../mapGeometry';
import { ScenePan } from './ScenePan';
import { SceneCanvas } from '../scene/SceneCanvas';
import { cityInput, citySceneSpec, patrolEdges } from '../scene/cityScene';
import { useMotion } from '../scene/motion';
import {
  CheckpointSentrySvg,
  FrontlineSkirmishSvg,
  MilitaryConvoyTruckSvg,
  StreetPatrolSquadSvg,
  StreetScavengerSvg,
} from './LivingActors';
import {
  ARCHETYPE_PORTRAITS,
  HUB_IMAGES,
  LOCATION_IMAGES,
  LOCATION_MAP_META,
  SCENE_ILLUSTRATIONS,
} from '../art';
import type { CityPlace } from './HubPanels';

type MapRegionFocus = 'iso' | 'west' | 'bridge' | 'east';

const MAP_ZOOM_PRESETS: Record<MapRegionFocus, { label: string; transform: string }> = {
  iso: { label: 'Tüm Şehir', transform: 'scale(1) translate(0%, 0%)' },
  west: { label: 'Batı Yakası', transform: 'scale(1.36) translate(16%, 2%)' },
  bridge: { label: 'Yıkık Köprü Hattı', transform: 'scale(1.42) translate(-8%, -2%)' },
  east: { label: 'Doğu Yakası', transform: 'scale(1.38) translate(-21%, 2%)' },
};

const TRADER_2D_COORD = { xPct: 22, yPct: 82 };
const CHURCH_2D_COORD = { xPct: 49, yPct: 37 };
const BRIDGE_2D_COORD = { xPct: 63.5, yPct: 51 };

function onlineShelterTo2D(mapX: number, mapZ: number, index: number): { xPct: number; yPct: number } {
  const presets = [
    { xPct: 15, yPct: 22 },
    { xPct: 34, yPct: 83 },
    { xPct: 76, yPct: 29 },
    { xPct: 90, yPct: 56 },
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
}: {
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
            🧭 Keşif: {scoutedCount}/{DISTRICT_IDS.length}
          </span>
          <span className={`chip ${state.bridgeRepaired ? 'good' : 'warn'}`}>
            🌉 Köprü: {state.bridgeRepaired ? 'Onarıldı (Açık)' : 'Yıkık (Geçiş Kısıtlı)'}
          </span>
          {!state.bridgeRepaired && (
            <button
              type="button"
              className="small primary"
              onClick={onRepairBridge}
              title="4 Odun + 4 Hurda + 2 Mekanik Parça ile Yıkık Köprü'yü kalıcı olarak onar"
            >
              Köprüyü onar · 4 odun, 4 hurda, 2 parça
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
              src={SCENE_ILLUSTRATIONS.cityTacticalMap}
              alt="Kuşatma altındaki şehir el çizimi haritası"
              draggable={false}
            />

            {winter && <div className="city-2d-winter-tint" />}
            <SceneCanvas spec={sceneSpec} />
          </div>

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
              <clipPath id="walkerClip">
                <circle r="11" cx="0" cy="0" />
              </clipPath>
              <clipPath id="walkerSmallClip">
                <circle r="7.5" cx="0" cy="0" />
              </clipPath>
            </defs>

            {/* Yol ağı: yalnızca haritada bilinen mahalleler arasındaki yollar */}
            {ROUTES.map((edge) => {
              const fa = state.districts[edge.a].fog;
              const fb = state.districts[edge.b].fog;
              if (fa === 'hidden' || fb === 'hidden') return null;
              const known = fa === 'scouted' && fb === 'scouted';
              const snow = roads.get(edge) ?? 'open';
              const a = DISTRICT_ANCHORS[edge.a];
              const b = DISTRICT_ANCHORS[edge.b];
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
                      x={(sx(a) + sx(b)) / 2}
                      y={(sy(a) + sy(b)) / 2 - 10}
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

            {/* Kontrol Noktası ve Köprü Nöbetçi Askerleri (kum torbası siperi ve tarayan projektör) */}
            {state.districts.northFront.fog !== 'hidden' && (
              <CheckpointSentrySvg
                x={sx(LOCATION_2D_COORDS.checkpoint) - 24}
                y={sy(LOCATION_2D_COORDS.checkpoint) + 18}
                color={controllerColor(state.districts.northFront.controller)}
              />
            )}
            <CheckpointSentrySvg
              x={sx(BRIDGE_2D_COORD) - 18}
              y={sy(BRIDGE_2D_COORD) - 16}
              color={state.bridgeRepaired ? '#5f7e52' : '#7a5c43'}
            />

            {/* Sokaklarda Yürüyen Silahlı ve Fenerli Devriye Asker Mangaları */}
            {!reduceMotion &&
              patrols.map((edge, i) => {
                const d = edgePath(edge, edge.a);
                const color = controllerColor(state.districts[edge.a].controller);
                const dur = 13 + i * 2.1;
                return (
                  <g key={`patrol_${edge.a}_${edge.b}`} className="city-patrol" aria-hidden="true">
                    <g>
                      <StreetPatrolSquadSvg color={color} />
                      <animateMotion
                        dur={`${dur}s`}
                        begin={`${-i * 2.7}s`}
                        repeatCount="indefinite"
                        rotate="auto"
                        path={d}
                        keyPoints="0;1;0"
                        keyTimes="0;0.5;1"
                        calcMode="linear"
                      />
                    </g>
                  </g>
                );
              })}

            {/* Enkaz Arasında Malzeme Arayan Bağımsız Siviller (bilinen güvenli/orta sokaklarda) */}
            {!reduceMotion &&
              (['apartment', 'school', 'supermarket'] as const).map((locId, idx) => {
                const dist = LOCATIONS[locId].district;
                if (state.districts[dist].fog === 'hidden') return null;
                const pos = LOCATION_2D_COORDS[locId];
                const offsetX = idx % 2 === 0 ? -28 : 28;
                const offsetY = 16;
                return (
                  <g
                    key={`civ_${locId}`}
                    transform={`translate(${sx(pos) + offsetX}, ${sy(pos) + offsetY})`}
                    aria-hidden="true"
                  >
                    <StreetScavengerSvg stroke="#b89f7d" searching />
                  </g>
                );
              })}

            {/* Askeri Kamyon Konvoyu: aktif konvoy olayında veya ana ikmal hattında ilerleyen farlı kamyon */}
            {!reduceMotion &&
              (() => {
                const targetLoc: LocationId =
                  convoyLoc && state.districts[LOCATIONS[convoyLoc].district].fog !== 'hidden'
                    ? convoyLoc
                    : state.districts.centralBlvd.fog !== 'hidden'
                      ? 'supermarket'
                      : 'school';
                const { d } = scoutPath(state, targetLoc);
                return (
                  <g className="city-convoy-unit" aria-hidden="true">
                    <path
                      d={d}
                      fill="none"
                      stroke="rgba(127, 186, 232, 0.38)"
                      strokeWidth="2.4"
                      strokeDasharray="5 7"
                    />
                    <g>
                      <MilitaryConvoyTruckSvg />
                      <animateMotion
                        dur="12.5s"
                        repeatCount="indefinite"
                        rotate="auto"
                        path={d}
                        keyPoints="0;1;1;0"
                        keyTimes="0;0.45;0.55;1"
                        calcMode="linear"
                      />
                    </g>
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
                      <FrontlineSkirmishSvg
                        x={(sx(a) + sx(b)) / 2}
                        y={(sy(a) + sy(b)) / 2 - 14}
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
                const anchor = DISTRICT_ANCHORS[id];
                return (
                  <FrontlineSkirmishSvg
                    key={`skirmish_${id}`}
                    x={sx(anchor)}
                    y={sy(anchor) + 22}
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

            {/* Gece Keşfine Atanan Tam Boy Sırt Çantalı Keşifçiler */}
            {scouts.map((c, idx) => {
              if (c.orders.night.kind !== 'scavenge') return null;
              const { d, end, hops } = scoutPath(state, c.orders.night.locationId);
              return (
                <g key={`route_${c.id}`} filter="url(#inkGlow)">
                  <path className="city-route-active" d={d} fill="none" stroke="#ff8a47" strokeWidth="3.8" strokeDasharray="10 6" />
                  <circle cx={sx(end)} cy={sy(end)} r="8" fill="#ff8a47" />
                  {!reduceMotion && (
                    <g className="city-walker">
                      <StreetScavengerSvg
                        stroke="#ff8a47"
                        portraitHref={ARCHETYPE_PORTRAITS[c.archetype]}
                      />
                      <animateMotion
                        dur={`${5 + hops * 1.6 + idx * 0.8}s`}
                        repeatCount="indefinite"
                        path={d}
                        keyPoints="0;1;1;0;0"
                        keyTimes="0;0.42;0.5;0.92;1"
                        calcMode="linear"
                      />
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
                ? 'Demir Köprü Onarıldı — Doğu yakası geçişi açık'
                : 'Yıkık Köprü — Onarmak için tıkla (4 Odun, 4 Hurda, 2 Parça) veya Kürek+Levye / Fraksiyon izni kullan'
            }
          >
            <span className="bridge-icon">🌉</span>
            <div className="bridge-meta">
              <strong>{state.bridgeRepaired ? 'Demir Köprü (Açık)' : 'Yıkık Köprü (Kapalı)'}</strong>
              <span>{state.bridgeRepaired ? 'Doğu Yakası Geçişi Aktif' : 'Onarmak İçin Tıkla'}</span>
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
                const isProtected = sh.protectedUntilDay >= state.day;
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

            return (
              <button
                key={id}
                type="button"
                data-loc-pin={id}
                data-guide={id === 'apartment' ? 'scout-pin' : undefined}
                className={`city-2d-loc-pin risk-${riskTone} ${isSel ? 'selected' : ''} ${rumored ? 'rumored' : ''}`}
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
          {dockCollapsed ? '▲ Harita ayrıntılarını göster' : '▼ Ayrıntıları gizle'}
        </button>

        {!dockCollapsed && (
          <div className="dock-inner">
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
                      {bridgeOk ? 'Erişilebilir' : 'Köprü Kapalı (Onarım / Kürek+Levye / İzin Gerekli)'}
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
