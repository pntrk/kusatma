// Nav'daki hoparlör düğmesi ve açılır ses menüsü: müzik ve efektler için ayrı
// aç/kapa ve ses düzeyi. Ayarlar localStorage'da kalır (sound.ts, music.ts).

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { musicEnabled, musicVolume, onMusicChange, previewMusic, setMusicEnabled, setMusicVolume } from '../music';
import { onSoundChange, play, setSoundEnabled, setSoundVolume, soundEnabled, soundVolume } from '../sound';

function useAudioSettings() {
  const music = useSyncExternalStore(onMusicChange, () => `${musicEnabled()}|${musicVolume()}`);
  const sfx = useSyncExternalStore(
    (l) => onSoundChange(() => l()),
    () => `${soundEnabled()}|${soundVolume()}`,
  );
  const [mOn, mVol] = music.split('|');
  const [sOn, sVol] = sfx.split('|');
  return { musicOn: mOn === 'true', musicVol: Number(mVol), sfxOn: sOn === 'true', sfxVol: Number(sVol) };
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      <path
        d={muted ? 'M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Zm11.5 0 5 5m0-5-5 5' : 'M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Zm11 0a4 4 0 0 1 0 5m2.5-8a7.5 7.5 0 0 1 0 11'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Row({
  label,
  hint,
  on,
  vol,
  onToggle,
  onVolume,
  onRelease,
}: {
  label: string;
  hint: string;
  on: boolean;
  vol: number;
  onToggle: () => void;
  onVolume: (v: number) => void;
  onRelease?: () => void;
}) {
  const id = `snd-${label}`;
  return (
    <div className={`snd-row ${on ? '' : 'is-off'}`}>
      <div className="snd-head">
        <div>
          <div className="snd-label" id={id}>
            {label}
          </div>
          <div className="snd-hint">{hint}</div>
        </div>
        <button type="button" className="toggle small" aria-pressed={on} aria-labelledby={id} onClick={onToggle}>
          <span className="toggle-switch" aria-hidden="true" />
          {on ? 'Açık' : 'Kapalı'}
        </button>
      </div>
      <input
        type="range"
        className="snd-range"
        min={0}
        max={100}
        step={5}
        value={Math.round(vol * 100)}
        disabled={!on}
        aria-label={`${label} ses düzeyi`}
        style={{ ['--v' as string]: `${Math.round(vol * 100)}%` }}
        onChange={(e) => onVolume(Number(e.target.value) / 100)}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
      />
    </div>
  );
}

export function SoundButton() {
  const s = useAudioSettings();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const muted = !s.musicOn && !s.sfxOn;

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const place = () => {
      const r = btn.current!.getBoundingClientRect();
      const w = Math.min(300, window.innerWidth - 16);
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w));
      const below = r.bottom + 8;
      // Telefonda nav altta olabilir: sığmıyorsa düğmenin üstüne aç
      const h = pop.current?.offsetHeight ?? 220;
      const top = below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : below;
      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="nav-sound nav-tool"
        data-muted={muted}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        title="Ses ayarları: müzik ve efektler"
        aria-label={muted ? 'Ses kapalı, ayarlar' : 'Ses ayarları'}
      >
        <SpeakerIcon muted={muted} />
      </button>
      {open &&
        createPortal(
          <div
            ref={pop}
            className="snd-pop"
            role="dialog"
            aria-label="Ses ayarları"
            style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden' }}
          >
            <Row
              label="Müzik"
              hint="Oyun boyunca: jenerik, gün içi alt tema, önsöz ve gece"
              on={s.musicOn}
              vol={s.musicVol}
              onToggle={() => {
                const on = !s.musicOn;
                setMusicEnabled(on);
                if (on) previewMusic();
              }}
              onVolume={setMusicVolume}
              onRelease={previewMusic}
            />
            <Row
              label="Efektler"
              hint="Düğme, gece ve sabah sesleri"
              on={s.sfxOn}
              vol={s.sfxVol}
              onToggle={() => setSoundEnabled(!s.sfxOn)}
              onVolume={setSoundVolume}
              onRelease={() => play('toggle')}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
