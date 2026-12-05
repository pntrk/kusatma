import {
  ABUNDANCE_LABELS,
  LOCATIONS,
  LOCATION_IDS,
  activeCharacters,
  isBridgeAccessible,
  isBroken,
  isWinter,
  riskLabel,
  type GameState,
  type LocationId,
  type MultiplayerCityState,
} from '@kusatma/rules';
import { useState } from 'react';
import {
  ARCHETYPE_PORTRAITS,
  HUB_IMAGES,
  LOCATION_IMAGES,
  LOCATION_MAP_META,
  SCENE_ILLUSTRATIONS,
} from '../art';

type MapRegionFocus = 'iso' | 'west' | 'bridge' | 'east';

const MAP_ZOOM_PRESETS: Record<MapRegionFocus, { label: string; transform: string }> = {
  iso: { label: 'Tüm Şehir', transform: 'scale(1) translate(0%, 0%)' },
  west: { label: 'Batı Yakası', transform: 'scale(1.36) translate(16%, 2%)' },
  bridge: { label: 'Yıkık Köprü Hattı', transform: 'scale(1.42) translate(-8%, -2%)' },
  east: { label: 'Doğu Yakası', transform: 'scale(1.38) translate(-21%, 2%)' },
};

/**
 * 2D percentage coordinates (0..100%) aligned directly with the hand-drawn buildings,
 * cathedral, river, and iron bridge on `city_tactical_map_illustration`.
 */
const LOCATION_2D_COORDS: Record<LocationId, { xPct: number; yPct: number }> = {
  elderly: { xPct: 14, yPct: 72 },
  apartment: { xPct: 23, yPct: 39 },
  school: { xPct: 38, yPct: 26 },
  supermarket: { xPct: 45, yPct: 68 },
  hospital: { xPct: 58, yPct: 22 },
  mall: { xPct: 78, yPct: 48 },
  factory: { xPct: 84, yPct: 77 },
  checkpoint: { xPct: 87, yPct: 21 },
};

const SHELTER_2D_COORD = { xPct: 31, yPct: 53 };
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
  cityState,
  selectedId,
  onSelectLocation,
  onSelectPlayerShelter,
  onRepairBridge,
}: {
  state: GameState;
  cityState: MultiplayerCityState | null;
  selectedId: LocationId;
  onSelectLocation: (id: LocationId) => void;
  onSelectPlayerShelter?: (shelterId: string) => void;
  onRepairBridge: () => void;
}) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [camMode, setCamMode] = useState<MapRegionFocus>('iso');
  const [showHubs, setShowHubs] = useState(true);

  const winter = isWinter(state);
  const active = activeCharacters(state);
  const scouts = active.filter((c) => c.orders.night.kind === 'scavenge' && !isBroken(c));
  const convoyLoc = state.cityEvents.find((e) => e.kind === 'convoy')?.targetLocation;

  const selDef = LOCATIONS[selectedId];
  const selMeta = LOCATION_MAP_META[selectedId];
  const selState = state.locations.find((l) => l.id === selectedId);
  const bridgeOk = isBridgeAccessible(state, selectedId);

  const onlineOthers = (cityState?.shelters ?? []).filter(
    (sh) => Math.abs(sh.mapX + 7.5) > 0.6 || Math.abs(sh.mapZ - 1.5) > 0.6,
  );

  return (
    <div className={`scene2d-shell city-map-2d-shell ${winter ? 'winter' : ''}`}>
      {/* Top Status & Controls Header */}
      <div className="scene3d-top-hud">
        <div className="scene3d-title-cluster">
          <span className="mono small accent-text">
            2D EL ÇİZİMİ TAKTİK ŞEHİR HARİTASI · {cityState?.cityName ?? 'KUŞATMA HATTI'}
          </span>
          <h3>Seçili Bölge: {selDef.name}</h3>
        </div>

        <div className="scene3d-kpis">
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
              Köprüyü Onar (4 Odun, 4 Hurda, 2 Parça)
            </button>
          )}
          <button
            type="button"
            className={`small ${showHubs ? 'primary' : ''}`}
            onClick={() => setShowHubs((v) => !v)}
          >
            {showHubs ? 'Tüccar & Online Sığınaklar Açık' : 'Sadece Keşif Bölgeleri'}
          </button>
        </div>
      </div>

      {/* 2D Hand-Drawn Besieged City Map Board */}
      <div className="city-2d-viewport">
        <div
          className="city-2d-stage"
          style={{
            transform: MAP_ZOOM_PRESETS[camMode].transform,
          }}
        >
          {/* Real Hand-Drawn Isometric City Map Artwork */}
          <img
            className="city-2d-map-img"
            src={SCENE_ILLUSTRATIONS.cityTacticalMap}
            alt="Kuşatma altındaki şehir el çizimi haritası"
            draggable={false}
          />

          {winter && <div className="city-2d-winter-tint" />}

          {/* SVG Tactical Cartography Overlay: Hand-Drawn Ink Routes & River Crossing Lines */}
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
            </defs>

            {/* Subtle dashed tactical connections from Shelter to all 8 locations */}
            {LOCATION_IDS.map((locId) => {
              const dest = LOCATION_2D_COORDS[locId];
              const sx = SHELTER_2D_COORD.xPct * 10;
              const sy = SHELTER_2D_COORD.yPct * 5.6;
              const dx = dest.xPct * 10;
              const dy = dest.yPct * 5.6;
              const isSel = locId === selectedId;
              const across = LOCATIONS[locId].acrossBridge;
              const bx = BRIDGE_2D_COORD.xPct * 10;
              const by = BRIDGE_2D_COORD.yPct * 5.6;

              const pathD = across
                ? `M ${sx} ${sy} Q ${(sx + bx) * 0.5} ${(sy + by) * 0.5 - 22} ${bx} ${by} Q ${(bx + dx) * 0.5} ${(by + dy) * 0.5 - 18} ${dx} ${dy}`
                : `M ${sx} ${sy} Q ${(sx + dx) * 0.5} ${(sy + dy) * 0.5 - 26} ${dx} ${dy}`;

              return (
                <path
                  key={`grid_${locId}`}
                  d={pathD}
                  fill="none"
                  stroke={isSel ? 'rgba(255, 148, 87, 0.78)' : 'rgba(222, 216, 204, 0.22)'}
                  strokeWidth={isSel ? 3 : 1.5}
                  strokeDasharray={isSel ? '9 5' : '5 7'}
                  filter="url(#inkGlow)"
                />
              );
            })}

            {/* Active Night Scavenge Routes with Bright Amber Ink */}
            {scouts.map((c, idx) => {
              if (c.orders.night.kind !== 'scavenge') return null;
              const dest = LOCATION_2D_COORDS[c.orders.night.locationId];
              const sx = SHELTER_2D_COORD.xPct * 10;
              const sy = SHELTER_2D_COORD.yPct * 5.6;
              const dx = dest.xPct * 10;
              const dy = dest.yPct * 5.6;
              const cx = (sx + dx) * 0.5;
              const cy = (sy + dy) * 0.5 - 34 - idx * 14;

              return (
                <g key={`route_${c.id}`} filter="url(#inkGlow)">
                  <path
                    d={`M ${sx} ${sy} Q ${cx} ${cy} ${dx} ${dy}`}
                    fill="none"
                    stroke="#ff8a47"
                    strokeWidth="3.8"
                    strokeDasharray="10 6"
                  />
                  <circle cx={dx} cy={dy} r="8" fill="#ff8a47" />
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
          <div
            className="city-2d-hub-node home"
            style={{ left: `${SHELTER_2D_COORD.xPct}%`, top: `${SHELTER_2D_COORD.yPct}%` }}
            title={`Sığınağın (${active.length} sivil)`}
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
          </div>

          {/* Black Market Trader & St. Nicholas Church Hubs */}
          {showHubs && (
            <>
              <div
                className="city-2d-hub-node trader"
                style={{ left: `${TRADER_2D_COORD.xPct}%`, top: `${TRADER_2D_COORD.yPct}%` }}
                title="Kara Borsa Takas Tezgahı"
              >
                <div className="hub-medallion small">
                  <img src={HUB_IMAGES.trader} alt="Kara Borsa" draggable={false} />
                </div>
                <span className="hub-label">Kara Borsa</span>
              </div>

              <div
                className="city-2d-hub-node church"
                style={{ left: `${CHURCH_2D_COORD.xPct}%`, top: `${CHURCH_2D_COORD.yPct}%` }}
                title="Aziz Nikola Kilisesi Mahzeni"
              >
                <div className="hub-medallion small">
                  <img src={HUB_IMAGES.church} alt="Aziz Nikola Kilisesi" draggable={false} />
                </div>
                <span className="hub-label">Aziz Nikola Kilisesi</span>
              </div>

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

          {/* 8 Interactive 2D Hand-Drawn Location Vignettes */}
          {LOCATION_IDS.map((id) => {
            const def = LOCATIONS[id];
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
                className={`city-2d-loc-pin risk-${riskTone} ${isSel ? 'selected' : ''}`}
                style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                onClick={() => {
                  onSelectLocation(id);
                  setDockCollapsed(false);
                }}
              >
                <div className="loc-pin-vignette">
                  <img src={LOCATION_IMAGES[id]} alt={def.name} draggable={false} />
                  <span className={`loc-risk-pip ${riskTone}`}>
                    {!bridgeAccess ? '🔒' : `%${Math.round(def.risk * 100)}`}
                  </span>
                  {hasConvoy && <span className="loc-convoy-pip">📦 Konvoy</span>}
                </div>

                <div className="loc-pin-caption">
                  <strong>{def.name}</strong>
                  <span>
                    {locState?.lastSeenAbundance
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
      </div>

      {/* Collapsible Bottom Control & Illustrated Location Dock */}
      <div className={`scene3d-bottom-dock ${dockCollapsed ? 'collapsed' : ''}`}>
        <button
          type="button"
          className="dock-collapse-toggle"
          onClick={() => setDockCollapsed((c) => !c)}
        >
          {dockCollapsed ? '▲ Harita Kontrollerini Göster' : '▼ Paneli Küçült'}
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
                    {selState?.lastSeenAbundance && (
                      <span className="chip neutral">
                        Stok: {ABUNDANCE_LABELS[selState.lastSeenAbundance]}
                      </span>
                    )}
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
