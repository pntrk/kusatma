// Gece filmi: yağmaya çıkan her kişinin gecesi, sinema tadında kısa bir sahne olarak oynar.
// Veri gece kaydından gelir (kim, hangi bina, ne buldu, ne yaşadı); oyun sonucu değişmez, yalnız anlatılır.
import {
  ITEMS,
  LOCATIONS,
  type Character,
  type GameState,
  type ItemId,
  type LocationId,
  type NightEncounterKind,
} from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ITEM_IMAGES } from '../art';
import { FLOOR_Y, RAID_H, RAID_W } from '../scene/raidWorld';
import { play } from '../sound';
import type { ActorPose } from './LivingActors';
import { RaidBackdrop } from './RaidBackdrop';
import { SurvivorActorFigure } from './SurvivorFigure';

export interface FilmShot {
  char: Character;
  locationId: LocationId;
  items: [ItemId, number][];
  encounter: NightEncounterKind | null;
  hurt: boolean;
  /** Başlık saati (gece ilerledikçe sonraki kişi daha geç girer). */
  clock: string;
}

/** Gece kaydından film sahneleri: yalnız arama/devriye ile bir binaya giren kişiler (en çok 3). */
export function filmShots(before: GameState, after: GameState): FilmShot[] {
  const log = after.nightLog;
  if (!log?.scoutLoot) return [];
  const clocks = ['23:40', '01:15', '02:50'];
  return log.scoutLoot
    .filter((l) => l.mission === 'search' || l.mission === 'patrol')
    .slice(0, 3)
    .map((l, i) => {
      const now = after.characters.find((c) => c.id === l.charId);
      const was = before.characters.find((c) => c.id === l.charId);
      const char = now ?? was;
      if (!char) return null;
      const enc = log.encounters.find((e) => e.charId === l.charId)?.kind ?? null;
      const hurt = !!now && !!was && (now.wound > was.wound || now.health < was.health - 8 || now.status !== 'active');
      return {
        char,
        locationId: l.locationId,
        items: (Object.entries(l.items) as [ItemId, number][]).filter(([, q]) => q > 0).slice(0, 6),
        encounter: enc,
        hurt,
        clock: clocks[i]!,
      };
    })
    .filter((x): x is FilmShot => !!x);
}

const SHOT_MS = 9000;
const ENTRY_X = 102;
const TARGET_X = 1000;
const FLOOR = FLOOR_Y[0];

const ENCOUNTER_LINE: Record<NightEncounterKind, string> = {
  won: 'Karanlıkta biri vardı. Boğuşma kısa sürdü; o ayakta kaldı.',
  lost: 'Pusuya düştü. Yükünün bir kısmını bırakıp kaçmak zorunda kaldı.',
  escaped: 'Ayak sesleri… gölgelere çekildi ve fark edilmeden sıvıştı.',
  ambushed: 'Kapının arkasında bekliyorlardı. Yaralı ama canlı çıktı.',
  rubble: 'Tavan çöktü. Moloz altından güçlükle sıyrıldı.',
  followed: 'Dönerken biri peşindeydi. İzleri sığınağa kadar uzanabilir.',
  shot: 'Bir silah sesi gecenin sessizliğini yırttı.',
};

interface Frame {
  x: number;
  facingLeft: boolean;
  pose: ActorPose;
  /** Kaç eşya görünür oldu. */
  lootShown: number;
  flash: 'none' | 'white' | 'red' | 'dust';
  caption: string;
  fade: number;
}

/** Sahnenin t anındaki durumu (saf; test edilebilir). */
export function filmFrame(shot: FilmShot, t: number): Frame {
  const ease = (a: number) => a * a * (3 - 2 * a);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
  const name = shot.char.name.split(' ')[0];
  const fade = t < 500 ? t / 500 : t > SHOT_MS - 450 ? Math.max(0, (SHOT_MS - t) / 450) : 1;
  const enc = shot.encounter;
  const fled = enc === 'escaped' || enc === 'lost';
  if (t < 3400) {
    const k = ease(Math.max(0, (t - 500) / 2900));
    return {
      x: lerp(ENTRY_X, TARGET_X, k),
      facingLeft: false,
      pose: t < 500 ? 'crouch' : 'sneak',
      lootShown: 0,
      flash: 'none',
      caption: `${name}, ${LOCATIONS[shot.locationId].name} binasına sızıyor.`,
      fade,
    };
  }
  if (t < 5600) {
    const n = shot.items.length;
    const shown = Math.min(n, Math.floor((t - 3700) / 300) + 1);
    return {
      x: TARGET_X,
      facingLeft: false,
      // Salondaki kap bel hizasında bir komodin: ayakta, çekmeceleri karıştırarak aranır
      pose: 'search',
      lootShown: Math.max(0, shown),
      flash: 'none',
      caption: n > 0 ? 'Rafları, çekmeceleri tek tek karıştırıyor.' : 'Raflar boş. Başkaları daha önce gelmiş.',
      fade,
    };
  }
  if (t < 6600 && enc && enc !== 'followed') {
    return {
      x: TARGET_X,
      facingLeft: fled,
      pose: fled ? 'run' : enc === 'rubble' ? 'crouch' : 'guard',
      lootShown: shot.items.length,
      flash: enc === 'won' ? 'white' : enc === 'rubble' ? 'dust' : fled ? 'none' : 'red',
      caption: ENCOUNTER_LINE[enc],
      fade,
    };
  }
  const k = ease(Math.max(0, (t - 6600) / 2200));
  return {
    x: lerp(TARGET_X, ENTRY_X, k),
    facingLeft: true,
    pose: shot.hurt ? 'walk' : 'run',
    lootShown: shot.items.length,
    flash: 'none',
    caption:
      enc === 'followed'
        ? ENCOUNTER_LINE.followed
        : shot.hurt
          ? 'Yaralı, topallayarak sığınağa dönüyor.'
          : shot.items.length > 0
            ? `Çantası dolu. ${shot.items.reduce((s, [, q]) => s + q, 0)} parça ile dönüyor.`
            : 'Eli boş dönüyor.',
    fade,
  };
}

export function NightFilm({ shots, onDone }: { shots: FilmShot[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [t, setT] = useState(0);
  const startRef = useRef(performance.now());
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastFlash = useRef<Frame['flash']>('none');
  const lastLoot = useRef(0);
  const shot = shots[index];

  // Sahne birimi: figür ve ışık ölçeği (canlı keşifteki gibi)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const h = e?.contentRect.height ?? 0;
      if (h > 0) el.style.setProperty('--raid-unit', String(h / RAID_H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    startRef.current = performance.now();
    lastLoot.current = 0;
    lastFlash.current = 'none';
    let raf = 0;
    const loop = () => {
      const el = performance.now() - startRef.current;
      setT(el);
      if (el >= SHOT_MS) {
        if (index + 1 < shots.length) setIndex(index + 1);
        else onDone();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [index, shots.length, onDone]);

  const frame = useMemo(() => (shot ? filmFrame(shot, t) : null), [shot, t]);

  // Ses: eşya bulununca tık, çatışmada patlama
  useEffect(() => {
    if (!frame) return;
    if (frame.lootShown > lastLoot.current) {
      lastLoot.current = frame.lootShown;
      play('tick');
    }
    if (frame.flash !== lastFlash.current) {
      lastFlash.current = frame.flash;
      if (frame.flash === 'red' || frame.flash === 'white') play('bang');
    }
  }, [frame]);

  if (!shot || !frame) return null;
  // Kamera: sahne görüntünün 2 katı geniş; figür ortada kalacak şekilde kayar
  const pan = Math.min(0.5, Math.max(0, frame.x / RAID_W - 0.25)) * 100;
  const shake = frame.flash === 'red' || frame.flash === 'dust' ? 'is-shaking' : '';

  return (
    <div className="nf" role="region" aria-label="Gece filmi" style={{ opacity: frame.fade }}>
      <div className="nf-bar top" aria-hidden="true" />
      <header className="nf-title">
        <span className="nf-clock mono">{shot.clock}</span>
        <strong>{shot.char.name}</strong>
        <span className="nf-loc">{LOCATIONS[shot.locationId].name}</span>
      </header>

      <div className={`nf-viewport ${shake}`}>
        <div
          ref={stageRef}
          className="nf-stage raid-cutaway-stage"
          style={{ transform: `translateX(-${pan}%) scale(${1 + Math.min(1, t / SHOT_MS) * 0.04})` }}
        >
          <svg className="raid-arch-svg" viewBox={`0 0 ${RAID_W} ${RAID_H}`} preserveAspectRatio="none" aria-hidden="true">
            <RaidBackdrop locationId={shot.locationId} />
          </svg>
          <div
            className={`raid-actor-node is-player ${frame.facingLeft ? 'facing-left' : ''}`}
            style={{ left: `${(frame.x / RAID_W) * 100}%`, top: `${(FLOOR / RAID_H) * 100}%` }}
          >
            <div className="raid-fig-scale">
              <SurvivorActorFigure
                character={shot.char}
                pose={frame.pose}
                gait={shot.hurt && frame.pose === 'walk' ? 'limp' : 'normal'}
                winter={false}
                indoorCalm={false}
              />
            </div>
          </div>
          {/* Bulunan eşyalar figürün üstünde tek tek belirir */}
          <div
            className="nf-loot"
            style={{ left: `${(TARGET_X / RAID_W) * 100}%`, top: `${((FLOOR - 150) / RAID_H) * 100}%` }}
          >
            {shot.items.slice(0, frame.lootShown).map(([item, q]) => (
              <span key={item} className="nf-loot-item" title={ITEMS[item].name}>
                {ITEM_IMAGES[item] && <img src={ITEM_IMAGES[item]} alt="" />}
                {q > 1 && <em>×{q}</em>}
              </span>
            ))}
          </div>
          <div
            className="raid-darkness"
            style={
              {
                '--lx': `${((frame.x + (frame.facingLeft ? -55 : 55)) / RAID_W) * 100}%`,
                '--ly': `${((FLOOR - 62) / RAID_H) * 100}%`,
              } as CSSProperties
            }
            aria-hidden="true"
          />
        </div>
        {frame.flash !== 'none' && <div className={`nf-flash is-${frame.flash}`} aria-hidden="true" />}
        <div className="nf-grain" aria-hidden="true" />
      </div>

      <p className="nf-caption">{frame.caption}</p>
      <div className="nf-bar bottom" aria-hidden="true" />
      <div className="nf-controls">
        <span className="small muted mono">
          {index + 1}/{shots.length}
        </span>
        {index + 1 < shots.length && (
          <button type="button" className="small" onClick={() => setIndex(index + 1)}>
            Sonraki →
          </button>
        )}
        <button type="button" className="small" onClick={onDone}>
          Atla
        </button>
      </div>
    </div>
  );
}
