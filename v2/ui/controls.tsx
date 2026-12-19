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
      <button aria-pressed={music} title={music ? 'Müziği kapat' : 'Müziği aç'} onClick={() => setMusicEnabled(!music)}>
        ♪
        <span className="v2-sr">Müzik</span>
      </button>
      <button aria-pressed={sound} title={sound ? 'Sesleri kapat' : 'Sesleri aç'} onClick={() => setSoundEnabled(!sound)}>
        {sound ? '🔊' : '🔇'}
        <span className="v2-sr">Ses</span>
      </button>
    </div>
  );
}
