// Önsöz: yeni oyunun başında şehrin nasıl kuşatıldığını anlatan, atlanabilir hareketli sahneler.
// Sahne kendiliğinden ilerler; dokunmak, Boşluk/Enter/→ bir sonrakine geçer, Esc atlar.
import { activeCharacters, type GameState } from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPE_PORTRAITS, SCENE_ILLUSTRATIONS } from '../art';
import { SceneCanvas } from '../scene/SceneCanvas';
import { prologueSceneSpec } from '../scene/prologueScene';
import { shelterInput, shelterSceneSpec } from '../scene/shelterScene';
import { CHARACTER_STORIES, PROLOGUE, type PrologueScene } from '../stories';
import { resolveActorGait } from './LivingActors';
import { SurvivorActorFigure } from './SurvivorFigure';
import { ArtDefs, PrologueArt } from './prologueArt';

const KEY = 'kusatma/prologue-seen';

/** Önsöz bu tarayıcıda hiç izlendi mi? İzlenmediyse ilk oyunda kendiliğinden açılır. */
export function prologueSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

export function markPrologueSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* depolama kapalı: yalnızca bu oturum */
  }
}

/** Sahnenin ekranda kalma süresi: okuma hızına göre. */
export function sceneDuration(scene: PrologueScene, extra = 0): number {
  const chars = scene.lines.join(' ').length;
  return Math.round(4200 + chars * 42 + extra);
}

function Stage({ scene, state, shake }: { scene: PrologueScene; state: GameState; shake: React.RefObject<HTMLDivElement | null> }) {
  const spec = useMemo(
    () => (scene.id === 'shelter' ? shelterSceneSpec(shelterInput(state, true)) : prologueSceneSpec(scene.id)),
    // Sığınak sahnesi oyun durumundan bir kez okunur
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene.id],
  );
  const crew = useMemo(() => (scene.id === 'shelter' ? activeCharacters(state).slice(0, 4) : []), [scene.id, state]);
  const slots = [
    { x: 56, y: 83.8, left: false, pose: 'warm' as const },
    { x: 65, y: 82.9, left: true, pose: 'chat' as const },
    { x: 74, y: 84.1, left: true, pose: 'rest' as const },
    { x: 82, y: 83.2, left: true, pose: 'guard' as const },
  ];
  return (
    <>
      <div className="pl-kenburns">
        {scene.id === 'shelter' ? (
          <>
            <img className="pl-photo" src={SCENE_ILLUSTRATIONS.shelterCutawayBackdrop} alt="" />
            {crew.length > 0 && (
              <div className="pl-shelter-actors lit-warm" aria-hidden="true">
                {crew.map((c, idx) => {
                  const s = slots[idx] ?? slots[0]!;
                  return (
                    <div
                      key={c.id}
                      className={`pl-shelter-actor ${s.left ? 'facing-left' : ''}`}
                      style={{
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        zIndex: Math.round(s.y * 10),
                        ['--enter-delay' as string]: `${350 + idx * 180}ms`,
                      }}
                    >
                      <SurvivorActorFigure character={c} pose={s.pose} gait={resolveActorGait(c)} winter={false} indoorCalm />
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <svg className="pl-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <ArtDefs />
            <PrologueArt id={scene.id} />
          </svg>
        )}
      </div>
      <SceneCanvas spec={spec} shakeTarget={shake} className="pl-fx" />
    </>
  );
}

export function Prologue({ state, onDone }: { state: GameState; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [par, setPar] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const shake = useRef<HTMLDivElement | null>(null);
  const scene = PROLOGUE[index]!;
  const last = index === PROLOGUE.length - 1;
  const crew = activeCharacters(state);
  const duration = sceneDuration(scene, scene.id === 'shelter' ? crew.length * 2200 : 0);

  const finish = () => {
    if (closing) return;
    markPrologueSeen();
    setClosing(true);
    window.setTimeout(onDone, 600);
  };

  const next = () => {
    if (last) return finish();
    setLeaving(index);
    setIndex((i) => Math.min(PROLOGUE.length - 1, i + 1));
  };
  const nextRef = useRef(next);
  nextRef.current = next;
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Geçişte eski sahne yavaşça kararır
  useEffect(() => {
    if (leaving === null) return;
    const t = window.setTimeout(() => setLeaving(null), 1100);
    return () => window.clearTimeout(t);
  }, [leaving]);

  // Kendiliğinden ilerleme (son sahnede durur, oyuncu "Sığınağa in" der)
  useEffect(() => {
    if (last) return;
    const t = window.setTimeout(() => nextRef.current(), duration);
    return () => window.clearTimeout(t);
  }, [index, last, duration]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishRef.current();
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        nextRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = leaving !== null ? [leaving, index] : [index];

  return (
    <div
      className={`prologue ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Önsöz: şehir kuşatma altında"
      onPointerMove={(e) => {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        setPar({ x: (e.clientX / w - 0.5) * 2, y: (e.clientY / h - 0.5) * 2 });
      }}
      style={{ ['--pl-px' as string]: par.x.toFixed(3), ['--pl-py' as string]: par.y.toFixed(3) }}
    >
      <div className="pl-letterbox top" aria-hidden="true" />
      <div className="pl-letterbox bottom" aria-hidden="true" />
      <div className="pl-stage" ref={shake} onClick={next} data-scene={scene.id}>
        {shown.map((i) => (
          <div key={PROLOGUE[i]!.id} className={`pl-scene ${i === index ? 'is-in' : 'is-out'}`} data-kb={i % 3}>
            <Stage scene={PROLOGUE[i]!} state={state} shake={shake} />
          </div>
        ))}
        <div className="pl-vignette" aria-hidden="true" />
        <div className="pl-grain" aria-hidden="true" />
      </div>

      <div className="pl-text" key={scene.id} aria-live="polite">
        <div className="pl-eyebrow mono">{scene.eyebrow}</div>
        <h2 className="pl-title">{scene.title}</h2>
        {scene.lines.map((line, i) => (
          <p key={i} className="pl-line" style={{ ['--i' as string]: i }}>
            {line}
          </p>
        ))}
        {scene.id === 'shelter' && (
          <ul className="pl-crew">
            {crew.map((c, i) => (
              <li key={c.id} style={{ ['--i' as string]: i + scene.lines.length }}>
                <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                <div>
                  <strong>{c.name}</strong>
                  <span>{CHARACTER_STORIES[c.archetype].hook}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="pl-controls">
          <ol className="pl-progress" aria-label={`Sahne ${index + 1} / ${PROLOGUE.length}`}>
            {PROLOGUE.map((p, i) => (
              <li key={p.id} className={i < index ? 'done' : i === index ? 'now' : ''}>
                {i === index && !last && <span key={index} style={{ animationDuration: `${duration}ms` }} />}
              </li>
            ))}
          </ol>
          {last ? (
            <button type="button" className="primary pl-go" onClick={finish} autoFocus>
              Sığınağa in
            </button>
          ) : (
            <>
              <button type="button" className="small pl-skip" onClick={finish}>
                Atla
              </button>
              <button type="button" className="small primary" onClick={next}>
                İleri
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
