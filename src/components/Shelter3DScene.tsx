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
  pickPairDialogue,
  pickShelterBubble,
  type Character,
  type GameState,
  type StructureId,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLatest } from '../fx';
import { ScenePan } from './ScenePan';
import { SceneCanvas } from '../scene/SceneCanvas';
import { useMotion } from '../scene/motion';
import { shelterInput, shelterSceneSpec } from '../scene/shelterScene';
import { Drawer } from './Drawer';
import {
  QuickActionRing,
  SurvivorActorFigure,
  resolveActorGait,
  resolveActorPose,
} from './LivingActors';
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
  { id: 'sofa', xPct: 21, yPct: 57, room: 'dorm' },
  { id: 'tableChairs', xPct: 37, yPct: 41, room: 'dorm' },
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

function getCharacter2DPosition(c: Character, index: number, totalInGroup: number): { xPct: number; yPct: number } {
  const spread = (index - (totalInGroup - 1) / 2) * 5.2;
  const task = c.orders.day.kind;
  if (task === 'rest' && c.orders.night.kind === 'guard') {
    return { xPct: 16 + index * 4.5, yPct: 85 };
  }
  if (task === 'craft') {
    return { xPct: 33 + spread, yPct: 85 };
  }
  if (task === 'treat') {
    return { xPct: 58 + spread, yPct: 85 };
  }
  if (task === 'garden') {
    return { xPct: 86 + spread * 0.7, yPct: 85 };
  }
  if (task === 'radio') {
    return { xPct: 73 + spread * 0.6, yPct: 54 };
  }
  return { xPct: 49 + spread, yPct: 85 };
}

/** Karakterin görevine göre sığınak odaları arasında gezindiği yürüyüş noktaları */
function getCharacterWaypoints(
  c: Character,
  index: number,
  totalInGroup: number,
): ReadonlyArray<{ xPct: number; yPct: number; working: boolean }> {
  const base = getCharacter2DPosition(c, index, totalInGroup);
  const task = c.orders.day.kind;
  // Gündüz işi olan herkes işinin başında; yalnız gündüz dinlenen nöbetçi kapıyı kollar.
  if (task === 'rest' && c.orders.night.kind === 'guard') {
    return [
      { xPct: 14, yPct: 85, working: true },
      { xPct: 23, yPct: 85, working: false },
      { xPct: 11, yPct: 84, working: true },
      { xPct: 19, yPct: 85, working: false },
    ];
  }
  if (task === 'craft') {
    return [
      { xPct: 31, yPct: 85, working: true },
      { xPct: 38, yPct: 85, working: false },
      { xPct: 31, yPct: 85, working: true },
      { xPct: 25, yPct: 85, working: false },
    ];
  }
  if (task === 'garden') {
    return [
      { xPct: 87, yPct: 85, working: true },
      { xPct: 77, yPct: 85, working: false },
      { xPct: 89, yPct: 84, working: true },
      { xPct: 82, yPct: 85, working: false },
    ];
  }
  if (task === 'radio') {
    return [
      { xPct: 73, yPct: 54, working: true },
      { xPct: 68, yPct: 55, working: false },
      { xPct: 74, yPct: 54, working: true },
      { xPct: 70, yPct: 54, working: true },
    ];
  }
  if (task === 'treat') {
    return [
      { xPct: 59, yPct: 85, working: true },
      { xPct: 64, yPct: 84, working: false },
      { xPct: 55, yPct: 85, working: true },
      { xPct: 50, yPct: 85, working: false },
    ];
  }
  return [
    { xPct: Math.max(38, base.xPct - 7), yPct: 85, working: true },
    { xPct: Math.min(66, base.xPct + 8), yPct: 85, working: false },
    { xPct: 52, yPct: 85, working: true },
    { xPct: Math.max(41, Math.min(63, base.xPct)), yPct: 84, working: false },
  ];
}

/** Çalışan yapı ve ev aletleri için hafif SVG hareketli mekanik katman */
function MachineAnimOverlay({
  id,
  active,
  day,
}: {
  id: StructureId;
  active: boolean;
  day: number;
}) {
  if (!active) return null;
  if (id === 'dynamo' || id === 'generator' || id === 'airPurifier') {
    return (
      <span className={`machine-fx machine-gear ${id === 'airPurifier' ? 'slow' : ''}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path
            d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.2 2.2M16.9 16.9l2.2 2.2M19.1 4.9l-2.2 2.2M7.1 16.9l-2.2 2.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  if (id === 'waterFilter' || id === 'distiller' || id === 'rainCollector') {
    return (
      <span className="machine-fx machine-drip" aria-hidden="true">
        <svg viewBox="0 0 18 22" width="13" height="16">
          <path d="M9 2 C9 2 14 9 14 13 A5 5 0 0 1 4 13 C4 9 9 2 9 2 Z" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (id === 'garden') {
    const stage = Math.min(3, 1 + Math.floor((day % 6) / 2));
    return (
      <span className={`machine-fx machine-sprout stage-${stage}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M12 20V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M12 14 C8 13 6 10 7 7 C10 7 12 9 12 14 Z" fill="currentColor" />
          <path d="M12 12 C16 11 18 8 17 5 C14 5 12 7 12 12 Z" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (id === 'radio') {
    return (
      <span className="machine-fx machine-radio" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    );
  }
  if (id === 'floodlight') {
    return <span className="machine-fx machine-beacon" aria-hidden="true" />;
  }
  return null;
}

export function Shelter3DScene({
  state,
  selectedCharId,
  onSelectChar,
  onOpenChar,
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
  /** Karakterin tam kartını (çekmece) açar. */
  onOpenChar: (id: string) => void;
  onOpenWorkshop: () => void;
  onOpenMap: () => void;
}) {
  const [roomFocus, setRoomFocus] = useState<ShelterRoomFocus>('overview');
  const [nightPreview, setNightPreview] = useState(false);
  const [showUnbuilt, setShowUnbuilt] = useState(false);
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [pingKey, setPingKey] = useState(0);
  const [lifeStep, setLifeStep] = useState(0);
  const [isWalkingPhase, setIsWalkingPhase] = useState(false);
  const [quickRingCharId, setQuickRingCharId] = useState<string | null>(null);
  // Fare üstündeki ya da emir halkası açık karakter yerinde durur: hareketli hedefe tıklamak zor.
  const [pinned, setPinned] = useState<{ id: string; left: string; top: string } | null>(null);
  const pinActor = (id: string, el: HTMLElement) => {
    const parent = el.offsetParent as HTMLElement | null;
    if (!parent || pinned?.id === id) return;
    const left = `${(el.offsetLeft / parent.clientWidth) * 100}%`;
    const top = `${(el.offsetTop / parent.clientHeight) * 100}%`;
    setPinned({ id, left, top });
  };
  const unpinActor = (id: string) => {
    if (quickRingCharId !== id) setPinned((p) => (p?.id === id ? null : p));
  };
  useEffect(() => {
    if (!quickRingCharId) setPinned(null);
  }, [quickRingCharId]);
  const motion = useMotion();
  const closeSlot = useCallback(() => setInspectedStructure(null), []);
  const shownSlot = useLatest(inspectedStructure);

  // Sığınak içi otonom yürüyüş, çalışma ve karşılıklı sohbet döngüsü
  useEffect(() => {
    if (motion === 'off') {
      setIsWalkingPhase(false);
      return;
    }
    const stepMs = motion === 'reduced' ? 6600 : 4400;
    const walkMs = motion === 'reduced' ? 1800 : 2500;
    let walkTimer = 0;
    const id = window.setInterval(() => {
      setLifeStep((s) => s + 1);
      setIsWalkingPhase(true);
      window.clearTimeout(walkTimer);
      walkTimer = window.setTimeout(() => setIsWalkingPhase(false), walkMs);
    }, stepMs);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(walkTimer);
    };
  }, [motion]);

  const winter = isWinter(state);
  const active = activeCharacters(state);
  const power = dailyPowerBalance(state);
  const heaterLit = roomClimate(state).burn > 0;
  const floodlightActive = (state.structures.floodlight ?? 0) > 0 && state.powerStorage >= 5;
  const powerBlackout = state.powerStorage <= 0;
  const totalStructures = Object.keys(STRUCTURES).length;
  const builtCount = (Object.keys(STRUCTURES) as StructureId[]).filter((k) => (state.structures[k] ?? 0) > 0).length;

  const selectedChar = active.find((c) => c.id === selectedCharId) ?? active[0] ?? null;

  // Her karakterin anlık hedef koordinatını hesapla; iki karakter yan yana gelirse karşılıklı sohbet başlat
  const actorPlacements = useMemo(() => {
    const raw = active.map((c, idx) => {
      const wps = getCharacterWaypoints(c, idx, active.length);
      const wpIndex = motion === 'off' ? 0 : (lifeStep + idx) % wps.length;
      const prevWp = wps[(wpIndex + wps.length - 1) % wps.length]!;
      const curWp = wps[wpIndex]!;
      return {
        c,
        idx,
        xPct: curWp.xPct,
        yPct: curWp.yPct,
        prevXPct: prevWp.xPct,
        working: curWp.working,
      };
    });

    // Aynı yükseklikte birbirine yakın (<= 14% yatay mesafe) iki karakter varsa yüz yüze sohbet etsinler
    let chatPair: { aId: string; bId: string; lineA: string; lineB: string } | null = null;
    if (motion !== 'off' && raw.length >= 2 && lifeStep % 2 === 1) {
      for (let i = 0; i < raw.length; i++) {
        for (let j = i + 1; j < raw.length; j++) {
          const pA = raw[i]!;
          const pB = raw[j]!;
          if (Math.abs(pA.yPct - pB.yPct) <= 6 && Math.abs(pA.xPct - pB.xPct) <= 16) {
            const leftP = pA.xPct <= pB.xPct ? pA : pB;
            const rightP = pA.xPct <= pB.xPct ? pB : pA;
            const center = (leftP.xPct + rightP.xPct) / 2;
            leftP.xPct = Math.max(10, center - 4.2);
            rightP.xPct = Math.min(90, center + 4.2);
            const dlg = pickPairDialogue(leftP.c, rightP.c, state, lifeStep);
            chatPair = {
              aId: leftP.c.id,
              bId: rightP.c.id,
              lineA: dlg.lineA,
              lineB: dlg.lineB,
            };
            break;
          }
        }
        if (chatPair) break;
      }
    }

    const soloSpeakerId =
      !chatPair && active.length > 0 && motion !== 'off'
        ? active[lifeStep % active.length]!.id
        : null;

    return { list: raw, chatPair, soloSpeakerId };
  }, [active, lifeStep, motion, state]);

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
      onClick={() => setQuickRingCharId(null)}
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
          <span
            className={`chip ${state.powerStorage > 15 ? 'good' : state.powerStorage > 0 ? 'warn' : 'bad'}`}
            title="Depodaki elektrik ve günlük net değişim"
          >
            ⚡ {state.powerStorage}/{state.maxPowerStorage} kWh · {power.net >= 0 ? `+${power.net}` : power.net}/gün
          </span>
          <button
            type="button"
            className="toggle small"
            aria-pressed={showUnbuilt}
            onClick={() => setShowUnbuilt((v) => !v)}
            title="Kapalıyken yalnız kurulu, kuyruktaki ve şimdi kurulabilen yapılar görünür"
          >
            <span className="toggle-switch" aria-hidden="true" />
            Tüm yuvalar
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
            Giriş ve savunma
          </div>
          <div className="shelter-2d-zone-tag" style={{ left: '48%', top: '39%' }}>
            Atölye ve koğuş
          </div>
          <div className="shelter-2d-zone-tag" style={{ left: '82%', top: '39%' }}>
            Su, bahçe ve telsiz
          </div>

          {/* 17 Interactive 2D Hand-Drawn Structure & Home Appliance Vignettes */}
          {STRUCTURE_HOTSPOTS.map((spot) => {
            const countBuilt = state.structures[spot.id] ?? 0;
            const isBuilt = countBuilt > 0;
            const def = STRUCTURES[spot.id];
            const recipeForSpot = RECIPES.find((x) => x.output.kind === 'structure' && x.output.structure === spot.id);
            const queuedAny = state.craftQueue.some((q) => {
              const r = RECIPES.find((x) => x.id === q.recipeId);
              return r?.output.kind === 'structure' && r.output.structure === spot.id;
            });
            // Sade görünüm: kurulu yapılar, kuyruktakiler ve şu an kurulabilenler. Gerisi "Tüm yuvalar" ile.
            const buildableNow = !!recipeForSpot && !craftBlocker(state, recipeForSpot.id);
            if (!isBuilt && !showUnbuilt && !queuedAny && !buildableNow) return null;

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
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickRingCharId(null);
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
                  {motion !== 'off' && (
                    <MachineAnimOverlay
                      id={spot.id}
                      active={
                        isBuilt &&
                        (spot.id === 'waterFilter' ||
                          spot.id === 'distiller' ||
                          spot.id === 'rainCollector' ||
                          spot.id === 'dynamo' ||
                          (spot.id === 'generator' && count(state.inventory, 'fuel') > 0) ||
                          (spot.id === 'garden' && !powerBlackout) ||
                          (spot.id === 'radio' && !powerBlackout) ||
                          (spot.id === 'airPurifier' && !powerBlackout) ||
                          (spot.id === 'floodlight' && floodlightActive))
                      }
                      day={state.day}
                    />
                  )}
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

          {/* Eklemli Tam Boy 2D Karakter Figürleri: Yürüyüş, Çalışma Pozları, Karşılıklı Sohbet ve Hızlı Emir Halkası */}
          {actorPlacements.list.map(({ c, xPct, yPct, prevXPct, working }) => {
            const chatPair = actorPlacements.chatPair;
            const isChatA = chatPair?.aId === c.id;
            const isChatB = chatPair?.bId === c.id;
            const isChatting = isChatA || isChatB;
            const facingLeft = isChatA ? false : isChatB ? true : xPct < prevXPct;
            const isWalkingNow = isWalkingPhase && !isChatting && !working && pinned?.id !== c.id;
            const gait = resolveActorGait(c);
            const pose = resolveActorPose(c, isWalkingNow, isChatting);
            const isSel = c.id === selectedCharId && !inspectedStructure;
            const ringOpen = quickRingCharId === c.id;
            const isPinned = pinned?.id === c.id;

            let bubbleText: string | null = null;
            let bubbleRole: 'ask' | 'reply' | 'solo' = 'solo';
            if (isChatA && chatPair) {
              bubbleText = chatPair.lineA;
              bubbleRole = 'ask';
            } else if (isChatB && chatPair) {
              bubbleText = chatPair.lineB;
              bubbleRole = 'reply';
            } else if (actorPlacements.soloSpeakerId === c.id) {
              bubbleText = pickShelterBubble(c, state, lifeStep);
            }

            const hpColor = c.health >= 65 ? '#7ea16b' : c.health >= 35 ? '#cda349' : '#c4514b';
            const slotInfo = backpackSlotBreakdown(c, state);
            const pwrInfo = characterPowerBreakdown(
              c,
              c.equipment.weapon,
              count(state.inventory, 'ammo') > 0,
              state,
            );
            const firstName = c.name.replace(/^Dr\. /, '').split(' ')[0]!;
            // Rozet: gündüz bir işi varsa o iş (sahnede de onun başında durur); gündüz dinlenene geceki görevi.
            const nightShort =
              c.orders.night.kind === 'guard'
                ? 'Nöbet'
                : c.orders.night.kind === 'raidPlayer'
                  ? 'Baskın'
                  : c.orders.night.kind === 'scavenge'
                    ? 'Keşif'
                    : null;
            const taskBadge =
              c.orders.day.kind === 'rest' && nightShort ? nightShort : DAY_TASK_LABELS[c.orders.day.kind];
            const taskTitle = `Gündüz: ${DAY_TASK_LABELS[c.orders.day.kind]} · Gece: ${NIGHT_TASK_LABELS[c.orders.night.kind]}`;

            return (
              <div
                key={c.id}
                className={`shelter-2d-actor-wrap ${isSel ? 'selected' : ''} ${ringOpen ? 'ring-open' : ''} ${motion !== 'off' && !isPinned ? 'is-alive' : ''}`}
                style={isPinned ? { left: pinned.left, top: pinned.top } : { left: `${xPct}%`, top: `${yPct}%` }}
                onPointerEnter={(e) => pinActor(c.id, e.currentTarget)}
                onPointerLeave={() => unpinActor(c.id)}
              >
                {bubbleText && (
                  <span
                    className={`char-speech-bubble role-${bubbleRole}`}
                    role="status"
                    aria-live="off"
                  >
                    {bubbleText}
                  </span>
                )}

                <button
                  type="button"
                  className={`shelter-2d-actor-btn ${facingLeft ? 'facing-left' : ''} gait-${gait} pose-${pose}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInspectedStructure(null);
                    onSelectChar(c.id);
                    setQuickRingCharId((cur) => (cur === c.id ? null : c.id));
                    setDockCollapsed(false);
                  }}
                  title={`${c.name} (${ARCHETYPES[c.archetype].name}) · Güç ${pwrInfo.equippedPower10} · Çanta ${slotInfo.totalSlots} Slot — Hızlı emir için tıkla`}
                >
                  <SurvivorActorFigure
                    character={c}
                    pose={pose}
                    gait={gait}
                    winter={winter}
                  />
                  <span className="actor-foot-hp" aria-hidden="true">
                    <i style={{ width: `${Math.max(14, c.health)}%`, background: hpColor }} />
                  </span>
                  <span className="actor-foot-tag" title={taskTitle}>
                    <strong>{firstName}</strong>
                    <em>{taskBadge}</em>
                  </span>
                </button>

                {ringOpen && (
                  <QuickActionRing
                    character={c}
                    state={state}
                    dispatch={dispatch}
                    onClose={() => setQuickRingCharId(null)}
                    onOpenDetails={() => {
                      setQuickRingCharId(null);
                      onOpenChar(c.id);
                    }}
                  />
                )}
              </div>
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
