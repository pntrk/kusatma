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
  structureLevel,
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
  type ActorPose,
} from './LivingActors';
import { useWalkers, type WalkTarget } from './useWalkers';
import { routeBetween, segmentMs } from '../scene/walkers';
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
  cook: 'Mutfakta',
  treat: 'Revirde',
  garden: 'Bahçede',
  radio: 'Telsizde',
  water: 'Su taşıyor',
  clearPanels: 'Panel temizliyor',
};

const NIGHT_TASK_LABELS: Record<Character['orders']['night']['kind'], string> = {
  sleep: 'Uyuyor',
  guard: 'Nöbette',
  scavenge: 'Keşifte',
  raidPlayer: 'Baskında',
};

export type ActorZone = 'surface' | 'entry' | 'center' | 'water' | 'dorm' | 'shop';

interface StationPlacement {
  xPct: number;
  yPct: number;
  facingLeft: boolean;
  zone: ActorZone;
  behindProp: boolean;
}

const stationAt = (
  x: number,
  y: number,
  facingLeft: boolean,
  zone: ActorZone,
  behindProp = false,
): StationPlacement => ({
  ...artPct(x, y),
  facingLeft,
  zone,
  behindProp,
});

/** Foreground props that naturally sit in front of characters standing at their station */
const FOREGROUND_PROP_IDS = new Set<StructureId>([
  'tableChairs',
  'workbench',
  'stove',
  'barricade',
  'waterFilter',
  'distiller',
  'radio',
  'garden',
  'rainCollector',
]);

/**
 * Karakterin görevine ve acil ihtiyacına göre sığınaktaki sabit mimari istasyon konumu.
 * Figürler arka plan resmi üzerinde gölge oyunu gibi kaymaz; istasyonlarında sabit durup
 * doğal beden ve el hareketleriyle işlerini yaparlar.
 */
function getCharacterStation(
  c: Character,
  slotInRoom: number,
  state: GameState,
): StationPlacement {
  // 1) Anlık mutfak / yemek / su eylemi varsa doğrudan ilgili eşyanın arkasında/başında durur
  if (c.lastPoseAction?.pose === 'cook') {
    const offsets = [0, -24, 22, -42];
    const dx = offsets[slotInRoom % offsets.length]!;
    return stationAt(606 + dx, FLOORS.center - 4, dx > 0, 'center', true);
  }
  if (c.lastPoseAction?.pose === 'eat') {
    const seats = [
      { x: 452, faceLeft: false },
      { x: 492, faceLeft: true },
      { x: 430, faceLeft: false },
      { x: 512, faceLeft: true },
    ];
    const seat = seats[slotInRoom % seats.length]!;
    return stationAt(seat.x, FLOORS.center - 5, seat.faceLeft, 'center', true);
  }
  if (c.lastPoseAction?.pose === 'drink') {
    const spots = [
      { x: 896, faceLeft: true },
      { x: 924, faceLeft: true },
      { x: 868, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 3, spot.faceLeft, 'water', true);
  }

  // 2) Susuzluk yükseldiyse su odasında filtre/arıtıcı başında durur
  if (c.thirst >= 50 && c.thirst >= c.hunger) {
    const spots = [
      { x: 898, faceLeft: true },
      { x: 926, faceLeft: true },
      { x: 866, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 3, spot.faceLeft, 'water', true);
  }

  // 3) Açlık yükseldiyse mutfakta ocak veya yemek masası başında durur
  if (c.hunger >= 50) {
    const spots = [
      { x: 456, faceLeft: false, behind: true },
      { x: 604, faceLeft: false, behind: true },
      { x: 494, faceLeft: true, behind: true },
      { x: 526, faceLeft: true, behind: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.center - 4, spot.faceLeft, 'center', spot.behind);
  }

  // 4) Gündüz ve gece görev istasyonları
  const task = c.orders.day.kind;
  if (task === 'cook') {
    // Mutfak: ocak başı.
    const spots = [
      { x: 456, faceLeft: false },
      { x: 494, faceLeft: true },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.center - 4, spot.faceLeft, 'center', true);
  }
  if (task === 'craft') {
    const spots = [
      { x: 1034, faceLeft: false },
      { x: 1068, faceLeft: true },
      { x: 1006, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.shop - 4, spot.faceLeft, 'shop', true);
  }
  if (task === 'radio') {
    const spots = [
      { x: 1142, faceLeft: false },
      { x: 1118, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.shop - 4, spot.faceLeft, 'shop', true);
  }
  if (task === 'garden') {
    const spots = [
      { x: 174, faceLeft: false },
      { x: 226, faceLeft: true },
      { x: 144, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.surface - 2, spot.faceLeft, 'surface', true);
  }
  if (task === 'treat') {
    const spots = [
      { x: 856, faceLeft: false },
      { x: 896, faceLeft: true },
      { x: 826, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.dorm - 3, spot.faceLeft, 'dorm', false);
  }
  if (task === 'water') {
    const spots = [
      { x: 856, faceLeft: false },
      { x: 966, faceLeft: true },
      { x: 904, faceLeft: true },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 3, spot.faceLeft, 'water', true);
  }
  if (task === 'clearPanels') {
    const spots = [
      { x: 1054, faceLeft: false },
      { x: 1138, faceLeft: true },
      { x: 1096, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.surface - 2, spot.faceLeft, 'surface', true);
  }

  // Dinlenen aşçı ocak kuruluysa ocak başında durur
  if (task === 'rest' && (state.structures.stove ?? 0) > 0 && c.archetype === 'cook') {
    return stationAt(604, FLOORS.center - 4, false, 'center', true);
  }

  // Gece nöbet / keşif / baskın görevi olanlar giriş kemerinde kapı ve barikat yanında hazırlanır
  if (
    task === 'rest' &&
    (c.orders.night.kind === 'guard' ||
      c.orders.night.kind === 'scavenge' ||
      c.orders.night.kind === 'raidPlayer')
  ) {
    const spots = [
      { x: 284, faceLeft: true, behind: true },
      { x: 242, faceLeft: false, behind: true },
      { x: 312, faceLeft: true, behind: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.left - 3, spot.faceLeft, 'entry', spot.behind);
  }

  // Dinlenen diğer karakterler orta odada soba, masa ve koltuk çevresinde sabit durur
  const restSpots = [
    { x: 522, faceLeft: false, behind: false }, // sobanın solunda ısınan
    { x: 582, faceLeft: true, behind: false },  // sobanın sağında ısınan
    { x: 454, faceLeft: false, behind: true },  // masa başında oturan/duran
    { x: 658, faceLeft: true, behind: false },  // sağ dinlenme köşesi
  ];
  const spot = restSpots[slotInRoom % restSpots.length]!;
  return stationAt(spot.x, FLOORS.center - 4, spot.faceLeft, 'center', spot.behind);
}

/** Kısa ayak işleri: figür ara sıra kalkıp su içmeye, sobaya, kapıya ya da tezgâha gider, sonra yerine döner. */
interface Errand {
  x: number;
  y: number;
  facingLeft: boolean;
  pose: ActorPose;
  zone: ActorZone;
  until: number;
}

function errandSpots(state: GameState): Omit<Errand, 'until'>[] {
  const spots: Omit<Errand, 'until'>[] = [
    { x: 262, y: FLOORS.left - 3, facingLeft: true, pose: 'guard', zone: 'entry' },
    { x: 642, y: FLOORS.center - 4, facingLeft: false, pose: 'warm', zone: 'center' },
  ];
  if (count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater') > 0) {
    spots.push({ x: 902, y: FLOORS.water - 3, facingLeft: true, pose: 'drink', zone: 'water' });
  }
  if ((state.structures.heater ?? 0) > 0 || (state.structures.stove ?? 0) > 0) {
    spots.push({ x: 560, y: FLOORS.center - 4, facingLeft: false, pose: 'warm', zone: 'center' });
  }
  if ((state.structures.garden ?? 0) > 0) spots.push({ x: 192, y: FLOORS.surface - 2, facingLeft: false, pose: 'garden', zone: 'surface' });
  if ((state.structures.workbench ?? 0) > 0) spots.push({ x: 1046, y: FLOORS.shop - 4, facingLeft: false, pose: 'craft', zone: 'shop' });
  return spots;
}

export function Shelter3DScene({
  state,
  selectedCharId,
  onSelectChar,
  onOpenChar,
  onOpenWorkshop,
  onOpenMap: _onOpenMap,
  onOpenPower,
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
  onOpenPower?: () => void;
}) {
  const [roomFocus, setRoomFocus] = useState<ShelterRoomFocus>('overview');
  const [nightPreview, setNightPreview] = useState(false);
  const [showUnbuilt, setShowUnbuilt] = useState(false);
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [pingKey, setPingKey] = useState(0);
  const [lifeStep, setLifeStep] = useState(0);
  const [quickRingCharId, setQuickRingCharId] = useState<string | null>(null);
  const [hoveredCharId, setHoveredCharId] = useState<string | null>(null);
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

  // Diyalog balonlarının sakin aralıklarla değişmesi için zamanlayıcı (figürleri kaydırmaz)
  useEffect(() => {
    if (motion === 'off') return;
    const stepMs = motion === 'reduced' ? 8000 : 6000;
    const id = window.setInterval(() => {
      setLifeStep((s) => s + 1);
    }, stepMs);
    return () => window.clearInterval(id);
  }, [motion]);

  const winter = isWinter(state);
  const active = activeCharacters(state);
  const power = dailyPowerBalance(state);
  const heaterLit = roomClimate(state).burn > 0;
  const stoveLit = (state.structures.stove ?? 0) > 0;
  const lightsSwitchOn = state.powerSwitches?.nightLights ?? true;
  const powerBlackout = state.powerStorage <= 0 || !lightsSwitchOn;
  const totalStructures = Object.keys(STRUCTURES).length;
  const builtCount = (Object.keys(STRUCTURES) as StructureId[]).filter((k) => (state.structures[k] ?? 0) > 0).length;

  const selectedChar = active.find((c) => c.id === selectedCharId) ?? active[0] ?? null;

  // Her karakterin sığınaktaki sabit mimari istasyonunu hesapla; aynı odadaki iki karakter yerinden kaymadan sohbet edebilir
  const actorPlacements = useMemo(() => {
    const roomCounts: Record<string, number> = {};
    const raw = active.map((c, idx) => {
      const groupKey =
        c.lastPoseAction?.pose ??
        (c.thirst >= 50 && c.thirst >= c.hunger
          ? 'thirst'
          : c.hunger >= 50
            ? 'hunger'
            : `${c.orders.day.kind}_${c.orders.night.kind}`);
      const slotInRoom = roomCounts[groupKey] ?? 0;
      roomCounts[groupKey] = slotInRoom + 1;
      const station = getCharacterStation(c, slotInRoom, state);
      return {
        c,
        idx,
        ...station,
      };
    });

    // Aynı odada birbirine yakın iki karakter varsa yerlerinden kaymadan birbirine dönüp kısa sohbet etsinler
    let chatPair: { aId: string; bId: string; lineA: string; lineB: string } | null = null;
    if (motion !== 'off' && raw.length >= 2 && lifeStep % 3 === 1) {
      for (let i = 0; i < raw.length; i++) {
        for (let j = i + 1; j < raw.length; j++) {
          const pA = raw[i]!;
          const pB = raw[j]!;
          if (
            !pA.c.lastPoseAction &&
            !pB.c.lastPoseAction &&
            pA.zone === pB.zone &&
            Math.abs(pA.xPct - pB.xPct) <= 15
          ) {
            const leftP = pA.xPct <= pB.xPct ? pA : pB;
            const rightP = pA.xPct <= pB.xPct ? pB : pA;
            leftP.facingLeft = false;
            rightP.facingLeft = true;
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

    // Tek konuşmacı seçimi: acil ihtiyacı olanlara öncelik ver, aynı anda yalnızca bir kişi konuşsun
    let soloSpeakerId: string | null = null;
    if (!chatPair && active.length > 0) {
      const needy = active.filter((c) => c.thirst >= 50 || c.hunger >= 50 || c.wound > 0);
      if (needy.length > 0) {
        soloSpeakerId = needy[lifeStep % needy.length]!.id;
      } else if (motion !== 'off' && lifeStep % 2 === 0) {
        soloSpeakerId = active[lifeStep % active.length]!.id;
      }
    }

    return { list: raw, chatPair, soloSpeakerId };
  }, [active, lifeStep, motion, state]);

  // Ayak işleri: tam harekette ara sıra bir kişi kalkıp bir yere gider ve geri döner.
  const [errands, setErrands] = useState<Record<string, Errand>>({});
  const placementsRef = useRef(actorPlacements.list);
  placementsRef.current = actorPlacements.list;
  const stateRef = useRef(state);
  stateRef.current = state;
  const busyRef = useRef<(string | null)[]>([]);
  busyRef.current = [selectedCharId, quickRingCharId, hoveredCharId];
  useEffect(() => {
    if (motion !== 'full') {
      setErrands({});
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      setErrands((prev) => {
        const next = Object.fromEntries(Object.entries(prev).filter(([, e]) => e.until > now));
        if (Object.keys(next).length >= 2 || Math.random() < 0.45) return next;
        const busy = busyRef.current;
        const idle = placementsRef.current.filter(
          (p) => !next[p.c.id] && !busy.includes(p.c.id) && !p.c.lastPoseAction && p.c.hunger < 50 && p.c.thirst < 50 && p.c.health >= 35,
        );
        if (idle.length === 0) return next;
        const p = idle[Math.floor(Math.random() * idle.length)]!;
        const from = { x: (p.xPct / 100) * ART_W, y: (p.yPct / 100) * ART_H };
        const spots = errandSpots(stateRef.current).filter((s) => Math.hypot(s.x - from.x, s.y - from.y) > 60);
        if (spots.length === 0) return next;
        const spot = spots[Math.floor(Math.random() * spots.length)]!;
        let walk = 0;
        let at = from;
        for (const q of routeBetween(from, spot)) {
          walk += segmentMs(at, q);
          at = q;
        }
        return { ...next, [p.c.id]: { ...spot, until: now + walk + 5000 + Math.random() * 4000 } };
      });
    }, 3500);
    return () => window.clearInterval(id);
  }, [motion]);

  const walkTargets: WalkTarget[] = useMemo(
    () =>
      actorPlacements.list.map((p) => {
        const e = errands[p.c.id];
        return e
          ? { id: p.c.id, x: e.x, y: e.y, facingLeft: e.facingLeft }
          : { id: p.c.id, x: (p.xPct / 100) * ART_W, y: (p.yPct / 100) * ART_H, facingLeft: p.facingLeft };
      }),
    [actorPlacements.list, errands],
  );
  const walkers = useWalkers(walkTargets, motion !== 'off');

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
          <button
            type="button"
            className={`chip power-hud-chip ${state.powerStorage > 15 ? 'good' : state.powerStorage > 0 ? 'warn' : 'bad'}`}
            onClick={(e) => {
              e.stopPropagation();
              if (onOpenPower) onOpenPower();
              else setInspectedStructure('batteryBank');
            }}
            title="Elektrik şebekesi ve cihaz şalterlerini yönetmek için tıkla"
          >
            ⚡ {state.powerStorage}/{state.maxPowerStorage} Ah · {power.net >= 0 ? `+${power.net}` : power.net}/gün
          </button>
          <button
            type="button"
            className="toggle small"
            aria-pressed={lightsSwitchOn}
            onClick={(e) => {
              e.stopPropagation();
              dispatch({ type: 'setPowerSwitch', device: 'nightLights', enabled: !lightsSwitchOn });
            }}
            title={
              lightsSwitchOn
                ? 'Gece iç aydınlatması açık (−2 Ah/gün). Kapatıp akü tasarrufu yapmak için tıkla.'
                : 'Gece iç aydınlatması kapalı (0 Ah). Açmak için tıkla (kapalıyken gece karanlıkta moral düşer).'
            }
          >
            <span className="toggle-switch" aria-hidden="true" />
            İç aydınlatma ({lightsSwitchOn ? '−2 Ah' : 'Kapalı'})
          </button>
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
            Gece önizleme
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
            const sLevel = structureLevel(state, slot.id);
            const multi = !SINGLE_ART.has(slot.id);
            const unitBuilt = multi ? slot.unit < countBuilt : countBuilt > 0;
            const recipeForSpot = RECIPES.find((x) => x.output.kind === 'structure' && x.output.structure === slot.id);
            const queuedJob = state.craftQueue.find((q) => {
              const r = RECIPES.find((x) => x.id === q.recipeId);
              return r?.output.kind === 'structure' && r.output.structure === slot.id;
            });
            const buildableNow = !!recipeForSpot && !craftBlocker(state, recipeForSpot.id);
            const alwaysShowVital =
              slot.id === 'stove' || slot.id === 'waterFilter' || (slot.id === 'rainCollector' && slot.unit === 0);
            // Taslak yalnız sıradaki boş birim için: kuyrukta, şimdi kurulabilir, mutfak/su ana yapısı ya da "Tüm yuvalar" açık.
            const nextUnit = multi ? slot.unit === countBuilt : countBuilt === 0;
            const showGhost =
              !unitBuilt &&
              nextUnit &&
              countBuilt < def.max &&
              (showUnbuilt || !!queuedJob || buildableNow || alwaysShowVital);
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
            const isForegroundProp = unitBuilt && FOREGROUND_PROP_IDS.has(slot.id);
            return (
              <div
                key={`${slot.id}_${slot.unit}`}
                className={`shelter-prop-wrap ${isForegroundProp ? 'is-foreground-prop' : ''}`}
              >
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
                    className={`shelter-prop ${unitBuilt ? 'built' : 'ghost'} ${!unitBuilt && !showUnbuilt && !queuedJob && !isSelected ? 'hint' : ''} ${isForegroundProp ? 'fg-prop' : ''} prop-${slot.id} ${isSelected ? 'selected' : ''} ${justBuilt ? 'just-built' : ''} ${queuedJob ? 'queued' : ''} ${slot.id === 'bed' && slot.unit >= 2 ? 'upper' : ''}`}
                    style={slotStyle(slot)}
                    onClick={open}
                    aria-expanded={isSelected}
                    aria-label={`${def.name} (${countBuilt}/${def.max})`}
                    title={`${def.name} (${countBuilt}/${def.max})`}
                  >
                    {isSelected && firstUnit && <span key={pingKey} className="hotspot-ping" aria-hidden="true" />}
                    {unitBuilt ? (
                      <svg viewBox={`0 0 ${slot.w} ${slot.h}`} preserveAspectRatio="none" aria-hidden="true">
                        <PropArt slot={slot} count={countBuilt} level={sLevel} />
                      </svg>
                    ) : (
                      <span className="shelter-prop-ghost-tag">
                        {queuedJob ? `⚒ %${queuedPct}` : def.isAppliance ? '+ Tasarla' : '+ Kur'}
                      </span>
                    )}
                    {(firstUnit || !unitBuilt) && (
                      <span className="shelter-prop-caption">
                        {def.name}
                        {unitBuilt && sLevel > 1 ? ` · Sv.${sLevel}` : ''}
                        {unitBuilt && def.max > 1 ? ` ${countBuilt}/${def.max}` : ''}
                      </span>
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {/* Sabit İstasyonlarda Doğal Beden Hareketi Yapan Karakter Figürleri */}
          {actorPlacements.list.map((placement) => {
            const { c } = placement;
            const walker = walkers[c.id];
            const errand = errands[c.id];
            const walking = !!walker?.walking;
            const pos = walker ? artPct(walker.at.x, walker.at.y) : { xPct: placement.xPct, yPct: placement.yPct };
            const { xPct, yPct } = pos;
            const facingLeft = walking ? walker!.facingLeft : errand ? errand.facingLeft : placement.facingLeft;
            const zone: ActorZone = errand && !walking ? errand.zone : placement.zone;
            const behindProp = !walking && !errand && placement.behindProp;
            const chatPair = actorPlacements.chatPair;
            const isChatA = chatPair?.aId === c.id && !walking && !errand;
            const isChatB = chatPair?.bId === c.id && !walking && !errand;
            const isChatting = isChatA || isChatB;
            const gait = resolveActorGait(c);
            const pose: ActorPose = walking
              ? walker?.climbing
                ? 'climb'
                : 'walk'
              : errand
                ? errand.pose
                : resolveActorPose(c, false, isChatting, state);
            const isSel = c.id === selectedCharId && !inspectedStructure;
            const ringOpen = quickRingCharId === c.id;
            const isHovered = hoveredCharId === c.id;

            // Oda ışığı, soba/ocak ateşi ve ortam gölgesi sınıfı
            const litClass =
              powerBlackout || nightPreview
                ? zone === 'center' && (heaterLit || stoveLit)
                  ? 'lit-fire-night'
                  : 'lit-dark'
                : zone === 'center' && (heaterLit || stoveLit)
                  ? 'lit-warm'
                  : zone === 'surface' || (winter && !heaterLit)
                    ? 'lit-cold'
                    : 'lit-ambient';

            let bubbleText: string | null = null;
            let bubbleRole: 'ask' | 'reply' | 'solo' = 'solo';
            if (c.lastPoseAction) {
              bubbleText = c.lastPoseAction.label;
              bubbleRole = 'solo';
            } else if (isChatA && chatPair) {
              bubbleText = chatPair.lineA;
              bubbleRole = 'ask';
            } else if (isChatB && chatPair) {
              bubbleText = chatPair.lineB;
              bubbleRole = 'reply';
            } else if (isHovered || isSel || actorPlacements.soloSpeakerId === c.id) {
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
            const nightShort =
              c.orders.night.kind === 'guard'
                ? 'Nöbet'
                : c.orders.night.kind === 'raidPlayer'
                  ? 'Baskın'
                  : c.orders.night.kind === 'scavenge'
                    ? 'Keşif'
                    : null;
            const taskBadge =
              c.lastPoseAction?.pose === 'cook'
                ? 'Ocak başında'
                : c.lastPoseAction?.pose === 'eat'
                  ? 'Sofrada'
                  : c.lastPoseAction?.pose === 'drink'
                    ? 'Su içiyor'
                    : c.thirst >= 50 && c.thirst >= c.hunger
                      ? 'Susuz'
                      : c.hunger >= 50
                        ? 'Aç'
                        : c.orders.day.kind === 'rest' && nightShort
                          ? nightShort
                          : DAY_TASK_LABELS[c.orders.day.kind];
            const taskTitle = `Gündüz: ${DAY_TASK_LABELS[c.orders.day.kind]} · Gece: ${NIGHT_TASK_LABELS[c.orders.night.kind]}`;

            return (
              <div
                key={c.id}
                className={`shelter-2d-actor-wrap zone-${zone} ${litClass} ${behindProp ? 'behind-prop' : ''} ${walking ? 'walking' : ''} ${isSel ? 'selected' : ''} ${ringOpen ? 'ring-open' : ''}`}
                style={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  transition: walking ? `left ${walker!.ms}ms linear, top ${walker!.ms}ms linear` : 'none',
                }}
                onPointerEnter={() => setHoveredCharId(c.id)}
                onPointerLeave={() => setHoveredCharId((cur) => (cur === c.id ? null : cur))}
              >
                {bubbleText && !ringOpen && (
                  <span
                    className={`char-speech-bubble role-${bubbleRole} ${c.hunger >= 50 || c.thirst >= 50 ? 'need-alert' : ''} ${c.lastPoseAction ? 'action-done' : ''}`}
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
                  title={`${c.name} (${ARCHETYPES[c.archetype].name}) · Güç ${pwrInfo.equippedPower10} · Çanta ${slotInfo.totalSlots} Slot — Etkileşim için tıkla`}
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
