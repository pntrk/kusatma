// Ortak arayüz parçaları: üst çubuk, kaynak, gösterge, portre, karar kartı.
import type { ReactNode } from 'react';
import { SEASON_DAYS, WINTER_END, WINTER_START, phaseOf, threatOf } from '../rules/content';
import { alive, dailyNeeds } from '../rules/engine';
import type { GameState, Person, Resource, Stock } from '../rules/types';
import { RESOURCES } from '../rules/types';
import { RES_LABEL, portrait } from './art';
import { Controls } from './controls';

export const PHASE_NAME = { autumn: 'Sonbahar', winter: 'Kış', final: 'Son baskı' } as const;
export const THREAT_NAME = ['Sakin', 'Gergin', 'Tehlikeli', 'Çok tehlikeli'];

export const fmt = (n: number) => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1).replace('.', ','));
export const pct = (p: number) => `%${Math.round(p * 100)}`;

const RES_COLOR: Record<Resource, string> = {
  food: '#d9a35b',
  water: '#6fb3d9',
  fuel: '#e0763f',
  meds: '#e05a5a',
  parts: '#b8b2a6',
};

const RES_PATH: Record<Resource, ReactNode> = {
  // konserve kutusu
  food: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="2.4" />
      <path d="M5 6v12c0 1.3 3.1 2.4 7 2.4s7-1.1 7-2.4V6" fill="none" />
      <path d="M5 11c0 1.3 3.1 2.4 7 2.4s7-1.1 7-2.4" fill="none" />
    </>
  ),
  // su damlası
  water: <path d="M12 3c3.5 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.4 6-11z" />,
  // alev
  fuel: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.9 2.4-5 .2 1.7 1 2.6 1.9 3 .2-3.2-.5-5.6.7-8z" />,
  // ilk yardım haçı
  meds: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z" />,
  // dişli
  parts: (
    <>
      <path d="M10.6 3h2.8l.5 2.4 1.8.8 2-1.4 2 2-1.4 2 .8 1.8 2.4.5v2.8l-2.4.5-.8 1.8 1.4 2-2 2-2-1.4-1.8.8-.5 2.4h-2.8l-.5-2.4-1.8-.8-2 1.4-2-2 1.4-2-.8-1.8L3 13.4v-2.8l2.4-.5.8-1.8-1.4-2 2-2 2 1.4 1.8-.8z" />
      <circle cx="12" cy="12" r="3" fill="#1d1b19" />
    </>
  ),
};

export function ResIcon({ r, size = 22 }: { r: Resource; size?: number }) {
  const c = RES_COLOR[r];
  const stroke = r === 'food';
  return (
    <svg
      className="v2-res-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill={stroke ? 'none' : c}
      stroke={stroke ? c : 'none'}
      strokeWidth={stroke ? 2 : 0}
    >
      {RES_PATH[r]}
    </svg>
  );
}

export function StockLine({ stock, signed, dim }: { stock: Partial<Stock>; signed?: boolean; dim?: boolean }) {
  const items = RESOURCES.filter((r) => (stock[r] ?? 0) >= 0.5 || (signed && (stock[r] ?? 0) <= -0.5));
  if (!items.length) return <span className="v2-muted">hiçbir şey</span>;
  return (
    <span className={`v2-stockline ${dim ? 'is-dim' : ''}`}>
      {items.map((r) => (
        <span key={r} className="v2-stockline-item" title={RES_LABEL[r]}>
          <ResIcon r={r} size={18} />
          {signed && (stock[r] ?? 0) > 0 ? '+' : ''}
          {fmt(stock[r] ?? 0)}
        </span>
      ))}
    </span>
  );
}

export function TopBar({ s, right }: { s: GameState; right?: ReactNode }) {
  const need = dailyNeeds(s);
  const phase = phaseOf(s.day);
  const threat = threatOf(s.day);
  return (
    <header className="v2-topbar">
      <div className="v2-day">
        <span className="v2-day-num">Gün {s.day}</span>
        <span className="v2-day-of">/ {SEASON_DAYS}</span>
        <span className={`v2-phase phase-${phase}`}>{PHASE_NAME[phase]}</span>
        <span className={`v2-threat t${threat}`} title="Gecenin tehdidi">
          {THREAT_NAME[threat]}
        </span>
      </div>
      <Calendar day={s.day} />
      <div className="v2-stock">
        {RESOURCES.map((r) => {
          const days = need[r] > 0 ? s.stock[r] / need[r] : Infinity;
          const warn = days < 1.5 ? 'is-crit' : days < 3 ? 'is-warn' : '';
          return (
            <span key={r} className={`v2-stock-pill ${warn}`} title={`${RES_LABEL[r]}${need[r] ? ` · günde ${fmt(need[r])} gider` : ''}`}>
              <ResIcon r={r} />
              <b>{fmt(s.stock[r])}</b>
              {need[r] > 0 && <small>−{fmt(need[r])}</small>}
            </span>
          );
        })}
        <span className="v2-stock-pill is-gear" title="Silah, alet ve kapı tuzağı">
          <img className="v2-res-icon" src="/art/items/pistol.jpg" alt="" width={22} height={22} />
          <b>{s.gear.weapons}</b>
          <img className="v2-res-icon" src="/art/items/crowbar.jpg" alt="" width={22} height={22} />
          <b>{s.gear.tools}</b>
          {(s.gear.traps ?? 0) > 0 && (
            <>
              <img className="v2-res-icon" src="/art/items/bearTrap.jpg" alt="" width={22} height={22} />
              <b>{s.gear.traps}</b>
            </>
          )}
        </span>
      </div>
      <div className="v2-topbar-right">
        <Controls />
        {right}
      </div>
    </header>
  );
}

function Calendar({ day }: { day: number }) {
  return (
    <div className="v2-calendar" aria-label={`Ateşkese ${SEASON_DAYS - day + 1} gün`}>
      {Array.from({ length: SEASON_DAYS }, (_, i) => i + 1).map((d) => (
        <span
          key={d}
          className={`v2-cal-day ${d < day ? 'is-past' : d === day ? 'is-today' : ''} ${d >= WINTER_START && d <= WINTER_END ? 'is-winter' : d > WINTER_END ? 'is-final' : ''}`}
        />
      ))}
      <span className="v2-cal-label">Ateşkese {SEASON_DAYS - day + 1} gün</span>
    </div>
  );
}

export function Bar({ value, kind }: { value: number; kind: 'health' | 'morale' }) {
  const v = Math.max(0, Math.min(100, value));
  const tone = v < 30 ? 'is-crit' : v < 55 ? 'is-warn' : '';
  return (
    <span className={`v2-bar ${kind} ${tone}`} title={`${kind === 'health' ? 'Sağlık' : 'Moral'} ${Math.round(v)}`}>
      <span style={{ width: `${v}%` }} />
    </span>
  );
}

export function Portrait({ p, size = 56 }: { p: Person; size?: number }) {
  return (
    <span className={`v2-portrait ${p.status !== 'ok' ? 'is-gone' : ''}`} style={{ width: size, height: size }}>
      <img src={portrait(p.id)} alt="" />
      {p.injury > 0 && <i className={`v2-badge wound w${p.injury}`} title={p.injury === 2 ? 'Ağır yaralı' : 'Yaralı'} />}
      {p.sick && <i className="v2-badge sick" title="Hasta" />}
    </span>
  );
}

export function conditionText(p: Person): string {
  const parts: string[] = [];
  if (p.injury === 2) parts.push('ağır yaralı');
  else if (p.injury === 1) parts.push('yaralı');
  if (p.sick) parts.push('hasta');
  if (p.tired) parts.push('yorgun');
  return parts.join(', ');
}

export const crewOf = (s: GameState) => alive(s);
