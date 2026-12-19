// Gece: tek sinematik sahne. Ekip karanlıkta mekâna girer, sonra sonuç; baskın varsa sığınak.
import { useEffect, useState } from 'react';
import { LOCATIONS, phaseOf } from '../rules/content';
import type { GameState, LogEntry } from '../rules/types';
import { locationArt, shelterArt } from './art';
import { Figure } from './Figure';

type Beat = { kind: 'trip' | 'raid' | 'quiet'; lines: string[] };

const QUIET = [
  'Gece uzun ve soğuktu. Uzaktan top sesleri geldi, sonra sustu.',
  'Kimse dışarı çıkmadı. Mum dibine kadar yandı; biri eski bir fıkra anlattı, kimse gülmedi ama herkes dinledi.',
  'Yukarıdan, boş dairelerden rüzgârın kapıları çarpışı geldi. Sabaha kadar herkes o sesi saydı.',
  'Nehrin öbür yakasında işaret fişekleri yandı. Bodrumun penceresinden kırmızı bir ışık geçti, sonra karanlık.',
  'Soba çıtırdadı. Birileri uyudu, birileri uyuyor gibi yaptı.',
  'Sokakta bir köpek uludu. Uzakta bir kamyon motoru çalıştı, durdu, yine çalıştı.',
];

export function Night({ prev, lastNight, onDone }: { prev: GameState; lastNight: LogEntry[]; onDone: () => void }) {
  const tripLines = lastNight.filter((l) => l.kind === 'night').map((l) => l.text);
  const raidLines = lastNight.filter((l) => l.kind === 'raid').map((l) => l.text);
  const beats: Beat[] = [];
  if (tripLines.length) beats.push({ kind: 'trip', lines: tripLines });
  if (raidLines.length) beats.push({ kind: 'raid', lines: raidLines });
  if (!beats.length) beats.push({ kind: 'quiet', lines: [QUIET[prev.day % QUIET.length]!] });
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const beat = beats[i]!;
  const text = beat.lines.join(' ');

  useEffect(() => {
    setShown(0);
  }, [i]);
  useEffect(() => {
    if (shown >= text.length) return;
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), 22);
    return () => window.clearTimeout(t);
  }, [shown, text]);

  const target = prev.night.target;
  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const winter = phaseOf(prev.day) === 'winter';
  const art = beat.kind === 'trip' && target?.kind === 'loc' ? locationArt(target.id) : beat.kind === 'trip' ? '/art/locations/shelter.jpg' : shelterArt(prev.day);
  const where = target?.kind === 'loc' ? LOCATIONS[target.id].name : target ? prev.neighbors.find((n) => n.id === target.id)?.name : null;
  const done = shown >= text.length;
  const next = () => {
    if (!done) return setShown(text.length);
    if (i < beats.length - 1) setI(i + 1);
    else onDone();
  };

  return (
    <div className={`v2-screen v2-night beat-${beat.kind}`} onClick={next}>
      <div key={`${i}-art`} className="v2-night-art" style={{ backgroundImage: `url(${art})` }} />
      <div className="v2-night-dark" />
      {beat.kind === 'trip' && <div className="v2-night-torch" />}
      {beat.kind === 'raid' && <div className="v2-night-flash" />}
      <div className="v2-night-head">
        <span className="v2-eyebrow">Gece · {prev.day}. gün</span>
        <h1>{beat.kind === 'trip' ? where : beat.kind === 'raid' ? 'Kapıda biri var' : 'Bodrum'}</h1>
      </div>
      {beat.kind === 'trip' && (
        <div className="v2-night-walkers">
          {team.map((p, k) => (
            <div key={p.id} className="v2-night-walker" style={{ animationDelay: `${k * 0.6}s` }}>
              <Figure person={p} pose="sneak" winter={winter} out gait="normal" />
            </div>
          ))}
        </div>
      )}
      <div className="v2-night-text">
        <p>{text.slice(0, shown)}<span className="v2-caret" /></p>
        <button className="v2-btn is-primary" onClick={(e) => { e.stopPropagation(); next(); }}>
          {!done ? 'Geç' : i < beats.length - 1 ? 'Devam' : 'Sabah oldu'}
        </button>
      </div>
    </div>
  );
}
