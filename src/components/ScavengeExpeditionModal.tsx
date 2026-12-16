import {
  ITEMS,
  WEAPONS,
  SCAVENGE_MAX_MINUTES,
  bagCount,
  formatNightClock,
  type Character,
  type EncounterTactic,
  type ItemId,
  type ScavengeAction,
  type ScavengeClientView,
  type ScavengePosture,
  type ScavengeRoomView,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES } from '../art';
import {
  FLOOR_Y,
  RAID_CONNECTORS,
  RAID_DOORS,
  RAID_H,
  RAID_W,
  ROOM_GEOM,
  clampRaidX,
  computeRaidRoute,
  findNearestInteractable,
  floorFromY,
  roomAtPosition,
  roomCenter,
  type RaidInteractable,
} from '../scene/raidWorld';
import { play } from '../sound';
import { RaidBackdrop } from './RaidBackdrop';
import { ContainerSprite, DoorSprite } from './RaidSprites';
import { SurvivorActorFigure } from './SurvivorFigure';
import type { ActorPose } from './LivingActors';

interface Props {
  view: ScavengeClientView;
  onAction: (action: ScavengeAction) => Promise<{ ok: boolean; extracted?: boolean }>;
  onClose?: () => void;
}

interface RippleFx {
  id: number;
  x: number;
  y: number;
  loud: boolean;
  bornAt: number;
}

interface FloatTextFx {
  id: number;
  x: number;
  y: number;
  text: string;
  tone: 'good' | 'bad' | 'warn';
  bornAt: number;
}

interface ActiveProgress {
  label: string;
  startedAt: number;
  durationMs: number;
  action: ScavengeAction;
  cue?: Parameters<typeof play>[0];
  openLootRoom?: string;
}

interface LocalNpcRuntime {
  roomId: string;
  x: number;
  y: number;
  facingLeft: boolean;
  alerted: boolean;
  lastAttackAt: number;
}

const WEAPON_LABEL = (w: string) =>
  w === 'none' ? 'Silahsız' : WEAPONS[w as keyof typeof WEAPONS]?.name ?? w;

const TOOL_LABEL: Record<string, string> = {
  none: 'Alet yok',
  crowbar: 'Levye',
  lockpick: 'Maymuncuk',
  flashlight: 'Fener',
  shovel: 'Kürek',
  nightScope: 'Gece Dürbünü',
};

const WALK_SPEED = 148;
const RUN_SPEED = 258;
const CROUCH_SPEED = 78;
const CLIMB_SPEED = 112;

function fakeCharForFigure(
  archetype: Character['archetype'],
  name: string,
  weapon: Character['equipment']['weapon'],
  health = 100,
): Character {
  return {
    id: `fig_${name}`,
    name,
    age: 32,
    archetype,
    joinedDay: 1,
    status: 'active',
    traits: [],
    backstory: '',
    health,
    hunger: 10,
    thirst: 10,
    fatigue: 15,
    morale: 70,
    wound: health < 50 ? 1 : 0,
    illness: 0,
    weakDays: 0,
    brokenDays: 0,
    specialCondition: 'none',
    equipment: { weapon, armor: 'none', tool: 'none', pack: 'none' },
    orders: { day: { kind: 'rest' }, night: { kind: 'sleep' }, eat: 'auto', medicine: 'auto' },
  };
}

/** Yerdeki kaplar (kutu, sandık) çömelerek, dolaplar ayakta aranır. */
const LOW_CONTAINER_ROOMS = new Set(['entry', 'upper']);

/** Oyuncunun o anki 3B hareketi: süren eylem önce gelir, sonra hareket türü. */
function playerPose(
  p: { posture: ScavengePosture; crouching?: boolean; hidden?: boolean },
  action: ScavengeAction | null,
): ActorPose {
  if (action) {
    if (action.type === 'search') return LOW_CONTAINER_ROOMS.has(action.roomId) ? 'searchLow' : 'search';
    if (action.type === 'listen') return 'listen';
    if (action.type === 'unlock') return 'forceDoor';
  }
  switch (p.posture) {
    case 'climb':
      return 'climb';
    case 'run':
      return 'run';
    case 'crouch':
      return 'sneak';
    case 'walk':
      return p.crouching ? 'sneak' : 'walk';
    case 'attack':
      return 'guard';
    case 'loot':
      return 'search';
    case 'hidden':
      return 'crouch';
    default:
      return p.hidden || p.crouching ? 'crouch' : 'guard';
  }
}

export function ScavengeExpeditionModal({ view, onAction, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [openLootRoomId, setOpenLootRoomId] = useState<string | null>(null);
  const [shakeMs, setShakeMs] = useState(0);
  const [clickMarker, setClickMarker] = useState<{ x: number; y: number; run: boolean; at: number } | null>(null);
  const [ripples, setRipples] = useState<RippleFx[]>([]);
  const [floats, setFloats] = useState<FloatTextFx[]>([]);
  const [progress, setProgress] = useState<ActiveProgress | null>(null);
  const [attackFlash, setAttackFlash] = useState<{ x: number; y: number; at: number } | null>(null);

  const stageRef = useRef<HTMLElement | null>(null);
  // Figürler ve ışık sahne boyuyla ölçeklensin: 1 sahne birimi kaç piksel?
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const h = entry?.contentRect.height ?? 0;
      if (h > 0) el.style.setProperty('--raid-unit', String(h / RAID_H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const viewRef = useRef(view);
  viewRef.current = view;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const roomMap = useMemo(() => {
    const map: Record<string, ScavengeRoomView> = {};
    for (const r of view.rooms) map[r.id] = r;
    return map;
  }, [view.rooms]);
  const roomMapRef = useRef(roomMap);
  roomMapRef.current = roomMap;

  // Oyuncu 60 FPS fizik durumu (ref + render snapshot)
  const initialPos = useMemo(() => {
    if (view.me.posX != null && view.me.posY != null) {
      // Kayıt bir tırmanmanın ortasında kalmış olabilir: karakter havada başlayıp yol bulamaz.
      // En yakın kat zeminine oturt.
      return { x: view.me.posX, y: FLOOR_Y[floorFromY(view.me.posY)] };
    }
    const g = ROOM_GEOM[view.me.roomId] ?? ROOM_GEOM.entry!;
    return { x: view.me.roomId === 'entry' ? 185 : Math.round((g.x1 + g.x2) / 2), y: g.yFloor };
  }, []);

  const playerRef = useRef({
    x: initialPos.x,
    y: initialPos.y,
    facingLeft: Boolean(view.me.facingLeft),
    crouching: view.me.posture === 'crouch',
    hidden: Boolean(view.me.hidden),
    posture: (view.me.posture === 'climb' ? 'idle' : (view.me.posture ?? 'idle')) as ScavengePosture,
    route: [] as { x: number; y: number }[],
    routeSprint: false,
    pendingArriveAction: null as null | (() => void),
    lastSyncAt: 0,
    lastSyncedRoom: view.me.roomId,
    lastStepRippleAt: 0,
    lastAttackAt: 0,
    lastMoveSoundAt: 0,
  });

  // Render için anlık pozisyon state'i (60 FPS raf tarafından güncellenir)
  const [renderPos, setRenderPos] = useState({
    x: initialPos.x,
    y: initialPos.y,
    facingLeft: false,
    crouching: false,
    hidden: false,
    posture: 'idle' as ScavengePosture,
    roomId: view.me.roomId,
  });

  // Devriye gezen yerel NPC runtime pozisyonları
  const npcsRef = useRef<Record<string, LocalNpcRuntime>>({});
  const [renderNpcs, setRenderNpcs] = useState<Record<string, LocalNpcRuntime>>({});

  // Tuş basılı durumları
  const keysRef = useRef<Record<string, boolean>>({});
  const progressRef = useRef<ActiveProgress | null>(null);
  progressRef.current = progress;
  const fxIdRef = useRef(1);

  const pushRipple = useCallback((x: number, y: number, loud: boolean) => {
    const id = fxIdRef.current++;
    const bornAt = Date.now();
    setRipples((cur) => [...cur.slice(-10), { id, x, y, loud, bornAt }]);
  }, []);

  const pushFloat = useCallback((x: number, y: number, text: string, tone: 'good' | 'bad' | 'warn') => {
    const id = fxIdRef.current++;
    const bornAt = Date.now();
    setFloats((cur) => [...cur.slice(-6), { id, x, y, text, tone, bornAt }]);
  }, []);

  const runServerAction = useCallback(async (action: ScavengeAction, cue?: Parameters<typeof play>[0]) => {
    if (cue) play(cue);
    return onActionRef.current(action);
  }, []);

  const syncPoseToServer = useCallback(
    (noise: 'none' | 'soft' | 'loud' = 'none', force = false) => {
      const p = playerRef.current;
      const t = Date.now();
      const curRoomId = roomAtPosition(p.x, p.y);
      const roomChanged = curRoomId !== p.lastSyncedRoom;
      if (!force && !roomChanged && noise === 'none' && t - p.lastSyncAt < 220) return;

      const targetRoom = roomMapRef.current[curRoomId];
      if (roomChanged && targetRoom && !targetRoom.obstacleCleared) return;

      p.lastSyncAt = t;
      p.lastSyncedRoom = curRoomId;
      void onActionRef.current({
        type: 'syncPose',
        roomId: curRoomId,
        posX: p.x,
        posY: p.y,
        facingLeft: p.facingLeft,
        posture: p.posture,
        hidden: p.hidden,
        noise,
      });
    },
    [],
  );

  // Odadaki NPC'leri başlat / güncelle
  useEffect(() => {
    const next = { ...npcsRef.current };
    for (const r of view.rooms) {
      if (r.npc && !r.npc.defeated) {
        if (!next[r.id]) {
          const g = ROOM_GEOM[r.id];
          if (g) {
            next[r.id] = {
              roomId: r.id,
              x: Math.round((g.x1 + g.x2) / 2 + 40),
              y: g.yFloor,
              facingLeft: true,
              alerted: false,
              lastAttackAt: 0,
            };
          }
        }
      } else if (next[r.id]) {
        delete next[r.id];
      }
    }
    npcsRef.current = next;
    setRenderNpcs({ ...next });
  }, [view.rooms]);

  // Saat & karşılaşma geri sayımı + eski efekt temizliği
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setRipples((cur) => cur.filter((r) => t - r.bornAt < 1400));
      setFloats((cur) => cur.filter((f) => t - f.bornAt < 1200));
      setShakeMs((s) => (s > 0 ? Math.max(0, s - 120) : 0));
    }, 120);
    return () => window.clearInterval(id);
  }, []);

  // Anlık yakın dövüş / silah saldırısı (Space veya düşmana tıklama)
  const triggerStrike = useCallback(async () => {
    const v = viewRef.current;
    if (v.activeEncounter) return;
    const p = playerRef.current;
    const t = Date.now();
    if (t - p.lastAttackAt < 650) return;

    const curRoomId = roomAtPosition(p.x, p.y);
    const rv = roomMapRef.current[curRoomId];
    const npc = rv?.npc;
    const npcRt = npcsRef.current[curRoomId];

    if (!npc || npc.defeated || !npcRt) {
      pushFloat(p.x, p.y - 78, 'Yakında hedef yok', 'warn');
      return;
    }

    const isGun = Boolean(WEAPONS[v.me.weapon as keyof typeof WEAPONS]?.ammo) && v.me.hasAmmo;
    const maxRange = isGun ? 310 : 105;
    const dist = Math.abs(npcRt.x - p.x);
    if (dist > maxRange) {
      // Menzil dışındaysa hedefe doğru koş/yürü ve varınca vur
      p.route = [{ x: npcRt.x + (p.x < npcRt.x ? -56 : 56), y: p.y }];
      p.routeSprint = true;
      p.pendingArriveAction = () => void triggerStrike();
      return;
    }

    p.lastAttackAt = t;
    p.facingLeft = npcRt.x < p.x;
    const wasAmbush = p.hidden;
    p.hidden = false;
    p.posture = 'attack';
    setAttackFlash({ x: (p.x + npcRt.x) / 2, y: p.y - 54, at: t });
    setShakeMs(180);
    pushRipple(p.x, p.y - 16, true);
    pushFloat(npcRt.x, npcRt.y - 84, wasAmbush ? 'PUSU!' : isGun ? 'ATIŞ!' : 'DARBE!', 'good');

    await runServerAction({ type: 'strikeNpc', roomId: curRoomId, ambush: wasAmbush }, isGun ? 'shots' : 'bang');
  }, [pushFloat, pushRipple, runServerAction]);

  // Etkileşimi çalıştır (E tuşu veya doğrudan nesneye tıklama)
  const triggerInteractable = useCallback(
    (target: RaidInteractable) => {
      const v = viewRef.current;
      if (v.activeEncounter) return;
      const p = playerRef.current;
      const curRoomId = roomAtPosition(p.x, p.y);
      const canSilentLock = v.me.tool === 'lockpick';
      const canCrowbar = v.me.tool === 'crowbar';
      const canShovel = v.me.tool === 'shovel';

      if (target.kind === 'exit') {
        void runServerAction({ type: 'extract' }, 'confirm');
        return;
      }

      if (target.kind === 'alcove') {
        p.hidden = !p.hidden;
        p.crouching = p.hidden;
        p.posture = p.hidden ? 'hidden' : 'idle';
        p.route = [];
        setOpenLootRoomId(null);
        play('step');
        pushFloat(p.x, p.y - 76, p.hidden ? 'Gölgeye gizlendi' : 'Gölgeden çıktı', 'good');
        syncPoseToServer('none', true);
        return;
      }

      if (target.kind === 'connector') {
        if (target.blockedRoomId) {
          const blockedRoom = roomMapRef.current[target.blockedRoomId];
          if (blockedRoom) {
            setProgress({
              label: blockedRoom.obstacle === 'locked' ? 'Kilit açılıyor…' : 'Moloz kaldırılıyor…',
              startedAt: Date.now(),
              durationMs: canSilentLock || canShovel || canCrowbar ? 620 : 950,
              action: {
                type: 'unlock',
                roomId: blockedRoom.id,
                method: canSilentLock || canShovel || canCrowbar ? 'tool' : 'hands',
              },
              cue: canSilentLock ? 'lockpick' : 'bang',
            });
          }
          return;
        }
        const destFloor = target.direction === 'up'
          ? Math.max(target.connector.fromFloor, target.connector.toFloor)
          : Math.min(target.connector.fromFloor, target.connector.toFloor);
        p.route = [
          { x: target.connector.x, y: p.y },
          { x: target.connector.x, y: FLOOR_Y[destFloor as 1 | 0 | -1] },
        ];
        p.routeSprint = false;
        return;
      }

      if (target.kind === 'door') {
        const targetRoom = roomMapRef.current[target.door.roomId];
        if (!targetRoom) return;
        if (target.blocked) {
          const hasTool =
            target.obstacle === 'locked'
              ? canSilentLock || canCrowbar
              : canShovel || canCrowbar;
          setProgress({
            label:
              target.obstacle === 'locked'
                ? canSilentLock
                  ? 'Maymuncukla açılıyor…'
                  : 'Kilit zorlanıyor…'
                : 'Moloz açılıyor…',
            startedAt: Date.now(),
            durationMs: hasTool ? 620 : 950,
            action: { type: 'unlock', roomId: targetRoom.id, method: hasTool ? 'tool' : 'hands' },
            cue: canSilentLock && target.obstacle === 'locked' ? 'lockpick' : 'bang',
          });
          if (!canSilentLock) pushRipple(target.x, target.y - 25, true);
        } else {
          setProgress({
            label: 'Kapı dinleniyor…',
            startedAt: Date.now(),
            durationMs: 420,
            action: { type: 'listen', roomId: targetRoom.id },
            cue: 'tick',
          });
        }
        return;
      }

      if (target.kind === 'container') {
        if (curRoomId !== target.roomId) {
          syncPoseToServer('soft', true);
        }
        if (target.searched) {
          setOpenLootRoomId((cur) => (cur === target.roomId ? null : target.roomId));
          play('open');
        } else {
          p.posture = 'loot';
          setProgress({
            label: 'Dolap aranıyor…',
            startedAt: Date.now(),
            durationMs: 650,
            action: { type: 'search', roomId: target.roomId },
            cue: 'open',
            openLootRoom: target.roomId,
          });
          pushRipple(target.x, target.y - 24, false);
        }
      }
    },
    [pushFloat, pushRipple, runServerAction, syncPoseToServer],
  );

  // Klavye kontrolleri (WASD / Oklar, Shift, C, E, Space, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current[k] = true;

      if (k === 'c') {
        const p = playerRef.current;
        if (!p.hidden) {
          p.crouching = !p.crouching;
          syncPoseToServer('none', true);
        }
      } else if (k === 'e') {
        const p = playerRef.current;
        const near = findNearestInteractable(p.x, p.y, p.hidden, roomMapRef.current);
        if (near) triggerInteractable(near);
      } else if (k === ' ') {
        void triggerStrike();
      } else if (k === 'escape') {
        setOpenLootRoomId(null);
        setProgress(null);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [syncPoseToServer, triggerInteractable, triggerStrike]);

  // 60 FPS Ana Oyun Döngüsü (Hareket + Merdiven + Devriye NPC + İlerleme Çubuğu)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const nowMs = Date.now();
      const v = viewRef.current;
      const rMap = roomMapRef.current;
      const p = playerRef.current;
      const keys = keysRef.current;

      // 1) İlerleme çubuğu tamamlanma kontrolü
      const prog = progressRef.current;
      if (prog && nowMs - prog.startedAt >= prog.durationMs) {
        setProgress(null);
        progressRef.current = null;
        void runServerAction(prog.action, prog.cue).then((res) => {
          if (res.ok && prog.openLootRoom) {
            setOpenLootRoomId(prog.openLootRoom);
          }
        });
      }

      if (!v.activeEncounter) {
        const moveLeft = Boolean(keys['a'] || keys['arrowleft']);
        const moveRight = Boolean(keys['d'] || keys['arrowright']);
        const moveUp = Boolean(keys['w'] || keys['arrowup']);
        const moveDown = Boolean(keys['s'] || keys['arrowdown']);
        const holdingShift = Boolean(keys['shift']);
        const manualMove = moveLeft || moveRight || moveUp || moveDown;

        // Manuel tuşa basılırsa tıklama rotası & ilerleme çubuğu anında iptal olur
        if (manualMove) {
          p.route = [];
          p.pendingArriveAction = null;
          if (progressRef.current) setProgress(null);
          if (p.hidden) {
            p.hidden = false;
            p.crouching = false;
          }
        }

        let vx = 0;
        let vy = 0;
        let climbing = false;
        let sprinting = false;

        if (manualMove) {
          const fl = floorFromY(p.y);
          // Dikey merdiven / el merdiveni tırmanışı
          if (moveUp || moveDown) {
            const conn = RAID_CONNECTORS.find(
              (c) =>
                Math.abs(p.x - c.x) <= 36 &&
                ((moveUp && (c.fromFloor === fl || c.toFloor === fl) && Math.max(c.fromFloor, c.toFloor) > fl) ||
                  (moveDown && (c.fromFloor === fl || c.toFloor === fl) && Math.min(c.fromFloor, c.toFloor) < fl)),
            );
            if (conn) {
              const targetRoomId = moveUp
                ? conn.toFloor > conn.fromFloor
                  ? conn.toRoom
                  : conn.fromRoom
                : conn.toFloor < conn.fromFloor
                  ? conn.toRoom
                  : conn.fromRoom;
              const targetRv = rMap[targetRoomId];
              if (!targetRv || targetRv.obstacleCleared) {
                // Merdiven eksenine yumuşak hizala
                p.x += (conn.x - p.x) * Math.min(1, dt * 14);
                vy = (moveUp ? -1 : 1) * CLIMB_SPEED;
                climbing = true;
              }
            }
          }

          if (!climbing) {
            // Merdivende yarı yolda kaldıysa en yakın kata otur
            const snappedY = FLOOR_Y[floorFromY(p.y)];
            if (Math.abs(p.y - snappedY) > 2) {
              p.y += Math.sign(snappedY - p.y) * Math.min(Math.abs(snappedY - p.y), CLIMB_SPEED * dt);
              climbing = true;
            } else {
              p.y = snappedY;
              const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
              if (dir !== 0) {
                sprinting = holdingShift && !p.crouching;
                const spd = p.crouching ? CROUCH_SPEED : sprinting ? RUN_SPEED : WALK_SPEED;
                vx = dir * spd;
                p.facingLeft = dir < 0;
              }
            }
          }
        } else if (p.route.length > 0 && !progressRef.current) {
          // Fareyle tıklanan hedefe pürüzsüz rota takibi
          const target = p.route[0]!;
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 6) {
            p.x = target.x;
            p.y = target.y;
            p.route.shift();
            if (p.route.length === 0 && p.pendingArriveAction) {
              const fn = p.pendingArriveAction;
              p.pendingArriveAction = null;
              fn();
            }
          } else if (Math.abs(dy) > Math.abs(dx)) {
            climbing = true;
            vy = Math.sign(dy) * CLIMB_SPEED;
            p.x += (target.x - p.x) * Math.min(1, dt * 12);
          } else {
            sprinting = p.routeSprint && !p.crouching;
            const spd = p.crouching ? CROUCH_SPEED : sprinting ? RUN_SPEED : WALK_SPEED;
            vx = Math.sign(dx) * spd;
            p.facingLeft = dx < 0;
          }
        }

        // Pozisyon uygula + duvar/kilitli kapı çarpışması
        if (vx !== 0) {
          const fl = floorFromY(p.y);
          const nextX = clampRaidX(p.x, p.x + vx * dt, fl, rMap);
          if (Math.abs(nextX - p.x) < 0.2 && p.route.length > 0) {
            // Kapalı kapıya çarpıldı → tıklama rotasını durdur
            p.route = [];
            p.pendingArriveAction = null;
          }
          p.x = nextX;
        }
        if (vy !== 0) {
          const nextY = p.y + vy * dt;
          // Merdiven sınırları
          if (Math.abs(p.x - 240) < 42) {
            p.y = Math.max(FLOOR_Y[1], Math.min(FLOOR_Y[0], nextY));
          } else if (Math.abs(p.x - 835) < 42) {
            p.y = Math.max(FLOOR_Y[0], Math.min(FLOOR_Y[-1], nextY));
          }
        }

        // Hareket duruşu
        const moving = Math.abs(vx) > 2 || Math.abs(vy) > 2;
        if (p.hidden) {
          p.posture = 'hidden';
        } else if (climbing) {
          p.posture = 'climb';
        } else if (moving) {
          p.posture = sprinting ? 'run' : p.crouching ? 'crouch' : 'walk';
        } else if (progressRef.current) {
          p.posture = 'loot';
        } else if (nowMs - p.lastAttackAt < 340) {
          p.posture = 'attack';
        } else {
          p.posture = p.crouching ? 'crouch' : 'idle';
        }

        // Koşarken veya yürürken ses halkası & adım sesi
        if (moving) {
          const rippleInterval = sprinting ? 420 : p.crouching ? 2400 : 1200;
          if (nowMs - p.lastStepRippleAt > rippleInterval && !p.crouching) {
            p.lastStepRippleAt = nowMs;
            pushRipple(p.x, p.y - 10, sprinting);
            if (nowMs - p.lastMoveSoundAt > (sprinting ? 300 : 520)) {
              p.lastMoveSoundAt = nowMs;
              play('step');
            }
            syncPoseToServer(sprinting ? 'loud' : 'soft', false);
          } else {
            syncPoseToServer('none', false);
          }
        } else if (roomAtPosition(p.x, p.y) !== p.lastSyncedRoom) {
          syncPoseToServer('none', true);
        }

        // 2) Yerel NPC devriye ve görüş konisi algısı
        let npcChanged = false;
        const playerRoomId = roomAtPosition(p.x, p.y);
        for (const [rId, rt] of Object.entries(npcsRef.current)) {
          const rv = rMap[rId];
          const g = ROOM_GEOM[rId];
          if (!rv?.npc || rv.npc.defeated || !g) continue;

          const sameFloor = floorFromY(p.y) === g.floor;
          const sameRoom = playerRoomId === rId;
          const distX = p.x - rt.x;
          const absDist = Math.abs(distX);

          // Görüş konisi: gizliysen göremez; çömeldiysen kısa mesafe; koşuyorsan arkadan bile duyar!
          const lookingAtPlayer = (distX < 0 && rt.facingLeft) || (distX > 0 && !rt.facingLeft);
          const sightRange = p.hidden ? 0 : p.crouching ? 92 : 210;
          const heardSprint = sameFloor && sameRoom && sprinting && absDist < 280;
          const spotted = sameFloor && sameRoom && !p.hidden && ((lookingAtPlayer && absDist < sightRange) || heardSprint);

          if (spotted && rv.npc.hostile) {
            rt.alerted = true;
            rt.facingLeft = distX < 0;
            if (absDist > 58) {
              rt.x += Math.sign(distX) * 96 * dt;
            } else if (nowMs - rt.lastAttackAt > 1400) {
              rt.lastAttackAt = nowMs;
              setShakeMs(200);
              pushFloat(p.x, p.y - 84, 'VURULDUN!', 'bad');
              void runServerAction({ type: 'npcHitPlayer', roomId: rId, damage: 11 }, 'bang');
            }
          } else {
            rt.alerted = false;
            const patrolSpd = rv.npc.hostile ? 48 : 22;
            const minP = g.x1 + 58;
            const maxP = g.x2 - 58;
            rt.x += (rt.facingLeft ? -1 : 1) * patrolSpd * dt;
            if (rt.x <= minP) {
              rt.x = minP;
              rt.facingLeft = false;
            } else if (rt.x >= maxP) {
              rt.x = maxP;
              rt.facingLeft = true;
            }
          }
          npcChanged = true;
        }
        if (npcChanged) setRenderNpcs({ ...npcsRef.current });

        setRenderPos({
          x: p.x,
          y: p.y,
          facingLeft: p.facingLeft,
          crouching: p.crouching,
          hidden: p.hidden,
          posture: p.posture,
          roomId: playerRoomId,
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [pushFloat, pushRipple, runServerAction, syncPoseToServer]);

  // Bina zeminine tıklayarak yürüme (tek tık yürü, çift tık koş)
  const onStageClick = (e: React.MouseEvent<HTMLElement>, sprint = false) => {
    if (view.activeEncounter) return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const worldX = ((e.clientX - rect.left) / rect.width) * RAID_W;
    const worldY = ((e.clientY - rect.top) / rect.height) * RAID_H;

    const p = playerRef.current;
    if (p.hidden) {
      p.hidden = false;
      p.crouching = false;
    }
    setProgress(null);
    p.route = computeRaidRoute({ x: p.x, y: p.y }, { x: worldX, y: worldY }, roomMap);
    p.routeSprint = sprint;
    p.pendingArriveAction = null;
    setClickMarker({ x: worldX, y: FLOOR_Y[floorFromY(worldY)], run: sprint, at: Date.now() });
  };

  // Bir nesneye tıklayınca yanına yürüyüp otomatik etkileşime gir
  const walkAndInteract = (target: RaidInteractable, e: React.MouseEvent) => {
    e.stopPropagation();
    if (view.activeEncounter) return;
    const p = playerRef.current;
    const sameFloor = floorFromY(p.y) === floorFromY(target.y);
    if (sameFloor && Math.abs(p.x - target.x) <= 68) {
      triggerInteractable(target);
      return;
    }
    if (p.hidden) {
      p.hidden = false;
      p.crouching = false;
    }
    setProgress(null);
    const approachX =
      target.kind === 'door' && target.blocked
        ? p.x < target.x
          ? target.x - 36
          : target.x + 36
        : target.x;
    p.route = computeRaidRoute({ x: p.x, y: p.y }, { x: approachX, y: target.y }, roomMap);
    p.routeSprint = e.detail >= 2;
    p.pendingArriveAction = () => triggerInteractable(target);
  };

  const me = view.me;
  const currentRoom = roomMap[renderPos.roomId] ?? view.rooms[0]!;
  const lootRoom = openLootRoomId ? roomMap[openLootRoomId] : null;
  const usedSlots = bagCount(me.backpack);
  const slotPct = Math.min(100, Math.round((usedSlots / Math.max(1, me.maxSlots)) * 100));
  const timePct = Math.min(100, Math.round((me.minutesElapsed / SCAVENGE_MAX_MINUTES) * 100));
  const nearDawn = me.minutesElapsed >= SCAVENGE_MAX_MINUTES - 90;
  const enc = view.activeEncounter;
  const encSecondsLeft = enc ? Math.max(0, Math.ceil((enc.deadlineAt - now) / 1000)) : 0;

  const nearestInteractable = useMemo(
    () => findNearestInteractable(renderPos.x, renderPos.y, renderPos.hidden, roomMap),
    [renderPos.x, renderPos.y, renderPos.hidden, roomMap],
  );

  const playerFigChar = useMemo(
    () => fakeCharForFigure(me.archetype, me.charName, me.weapon, me.health),
    [me.archetype, me.charName, me.weapon, me.health],
  );

  const containerEntries =
    lootRoom?.searched && lootRoom.stock
      ? (Object.entries(lootRoom.stock) as [ItemId, number][]).filter(([, q]) => q > 0)
      : [];
  const bagEntries = (Object.entries(me.backpack) as [ItemId, number][]).filter(([, q]) => q > 0);

  const runDirectAction = async (action: ScavengeAction, cue?: Parameters<typeof play>[0]) => {
    if (busy) return;
    setBusy(true);
    try {
      await runServerAction(action, cue);
    } finally {
      setBusy(false);
    }
  };

  const progressPct = progress
    ? Math.min(100, Math.round(((now - progress.startedAt) / progress.durationMs) * 100))
    : 0;

  return (
    <div
      className="modal-backdrop scav-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Canlı Gece Yağması: ${view.locationName}`}
    >
      <div className={`scav-shell raid-2d-shell ${shakeMs > 0 ? 'is-shaking' : ''}`}>
        {/* Üst Minimalist Oyun HUD Şeridi */}
        <header className="scav-header">
          <div className="scav-title-group">
            <img
              src={ARCHETYPE_PORTRAITS[me.archetype]}
              alt={me.charName}
              className="scav-avatar"
              referrerPolicy="no-referrer"
            />
            <div>
              <h2>{view.locationName}</h2>
              <p className="scav-meta">
                <span>{me.charName}</span>
                <span aria-hidden="true">·</span>
                <span>{WEAPON_LABEL(me.weapon)}</span>
                <span aria-hidden="true">·</span>
                <span>{TOOL_LABEL[me.tool] ?? me.tool}</span>
                <span aria-hidden="true">·</span>
                <span className={me.health < 45 ? 'text-danger' : ''}>Can {me.health}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Çanta {usedSlots}/{me.maxSlots}</span>
                {renderPos.hidden && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="raid-stealth-tag">Gölgede Gizli</span>
                  </>
                )}
                {!renderPos.hidden && renderPos.crouching && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="raid-stealth-tag">Sessiz Çömelme</span>
                  </>
                )}
                {view.othersPresent && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="scav-rival-sense">Binada başka ayak sesleri var</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="scav-clock-box">
            <div className="scav-clock-row">
              <strong className={`mono tabular-nums ${nearDawn ? 'text-danger' : ''}`}>
                {formatNightClock(me.minutesElapsed)}
              </strong>
              <span className="muted small">Şafak 05:00</span>
            </div>
            <div className="scav-bar-track" aria-hidden="true">
              <div className={`scav-bar-fill ${nearDawn ? 'is-danger' : ''}`} style={{ width: `${timePct}%` }} />
            </div>
          </div>

          <div className="scav-head-actions">
            <button
              type="button"
              className="small"
              disabled={busy || Boolean(enc)}
              onClick={() => void triggerStrike()}
              title="Yakındaki düşmana anlık saldır (Space)"
            >
              Saldır [Space]
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || Boolean(enc)}
              onClick={() => void runDirectAction({ type: 'extract' }, 'confirm')}
            >
              Sığınağa Dön ({usedSlots}/{me.maxSlots})
            </button>
            {onClose && !enc && (
              <button type="button" className="small" onClick={onClose}>
                Küçült
              </button>
            )}
          </div>
        </header>

        {view.lastEncounterResult && !enc && (
          <div className={`scav-result-banner ${view.lastEncounterResult.won ? 'is-good' : view.lastEncounterResult.lost ? 'is-bad' : ''}`}>
            <strong>Karşılaşma Sonucu:</strong> {view.lastEncounterResult.summary}
          </div>
        )}

        {/* 60 FPS 2D ÇOK KATLI YAN KESİT BİNA SAHNESİ */}
        <section
          ref={stageRef}
          className="raid-cutaway-stage"
          onClick={(e) => onStageClick(e, false)}
          onDoubleClick={(e) => onStageClick(e, true)}
          aria-label="Çok katlı 2D gece yağması bina kesiti"
        >
          {/* Mimari Katlar, Duvarlar, Merdivenler ve Sis Perdesi (SVG) */}
          <svg className="raid-arch-svg" viewBox={`0 0 ${RAID_W} ${RAID_H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <radialGradient id="playerLantern" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(232, 168, 96, 0.24)" />
                <stop offset="55%" stopColor="rgba(210, 140, 74, 0.08)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
            </defs>
            <RaidBackdrop locationId={view.locationId} />

            {/* Oyuncunun dinamik fener / görüş halkası */}
            <circle
              cx={renderPos.x}
              cy={renderPos.y - 45}
              r={renderPos.hidden ? 90 : 215}
              fill="url(#playerLantern)"
            />

            {/* Devriye gezen düşman NPC'lerin görüş konileri */}
            {Object.values(renderNpcs).map((npcRt) => {
              const rv = roomMap[npcRt.roomId];
              if (!rv?.npc || rv.npc.defeated || !rv.npc.hostile) return null;
              const dir = npcRt.facingLeft ? -1 : 1;
              const len = 195;
              const x1 = npcRt.x;
              const y1 = npcRt.y - 52;
              const x2 = x1 + dir * len;
              return (
                <polygon
                  key={`cone-${npcRt.roomId}`}
                  points={`${x1},${y1} ${x2},${y1 - 46} ${x2},${y1 + 52}`}
                  fill={npcRt.alerted ? 'rgba(208, 76, 62, 0.24)' : 'rgba(218, 152, 74, 0.14)'}
                />
              );
            })}

            {/* Ziyaret edilmemiş / dinlenmemiş odalar için savaş sisi karartması */}
            {view.rooms.map((r) => {
              const g = ROOM_GEOM[r.id];
              if (!g) return null;
              const isHere = renderPos.roomId === r.id;
              const clear = isHere || r.visited || r.listened;
              if (clear) return null;
              return (
                <rect
                  key={`fog-${r.id}`}
                  x={g.x1}
                  y={g.yCeil}
                  width={g.x2 - g.x1}
                  height={g.yFloor - g.yCeil}
                  fill="rgba(7, 7, 9, 0.55)"
                />
              );
            })}
          </svg>

          {/* Oda İsimleri ve Mimari Etkileşim Nesneleri */}
          {view.rooms.map((r) => {
            const g = ROOM_GEOM[r.id];
            if (!g) return null;
            const stockCount = r.stock ? bagCount(r.stock) : 0;
            const visible = renderPos.roomId === r.id || r.visited || r.listened;
            return (
              <div key={`meta-${r.id}`}>
                <div
                  className="raid-room-label"
                  style={{
                    left: `${((g.x1 + 14) / RAID_W) * 100}%`,
                    top: `${((g.yCeil + 8) / RAID_H) * 100}%`,
                  }}
                >
                  <span>{r.name}</span>
                  {!r.obstacleCleared && (
                    <em className="text-warn"> · {r.obstacle === 'locked' ? 'Kilitli' : 'Moloz'}</em>
                  )}
                </div>

                {/* Ganimet Dolabı / Yığın */}
                {visible && r.obstacleCleared && (
                  <button
                    type="button"
                    className={`raid-prop-btn is-container is-sprite ${r.searched ? 'is-searched' : ''}`}
                    style={{
                      left: `${(g.containerX / RAID_W) * 100}%`,
                      top: `${(g.yFloor / RAID_H) * 100}%`,
                    }}
                    onClick={(e) =>
                      walkAndInteract(
                        {
                          kind: 'container',
                          roomId: r.id,
                          x: g.containerX,
                          y: g.yFloor,
                          searched: r.searched,
                          label: r.containerName,
                        },
                        e,
                      )
                    }
                    title={`${r.containerName} — Tıkla veya [E]`}
                  >
                    <ContainerSprite
                      roomId={r.id}
                      searched={r.searched}
                      searching={progress?.openLootRoom === r.id}
                    />
                    <span className="raid-prop-caption">
                      {r.searched ? (stockCount > 0 ? `${stockCount} parça kaldı` : 'Boş') : r.containerName}
                    </span>
                  </button>
                )}

                {/* Açılan dolabın üstünde ganimet balonu: ne bulunduğu sahnede, tek tıkla çantaya */}
                {openLootRoomId === r.id && r.searched && r.stock && stockCount > 0 && renderPos.roomId === r.id && !enc && (
                  <div
                    className="raid-loot-pop"
                    style={{
                      left: `${(g.containerX / RAID_W) * 100}%`,
                      top: `${((g.yFloor - 124) / RAID_H) * 100}%`,
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="raid-loot-pop-head">
                      {r.containerName} · çanta {usedSlots}/{me.maxSlots}
                    </span>
                    <div className="raid-loot-pop-items">
                      {(Object.entries(r.stock) as [ItemId, number][])
                        .filter(([, q]) => q > 0)
                        .map(([item, q]) => {
                          const full = usedSlots >= me.maxSlots;
                          return (
                            <button
                              key={item}
                              type="button"
                              className="raid-loot-tile"
                              disabled={busy || full}
                              title={full ? 'Çanta dolu: önce bir şey bırak' : `${ITEMS[item].name} al`}
                              onClick={() => {
                                pushFloat(g.containerX, g.yFloor - 70, `+1 ${ITEMS[item].name}`, 'good');
                                void runDirectAction({ type: 'take', roomId: r.id, item, qty: 1 }, 'tick');
                              }}
                            >
                              {ITEM_IMAGES[item] && <img src={ITEM_IMAGES[item]} alt="" />}
                              <span>{ITEMS[item].name}</span>
                              {q > 1 && <em>×{q}</em>}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Gölge Saklanma Nişi */}
                {g.alcoveX != null && visible && r.obstacleCleared && (
                  <button
                    type="button"
                    className={`raid-prop-btn is-alcove ${renderPos.hidden && renderPos.roomId === r.id ? 'is-active' : ''}`}
                    style={{
                      left: `${(g.alcoveX / RAID_W) * 100}%`,
                      top: `${((g.yFloor - 44) / RAID_H) * 100}%`,
                    }}
                    onClick={(e) =>
                      walkAndInteract(
                        {
                          kind: 'alcove',
                          roomId: r.id,
                          x: g.alcoveX!,
                          y: g.yFloor,
                          label: 'Gölgeye Saklan',
                        },
                        e,
                      )
                    }
                    title="Gölge nişine saklan (E)"
                  >
                    <span className="raid-alcove-arch" aria-hidden="true" />
                    <span className="raid-prop-caption">Gölge</span>
                  </button>
                )}

                {/* Kapı arkası sisli ses halkası (NPC veya rakip oyuncu) */}
                {r.soundRipple && renderPos.roomId !== r.id && (
                  <div
                    className={`raid-wall-ripple ${r.soundRipple.intensity === 'loud' ? 'is-loud' : ''}`}
                    style={{
                      left: `${(((g.x1 + g.x2) / 2) / RAID_W) * 100}%`,
                      top: `${((g.yFloor - 50) / RAID_H) * 100}%`,
                    }}
                  >
                    <span className="raid-ripple-circle" />
                    <span className="raid-ripple-circle c2" />
                    <em>{r.soundRipple.hint}</em>
                  </div>
                )}
              </div>
            );
          })}

          {/* Fiziksel Kapılar (Gözetleme / Kilit Açma) */}
          {RAID_DOORS.map((d) => {
            const rv = roomMap[d.roomId];
            if (!rv) return null;
            const blocked = !rv.obstacleCleared;
            return (
              <button
                key={d.id}
                type="button"
                className={`raid-door-node is-sprite ${blocked ? 'is-blocked' : 'is-open'} ${d.isHatch ? 'is-hatch' : ''}`}
                style={{
                  left: `${(d.x / RAID_W) * 100}%`,
                  top: `${((FLOOR_Y[d.floor] - (d.isHatch ? 4 : 0)) / RAID_H) * 100}%`,
                }}
                onClick={(e) =>
                  walkAndInteract(
                    {
                      kind: 'door',
                      door: d,
                      x: d.x,
                      y: FLOOR_Y[d.floor],
                      blocked,
                      obstacle: rv.obstacle,
                      label: rv.name,
                    },
                    e,
                  )
                }
                title={blocked ? `${rv.name}: Açmak için tıkla veya [E]` : `${rv.name} kapısını dinle [E]`}
              >
                <DoorSprite blocked={blocked} obstacle={rv.obstacle} hatch={d.isHatch} />
                <span className="raid-door-caption">
                  {blocked ? (rv.obstacle === 'locked' ? '🔒 Kilidi aç' : 'Molozu kaldır') : '👂 Dinle'}
                </span>
              </button>
            );
          })}

          {/* Sokak Çıkış Bölgesi */}
          <button
            type="button"
            className="raid-exit-zone"
            style={{
              left: `${(92 / RAID_W) * 100}%`,
              top: `${((FLOOR_Y[0] - 46) / RAID_H) * 100}%`,
            }}
            onClick={(e) =>
              walkAndInteract({ kind: 'exit', x: 102, y: FLOOR_Y[0], label: 'Sığınağa Dön' }, e)
            }
          >
            <strong>← ÇIKIŞ</strong>
            <span>Sığınağa Dön</span>
          </button>

          {/* Tıklama Hedef İşareti */}
          {clickMarker && now - clickMarker.at < 750 && (
            <span
              className={`raid-click-marker ${clickMarker.run ? 'is-run' : ''}`}
              style={{
                left: `${(clickMarker.x / RAID_W) * 100}%`,
                top: `${(clickMarker.y / RAID_H) * 100}%`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Canlı Akustik Ses Halkaları (Koşma / Darbe) */}
          {ripples.map((rp) => (
            <span
              key={rp.id}
              className={`raid-step-ripple ${rp.loud ? 'is-loud' : ''}`}
              style={{
                left: `${(rp.x / RAID_W) * 100}%`,
                top: `${(rp.y / RAID_H) * 100}%`,
              }}
              aria-hidden="true"
            />
          ))}

          {/* Devriye Gezen Yerel NPC'ler */}
          {Object.values(renderNpcs).map((npcRt) => {
            const rv = roomMap[npcRt.roomId];
            if (!rv?.npc || rv.npc.defeated) return null;
            const visible = renderPos.roomId === npcRt.roomId || rv.listened;
            if (!visible) return null;
            const npcChar = fakeCharForFigure(
              rv.npc.hostile ? 'veteran' : 'retiree',
              rv.npc.name,
              rv.npc.hostile ? 'pistol' : 'none',
              Math.round((rv.npc.hp / Math.max(1, rv.npc.maxHp)) * 100),
            );
            return (
              <button
                key={`npc-${npcRt.roomId}`}
                type="button"
                className={`raid-actor-node is-npc ${npcRt.facingLeft ? 'facing-left' : ''} ${npcRt.alerted ? 'is-alerted' : ''}`}
                style={{
                  left: `${(npcRt.x / RAID_W) * 100}%`,
                  top: `${(npcRt.y / RAID_H) * 100}%`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  void triggerStrike();
                }}
                title={`${rv.npc.name} (${rv.npc.hp}/${rv.npc.maxHp} Can) — Saldırmak için tıkla veya [Space]`}
              >
                {npcRt.alerted && <span className="raid-alert-mark">!</span>}
                <div className="raid-npc-hp">
                  <i style={{ width: `${Math.round((rv.npc.hp / Math.max(1, rv.npc.maxHp)) * 100)}%` }} />
                </div>
                <div className="raid-fig-scale">
                  <SurvivorActorFigure
                    character={npcChar}
                    pose={npcRt.alerted ? 'guard' : 'walk'}
                    gait="normal"
                    winter={false}
                    indoorCalm={!rv.npc.hostile}
                  />
                </div>
                <span className="raid-actor-tag">{rv.npc.name}</span>
              </button>
            );
          })}

          {/* Aynı Binadaki Diğer Gerçek Oyuncular ve Bot Keşifçiler */}
          {(view.otherActors ?? []).map((other) => {
            const fallback = roomCenter(other.roomId);
            const ox = other.posX ?? fallback.x;
            const oy = other.posY ?? fallback.y;
            if (!other.visible) {
              if (!other.loudNoise) return null;
              return (
                <div
                  key={`other-noise-${other.playerId}`}
                  className="raid-wall-ripple is-loud"
                  style={{
                    left: `${(ox / RAID_W) * 100}%`,
                    top: `${((oy - 36) / RAID_H) * 100}%`,
                  }}
                >
                  <span className="raid-ripple-circle" />
                  <span className="raid-ripple-circle c2" />
                  <em>Rakip ayak sesleri!</em>
                </div>
              );
            }

            const rivalChar = fakeCharForFigure(other.archetype, other.charName, other.weapon, 90);
            return (
              <div
                key={`other-${other.playerId}`}
                className={`raid-actor-node is-rival ${other.facingLeft ? 'facing-left' : ''}`}
                style={{
                  left: `${(ox / RAID_W) * 100}%`,
                  top: `${(oy / RAID_H) * 100}%`,
                }}
              >
                <div className="raid-fig-scale">
                  <SurvivorActorFigure
                    character={rivalChar}
                    pose={
                      other.posture === 'run'
                        ? 'run'
                        : other.posture === 'crouch'
                          ? 'sneak'
                          : other.posture === 'walk'
                            ? 'walk'
                            : other.posture === 'loot'
                              ? 'search'
                              : 'guard'
                    }
                    gait="normal"
                    winter={false}
                    indoorCalm={false}
                  />
                </div>
                <span className="raid-actor-tag is-rival-tag">
                  {other.playerName} · {other.charName}
                </span>
              </div>
            );
          })}

          {/* OYUNCU KARAKTERİ (60 FPS Akıcı Kontrol) */}
          <div
            className={`raid-actor-node is-player ${renderPos.facingLeft ? 'facing-left' : ''} posture-${renderPos.posture} ${renderPos.hidden ? 'is-hidden' : ''} ${renderPos.crouching ? 'is-crouching' : ''}`}
            style={{
              left: `${(renderPos.x / RAID_W) * 100}%`,
              top: `${(renderPos.y / RAID_H) * 100}%`,
            }}
          >
            {/* Aktif Eylem İlerleme Çubuğu (Kilit Açma / Arama / Dinleme) */}
            {progress && (
              <div className="raid-progress-pill">
                <span>{progress.label}</span>
                <div className="raid-progress-track">
                  <i style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            {/* Yakındaki Nesne İçin [E] Etkileşim İpucu */}
            {!progress && nearestInteractable && !enc && (
              <button
                type="button"
                className="raid-interact-prompt"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerInteractable(nearestInteractable);
                }}
              >
                <kbd>E</kbd>
                <span>{nearestInteractable.label}</span>
              </button>
            )}

            <div className="raid-fig-scale">
              <SurvivorActorFigure
                character={playerFigChar}
                pose={playerPose(renderPos, progress?.action ?? null)}
                gait={me.health < 45 ? 'limp' : 'normal'}
                winter={false}
                indoorCalm={false}
              />
            </div>
          </div>

          {/* Karanlık: yalnızca el fenerinin baktığı yer aydınlık */}
          <div
            className={`raid-darkness ${renderPos.hidden ? 'is-hidden' : ''}`}
            style={
              {
                '--lx': `${((renderPos.x + (renderPos.facingLeft ? -55 : 55)) / RAID_W) * 100}%`,
                '--ly': `${((renderPos.y - 62) / RAID_H) * 100}%`,
              } as CSSProperties
            }
            aria-hidden="true"
          />

          {/* Anlık Çatışma Flaş ve Hasar Sayıları */}
          {attackFlash && now - attackFlash.at < 240 && (
            <span
              className="raid-attack-flash"
              style={{
                left: `${(attackFlash.x / RAID_W) * 100}%`,
                top: `${(attackFlash.y / RAID_H) * 100}%`,
              }}
              aria-hidden="true"
            />
          )}

          {floats.map((fl) => (
            <span
              key={fl.id}
              className={`raid-float-text is-${fl.tone}`}
              style={{
                left: `${(fl.x / RAID_W) * 100}%`,
                top: `${(fl.y / RAID_H) * 100}%`,
              }}
            >
              {fl.text}
            </span>
          ))}

          {/* Canlı Çok Oyunculu Karşılaşma Paneli */}
          {enc && (
            <div className="scav-encounter-overlay" role="alertdialog" aria-label="Gece Karşılaşması" onClick={(e) => e.stopPropagation()}>
              <div className="scav-encounter-card">
                <div className="scav-enc-top">
                  <div>
                    <span className="scav-enc-kicker">Aynı Odada Karşılaşma · {enc.roomName}</span>
                    <h3>{enc.rival.playerName} ekibinden {enc.rival.charName} ile yüz yüzesin</h3>
                  </div>
                  <div className="scav-enc-timer mono tabular-nums">
                    {encSecondsLeft} sn
                  </div>
                </div>

                <div className="scav-enc-versus">
                  <div className="scav-enc-side">
                    <img src={ARCHETYPE_PORTRAITS[me.archetype]} alt={me.charName} referrerPolicy="no-referrer" />
                    <div>
                      <strong>{me.charName} (Sen)</strong>
                      <div className="muted small">
                        {WEAPON_LABEL(me.weapon)} · Can {me.health} · Çanta {usedSlots}/{me.maxSlots}
                      </div>
                    </div>
                  </div>
                  <span className="scav-enc-vs">VS</span>
                  <div className="scav-enc-side">
                    <img src={ARCHETYPE_PORTRAITS[enc.rival.archetype]} alt={enc.rival.charName} referrerPolicy="no-referrer" />
                    <div>
                      <strong>{enc.rival.charName} ({enc.rival.playerName})</strong>
                      <div className="muted small">
                        {WEAPON_LABEL(enc.rival.weapon)} · Tahmini Çanta {enc.rival.bagCount}/{enc.rival.bagMax}
                      </div>
                    </div>
                  </div>
                </div>

                {enc.myChoice ? (
                  <p className="scav-enc-waiting">
                    Hamlen kaydedildi. Karşı tarafın kararı bekleniyor ({encSecondsLeft} sn)…
                  </p>
                ) : (
                  <div className="scav-enc-choices">
                    {(
                      [
                        {
                          tactic: 'attack' as EncounterTactic,
                          title: 'Saldır / Pusu Kur',
                          desc: 'Silahla çatış; kazanırsan rakibin çantasından en değerli 3 eşyayı kaparsın.',
                          cue: 'shots' as const,
                          tone: 'danger',
                        },
                        {
                          tactic: 'holdup' as EncounterTactic,
                          title: 'Silah Doğrult · Eşya İste',
                          desc: 'Kan dökmeden 2 parça eşya bırakmasını zorla; direnirse çatışma çıkar.',
                          cue: 'bang' as const,
                          tone: 'warn',
                        },
                        {
                          tactic: 'retreat' as EncounterTactic,
                          title: 'Gölgelere Çekil',
                          desc: 'Mevcut çantanı koruyup karanlıkta yan odaya sıyrılmaya çalış.',
                          cue: 'step' as const,
                          tone: 'neutral',
                        },
                        {
                          tactic: 'share' as EncounterTactic,
                          title: 'Silah İndir · Odayı Paylaş',
                          desc: 'İkiniz de kabul ederseniz çatışmadan paylaşırsınız; ihanet olursa pusu yersin.',
                          cue: 'console' as const,
                          tone: 'calm',
                        },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.tactic}
                        type="button"
                        className={`scav-tactic-btn is-${opt.tone}`}
                        disabled={busy}
                        onClick={() =>
                          void runDirectAction(
                            { type: 'encounterChoice', encounterId: enc.id, tactic: opt.tactic },
                            opt.cue,
                          )
                        }
                      >
                        <strong>{opt.title}</strong>
                        <span>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Kontroller İpucu Şeridi */}
        <div className="raid-controls-strip">
          <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / Tıkla: Yürü &amp; Merdiven</span>
          <span><kbd>Shift</kbd> / Çift Tık: Koş (Sesli)</span>
          <span><kbd>C</kbd>: Çömel (Sessiz)</span>
          <span><kbd>E</kbd>: Ara / Kilit Aç / Saklan</span>
          <span><kbd>Space</kbd>: Anlık Saldırı &amp; Pusu</span>
        </div>

        {/* Alt Kompakt Dolap ⇄ Sırt Çantası + Canlı Gece Günlüğü */}
        <section className="scav-bottom-grid">
          <div className="scav-panel">
            <div className="scav-panel-head">
              <h3>{(lootRoom ?? currentRoom).name} · {(lootRoom ?? currentRoom).containerName}</h3>
              <span className="muted small tabular-nums">
                {(lootRoom ?? currentRoom).searched
                  ? `${bagCount((lootRoom ?? currentRoom).stock ?? {})} parça kaldı`
                  : 'Aramak için dolaba yürü ve E bas'}
              </span>
            </div>
            {!(lootRoom ?? currentRoom).searched ? (
              <p className="muted small scav-empty-note">
                Odadaki dolabın yanına yürüyüp <strong>E</strong> tuşuna bas veya dolaba tıkla.
              </p>
            ) : containerEntries.length === 0 && !lootRoom ? (
              <div className="scav-empty-box">
                <p className="muted small">Bu odanın dolabı açılmaya hazır.</p>
                <button
                  type="button"
                  className="small primary"
                  onClick={() => setOpenLootRoomId(currentRoom.id)}
                >
                  Dolabı Göster
                </button>
              </div>
            ) : containerEntries.length === 0 ? (
              <p className="muted small scav-empty-note">Bu dolapta işe yarar eşya kalmamış.</p>
            ) : (
              <ul className="scav-item-list">
                {containerEntries.map(([item, qty]) => (
                  <li key={item} className="scav-item-row">
                    <div className="scav-item-info">
                      {ITEM_IMAGES[item] && (
                        <img src={ITEM_IMAGES[item]} alt={ITEMS[item].name} className="scav-item-img" referrerPolicy="no-referrer" />
                      )}
                      <div>
                        <strong>{ITEMS[item].name}</strong>
                        <span className="muted small tabular-nums"> · {qty} adet</span>
                      </div>
                    </div>
                    <div className="scav-item-btns">
                      <button
                        type="button"
                        className="small primary"
                        disabled={busy || Boolean(enc) || usedSlots >= me.maxSlots}
                        onClick={() =>
                          void runDirectAction(
                            { type: 'take', roomId: (lootRoom ?? currentRoom).id, item, qty: 1 },
                            'tick',
                          )
                        }
                      >
                        +1 Al
                      </button>
                      {qty > 1 && (
                        <button
                          type="button"
                          className="small"
                          disabled={busy || Boolean(enc) || usedSlots >= me.maxSlots}
                          onClick={() =>
                            void runDirectAction(
                              { type: 'take', roomId: (lootRoom ?? currentRoom).id, item, qty },
                              'tick',
                            )
                          }
                        >
                          Hepsi
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="scav-panel">
            <div className="scav-panel-head">
              <h3>Sırt Çantası</h3>
              <span className={`small tabular-nums ${usedSlots >= me.maxSlots ? 'text-warn' : 'muted'}`}>
                {usedSlots} / {me.maxSlots} slot
              </span>
            </div>
            <div className="scav-bar-track scav-bag-track" aria-hidden="true">
              <div className="scav-bar-fill" style={{ width: `${slotPct}%` }} />
            </div>
            {bagEntries.length === 0 ? (
              <p className="muted small scav-empty-note">Çanta boş. Odalardaki dolapları arayıp hayati eşyaları seç.</p>
            ) : (
              <ul className="scav-item-list">
                {bagEntries.map(([item, qty]) => (
                  <li key={item} className="scav-item-row">
                    <div className="scav-item-info">
                      {ITEM_IMAGES[item] && (
                        <img src={ITEM_IMAGES[item]} alt={ITEMS[item].name} className="scav-item-img" referrerPolicy="no-referrer" />
                      )}
                      <div>
                        <strong>{ITEMS[item].name}</strong>
                        <span className="muted small tabular-nums"> · {qty} slot</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="small"
                      disabled={busy || Boolean(enc)}
                      onClick={() =>
                        void runDirectAction(
                          { type: 'drop', roomId: currentRoom.id, item, qty: 1 },
                          'tick',
                        )
                      }
                    >
                      Bırak
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="scav-panel scav-log-panel">
            <div className="scav-panel-head">
              <h3>Gece Günlüğü</h3>
              <span className="muted small tabular-nums">Gürültü {me.noiseLevel}</span>
            </div>
            <ul className="scav-log-list">
              {me.log.slice(0, 6).map((entry, idx) => (
                <li key={idx} className={`scav-log-item is-${entry.tone}`}>
                  {entry.text}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
