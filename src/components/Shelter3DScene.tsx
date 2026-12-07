import {
  roomClimate,
  ARCHETYPES,
  RECIPES,
  STRUCTURES,
  activeCharacters,
  backpackSlotBreakdown,
  characterPowerBreakdown,
  count,
  craftBlocker,
  dailyPowerBalance,
  isWinter,
  type Character,
  type GameState,
  type StructureId,
} from '@kusatma/rules';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useLatest } from '../fx';
import { ScenePan } from './ScenePan';
import { SceneCanvas } from '../scene/SceneCanvas';
import { shelterInput, shelterSceneSpec } from '../scene/shelterScene';
import { Drawer } from './Drawer';
import type { Dispatch } from '../store';
import { SlotPanel } from './SlotPanel';
import {
  ARCHETYPE_PORTRAITS,
  HUB_IMAGES,
  SCENE_ILLUSTRATIONS,
  STRUCTURE_IMAGES,
} from '../art';

export type ShelterRoomFocus = 'overview' | 'entry' | 'workshop' | 'dorm' | 'garden';

const ROOM_PRESETS: Record<
  ShelterRoomFocus,
  { label: string; transform: string; description: string }
> = {
  overview: {
    label: 'Genel Kesit',
    transform: 'scale(1) translate(0%, 0%)',
    description: 'Yıkık apartmanın tüm bodrum kemerleri, çatı enerji hattı, ev aletleri ve savunma girişi.',
  },
  entry: {
    label: 'Giriş & Savunma',
    transform: 'scale(1.38) translate(22%, -4%)',
    description: 'Sol kemer giriş koridoru, kapı barikatı, çevre projektörü ve tuzaklı erken uyarı alarm hattı.',
  },
  workshop: {
    label: 'Atölye & Enerji',
    transform: 'scale(1.35) translate(12%, 2%)',
    description: 'Atölye tezgahı, el kranklı şarj dinamosu, çatı güneş paneli bağlantısı ve benzinli jeneratör.',
  },
  dorm: {
    label: 'Mutfak & Koğuş',
    transform: 'scale(1.35) translate(0%, -4%)',
    description: 'Orta kemer mutfak ocağı, yalıtımlı erzak dolabı, hava filtresi, odun sobası ve dinlenme ranzaları.',
  },
  garden: {
    label: 'Bahçe & Telsiz',
    transform: 'scale(1.36) translate(-21%, -2%)',
    description: 'Sağ mahzen buharlı damıtma kazanı, su arıtma hattı, UV sebze bahçesi ve 104.8 MHz telsiz istasyonu.',
  },
};

interface StructureHotspotMeta {
  id: StructureId;
  xPct: number; // 0..100 horizontal position on 2D cutaway
  yPct: number; // 0..100 vertical position on 2D cutaway
  room: ShelterRoomFocus;
}

/**
 * Carefully spaced 2D coordinates mapped directly onto the architectural rooms
 * of `shelter_cutaway_backdrop` so no two hotspots ever overlap (17 total: 12 structures + 5 home appliances).
 */
const STRUCTURE_HOTSPOTS: StructureHotspotMeta[] = [
  // Roof / Upper Ruined Floor Level
  { id: 'solarPanel', xPct: 26, yPct: 22, room: 'workshop' },
  { id: 'rainCollector', xPct: 77, yPct: 22, room: 'garden' },

  // Left Vaulted Archway (Entry & Defense + Generator)
  { id: 'floodlight', xPct: 8, yPct: 38, room: 'entry' },
  { id: 'barricade', xPct: 11, yPct: 57, room: 'entry' },
  { id: 'trapAlarm', xPct: 11, yPct: 77, room: 'entry' },
  { id: 'generator', xPct: 21, yPct: 77, room: 'workshop' },

  // Central Vaulted Hall (Workshop, Dynamo, Kitchen, Cooler, Heater, Air Purifier, Beds)
  { id: 'workbench', xPct: 31, yPct: 57, room: 'workshop' },
  { id: 'dynamo', xPct: 31, yPct: 77, room: 'workshop' },
  { id: 'stove', xPct: 42, yPct: 57, room: 'dorm' },
  { id: 'cooler', xPct: 42, yPct: 77, room: 'dorm' },
  { id: 'heater', xPct: 53, yPct: 57, room: 'dorm' },
  { id: 'airPurifier', xPct: 53, yPct: 77, room: 'dorm' },
  { id: 'bed', xPct: 64, yPct: 72, room: 'dorm' },
  { id: 'insulation', xPct: 63, yPct: 52, room: 'dorm' },

  // Right Upper & Lower Cellar Chambers (Radio, Water Filter, Steam Distiller, UV Garden)
  { id: 'radio', xPct: 73, yPct: 46, room: 'garden' },
  { id: 'waterFilter', xPct: 75, yPct: 66, room: 'garden' },
  { id: 'distiller', xPct: 75, yPct: 83, room: 'garden' },
  { id: 'garden', xPct: 89, yPct: 68, room: 'garden' },
];

const DAY_TASK_LABELS: Record<Character['orders']['day']['kind'], string> = {
  rest: 'Dinleniyor',
  craft: 'Atölyede',
  treat: 'Revirde',
  garden: 'Bahçede',
  radio: 'Telsizde',
};

const NIGHT_TASK_LABELS: Record<Character['orders']['night']['kind'], string> = {
  sleep: 'Uyuyor',
  guard: 'Nöbette',
  scavenge: 'Keşifte',
  raidPlayer: 'Baskında',
};

const ACTIVITY_ICONS: Record<string, string> = {
  guard: '🛡',
  scavenge: '🎒',
  craft: '🔨',
  treat: '✚',
  garden: '🌱',
  radio: '📻',
  rest: '💤',
};

function getCharacter2DPosition(c: Character, index: number, totalInGroup: number): { xPct: number; yPct: number } {
  const spread = (index - (totalInGroup - 1) / 2) * 5.2;
  if (c.orders.night.kind === 'guard') {
    return { xPct: 16 + index * 4.5, yPct: 88 };
  }
  const task = c.orders.day.kind;
  if (task === 'craft') {
    return { xPct: 35 + spread, yPct: 88 };
  }
  if (task === 'treat') {
    return { xPct: 58 + spread, yPct: 88 };
  }
  if (task === 'garden') {
    return { xPct: 86 + spread * 0.7, yPct: 88 };
  }
  if (task === 'radio') {
    return { xPct: 73 + spread * 0.6, yPct: 56 };
  }
  return { xPct: 49 + spread, yPct: 88 };
}

export function Shelter3DScene({
  state,
  selectedCharId,
  onSelectChar,
  onOpenWorkshop,
  onOpenMap,
  previous,
  dispatch,
}: {
  state: GameState;
  dispatch: Dispatch;
  previous?: GameState | null;
  selectedCharId: string | null;
  onSelectChar: (id: string) => void;
  onOpenWorkshop: () => void;
  onOpenMap: () => void;
}) {
  const [roomFocus, setRoomFocus] = useState<ShelterRoomFocus>('overview');
  const [nightPreview, setNightPreview] = useState(false);
  const [showUnbuilt, setShowUnbuilt] = useState(true);
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [pingKey, setPingKey] = useState(0);
  const closeSlot = useCallback(() => setInspectedStructure(null), []);
  const shownSlot = useLatest(inspectedStructure);

  const winter = isWinter(state);
  const active = activeCharacters(state);
  const power = dailyPowerBalance(state);
  const heaterLit = roomClimate(state).burn > 0;
  const floodlightActive = (state.structures.floodlight ?? 0) > 0 && state.powerStorage >= 5;
  const powerBlackout = state.powerStorage <= 0;
  const totalStructures = Object.keys(STRUCTURES).length;
  const builtCount = (Object.keys(STRUCTURES) as StructureId[]).filter((k) => (state.structures[k] ?? 0) > 0).length;

  const selectedChar = active.find((c) => c.id === selectedCharId) ?? active[0] ?? null;
  const artRef = useRef<HTMLDivElement | null>(null);
  const sceneKey = JSON.stringify(shelterInput(state, nightPreview || powerBlackout));
  const sceneSpec = useMemo(() => shelterSceneSpec(JSON.parse(sceneKey)), [sceneKey]);
  const activeStructDef = inspectedStructure ? STRUCTURES[inspectedStructure] : null;
  const activeStructCount = inspectedStructure ? (state.structures[inspectedStructure] ?? 0) : 0;
  const activeStructRecipe = inspectedStructure
    ? RECIPES.find((r) => r.output.kind === 'structure' && r.output.structure === inspectedStructure)
    : null;
  const activeStructBlocker = activeStructRecipe ? craftBlocker(state, activeStructRecipe.id) : null;

  return (
    <div
      className={`scene2d-shell ${winter ? 'winter' : ''} ${nightPreview ? 'night-mode' : ''} ${powerBlackout ? 'power-blackout' : ''}`}
    >
      {/* Top Status Bar */}
      <div className="scene3d-top-hud">
        <div className="scene3d-title-cluster">
          <span className="mono small accent-text">
            {builtCount}/{totalStructures} yapı kurulu
          </span>
          <h2>{winter ? 'Kar altındaki bodrum' : 'Bodrum'}</h2>
        </div>

        <div className="scene3d-kpis">
          <span className={`chip ${state.powerStorage > 15 ? 'good' : state.powerStorage > 0 ? 'warn' : 'bad'}`}>
            ⚡ Elektrik: {state.powerStorage}/{state.maxPowerStorage} kWh (
            {power.net >= 0 ? `+${power.net}` : power.net}/gün)
          </span>
          <span className={`chip ${(state.structures.radio ?? 0) > 0 ? 'good' : 'neutral'}`}>
            📻 Telsiz: {(state.structures.radio ?? 0) > 0 ? 'Aktif (104.8 MHz)' : 'Kurulu Değil'}
          </span>
          <button
            type="button"
            className="toggle small"
            aria-pressed={showUnbuilt}
            onClick={() => setShowUnbuilt((v) => !v)}
            title="Henüz kurulmamış yapıların yerlerini göster ya da gizle"
          >
            <span className="toggle-switch" aria-hidden="true" />
            Boş yuvalar
          </button>
          <button
            type="button"
            className="toggle small"
            aria-pressed={nightPreview}
            onClick={() => setNightPreview((v) => !v)}
            title="Sığınağı gece ışıklarıyla göster"
          >
            <span className="toggle-switch" aria-hidden="true" />
            Gece ışıkları
          </button>
        </div>
      </div>

      {/* 2D Hand-Drawn Cutaway Viewport */}
      <div className={`shelter-2d-viewport ${inspectedStructure ? 'has-inspect' : ''}`}>
        <ScenePan>
        <div
          className="shelter-2d-stage"
          style={{
            transform: ROOM_PRESETS[roomFocus].transform,
          }}
        >
          {/* Arka plan katmanı: illüstrasyon, ışık örtüleri ve canlı sahne. Bombardımanda yalnızca bu katman sarsılır. */}
          <div className="shelter-2d-art" ref={artRef}>
            {/* Main Hand-Drawn Cross-Section Artwork */}
            <img
              className="shelter-2d-backdrop-img"
              src={SCENE_ILLUSTRATIONS.shelterCutawayBackdrop}
              alt="Sığınak mimari kesit illüstrasyonu"
              draggable={false}
            />

            {/* Seasonal Winter Frost & Night Atmosphere Lighting Overlays */}
            {winter && (
              <div
                className="shelter-2d-winter-overlay"
                style={{
                  backgroundImage: `linear-gradient(180deg, rgba(127, 166, 201, 0.28) 0%, rgba(14, 19, 28, 0.45) 45%, rgba(12, 15, 20, 0.22) 100%)`,
                }}
              />
            )}
            {(nightPreview || powerBlackout) && <div className="shelter-2d-night-overlay" />}

            {/* Entrance Floodlight Beam when Perimeter Floodlight is Active */}
            {floodlightActive && (
              <div className="shelter-2d-warm-glow" style={{ left: '10%', top: '46%' }} />
            )}

            {/* Warm Firelight Pool when Stove or Heater is Active */}
            {(heaterLit || (state.structures.stove ?? 0) > 0) && (
              <div className="shelter-2d-warm-glow" style={{ left: '50%', top: '66%' }} />
            )}

            {/* UV Grow Lamp Pool when Vegetable Garden is Built */}
            {(state.structures.garden ?? 0) > 0 && !powerBlackout && (
              <div className="shelter-2d-uv-glow" style={{ left: '88%', top: '64%' }} />
            )}
            <SceneCanvas spec={sceneSpec} shakeTarget={artRef} />
          </div>

          {/* Architectural Room Labels on the Cross-Section */}
          <div className="shelter-2d-zone-tag" style={{ left: '16%', top: '39%' }}>
            GİRİŞ &amp; SAVUNMA KEMERİ
          </div>
          <div className="shelter-2d-zone-tag" style={{ left: '48%', top: '39%' }}>
            ATÖLYE, EV ALETLERİ &amp; KOĞUŞ
          </div>
          <div className="shelter-2d-zone-tag" style={{ left: '82%', top: '39%' }}>
            DAMITMA, BAHÇE &amp; TELSİZ
          </div>

          {/* 17 Interactive 2D Hand-Drawn Structure & Home Appliance Vignettes */}
          {STRUCTURE_HOTSPOTS.map((spot) => {
            const countBuilt = state.structures[spot.id] ?? 0;
            const isBuilt = countBuilt > 0;
            if (!isBuilt && !showUnbuilt) return null;

            const def = STRUCTURES[spot.id];
            const isSelected = inspectedStructure === spot.id;
            const queuedJob = state.craftQueue.find((q) => {
              const r = RECIPES.find((x) => x.id === q.recipeId);
              return r?.output.kind === 'structure' && r.output.structure === spot.id;
            });
            const queuedRecipe = queuedJob ? RECIPES.find((x) => x.id === queuedJob.recipeId) : null;
            const queuedPct = queuedJob && queuedRecipe ? Math.round((queuedJob.progress / queuedRecipe.work) * 100) : 0;
            const justBuilt =
              !!previous && previous.day === state.day - 1 && countBuilt > (previous.structures[spot.id] ?? 0);

            return (
              <button
                key={spot.id}
                type="button"
                className={`shelter-2d-hotspot ${isBuilt ? 'built' : 'unbuilt'} ${def.isAppliance ? 'appliance-node' : ''} ${isSelected ? 'selected' : ''} ${justBuilt ? 'just-built' : ''} ${queuedJob ? 'queued' : ''}`}
                style={{ left: `${spot.xPct}%`, top: `${spot.yPct}%` }}
                onClick={() => {
                  setInspectedStructure((cur) => (cur === spot.id ? null : spot.id));
                  setPingKey((k) => k + 1);
                  setDockCollapsed(false);
                }}
                aria-expanded={isSelected}
                title={`${def.name} (${countBuilt}/${def.max})`}
              >
                {isSelected && <span key={pingKey} className="hotspot-ping" aria-hidden="true" />}
                <div className="hotspot-art-frame">
                  <img src={STRUCTURE_IMAGES[spot.id]} alt={def.name} draggable={false} />
                  {queuedJob && (
                    <span className="hotspot-queued-tag" style={{ ['--pct' as string]: `${queuedPct}%` }}>
                      ⚒ %{queuedPct}
                    </span>
                  )}
                  {isBuilt ? (
                    <span className="hotspot-count-badge">
                      {countBuilt}/{def.max}
                    </span>
                  ) : queuedJob ? null : (
                    <span className="hotspot-unbuilt-tag">{def.isAppliance ? '+ Tasarla' : '+ Kur'}</span>
                  )}
                </div>
                <span className="hotspot-caption">{def.name}</span>
              </button>
            );
          })}

          {/* Active Survivors Positioned in Their Assigned Cutaway Rooms */}
          {active.map((c, idx) => {
            const pos = getCharacter2DPosition(c, idx, active.length);
            const isSel = c.id === selectedCharId && !inspectedStructure;
            const hpColor = c.health >= 65 ? '#7ea16b' : c.health >= 35 ? '#cda349' : '#c4514b';
            const slotInfo = backpackSlotBreakdown(c, state);
            const pwrInfo = characterPowerBreakdown(
              c,
              c.equipment.weapon,
              count(state.inventory, 'ammo') > 0,
              state,
            );
            const activity =
              c.orders.night.kind === 'guard'
                ? 'guard'
                : c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer'
                  ? 'scavenge'
                  : c.orders.day.kind;
            const taskBadge =
              c.orders.night.kind === 'guard'
                ? 'Nöbetçi'
                : c.orders.night.kind === 'raidPlayer'
                  ? 'Gece Baskını'
                  : c.orders.night.kind === 'scavenge'
                  ? 'Gece Keşif'
                  : DAY_TASK_LABELS[c.orders.day.kind];

            return (
              <button
                key={c.id}
                type="button"
                className={`shelter-2d-char-token act-${activity} ${isSel ? 'selected' : ''}`}
                style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                onClick={() => {
                  setInspectedStructure(null);
                  onSelectChar(c.id);
                  setDockCollapsed(false);
                }}
                title={`${c.name} (${ARCHETYPES[c.archetype].name}) · Güç ${pwrInfo.equippedPower10} · Çanta ${slotInfo.totalSlots} Slot`}
              >
                <div className="char-token-portrait">
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} draggable={false} />
                  <span className="char-token-hp" style={{ width: `${Math.max(12, c.health)}%`, background: hpColor }} />
                </div>
                <span className="char-token-act" aria-hidden="true">
                  {ACTIVITY_ICONS[activity] ?? ''}
                </span>
                <div className="char-token-meta">
                  <strong>{c.name}</strong>
                  <span>
                    {taskBadge} · {slotInfo.totalSlots} Slot
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        </ScenePan>

        <Drawer open={!!inspectedStructure} onClose={closeSlot} label={shownSlot ? STRUCTURES[shownSlot].name : 'Yuva'}>
          {shownSlot && (
            <SlotPanel
              key={shownSlot}
              state={state}
              id={shownSlot}
              dispatch={dispatch}
              onOpenWorkshop={() => {
                closeSlot();
                onOpenWorkshop();
              }}
            />
          )}
        </Drawer>
      </div>

      {/* Collapsible Bottom Control & Illustrated Inspector Dock */}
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
            <div className="dock-inspector">
              {activeStructDef && inspectedStructure ? (
                <div className="dock-illustrated-row">
                  <img
                    className="dock-illustration-thumb"
                    src={STRUCTURE_IMAGES[inspectedStructure]}
                    alt={activeStructDef.name}
                  />
                  <div>
                    <div className="dock-inspector-head">
                      <strong>{activeStructDef.name}</strong>
                      {activeStructDef.isAppliance && <span className="chip good">Tasarım Ev Aleti</span>}
                      <span className={`chip ${activeStructCount > 0 ? 'good' : 'warn'}`}>
                        Kurulu: {activeStructCount}/{activeStructDef.max}
                      </span>
                      {activeStructDef.powerDelta !== undefined && activeStructDef.powerDelta !== 0 && (
                        <span className={`chip ${activeStructDef.powerDelta > 0 ? 'good' : 'neutral'}`}>
                          Enerji: {activeStructDef.powerDelta > 0 ? `+${activeStructDef.powerDelta}` : activeStructDef.powerDelta}{' '}
                          kWh/gün
                        </span>
                      )}
                      {activeStructCount < activeStructDef.max && (
                        <button
                          type="button"
                          className="small primary"
                          onClick={onOpenWorkshop}
                          title={activeStructBlocker ?? 'Atölyede inşa kuyruğuna ekle'}
                        >
                          Atölyede {activeStructDef.isAppliance ? 'Tasarla' : 'İnşa Et'} →
                        </button>
                      )}
                    </div>
                    <p className="small muted no-margin">{activeStructDef.description}</p>
                  </div>
                </div>
              ) : selectedChar ? (
                <div className="dock-illustrated-row">
                  <img
                    className="dock-illustration-thumb portrait"
                    src={ARCHETYPE_PORTRAITS[selectedChar.archetype]}
                    alt={selectedChar.name}
                  />
                  <div>
                    {(() => {
                      const sInfo = backpackSlotBreakdown(selectedChar, state);
                      const pInfo = characterPowerBreakdown(
                        selectedChar,
                        selectedChar.equipment.weapon,
                        count(state.inventory, 'ammo') > 0,
                        state,
                      );
                      return (
                        <>
                          <div className="dock-inspector-head">
                            <strong>{selectedChar.name}</strong>
                            <span className="archetype-tag">{ARCHETYPES[selectedChar.archetype].name}</span>
                            <span className="chip good">
                              Güç: {pInfo.equippedPower10} ({pInfo.basePower10}/10)
                            </span>
                            <span className="chip warn">Çanta: {sInfo.totalSlots} Slot</span>
                          </div>
                          <p className="small muted no-margin">
                            Gündüz: <strong>{DAY_TASK_LABELS[selectedChar.orders.day.kind]}</strong> · Gece:{' '}
                            <strong>{NIGHT_TASK_LABELS[selectedChar.orders.night.kind]}</strong> · Uzmanlık:{' '}
                            <span>{ARCHETYPES[selectedChar.archetype].scavengeSpecialty}</span>
                          </p>
                        </>
                      );
                    })()}
                  </div>
                </div>
              ) : (
                <div className="dock-illustrated-row">
                  <img
                    className="dock-illustration-thumb"
                    src={winter ? HUB_IMAGES.shelterWinter : HUB_IMAGES.shelter}
                    alt="Sığınak"
                  />
                  <p className="small muted">{ROOM_PRESETS[roomFocus].description}</p>
                </div>
              )}
            </div>

            <div className="dock-camera-strip">
              {(Object.keys(ROOM_PRESETS) as ShelterRoomFocus[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`small ${roomFocus === key ? 'primary' : ''}`}
                  onClick={() => setRoomFocus(key)}
                >
                  {ROOM_PRESETS[key].label}
                </button>
              ))}
              <button type="button" className="small" onClick={onOpenWorkshop}>
                Mühendislik &amp; Atölye →
              </button>
              <button type="button" className="small" onClick={onOpenMap}>
                Şehir Haritası →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
