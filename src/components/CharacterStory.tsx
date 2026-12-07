// Karakter hikâyesi: portre, hikâyenin geçtiği yerin canlı sahnesi ve üç bölüm.
import { ARCHETYPES, type ArchetypeId } from '@kusatma/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES } from '../art';
import { useLatest, usePresence } from '../fx';
import { SceneCanvas } from '../scene/SceneCanvas';
import { storySceneSpec } from '../scene/prologueScene';
import { CHARACTER_STORIES } from '../stories';

export interface StoryTarget {
  name: string;
  archetype: ArchetypeId;
  age: number;
}

export function CharacterStory({ who, onClose, closing }: { who: StoryTarget; onClose: () => void; closing?: boolean }) {
  const story = CHARACTER_STORIES[who.archetype];
  const [chapter, setChapter] = useState(0);
  const shake = useRef<HTMLDivElement | null>(null);
  const spec = useMemo(() => storySceneSpec(story.mood), [story.mood]);
  const ch = story.chapters[chapter]!;
  const last = chapter === story.chapters.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Altındaki çekmece de Esc dinliyor: yalnızca hikâye kapansın
        e.stopImmediatePropagation();
        onClose();
      }
      else if (e.key === 'ArrowRight') setChapter((c) => Math.min(2, c + 1));
      else if (e.key === 'ArrowLeft') setChapter((c) => Math.max(0, c - 1));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className={`modal-backdrop story-backdrop ${closing ? 'is-closing' : ''}`} onClick={onClose}>
      <div
        className="modal story"
        role="dialog"
        aria-modal="true"
        aria-label={`${who.name}: hikâyesi`}
        onClick={(e) => e.stopPropagation()}
        data-mood={story.mood}
      >
        <div className="story-stage" ref={shake}>
          <img className="story-place" src={LOCATION_IMAGES[story.place]} alt="" />
          <SceneCanvas spec={spec} shakeTarget={shake} />
          <div className="story-shade" aria-hidden="true" />
          <figure className="story-portrait">
            <img src={ARCHETYPE_PORTRAITS[who.archetype]} alt={who.name} />
          </figure>
          <div className="story-name">
            <span className="mono">{ARCHETYPES[who.archetype].name.toUpperCase()}</span>
            <strong>{who.name}</strong>
            <span>{who.age} yaş</span>
          </div>
          <button type="button" className="story-close" onClick={onClose} aria-label="Kapat">
            ✕
          </button>
        </div>
        <div className="story-body">
          <ol className="story-tabs" role="tablist">
            {story.chapters.map((c, i) => (
              <li key={c.title}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={i === chapter}
                  className={i === chapter ? 'now' : i < chapter ? 'done' : ''}
                  onClick={() => setChapter(i)}
                >
                  {c.title}
                </button>
              </li>
            ))}
          </ol>
          <p className="story-text" key={chapter}>
            {ch.text}
          </p>
          <p className="story-keepsake small muted">
            <span aria-hidden="true">✎</span> Yanında taşıdığı: {story.keepsake.toLocaleLowerCase('tr')}
          </p>
          <div className="story-actions">
            <button type="button" className="small" onClick={() => setChapter((c) => c - 1)} disabled={chapter === 0}>
              Önceki
            </button>
            {last ? (
              <button type="button" className="small primary" onClick={onClose}>
                Sığınağa dön
              </button>
            ) : (
              <button type="button" className="small primary" onClick={() => setChapter((c) => c + 1)}>
                Sonraki
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Bileşenlerin hikâye açması için küçük kanca: açılış/kapanış animasyonu dahil. */
export function useStory() {
  const [who, setWho] = useState<StoryTarget | null>(null);
  const presence = usePresence(!!who, 260);
  const shown = useLatest(who);
  return {
    open: (t: StoryTarget) => setWho(t),
    node:
      presence.mounted && shown && typeof document !== 'undefined'
        ? createPortal(<CharacterStory who={shown} closing={presence.closing} onClose={() => setWho(null)} />, document.body)
        : null,
  };
}
