// Strateji panelleri: seyyar tüccar, erzak dayanma tablosu ve baskın savunması dökümü.
import { useState } from 'react';
import { SEASON_DAYS, SEASON_PRICE, fuelNeed, isBlizzardDay, phaseOf, type MarketItem } from '../rules/content';
import { ITEM_NAME, RES_NAME, dailyNeeds, marketIn, marketOpen, marketPrice, marketQuote } from '../rules/engine';
import { raidOdds } from '../rules/odds';
import type { Action, GameState, Resource } from '../rules/types';
import { RESOURCES } from '../rules/types';
import { ITEM_ART } from './art';
import { ResIcon, pct } from './parts';

const ITEMS: MarketItem[] = ['food', 'water', 'fuel', 'meds', 'parts', 'weapon', 'tool'];

function ItemIcon({ item, size = 20 }: { item: MarketItem; size?: number }) {
  if (item === 'weapon' || item === 'tool') {
    return <img className="v2-res-icon" src={ITEM_ART[item]} alt="" width={size} height={size} referrerPolicy="no-referrer" />;
  }
  return <ResIcon r={item} size={size} />;
}

const cap = (t: string) => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);

/** Erzak ne kadar yeter: bugünkü tüketimle kaç gün, sezon sonuna kadar ne kadar gerek (yakıt kışa ve tipiye göre artar). */
export function supplyForecast(s: GameState): { r: Resource; have: number; days: number; needToEnd: number }[] {
  const need = dailyNeeds(s);
  const left = SEASON_DAYS - s.day + 1;
  const out: { r: Resource; have: number; days: number; needToEnd: number }[] = [];
  for (const r of ['food', 'water'] as Resource[]) {
    const per = need[r];
    out.push({ r, have: s.stock[r], days: per > 0 ? s.stock[r] / per : Infinity, needToEnd: per * left });
  }
  // Yakıt: her günün ihtiyacı farklı (sonbahar serinliği, kış, tipi, son baskı); soba Sv.2 tasarruf sağlar
  const door = s.structures.door > 0 && !s.damaged?.door;
  const stoveLvl = s.damaged?.stove ? 0 : s.structures.stove;
  let stock = s.stock.fuel;
  let days = 0;
  let needToEnd = 0;
  for (let d = s.day; d <= SEASON_DAYS; d++) {
    const n = fuelNeed(d, door, stoveLvl, isBlizzardDay(d));
    needToEnd += n;
    if (stock >= n) {
      stock -= n;
      days++;
    } else if (days === d - s.day) days += n > 0 ? stock / n : 1;
  }
  out.push({ r: 'fuel', have: s.stock.fuel, days, needToEnd });
  return out;
}

export function SupplyPanel({ s }: { s: GameState }) {
  const left = SEASON_DAYS - s.day + 1;
  return (
    <section className="v2-panel v2-supply">
      <h3>
        Erzak ne kadar yeter? <small>ateşkese {left} gün</small>
      </h3>
      {supplyForecast(s).map((f) => {
        const cover = Math.min(1, f.days / left);
        const short = Math.max(0, f.needToEnd - f.have);
        return (
          <div key={f.r} className={`v2-supply-row ${f.days < 2.5 ? 'is-crit' : cover < 1 ? 'is-warn' : 'is-ok'}`}>
            <ResIcon r={f.r} size={18} />
            <span className="v2-supply-bar" aria-hidden>
              <i style={{ width: `${cover * 100}%` }} />
            </span>
            <span className="v2-supply-text">
              {f.days === Infinity ? 'gerekmiyor' : f.days >= left ? 'sonuna kadar yeter' : `${Math.floor(f.days)} gün`}
              {short > 0.5 && <small> · {Math.ceil(short)} {RES_NAME[f.r]} daha lazım</small>}
            </span>
          </div>
        );
      })}
    </section>
  );
}

/** Seyyar tüccar: dört günde bir; fiyatlar mevsime göre; elindeki mal sınırlı. */
export function MarketPanel({ s, dispatch }: { s: GameState; dispatch: (a: Action) => boolean }) {
  const [give, setGive] = useState<Resource>('water');
  const [get, setGet] = useState<MarketItem>('fuel');
  const [n, setN] = useState(4);
  if (!marketOpen(s) || !s.market) {
    const days = marketIn(s);
    const ph = phaseOf(s.day + days);
    const cheap = RESOURCES.filter((r) => SEASON_PRICE[ph][r] < 0.9).map((r) => RES_NAME[r]);
    const dear = RESOURCES.filter((r) => SEASON_PRICE[ph][r] > 1.1).map((r) => RES_NAME[r]);
    return (
      <section className="v2-panel v2-market is-closed">
        <h3>
          Seyyar tüccar <small>{s.rep.gang <= -2 ? 'çete yüzünden uğramıyor' : `${days} gün sonra gelir`}</small>
        </h3>
        {s.rep.gang > -2 && (
          <p className="v2-hint">
            {cheap.length ? `O gün ucuz: ${cheap.join(', ')}. ` : ''}
            {dear.length ? `Pahalı: ${dear.join(', ')}.` : ''} Fazlanı ona sat, eksiğini ondan al.
          </p>
        )}
      </section>
    );
  }
  const stock = s.market.stock;
  const maxGive = Math.floor(s.stock[give]);
  const amount = Math.max(1, Math.min(n, maxGive || 1));
  const quote = maxGive > 0 ? marketQuote(s, give, amount, get) : 0;
  const enough = quote > 0 && stock[get] >= quote;
  const base = (item: MarketItem) => (item === 'weapon' || item === 'tool' ? 1 : SEASON_PRICE[phaseOf(s.day)][item]);
  return (
    <section className="v2-panel v2-market">
      <h3>
        Seyyar tüccar kapıda <small>bugün</small>
      </h3>
      <ul className="v2-market-goods" aria-label="Tüccarın malı ve fiyatı">
        {ITEMS.map((it) => {
          const b = base(it);
          return (
            <li key={it} className={stock[it] ? '' : 'is-out'} title={`${cap(ITEM_NAME[it])}: değeri ${String(marketPrice(s, it)).replace('.', ',')}`}>
              <ItemIcon item={it} size={22} />
              <b>{stock[it]}</b>
              {b < 0.9 && <em className="is-cheap">ucuz</em>}
              {b > 1.1 && <em className="is-dear">pahalı</em>}
            </li>
          );
        })}
      </ul>
      <div className="v2-market-deal">
        <span className="v2-market-label">Ver</span>
        <div className="v2-market-pick">
          {RESOURCES.map((r) => (
            <button key={r} className={give === r ? 'is-on' : ''} disabled={s.stock[r] < 1} onClick={() => setGive(r)} title={cap(RES_NAME[r])}>
              <ResIcon r={r} size={18} />
            </button>
          ))}
        </div>
        <div className="v2-market-amount">
          <button onClick={() => setN(Math.max(1, amount - 1))} aria-label="Azalt">−</button>
          <b>{amount}</b>
          <button onClick={() => setN(Math.min(maxGive, amount + 1))} aria-label="Artır">+</button>
        </div>
        <span className="v2-market-label">Al</span>
        <div className="v2-market-pick">
          {ITEMS.filter((it) => it !== give).map((it) => (
            <button key={it} className={get === it ? 'is-on' : ''} disabled={!stock[it]} onClick={() => setGet(it)} title={cap(ITEM_NAME[it])}>
              <ItemIcon item={it} size={18} />
            </button>
          ))}
        </div>
      </div>
      <div className="v2-market-quote">
        <span>
          {amount} {RES_NAME[give]} → <b>{quote}</b> {ITEM_NAME[get]}
          {quote > 0 && stock[get] < quote && <small> (elinde {stock[get]} var)</small>}
        </span>
        <button className="v2-btn is-primary is-small" disabled={!enough} onClick={() => dispatch({ type: 'market', give, giveN: amount, get })}>
          Takas et
        </button>
      </div>
    </section>
  );
}

/** Baskın olursa püskürtme şansı ve savunmanın kalemleri. */
export function DefenseBreakdown({ s }: { s: GameState }) {
  const r = raidOdds(s);
  return (
    <div className="v2-defense">
      <div className="v2-defense-head">
        <span>
          Baskın olursa püskürtme şansı <b className={r.repel >= 0.6 ? 'is-ok' : r.repel >= 0.3 ? 'is-warn' : 'is-crit'}>{pct(r.repel)}</b>
        </span>
        <small>
          savunma {String(r.defense).replace('.', ',')} · saldırı {String(r.attack - 2).replace('.', ',')}–{String(r.attack + 2).replace('.', ',')}
        </small>
      </div>
      {r.defenseParts.length > 0 ? (
        <ul className="v2-defense-parts">
          {r.defenseParts.map((p) => (
            <li key={p.label}>
              <span>{p.label}</span>
              <b>+{String(p.value).replace('.', ',')}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="v2-hint">Savunma yok: nöbetçi, sağlam kapı, tuzak ya da dost bir komşu gerekir.</p>
      )}
    </div>
  );
}
