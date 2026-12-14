import {
  ITEMS,
  LOCATIONS,
  STRUCTURES,
  activeCharacters,
  formatTemp,
  getSeasonPhase,
  outdoorTemp,
  roomClimate,
  snowDepth,
  type Character,
  type GameState,
  type ItemId,
  type StructureId,
} from '@kusatma/rules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, SCENE_ILLUSTRATIONS, STRUCTURE_IMAGES } from '../art';
import { play } from '../sound';
import { ART_W } from './ShelterProps';
import type { ActorPose } from './LivingActors';
import { SurvivorActorFigure } from './SurvivorFigure';

export type CinematicSceneKind =
  | 'morningReturn'
  | 'raidOutcome'
  | 'structureBuilt'
  | 'winterPhaseChange'
  | 'characterLost'
  | 'seasonEnd';

export interface CinematicSceneBeat {
  id: string;
  kind: CinematicSceneKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  durationMs: number;
  grade: 'coldBlue' | 'warmAmber' | 'raidRed' | 'memorialMono';
  cameraMove: 'dollyIn' | 'panRight' | 'wideEstablishing' | 'slowPush';
  characters: Character[];
  /** Gece keşfinden veya baskından dönen keşifçiler varsa true; sakin ev içi sabahlarında false. */
  hasReturningScouts?: boolean;
  lootItems?: Partial<Record<ItemId, number>>;
  structureId?: StructureId;
  raidSuccess?: boolean;
  roomTemp: number;
  outdoorTemp: number;
  snowCm: number;
  heaterLit: boolean;
}

/**
 * Gece öncesi (`before`) ve sabah sonrası (`after`) oyun durumunu karşılaştırarak
 * o gece yaşanan gerçek olaylardan sinematik sahne dizisini (1–4 sahne) üretir.
 */
export function detectCinematicScenes(before: GameState | null, after: GameState): CinematicSceneBeat[] {
  const scenes: CinematicSceneBeat[] = [];
  const room = roomClimate(after);
  const outTemp = outdoorTemp(after, after.day);
  const snowCm = snowDepth(after, after.day);
  const heaterLit = room.burn > 0;
  const active = activeCharacters(after);

  // 1. Kış evresi değişti mi?
  if (before) {
    const prevPhase = getSeasonPhase(before, before.day);
    const nextPhase = getSeasonPhase(after, after.day);
    if (prevPhase.id !== nextPhase.id) {
      scenes.push({
        id: `phase_${after.day}_${nextPhase.id}`,
        kind: 'winterPhaseChange',
        eyebrow: `${after.day}. GÜN · MEVSİM DÖNÜMÜ`,
        title: `${nextPhase.name} Başladı`,
        subtitle: nextPhase.description,
        durationMs: 6500,
        grade: nextPhase.id === 'deepWinter' || nextPhase.id === 'earlyWinter' ? 'coldBlue' : 'warmAmber',
        cameraMove: 'wideEstablishing',
        characters: active.slice(0, 3),
        roomTemp: room.temp,
        outdoorTemp: outTemp,
        snowCm,
        heaterLit,
      });
    }
  }

  // 2. Gece baskını yaşandı mı?
  const raid = after.nightLog?.homeRaid;
  if (raid) {
    const defenders = active.filter((c) => c.orders.night.kind !== 'scavenge' && c.orders.night.kind !== 'raidPlayer');
    scenes.push({
      id: `raid_${after.day}`,
      kind: 'raidOutcome',
      eyebrow: `${after.day}. GECE · SIĞINAK SAVUNMASI`,
      title: raid.success ? 'Savunma Aşıldı — Depo Yağmalandı' : 'Gece Baskını Püskürtüldü',
      subtitle: raid.success
        ? `${raid.attackers} kapıyı zorlayarak içeri girdi ve ${raid.stolen} parça malzeme götürdü.`
        : `Nöbetçiler ve tahkimat ${raid.attackers} saldırısını kapıda durdurdu.`,
      durationMs: 6800,
      grade: raid.success ? 'raidRed' : 'warmAmber',
      cameraMove: 'dollyIn',
      characters: defenders.length > 0 ? defenders.slice(0, 3) : active.slice(0, 2),
      lootItems: raid.stolenItems,
      raidSuccess: !raid.success,
      roomTemp: room.temp,
      outdoorTemp: outTemp,
      snowCm,
      heaterLit,
    });
  }

  // 3. Yeni yapı tamamlandı mı?
  if (before) {
    const builtList = (Object.keys(after.structures) as StructureId[]).filter(
      (sid) => (after.structures[sid] ?? 0) > (before.structures[sid] ?? 0),
    );
    if (builtList.length > 0) {
      const sid = builtList[0]!;
      const sDef = STRUCTURES[sid];
      scenes.push({
        id: `struct_${after.day}_${sid}`,
        kind: 'structureBuilt',
        eyebrow: 'ATÖLYE & İSTİHKÂM TAMAMLANDI',
        title: `${sDef.name} Devreye Girdi`,
        subtitle: sDef.description,
        durationMs: 5800,
        grade: 'warmAmber',
        cameraMove: 'slowPush',
        characters: active.slice(0, 2),
        structureId: sid,
        roomTemp: room.temp,
        outdoorTemp: outTemp,
        snowCm,
        heaterLit: heaterLit || sid === 'heater',
      });
    }
  }

  // 4. Karakter kaybedildi mi (öldü veya ayrıldı)?
  if (before) {
    const lost = after.characters.filter((c) => {
      const prev = before.characters.find((x) => x.id === c.id);
      return prev?.status === 'active' && c.status !== 'active';
    });
    if (lost.length > 0) {
      const c = lost[0]!;
      scenes.push({
        id: `lost_${after.day}_${c.id}`,
        kind: 'characterLost',
        eyebrow: c.status === 'dead' ? 'SESSİZ VEDA' : 'GRUPTAN AYRILIŞ',
        title: c.status === 'dead' ? `${c.name} Hayatını Kaybetti` : `${c.name} Sığınağı Terk Etti`,
        subtitle:
          c.status === 'dead'
            ? `Kuşatmanın ve kışın ağırlığına daha fazla dayanamadı. Sığınakta derin bir sessizlik var.`
            : `Umutsuzluğa kapılarak gece karanlığında kendi yoluna gitti.`,
        durationMs: 6500,
        grade: 'memorialMono',
        cameraMove: 'slowPush',
        characters: [c],
        roomTemp: room.temp,
        outdoorTemp: outTemp,
        snowCm,
        heaterLit,
      });
    }
  }

  // 5. Sabah raporu / Gece keşfinden dönüş (her sabah ana sahne)
  const scoutLogs = after.nightLog?.scoutLoot ?? [];
  const combinedLoot: Partial<Record<ItemId, number>> = {};
  for (const s of scoutLogs) {
    for (const [id, qty] of Object.entries(s.items) as [ItemId, number][]) {
      if (qty > 0) combinedLoot[id] = (combinedLoot[id] ?? 0) + qty;
    }
  }
  const returningChars =
    scoutLogs.length > 0
      ? scoutLogs
          .map((s) => after.characters.find((c) => c.id === s.charId))
          .filter((c): c is Character => Boolean(c))
      : before
        ? before.characters
            .filter((c) => c.status === 'active' && (c.orders.night.kind === 'scavenge' || c.orders.night.kind === 'raidPlayer'))
            .map((c) => after.characters.find((x) => x.id === c.id) ?? c)
        : [];

  const hasReturningScouts = returningChars.length > 0;
  const featuredChars = hasReturningScouts ? returningChars.slice(0, 3) : active.slice(0, 3);
  const firstLocId =
    scoutLogs[0]?.locationId ??
    (before?.characters.find((c) => c.orders.night.kind === 'scavenge')?.orders.night as { locationId?: keyof typeof LOCATIONS } | undefined)
      ?.locationId;
  const locName = firstLocId && LOCATIONS[firstLocId] ? LOCATIONS[firstLocId].name : 'Şehir Sokakları';
  const woundedReturner = featuredChars.find((c) => c.wound > 0 || c.health < 55);

  scenes.unshift({
    id: `morning_${after.day}`,
    kind: 'morningReturn',
    eyebrow: `${after.day}. SABAH · ${formatTemp(outTemp)} DIŞ HAVA · EV ${formatTemp(room.temp)}`,
    title: hasReturningScouts
      ? `${locName} Keşfinden Dönüş`
      : heaterLit
        ? 'Sobanın Etrafında Yeni Bir Sabah'
        : 'Soğuk Bodrumda Sabah',
    subtitle: hasReturningScouts
      ? `${featuredChars.map((c) => c.name).join(' ve ')} şafak sökerken sığınak kapısından içeri girdi.${
          woundedReturner ? ` ${woundedReturner.name} yaralı ve topallıyor.` : ''
        }`
      : `Ekip geceyi sığınakta geçirdi. Bodrum sıcaklığı ${formatTemp(room.temp)}${
          snowCm > 0 ? `, dışarıda ${snowCm} cm kar örtüsü var.` : '.'
        }`,
    durationMs: 6500,
    grade: heaterLit && room.temp >= 10 ? 'warmAmber' : 'coldBlue',
    cameraMove: hasReturningScouts ? 'panRight' : 'slowPush',
    characters: featuredChars,
    hasReturningScouts,
    lootItems: combinedLoot,
    roomTemp: room.temp,
    outdoorTemp: outTemp,
    snowCm,
    heaterLit,
  });

  // 6. Sezon sonu (ateşkes)
  if (after.gameOver?.reason === 'ceasefire') {
    scenes.push({
      id: `ceasefire_${after.day}`,
      kind: 'seasonEnd',
      eyebrow: 'KUŞATMA SONA ERDİ · ATEŞKES',
      title: 'Kıştan Sağ Çıktınız',
      subtitle: `${active.length} hayatta kalan sığınağın kapısını açıp sessizleşen şehre adım attı.`,
      durationMs: 8000,
      grade: 'warmAmber',
      cameraMove: 'wideEstablishing',
      characters: active.slice(0, 4),
      roomTemp: room.temp,
      outdoorTemp: outTemp,
      snowCm,
      heaterLit: true,
    });
  }

  return scenes;
}

/**
 * Arka plan ortam ışığı (karakterlerin arkasında, z-index: 2):
 * - Tavan feneri, soba titremesi, keşif dönüşünde kapı eşiğinden sızan şafak ışığı
 * - Karakterlerin yüzünü ve opaklığını asla bozmaz.
 */
function CinematicBackdropLighting({ beat }: { beat: CinematicSceneBeat }) {
  const isOutdoor = beat.kind === 'winterPhaseChange' || beat.kind === 'seasonEnd';
  return (
    <div className="cinematic-lighting-layer" aria-hidden="true">
      {/* Tavan fenerlerinden ve üst açıklıktan gelen yumuşak ortam ışığı */}
      <div
        className={`cinematic-room-glow ${
          beat.grade === 'raidRed'
            ? 'is-raid-red'
            : beat.heaterLit
              ? 'is-warm-lit'
              : beat.roomTemp <= 6
                ? 'is-freezing-frost'
                : 'is-calm-lantern'
        }`}
      />
      {/* Yalnızca gerçek keşif dönüşünde sol giriş kemerinden sızan şafak huzmesi */}
      {!isOutdoor && beat.kind === 'morningReturn' && beat.hasReturningScouts && (
        <div className="cinematic-door-dawn-shaft" />
      )}
    </div>
  );
}

/**
 * Ön plan hafif parçacık katmanı (kar taneleri dış mekânda, ince kül/toz iç mekânda).
 * Karakterlerin üzerine tarama çizgisi veya havada süzülen fener konisi çizmez.
 */
function CinematicParticlesCanvas({ beat }: { beat: CinematicSceneBeat }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const isOutdoor = beat.kind === 'winterPhaseChange' || beat.kind === 'seasonEnd';
    const isSnowing = isOutdoor && (beat.snowCm > 0 || beat.outdoorTemp <= 0 || beat.kind === 'winterPhaseChange');
    const particleCount = isSnowing ? (isMobile ? 36 : 64) : isMobile ? 16 : 28;
    const w = (canvas.width = isMobile ? 640 : 960);
    const h = (canvas.height = isMobile ? 360 : 520);

    const flakes = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 73) % 100) * (w / 100),
      y: ((i * 41) % 100) * (h / 100),
      r: isSnowing ? 1 + (i % 3) * 0.95 : 0.8 + (i % 2) * 0.7,
      vx: isSnowing ? 0.75 + (i % 4) * 0.35 : 0.14 + (i % 3) * 0.08,
      vy: isSnowing ? 0.95 + (i % 3) * 0.45 : beat.heaterLit ? -0.26 - (i % 2) * 0.14 : 0.12 + (i % 2) * 0.08,
      alpha: isSnowing ? 0.22 + (i % 4) * 0.1 : 0.14 + (i % 3) * 0.08,
    }));

    let frameId = 0;
    let t = 0;

    const draw = () => {
      t += 0.022;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        f.x += f.vx + Math.sin(t + f.y * 0.02) * (isSnowing ? 0.3 : 0.12);
        f.y += f.vy;
        if (f.x > w) f.x = 0;
        if (f.x < 0) f.x = w;
        if (f.y > h) f.y = 0;
        if (f.y < 0) f.y = h;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isSnowing
          ? `rgba(225, 238, 255, ${f.alpha})`
          : beat.heaterLit
            ? `rgba(255, 185, 110, ${f.alpha})`
            : `rgba(210, 222, 238, ${f.alpha * 0.85})`;
        ctx.fill();
      }

      frameId = window.requestAnimationFrame(draw);
    };

    frameId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frameId);
  }, [beat]);

  return <canvas ref={canvasRef} className="cinematic-atmo-canvas" aria-hidden="true" />;
}

interface ActorStageSlot {
  xPct: number;
  yPct: number;
  facingLeft: boolean;
  scale: number;
}

/**
 * Her sahne türü için karakterleri gerçek mimari zemine ve doğru oda kemerine yerleştirir.
 * shelterCutawayBackdrop (1280×714):
 * - Orta kemer (mutfak & soba): x ≈ 31%..55%, zemin FLOORS.center = 600/714 = 84.0%
 * - Sol giriş kemeri (kapı): x ≈ 15%..32%, zemin FLOORS.left = 600/714 = 84.0%
 */
function resolveStageSlots(beat: CinematicSceneBeat): ActorStageSlot[] {
  const n = beat.characters.length;
  const isOutdoor = beat.kind === 'winterPhaseChange' || beat.kind === 'seasonEnd';

  if (isOutdoor) {
    const xs = n === 1 ? [50] : n === 2 ? [43, 57] : n === 3 ? [38, 50, 62] : [34, 44.5, 55.5, 66];
    return xs.slice(0, n).map((x, idx) => ({
      xPct: x,
      yPct: 79.5,
      facingLeft: idx > 0 && idx === n - 1,
      scale: 0.96,
    }));
  }

  if (beat.kind === 'raidOutcome') {
    // Savunmacılar sol giriş kapısına (x ≈ 16%) dönük, giriş/orta kemer zemininde durur
    const xs = n === 1 ? [34] : n === 2 ? [29, 39] : [26, 35, 44];
    return xs.slice(0, n).map((x, idx) => ({
      xPct: x,
      yPct: 83.6,
      facingLeft: true,
      scale: idx === 0 ? 1.02 : 0.98,
    }));
  }

  if (beat.kind === 'morningReturn' && beat.hasReturningScouts) {
    // Keşiften dönenler sol giriş kemerinden orta odaya doğru yürüyerek girer
    const xs = n === 1 ? [40] : n === 2 ? [36, 46] : [32, 41, 50];
    return xs.slice(0, n).map((x, idx) => ({
      xPct: x,
      yPct: 83.6,
      facingLeft: false,
      scale: idx === 0 ? 1.02 : 0.98,
    }));
  }

  if (beat.kind === 'structureBuilt') {
    // Atölye / kurulum sahnesi: orta-sağ kemerde tezgâh/soba yanında
    const xs = n === 1 ? [44] : [39, 49];
    return xs.slice(0, n).map((x, idx) => ({
      xPct: x,
      yPct: 83.6,
      facingLeft: idx === 1,
      scale: 1,
    }));
  }

  // Sakin ev içi sabah veya anma sahnesi: orta kemer zemininde soba ve rafların önünde
  const xs = n === 1 ? [44] : n === 2 ? [38.5, 49.5] : [35.5, 44.5, 53.5];
  return xs.slice(0, n).map((x, idx) => ({
    xPct: x,
    yPct: 83.6,
    facingLeft: n === 2 ? idx === 1 : idx === n - 1 && n > 1,
    scale: idx === 1 ? 0.97 : 1,
  }));
}

export function CinematicPlayer({
  scenes,
  onDone,
}: {
  scenes: CinematicSceneBeat[];
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const coverRef = useRef<HTMLDivElement | null>(null);
  const [figK, setFigK] = useState(0.92);
  const beat = scenes[index];

  // Figür ölçeğini çizim katmanının gerçek genişliğine (1280px referans) kilitle
  useEffect(() => {
    const el = coverRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      const k = Math.round((el.clientWidth / ART_W) * 1000) / 1000;
      if (k > 0) setFigK(Math.max(0.62, Math.min(1.12, k)));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [beat?.id]);

  const advance = useCallback(() => {
    play('tick');
    if (index + 1 < scenes.length) {
      setIndex((i) => i + 1);
      setProgress(0);
    } else {
      onDone();
    }
  }, [index, scenes.length, onDone]);

  // Ses vuruşu: sahne açıldığında uygun atmosfer sesini tetikle
  useEffect(() => {
    if (!beat) return;
    if (beat.kind === 'raidOutcome') play(beat.raidSuccess ? 'shots' : 'bang');
    else if (beat.kind === 'structureBuilt') play('confirm');
    else if (beat.kind === 'morningReturn') play('dawn');
    else play('night');
  }, [beat]);

  // Otomatik ilerleme sayacı (5–8 sn)
  useEffect(() => {
    if (!beat) {
      onDone();
      return;
    }
    const start = performance.now();
    const dur = beat.durationMs;
    const id = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / dur) * 100);
      setProgress(pct);
      if (elapsed >= dur) {
        window.clearInterval(id);
        advance();
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [beat, advance, onDone]);

  // Space / Esc ile "Geç"
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (e.key === 'Escape') onDone();
        else advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, onDone]);

  const lootEntries = useMemo(() => {
    if (!beat?.lootItems) return [];
    return (Object.entries(beat.lootItems) as [ItemId, number][]).filter(([, q]) => q > 0).slice(0, 6);
  }, [beat]);

  const stageSlots = useMemo(() => (beat ? resolveStageSlots(beat) : []), [beat]);

  if (!beat) return null;

  const isOutdoor = beat.kind === 'winterPhaseChange' || beat.kind === 'seasonEnd';
  const bgImage = isOutdoor
    ? SCENE_ILLUSTRATIONS.cityTacticalMap
    : SCENE_ILLUSTRATIONS.shelterCutawayBackdrop;

  const isScoutReturn = beat.kind === 'morningReturn' && Boolean(beat.hasReturningScouts);
  const walkingIn = isScoutReturn && progress < 34;

  return (
    <div
      className={`cinematic-overlay grade-${beat.grade}`}
      role="dialog"
      aria-modal="true"
      aria-label={beat.title}
      data-testid="cinematic-player"
    >
      <div className="cinematic-stage">
        {/* Kamera Dolly/Pan Sahne Katmanı */}
        <div key={beat.id} className={`cinematic-camera-rig move-${beat.cameraMove}`}>
          {/* Çizim ve karakterler aynı 1280×714 oranlı kapta hizalanır; karakter ayakları zeminden asla kaymaz */}
          <div
            ref={coverRef}
            className="cinematic-scene-cover"
            style={{ ['--cin-figk' as string]: figK }}
          >
            <img
              src={bgImage}
              alt=""
              className="cinematic-backdrop-img"
              referrerPolicy="no-referrer"
            />

            {/* Arka plan ortam ışığı (karakterlerin arkasında, opaklığı etkilemez) */}
            <CinematicBackdropLighting beat={beat} />

            {/* Tamamlanan Yapı Vurgusu */}
            {beat.structureId && STRUCTURE_IMAGES[beat.structureId] && (
              <div className="cinematic-structure-spotlight">
                <img
                  src={STRUCTURE_IMAGES[beat.structureId]}
                  alt={STRUCTURES[beat.structureId].name}
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            {/* Zemin gölge bandı (karakterlerin arkasında) */}
            <div className="cinematic-floor-shadow-band" aria-hidden="true" />

            {/* Gerçek Mimari Ölçekte, Tam Opak ve Zemine Basan Karakterler */}
            <div className="cinematic-actors-layer">
              {beat.characters.map((c, idx) => {
                const slot = stageSlots[idx] ?? { xPct: 44, yPct: 83.6, facingLeft: false, scale: 1 };
                const isHurt = c.wound > 0 || c.health < 55;
                const isCold = beat.outdoorTemp <= 2 || beat.snowCm > 0 || beat.roomTemp <= 6;
                const calmIndoor = !isOutdoor && !isScoutReturn && beat.kind !== 'raidOutcome';

                let pose: ActorPose;
                if (beat.kind === 'raidOutcome') {
                  pose = 'guard';
                } else if (walkingIn) {
                  pose = 'walk';
                } else if (isScoutReturn) {
                  pose = lootEntries.length > 0 ? 'scavenge' : 'rest';
                } else if (beat.kind === 'structureBuilt') {
                  pose = 'craft';
                } else if (beat.kind === 'characterLost') {
                  pose = 'rest';
                } else if (beat.heaterLit) {
                  pose = idx === 0 ? 'warm' : idx === 1 ? 'chat' : 'rest';
                } else {
                  pose = idx === 1 ? 'chat' : 'rest';
                }

                const gait = isHurt
                  ? 'limp'
                  : c.illness > 0 || beat.roomTemp <= 2
                    ? 'shiver'
                    : beat.roomTemp <= 6
                      ? 'slouch'
                      : 'normal';

                return (
                  <div
                    key={`${beat.id}_${c.id}`}
                    className={`cinematic-actor-anchor ${isScoutReturn ? 'enter-walk-in' : 'enter-settled'} ${
                      isHurt ? 'is-limping' : ''
                    }`}
                    style={{
                      left: `${slot.xPct}%`,
                      top: `${slot.yPct}%`,
                      ['--actor-scale' as string]: slot.scale,
                      ['--enter-delay' as string]: `${idx * 140}ms`,
                    }}
                  >
                    <div className="cinematic-actor-tag">
                      <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" referrerPolicy="no-referrer" />
                      <span>{c.name}</span>
                      {c.wound > 0 && <em className="cinematic-actor-wound">Yaralı</em>}
                      {c.illness > 0 && <em className="cinematic-actor-cold">Üşütmüş</em>}
                    </div>
                    <div className={`cinematic-actor-figure ${slot.facingLeft ? 'facing-left' : ''}`}>
                      <SurvivorActorFigure
                        character={c}
                        pose={pose}
                        gait={gait}
                        winter={isCold}
                        indoorCalm={calmIndoor}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hafif Kar / Kül Parçacıkları (karakterlerin önüne tarama çizgisi veya yapay fener konisi çizmez) */}
        <CinematicParticlesCanvas beat={beat} />

        {/* Vinyet */}
        <div className="cinematic-vignette" aria-hidden="true" />

        {/* Üst Bilgi: Sahne Sırası ve Geç Tuşları */}
        <header className="cinematic-topbar">
          <div className="cinematic-scene-counter">
            <span>
              Sahne {index + 1} / {scenes.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>{beat.eyebrow}</span>
          </div>
          <div className="cinematic-controls">
            <button type="button" className="cinematic-skip-btn" onClick={advance}>
              {index + 1 < scenes.length ? 'Sonraki Sahne (Space)' : 'Sabah Raporuna Geç (Space)'}
            </button>
            {scenes.length > 1 && index + 1 < scenes.length && (
              <button type="button" className="cinematic-skip-all-btn" onClick={onDone}>
                Tümünü Geç (Esc)
              </button>
            )}
          </div>
        </header>

        {/* Alt Hikâye Bandı & Taşınan Gerçek Ganimet */}
        <footer className="cinematic-caption-dock">
          <div className="cinematic-caption-text">
            <h2>{beat.title}</h2>
            <p>{beat.subtitle}</p>
          </div>

          {lootEntries.length > 0 && (
            <div className="cinematic-loot-strip" aria-label="Taşınan eşyalar">
              <span className="cinematic-loot-kicker">
                {beat.kind === 'raidOutcome' ? 'Kaybedilen:' : 'Getirilen Ganimet:'}
              </span>
              <div className="cinematic-loot-items">
                {lootEntries.map(([item, qty]) => (
                  <div key={item} className="cinematic-loot-chip">
                    <img src={ITEM_IMAGES[item]} alt={ITEMS[item].name} referrerPolicy="no-referrer" />
                    <span>
                      {qty}× {ITEMS[item].name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="cinematic-progress-track" aria-hidden="true">
            <div className="cinematic-progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </footer>
      </div>
    </div>
  );
}
