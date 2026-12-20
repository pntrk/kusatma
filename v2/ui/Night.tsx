// Gece: kısa bir sinematik. Yaklaşma → sonuç (damgalı) → varsa baskın → sabah.
// Sesler eski oyunun Web Audio efektlerinden gelir; metin daktiloyla akar.
import { useEffect, useMemo, useState } from 'react';
import { LOCATIONS, SHELTER_HARM, phaseOf } from '../rules/content';
import { RESOURCES } from '../rules/types';
import type { GameState, LogEntry, Resource } from '../rules/types';
import { play, type SoundCue } from '../../src/sound';
import { locationArt, portrait, shelterArt } from './art';
import { Figure } from './Figure';
import { ResIcon } from './parts';
import { Tip } from './guide';
import { departSay, fallenTonight, guiltSay, insideSay, locationMood, mournSay, quietScene, raidSay, returnSay, type Line } from './voices';

type Outcome = 'ok' | 'wounded' | 'caught' | 'repelled' | 'lost';
type Beat = {
  kind: 'depart' | 'approach' | 'trip' | 'return' | 'raid' | 'quiet';
  title: string;
  clock: string;
  lines: string[];
  outcome?: Outcome;
  cue?: SoundCue;
  /** Anlatıdan sonra karakterlerin kendi ağzından replikler. */
  say?: Line[];
};

const STAMP: Record<Outcome, string> = {
  ok: 'Sorunsuz döndüler',
  wounded: 'Yaralı döndüler',
  caught: 'Yakalandılar',
  repelled: 'Püskürtüldü',
  lost: 'Baskın kaybedildi',
};

const firstName = (n: string) => n.split(' ')[0]!;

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

/** Akşam: kapının önünde hazırlık. Kim çıkıyor, kim nöbette, ne yanlarına alındı. */
function departLines(prev: GameState): string[] {
  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const names = team.map((p) => firstName(p.name)).join(' ve ');
  const two = team.length > 1;
  const guards = prev.guards.map((id) => prev.people.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p && p.status === 'ok');
  const lines: string[] = [];
  const winter = phaseOf(prev.day) === 'winter';
  lines.push(
    winter
      ? `${names} iki kat kazak giydi, ellerine çorap geçirdi. Boş çantalar sırtta, el feneri bantla kısılmış.`
      : `${names} boş çantaları ${two ? 'sırtladılar' : 'sırtladı'}. El fenerinin camı bantla kısıldı, ayakkabı bağcıkları iki kez düğümlendi.`,
  );
  if (prev.laws.arms === 'armedTrips' && prev.gear.weapons > 0) lines.push('Tabanca da gidiyor. Kimse kullanmak zorunda kalmamayı umuyor.');
  if (guards.length) lines.push(`${guards.map((p) => firstName(p.name)).join(' ve ')} kapının arkasına sandalye çekti: sabaha kadar nöbet.`);
  else lines.push('Bu gece kapıda bekleyen yok. İçeridekiler ışığı söndürüp sessizce uzandı.');
  lines.push('Sürgü arkalarından çekildi. İşaret belli: dönüşte üç kısa vuruş.');
  return lines;
}

const LOOT_NAME: Record<Resource, string> = { food: 'yiyecek', water: 'su', fuel: 'yakıt', meds: 'ilaç', parts: 'parça' };

/** Bu gece kimin elinden alındı: 0 terk edilmiş, 1 yaralılar, 2 savunmasızlar. */
function harmOf(prev: GameState): number {
  const t = prev.night.target;
  return !t ? 0 : t.kind === 'shelter' ? SHELTER_HARM : (LOCATIONS[t.id].harm ?? 0);
}

function returnLines(prev: GameState, out: Outcome, loot: Partial<Record<Resource, number>>): string[] {
  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const names = team.map((p) => firstName(p.name)).join(' ve ');
  const total = RESOURCES.reduce((a, r) => a + (loot[r] ?? 0), 0);
  const lines = ['Kapıya üç kısa vuruş. Sürgü açıldı, soğuk hava içeri doldu.'];
  if (out === 'wounded') lines.push(`${names} nefes nefese içeri ${team.length > 1 ? 'girdiler' : 'girdi'}. Birinin kolundan kan sızıyordu; çantayı yere bırakıp oturdular.`);
  else lines.push(`${names} çantaları masaya ${team.length > 1 ? 'boşalttılar' : 'boşalttı'}. Herkes uyanmış, ne geldiğine bakıyordu.`);
  if (harmOf(prev) && total > 0) lines.push('Kimse sevinmedi. Çantalardan çıkanlara bakıp sonra başlarını çevirdiler.');
  else lines.push(total >= 6 ? 'Bu gece iyi geçti. Birkaç gün daha nefes alınır.' : total > 0 ? 'Az ama boş dönmekten iyi.' : 'Çantalar neredeyse boş döndü.');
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

const EYEBROW: Record<Beat['kind'], string> = { depart: 'Kapı kapanmadan', approach: 'Yolda', trip: 'İçeride', return: 'Sığınak', raid: 'Sığınak', quiet: 'Sessiz gece' };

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
    const fallen = fallenTonight(prev, s);
    if (tripLines.length) {
      list.push({ kind: 'depart', title: 'Akşam', clock: fast ? '22:50' : '22:30', lines: departLines(prev), cue: 'lockpick', say: departSay(prev) });
      list.push({ kind: 'approach', title: where, clock: fast ? '23:20' : '01:40', lines: approachLines(prev), cue: 'step' });
      // İçeride: önce mekânın kendisi (ne görüyorlar), sonra olan biten
      const mood = t?.kind === 'loc' ? [locationMood(t.id, prev.day)] : [];
      const tripSay = out.trip === 'caught' ? (fallen.length ? mournSay(prev, s) : []) : insideSay(prev);
      list.push({ kind: 'trip', title: where, clock: fast ? '00:05' : '03:10', lines: [...mood, ...tripLines], outcome: out.trip, cue: out.trip ? OUT_CUE[out.trip] : undefined, say: tripSay });
      if (out.trip === 'ok' || out.trip === 'wounded')
        list.push({ kind: 'return', title: 'Dönüş', clock: fast ? '01:15' : '05:10', lines: returnLines(prev, out.trip, s.lastLoot ?? {}), cue: 'knock', say: (harmOf(prev) && guiltSay(prev, harmOf(prev)).length ? guiltSay(prev, harmOf(prev)) : returnSay(prev, s, out.trip === 'wounded')) });
    }
    if (raidLines.length) {
      const stay = prev.people.filter((p) => p.status === 'ok' && !prev.night.team.includes(p.id));
      const g = stay.filter((p) => prev.guards.includes(p.id));
      const say = raidSay(prev, g.length ? g : stay.slice(0, 2), out.raid === 'lost');
      if (out.raid === 'lost' && fallen.length && !tripLines.length) say.push(...mournSay(prev, s));
      list.push({ kind: 'raid', title: 'Kapıda biri var', clock: '04:30', lines: raidLines, outcome: out.raid, cue: 'knock', say });
    }
    if (!list.length) {
      const q = quietScene(prev);
      list.push({ kind: 'quiet', title: 'Bodrum', clock: '02:00', lines: q.lines, cue: 'distant', say: q.say });
    }
    return list;
  }, [prev, s, lastNight]);

  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  /** Anlatı bitti, sıra karakterlerin sözlerinde (anlatının yerini alır). */
  const [talk, setTalk] = useState(false);
  const beat = beats[i]!;
  const text = beat.lines.join(' ');

  useEffect(() => {
    setShown(0);
    setTalk(false);
    if (beat.cue) play(beat.cue);
    if (beat.kind === 'raid' && beat.outcome) {
      const t = window.setTimeout(() => play(OUT_CUE[beat.outcome!]), 1400);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [i, beat]);
  useEffect(() => {
    if (shown >= text.length) return;
    // İlk harf sahne kararmadan açılınca gelir (hareket azaltılmışsa beklemeden)
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), shown === 0 && !reduced ? 850 : 24);
    return () => window.clearTimeout(t);
  }, [shown, text]);

  const team = prev.night.team.map((id) => prev.people.find((p) => p.id === id)!).filter(Boolean);
  const winter = phaseOf(prev.day) === 'winter';
  const t = prev.night.target;
  const outside = beat.kind === 'approach' || beat.kind === 'trip';
  const home = beat.kind === 'depart' || beat.kind === 'return';
  // Evde kalanlar: sessiz gecede sobanın başında, baskında kapının önünde.
  const stayers = prev.people.filter((p) => p.status === 'ok' && !prev.night.team.includes(p.id));
  const guards = stayers.filter((p) => prev.guards.includes(p.id));
  const defenders = guards.length ? guards : stayers.slice(0, 2);
  // Akşam kapıda nöbetçi (yoksa evde kalan biri) uğurlar; dönüşte de o karşılar.
  const homeFigure = beat.kind === 'depart' ? (guards[0] ?? stayers[0]) : stayers.find((p) => s.people.find((x) => x.id === p.id)?.status === 'ok');
  const loot = beat.kind === 'return' ? RESOURCES.filter((r) => (s.lastLoot?.[r] ?? 0) >= 0.5) : [];
  const art = outside ? (t?.kind === 'loc' ? locationArt(t.id) : '/art/locations/shelter.jpg') : shelterArt(prev.day);
  const done = shown >= text.length;
  const next = () => {
    if (!done) return setShown(text.length);
    if (beat.say?.length && !talk) return setTalk(true);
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
      <div className="v2-night-bars" aria-hidden />
      {winter && <div className="v2-night-snow" aria-hidden />}
      {outside && <div className="v2-night-torch" />}
      {(beat.kind === 'raid' || beat.outcome === 'wounded' || beat.outcome === 'caught') && <div key={`${i}-flash`} className="v2-night-flash" />}
      <Tip id="night" show={prev.day <= 2} float />
      <div className="v2-night-clock" aria-label="saat">
        <span>{prev.day}. gece</span>
        <b>{beat.clock}</b>
      </div>
      <div key={`${i}-head`} className="v2-night-head">
        <span className="v2-eyebrow">{EYEBROW[beat.kind]}</span>
        <h1>{beat.title}</h1>
      </div>
      {outside && (
        <div className={`v2-night-walkers is-${beat.kind}`}>
          {team.map((p, k) => (
            <div key={`${i}-${p.id}`} className="v2-night-walker" style={{ animationDelay: `${k * 0.6}s` }}>
              <Figure person={p} pose={beat.kind === 'trip' ? (k === 0 ? 'scavenge' : 'crouch') : 'sneak'} winter={winter} out gait={beat.outcome === 'wounded' && k === 0 ? 'limp' : winter ? 'shiver' : 'normal'} />
            </div>
          ))}
        </div>
      )}
      {beat.kind === 'trip' && <div key={`${i}-beam`} className="v2-night-beam" aria-hidden />}
      {beat.kind === 'quiet' && (
        <div className="v2-night-camp">
          <div className="v2-night-stove" aria-hidden />
          {stayers.slice(0, 4).map((p, k) => (
            <div key={p.id} className="v2-night-sleeper" style={{ ['--k' as string]: k }}>
              <Figure person={p} pose={winter || k % 2 ? 'warm' : 'rest'} winter={winter} />
            </div>
          ))}
        </div>
      )}
      {beat.kind === 'raid' && (
        <div className={`v2-night-siege is-${beat.outcome ?? 'none'}`}>
          {defenders.map((p, k) => (
            <div key={p.id} className="v2-night-defender" style={{ ['--k' as string]: k }}>
              <Figure person={p} pose={guards.length ? 'guard' : 'crouch'} winter={winter} armed={guards.length > 0 && prev.gear.weapons > k} />
            </div>
          ))}
          <div className="v2-night-door" aria-hidden>
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
      {bad && done && <div className="v2-night-pulse" aria-hidden />}
      {home && (
        <div className={`v2-night-walkers is-${beat.kind}`}>
          {team.map((p, k) => (
            <div key={`${i}-${p.id}`} className="v2-night-walker" style={{ animationDelay: `${k * 0.4}s` }}>
              <Figure person={p} pose={beat.kind === 'depart' ? 'guard' : 'walk'} winter={winter} out={beat.kind === 'depart'} gait={beat.kind === 'return' && s.people.find((x) => x.id === p.id)?.injury ? 'limp' : 'normal'} />
            </div>
          ))}
        </div>
      )}
      {/* Kapıda kalan: akşam uğurlar, dönüşte karşılar */}
      {home && homeFigure && (
        <div key={`${i}-home`} className={`v2-night-host is-${beat.kind}`}>
          <Figure person={homeFigure} pose={beat.kind === 'depart' && guards.length ? 'guard' : 'chat'} winter={winter} />
        </div>
      )}
      {loot.length > 0 && done && (
        <div className="v2-night-loot" aria-label="Getirilenler">
          {loot.map((r, k) => (
            <span key={r} style={{ animationDelay: `${k * 0.18}s` }}>
              <ResIcon r={r} size={22} />
              <b>+{Math.round(s.lastLoot![r])}</b>
              <small>{LOOT_NAME[r]}</small>
            </span>
          ))}
        </div>
      )}
      {beat.outcome && done && <div className={`v2-night-stamp is-${beat.outcome}`}>{STAMP[beat.outcome]}</div>}
      {/* Sahne geçişi: kararma ve saat */}
      <div key={`${i}-cut`} className="v2-night-cut" aria-hidden>
        <b>{beat.clock}</b>
      </div>
      <div className="v2-night-text">
        {!talk && (
          <p>
            {text.slice(0, shown)}
            <span className="v2-caret" />
          </p>
        )}
        {talk && beat.say && beat.say.length > 0 && (
          <div key={`${i}-say`} className="v2-night-say">
            {beat.say.map((l, k) => {
              const p = prev.people.find((x) => x.id === l.who);
              return (
                <figure key={k} style={{ animationDelay: `${0.1 + k * 1.2}s` }}>
                  <img src={portrait(l.who)} alt="" />
                  <figcaption>
                    <b>{p ? firstName(p.name) : ''}</b>
                    <q>{l.text}</q>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}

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
            {!done ? 'Geç' : beat.say?.length && !talk ? 'Devam' : i < beats.length - 1 ? 'Devam' : 'Sabah oldu'}
          </button>
        </div>
      </div>
    </div>
  );
}
