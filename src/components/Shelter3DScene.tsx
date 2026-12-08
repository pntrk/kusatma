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
import { ART_H, ART_W, FLOORS, PROP_SLOTS, PropArt, PropCover, PropDecor, artPct, slotStyle } from './ShelterProps';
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
    description: 'Yıkık apartmanın bodrumu: giriş ve enerji, mutfak ve oturma, koğuş, su odası, atölye ve üstte avlu.',
  },
  entry: {
    label: 'Giriş & Enerji',
    transform: 'scale(1.38) translate(22%, -4%)',
    description: 'Sol kemer: çelik kapı, barikat, tuzak hattı, egzozu dışarı verilen jeneratör ve akü rafı.',
  },
  workshop: {
    label: 'Atölye & Telsiz',
    transform: 'scale(1.36) translate(-21%, -2%)',
    description: 'En sağdaki boru odası: atölye tezgâhı, el dinamosu ve anteni yüzeye çıkan telsiz.',
  },
  dorm: {
    label: 'Mutfak & Koğuş',
    transform: 'scale(1.35) translate(-4%, -4%)',
    description: 'Orta kemerde soba, tüp ocak, masa ve çekyatlar; sağdaki odada yataklar ve ranzalar.',
  },
  garden: {
    label: 'Avlu & Su',
    transform: 'scale(1.4) translate(-10%, 16%)',
    description: 'Yüzeyde naylon örtülü bahçe kasaları, güneş panelleri ve yağmur fıçıları; borusu alttaki su odasına iner.',
  },
};

/** Oda adları (çizim pikselinde). */
const ZONE_TAGS = [
  { label: 'Avlu', x: 170, y: 176 },
  { label: 'Giriş ve enerji', x: 262, y: 312 },
  { label: 'Mutfak ve oturma', x: 548, y: 312 },
  { label: 'Su', x: 912, y: 300 },
  { label: 'Koğuş', x: 880, y: 462 },
  { label: 'Atölye ve telsiz', x: 1082, y: 300 },
  { label: 'Güneş ve yağmur', x: 1060, y: 176 },
] as const;

/** Tek çizimle sayısını gösteren yapılar (barikat kademesi, akü rafı, alarm hattı). */
const SINGLE_ART = new Set<StructureId>(['barricade', 'batteryBank', 'trapAlarm']);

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

type Waypoint = { xPct: number; yPct: number; working: boolean };
const wp = (x: number, y: number, working: boolean): Waypoint => ({ ...artPct(x, y), working });

/**
 * Karakterin gündüz işine göre sığınakta gezindiği noktalar (çizim pikselinde, ayakların bastığı zemin).
 * Atölye en sağdaki odada, bahçe yüzeyde avluda, revir koğuşta, dinlenme orta kemerde.
 * Gündüz dinlenen nöbetçi giriş kemerinde kapıyı kollar.
 */
function getCharacterWaypoints(c: Character, index: number, totalInGroup: number): ReadonlyArray<Waypoint> {
  const k = index - (totalInGroup - 1) / 2;
  const task = c.orders.day.kind;
  if (task === 'rest' && (c.orders.night.kind === 'guard' || c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer')) {
    const x = 250 + k * 14;
    return [wp(x, FLOORS.left, true), wp(x + 34, FLOORS.left, false), wp(x - 20, FLOORS.left, true), wp(x + 14, FLOORS.left, false)];
  }
  if (task === 'craft') {
    const x = 1030 + k * 16;
    return [wp(x, FLOORS.shop, true), wp(x + 40, FLOORS.shop, false), wp(x, FLOORS.shop, true), wp(x - 16, FLOORS.shop, false)];
  }
  if (task === 'garden') {
    const x = 196 + k * 22;
    return [wp(x, FLOORS.surface, true), wp(x + 50, FLOORS.surface, false), wp(x - 30, FLOORS.surface, true), wp(x + 20, FLOORS.surface, false)];
  }
  if (task === 'radio') {
    return [wp(1150, FLOORS.shop, true), wp(1132, FLOORS.shop, false), wp(1152, FLOORS.shop, true), wp(1140, FLOORS.shop, true)];
  }
  if (task === 'treat') {
    const x = 868 + k * 18;
    return [wp(x, FLOORS.dorm, true), wp(x + 30, FLOORS.dorm, false), wp(x - 26, FLOORS.dorm, true), wp(x, FLOORS.dorm, false)];
  }
  const x = 560 + k * 46;
  return [
    wp(Math.max(450, x - 30), FLOORS.center, true),
    wp(Math.min(690, x + 40), FLOORS.center, false),
    wp(560, FLOORS.center, true),
    wp(Math.max(470, Math.min(670, x)), FLOORS.center, false),
  ];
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
  // Figürler çizimle aynı ölçekte küçülüp büyür: kesit katmanının genişliği / 1280.
  const coverRef = useRef<HTMLDivElement | null>(null);
  const [figK, setFigK] = useState(0.96);
  useEffect(() => {
    const el = coverRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setFigK(Math.round((el.clientWidth / ART_W) * 1000) / 1000 || 0.96));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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
            ⚡ {state.powerStorage}/{state.maxPowerStorage} Ah · {power.net >= 0 ? `+${power.net}` : power.net}/gün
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

            {/* Soba yanarken ateşin sıcak halkası (ışıklar ve projektör tuval sahnesinde) */}
            {heaterLit && <div className="shelter-2d-warm-glow" style={{ left: '43%', top: '70%' }} />}
            <SceneCanvas spec={sceneSpec} shakeTarget={artRef} />
          </div>

          {/* Çizimle hizalı katman: yapılar, oda adları ve karakterler çizimdeki gerçek yerinde durur */}
          <div className="shelter-2d-cover" ref={coverRef} style={{ ['--figk' as string]: figK }}>
          <PropDecor built={(id) => state.structures[id] ?? 0} />
          {ZONE_TAGS.map((z) => (
            <div key={z.label} className="shelter-2d-zone-tag" style={{ left: `${(z.x / ART_W) * 100}%`, top: `${(z.y / ART_H) * 100}%` }}>
              {z.label}
            </div>
          ))}

          {/* Yapılar: kurulu olan çizimdeki yerinde bir nesne; kurulmamış yuvalar kesik çizgili taslak */}
          {PROP_SLOTS.map((slot) => {
            const def = STRUCTURES[slot.id];
            const countBuilt = state.structures[slot.id] ?? 0;
            const multi = !SINGLE_ART.has(slot.id);
            const unitBuilt = multi ? slot.unit < countBuilt : countBuilt > 0;
            const recipeForSpot = RECIPES.find((x) => x.output.kind === 'structure' && x.output.structure === slot.id);
            const queuedJob = state.craftQueue.find((q) => {
              const r = RECIPES.find((x) => x.id === q.recipeId);
              return r?.output.kind === 'structure' && r.output.structure === slot.id;
            });
            const buildableNow = !!recipeForSpot && !craftBlocker(state, recipeForSpot.id);
            // Taslak yalnız sıradaki boş birim için: kuyrukta, şimdi kurulabilir ya da "Tüm yuvalar" açık.
            const nextUnit = multi ? slot.unit === countBuilt : countBuilt === 0;
            const showGhost =
              !unitBuilt && nextUnit && countBuilt < def.max && (showUnbuilt || !!queuedJob || buildableNow);
            const cover = !unitBuilt ? PropCover({ slot }) : null;
            if (!unitBuilt && !showGhost && !cover) return null;
            const isSelected = inspectedStructure === slot.id;
            const queuedRecipe = queuedJob ? RECIPES.find((x) => x.id === queuedJob.recipeId) : null;
            const queuedPct = queuedJob && queuedRecipe ? Math.round((queuedJob.progress / queuedRecipe.work) * 100) : 0;
            const justBuilt =
              !!previous &&
              previous.day === state.day - 1 &&
              unitBuilt &&
              (multi ? slot.unit >= (previous.structures[slot.id] ?? 0) : (previous.structures[slot.id] ?? 0) === 0);
            const open = (e: React.MouseEvent) => {
              e.stopPropagation();
              setQuickRingCharId(null);
              setInspectedStructure((cur) => (cur === slot.id ? null : slot.id));
              setPingKey((k) => k + 1);
              setDockCollapsed(false);
            };
            const firstUnit = slot.unit === 0;
            return (
              <div key={`${slot.id}_${slot.unit}`} className="shelter-prop-wrap">
                {cover && (
                  <span className="shelter-prop-cover" style={slotStyle(cover)} aria-hidden="true">
                    <svg viewBox={`0 0 ${cover.w} ${cover.h}`} preserveAspectRatio="none">
                      {cover.node}
                    </svg>
                  </span>
                )}
                {(unitBuilt || showGhost) && (
                  <button
                    type="button"
                    className={`shelter-prop ${unitBuilt ? 'built' : 'ghost'} prop-${slot.id} ${isSelected ? 'selected' : ''} ${justBuilt ? 'just-built' : ''} ${queuedJob ? 'queued' : ''} ${slot.id === 'bed' && slot.unit >= 2 ? 'upper' : ''}`}
                    style={slotStyle(slot)}
                    onClick={open}
                    aria-expanded={isSelected}
                    aria-label={`${def.name} (${countBuilt}/${def.max})`}
                    title={`${def.name} (${countBuilt}/${def.max})`}
                  >
                    {isSelected && firstUnit && <span key={pingKey} className="hotspot-ping" aria-hidden="true" />}
                    {unitBuilt ? (
                      <svg viewBox={`0 0 ${slot.w} ${slot.h}`} preserveAspectRatio="none" aria-hidden="true">
                        <PropArt slot={slot} count={countBuilt} />
                      </svg>
                    ) : (
                      <span className="shelter-prop-ghost-tag">
                        {queuedJob ? `⚒ %${queuedPct}` : def.isAppliance ? '+ Tasarla' : '+ Kur'}
                      </span>
                    )}
                    {(firstUnit || !unitBuilt) && (
                      <span className="shelter-prop-caption">
                        {def.name}
                        {unitBuilt && def.max > 1 ? ` ${countBuilt}/${def.max}` : ''}
                      </span>
                    )}
                  </button>
                )}
              </div>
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
                          Ah/gün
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
