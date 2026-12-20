// Kişisel sözlerin arayüzü: sığınakta ve haritada sözü veren kişi, mekân ve kalan gece.
import { ARCS, vowNightsLeft } from '../rules/arcs';
import { LOCATIONS } from '../rules/content';
import { genitive } from '../rules/ek';
import type { GameState, LocationId, Vow } from '../rules/types';
import { portrait } from './art';

const first = (n: string) => (n.startsWith('Dr. ') ? n.split(' ').slice(0, 2).join(' ') : n.split(' ')[0]!);

export function activeVows(s: GameState): (Vow & { name: string; left: number })[] {
  return (s.vows ?? []).flatMap((v) => {
    const p = s.people.find((x) => x.id === v.person && x.status === 'ok');
    return p ? [{ ...v, name: first(p.name), left: vowNightsLeft(s, v) }] : [];
  });
}

export function vowAt(s: GameState, id: LocationId) {
  return activeVows(s).find((v) => v.location === id);
}

/** "Elif'in annesi" gibi kısa başlık. */
export const vowTitle = (v: { person: Vow['person']; name: string }) => `${genitive(v.name)} ${ARCS[v.person].short}`;

/** Sözün kartı: kim, ne için, nereye, kaç gece kaldı. */
export function VowCards({ s, compact, onPlan, planLabel = 'Planla' }: { s: GameState; compact?: boolean; onPlan?: (v: Vow) => void; planLabel?: string }) {
  const list = activeVows(s);
  if (!list.length) return null;
  return (
    <>
      {list.map((v) => {
        const total = ARCS[v.person].nights;
        const urgent = v.left <= 2;
        return (
          <section key={v.person} className={`v2-panel v2-vow ${urgent ? 'is-urgent' : ''} ${compact ? 'is-compact' : ''}`}>
            <img className="v2-vow-face" src={portrait(v.person)} alt="" />
            <div className="v2-vow-body">
              <span className="v2-eyebrow">Söz verildi</span>
              <b>{vowTitle(v)}</b>
              <small>
                {LOCATIONS[v.location].name} · {v.name} ekipte olmalı, sağ dönmesi yeter
              </small>
              <span className="v2-vow-nights" aria-label={`${v.left} gece kaldı`}>
                {Array.from({ length: total }, (_, i) => (
                  <i key={i} className={i < total - v.left ? 'is-spent' : ''} />
                ))}
                <em>{v.left === 1 ? 'son gece' : `${v.left} gece kaldı`}</em>
              </span>
            </div>
            {onPlan && (
              <button className="v2-btn is-small" onClick={() => onPlan(v)}>
                {planLabel}
              </button>
            )}
          </section>
        );
      })}
    </>
  );
}
