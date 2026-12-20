// Gündüz: sığınak kesiti, herkes işinin başında; altta bireysel ihtiyaçlı ekip kartları, yanda yapı/iklim/diplomasi.
import { useState } from 'react';
import {
  BURN_FUEL_GAIN,
  BURN_PARTS_COST,
  CRAFTS,
  LOCATIONS,
  LOCATION_IDS,
  MAX_WARM_BEDS,
  MOOD,
  PEOPLE,
  REPAIR_PARTS,
  REPAIR_WORK,
  STRUCTURES,
  STRUCTURE_IDS,
  moodOf,
  phaseOf,
} from '../rules/content';
import { activeStructureLevel, dailyNeeds, personRation } from '../rules/engine';
import type { Action, CraftId, GameState, Job, LocationId, NeighborId, Person, StructureId } from '../rules/types';
import { SKILLS } from '../rules/types';
import { JOB_HINT, JOB_LABEL, STRUCTURE_ART } from './art';
import { advise } from './advice';
import { DiplomacyPanel } from './DiplomacyPanel';
import { Tip } from './guide';
import { Bar, Portrait, ResIcon, StockLine, TopBar, conditionText, crewOf, fmt } from './parts';
import { ShelterScene } from './ShelterStage';
import { MarketPanel, SupplyPanel } from './strategy';

const SKILL_NAME = { scav: 'Yağma', fight: 'Dövüş', craft: 'El işi', care: 'Bakım' } as const;

export function Shelter({ s, dispatch, onEvening }: { s: GameState; dispatch: (a: Action) => boolean; onEvening: () => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const crew = crewOf(s);
  const need = dailyNeeds(s);
  const warmUsed = crew.filter((p) => p.warmBed).length;
  const coldPhase = phaseOf(s.day) !== 'autumn' || s.day >= 6;
  const canBurn = coldPhase && s.stock.parts >= BURN_PARTS_COST && s.burnUsedDay !== s.day;

  return (
    <div className="v2-screen v2-dayscreen">
      <TopBar s={s} right={<button className="v2-btn is-primary" onClick={onEvening}>Akşam: gece planı</button>} />
      <div className="v2-day-grid">
        <div className="v2-day-main">
          {s.blizzard && (
            <div className="v2-blizzard-bar" role="status">
              <strong>Şiddetli tipi</strong>
              <span>Yakıt ihtiyacı arttı; sıcak yatak önceliği ({warmUsed}/{MAX_WARM_BEDS}) yaralı ve hastaları donmadan korur.</span>
            </div>
          )}
          <ShelterScene
            s={s}
            focus={focus}
            onPick={(id) => {
              setFocus(id);
              document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }}
          />
          <div className="v2-crew">
            {crew.map((p) => (
              <PersonCard key={p.id} s={s} p={p} focus={focus === p.id} warmUsed={warmUsed} onFocus={() => setFocus(p.id)} dispatch={dispatch} />
            ))}
          </div>
        </div>
        <aside className="v2-side">
          <Tip id="day" show={s.day <= 3} />
          <Advisor s={s} />
          <MarketPanel s={s} dispatch={dispatch} />
          <SupplyPanel s={s} />
          <section className="v2-panel">
            <h3>Tayın ve ısınma</h3>
            <div className="v2-seg">
              {([0, 1, 2] as const).map((lv) => (
                <button key={lv} className={s.ration === lv ? 'is-on' : ''} onClick={() => dispatch({ type: 'setRation', level: lv })}>
                  {['Yok', 'Yarım', 'Tam'][lv]}
                </button>
              ))}
            </div>
            <p className="v2-hint">
              {s.ration === 2 ? 'Genel pay tam; kartlardan kişi bazlı değiştirebilirsin.' : s.ration === 1 ? 'Günde sağlık −3, moral −2.' : 'Günde sağlık −9, moral −6.'}{' '}
              Bugün giden: <StockLine stock={{ food: -need.food, water: -need.water, fuel: -need.fuel }} signed dim />
            </p>
            {coldPhase && (
              <div className="v2-emergency-heat">
                <button
                  className="v2-btn is-small"
                  disabled={!canBurn}
                  onClick={() => dispatch({ type: 'burnParts' })}
                  title="Acil durumda parça/tahta kırıp soba yakıtı çıkarır (günde bir kez)"
                >
                  <ResIcon r="parts" size={14} />−{BURN_PARTS_COST} → <ResIcon r="fuel" size={14} />+{BURN_FUEL_GAIN} Parça yak
                </button>
                <small className="v2-muted">
                  {s.burnUsedDay === s.day ? 'Bugün kullanıldı' : 'Kış acil ısınma'}
                </small>
              </div>
            )}
          </section>
          <section className="v2-panel">
            <h3>Yapılar ve yükseltme</h3>
            <div className="v2-structures">
              {STRUCTURE_IDS.map((id) => (
                <StructureTile key={id} s={s} id={id} />
              ))}
            </div>
          </section>
          <DiplomacyPanel s={s} dispatch={dispatch} />
        </aside>
      </div>
    </div>
  );
}

function StructureTile({ s, id }: { s: GameState; id: StructureId }) {
  const def = STRUCTURES[id];
  const lvl = s.structures[id];
  const damaged = !!s.damaged?.[id];
  const prog = damaged ? (s.repairProgress?.[id] ?? 0) : (s.buildProgress[id] ?? 0);
  const reqWork = damaged ? REPAIR_WORK : lvl === 0 ? def.work : def.upgrade.work;
  const reqParts = damaged ? REPAIR_PARTS : lvl === 0 ? def.parts : def.upgrade.parts;
  const titleText = lvl >= 2 ? `${def.upgrade.name}: ${def.upgrade.text}` : lvl === 1 ? `${def.text} · Sv.2 (${def.upgrade.name}): ${def.upgrade.text}` : def.text;

  return (
    <div className={`v2-structure ${lvl >= 1 ? 'is-built' : ''} ${lvl >= 2 ? 'is-upgraded' : ''} ${damaged ? 'is-damaged' : ''}`} title={titleText}>
      <img src={STRUCTURE_ART[id]} alt={lvl >= 2 ? def.upgrade.name : def.name} referrerPolicy="no-referrer" />
      <span className="v2-structure-name">{lvl >= 2 ? def.upgrade.name : def.name}</span>
      {damaged ? (
        <>
          <span className="v2-structure-state is-crit">Hasarlı · tamir gerek</span>
          <span className="v2-progress"><span style={{ width: `${Math.min(100, (prog / reqWork) * 100)}%` }} /></span>
          <span className="v2-structure-cost"><ResIcon r="parts" size={13} /> {reqParts} · {fmt(prog)}/{reqWork}</span>
        </>
      ) : lvl >= 2 ? (
        <span className="v2-structure-state">Seviye 2</span>
      ) : lvl === 1 ? (
        <>
          <span className="v2-structure-state">Sv.1 · yükseltilebilir</span>
          {prog > 0 && <span className="v2-progress"><span style={{ width: `${Math.min(100, (prog / reqWork) * 100)}%` }} /></span>}
          <span className="v2-structure-cost">Sv.2: <ResIcon r="parts" size={13} /> {reqParts} · {fmt(prog)}/{reqWork}</span>
        </>
      ) : (
        <>
          <span className="v2-progress"><span style={{ width: `${Math.min(100, (prog / reqWork) * 100)}%` }} /></span>
          <span className="v2-structure-cost"><ResIcon r="parts" size={13} /> {reqParts} · emek {fmt(prog)}/{reqWork}</span>
        </>
      )}
    </div>
  );
}

function PersonCard({
  s,
  p,
  focus,
  warmUsed,
  onFocus,
  dispatch,
}: {
  s: GameState;
  p: Person;
  focus: boolean;
  warmUsed: number;
  onFocus: () => void;
  dispatch: (a: Action) => boolean;
}) {
  const def = PEOPLE[p.id];
  const cond = conditionText(p);
  const assign = (job: Job) => dispatch({ type: 'assign', person: p.id, job });
  const buildables = STRUCTURE_IDS.filter((id) => s.structures[id] < 2);
  const damagedIds = STRUCTURE_IDS.filter((id) => !!s.damaged?.[id]);
  const aliveRivals = s.neighbors.filter((n) => n.alive);
  const firstBuild = buildables[0];
  const firstRepair = damagedIds[0];
  const firstRival = aliveRivals[0]?.id;
  const workshopOk = activeStructureLevel(s, 'workshop') >= 1;
  const kinds: Job['kind'][] = [
    'rest',
    'chores',
    'care',
    'comfort',
    'build',
    ...(damagedIds.length ? (['repair'] as const) : []),
    'craft',
    'scout',
    'spy',
  ];
  const mood = moodOf(p.morale);
  const effRation = personRation(s, p);
  const hasOverride = p.rationOverride === 0 || p.rationOverride === 1 || p.rationOverride === 2;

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

      {/* Bireysel tayın ve sıcak yatak önceliği */}
      <div className="v2-person-needs" onClick={(e) => e.stopPropagation()}>
        <div className="v2-mini-ration" role="group" aria-label={`${p.name} kişisel tayın`}>
          <span className="v2-mini-label">Pay:</span>
          {([null, 0, 1, 2] as const).map((lv) => {
            const active = lv === null ? !hasOverride : p.rationOverride === lv;
            return (
              <button
                key={String(lv)}
                className={active ? 'is-on' : ''}
                title={lv === null ? `Genel tayını izle (${['Yok', 'Yarım', 'Tam'][s.ration]})` : `Kişisel pay: ${['Yok', 'Yarım', 'Tam'][lv]}`}
                onClick={() => dispatch({ type: 'setPersonRation', person: p.id, level: lv })}
              >
                {lv === null ? 'Genel' : ['Yok', '½', 'Tam'][lv]}
              </button>
            );
          })}
          {hasOverride && <small className="v2-muted">({['Yok', 'Yarım', 'Tam'][effRation]})</small>}
        </div>
        <button
          className={`v2-bed-btn ${p.warmBed ? 'is-on' : ''}`}
          disabled={!p.warmBed && warmUsed >= MAX_WARM_BEDS}
          title="Sıcak yatak önceliği: soğuk hasarını azaltır ve iyileşmeyi hızlandırır"
          onClick={() => dispatch({ type: 'toggleWarmBed', person: p.id })}
        >
          {p.warmBed ? 'Sıcak yatak ✓' : 'Sıcak yatak'}
        </button>
      </div>

      <div className="v2-jobs" role="group" aria-label="Bugünkü iş">
        {kinds.map((k) => {
          const disabled =
            (p.injury >= 2 && k !== 'rest') ||
            (k === 'craft' && !workshopOk) ||
            (k === 'build' && !firstBuild) ||
            (k === 'repair' && !firstRepair) ||
            (k === 'spy' && !firstRival);
          return (
            <button
              key={k}
              className={`v2-job ${p.job.kind === k ? 'is-on' : ''}`}
              disabled={disabled}
              title={JOB_HINT[k]}
              onClick={(e) => {
                e.stopPropagation();
                if (k === 'build') assign({ kind: 'build', target: (p.job.kind === 'build' ? p.job.target : firstBuild)! });
                else if (k === 'repair') assign({ kind: 'repair', target: (p.job.kind === 'repair' ? p.job.target : firstRepair)! });
                else if (k === 'craft') assign({ kind: 'craft', target: p.job.kind === 'craft' ? p.job.target : 'meds' });
                else if (k === 'scout') assign({ kind: 'scout', target: p.job.kind === 'scout' ? p.job.target : staleLocation(s) });
                else if (k === 'spy') assign({ kind: 'spy', target: (p.job.kind === 'spy' ? p.job.target : firstRival)! });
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
          {buildables.map((id) => {
            const lvl = s.structures[id];
            const defS = STRUCTURES[id];
            return (
              <option key={id} value={id}>
                {lvl === 0 ? `${defS.name} (${defS.parts} parça)` : `Sv.2 ${defS.upgrade.name} (${defS.upgrade.parts} parça)`}
              </option>
            );
          })}
        </select>
      )}
      {p.job.kind === 'repair' && (
        <select className="v2-select" value={p.job.target} onChange={(e) => assign({ kind: 'repair', target: e.target.value as StructureId })}>
          {damagedIds.map((id) => (
            <option key={id} value={id}>
              Tamir: {STRUCTURES[id].name} ({REPAIR_PARTS} parça)
            </option>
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
      {p.job.kind === 'spy' && (
        <select className="v2-select" value={p.job.target} onChange={(e) => assign({ kind: 'spy', target: e.target.value as NeighborId })}>
          {aliveRivals.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name} ({n.intel ? `${s.day - n.intel.day} gün önce` : 'istihbarat yok'})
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
