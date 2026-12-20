// Sığınak sahnesi: figürler arka plan görselinin içinde, odanın ölçeğinde ve ışığında yaşar.
// Ayaklar zemine basar, öndeki sıralar ve direkler figürün önünde kalır, iş değişince figür
// kapılardan geçerek yürür; boştakiler arada bir oda içinde yer değiştirir.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActorPose } from '../../src/components/LivingActors';
import { getMotion } from '../../src/scene/motion';
import { phaseOf } from '../rules/content';
import type { GameState, Job, Person } from '../rules/types';
import { shelterArt } from './art';
import { Figure } from './Figure';
import { crewOf } from './parts';
import {
  ART_H,
  ART_W,
  footOf,
  lightAt,
  occludersOf,
  placeAll,
  roomsOf,
  route,
  segLength,
  type Place,
  type Room,
  type RoomId,
  type Spot,
  type Waypoint,
} from './stage';

/** Kanvas, figürün boyundan biraz yüksek (baş üstü payı): ayak kanvasın altında. */
const HEADROOM = 1.18;
/** Yürüme hızı (görsel pikseli/sn): ~1,1 m/sn. */
const WALK_PX = 70;

const POSE: Record<Job['kind'], ActorPose> = { rest: 'rest', chores: 'water', care: 'treat', comfort: 'chat', build: 'craft', repair: 'craft', craft: 'craft', scout: 'walk', spy: 'sneak' };

export function useSceneSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.clientHeight));
    ro.observe(el);
    setH(el.clientHeight);
    return () => ro.disconnect();
  }, []);
  return { ref, h };
}

export function ShelterScene({ s, focus, onPick, pose, out }: {
  s: GameState;
  focus?: string | null;
  onPick?: (id: string) => void;
  pose?: (p: Person) => { job: Job | 'guard' | 'out'; pose: ActorPose };
  out?: boolean;
}) {
  const { ref, h } = useSceneSize<HTMLDivElement>();
  const crew = crewOf(s);
  const phase = phaseOf(s.day);
  const winter = phase === 'winter';
  const variant = winter ? 'winter' : 'autumn';
  const rooms = roomsOf(variant);
  const art = shelterArt(s.day);
  // Evin ruh hâli: ortalama moral. Sahne moral düştükçe solar.
  const mood = crew.length ? crew.reduce((a, p) => a + p.morale, 0) / crew.length : 0;

  const roles = crew.map((p) => {
    const pp = pose ? pose(p) : { job: p.job, pose: POSE[p.job.kind] };
    const spot: Spot = typeof pp.job === 'string' ? pp.job : pp.job.kind;
    return { p, pose: pp.pose, spot, isOut: !!out && pp.job === 'out' };
  });
  const key = roles.map((r) => `${r.p.id}:${r.spot}`).join('|');
  const places = useMemo(() => placeAll(rooms, roles.map((r) => ({ id: r.p.id, spot: r.spot }))), [key, variant]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={`v2-scene phase-${phase} ${mood < 35 ? 'is-grim' : ''}`}
      ref={ref}
      style={{ ['--mood' as string]: mood / 100 }}
    >
      <img className="v2-scene-art" src={art} alt="Sığınak kesiti" draggable={false} />
      {h > 0 &&
        roles.map((r) => (
          <Actor
            key={r.p.id}
            person={r.p}
            pose={r.pose}
            spot={r.spot}
            target={places.get(r.p.id)!}
            rooms={rooms}
            sceneH={h}
            winter={winter}
            out={r.isOut}
            focus={focus === r.p.id}
            onPick={() => onPick?.(r.p.id)}
          />
        ))}
      {/* Önde kalanlar: sıralar ve direkler, görselin kendisinden kesilip figürlerin önüne */}
      {occludersOf(variant).map((o) => (
        <img
          key={o.id}
          className="v2-scene-art v2-scene-occ"
          src={art}
          alt=""
          aria-hidden
          draggable={false}
          style={{
            zIndex: o.base,
            clipPath: `polygon(${o.points.map(([x, y]) => `${((x / ART_W) * 100).toFixed(2)}% ${((y / ART_H) * 100).toFixed(2)}%`).join(', ')})`,
          }}
        />
      ))}
      {/* Işık ve hava figürlerin de üstünde: aynı lamba, aynı toz, aynı karanlık */}
      <div className="v2-scene-weather" aria-hidden />
      <div className="v2-scene-glow" />
      <div className="v2-scene-dust" aria-hidden />
      <div className="v2-scene-mood" aria-hidden />
    </div>
  );
}

interface Pos {
  x: number;
  y: number;
  person: number;
  b: number;
  warm: number;
  sat: number;
  dark?: Waypoint['dark'];
}

function posOf(rooms: Record<RoomId, Room>, p: Waypoint): Pos {
  const f = footOf(rooms, p);
  const l = lightAt(rooms, p);
  return { ...f, ...l, dark: p.dark };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Boştakiler arada bir oda içinde birkaç adım atar (yalnız tam harekette). */
const WANDER: Partial<Record<Spot, number>> = { rest: 1, guard: 0.6, comfort: 0.5, chores: 0.3 };

function Actor({ person, pose, spot, target, rooms, sceneH, winter, out, focus, onPick }: {
  person: Person;
  pose: ActorPose;
  spot: Spot;
  target: Place;
  rooms: Record<RoomId, Room>;
  sceneH: number;
  winter: boolean;
  out: boolean;
  focus: boolean;
  onPick: () => void;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const cur = useRef<Place>(target);
  const [moving, setMoving] = useState(false);
  const [left, setLeft] = useState(() => target.x > rooms[target.room].light.x);
  const raf = useRef(0);

  /** Konumu doğrudan DOM'a yazar (her karede React çizimi yok). */
  const paint = (p: Pos) => {
    const e = el.current;
    if (!e) return;
    const ch = Math.round(((p.person * HEADROOM * sceneH) / ART_H) / 2) * 2;
    e.style.left = `${(p.x / ART_W) * 100}%`;
    e.style.top = `${(p.y / ART_H) * 100}%`;
    e.style.zIndex = String(Math.round(p.y));
    e.style.setProperty('--ch', `${ch}px`);
    e.style.setProperty('--shadow-w', `${Math.round(ch * 0.44)}px`);
    const dim = p.dark === 'dim' ? 0.45 : 1;
    e.style.setProperty('--light', `brightness(${(p.b * dim).toFixed(3)}) sepia(${p.warm}) saturate(${p.sat})`);
    e.style.setProperty('--shadow-a', String(Math.min(0.75, 0.35 + p.b * 0.4)));
    e.style.opacity = p.dark === 'hidden' ? '0' : '1';
  };

  const walk = (path: Waypoint[], then?: () => void) => {
    cancelAnimationFrame(raf.current);
    const pts = path.map((w) => ({ w, p: posOf(rooms, w) }));
    const lens = pts.slice(1).map((q, i) => Math.max(1, segLength(rooms, pts[i]!.w, q.w)));
    const total = lens.reduce((a, b) => a + b, 0);
    if (total < 3) {
      cur.current = path[path.length - 1]!;
      paint(posOf(rooms, cur.current));
      then?.();
      return;
    }
    setMoving(true);
    const t0 = performance.now();
    const step = (now: number) => {
      let d = ((now - t0) / 1000) * WALK_PX;
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]!) {
        d -= lens[i]!;
        i++;
      }
      const k = Math.min(1, d / lens[i]!);
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const pos: Pos = {
        x: lerp(a.p.x, b.p.x, k),
        y: lerp(a.p.y, b.p.y, k),
        person: lerp(a.p.person, b.p.person, k),
        b: lerp(a.p.b, b.p.b, k),
        warm: lerp(a.p.warm, b.p.warm, k),
        sat: lerp(a.p.sat, b.p.sat, k),
        // Sütunun arkasından ya da karanlık kapı aralığından geçerken
        dark: a.w.dark ?? b.w.dark,
      };
      if (Math.abs(b.p.x - a.p.x) > 1) setLeft(b.p.x < a.p.x);
      paint(pos);
      if (i === lens.length - 1 && k >= 1) {
        cur.current = path[path.length - 1]!;
        setMoving(false);
        then?.();
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  // İlk yer: doğrudan (çizimden önce); sonraki iş değişikliklerinde kapılardan yürüyerek
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current || getMotion() === 'off') {
      first.current = false;
      cancelAnimationFrame(raf.current);
      cur.current = target;
      paint(posOf(rooms, target));
      setLeft(target.x > rooms[target.room].light.x);
      return;
    }
    walk(route(cur.current, target), () => setLeft(target.x > rooms[target.room].light.x));
    return () => cancelAnimationFrame(raf.current);
  }, [target.room, target.x, target.z, sceneH]); // eslint-disable-line react-hooks/exhaustive-deps

  // Boştayken arada bir birkaç adım: odadan çıkmadan, sonra yerine döner
  useEffect(() => {
    const w = WANDER[spot];
    if (!w || getMotion() !== 'full') return;
    let timer = 0;
    const r = rooms[target.room];
    const schedule = () => {
      timer = window.setTimeout(() => {
        const home = target;
        const dx = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 26);
        const there: Place = { room: home.room, x: Math.max(r.x1, Math.min(r.x2, home.x + dx)), z: Math.max(0.15, Math.min(0.9, home.z + (Math.random() - 0.5) * 0.3)) };
        walk([cur.current, there], () => {
          timer = window.setTimeout(() => walk([cur.current, home], () => {
            setLeft(home.x > r.light.x);
            schedule();
          }), 2500 + Math.random() * 3500);
        });
      }, (9000 + Math.random() * 9000) / w);
    };
    schedule();
    return () => {
      window.clearTimeout(timer);
    };
  }, [spot, target.room, target.x, target.z]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <button
      ref={el}
      className={`v2-actor ${left ? 'facing-left' : ''} ${moving ? 'is-moving' : ''} ${focus ? 'is-focus' : ''}`}
      onClick={onPick}
      aria-label={person.name}
    >
      <span className="v2-actor-shadow" aria-hidden />
      <Figure person={person} pose={moving ? 'walk' : pose} winter={winter} out={out} />
      <span className="v2-actor-tag">{person.name.split(' ')[0]}</span>
    </button>
  );
}
