import {
  DISTRICTS,
  INITIAL_FACTIONS,
  ITEMS,
  count,
  isOffensiveActive,
  rivalNames,
  type FactionRequest,
  type GameState,
} from '@kusatma/rules';
import type { Dispatch } from '../store';
import { FACTION_COLORS } from '../territoryUi';
import { ItemThumb } from './ItemMedia';
import { Chip } from './ui';

function rewardChips(r: FactionRequest): string[] {
  const out = [`+${r.reward.rep} itibar`];
  if (r.reward.credit) out.push(`+${r.reward.credit} kr`);
  for (const [id, n] of Object.entries(r.reward.items ?? {})) out.push(`+${n} ${ITEMS[id as keyof typeof ITEMS].name}`);
  if (r.reward.hold && r.district) out.push(`${DISTRICTS[r.district].name} +${r.reward.hold} hakimiyet`);
  if (r.reward.raidShieldDays) out.push(`${r.reward.raidShieldDays} gece baskın yok`);
  if (r.reward.intel) out.push('Bölgeleri haritada açılır');
  if (r.reward.morale) out.push(`Ekibe +${r.reward.morale} moral`);
  return out;
}

export function FactionRequestCard({
  state,
  dispatch,
  request: r,
  compact = false,
}: {
  state: GameState;
  dispatch: Dispatch;
  request: FactionRequest;
  compact?: boolean;
}) {
  const items = Object.entries(r.items) as [keyof typeof ITEMS, number][];
  const ready = items.every(([id, n]) => count(state.inventory, id) >= n);
  const left = r.dueDay - state.day;
  const rivals = rivalNames(r.faction);
  const off = r.kind === 'defend' ? state.offensives.find((o) => r.id === `req_def_${o.id}`) : undefined;
  return (
    <article className={`freq ${compact ? 'compact' : ''} ${ready ? 'ready' : ''}`} style={{ ['--fc' as string]: FACTION_COLORS[r.faction] }} data-request={r.id}>
      <header className="freq-head">
        <span className="freq-faction">{INITIAL_FACTIONS[r.faction].name}</span>
        <Chip tone={left <= 0 ? 'bad' : left === 1 ? 'warn' : 'neutral'}>
          {left <= 0 ? 'Bugün son gün' : left === 1 ? 'Yarın son gün' : `${left} gün kaldı`}
        </Chip>
      </header>
      <h4 className="freq-title">
        {r.kind === 'defend' ? '🛡 ' : ''}
        {r.title}
      </h4>
      {!compact && <p className="muted small no-margin">{r.text}</p>}
      {off && (
        <p className="small freq-front">
          {isOffensiveActive(off, state.day) ? 'Saldırı sürüyor' : `Saldırı ${off.startDay - state.day === 1 ? 'yarın' : `${off.startDay - state.day} gün sonra`} başlıyor`} ·
          hakimiyet {state.districts[off.target].hold}
        </p>
      )}
      <div className="freq-items">
        {items.map(([id, n]) => {
          const have = count(state.inventory, id);
          return (
            <span key={id} className={`freq-item ${have >= n ? 'ok' : 'short'}`} title={`${ITEMS[id].name}: ${n} isteniyor, sende ${have} var`}>
              <ItemThumb item={id} size={30} />
              <span className="freq-item-text">
                <b>
                  {n} {ITEMS[id].name}
                </b>
                <em>sende {have}</em>
              </span>
            </span>
          );
        })}
      </div>
      <div className="freq-rewards">
        {rewardChips(r).map((t) => (
          <span key={t} className="freq-reward">
            {t}
          </span>
        ))}
      </div>
      {rivals.length > 0 && <p className="small freq-rivals">Bundan hoşlanmayacaklar: {rivals.join(', ')}</p>}
      <button
        type="button"
        className={ready ? 'small primary' : 'small'}
        disabled={!ready}
        onClick={() => dispatch({ type: 'fulfillRequest', requestId: r.id })}
      >
        {ready ? 'Teslim et' : 'Malzeme eksik'}
      </button>
    </article>
  );
}

export function FactionRequestList({
  state,
  dispatch,
  requests,
  empty,
  compact,
}: {
  state: GameState;
  dispatch: Dispatch;
  requests: FactionRequest[];
  empty?: string;
  compact?: boolean;
}) {
  if (requests.length === 0) return empty ? <p className="muted small">{empty}</p> : null;
  return (
    <div className="freq-list">
      {requests.map((r) => (
        <FactionRequestCard key={r.id} state={state} dispatch={dispatch} request={r} compact={compact} />
      ))}
    </div>
  );
}
