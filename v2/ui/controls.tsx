// Müzik, ses ve yardım düğmeleri: üst çubukta ya da köşede.
import { useSyncExternalStore } from 'react';
import { musicEnabled, onMusicChange, setMusicEnabled } from '../../src/music';
import { onSoundChange, setSoundEnabled, soundEnabled } from '../../src/sound';
import { HelpButton } from './guide';

export function Controls({ help = true }: { help?: boolean }) {
  return (
    <span className="v2-controls">
      <AudioToggles />
      {help && <HelpButton />}
    </span>
  );
}

function AudioToggles() {
  const music = useSyncExternalStore(onMusicChange, musicEnabled);
  const sound = useSyncExternalStore((l) => onSoundChange(() => l()), soundEnabled);
  return (
    <div className="v2-audio">
      <button
        type="button"
        className={`v2-audio-btn is-music ${music ? 'is-on' : 'is-off'}`}
        data-audio-toggle="music"
        aria-pressed={music}
        aria-label={music ? 'Müziği kapat' : 'Müziği aç'}
        title={music ? 'Müziği kapat' : 'Müziği aç'}
        onClick={() => setMusicEnabled(!music)}
      >
        <span aria-hidden="true">♪</span>
        <span className="v2-sr">{music ? 'Müzik açık' : 'Müzik kapalı'}</span>
      </button>
      <button
        type="button"
        className={`v2-audio-btn is-sound ${sound ? 'is-on' : 'is-off'}`}
        data-audio-toggle="sound"
        aria-pressed={sound}
        aria-label={sound ? 'Sesleri kapat' : 'Sesleri aç'}
        title={sound ? 'Sesleri kapat' : 'Sesleri aç'}
        onClick={() => setSoundEnabled(!sound)}
      >
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
        <span className="v2-sr">{sound ? 'Sesler açık' : 'Sesler kapalı'}</span>
      </button>
    </div>
  );
}
