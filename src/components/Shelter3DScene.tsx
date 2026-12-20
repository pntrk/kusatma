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
  describeSimMood,
  doorVisitorForDay,
  isBroken,
  isSolarClearedToday,
  isSolarSnowCovered,
  isWinter,
  pickPairDialogue,
  pickShelterBubble,
  structureLevel,
  type Character,
  type DayTask,
  type GameState,
  type MultiplayerCityState,
  type StructureId,
} from '@kusatma/rules';
import { play } from '../sound';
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
import { SurvivorShowcase } from './SurvivorFigure';
import { LADDER_X, PASSAGES, climbKindOf, levelOf, routeBetween, segmentMs, type ClimbKind, type Pt } from '../scene/walkers';
import type { Dispatch } from '../store';
import { SlotPanel } from './SlotPanel';
import { ART_H, ART_W, FLOORS, PROP_SLOTS, PropArt, PropCover, PropDecor, ShelterLadder, artPct, slotStyle } from './ShelterProps';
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
    return stationAt(606 + dx, FLOORS.center - 1, dx > 0, 'center', true);
  }
  if (c.lastPoseAction?.pose === 'eat') {
    const seats = [
      { x: 452, faceLeft: false },
      { x: 492, faceLeft: true },
      { x: 430, faceLeft: false },
      { x: 512, faceLeft: true },
    ];
    const seat = seats[slotInRoom % seats.length]!;
    return stationAt(seat.x, FLOORS.center - 2, seat.faceLeft, 'center', true);
  }
  if (c.lastPoseAction?.pose === 'drink') {
    const spots = [
      { x: 896, faceLeft: true },
      { x: 924, faceLeft: true },
      { x: 868, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 1, spot.faceLeft, 'water', true);
  }

  // 2) Susuzluk yükseldiyse su odasında filtre/arıtıcı başında durur
  if (c.thirst >= 50 && c.thirst >= c.hunger) {
    const spots = [
      { x: 898, faceLeft: true },
      { x: 926, faceLeft: true },
      { x: 866, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 1, spot.faceLeft, 'water', true);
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
    return stationAt(spot.x, FLOORS.center - 1, spot.faceLeft, 'center', spot.behind);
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
    return stationAt(spot.x, FLOORS.center - 1, spot.faceLeft, 'center', true);
  }
  if (task === 'craft') {
    const spots = [
      { x: 1034, faceLeft: false },
      { x: 1068, faceLeft: true },
      { x: 1006, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.shop - 1, spot.faceLeft, 'shop', true);
  }
  if (task === 'radio') {
    const spots = [
      { x: 1142, faceLeft: false },
      { x: 1118, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.shop - 1, spot.faceLeft, 'shop', true);
  }
  if (task === 'garden') {
    const spots = [
      { x: 174, faceLeft: false },
      { x: 226, faceLeft: true },
      { x: 144, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.surface, spot.faceLeft, 'surface', true);
  }
  if (task === 'treat') {
    const spots = [
      { x: 856, faceLeft: false },
      { x: 896, faceLeft: true },
      { x: 826, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.dorm, spot.faceLeft, 'dorm', false);
  }
  if (task === 'water') {
    const spots = [
      { x: 856, faceLeft: false },
      { x: 966, faceLeft: true },
      { x: 904, faceLeft: true },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.water - 1, spot.faceLeft, 'water', true);
  }
  if (task === 'clearPanels') {
    const spots = [
      { x: 1054, faceLeft: false },
      { x: 1138, faceLeft: true },
      { x: 1096, faceLeft: false },
    ];
    const spot = spots[slotInRoom % spots.length]!;
    return stationAt(spot.x, FLOORS.surface, spot.faceLeft, 'surface', true);
  }

  // Dinlenen aşçı ocak kuruluysa ocak başında durur
  if (task === 'rest' && (state.structures.stove ?? 0) > 0 && c.archetype === 'cook') {
    return stationAt(604, FLOORS.center - 1, false, 'center', true);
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
    return stationAt(spot.x, FLOORS.left, spot.faceLeft, 'entry', spot.behind);
  }

  // Dinlenen diğer karakterler orta odada soba, masa ve koltuk çevresinde sabit durur
  const restSpots = [
    { x: 522, faceLeft: false, behind: false }, // sobanın solunda ısınan
    { x: 582, faceLeft: true, behind: false },  // sobanın sağında ısınan
    { x: 454, faceLeft: false, behind: true },  // masa başında oturan/duran
    { x: 658, faceLeft: true, behind: false },  // sağ dinlenme köşesi
  ];
  const spot = restSpots[slotInRoom % restSpots.length]!;
  return stationAt(spot.x, FLOORS.center, spot.faceLeft, 'center', spot.behind);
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
    { x: 262, y: FLOORS.left, facingLeft: true, pose: 'guard', zone: 'entry' },
    { x: 642, y: FLOORS.center, facingLeft: false, pose: 'warm', zone: 'center' },
  ];
  if (count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater') > 0) {
    spots.push({ x: 902, y: FLOORS.water - 1, facingLeft: true, pose: 'drink', zone: 'water' });
  }
  if ((state.structures.heater ?? 0) > 0 || (state.structures.stove ?? 0) > 0) {
    spots.push({ x: 560, y: FLOORS.center, facingLeft: false, pose: 'warm', zone: 'center' });
  }
  if ((state.structures.garden ?? 0) > 0) spots.push({ x: 192, y: FLOORS.surface, facingLeft: false, pose: 'garden', zone: 'surface' });
  if ((state.structures.workbench ?? 0) > 0) spots.push({ x: 1046, y: FLOORS.shop - 1, facingLeft: false, pose: 'craft', zone: 'shop' });
  return spots;
}

type DayPhaseId = 'morning' | 'noon' | 'dusk' | 'twilight';

function computeDayClock(cityState: MultiplayerCityState | null | undefined, nowMs: number): {
  id: DayPhaseId;
  hourText: string;
  label: string;
} {
  let progress = 0.25;
  if (cityState && cityState.turnSeconds > 0 && cityState.nextNightAt > 0) {
    const totalMs = cityState.turnSeconds * 1000;
    const leftMs = Math.max(0, Math.min(totalMs, cityState.nextNightAt - nowMs));
    progress = Math.max(0, Math.min(1, 1 - leftMs / totalMs));
  }
  const totalMinutes = Math.round(7 * 60 + progress * 13 * 60); // 07:00 -> 20:00
  const hh = Math.floor(totalMinutes / 60);
  const mm = Math.floor((totalMinutes % 60) / 5) * 5;
  const hourText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  if (progress < 0.3) return { id: 'morning', hourText, label: 'Sabah' };
  if (progress < 0.62) return { id: 'noon', hourText, label: 'Öğlen' };
  if (progress < 0.86) return { id: 'dusk', hourText, label: 'İkindi' };
  return { id: 'twilight', hourText, label: 'Alacakaranlık' };
}

function quickTaskForStructure(state: GameState, id: StructureId): { kind: DayTask['kind']; label: string } | null {
  if (id === 'workbench') return { kind: 'craft', label: 'Atölyede çalıştır' };
  if (id === 'stove') return { kind: 'cook', label: 'Mutfak görevine ver' };
  if (id === 'bed') return { kind: 'rest', label: 'Dinlenmeye gönder' };
  if (id === 'waterFilter' || id === 'rainCollector' || id === 'waterTank') return { kind: 'water', label: 'Su taşımaya gönder' };
  if (id === 'garden') return { kind: 'garden', label: 'Bahçeye ver' };
  if (id === 'radio') return { kind: 'radio', label: 'Telsiz başına geç' };
  if (id === 'solarPanel' && isSolarSnowCovered(state) && !isSolarClearedToday(state)) {
    return { kind: 'clearPanels', label: 'Panel karını temizle' };
  }
  return null;
}

export function Shelter3DScene({
  state,
  cityState,
  selectedCharId,
  onSelectChar,
  onOpenChar,
  onOpenWorkshop,
  onOpenMap: _onOpenMap,
  onOpenPower,
  onOpenDoorVisitor,
  previous,
  dispatch,
}: {
  state: GameState;
  cityState?: MultiplayerCityState | null;
  dispatch: Dispatch;
  previous?: GameState | null;
  selectedCharId: string | null;
  onSelectChar: (id: string) => void;
  /** Karakterin tam kartını (çekmece) açar. */
  onOpenChar: (id: string) => void;
  onOpenWorkshop: () => void;
  onOpenMap: () => void;
  onOpenPower?: () => void;
  onOpenDoorVisitor?: () => void;
}) {
  const [roomFocus, setRoomFocus] = useState<ShelterRoomFocus>('overview');
  const [nightPreview, setNightPreview] = useState(false);
  const [showUnbuilt, setShowUnbuilt] = useState(false);
  const [inspectedStructure, setInspectedStructure] = useState<StructureId | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);
  const dayPhase = computeDayClock(cityState, nowMs);
  const doorVisitor = useMemo(() => doorVisitorForDay(state), [state]);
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

  // --- Sığınak İçi 60 FPS Serbest Yürütme (WASD + Zemine Tıkla-Yürü + [E] Etkileşim) ---
  const [manualActor, setManualActor] = useState<{
    charId: string;
    x: number;
    y: number;
    facingLeft: boolean;
    moving: boolean;
    climbing: boolean;
    climb: ClimbKind | null;
    running: boolean;
  } | null>(null);
  const [shelterClickFx, setShelterClickFx] = useState<{ x: number; y: number; at: number } | null>(null);
  const manualRef = useRef<{
    charId: string;
    x: number;
    y: number;
    facingLeft: boolean;
    route: Pt[];
    run: boolean;
    active: boolean;
    lastStepAt: number;
  }>({
    charId: '',
    x: 540,
    y: FLOORS.center,
    facingLeft: false,
    route: [],
    run: false,
    active: false,
    lastStepAt: 0,
  });
  const shelterKeysRef = useRef<Record<string, boolean>>({});
  const selectedCharRef = useRef(selectedChar);
  selectedCharRef.current = selectedChar;
  const doorVisitorRef = useRef(doorVisitor);
  doorVisitorRef.current = doorVisitor;
  const onOpenDoorVisitorRef = useRef(onOpenDoorVisitor);
  onOpenDoorVisitorRef.current = onOpenDoorVisitor;
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  // Seçili karakter değiştiğinde serbest yürütme oturumunu temizle
  useEffect(() => {
    if (selectedChar && manualRef.current.charId !== selectedChar.id) {
      manualRef.current.active = false;
      manualRef.current.route = [];
      setManualActor(null);
    }
  }, [selectedChar]);

  const nearestShelterAction = useMemo(() => {
    if (!manualActor || !selectedChar || isBroken(selectedChar) || manualActor.charId !== selectedChar.id) {
      return null;
    }
    const { x, y } = manualActor;
    // 1) Çelik kapıda ziyaretçi
    if (doorVisitor && onOpenDoorVisitor && levelOf(y) === 'ground' && Math.abs(x - 205) <= 88) {
      return {
        label: `Kapıya Bak · ${doorVisitor.visitorName}`,
        run: () => {
          play('knock');
          onOpenDoorVisitor();
        },
      };
    }
    // 2) Yakında üzgün / travmalı arkadaş -> Teselli Et
    const consoled = state.consoledToday ?? [];
    for (const pl of actorPlacements.list) {
      if (pl.c.id === selectedChar.id || pl.c.morale >= 70 || consoled.includes(pl.c.id)) continue;
      const w = walkers[pl.c.id];
      const tx = w ? w.at.x : (pl.xPct / 100) * ART_W;
      const ty = w ? w.at.y : (pl.yPct / 100) * ART_H;
      if (Math.hypot(tx - x, ty - y) <= 78) {
        return {
          label: `${pl.c.name.split(' ')[0]} ile Konuş (Teselli)`,
          run: () => {
            play('console');
            dispatchRef.current({ type: 'consoleCharacter', helperId: selectedChar.id, targetId: pl.c.id });
          },
        };
      }
    }
    // 3) Yakında kurulu mobilya / istasyon
    for (const slot of PROP_SLOTS) {
      if ((state.structures[slot.id] ?? 0) <= 0) continue;
      const qt = quickTaskForStructure(state, slot.id);
      if (!qt) continue;
      const sx = slot.x + slot.w / 2;
      const sy = slot.y + slot.h;
      if (Math.abs(sx - x) <= 76 && Math.abs(sy - y) <= 72) {
        return {
          label: `${STRUCTURES[slot.id].name} · ${qt.label}`,
          run: () => {
            play('confirm');
            if (qt.kind === 'clearPanels') {
              dispatchRef.current({ type: 'clearSolarPanels', charId: selectedChar.id });
            } else {
              dispatchRef.current({ type: 'setDayTask', charId: selectedChar.id, task: { kind: qt.kind } });
            }
          },
        };
      }
    }
    return null;
  }, [manualActor, selectedChar, doorVisitor, onOpenDoorVisitor, state, actorPlacements.list, walkers]);

  const nearestActionRef = useRef(nearestShelterAction);
  nearestActionRef.current = nearestShelterAction;

  // Klavye dinleyici (sadece modal yokken ve metin kutusunda değilken)
  useEffect(() => {
    const isBlockedByUi = () => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      return Boolean(document.querySelector('.modal-backdrop'));
    };

    const ensureManualAnchor = () => {
      const sc = selectedCharRef.current;
      if (!sc || isBroken(sc)) return false;
      const m = manualRef.current;
      if (!m.active || m.charId !== sc.id) {
        const pl = placementsRef.current.find((p) => p.c.id === sc.id);
        m.charId = sc.id;
        m.x = pl ? (pl.xPct / 100) * ART_W : 540;
        m.y = pl ? (pl.yPct / 100) * ART_H : FLOORS.center;
        m.facingLeft = pl?.facingLeft ?? false;
        m.route = [];
        m.active = true;
      }
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isBlockedByUi()) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (!ensureManualAnchor()) return;
        e.preventDefault();
        shelterKeysRef.current[k] = true;
        manualRef.current.route = [];
        setQuickRingCharId(null);
      } else if (k === 'shift') {
        shelterKeysRef.current[k] = true;
      } else if (k === 'e') {
        if (nearestActionRef.current) {
          e.preventDefault();
          nearestActionRef.current.run();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      shelterKeysRef.current[e.key.toLowerCase()] = false;
    };
    const onBlur = () => {
      shelterKeysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // 60 FPS Sığınak Serbest Yürütme Döngüsü
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const FLOOR_LEVEL_Y = { surface: 250, water: 423, ground: 592 } as const;

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const m = manualRef.current;
      const keys = shelterKeysRef.current;

      if (m.active && m.charId) {
        const left = Boolean(keys['a'] || keys['arrowleft']);
        const right = Boolean(keys['d'] || keys['arrowright']);
        const up = Boolean(keys['w'] || keys['arrowup']);
        const down = Boolean(keys['s'] || keys['arrowdown']);
        const run = Boolean(keys['shift']) || m.run;

        let vx = 0;
        let vy = 0;
        let climbing = false;
        let climb: ClimbKind | null = null;

        if (up || down) {
          // Yukarı/aşağı: yakındaki merdivene ya da el merdiveninin kapağına yürüyüp geçidi kullanır
          const lvl = levelOf(m.y);
          const P = PASSAGES;
          const near = (x: number) => Math.abs(m.x - x) <= 70;
          let goal: Pt | null = null;
          if (up && lvl === 'ground' && near(P.ladderFoot.x)) goal = { x: P.ladderTop.x - 46, y: FLOOR_LEVEL_Y.water };
          else if (up && lvl === 'water' && near(P.stairFoot.x)) goal = { x: P.stairTop.x - 44, y: FLOOR_LEVEL_Y.surface };
          else if (down && lvl === 'surface' && near(P.stairTop.x)) goal = { x: P.stairFoot.x + 40, y: FLOOR_LEVEL_Y.water };
          else if (down && lvl === 'water' && near(P.ladderTop.x)) goal = { x: P.ladderFoot.x - 50, y: FLOOR_LEVEL_Y.ground };
          const last = m.route.at(-1);
          if (goal && !(last && Math.abs(last.y - goal.y) < 2)) m.route = routeBetween({ x: m.x, y: m.y }, goal);
        }
        if (left || right) {
          m.route = [];
          const lvl = levelOf(m.y);
          const snapY = FLOOR_LEVEL_Y[lvl];
          if (Math.abs(m.y - snapY) > 2) {
            // Geçidin ortasında bırakıldı: en yakın kata in/çık
            const dyS = snapY - m.y;
            m.y += Math.sign(dyS) * Math.min(Math.abs(dyS), 60 * dt);
            climbing = true;
            climb = climbKindOf({ x: m.x, y: m.y - dyS }, { x: m.x, y: snapY });
          } else {
            m.y = snapY;
            const dir = (right ? 1 : 0) - (left ? 1 : 0);
            if (dir !== 0) {
              vx = dir * (run ? 215 : 126);
              m.facingLeft = dir < 0;
            }
          }
        } else if (m.route.length > 0) {
          const target = m.route[0]!;
          const dx = target.x - m.x;
          const dy = target.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d < 4) {
            m.x = target.x;
            m.y = target.y;
            m.route.shift();
            if (m.route.length === 0) m.run = false;
          } else {
            climb = climbKindOf({ x: m.x, y: m.y }, target);
            climbing = !!climb;
            // Gerçekçi hız: el merdiveninde yavaş ve dikkatli, merdivende basamak basamak
            const spd = climb?.startsWith('ladder') ? 46 : climb ? 78 : m.run ? 215 : 126;
            vx = (dx / d) * spd;
            vy = (dy / d) * spd;
            if (Math.abs(dx) > 1) m.facingLeft = dx < 0;
          }
        }

        if (vx !== 0 || vy !== 0) {
          const lvl = levelOf(m.y);
          const minX = lvl === 'surface' ? 140 : lvl === 'water' ? 760 : 185;
          const maxX = lvl === 'water' ? 1050 : 1140;
          m.x = Math.max(minX, Math.min(maxX, m.x + vx * dt));
          m.y = Math.max(250, Math.min(592, m.y + vy * dt));
          const nowMs = Date.now();
          if (nowMs - m.lastStepAt > (run ? 310 : 520)) {
            m.lastStepAt = nowMs;
            play('step');
          }
        }

        setManualActor({
          charId: m.charId,
          x: m.x,
          y: m.y,
          facingLeft: m.facingLeft,
          moving: Math.abs(vx) > 2 || Math.abs(vy) > 2,
          climbing,
          climb,
          running: run && (Math.abs(vx) > 2 || Math.abs(vy) > 2),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Sığınak zeminine tıklayınca seçili karakteri oraya pürüzsüz yürüt
  const onShelterFloorClick = (e: React.MouseEvent<HTMLDivElement>, run = false) => {
    setQuickRingCharId(null);
    const sc = selectedChar;
    const cover = coverRef.current;
    if (!sc || isBroken(sc) || !cover) return;
    const rect = cover.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * ART_W;
    const clickY = ((e.clientY - rect.top) / rect.height) * ART_H;
    const lvl = levelOf(clickY);
    const destY = lvl === 'surface' ? 250 : lvl === 'water' ? 423 : 592;
    const minX = lvl === 'surface' ? 140 : lvl === 'water' ? 760 : 185;
    const maxX = lvl === 'water' ? 1050 : 1140;
    const destX = Math.max(minX, Math.min(maxX, clickX));

    const m = manualRef.current;
    if (!m.active || m.charId !== sc.id) {
      const w = walkers[sc.id];
      const pl = actorPlacements.list.find((p) => p.c.id === sc.id);
      m.charId = sc.id;
      m.x = w ? w.at.x : pl ? (pl.xPct / 100) * ART_W : 540;
      m.y = w ? w.at.y : pl ? (pl.yPct / 100) * ART_H : FLOORS.center;
      m.facingLeft = pl?.facingLeft ?? false;
      m.active = true;
    }
    m.route = routeBetween({ x: m.x, y: m.y }, { x: destX, y: destY });
    m.run = run;
    setShelterClickFx({ x: destX, y: destY, at: Date.now() });
  };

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
      className={`scene2d-shell day-phase-${dayPhase.id} ${winter ? 'winter' : ''} ${nightPreview ? 'night-mode' : ''} ${powerBlackout ? 'power-blackout' : ''}`}
      onClick={() => setQuickRingCharId(null)}
    >
      {/* Top Status Bar */}
      <div className="scene3d-top-hud">
        <div className="scene3d-title-cluster">
          <span className="mono small accent-text tabular-nums">
            {dayPhase.hourText} · {dayPhase.label} · {builtCount}/{totalStructures} yapı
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
            {/* Realistic Dark-Cinematic Cross-Section Artwork (Normal / Winter) */}
            <img
              className="shelter-2d-backdrop-img"
              src={winter ? SCENE_ILLUSTRATIONS.shelterCutawayWinter : SCENE_ILLUSTRATIONS.shelterCutawayBackdrop}
              alt="Sığınak mimari kesit görseli"
              draggable={false}
              referrerPolicy="no-referrer"
            />

            {/* Subtle Seasonal & Night Atmospheric Depth Overlays */}
            {winter && (
              <div
                className="shelter-2d-winter-overlay"
                style={{
                  backgroundImage: `linear-gradient(180deg, rgba(130, 170, 210, 0.1) 0%, rgba(12, 18, 28, 0.14) 55%, rgba(8, 12, 18, 0.16) 100%)`,
                }}
              />
            )}
            {(nightPreview || powerBlackout) ? (
              <div className="shelter-2d-night-overlay" />
            ) : (
              <div className={`shelter-2d-daylight-overlay phase-${dayPhase.id}`} aria-hidden="true" />
            )}

            {/* Soba yanarken ateşin sıcak halkası */}
            {heaterLit && <div className="shelter-2d-warm-glow" style={{ left: '43%', top: '70%' }} />}
            <SceneCanvas spec={sceneSpec} shakeTarget={artRef} />
          </div>

          {/* Çizimle hizalı katman: yapılar, oda adları ve karakterler çizimdeki gerçek yerinde durur */}
          <div
            className="shelter-2d-cover"
            ref={coverRef}
            style={{ ['--figk' as string]: figK }}
            onClick={(e) => onShelterFloorClick(e, false)}
            onDoubleClick={(e) => onShelterFloorClick(e, true)}
          >
          {shelterClickFx && Date.now() - shelterClickFx.at < 650 && (
            <span
              className="shelter-walk-ping"
              style={{ left: `${(shelterClickFx.x / ART_W) * 100}%`, top: `${(shelterClickFx.y / ART_H) * 100}%` }}
              aria-hidden="true"
            />
          )}
          <PropDecor built={(id) => state.structures[id] ?? 0} />
          <ShelterLadder x={LADDER_X} />
          {ZONE_TAGS.map((z) => (
            <div key={z.label} className="shelter-2d-zone-tag" style={{ left: `${(z.x / ART_W) * 100}%`, top: `${(z.y / ART_H) * 100}%` }}>
              {z.label}
            </div>
          ))}

          {/* Kapıda Ziyaretçi Varsa Çelik Kapıda Etkileşimli Çalma İşareti */}
          {doorVisitor && onOpenDoorVisitor && (
            <button
              type="button"
              className="shelter-door-visitor-hotspot"
              style={{ left: '15.5%', top: '61%' }}
              onClick={(e) => {
                e.stopPropagation();
                play('knock');
                onOpenDoorVisitor();
              }}
              title={`${doorVisitor.visitorName} (${doorVisitor.roleLabel}) — Kapıyı açmak için tıkla`}
            >
              <span className="door-knock-ripple" aria-hidden="true" />
              <span className="door-knock-tag">
                <strong>Kapı Çalıyor</strong>
                <em>{doorVisitor.visitorName}</em>
              </span>
            </button>
          )}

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
            const quickTask = unitBuilt ? quickTaskForStructure(state, slot.id) : null;
            const open = (e: React.MouseEvent) => {
              e.stopPropagation();
              setQuickRingCharId(null);
              setInspectedStructure((cur) => (cur === slot.id ? null : slot.id));
              setPingKey((k) => k + 1);
              setDockCollapsed(false);
            };
            const assignDirect = (e: React.MouseEvent) => {
              e.stopPropagation();
              if (!quickTask || !selectedChar || isBroken(selectedChar)) return;
              if (quickTask.kind === 'clearPanels') {
                dispatch({ type: 'clearSolarPanels', charId: selectedChar.id });
              } else {
                dispatch({ type: 'setDayTask', charId: selectedChar.id, task: { kind: quickTask.kind } });
              }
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
                    onDoubleClick={assignDirect}
                    aria-expanded={isSelected}
                    aria-label={`${def.name} (${countBuilt}/${def.max})`}
                    title={
                      quickTask && selectedChar
                        ? `${def.name} — Çift tıkla: ${selectedChar.name.split(' ')[0]} → ${quickTask.label}`
                        : `${def.name} (${countBuilt}/${def.max})`
                    }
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

          {/* Sabit İstasyonlarda veya Oyuncu Kontrolünde Doğal Beden Hareketi Yapan Karakter Figürleri */}
          {actorPlacements.list.map((placement) => {
            const { c } = placement;
            const isManual = manualActor?.charId === c.id;
            const walker = walkers[c.id];
            const errand = errands[c.id];
            const walking = isManual ? manualActor!.moving : !!walker?.walking;
            const pos = isManual
              ? artPct(manualActor!.x, manualActor!.y)
              : walker
                ? artPct(walker.at.x, walker.at.y)
                : { xPct: placement.xPct, yPct: placement.yPct };
            const { xPct, yPct } = pos;
            const facingLeft = isManual
              ? manualActor!.facingLeft
              : walking
                ? walker!.facingLeft
                : errand
                  ? errand.facingLeft
                  : placement.facingLeft;
            const zone: ActorZone = errand && !walking ? errand.zone : placement.zone;
            const behindProp = !isManual && !walking && !errand && placement.behindProp;
            const chatPair = actorPlacements.chatPair;
            const isChatA = chatPair?.aId === c.id && !walking && !errand && !isManual;
            const isChatB = chatPair?.bId === c.id && !walking && !errand && !isManual;
            const isChatting = isChatA || isChatB;
            const gait = resolveActorGait(c);
            const pose: ActorPose = isManual
              ? manualActor!.climbing
                ? 'climb'
                : manualActor!.moving
                  ? 'walk'
                  : resolveActorPose(c, false, false, state)
              : walking
                ? walker?.climb
                  ? 'climb'
                  : 'walk'
                : errand
                  ? errand.pose
                  : resolveActorPose(c, false, isChatting, state);
            const climbKind: ClimbKind | null =
              pose === 'climb' ? ((isManual ? manualActor!.climb : walker?.climb) ?? 'ladderUp') : null;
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
                className={`shelter-2d-actor-wrap zone-${zone} ${litClass} ${behindProp ? 'behind-prop' : ''} ${walking ? 'walking' : ''} ${isManual ? 'is-manual-steered' : ''} ${isSel ? 'selected' : ''} ${ringOpen ? 'ring-open' : ''}`}
                style={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  transition: isManual ? 'none' : walking ? `left ${walker!.ms}ms linear, top ${walker!.ms}ms linear` : 'none',
                }}
                onPointerEnter={() => setHoveredCharId(c.id)}
                onPointerLeave={() => setHoveredCharId((cur) => (cur === c.id ? null : cur))}
              >
                {isManual && nearestShelterAction && !ringOpen && (
                  <button
                    type="button"
                    className="shelter-e-prompt"
                    onClick={(e) => {
                      e.stopPropagation();
                      nearestShelterAction.run();
                    }}
                  >
                    <kbd>E</kbd>
                    <span>{nearestShelterAction.label}</span>
                  </button>
                )}

                {bubbleText && !ringOpen && !(isManual && nearestShelterAction) && (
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
                  data-climb={climbKind ?? undefined}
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
                    indoorCalm={
                      zone !== 'entry' &&
                      zone !== 'surface' &&
                      pose !== 'scavenge' &&
                      pose !== 'guard'
                    }
                  />
                  <span className="actor-foot-hp" aria-hidden="true">
                    <i style={{ width: `${Math.max(14, c.health)}%`, background: hpColor }} />
                  </span>
                  <span className={`actor-foot-tag ${c.morale <= 42 || c.traumaNote ? 'is-sad' : ''}`} title={taskTitle}>
                    <strong>{firstName}</strong>
                    <em>{isBroken(c) ? 'Kırılmış' : c.morale <= 42 ? 'Üzgün' : taskBadge}</em>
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
        <div className="scene-film-grain" aria-hidden="true" />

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
                      {activeStructCount > 0 && selectedChar && !isBroken(selectedChar) && (() => {
                        const qt = quickTaskForStructure(state, inspectedStructure);
                        if (!qt) return null;
                        return (
                          <button
                            type="button"
                            className="small primary"
                            onClick={() => {
                              if (qt.kind === 'clearPanels') {
                                dispatch({ type: 'clearSolarPanels', charId: selectedChar.id });
                              } else {
                                dispatch({ type: 'setDayTask', charId: selectedChar.id, task: { kind: qt.kind } });
                              }
                            }}
                          >
                            {selectedChar.name.split(' ')[0]} · {qt.label}
                          </button>
                        );
                      })()}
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
                <div className="dock-character">
                  {(() => {
                    const rp = resolveActorPose(selectedChar, false, false, state);
                    const showPose: ActorPose = rp === 'walk' || rp === 'climb' ? 'rest' : rp;
                    return (
                      <SurvivorShowcase
                        key={selectedChar.id}
                        className="dock-showcase"
                        character={selectedChar}
                        pose={showPose}
                        gait={resolveActorGait(selectedChar)}
                        winter={winter}
                        fallback={
                          <img
                            className="dock-showcase-portrait"
                            src={ARCHETYPE_PORTRAITS[selectedChar.archetype]}
                            alt={selectedChar.name}
                          />
                        }
                      />
                    );
                  })()}
                  <div className="dock-character-info">
                    {(() => {
                      const sInfo = backpackSlotBreakdown(selectedChar, state);
                      const simMood = describeSimMood(selectedChar, state);
                      const pInfo = characterPowerBreakdown(
                        selectedChar,
                        selectedChar.equipment.weapon,
                        count(state.inventory, 'ammo') > 0,
                        state,
                      );
                      const bars: { label: string; value: number; tone: 'good' | 'warn' | 'bad' }[] = [
                        { label: 'Sağlık', value: selectedChar.health, tone: 'good' },
                        { label: 'Tokluk', value: 100 - selectedChar.hunger, tone: 'good' },
                        { label: 'Su', value: 100 - selectedChar.thirst, tone: 'good' },
                        { label: 'Dinçlik', value: 100 - selectedChar.fatigue, tone: 'good' },
                        { label: 'Moral', value: selectedChar.morale, tone: 'good' },
                      ].map((b) => ({
                        ...b,
                        value: Math.max(0, Math.min(100, Math.round(b.value))),
                        tone: b.value >= 60 ? 'good' : b.value >= 35 ? 'warn' : 'bad',
                      }));
                      return (
                        <>
                          <div className="dock-inspector-head">
                            <img
                              className="dock-mini-portrait"
                              src={ARCHETYPE_PORTRAITS[selectedChar.archetype]}
                              alt=""
                              aria-hidden="true"
                            />
                            <strong className="dock-char-name">{selectedChar.name}</strong>
                            <span className="archetype-tag">{ARCHETYPES[selectedChar.archetype].name}</span>
                            <span className={`chip ${simMood.tone}`} title={simMood.temperament}>
                              {simMood.label}
                            </span>
                            <span className="chip good">
                              Güç {pInfo.equippedPower10} <span className="muted">/ {pInfo.basePower10}</span>
                            </span>
                            <span className="chip warn">Çanta {sInfo.totalSlots} yer</span>
                          </div>
                          <p className="dock-sim-thought small">
                            <span className="mono muted">{simMood.temperament}:</span> <em>“{simMood.thought}”</em>
                          </p>
                          <div className="dock-vitals" role="list" aria-label="Durum">
                            {bars.map((b) => (
                              <div key={b.label} className={`dock-vital tone-${b.tone}`} role="listitem">
                                <span className="dock-vital-label">{b.label}</span>
                                <span className="dock-vital-track" aria-hidden="true">
                                  <i style={{ width: `${b.value}%` }} />
                                </span>
                                <span className="dock-vital-num">{b.value}</span>
                              </div>
                            ))}
                          </div>
                          <p className="small muted no-margin dock-char-tasks">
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
