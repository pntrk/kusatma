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

  const featuredChars = returningChars.length > 0 ? returningChars : active.slice(0, 3);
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
    title:
      returningChars.length > 0
        ? `${locName} Keşfinden Dönüş`
        : heaterLit
          ? 'Sobanın Etrafında Yeni Bir Sabah'
          : 'Soğuk Bodrumda Sabah',
    subtitle:
      returningChars.length > 0
        ? `${featuredChars.map((c) => c.name).join(' ve ')} şafak sökerken sığınak kapısından içeri girdi.${
            woundedReturner ? ` ${woundedReturner.name} yaralı ve topallıyor.` : ''
          }`
        : `Ekip geceyi sığınakta geçirdi. Bodrum sıcaklığı ${formatTemp(room.temp)}${
            snowCm > 0 ? `, dışarıda ${snowCm} cm kar örtüsü var.` : '.'
          }`,
    durationMs: 6500,
    grade: heaterLit && room.temp >= 10 ? 'warmAmber' : 'coldBlue',
    cameraMove: 'panRight',
    characters: featuredChars,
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
      characters: active,
      roomTemp: room.temp,
      outdoorTemp: outTemp,
      snowCm,
      heaterLit: true,
    });
  }

  return scenes;
}

/**
 * Sinematik atmosfer tuvali:
 * - Rüzgârla savrulan kar parçacıkları, kül/duman, hacimsel sis
 * - Soğuk mavi ay ışığı, sobanın titreyen turuncu kehribar ışığı, el feneri hüzmeleri
 * - Karakalem tarama (crosshatch) ve film greni katmanı
 */
function CinematicAtmosphereCanvas({ beat }: { beat: CinematicSceneBeat }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const particleCount = isMobile ? 45 : 95;
    const w = (canvas.width = isMobile ? 640 : 960);
    const h = (canvas.height = isMobile ? 360 : 520);

    const flakes = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 73) % 100) * (w / 100),
      y: ((i * 41) % 100) * (h / 100),
      r: 1 + (i % 3) * 1.1,
      vx: beat.snowCm > 0 || beat.outdoorTemp <= 0 ? 0.9 + (i % 4) * 0.45 : 0.25 + (i % 3) * 0.15,
      vy: beat.snowCm > 0 || beat.outdoorTemp <= 0 ? 1.1 + (i % 3) * 0.55 : -0.35 - (i % 2) * 0.2,
      alpha: 0.25 + (i % 5) * 0.12,
    }));

    let frameId = 0;
    let t = 0;

    const draw = () => {
      t += 0.025;
      ctx.clearRect(0, 0, w, h);

      // 1. Işık hikâyesi: soğuk ay ışığı + soba turuncu titremesi + fener hüzmesi
      const moonGrad = ctx.createRadialGradient(w * 0.22, h * 0.15, 10, w * 0.22, h * 0.15, w * 0.65);
      if (beat.grade === 'coldBlue') {
        moonGrad.addColorStop(0, 'rgba(130, 175, 225, 0.26)');
        moonGrad.addColorStop(1, 'rgba(12, 18, 28, 0)');
      } else if (beat.grade === 'raidRed') {
        const flash = 0.2 + Math.max(0, Math.sin(t * 7)) * 0.18;
        moonGrad.addColorStop(0, `rgba(225, 75, 55, ${flash})`);
        moonGrad.addColorStop(1, 'rgba(20, 10, 10, 0)');
      } else if (beat.grade === 'memorialMono') {
        moonGrad.addColorStop(0, 'rgba(180, 185, 195, 0.18)');
        moonGrad.addColorStop(1, 'rgba(10, 12, 16, 0)');
      } else {
        moonGrad.addColorStop(0, 'rgba(240, 165, 85, 0.22)');
        moonGrad.addColorStop(1, 'rgba(18, 14, 10, 0)');
      }
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, w, h);

      // Soba titreyen turuncu ışık
      if (beat.heaterLit) {
        const flicker = 0.24 + Math.sin(t * 5.2) * 0.04 + Math.cos(t * 11.7) * 0.025;
        const stoveGrad = ctx.createRadialGradient(w * 0.72, h * 0.68, 8, w * 0.72, h * 0.68, w * 0.42);
        stoveGrad.addColorStop(0, `rgba(255, 145, 55, ${flicker})`);
        stoveGrad.addColorStop(0.5, `rgba(220, 95, 30, ${flicker * 0.45})`);
        stoveGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = stoveGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // El feneri konik hüzmesi (keşif dönüşü ve baskın sahnelerinde)
      if (beat.kind === 'morningReturn' || beat.kind === 'raidOutcome') {
        const sweep = Math.sin(t * 1.4) * 28;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(w * 0.34, h * 0.56);
        ctx.lineTo(w * 0.78, h * 0.32 + sweep);
        ctx.lineTo(w * 0.78, h * 0.72 + sweep);
        ctx.closePath();
        const beam = ctx.createLinearGradient(w * 0.34, h * 0.56, w * 0.78, h * 0.52);
        beam.addColorStop(0, 'rgba(255, 225, 165, 0.24)');
        beam.addColorStop(1, 'rgba(255, 225, 165, 0)');
        ctx.fillStyle = beam;
        ctx.fill();
        ctx.restore();
      }

      // 2. Kar parçacıkları veya sıcak kül/kıvılcım
      const isSnowing = beat.snowCm > 0 || beat.outdoorTemp <= 0 || beat.kind === 'winterPhaseChange';
      for (const f of flakes) {
        f.x += f.vx + Math.sin(t + f.y * 0.02) * 0.35;
        f.y += f.vy;
        if (f.x > w) f.x = 0;
        if (f.x < 0) f.x = w;
        if (f.y > h) f.y = 0;
        if (f.y < 0) f.y = h;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isSnowing
          ? `rgba(225, 238, 255, ${f.alpha})`
          : `rgba(255, 185, 110, ${f.alpha * 0.75})`;
        ctx.fill();
      }

      // 3. Karakalem tarama (crosshatch) çizgileri — oyunun karakalem kimliğini 3D sinematiğe taşır
      ctx.strokeStyle = 'rgba(18, 16, 14, 0.16)';
      ctx.lineWidth = 1;
      for (let x = -h; x < w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.45, h);
        ctx.stroke();
      }

      frameId = window.requestAnimationFrame(draw);
    };

    frameId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frameId);
  }, [beat]);

  return <canvas ref={canvasRef} className="cinematic-atmo-canvas" aria-hidden="true" />;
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
  const beat = scenes[index];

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

  // Otomatik ilerleme sayacı (5–10 sn)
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

  if (!beat) return null;

  const bgImage =
    beat.kind === 'winterPhaseChange' || beat.kind === 'seasonEnd'
      ? SCENE_ILLUSTRATIONS.cityTacticalMap
      : SCENE_ILLUSTRATIONS.shelterCutawayBackdrop;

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
        <div className={`cinematic-camera-rig move-${beat.cameraMove}`}>
          <img
            src={bgImage}
            alt=""
            className="cinematic-backdrop-img"
            referrerPolicy="no-referrer"
          />

          {/* Soğuk evde buğu / sıcak evde kehribar ışık katmanı */}
          <div
            className={`cinematic-room-glow ${
              beat.heaterLit ? 'is-warm-lit' : beat.roomTemp <= 4 ? 'is-freezing-frost' : ''
            }`}
            aria-hidden="true"
          />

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

          {/* Gerçek Karakterler, Zemin Sahnesi, Yaraları ve Canlı Hareketleri */}
          <div className="cinematic-floor-shadow-band" aria-hidden="true" />
          <div className="cinematic-actors-row">
            {beat.characters.map((c, idx) => {
              const isHurt = c.wound > 0 || c.health < 55;
              const isCold = beat.outdoorTemp <= 2 || beat.snowCm > 0;
              const walkingIn = beat.kind === 'morningReturn' && progress < 38;
              const pose =
                beat.kind === 'raidOutcome'
                  ? 'guard'
                  : walkingIn
                    ? 'walk'
                    : beat.kind === 'morningReturn'
                      ? 'scavenge'
                      : beat.kind === 'structureBuilt'
                        ? 'craft'
                        : beat.heaterLit
                          ? 'warm'
                          : 'rest';
              const gait = isHurt ? 'limp' : c.illness > 0 || beat.roomTemp <= 2 ? 'shiver' : beat.roomTemp <= 6 ? 'slouch' : 'normal';
              return (
                <div
                  key={c.id}
                  className={`cinematic-actor-slot ${isHurt ? 'is-limping' : ''} ${walkingIn ? 'is-entering' : ''}`}
                  style={{ animationDelay: `${idx * 140}ms` }}
                >
                  <div className="cinematic-actor-figure">
                    <SurvivorActorFigure
                      character={c}
                      pose={pose}
                      gait={gait}
                      winter={isCold}
                    />
                  </div>
                  <div className="cinematic-actor-tag">
                    <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" referrerPolicy="no-referrer" />
                    <span>{c.name}</span>
                    {c.wound > 0 && <em className="cinematic-actor-wound">Yaralı</em>}
                    {c.illness > 0 && <em className="cinematic-actor-cold">Üşütmüş</em>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hacimsel Sis, Kar, Işık Hüzmesi ve Karakalem Shader Tuvali */}
        <CinematicAtmosphereCanvas beat={beat} />

        {/* Vinyet, Film Greni ve Sığ Alan Derinliği (DOF) */}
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
