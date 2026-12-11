import { ITEMS, ITEM_IDS, PACTS, count, type CityPact, type GameState, type ItemId, type PactKind } from '@kusatma/rules';
import { useState } from 'react';
import type { PactProposal } from '../store';
import { Chip } from './ui';

export interface PactActions {
  proposePact: (p: PactProposal) => Promise<void>;
  respondPact: (pactId: string, accept: boolean) => Promise<void>;
  cancelPact: (pactId: string) => Promise<void>;
  breakPact: (pactId: string) => Promise<void>;
  shareAllianceResource?: (targetId: string, kind: 'fuel' | 'energy') => Promise<void>;
}

const KIND_LABEL: Record<PactKind, string> = { alliance: 'İttifak', truce: 'Ateşkes', tribute: 'Haraç' };

function describe(p: CityPact, me: string): string {
  const others = p.memberNames.filter((_, i) => p.members[i] !== me).join(', ');
  if (p.kind === 'alliance') return `İttifak: ${others}. Birbirinize baskın yapılmaz, kışta yakıt ve enerji paylaşabilirsiniz.`;
  const time = p.status === 'proposed' ? `${p.turns} tur` : p.brokenBy ? `${p.brokenBy} bozdu, yarın kalkıyor` : `${p.untilTurn}. tura kadar`;
  if (p.kind === 'truce') return `Ateşkes: ${others} · ${time}.`;
  const t = p.tribute!;
  const dir = t.payerId === me ? `Sen ${others} sığınağına` : `${others} sana`;
  return `Haraç: ${dir} her gece ${t.qty} ${ITEMS[t.item].name} · ${time}.`;
}

/** Telsiz sekmesinde sığınaklar arası anlaşmalar: öneri, yanıt, bozma ve ittifak yakıt/enerji paylaşımı. */
export function PactPanel({
  state,
  playerId,
  shelters,
  pacts,
  actions,
}: {
  state: GameState;
  playerId: string;
  shelters: { playerId: string; playerName: string; finished: boolean }[];
  pacts: CityPact[];
  actions: PactActions;
}) {
  const targets = shelters.filter((s) => !s.finished);
  const [targetId, setTargetId] = useState('');
  const [kind, setKind] = useState<PactKind>('truce');
  const [turns, setTurns] = useState(4);
  const [payer, setPayer] = useState<'me' | 'them'>('them');
  const [item, setItem] = useState<ItemId>('canned');
  const [qty, setQty] = useState(1);
  const target = targets.some((t) => t.playerId === targetId) ? targetId : (targets[0]?.playerId ?? '');

  const incoming = pacts.filter((p) => p.status === 'proposed' && p.inviteeId === playerId);
  const outgoing = pacts.filter((p) => p.status === 'proposed' && p.proposerId === playerId);
  const active = pacts.filter((p) => p.status === 'active');

  const hasFuelToShare =
    count(state.inventory, 'wood') >= 2 ||
    count(state.inventory, 'charcoal') >= 1 ||
    count(state.inventory, 'fuel') >= 1;
  const hasEnergyToShare =
    count(state.inventory, 'battery') >= 1 ||
    count(state.inventory, 'powerbank') >= 1 ||
    state.powerStorage >= 12;

  return (
    <div className="card pact-panel" style={{ marginTop: '1rem' }}>
      <div className="section-head">
        <div>
          <h4>Anlaşmalar ve İttifak Kış Paylaşımı</h4>
          <p className="muted small">
            İttifak en çok {PACTS.allianceMax} sığınaklık olur ve süresizdir. Müttefikler birbirine baskın yapamaz, aynı
            mekânda çatışmaz ve kış soğuğunda birbirine yakıt (odun/kömür) ya da enerji (pil/+10 Ah) aktarabilir.
          </p>
        </div>
      </div>

      {incoming.length + outgoing.length + active.length > 0 && (
        <ul className="pact-list">
          {incoming.map((p) => (
            <li key={p.id} className="pact-row incoming">
              <Chip tone="warn">Öneri</Chip>
              <span className="small">
                {p.memberNames[0]} öneriyor · {describe(p, playerId)}
              </span>
              <span className="pact-buttons">
                <button type="button" className="small primary" onClick={() => void actions.respondPact(p.id, true)}>
                  Kabul et
                </button>
                <button type="button" className="small" onClick={() => void actions.respondPact(p.id, false)}>
                  Reddet
                </button>
              </span>
            </li>
          ))}
          {outgoing.map((p) => (
            <li key={p.id} className="pact-row">
              <Chip tone="neutral">Bekliyor</Chip>
              <span className="small">{describe(p, playerId)}</span>
              <span className="pact-buttons">
                <button type="button" className="small" onClick={() => void actions.cancelPact(p.id)}>
                  Geri çek
                </button>
              </span>
            </li>
          ))}
          {active.map((p) => {
            const freeing = p.kind === 'tribute' && p.tribute?.receiverId === playerId;
            const allyPairs =
              p.kind === 'alliance'
                ? p.members
                    .map((id, idx) => ({ id, name: p.memberNames[idx] ?? 'Müttefik' }))
                    .filter((m) => m.id !== playerId)
                : [];
            return (
              <li key={p.id} className="pact-row">
                <Chip tone={p.brokenBy ? 'bad' : 'good'}>{KIND_LABEL[p.kind]}</Chip>
                <span className="small">{describe(p, playerId)}</span>
                {!p.brokenBy && (
                  <span className="pact-buttons">
                    {actions.shareAllianceResource &&
                      allyPairs.map((ally) => (
                        <span key={ally.id} className="pact-share-group">
                          <button
                            type="button"
                            className="small primary"
                            disabled={!hasFuelToShare}
                            title={
                              hasFuelToShare
                                ? `${ally.name} sığınağına 2 odun veya 1 kömür/yakıt gönder (+1 ahlak sicili)`
                                : 'Gönderilecek yeterli yakıt yok (2 odun, 1 kömür veya 1 yakıt bidonu gerekir)'
                            }
                            onClick={() => void actions.shareAllianceResource!(ally.id, 'fuel')}
                          >
                            🔥 Yakıt ({ally.name})
                          </button>
                          <button
                            type="button"
                            className="small"
                            disabled={!hasEnergyToShare}
                            title={
                              hasEnergyToShare
                                ? `${ally.name} sığınağına 1 pil/powerbank veya +10 Ah akü şarjı aktar (+1 ahlak sicili)`
                                : 'Gönderilecek yeterli enerji yok (1 pil, 1 powerbank veya 12+ Ah akü gerekir)'
                            }
                            onClick={() => void actions.shareAllianceResource!(ally.id, 'energy')}
                          >
                            ⚡ Enerji
                          </button>
                        </span>
                      ))}
                    <button type="button" className="small" onClick={() => void actions.breakPact(p.id)}>
                      {p.kind === 'alliance' ? 'Ayrıl' : freeing ? 'Haracı bırak' : 'Boz'}
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {targets.length > 0 ? (
        <div className="pact-form">
          <select value={target} onChange={(e) => setTargetId(e.target.value)} aria-label="Sığınak">
            {targets.map((t) => (
              <option key={t.playerId} value={t.playerId}>
                {t.playerName}
              </option>
            ))}
          </select>
          <select value={kind} onChange={(e) => setKind(e.target.value as PactKind)} aria-label="Anlaşma türü">
            <option value="truce">Ateşkes</option>
            <option value="alliance">İttifak</option>
            <option value="tribute">Haraç</option>
          </select>
          {kind !== 'alliance' && (
            <select value={turns} onChange={(e) => setTurns(Number(e.target.value))} aria-label="Süre">
              {Array.from({ length: PACTS.maxTurns - PACTS.minTurns + 1 }, (_, i) => PACTS.minTurns + i).map((n) => (
                <option key={n} value={n}>
                  {n} tur
                </option>
              ))}
            </select>
          )}
          {kind === 'tribute' && (
            <>
              <select value={payer} onChange={(e) => setPayer(e.target.value as 'me' | 'them')} aria-label="Kim öder">
                <option value="them">O bana versin</option>
                <option value="me">Ben ona vereyim</option>
              </select>
              <select value={item} onChange={(e) => setItem(e.target.value as ItemId)} aria-label="Mal">
                {ITEM_IDS.map((id) => (
                  <option key={id} value={id}>
                    {ITEMS[id].name}
                    {payer === 'me' ? ` (depoda ${count(state.inventory, id)})` : ''}
                  </option>
                ))}
              </select>
              <select value={qty} onChange={(e) => setQty(Number(e.target.value))} aria-label="Adet">
                {Array.from({ length: PACTS.tributeMaxQty }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    gecede {n}
                  </option>
                ))}
              </select>
            </>
          )}
          <button
            type="button"
            className="small primary"
            disabled={!target}
            onClick={() =>
              void actions.proposePact({
                kind,
                targetId: target,
                ...(kind !== 'alliance' ? { turns } : {}),
                ...(kind === 'tribute' ? { item, qty, payer } : {}),
              })
            }
          >
            Öner
          </button>
        </div>
      ) : (
        <p className="muted small">Şehirde anlaşma yapılacak başka sığınak yok.</p>
      )}
    </div>
  );
}
