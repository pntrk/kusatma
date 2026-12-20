// Gece filmi: yağmaya çıkan her kişinin gecesi, sinema tadında kısa bir sahne olarak oynar.
// Veri gece kaydından gelir (kim, hangi bina, ne buldu, ne yaşadı); oyun sonucu değişmez, yalnız anlatılır.
// Karşılaşılan kişi mekâna göre belirlenir: garnizon bölgesinde asker (sorgu, ateş), çete bölgesinde
// silahlı yağmacı, savunmasız sakinlerin evinde korkmuş sakin, ötekilerde başka bir hayatta kalan.
import {
  HOSTILITY_NAMES,
  INITIAL_FACTIONS,
  ITEMS,
  LOCATIONS,
  isWinter,
  type Character,
  type GameState,
  type ItemId,
  type LocationId,
  type NightEncounterKind,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ITEM_IMAGES } from '../art';
import { fakeCharForFigure } from '../figureChar';
import { FLOOR_Y, RAID_H, RAID_W } from '../scene/raidWorld';
import { play } from '../sound';
import type { ActorPose } from './LivingActors';
import { RaidBackdrop } from './RaidBackdrop';
import { SurvivorActorFigure } from './SurvivorFigure';

export type OtherKind = 'soldier' | 'gang' | 'resident' | 'survivor';

export interface FilmShot {
  char: Character;
  locationId: LocationId;
  items: [ItemId, number][];
  encounter: NightEncounterKind | null;
  hurt: boolean;
  /** Başlık saati (gece ilerledikçe sonraki kişi daha geç girer). */
  clock: string;
  /** Binada karşılaşılan kişi (karşılaşma ya da yalnız tanık); yoksa null. */
  other: { kind: OtherKind; char: Character; hostile: boolean } | null;
  /** Mekânın tehlikesi ve bölgeyi tutan güç (başlık altı). */
  danger: string;
  /** Kış gecelerinde soğuk nefes buğusu ve kış kıyafeti için. */
  winter?: boolean;
}

/** Mekâna göre karşılaşılan kişinin türü: bölgeyi tutan güç ve mekânın tehlikesi. */
export function otherKindAt(state: GameState, locationId: LocationId): OtherKind {
  const def = LOCATIONS[locationId];
  const controller = state.districts[def.district]?.controller ?? null;
  if (controller === 'military' || locationId === 'checkpoint' || locationId === 'policeStation') return 'soldier';
  if (controller === 'gang' || def.hostility === 'hostile') return 'gang';
  if (def.hostility === 'vulnerable') return 'resident';
  return 'survivor';
}

const OTHER_LOOK: Record<OtherKind, { archetype: Character['archetype']; name: string; weapon: Character['equipment']['weapon'] }> = {
  soldier: { archetype: 'veteran', name: 'Asker', weapon: 'rifle' },
  gang: { archetype: 'athlete', name: 'Çeteci', weapon: 'pistol' },
  resident: { archetype: 'retiree', name: 'Yaşlı sakin', weapon: 'none' },
  survivor: { archetype: 'mechanic', name: 'Yabancı', weapon: 'knife' },
};

const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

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
      const def = LOCATIONS[l.locationId];
      const kind = otherKindAt(after, l.locationId);
      // Gerçek karşılaşma varsa karşıdaki kişi; yoksa savunmasız ya da kalabalık yerde bazen bir tanık
      const witness =
        !enc && (def.hostility === 'vulnerable' || def.hostility === 'cautious') && hash(`${after.day}${l.charId}`) % 2 === 0;
      const showOther = (!!enc && enc !== 'rubble' && enc !== 'followed') || witness;
      const look = OTHER_LOOK[kind];
      const controller = after.districts[def.district]?.controller;
      const shot: FilmShot = {
        // Filmde yağmadadır: figür sırt çantasıyla çizilir (sabah emirleri sıfırlanmış olsa da)
        char: {
          ...char,
          orders: {
            ...char.orders,
            night: { kind: 'scavenge', locationId: l.locationId, stance: 'cautious', weapon: char.equipment.weapon },
          },
        },
        locationId: l.locationId,
        items: (Object.entries(l.items) as [ItemId, number][]).filter(([, q]) => q > 0).slice(0, 6),
        encounter: enc,
        hurt,
        clock: clocks[i]!,
        other: showOther ? { kind, char: fakeCharForFigure(look.archetype, look.name, look.weapon), hostile: !!enc } : null,
        danger: `${HOSTILITY_NAMES[def.hostility]}${controller ? ` · ${INITIAL_FACTIONS[controller].name} bölgesi` : ''}`,
        winter: isWinter(after),
      };
      return shot;
    })
    .filter((x): x is FilmShot => !!x);
}

const ENTRY_X = 102;
const TARGET_X = 1000;
const OTHER_X = 1150;
const FLOOR = FLOOR_Y[0];

// Zaman çizelgesi (ms)
const T_SEARCH = 4900;
const T_SEARCH_END = 7000;
const T_TALK = T_SEARCH_END + 800;
const T_OUTCOME = T_TALK + 1900;
const T_EXIT = T_OUTCOME + 1000;
const EXIT_MS = 2200;

const hasConfrontation = (shot: FilmShot) => !!shot.encounter && shot.encounter !== 'followed';

export function shotDuration(shot: FilmShot): number {
  return (hasConfrontation(shot) ? T_EXIT : T_SEARCH_END) + EXIT_MS + 300;
}

/** Karşılaşma diyaloğu: [karşıdaki, kendisi, sonuç]. Sonuç gece kaydındaki karşılaşmaya göre. */
export function dialogue(kind: OtherKind, enc: NightEncounterKind | null): [string, string, string] {
  const outcome = (soft: string): string => {
    switch (enc) {
      case 'lost':
        return kind === 'soldier' ? 'Bunlara el koyuyorum. Defol!' : 'Çantayı bırak, kaybol!';
      case 'won':
        return 'Ahh! Tut şunu!';
      case 'shot':
      case 'ambushed':
        return kind === 'soldier' ? 'Kaçıyor! Ateş!' : 'Vur onu!';
      default:
        return soft;
    }
  };
  switch (kind) {
    case 'soldier':
      return ['Dur! Ellerini görebileyim. Kimsin sen?', 'Sivilim… sadece yiyecek arıyorum.', outcome('Git buradan. Bir daha görmeyeyim.')];
    case 'gang':
      return ['Hey! Bu bina bizim bölgemiz.', 'Sorun istemiyorum, gidiyorum…', outcome('Bir dahakine kafana sıkarım.')];
    case 'resident':
      return ['Lütfen… başka bir şeyimiz kalmadı.', 'Korkma. Sana zarar vermeyeceğim.', outcome('…Tanrı yardımcın olsun.')];
    case 'survivor':
    default:
      return ['Kim var orada?', 'Sakin ol, ben de senin gibiyim.', outcome('Tamam… yolumuz ayrı.')];
  }
}

export interface Frame {
  x: number;
  facingLeft: boolean;
  pose: ActorPose;
  /** Kaç eşya görünür oldu (el konulunca azalır). */
  lootShown: number;
  flash: 'none' | 'white' | 'red' | 'dust';
  /** Namlu ışığı (ateş). */
  muzzle: boolean;
  caption: string;
  fade: number;
  other: { x: number; pose: ActorPose; facingLeft: boolean } | null;
  bubble: { who: 'me' | 'other'; text: string } | null;
}

const ease = (a: number) => a * a * (3 - 2 * a);
const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));

/** Sahnenin t anındaki durumu (saf; test edilebilir). */
export function filmFrame(shot: FilmShot, t: number): Frame {
  const total = shotDuration(shot);
  const name = shot.char.name.split(' ')[0];
  const fade = t < 500 ? t / 500 : t > total - 450 ? Math.max(0, (total - t) / 450) : 1;
  const enc = shot.encounter;
  const base: Frame = {
    x: ENTRY_X,
    facingLeft: false,
    pose: 'crouch',
    lootShown: 0,
    flash: 'none',
    muzzle: false,
    caption: '',
    fade,
    other: null,
    bubble: null,
  };

  // 1) Korka korka içeri: kısa sızmalar, duraklayıp kulak kabartma, arkasına bakma
  if (t < T_SEARCH) {
    const legs: [number, number, number, number][] = [
      [500, 1700, ENTRY_X, 330],
      [2400, 3600, 330, 700],
      [4100, T_SEARCH, 700, TARGET_X],
    ];
    const leg = legs.find(([a, b]) => t >= a && t < b);
    if (leg) {
      const [a, b, from, to] = leg;
      return {
        ...base,
        x: lerp(from, to, ease((t - a) / (b - a))),
        pose: 'sneak',
        caption: `${name}, ${LOCATIONS[shot.locationId].name} binasına sızıyor.`,
      };
    }
    if (t < 500) return { ...base, caption: `${name} kapının eşiğinde. İçerisi zifiri karanlık.` };
    if (t < 2400) return { ...base, x: 330, pose: 'listen', caption: 'Duruyor. Bir ses mi geldi? Kulak kabartıyor.' };
    return { ...base, x: 700, facingLeft: true, pose: 'guard', caption: 'Arkasına bakıyor. Kimse yok… şimdilik.' };
  }

  const n = shot.items.length;
  // 2) Arama: titrek eller, ara ara omzunun üstünden kontrol; savunmasız yerde bir tanık izler
  if (t < T_SEARCH_END) {
    const glance = t >= 5900 && t < 6250;
    const witness = shot.other && !shot.other.hostile ? shot.other : null;
    return {
      ...base,
      x: TARGET_X,
      facingLeft: glance,
      pose: glance ? 'guard' : 'search',
      lootShown: Math.max(0, Math.min(n, Math.floor((t - 5100) / 300) + 1)),
      caption: glance
        ? 'Bir çıtırtı… omzunun üstünden bakıyor.'
        : n > 0
          ? 'Titreyen elleriyle çekmeceleri karıştırıyor.'
          : 'Raflar boş. Başkaları daha önce gelmiş.',
      other: witness ? { x: OTHER_X, pose: 'guard', facingLeft: true } : null,
      bubble: witness && t > 5600 ? { who: 'other', text: dialogue(witness.kind, null)[0] } : null,
    };
  }

  // 3) Karşılaşma: karşıdaki kişi gelir, konuşma, sonuç (gece kaydındaki gibi)
  if (hasConfrontation(shot) && t < T_EXIT) {
    if (enc === 'rubble' || !shot.other) {
      return {
        ...base,
        x: TARGET_X,
        pose: 'crouch',
        lootShown: n,
        flash: 'dust',
        caption: 'Tavan çöktü. Moloz altından güçlükle sıyrıldı.',
      };
    }
    const [line1, line2, line3] = dialogue(shot.other.kind, enc);
    const otherX = t < T_TALK ? lerp(1260, OTHER_X, (t - T_SEARCH_END) / 800) : OTHER_X;
    if (t < T_OUTCOME) {
      const replying = t >= T_TALK + 950;
      return {
        ...base,
        x: TARGET_X,
        pose: shot.other.kind === 'soldier' ? 'crouch' : 'guard',
        lootShown: n,
        caption: shot.other.kind === 'soldier' ? 'Fener ışığı yüzüne vurdu. Bir asker.' : 'Karanlıkta biri var.',
        other: { x: otherX, pose: t < T_TALK ? 'walk' : 'guard', facingLeft: true },
        bubble: t < T_TALK ? null : replying ? { who: 'me', text: line2 } : { who: 'other', text: line1 },
      };
    }
    const shooting = enc === 'shot' || enc === 'ambushed';
    const fight = enc === 'won';
    const confiscated = enc === 'lost';
    return {
      ...base,
      x: TARGET_X - (shooting ? (t - T_OUTCOME) * 0.12 : 0),
      facingLeft: shooting || confiscated,
      pose: shooting ? 'run' : fight ? 'guard' : 'crouch',
      lootShown: confiscated ? Math.ceil(n / 2) : n,
      flash: shooting ? 'red' : fight ? 'white' : 'none',
      muzzle: shooting && shot.other.kind !== 'resident' && Math.floor((t - T_OUTCOME) / 140) % 2 === 0,
      caption: shooting
        ? 'Silah sesleri koridoru yırttı. Kaçıyor!'
        : fight
          ? 'Kısa, sessiz bir boğuşma. O ayakta kaldı.'
          : confiscated
            ? 'Çantasının yarısını bırakmak zorunda kaldı.'
            : 'Bıraktılar. Nefesini tutarak geri çekiliyor.',
      other: { x: OTHER_X, pose: fight ? 'crouch' : 'guard', facingLeft: true },
      bubble: { who: 'other', text: line3 },
    };
  }

  // 4) Dönüş: çanta sırtında; yaralıysa topallar
  const exitStart = hasConfrontation(shot) ? T_EXIT : T_SEARCH_END;
  const k = ease(Math.max(0, (t - exitStart) / EXIT_MS));
  const kept = enc === 'lost' ? Math.ceil(n / 2) : n;
  return {
    ...base,
    x: lerp(TARGET_X - (enc === 'shot' || enc === 'ambushed' ? 120 : 0), ENTRY_X, k),
    facingLeft: true,
    pose: shot.hurt ? 'walk' : 'run',
    lootShown: kept,
    caption:
      enc === 'followed'
        ? 'Dönerken biri peşindeydi. İzleri sığınağa kadar uzanabilir.'
        : shot.hurt
          ? 'Yaralı, topallayarak sığınağa dönüyor.'
          : kept > 0
            ? `Çantası sırtında, ${shot.items.slice(0, kept).reduce((s, [, q]) => s + q, 0)} parça ile dönüyor.`
            : 'Eli boş dönüyor.',
  };
}

export function NightFilm({ shots, onDone }: { shots: FilmShot[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const elapsedRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastFlash = useRef<Frame['flash']>('none');
  const lastLoot = useRef(0);
  const lastMuzzle = useRef(false);
  const shot = shots[index];

  const nextShot = useCallback(() => {
    play('tick');
    elapsedRef.current = 0;
    setT(0);
    if (index + 1 < shots.length) setIndex((i) => i + 1);
    else onDone();
  }, [index, shots.length, onDone]);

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
    elapsedRef.current = 0;
    setT(0);
    lastLoot.current = 0;
    lastFlash.current = 'none';
  }, [index]);

  useEffect(() => {
    if (!shot || paused) return;
    const total = shotDuration(shot);
    let last = performance.now();
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      elapsedRef.current += now - last;
      last = now;
      const el = elapsedRef.current;
      setT(el);
      if (el >= total) {
        if (index + 1 < shots.length) setIndex((i) => i + 1);
        else onDone();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [index, shot, shots.length, paused, onDone]);

  // Klavye kısayolları: Space / Enter sonraki sahne, P duraklat, Esc tümünü geç
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDone();
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        nextShot();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextShot, onDone]);

  const frame = useMemo(() => (shot ? filmFrame(shot, t) : null), [shot, t]);

  // Ses: eşya bulununca tık, boğuşmada ve ateşte patlama
  useEffect(() => {
    if (!frame) return;
    if (frame.lootShown > lastLoot.current) play('tick');
    lastLoot.current = frame.lootShown;
    if (frame.flash !== lastFlash.current) {
      lastFlash.current = frame.flash;
      if (frame.flash === 'white') play('bang');
    }
    if (frame.muzzle && !lastMuzzle.current) play('bang');
    lastMuzzle.current = frame.muzzle;
  }, [frame]);

  if (!shot || !frame) return null;
  // Kamera: sahne görüntünün 2 katı; figür (konuşurken iki kişinin ortası) ortada kalır
  const focus = frame.other && frame.bubble ? (frame.x + frame.other.x) / 2 : frame.x;
  const pan = Math.min(0.5, Math.max(0, focus / RAID_W - 0.25)) * 100;
  const shake = frame.flash === 'red' || frame.flash === 'dust' ? 'is-shaking' : '';
  const total = shotDuration(shot);
  const pct = Math.min(100, (t / total) * 100);
  const actorLit = frame.muzzle || frame.flash === 'red' ? 'lit-fire-night' : 'lit-dark';
  const playerTorchOn = frame.pose !== 'search' && frame.pose !== 'listen';
  // Balon iki kişinin arasında, konuşanın baş hizasında (tavana çıkıp kırpılmaz)
  const bubbleX = frame.bubble ? (frame.bubble.who === 'me' ? frame.x + 60 : (frame.other?.x ?? frame.x) - 60) : 0;

  return (
    <div className={`nf ${paused ? 'is-paused' : ''}`} role="region" aria-label="Gece filmi" style={{ opacity: frame.fade }}>
      <div className="nf-bar top" aria-hidden="true" />
      <header className="nf-title">
        <span className="nf-clock mono">{shot.clock}</span>
        <strong>{shot.char.name}</strong>
        <span className="nf-loc">{LOCATIONS[shot.locationId].name}</span>
        <span className="nf-danger">{shot.danger}</span>
      </header>

      <div className={`nf-viewport ${shake}`}>
        <div
          ref={stageRef}
          className={`nf-stage raid-cutaway-stage ${actorLit}`}
          style={{ transform: `translateX(-${pan}%) scale(${1 + Math.min(1, t / total) * 0.04})` }}
        >
          <svg className="raid-arch-svg" viewBox={`0 0 ${RAID_W} ${RAID_H}`} preserveAspectRatio="none" aria-hidden="true">
            <RaidBackdrop locationId={shot.locationId} />
          </svg>
          <div className="nf-dust" aria-hidden="true" />
          <div
            className={`raid-actor-node is-player ${actorLit} ${frame.facingLeft ? 'facing-left' : ''}`}
            style={{ left: `${(frame.x / RAID_W) * 100}%`, top: `${(FLOOR / RAID_H) * 100}%` }}
          >
            {playerTorchOn && <span className={`nf-player-torch ${frame.facingLeft ? 'is-left' : ''}`} aria-hidden="true" />}
            <div className="raid-fig-scale">
              <SurvivorActorFigure
                character={shot.char}
                pose={frame.pose}
                gait={shot.hurt && frame.pose === 'walk' ? 'limp' : 'normal'}
                winter={!!shot.winter}
                indoorCalm={false}
              />
            </div>
          </div>
          {shot.other && frame.other && (
            <div
              className={`raid-actor-node is-npc nf-other ${actorLit} kind-${shot.other.kind} ${
                frame.other.facingLeft ? 'facing-left' : ''
              }`}
              style={{ left: `${(frame.other.x / RAID_W) * 100}%`, top: `${(FLOOR / RAID_H) * 100}%` }}
            >
              {shot.other.kind === 'soldier' && <span className="nf-torch" aria-hidden="true" />}
              {frame.muzzle && <span className="nf-muzzle" aria-hidden="true" />}
              <div className="raid-fig-scale">
                <SurvivorActorFigure
                  character={shot.other.char}
                  pose={frame.other.pose}
                  gait="normal"
                  winter={!!shot.winter}
                  indoorCalm={false}
                />
              </div>
            </div>
          )}
          {frame.bubble && (
            <div
              key={frame.bubble.text}
              className={`nf-bubble is-${frame.bubble.who} ${shot.other ? `kind-${shot.other.kind}` : ''}`}
              style={{ left: `${(bubbleX / RAID_W) * 100}%`, top: `${((FLOOR - 92) / RAID_H) * 100}%` }}
            >
              {frame.bubble.text}
            </div>
          )}
          {/* Bulunan eşyalar figürün üstünde tek tek belirir */}
          {!frame.bubble && (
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
          )}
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
      <div className="nf-bar bottom" aria-hidden="true">
        <div className="nf-progress-track">
          <div className="nf-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="nf-controls">
        <span className="small muted mono">
          {index + 1}/{shots.length}
        </span>
        <button type="button" className="small" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
          {paused ? 'Devam (P)' : 'Duraklat (P)'}
        </button>
        {index + 1 < shots.length && (
          <button type="button" className="small" onClick={nextShot}>
            Sonraki (Space) →
          </button>
        )}
        <button type="button" className="small" onClick={onDone}>
          Atla (Esc)
        </button>
      </div>
    </div>
  );
}
