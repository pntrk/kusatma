// "Geceyi başlat"tan sonra oynayan kısa gece sahnesi ve ardından gelen sabah raporu.
// Kurallar turu anında çözer; bu bileşen yalnızca önceki ve sonraki durumu canlandırır.
import { ARCHETYPES, LOCATIONS, count, missionOf, type Character, type GameState, type Inventory } from '@kusatma/rules';
import { useEffect, useRef, useState } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, LOCATION_IMAGES } from '../art';
import { EntryTag } from './MissionPicker';

const FOOD = ['meal', 'canned', 'vegetables', 'rawFood'] as const;
const MEDS = ['bandage', 'meds', 'antibiotics', 'insulin', 'painkillers', 'sterileKit'] as const;
const sum = (inv: Inventory, ids: readonly string[]) => ids.reduce((s, id) => s + count(inv, id as never), 0);

const HOURS = [22, 23, 0, 1, 2, 3, 4, 5, 6];
const HOUR_MS = 330;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function CountUp({ from, to, ms = 900 }: { from: number; to: number; ms?: number }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (prefersReducedMotion() || from === to) {
      setV(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3;
      setV(Math.round(from + (to - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms]);
  return <>{v}</>;
}

const firstName = (c: Character) => c.name.replace(/^Dr\. /, '').split(' ')[0];

function NightScene({ before, onDone }: { before: GameState; onDone: () => void }) {
  const [hourIdx, setHourIdx] = useState(0);
  const crew = before.characters.filter((c) => c.status === 'active');
  const scouts = crew.filter((c) => c.orders.night.kind === 'scavenge');
  const guards = crew.filter((c) => c.orders.night.kind === 'guard');
  const sleepers = crew.filter((c) => c.orders.night.kind === 'sleep');

  useEffect(() => {
    if (hourIdx >= HOURS.length - 1) {
      const t = setTimeout(onDone, 650);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setHourIdx((i) => i + 1), HOUR_MS);
    return () => clearTimeout(t);
  }, [hourIdx, onDone]);

  const progress = hourIdx / (HOURS.length - 1);
  const hour = String(HOURS[hourIdx]).padStart(2, '0');

  return (
    <div className="ns-night" style={{ ['--dawn' as string]: progress }}>
      <div className="ns-stars" aria-hidden="true" />
      <div className="ns-moon" aria-hidden="true" style={{ transform: `translate(${progress * 60}vw, ${Math.sin(progress * Math.PI) * -40}px)` }} />
      <div className="ns-night-inner">
        <p className="ns-eyebrow">{before.day}. gece</p>
        <p className="ns-clock" aria-live="off">
          {hour}:00
        </p>

        {scouts.length > 0 ? (
          <ul className="ns-lanes">
            {scouts.map((c, i) => {
              const n = c.orders.night;
              if (n.kind !== 'scavenge') return null;
              return (
                <li key={c.id} className="ns-lane" style={{ animationDelay: `${i * 120}ms` }}>
                  <img className="ns-face" src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                  <span className="ns-path" aria-hidden="true">
                    <span className="ns-walker" style={{ animationDelay: `${i * 180}ms` }} />
                  </span>
                  <span className="ns-dest">
                    <img src={LOCATION_IMAGES[n.locationId]} alt="" />
                    <span>
                      <strong>{firstName(c)}</strong> {LOCATIONS[n.locationId].name}
                      <em>
                        {missionOf(n) === 'scout'
                          ? 'gözetleme'
                          : missionOf(n) === 'support'
                            ? 'cephe desteği'
                            : n.stance === 'aggressive'
                              ? 'agresif'
                              : 'temkinli'}
                      </em>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="ns-quiet">Bu gece kimse dışarı çıkmadı.</p>
        )}

        <div className="ns-home">
          {guards.length > 0 && (
            <div className="ns-group">
              <span className="ns-group-label">Nöbette</span>
              <div className="ns-faces">
                {guards.map((c) => (
                  <span key={c.id} className="ns-guard">
                    <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                    <span className="ns-lantern" aria-hidden="true" />
                  </span>
                ))}
              </div>
            </div>
          )}
          {sleepers.length > 0 && (
            <div className="ns-group">
              <span className="ns-group-label">Uyuyor</span>
              <div className="ns-faces">
                {sleepers.map((c) => (
                  <span key={c.id} className="ns-sleeper">
                    <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                    <span className="ns-z" aria-hidden="true">z</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MorningReport({ before, after, onClose }: { before: GameState; after: GameState; onClose: () => void }) {
  const report = after.reports[0];
  const resources = [
    { id: 'food', label: 'Gıda', img: ITEM_IMAGES.canned, a: sum(before.inventory, FOOD), b: sum(after.inventory, FOOD) },
    { id: 'water', label: 'Su', img: ITEM_IMAGES.cleanWater, a: count(before.inventory, 'cleanWater'), b: count(after.inventory, 'cleanWater') },
    { id: 'meds', label: 'İlaç', img: ITEM_IMAGES.meds, a: sum(before.inventory, MEDS), b: sum(after.inventory, MEDS) },
    { id: 'wood', label: 'Odun', img: ITEM_IMAGES.wood, a: count(before.inventory, 'wood'), b: count(after.inventory, 'wood') },
  ];
  const people = before.characters
    .filter((c) => c.status === 'active')
    .map((c) => ({ c, now: after.characters.find((x) => x.id === c.id) ?? c }));

  return (
    <div className="ns-morning">
      <div className="ns-morning-inner">
        <header className="ns-morning-head">
          <p className="ns-eyebrow">Sabah raporu</p>
          <h2>{after.day}. gün</h2>
        </header>

        <ul className="ns-res">
          {resources.map((r, i) => {
            const d = r.b - r.a;
            return (
              <li key={r.id} style={{ animationDelay: `${150 + i * 90}ms` }}>
                <img src={r.img} alt="" />
                <span className="ns-res-label">{r.label}</span>
                <strong>
                  <CountUp from={r.a} to={r.b} />
                </strong>
                {d !== 0 && <span className={`ns-res-d ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? `+${d}` : d}</span>}
              </li>
            );
          })}
        </ul>

        <ul className="ns-people">
          {people.map(({ c, now }, i) => {
            const dh = now.health - c.health;
            const gone = now.status !== 'active';
            return (
              <li key={c.id} className={gone ? `gone ${now.status}` : ''} style={{ animationDelay: `${350 + i * 90}ms` }}>
                <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                <span className="ns-person">
                  <strong>{firstName(c)}</strong>
                  <span>
                    {now.status === 'dead'
                      ? 'Hayatını kaybetti'
                      : now.status === 'left'
                        ? 'Sığınağı terk etti'
                        : ARCHETYPES[c.archetype].name}
                  </span>
                </span>
                {!gone && dh !== 0 && (
                  <span className={`ns-hp ${dh > 0 ? 'up' : 'down'}`} title="Sağlık değişimi">
                    {dh > 0 ? `+${dh}` : dh} sağlık
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <ol className="ns-entries">
          {(report?.entries.length ? report.entries : [{ tone: 'neutral' as const, text: 'Sessiz bir gece geçti.' }]).map((e, i) => (
            <li key={i} className={`ns-entry ${e.tone}`} style={{ animationDelay: `${600 + i * 140}ms` }}>
              <EntryTag tag={'tag' in e ? e.tag : undefined} />
              {e.text}
            </li>
          ))}
        </ol>

        <button className="ns-start" onClick={onClose} autoFocus>
          Güne başla
        </button>
      </div>
    </div>
  );
}

export function NightSequence({
  before,
  after,
  onClose,
  closing,
}: {
  before: GameState;
  after: GameState;
  onClose: () => void;
  closing?: boolean;
}) {
  const [phase, setPhase] = useState<'night' | 'morning'>(() => (prefersReducedMotion() ? 'morning' : 'night'));
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPhase((p) => {
        if (p === 'night') return 'morning';
        closeRef.current();
        return p;
      });
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, []);

  return (
    <div
      className={`ns ns-${phase}-phase ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Gece ve sabah raporu"
    >
      {phase === 'night' ? (
        <NightScene before={before} onDone={() => setPhase('morning')} />
      ) : (
        <div className="ns-dawn-in">
          <MorningReport before={before} after={after} onClose={onClose} />
        </div>
      )}
      {phase === 'night' && (
        <button className="ns-skip" onClick={() => setPhase('morning')}>
          Atla
        </button>
      )}
    </div>
  );
}
