// Akşam: şehir haritasında gece planı. Riskin her kalemi görünür.
import { DISTRICTS, LOCATIONS, LOCATION_IDS, MAX_TEAM } from '../rules/content';
import { raidOdds, tripOdds } from '../rules/odds';
import type { Action, GameState, LocationId, NightPlan, NightTarget, Person, Resource } from '../rules/types';
import { RESOURCES } from '../rules/types';
import { HOME_POS, LOC_POS, NEIGHBOR_POS, RES_LABEL, locationArt, mapArt } from './art';
import { Portrait, ResIcon, StockLine, TopBar, crewOf, pct } from './parts';
import { Tip } from './guide';
import { VowCards, vowAt, vowTitle } from './vows';
import { portrait } from './art';

const CTRL_NAME = { military: 'Askerlerin elinde', gang: 'Çetenin elinde', neighbors: 'Mahallelinin' } as const;

export function CityMap({ s, dispatch, onBack, onNight }: { s: GameState; dispatch: (a: Action) => boolean; onBack: () => void; onNight: () => void }) {
  const plan = s.night;
  const crew = crewOf(s);
  const setPlan = (p: Partial<NightPlan>) => dispatch({ type: 'planNight', plan: { ...plan, ...p } });
  const odds = tripOdds(s, plan);
  const raid = raidOdds(s);
  const target = plan.target;
  const targetPos = target ? (target.kind === 'loc' ? LOC_POS[target.id] : NEIGHBOR_POS[target.id]) : null;
  const isTarget = (t: NightTarget) => !!target && target.kind === t.kind && target.id === t.id;

  const toggleTeam = (p: Person) => {
    const inTeam = plan.team.includes(p.id);
    const team = inTeam ? plan.team.filter((x) => x !== p.id) : [...plan.team, p.id].slice(-MAX_TEAM);
    setPlan({ team });
  };
  const toggleGuard = (p: Person) => {
    const ids = s.guards.includes(p.id) ? s.guards.filter((g) => g !== p.id) : [...s.guards, p.id];
    dispatch({ type: 'setGuards', ids });
  };

  return (
    <div className="v2-screen v2-evening">
      <TopBar s={s} right={<button className="v2-btn" onClick={onBack}>Sığınağa dön</button>} />
      <Tip id="evening" show={s.day <= 3} />
      <div className="v2-evening-grid">
        <div className="v2-map" style={{ backgroundImage: `url(${mapArt(s.day)})` }}>
          <div className="v2-map-dusk" />
          <svg className="v2-map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {targetPos && <line x1={HOME_POS[0]} y1={HOME_POS[1]} x2={targetPos[0]} y2={targetPos[1]} />}
          </svg>
          <span className="v2-pin is-home" style={{ left: `${HOME_POS[0]}%`, top: `${HOME_POS[1]}%` }}>
            <i />
            <b>Sığınak</b>
          </span>
          {LOCATION_IDS.map((id) => {
            const def = LOCATIONS[id];
            const [x, y] = LOC_POS[id];
            const noise = s.noise[def.district];
            const known = s.locations[id].knownDay >= 0;
            const vow = vowAt(s, id);
            return (
              <button
                key={id}
                className={`v2-pin d${def.danger} ${edge(x)} ${isTarget({ kind: 'loc', id }) ? 'is-target' : ''} ${def.controller ? `ctrl-${def.controller}` : ''} ${vow ? 'is-vow' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, ['--noise' as string]: noise }}
                onClick={() => setPlan({ target: { kind: 'loc', id } })}
              >
                <i />
                {vow && <img className="v2-pin-vow" src={portrait(vow.person)} alt="" title={`Söz: ${vowTitle(vow)} · ${vow.left} gece`} />}
                <b>{def.name}</b>
                <small>
                  {'●'.repeat(def.danger)}
                  {!known && ' · ?'}
                </small>
              </button>
            );
          })}
          {s.neighbors.filter((n) => n.alive).map((n) => {
            const [x, y] = NEIGHBOR_POS[n.id];
            return (
              <button
                key={n.id}
                className={`v2-pin is-neighbor ${edge(x)} ${n.attitude <= -2 ? 'is-hostile' : n.attitude >= 2 ? 'is-friend' : ''} ${isTarget({ kind: 'shelter', id: n.id }) ? 'is-target' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => setPlan({ target: { kind: 'shelter', id: n.id } })}
                title="Komşu sığınak: baskın yapılabilir"
              >
                <i />
                <b>{n.name}</b>
                <small>{n.people} kişi</small>
              </button>
            );
          })}
        </div>

        <aside className="v2-plan">
          <VowCards
            s={s}
            compact
            planLabel="Bu gece git"
            onPlan={(v) => setPlan({ team: [v.person, ...plan.team.filter((t) => t !== v.person)].slice(0, MAX_TEAM), target: { kind: 'loc', id: v.location }, approach: 'quiet' })}
          />
          <section className="v2-panel v2-loclist" aria-label="Gidilecek yer">
            <h3>Gidilecek yer <small>dokun ve seç</small></h3>
            <div className="v2-loclist-grid">
              {LOCATION_IDS.map((id) => {
                const def = LOCATIONS[id];
                const known = s.locations[id].knownDay >= 0;
                return (
                  <button key={id} className={`v2-loc-row d${def.danger} ${isTarget({ kind: 'loc', id }) ? 'is-on' : ''}`} onClick={() => setPlan({ target: { kind: 'loc', id } })}>
                    <b>{def.name}</b>
                    <small>
                      {'●'.repeat(def.danger)}
                      {!known && ' · ?'}
                    </small>
                  </button>
                );
              })}
              {s.neighbors.filter((n) => n.alive).map((n) => (
                <button key={n.id} className={`v2-loc-row is-neighbor ${isTarget({ kind: 'shelter', id: n.id }) ? 'is-on' : ''}`} onClick={() => setPlan({ target: { kind: 'shelter', id: n.id } })}>
                  <b>{n.name}</b>
                  <small>komşu · {n.people} kişi</small>
                </button>
              ))}
            </div>
          </section>
          <section className="v2-panel">
            <h3>Bu gece kim çıkacak? <small>en fazla {MAX_TEAM}</small></h3>
            <div className="v2-team">
              {crew.map((p) => {
                const blocked = p.injury >= 2 || (s.laws.night === 'volunteersOnly' && p.morale < 35);
                return (
                  <button key={p.id} disabled={blocked} className={`v2-team-chip ${plan.team.includes(p.id) ? 'is-on' : ''} ${s.guards.includes(p.id) ? 'is-guard' : ''}`} onClick={() => toggleTeam(p)}>
                    <Portrait p={p} size={40} />
                    <span>
                      <b>{p.name.split(' ').slice(-2, -1)[0]}</b>
                      <small>yağma {p.skills.scav} · dövüş {p.skills.fight}{p.tired ? ' · yorgun' : ''}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {target ? <TargetCard s={s} target={target} team={plan.team} /> : <p className="v2-hint v2-panel">Haritadan bir yer seç. Uzaklık değil, tehlike ve bölgede bıraktığın iz önemli.</p>}

          {target && (
            <section className="v2-panel">
              <div className="v2-seg">
                <button className={plan.approach === 'quiet' ? 'is-on' : ''} onClick={() => setPlan({ approach: 'quiet' })}>Sessiz giriş</button>
                <button className={plan.approach === 'fast' ? 'is-on' : ''} onClick={() => setPlan({ approach: 'fast' })}>Hızlı giriş</button>
              </div>
              <p className="v2-hint">{plan.approach === 'quiet' ? 'Daha az risk ve iz, kişi başı 3 yük.' : 'Kişi başı 5 yük, ama risk ve iz artar.'}</p>
              <div className="v2-focus">
                <span>Öncelik:</span>
                {RESOURCES.map((r) => (
                  <button key={r} className={plan.focus === r ? 'is-on' : ''} title={RES_LABEL[r]} onClick={() => setPlan({ focus: plan.focus === r ? null : (r as Resource) })}>
                    <ResIcon r={r} size={20} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {odds && (
            <section className="v2-panel v2-odds">
              <div className="v2-oddsbar" aria-label="Sonuç olasılıkları">
                <span className="ok" style={{ flex: odds.ok }}>{pct(odds.ok)}</span>
                <span className="wound" style={{ flex: odds.wounded }}>{odds.wounded >= 0.08 ? pct(odds.wounded) : ''}</span>
                <span className="caught" style={{ flex: odds.caught }}>{odds.caught >= 0.08 ? pct(odds.caught) : ''}</span>
              </div>
              <p className="v2-odds-legend">
                <span className="ok">sorunsuz {pct(odds.ok)}</span>
                <span className="wound">yaralı döner {pct(odds.wounded)}</span>
                <span className="caught">{target?.kind === 'shelter' ? 'biri ölür' : 'yakalanır'} {pct(odds.caught)}</span>
              </p>
              <details className="v2-why">
                <summary>Neden bu olasılık?</summary>
                <ul>
                  {odds.factors.map((f, i) => (
                    <li key={i} className={f.value > 0 ? 'up' : 'down'}>
                      <span>{f.label}</span>
                      <b>{f.value > 0 ? '+' : ''}{String(f.value).replace('.', ',')}</b>
                    </li>
                  ))}
                </ul>
              </details>
              <p className="v2-expect">
                Beklenen ganimet: <StockLine stock={odds.expected} />
              </p>
            </section>
          )}

          <section className="v2-panel">
            <h3>Evde nöbet</h3>
            <div className="v2-team is-guards">
              {crew.filter((p) => !plan.team.includes(p.id)).map((p) => (
                <button key={p.id} disabled={p.injury >= 2} className={`v2-team-chip is-mini ${s.guards.includes(p.id) ? 'is-on' : ''}`} onClick={() => toggleGuard(p)}>
                  <Portrait p={p} size={32} />
                  <b>{p.name.split(' ').slice(-2, -1)[0]}</b>
                </button>
              ))}
            </div>
            <p className="v2-hint">
              Eve baskın olasılığı <b className={raid.chance >= 0.15 ? 'v2-crit' : ''}>{pct(raid.chance)}</b> · savunma {String(raid.defense).replace('.', ',')}, ortalama saldırı {String(raid.attack).replace('.', ',')}
            </p>
          </section>

          <div className="v2-plan-actions">
            {plan.team.length > 0 && (
              <button className="v2-btn" onClick={() => setPlan({ team: [], target: null })}>Kimse çıkmasın</button>
            )}
            <button className="v2-btn is-primary is-big" onClick={onNight}>
              {odds ? 'Geceyi başlat' : 'Herkes içeride kalsın'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Harita kenarındaki yerlerin adı ekran dışına taşmasın diye içe doğru yaslanır. */
const edge = (x: number) => (x < 14 ? 'at-left' : x > 86 ? 'at-right' : '');

function TargetCard({ s, target, team }: { s: GameState; target: NightTarget; team: string[] }) {
  if (target.kind === 'shelter') {
    const n = s.neighbors.find((x) => x.id === target.id)!;
    return (
      <section className="v2-panel v2-target" style={{ backgroundImage: `url(/art/locations/shelter.jpg)` }}>
        <div>
          <span className="v2-eyebrow">Komşu sığınak</span>
          <h3>{n.name}</h3>
          <p>{n.people} kişi. Baskın onları düşman yapar, mahallede adın kötüye çıkar ve ekipten bazıları bunu affetmez.</p>
        </div>
      </section>
    );
  }
  const def = LOCATIONS[target.id as LocationId];
  const ls = s.locations[target.id as LocationId];
  const age = ls.knownDay < 0 ? null : s.day - ls.knownDay;
  return (
    <section className="v2-panel v2-target" style={{ backgroundImage: `url(${locationArt(def.id)})` }}>
      <div>
        <span className="v2-eyebrow">{DISTRICTS[def.district].name}{def.controller ? ` · ${CTRL_NAME[def.controller]}` : ''}</span>
        <h3>{def.name}</h3>
        <p>
          {age == null ? 'Burayı hiç görmediniz; içinde ne olduğu tahmin.' : age === 0 ? 'Bugün görüldü:' : `${age} gün önce görüldü:`}{' '}
          {age != null && <StockLine stock={ls.knownPool} />}
        </p>
        {s.noise[def.district] > 0 && <p className="v2-noise">Bölgede iz: {s.noise[def.district]}/10</p>}
        <VowNote s={s} id={def.id} team={team} />
      </div>
    </section>
  );
}

/** Hedef, verilmiş bir sözün mekânıysa: sözün tutulup tutulmayacağı açıkça yazar. */
function VowNote({ s, id, team }: { s: GameState; id: LocationId; team: string[] }) {
  const v = vowAt(s, id);
  if (!v) return null;
  const inTeam = team.includes(v.person);
  return (
    <p className={`v2-vow-note ${inTeam ? 'is-ok' : ''}`}>
      {inTeam ? `✓ Söz bu gece tutulabilir: ${v.name} ekipte. Sağ dönmesi yeter.` : `Söz: ${vowTitle(v)}. ${v.name} ekipte değil; sözü tutmak için onu da gönder.`}
    </p>
  );
}
