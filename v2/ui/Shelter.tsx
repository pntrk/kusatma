// Gündüz: sığınak kesiti, herkes işinin başında; altta ekip kartları, yanda ev durumu.
import { useEffect, useRef, useState } from 'react';
import type { ActorPose } from '../../src/components/LivingActors';
import { CRAFTS, DISTRICTS, LOCATIONS, LOCATION_IDS, PEOPLE, STRUCTURES, STRUCTURE_IDS, phaseOf, MOOD, moodOf } from '../rules/content';
import { dailyNeeds } from '../rules/engine';
import type { Action, CraftId, GameState, Job, LocationId, Person, StructureId } from '../rules/types';
import { FACTIONS, SKILLS } from '../rules/types';
import { JOB_HINT, JOB_LABEL, STRUCTURE_ART, shelterArt, spotFor } from './art';
import { Figure } from './Figure';
import { Bar, Portrait, ResIcon, StockLine, TopBar, conditionText, crewOf, fmt } from './parts';
import { advise } from './advice';
import { Tip } from './guide';

const POSE: Record<Job['kind'], ActorPose> = { rest: 'rest', chores: 'water', care: 'treat', comfort: 'chat', build: 'craft', craft: 'craft', scout: 'walk' };
const SKILL_NAME = { scav: 'Yağma', fight: 'Dövüş', craft: 'El işi', care: 'Bakım' } as const;
const FACTION_NAME = { military: 'Asker', gang: 'Çete', neighbors: 'Mahalleli' } as const;

export function useSceneSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.clientHeight));
    ro.observe(el);
    setH(el.clientHeight);
    return () => ro.disconnect();
  }, []);
  return { ref, h };
}

export function ShelterScene({ s, focus, onPick, pose, out }: {
  s: GameState;
  focus?: string | null;
  onPick?: (id: string) => void;
  pose?: (p: Person) => { job: Job | 'guard' | 'out'; pose: ActorPose };
  out?: boolean;
}) {
  const { ref, h } = useSceneSize<HTMLDivElement>();
  const crew = crewOf(s);
  const winter = phaseOf(s.day) === 'winter';
  const placed = new Map<string, number>();
  // Evin ruh hâli: ortalama moral (açlık ve soğuk morali düşürür). Sahne moral düştükçe solar.
  const mood = crew.length ? crew.reduce((a, p) => a + p.morale, 0) / crew.length : 0;
  return (
    <div
      className={`v2-scene phase-${phaseOf(s.day)} ${mood < 35 ? 'is-grim' : ''}`}
      ref={ref}
      style={{ ['--fig-h' as string]: `${Math.round(h * 0.2)}px`, ['--mood' as string]: mood / 100 }}
    >
      <img className="v2-scene-art" src={shelterArt(s.day)} alt="Sığınak kesiti" draggable={false} />
      {/* Dışarısı: mevsime göre yağmur, kar ya da ufukta patlamalar (görselin üst kısmı sokak) */}
      <div className="v2-scene-weather" aria-hidden />
      <div className="v2-scene-glow" />
      <div className="v2-scene-dust" aria-hidden />
      <div className="v2-scene-mood" aria-hidden />
      {h > 0 &&
        crew.map((p) => {
          const pp = pose ? pose(p) : { job: p.job, pose: POSE[p.job.kind] };
          const [x, y] = spotFor(pp.job);
          const key = `${x}:${y}`;
          const n = placed.get(key) ?? 0;
          placed.set(key, n + 1);
          return (
            <button
              key={p.id}
              className={`v2-actor ${focus === p.id ? 'is-focus' : ''}`}
              style={{ left: `${x + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 4.2}%`, top: `${y}%` }}
              onClick={() => onPick?.(p.id)}
              aria-label={p.name}
            >
              <Figure person={p} pose={pp.pose} winter={winter} out={out && pp.job === 'out'} />
              <span className="v2-actor-tag">{p.name.split(' ').slice(-2, -1)[0] ?? p.name}</span>
            </button>
          );
        })}
    </div>
  );
}

export function Shelter({ s, dispatch, onEvening }: { s: GameState; dispatch: (a: Action) => boolean; onEvening: () => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const crew = crewOf(s);
  const need = dailyNeeds(s);
  return (
    <div className="v2-screen v2-dayscreen">
      <TopBar s={s} right={<button className="v2-btn is-primary" onClick={onEvening}>Akşam: gece planı</button>} />
      <div className="v2-day-grid">
        <div className="v2-day-main">
          <ShelterScene s={s} focus={focus} onPick={(id) => {
            setFocus(id);
            document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          }} />
          <div className="v2-crew">
            {crew.map((p) => (
              <PersonCard key={p.id} s={s} p={p} focus={focus === p.id} onFocus={() => setFocus(p.id)} dispatch={dispatch} />
            ))}
          </div>
        </div>
        <aside className="v2-side">
          <Tip id="day" show={s.day <= 3} />
          <Advisor s={s} />
          <section className="v2-panel">
            <h3>Tayın</h3>
            <div className="v2-seg">
              {([0, 1, 2] as const).map((lv) => (
                <button key={lv} className={s.ration === lv ? 'is-on' : ''} onClick={() => dispatch({ type: 'setRation', level: lv })}>
                  {['Yok', 'Yarım', 'Tam'][lv]}
                </button>
              ))}
            </div>
            <p className="v2-hint">
              {s.ration === 2 ? 'Herkes doyar.' : s.ration === 1 ? 'Günde sağlık −3, moral −2.' : 'Günde sağlık −9, moral −6.'} Bugün giden:{' '}
              <StockLine stock={{ food: -need.food, water: -need.water, fuel: -need.fuel }} signed dim />
            </p>
          </section>
          <section className="v2-panel">
            <h3>Yapılar</h3>
            <div className="v2-structures">
              {STRUCTURE_IDS.map((id) => (
                <StructureTile key={id} s={s} id={id} />
              ))}
            </div>
          </section>
          <section className="v2-panel">
            <h3>Şehirdeki güçler</h3>
            <div className="v2-reps">
              {FACTIONS.map((f) => (
                <span key={f} className="v2-rep">
                  <span>{FACTION_NAME[f]}</span>
                  <RepMeter v={s.rep[f]} />
                </span>
              ))}
            </div>
            <h3 className="v2-sub">Komşu sığınaklar</h3>
            <ul className="v2-neighbors">
              {s.neighbors.map((n) => (
                <li key={n.id} className={n.alive ? '' : 'is-gone'}>
                  <span>
                    <b>{n.name}</b>
                    <small>{DISTRICTS[n.district].name} · {n.alive ? `${n.people} kişi` : 'ses gelmiyor'}</small>
                  </span>
                  {n.alive && <RepMeter v={n.attitude} />}
                  {n.alive && <NeighborActions s={s} n={n} dispatch={dispatch} />}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function RepMeter({ v }: { v: number }) {
  return (
    <span className="v2-repmeter" title={`${v > 0 ? '+' : ''}${v}`}>
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
        <i key={i} className={`${i === 0 ? 'mid' : ''} ${(v < 0 && i < 0 && i >= v) || (v > 0 && i > 0 && i <= v) ? (v < 0 ? 'neg' : 'pos') : ''}`} />
      ))}
    </span>
  );
}

function NeighborActions({ s, n, dispatch }: { s: GameState; n: GameState['neighbors'][number]; dispatch: (a: Action) => boolean }) {
  return (
    <span className="v2-nb-actions">
      <button className="v2-btn is-small" disabled={s.stock.food < 2} title="2 yiyecek gönder: tutum iyileşir" onClick={() => dispatch({ type: 'gift', neighbor: n.id, res: 'food', n: 2 })}>
        <ResIcon r="food" size={14} /> Gönder
      </button>
      <button className="v2-btn is-small" disabled={s.stock.parts < 3 || n.attitude <= -2} title="3 parçayı yiyecekle değiş" onClick={() => dispatch({ type: 'trade', neighbor: n.id, give: 'parts', giveN: 3, get: 'food' })}>
        <ResIcon r="parts" size={14} />→<ResIcon r="food" size={14} />
      </button>
    </span>
  );
}

function StructureTile({ s, id }: { s: GameState; id: StructureId }) {
  const def = STRUCTURES[id];
  const built = !!s.structures[id];
  const prog = s.buildProgress[id] ?? 0;
  return (
    <div className={`v2-structure ${built ? 'is-built' : ''}`} title={def.text}>
      <img src={STRUCTURE_ART[id]} alt="" />
      <span className="v2-structure-name">{def.name}</span>
      {built ? (
        <span className="v2-structure-state">Kurulu</span>
      ) : (
        <>
          <span className="v2-progress"><span style={{ width: `${Math.min(100, (prog / def.work) * 100)}%` }} /></span>
          <span className="v2-structure-cost"><ResIcon r="parts" size={14} /> {def.parts} · emek {fmt(prog)}/{def.work}</span>
        </>
      )}
    </div>
  );
}

function PersonCard({ s, p, focus, onFocus, dispatch }: { s: GameState; p: Person; focus: boolean; onFocus: () => void; dispatch: (a: Action) => boolean }) {
  const def = PEOPLE[p.id];
  const cond = conditionText(p);
  const assign = (job: Job) => dispatch({ type: 'assign', person: p.id, job });
  const firstBuild = STRUCTURE_IDS.find((id) => !s.structures[id]);
  const kinds: Job['kind'][] = ['rest', 'chores', 'care', 'comfort', 'build', 'craft', 'scout'];
  const mood = moodOf(p.morale);
  return (
    <article id={`card-${p.id}`} className={`v2-person mood-${mood} ${focus ? 'is-focus' : ''}`} onClick={onFocus}>
      <header title={def.bio}>
        <Portrait p={p} size={58} />
        <div className="v2-person-id">
          <b>{p.name}</b>
          <small>{def.role}{cond ? ` · ${cond}` : ''}</small>
          {mood !== 'steady' && (
            <span className={`v2-mood is-${mood}`} title={MOOD[mood].text}>
              {MOOD[mood].name}
            </span>
          )}
          <span className="v2-bars"><Bar value={p.health} kind="health" /><Bar value={p.morale} kind="morale" /></span>
        </div>
      </header>
      <div className="v2-skills">
        {SKILLS.map((k) => (
          <span key={k} className="v2-skill" title={`${SKILL_NAME[k]} ${p.skills[k]}/3`}>
            {SKILL_NAME[k]}
            <i className={`l${p.skills[k]}`} />
          </span>
        ))}
      </div>
      <div className="v2-jobs" role="group" aria-label="Bugünkü iş">
        {kinds.map((k) => {
          const disabled = (p.injury >= 2 && k !== 'rest') || (k === 'craft' && !s.structures.workshop) || (k === 'build' && !firstBuild);
          return (
            <button
              key={k}
              className={`v2-job ${p.job.kind === k ? 'is-on' : ''}`}
              disabled={disabled}
              title={JOB_HINT[k]}
              onClick={(e) => {
                e.stopPropagation();
                if (k === 'build') assign({ kind: 'build', target: (p.job.kind === 'build' ? p.job.target : firstBuild)! });
                else if (k === 'craft') assign({ kind: 'craft', target: p.job.kind === 'craft' ? p.job.target : 'meds' });
                else if (k === 'scout') assign({ kind: 'scout', target: p.job.kind === 'scout' ? p.job.target : staleLocation(s) });
                else assign({ kind: k } as Job);
              }}
            >
              {JOB_LABEL[k]}
            </button>
          );
        })}
      </div>
      {p.job.kind === 'build' && (
        <select className="v2-select" value={p.job.target} onChange={(e) => assign({ kind: 'build', target: e.target.value as StructureId })}>
          {STRUCTURE_IDS.filter((id) => !s.structures[id]).map((id) => (
            <option key={id} value={id}>{STRUCTURES[id].name} ({STRUCTURES[id].parts} parça)</option>
          ))}
        </select>
      )}
      {p.job.kind === 'craft' && (
        <select className="v2-select" value={p.job.target} onChange={(e) => assign({ kind: 'craft', target: e.target.value as CraftId })}>
          {(Object.keys(CRAFTS) as CraftId[]).map((id) => (
            <option key={id} value={id}>{CRAFTS[id].name} ({CRAFTS[id].parts} parça)</option>
          ))}
        </select>
      )}
      {p.job.kind === 'scout' && (
        <select className="v2-select" value={p.job.target} onChange={(e) => assign({ kind: 'scout', target: e.target.value as LocationId })}>
          {LOCATION_IDS.map((id) => (
            <option key={id} value={id}>
              {LOCATIONS[id].name} ({s.locations[id].knownDay < 0 ? 'bilinmiyor' : `${s.day - s.locations[id].knownDay} gün önce`})
            </option>
          ))}
        </select>
      )}
      {(p.injury > 0 || p.sick) && (
        <button className="v2-btn is-small is-meds" disabled={s.stock.meds < 1} onClick={(e) => { e.stopPropagation(); dispatch({ type: 'useMeds', person: p.id }); }}>
          <ResIcon r="meds" size={14} /> İlaç ver
        </button>
      )}
      <p className="v2-perk">{def.perkText}</p>
    </article>
  );
}

function staleLocation(s: GameState): LocationId {
  return LOCATION_IDS.slice().sort((a, b) => s.locations[a].knownDay - s.locations[b].knownDay)[0]!;
}

function Advisor({ s }: { s: GameState }) {
  const list = advise(s);
  if (!list.length) return null;
  return (
    <section className="v2-panel v2-advice">
      <h3>Bodrumda konuşulan</h3>
      <ul>
        {list.map((a, i) => (
          <li key={i} className={`is-${a.level}`}>{a.text}</li>
        ))}
      </ul>
    </section>
  );
}
