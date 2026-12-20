// Şehir diplomasisi, istihbarat, anlaşmalar, gizli ihanet ve telsiz akışı paneli.
import { useState } from 'react';
import { DISTRICTS, LOCATIONS, PACT_INFO, PERSONA_INFO } from '../rules/content';
import { reputationOf } from '../rules/diplomacy';
import { activeStructureLevel, tradeQuote } from '../rules/engine';
import type { Action, GameState, NeighborShelter, PactKind } from '../rules/types';
import { FACTIONS } from '../rules/types';
import { ResIcon } from './parts';

const FACTION_NAME = { military: 'Asker', gang: 'Çete', neighbors: 'Mahalleli' } as const;
const PACTS: PactKind[] = ['truce', 'supply', 'alliance'];

export function DiplomacyPanel({ s, dispatch }: { s: GameState; dispatch: (a: Action) => boolean }) {
  const rep = reputationOf(s);
  const radioLvl = activeStructureLevel(s, 'radio');
  const feed = (s.radioFeed ?? []).slice(-5).reverse();

  return (
    <>
      <section className="v2-panel v2-diplo">
        <div className="v2-diplo-head">
          <h3>Şehir ve diplomasi</h3>
          <span className={`v2-rep-tag is-${rep.id}`} title={rep.desc}>
            {rep.label}
          </span>
        </div>
        <div className="v2-reps">
          {FACTIONS.map((f) => (
            <span key={f} className="v2-rep">
              <span>{FACTION_NAME[f]}</span>
              <RepMeter v={s.rep[f]} />
            </span>
          ))}
        </div>

        <h3 className="v2-sub">Rakip sığınaklar</h3>
        <ul className="v2-rivals">
          {s.neighbors.map((n) => (
            <RivalRow key={n.id} s={s} n={n} dispatch={dispatch} />
          ))}
        </ul>
      </section>

      <section className="v2-panel v2-radio-panel">
        <div className="v2-diplo-head">
          <h3>Telsiz şehir akışı</h3>
          <span className="v2-muted">{radioLvl >= 2 ? 'Şifreli alıcı' : radioLvl === 1 ? 'Açık frekans' : 'Sınırlı duyum'}</span>
        </div>
        {radioLvl >= 1 && (
          <div className="v2-radio-actions">
            <button
              className="v2-btn is-small"
              disabled={s.radioUsedDay === s.day}
              onClick={() => dispatch({ type: 'broadcastRadio', kind: 'trade' })}
              title="Yarın sabah komşulardan takas teklifi gelme şansını artırır"
            >
              Takas çağrısı
            </button>
            <button
              className="v2-btn is-small"
              disabled={s.radioUsedDay === s.day}
              onClick={() => dispatch({ type: 'broadcastRadio', kind: 'truce' })}
              title="İşbirlikçi sığınakların tutumunu iyileştirir"
            >
              Barış yayını
            </button>
          </div>
        )}
        {feed.length > 0 ? (
          <ul className="v2-radio-feed">
            {feed.map((item, i) => (
              <li key={i} className={`is-${item.kind}`}>
                <span className="v2-radio-day">G{item.day}</span>
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="v2-hint">Telsiz kurulduğunda şehirdeki hareketlilik burada akar.</p>
        )}
      </section>
    </>
  );
}

function RivalRow({ s, n, dispatch }: { s: GameState; n: NeighborShelter; dispatch: (a: Action) => boolean }) {
  const [open, setOpen] = useState(false);
  const persona = PERSONA_INFO[n.persona];
  const quoteFood = tradeQuote(s, n.id, 'parts', 3, 'food');
  const quoteParts = tradeQuote(s, n.id, 'food', 2, 'parts');
  const intelAge = n.intel ? s.day - n.intel.day : null;
  const pactLeft = n.pact ? Math.max(1, n.pactUntil - s.day) : 0;

  return (
    <li className={`v2-rival ${n.alive ? '' : 'is-gone'} ${n.pact ? 'has-pact' : ''}`}>
      <div className="v2-rival-top">
        <div className="v2-rival-id">
          <b>{n.name}</b>
          <small>
            {DISTRICTS[n.district].name} · {persona.name}
            {n.alive ? ` · ${n.people} kişi` : ' · sessiz'}
          </small>
        </div>
        {n.alive && <RepMeter v={n.attitude} />}
      </div>

      {n.alive && (
        <>
          <div className="v2-rival-meta">
            {n.pact ? (
              <span className="v2-pact-line">
                {PACT_INFO[n.pact].name} · {pactLeft} gün kaldı
              </span>
            ) : n.attitude >= 2 ? (
              <span className="v2-ally">Dost · baskında yardıma gelir</span>
            ) : n.attitude <= -2 ? (
              <span className="v2-crit">Düşman · baskın riski</span>
            ) : (
              <span className="v2-muted">Anlaşma yok</span>
            )}
            <button className="v2-link-btn" onClick={() => setOpen((v) => !v)}>
              {open ? 'Kapat' : 'Diplomasi'}
            </button>
          </div>

          {n.intel ? (
            <p className="v2-intel-line">
              İstihbarat ({intelAge === 0 ? 'bugün' : `${intelAge}g önce`}): savunma {n.intel.defense} · silah {n.intel.weapons} · erzak ~{n.intel.food}
              {n.intel.nightHint ? ` · yön: ${LOCATIONS[n.intel.nightHint].name}` : ''}
            </p>
          ) : (
            <p className="v2-intel-line is-fog">İstihbarat yok — gündüz Gözetle göreviyle öğren.</p>
          )}

          {open && (
            <div className="v2-rival-drawer">
              <p className="v2-hint">{persona.hint}</p>
              <div className="v2-rival-btns">
                <button
                  className="v2-btn is-small"
                  disabled={s.stock.food < 2}
                  onClick={() => dispatch({ type: 'gift', neighbor: n.id, res: 'food', n: 2 })}
                  title="2 yiyecek göndererek tutumu iyileştir"
                >
                  <ResIcon r="food" size={14} /> Hediye (2)
                </button>
                <button
                  className="v2-btn is-small"
                  disabled={s.stock.parts < 3 || n.attitude <= -2 || quoteFood <= 0}
                  onClick={() => dispatch({ type: 'trade', neighbor: n.id, give: 'parts', giveN: 3, get: 'food' })}
                  title={`3 parça verip ${quoteFood} yiyecek al`}
                >
                  3<ResIcon r="parts" size={13} />→{quoteFood}<ResIcon r="food" size={13} />
                </button>
                <button
                  className="v2-btn is-small"
                  disabled={s.stock.food < 2 || n.attitude <= -2 || quoteParts <= 0}
                  onClick={() => dispatch({ type: 'trade', neighbor: n.id, give: 'food', giveN: 2, get: 'parts' })}
                  title={`2 yiyecek verip ${quoteParts} parça al`}
                >
                  2<ResIcon r="food" size={13} />→{quoteParts}<ResIcon r="parts" size={13} />
                </button>
              </div>
              <div className="v2-rival-pacts">
                {PACTS.map((pk) => (
                  <button
                    key={pk}
                    className={`v2-btn is-small ${n.pact === pk ? 'is-primary' : ''}`}
                    disabled={n.pact === pk}
                    title={PACT_INFO[pk].text}
                    onClick={() => dispatch({ type: 'proposePact', neighbor: n.id, pact: pk })}
                  >
                    {PACT_INFO[pk].name}
                  </button>
                ))}
                {n.pact && (
                  <button
                    className="v2-btn is-small is-danger"
                    title="Anlaşmayı tek taraflı boz: şehirde ihanet damgası yer ve ekip morali sarsılır"
                    onClick={() => dispatch({ type: 'breakPact', neighbor: n.id })}
                  >
                    Anlaşmayı boz
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </li>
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
