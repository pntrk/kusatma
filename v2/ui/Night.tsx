// Gece: kısa bir sinematik. Yaklaşma → sonuç (damgalı) → varsa baskın → sabah.
// Sesler eski oyunun Web Audio efektlerinden gelir; metin daktiloyla akar.
import { useEffect, useMemo, useState } from 'react';
import { LOCATIONS, phaseOf } from '../rules/content';
import type { GameState, LogEntry } from '../rules/types';
import { play, type SoundCue } from '../../src/sound';
import { locationArt, shelterArt } from './art';
import { Figure } from './Figure';
import { Tip } from './guide';

type Outcome = 'ok' | 'wounded' | 'caught' | 'repelled' | 'lost';
type Beat = { kind: 'approach' | 'trip' | 'raid' | 'quiet'; title: string; clock: string; lines: string[]; outcome?: Outcome; cue?: SoundCue };

const STAMP: Record<Outcome, string> = {
  ok: 'Sorunsuz döndüler',
  wounded: 'Yaralı döndüler',
  caught: 'Yakalandılar',
  repelled: 'Püskürtüldü',
  lost: 'Baskın kaybedildi',
};

const firstName = (n: string) => (n.startsWith('Dr. ') ? n.split(' ').slice(0, 2).join(' ') : n.split(' ')[0]!);

function approachLines(prev: GameState): string[] {
  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const names = team.map((p) => firstName(p.name)).join(' ve ');
  const t = prev.night.target;
  const lines: string[] = [];
  const two = team.length > 1;
  if (prev.night.approach === 'fast')
    lines.push(`${names} ana caddeden koşarak ${two ? 'geçtiler' : 'geçti'}. Zaman kazandılar ama botların sesi duvarlara çarpıp geri döndü.`);
  else lines.push(`${names} arka sokaklardan, duvar diplerinden ${two ? 'ilerlediler' : 'ilerledi'}. Her köpek havlamasında durup ${two ? 'beklediler' : 'bekledi'}.`);
  if (t?.kind === 'loc') {
    const c = LOCATIONS[t.id].controller;
    lines.push(
      c === 'military'
        ? 'Uzakta bir projektör sokağı tarıyordu. Kontrol noktasından telsiz cızırtısı geliyordu.'
        : c === 'gang'
          ? 'Köşede bir varilde ateş yanıyordu. Çetenin gözcüleri oralarda bir yerde olmalıydı.'
          : 'Etrafta kimse görünmüyordu. Bu da insanı ayrıca tedirgin ediyordu.',
    );
  } else if (t?.kind === 'shelter') {
    lines.push('Komşu sığınağın kapısının altından mum ışığı sızıyordu. İçeriden alçak sesler geliyordu.');
  }
  if (phaseOf(prev.day) === 'winter') lines.push('Kar ayak seslerini yuttu, ama arkalarında iz bıraktı.');
  return lines;
}

function outcomeOf(prev: GameState, s: GameState): { trip?: Outcome; raid?: Outcome } {
  const a = prev.stats;
  const b = s.stats;
  const trip: Outcome | undefined =
    b.tripsCaught > a.tripsCaught ? 'caught' : b.tripsWounded > a.tripsWounded ? 'wounded' : b.tripsOk > a.tripsOk ? 'ok' : undefined;
  const raid: Outcome | undefined = b.raidsLost > a.raidsLost ? 'lost' : b.raidsRepelled > a.raidsRepelled ? 'repelled' : undefined;
  return { trip, raid };
}

const OUT_CUE: Record<Outcome, SoundCue> = { ok: 'dawn', wounded: 'shots', caught: 'bang', repelled: 'shots', lost: 'bang' };

export function Night({ prev, s, lastNight, onDone }: { prev: GameState; s: GameState; lastNight: LogEntry[]; onDone: () => void }) {
  const beats = useMemo(() => {
    const tripLines = lastNight.filter((l) => l.kind === 'night').map((l) => l.text);
    const raidLines = lastNight.filter((l) => l.kind === 'raid').map((l) => l.text);
    const out = outcomeOf(prev, s);
    const t = prev.night.target;
    const where = t?.kind === 'loc' ? LOCATIONS[t.id].name : t ? (prev.neighbors.find((n) => n.id === t.id)?.name ?? '') : '';
    const fast = prev.night.approach === 'fast';
    const list: Beat[] = [];
    if (tripLines.length) {
      list.push({ kind: 'approach', title: where, clock: fast ? '23:20' : '01:40', lines: approachLines(prev), cue: 'step' });
      list.push({ kind: 'trip', title: where, clock: fast ? '00:05' : '03:10', lines: tripLines, outcome: out.trip, cue: out.trip ? OUT_CUE[out.trip] : undefined });
    }
    if (raidLines.length) list.push({ kind: 'raid', title: 'Kapıda biri var', clock: '04:30', lines: raidLines, outcome: out.raid, cue: 'knock' });
    if (!list.length)
      list.push({
        kind: 'quiet',
        title: 'Bodrum',
        clock: '02:00',
        lines: [phaseOf(prev.day) === 'winter' ? 'Soba çıtırdadı, rüzgâr kapının altından ıslık çaldı. Herkes battaniyesine gömüldü.' : 'Gece uzun ve soğuktu. Uzaktan top sesleri geldi, sonra sustu.'],
        cue: 'distant',
      });
    return list;
  }, [prev, s, lastNight]);

  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const beat = beats[i]!;
  const text = beat.lines.join(' ');

  useEffect(() => {
    setShown(0);
    if (beat.cue) play(beat.cue);
    if (beat.kind === 'raid' && beat.outcome) {
      const t = window.setTimeout(() => play(OUT_CUE[beat.outcome!]), 1400);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [i, beat]);
  useEffect(() => {
    if (shown >= text.length) return;
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), 24);
    return () => window.clearTimeout(t);
  }, [shown, text]);

  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const winter = phaseOf(prev.day) === 'winter';
  const t = prev.night.target;
  const outside = beat.kind === 'approach' || beat.kind === 'trip';
  const art = outside ? (t?.kind === 'loc' ? locationArt(t.id) : '/art/locations/shelter.jpg') : shelterArt(prev.day);
  const done = shown >= text.length;
  const next = () => {
    if (!done) return setShown(text.length);
    if (i < beats.length - 1) setI(i + 1);
    else {
      play('dawn');
      onDone();
    }
  };
  const bad = beat.outcome === 'wounded' || beat.outcome === 'caught' || beat.outcome === 'lost';

  return (
    <div className={`v2-screen v2-night beat-${beat.kind} ${bad ? 'is-bad' : ''}`} onClick={next}>
      <div key={`${i}-art`} className="v2-night-art" style={{ backgroundImage: `url(${art})` }} />
      <div className="v2-night-dark" />
      {winter && <div className="v2-night-snow" aria-hidden />}
      {outside && <div className="v2-night-torch" />}
      {(beat.kind === 'raid' || beat.outcome === 'wounded' || beat.outcome === 'caught') && <div key={`${i}-flash`} className="v2-night-flash" />}
      <Tip id="night" show={prev.day <= 2} float />
      <div className="v2-night-clock" aria-label="saat">
        <span>{prev.day}. gece</span>
        <b>{beat.clock}</b>
      </div>
      <div key={`${i}-head`} className="v2-night-head">
        <span className="v2-eyebrow">{beat.kind === 'approach' ? 'Yolda' : beat.kind === 'trip' ? 'İçeride' : beat.kind === 'raid' ? 'Sığınak' : 'Sessiz gece'}</span>
        <h1>{beat.title}</h1>
      </div>
      {outside && (
        <div className={`v2-night-walkers is-${beat.kind}`}>
          {team.map((p, k) => (
            <div key={`${i}-${p.id}`} className="v2-night-walker" style={{ animationDelay: `${k * 0.6}s` }}>
              <Figure person={p} pose="sneak" winter={winter} out gait={beat.outcome === 'wounded' && k === 0 ? 'limp' : winter ? 'shiver' : 'normal'} />
            </div>
          ))}
        </div>
      )}
      {beat.outcome && done && <div className={`v2-night-stamp is-${beat.outcome}`}>{STAMP[beat.outcome]}</div>}
      <div className="v2-night-text">
        <p>
          {text.slice(0, shown)}
          <span className="v2-caret" />
        </p>
        <div className="v2-night-foot">
          <span className="v2-night-dots">
            {beats.map((_, k) => (
              <i key={k} className={k === i ? 'is-on' : k < i ? 'is-done' : ''} />
            ))}
          </span>
          <button
            className="v2-btn is-primary"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
          >
            {!done ? 'Geç' : i < beats.length - 1 ? 'Devam' : 'Sabah oldu'}
          </button>
        </div>
      </div>
    </div>
  );
}
