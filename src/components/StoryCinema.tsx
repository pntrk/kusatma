// Hikâye Bölüm Sinematikleri ve 4 Dallanan Oyun Sonu Ekranı
import {
  ARCHETYPES,
  STORY_CHAPTERS,
  activeCharacters,
  computeBranchingEnding,
  type ChapterId,
  type EndingId,
  type GameState,
} from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPE_PORTRAITS, CHAPTER_IMAGES, ENDING_IMAGES } from '../art';
import { SceneCanvas } from '../scene/SceneCanvas';
import { storySceneSpec } from '../scene/prologueScene';
import type { StoryMood } from '../stories';
import { resolveActorGait } from './LivingActors';
import { SurvivorActorFigure } from './SurvivorFigure';

const ENDING_MOODS: Record<EndingId, StoryMood> = {
  hope: 'rain',
  ironFist: 'fire',
  ashes: 'ash',
  silence: 'snow',
};

/** Dönüm noktası bölüm sinematiği (İlk Baskın, Kış Bastırıyor, Cephe Yaklaşıyor, Demir Köprü) */
export function ChapterCinema({
  chapterId,
  onDone,
}: {
  chapterId: ChapterId;
  onDone: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const [par, setPar] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const chapter = STORY_CHAPTERS[chapterId];
  const spec = useMemo(() => storySceneSpec(chapter.mood), [chapter.mood]);

  const finish = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onDone, 480);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    document.body.classList.add('no-scroll');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, []);

  return (
    <div
      className={`prologue chapter-cinema ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={chapter.title}
      onPointerMove={(e) => {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        setPar({ x: (e.clientX / w - 0.5) * 2, y: (e.clientY / h - 0.5) * 2 });
      }}
      style={{ ['--pl-px' as string]: par.x.toFixed(3), ['--pl-py' as string]: par.y.toFixed(3) }}
    >
      <div className="pl-letterbox top" aria-hidden="true" />
      <div className="pl-letterbox bottom" aria-hidden="true" />
      <div className="pl-stage" ref={shakeRef} onClick={finish}>
        <div className="pl-scene is-in" data-kb="0">
          <div className="pl-kenburns">
            <img className="pl-photo" src={CHAPTER_IMAGES[chapterId]} alt="" draggable={false} />
          </div>
          <SceneCanvas spec={spec} shakeTarget={shakeRef} className="pl-fx" />
        </div>
        <div className="pl-vignette" aria-hidden="true" />
        <div className="pl-grain" aria-hidden="true" />
      </div>

      <div className="pl-text chapter-text" aria-live="polite">
        <div className="pl-eyebrow mono">{chapter.eyebrow}</div>
        <h2 className="pl-title">{chapter.title}</h2>
        {chapter.lines.map((line, i) => (
          <p key={i} className="pl-line" style={{ ['--i' as string]: i }}>
            {line}
          </p>
        ))}
        <div className="ch-tactical-note" style={{ ['--i' as string]: chapter.lines.length }}>
          <span className="mono">TAKTİK NOT</span>
          <p>{chapter.tacticalNote}</p>
        </div>
        <div className="pl-controls">
          <button type="button" className="primary pl-go" onClick={finish} autoFocus>
            Sığınağa dön
          </button>
        </div>
      </div>
    </div>
  );
}

/** 4 Dallanan Son ve Kişiselleştirilmiş Karakter Epilogları */
export function EndingCinema({
  state,
  onRestart,
}: {
  state: GameState;
  onRestart: () => void;
}) {
  const ending = useMemo(() => computeBranchingEnding(state), [state]);
  const survivors = activeCharacters(state);
  const spec = useMemo(() => storySceneSpec(ENDING_MOODS[ending.id]), [ending.id]);
  const score = state.gameOver?.score ?? 0;

  useEffect(() => {
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, []);

  return (
    <div
      className={`modal-backdrop ending-backdrop ending-${ending.id}`}
      role="dialog"
      aria-modal="true"
      aria-label={ending.title}
    >
      <article className="modal ending-modal">
        <header className="ending-stage">
          <div className="ending-art-wrap">
            <img
              className="ending-art"
              src={ENDING_IMAGES[ending.id]}
              alt={ending.title}
              draggable={false}
            />
          </div>
          <SceneCanvas spec={spec} className="pl-fx" />
          <div className="pl-grain" aria-hidden="true" />
          <div className="ending-scrim" aria-hidden="true" />
          {survivors.length > 0 && (
            <div
              className={`ending-survivors-row ${
                ending.id === 'hope'
                  ? 'lit-warm'
                  : ending.id === 'ironFist'
                    ? 'lit-fire-night'
                    : ending.id === 'silence'
                      ? 'lit-cold'
                      : 'lit-dark'
              }`}
              aria-hidden="true"
            >
              {survivors.slice(0, 4).map((c, idx) => (
                <div
                  key={c.id}
                  className={`ending-survivor-slot ${idx % 2 === 1 ? 'facing-left' : ''}`}
                  style={{ ['--enter-delay' as string]: `${220 + idx * 140}ms` }}
                >
                  <SurvivorActorFigure
                    character={c}
                    pose={ending.id === 'ironFist' ? 'guard' : idx === 1 ? 'chat' : 'rest'}
                    gait={resolveActorGait(c)}
                    winter={ending.id === 'silence'}
                  />
                </div>
              ))}
            </div>
          )}
          <div className="ending-headline">
            <span className="gameover-eyebrow mono">{ending.eyebrow}</span>
            <h2>{ending.title}</h2>
            <p className="ending-subtitle">{ending.subtitle}</p>
          </div>
        </header>

        <div className="ending-body">
          <div className="ending-paragraphs">
            {ending.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <div className="score-grid ending-scores">
            <div>
              <span className="muted small">Hayatta kalan</span>
              <strong>{survivors.length}</strong>
            </div>
            <div>
              <span className="muted small">Yardım edilen</span>
              <strong>{state.helped}</strong>
            </div>
            <div>
              <span className="muted small">Vicdan kaydı</span>
              <strong className={state.moralRecord >= 0 ? 'good-text' : 'bad-text'}>
                {state.moralRecord >= 0 ? `+${state.moralRecord}` : state.moralRecord}
              </strong>
            </div>
            <div>
              <span className="muted small">Sezon puanı</span>
              <strong>{score}</strong>
            </div>
          </div>

          {ending.epilogues.length > 0 && (
            <section className="ending-epilogues" aria-label="Ekip kaderleri">
              <h3 className="mono small muted">EKİBİN KADERİ</h3>
              <ul className="ending-epilogue-list">
                {ending.epilogues.map((ep) => (
                  <li key={ep.charId} className={`ending-epilogue-item ${ep.status}`}>
                    <img src={ARCHETYPE_PORTRAITS[ep.archetype]} alt={ep.name} />
                    <div>
                      <div className="ending-ep-head">
                        <strong>{ep.name}</strong>
                        <span className="small muted">{ARCHETYPES[ep.archetype].name}</span>
                        <span className={`ending-status ${ep.status}`}>
                          {ep.status === 'active'
                            ? 'Hayatta kaldı'
                            : ep.status === 'dead'
                              ? 'Hayatını kaybetti'
                              : 'Ayrıldı'}
                        </span>
                      </div>
                      <p className="ending-ep-line">{ep.line}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="ending-actions">
            <button type="button" className="primary" onClick={onRestart} autoFocus>
              Yeni Sezon Başlat
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
