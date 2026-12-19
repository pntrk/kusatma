// Kuşatma v2: ekran akışı. Başlık → sabah → gündüz → akşam → gece → sabah ... → son.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { musicEnabled, onMusicChange, setMusicEnabled, setMusicMood, type MusicMood } from '../../src/music';
import { installAudioUnlock, installUiSounds, onSoundChange, play, setSoundEnabled, soundEnabled } from '../../src/sound';
import { PEOPLE, SEASON_DAYS } from '../rules/content';
import { score } from '../rules/engine';
import type { GameState } from '../rules/types';
import { ART, shelterArt } from './art';
import { CityMap } from './CityMap';
import { Morning } from './Morning';
import { Night } from './Night';
import { personEpilogue, seasonSummary } from './epilogue';
import { Portrait } from './parts';
import { Shelter } from './Shelter';
import { hasSave, useGame } from './store';

export function App() {
  const g = useGame();
  const { state: s, screen } = g;

  useEffect(() => {
    const a = installUiSounds();
    const b = installAudioUnlock();
    return () => {
      a();
      b();
    };
  }, []);
  const mood: MusicMood = screen === 'title' || screen === 'end' || !s || s.over ? 'theme' : screen === 'night' ? 'night' : 'day';
  useEffect(() => setMusicMood(mood), [mood]);

  let body;
  if (screen === 'title' || !s) body = <Title onStart={g.start} onResume={g.resume} canResume={hasSave()} />;
  else if (screen === 'end' || s.over) body = <End s={s} onRestart={() => g.setScreen('title')} />;
  else if (screen === 'morning')
    body = (
      <Morning
        s={s}
        lastNight={g.lastNight}
        onChooseLaw={(law) => g.dispatch({ type: 'chooseLaw', law })}
        onChooseEvent={(choice) => g.dispatch({ type: 'chooseEvent', choice })}
        onStart={() => g.setScreen('day')}
      />
    );
  else if (screen === 'day') body = <Shelter s={s} dispatch={g.dispatch} onEvening={() => g.setScreen('evening')} />;
  else if (screen === 'evening')
    body = (
      <CityMap
        s={s}
        dispatch={g.dispatch}
        onBack={() => g.setScreen('day')}
        onNight={() => {
          if (g.dispatch({ type: 'endDay' })) {
            play('night');
            g.setScreen('night');
          }
        }}
      />
    );
  else if (screen === 'night' && g.nightPrev) body = <Night prev={g.nightPrev} s={s} lastNight={g.lastNight} onDone={() => g.setScreen(s.over ? 'end' : 'morning')} />;
  else body = null;

  return (
    <div className="v2-app">
      {body}
      {g.toast && <div className="v2-toast" role="status">{g.toast}</div>}
      <AudioToggles />
    </div>
  );
}

function Title({ onStart, onResume, canResume }: { onStart: (d: GameState['difficulty']) => void; onResume: () => void; canResume: boolean }) {
  const [diff, setDiff] = useState<GameState['difficulty']>('normal');
  return (
    <div className="v2-screen v2-title" style={{ backgroundImage: `url(${shelterArt(1)})` }}>
      <div className="v2-title-veil" />
      <div className="v2-title-box">
        <span className="v2-eyebrow">Yeni sürüm önizlemesi</span>
        <h1>KUŞATMA</h1>
        <p className="v2-title-lead">Bir bodrum, bir kış, bir avuç insan. Ateşkese otuz gün var. Her gün kimin ne yapacağına, her gece kimin dışarı çıkacağına sen karar veriyorsun.</p>
        <div className="v2-seg is-diff">
          {(['easy', 'normal', 'hard'] as const).map((d) => (
            <button key={d} className={diff === d ? 'is-on' : ''} onClick={() => setDiff(d)}>
              {{ easy: 'Kolay', normal: 'Normal', hard: 'Zor' }[d]}
            </button>
          ))}
        </div>
        <div className="v2-title-actions">
          <button className="v2-btn is-primary is-big" onClick={() => onStart(diff)}>Yeni kuşatma</button>
          {canResume && <button className="v2-btn is-big" onClick={onResume}>Kaldığın yerden</button>}
        </div>
        <ol className="v2-howto">
          <li><b>Sabah</b> gece ne olduğunu öğren, gelen olaya karar ver.</li>
          <li><b>Gündüz</b> herkese tek bir iş ver: eller hiçbir zaman yetmez.</li>
          <li><b>Akşam</b> kimin, nereye, nasıl çıkacağını seç. Olasılıklar açıkça yazılı.</li>
          <li><b>Gece</b> sonucu izle. Kaybedilen kaynak değil, insandır.</li>
        </ol>
      </div>
    </div>
  );
}

function End({ s, onRestart }: { s: GameState; onRestart: () => void }) {
  const won = s.over === 'ceasefire';
  return (
    <div className="v2-screen v2-end" style={{ backgroundImage: `url(${won ? ART.endingHope : ART.endingSilence})` }}>
      <div className="v2-title-veil" />
      <div className="v2-title-box">
        <span className="v2-eyebrow">{won ? `${SEASON_DAYS}. gün` : `${s.day}. gün`}</span>
        <h1>{won ? 'Ateşkes' : 'Sessizlik'}</h1>
        <p className="v2-title-lead">
          {won
            ? 'Sabah telsizden ateşkes ilan edildi. Bodrumun kapısını ilk kez korkmadan açtınız.'
            : 'Bodrumdan artık ses gelmiyor. Komşular bir süre kapıyı çaldı, sonra vazgeçti.'}
        </p>
        <ul className="v2-epilogue">
          {s.people.map((p) => (
            <li key={p.id} className={p.status === 'ok' ? '' : 'is-gone'}>
              <Portrait p={p} size={56} />
              <span>
                <b>{p.name}</b>
                <small>{PEOPLE[p.id].role}</small>
                <em>{personEpilogue(s, p)}</em>
              </span>
            </li>
          ))}
        </ul>
        <div className="v2-summary">
          {seasonSummary(s).map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
        <p className="v2-muted">Puan: {score(s)} · Sorunsuz sefer {s.stats.tripsOk} · Püskürtülen baskın {s.stats.raidsRepelled}</p>
        <button className="v2-btn is-primary is-big" onClick={onRestart}>Yeni kuşatma</button>
      </div>
    </div>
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
