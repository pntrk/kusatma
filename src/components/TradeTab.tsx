import {
  INITIAL_FACTIONS,
  ITEMS,
  ITEM_IDS,
  DISTRICTS,
  activeCharacters,
  districtsOf,
  combatPower,
  count,
  isBroken,
  type CityPact,
  type CityTradeOffer,
  type FactionId,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
  type RadioChannel,
  type RadioMessage,
  firstNameOf,
} from '@kusatma/rules';
import { useState } from 'react';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';
import { Chip, Section } from './ui';
import { PactPanel, type PactActions } from './PactPanel';
import { SeasonBoard } from './SeasonBoard';
import { ChurchShelter, FactionActions, TraderStall } from './HubPanels';
import { FactionRequestList } from './FactionRequests';


const MUTED_PLAYERS_KEY = 'kusatma/muted-players-v1';

function loadMutedPlayers(): string[] {
  try {
    const raw = localStorage.getItem(MUTED_PLAYERS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export type MarketView = 'market' | 'diplomacy' | 'online';

export function TradeTab({
  state,
  dispatch,
  cityState,
  playerId,
  playerName,
  setPlayerName,
  wsConnected,
  sendRadioMessage,
  privateRadio = [],
  onReportPlayer,
  createCityTradeOffer,
  acceptCityTradeOffer,
  cancelCityTradeOffer,
  online,
  pacts,
  pactActions,
  view,
}: {
  view: MarketView;
  state: GameState;
  dispatch: Dispatch;
  cityState: MultiplayerCityState | null;
  playerId: string;
  playerName: string;
  setPlayerName: (name: string) => void;
  wsConnected: boolean;
  sendRadioMessage: (text: string, opts?: { channel?: RadioChannel; recipientId?: string }) => Promise<void>;
  privateRadio?: RadioMessage[];
  onReportPlayer?: (targetPlayerId: string, reason: string) => Promise<void>;
  createCityTradeOffer: (offerItem: ItemId, offerQty: number, requestItem: ItemId, requestQty: number) => Promise<void>;
  acceptCityTradeOffer: (offer: CityTradeOffer) => Promise<void>;
  cancelCityTradeOffer: (offer: CityTradeOffer) => Promise<void>;
  /** Sunucuya bağlı çevrimiçi oyun mu (değilse telsiz bölümü yalnızca bilgi verir). */
  online: boolean;
  pacts: CityPact[];
  pactActions: PactActions;
}) {
  const ownItems = ITEM_IDS.filter((id) => count(state.inventory, id) > 0);

  const active = activeCharacters(state).filter((c) => !isBroken(c));
  const [selectedRaiderId, setSelectedRaiderId] = useState<string>(active[0]?.id ?? '');
  const [radioDraft, setRadioDraft] = useState('');
  const [radioChannel, setRadioChannel] = useState<RadioChannel>('public');
  const [directTargetId, setDirectTargetId] = useState<string>('');
  const [mutedIds, setMutedIds] = useState<string[]>(() => loadMutedPlayers());
  const [offerItem, setOfferItem] = useState<ItemId>(ownItems[0] ?? 'canned');
  const [offerQty, setOfferQty] = useState<number>(1);
  const [requestItem, setRequestItem] = useState<ItemId>('meds');
  const [requestQty, setRequestQty] = useState<number>(1);

  const effectiveRaiderId =
    active.some((c) => c.id === selectedRaiderId) ? selectedRaiderId : (active[0]?.id ?? '');

  const otherShelters = (cityState?.shelters ?? []).filter((s) => s.playerId !== playerId);
  const hasAlliance = pacts.some((x) => x.kind === 'alliance' && x.status === 'active');
  const effectiveDirectTarget =
    otherShelters.some((s) => s.playerId === directTargetId) ? directTargetId : (otherShelters[0]?.playerId ?? '');

  const toggleMute = (id: string) => {
    const next = mutedIds.includes(id) ? mutedIds.filter((x) => x !== id) : [...mutedIds, id];
    setMutedIds(next);
    try {
      localStorage.setItem(MUTED_PLAYERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const visibleMessages: RadioMessage[] = (
    radioChannel === 'public'
      ? (cityState?.radioMessages ?? [])
      : privateRadio.filter((m) => m.channel === radioChannel)
  ).filter((m) => m.isSystem || !mutedIds.includes(m.senderId));

  return (
    <div className="stack">
      {/* MULTIPLAYER ONLINE SHARED CITY HUB */}
      {view === 'online' && !online && (
        <Section title="Telsiz ve diğer sığınaklar" subtitle="Bu sürüm sunucusuz, tek oyunculu çalışıyor.">
          <p className="muted small">
            Çevrimiçi şehir için oyun, çok oyunculu sunucuyla birlikte açılmalı. O zaman diğer sığınaklarla takas, telsiz ve
            baskın burada görünür.
          </p>
        </Section>
      )}
      {(view === 'online' && online) && (
      <Section
        title="Telsiz ve diğer sığınaklar"
        subtitle="Aynı kuşatma altındaki diğer sığınaklarla 104.8 MHz frekansından haberleş, açık takas ilanları ver veya gece baskını düzenle."
        aside={
          <div className="chips">
            <Chip tone={wsConnected ? 'good' : 'warn'}>
              {wsConnected ? 'Sunucu Bağlantısı: Çevrimiçi (Canlı)' : 'Sunucu Bağlantısı: Senkronize ediliyor'}
            </Chip>
            <Chip tone={(state.structures.radio ?? 0) > 0 ? 'good' : 'neutral'}>
              Telsiz İstasyonu: {(state.structures.radio ?? 0) > 0 ? 'Kurulu' : 'Kurulu Değil'}
            </Chip>
          </div>
        }
      >
        <div className="grid two">
          {/* Radio Frequency 104.8 MHz */}
          <div className="card">
            <div className="section-head">
              <h4>Telsiz (104.8 MHz)</h4>
              <div className="callsign-box">
                <span className="mono small muted">Çağrı Adı:</span>
                <input
                  type="text"
                  className="callsign-input"
                  value={playerName}
                  maxLength={24}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Sığınak Çağrı Adı"
                />
              </div>
            </div>

            <div className="chips" style={{ marginBottom: 8 }}>
              <button
                type="button"
                className={`small ${radioChannel === 'public' ? 'primary' : ''}`}
                onClick={() => setRadioChannel('public')}
              >
                📻 Ortak (104.8)
              </button>
              <button
                type="button"
                className={`small ${radioChannel === 'alliance' ? 'primary' : ''}`}
                disabled={!hasAlliance}
                title={hasAlliance ? 'Yalnız ittifak üyeleri görür' : 'Aktif ittifak gerekli'}
                onClick={() => setRadioChannel('alliance')}
              >
                🛡 İttifak Kanalı
              </button>
              <button
                type="button"
                className={`small ${radioChannel === 'direct' ? 'primary' : ''}`}
                disabled={otherShelters.length === 0}
                onClick={() => setRadioChannel('direct')}
              >
                🔒 Özel Frekans
              </button>
              {radioChannel === 'direct' && otherShelters.length > 0 && (
                <select
                  value={effectiveDirectTarget}
                  onChange={(e) => setDirectTargetId(e.target.value)}
                  aria-label="Özel mesaj alıcısı"
                >
                  {otherShelters.map((s) => (
                    <option key={s.playerId} value={s.playerId}>
                      Alıcı: {s.playerName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {mutedIds.length > 0 && (
              <div className="muted small" style={{ marginBottom: 6 }}>
                Sessize alınan sığınak: {mutedIds.length}{' '}
                <button type="button" className="link small" onClick={() => { setMutedIds([]); localStorage.removeItem(MUTED_PLAYERS_KEY); }}>
                  (Tümünü aç)
                </button>
              </div>
            )}

            <div className="radio-feed">
              {visibleMessages.length === 0 ? (
                <p className="muted small">Bu frekans şu an sessiz.</p>
              ) : (
                visibleMessages.slice(0, 12).map((msg) => {
                  const canModerate = !msg.isSystem && msg.senderId !== playerId && msg.senderId !== 'system';
                  return (
                    <div key={msg.id} className="radio-msg">
                      <div className="radio-msg-head">
                        <strong className="mono accent-text">
                          {msg.senderName}
                          {msg.channel === 'direct' && msg.recipientName ? ` → ${msg.recipientName}` : ''}
                        </strong>
                        <span className="mono muted small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span>[{msg.frequency}] · {msg.timestamp}</span>
                          {canModerate && (
                            <>
                              <button
                                type="button"
                                className="link small"
                                title="Bu sığınağın telsiz mesajlarını gizle"
                                onClick={() => toggleMute(msg.senderId)}
                              >
                                Sessize al
                              </button>
                              {onReportPlayer && (
                                <button
                                  type="button"
                                  className="link small"
                                  title="Rahatsız edici mesajı bildir"
                                  onClick={() => void onReportPlayer(msg.senderId, msg.text)}
                                >
                                  Bildir
                                </button>
                              )}
                            </>
                          )}
                        </span>
                      </div>
                      <p className="small">{msg.text}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              className="radio-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!radioDraft.trim()) return;
                void sendRadioMessage(radioDraft, {
                  channel: radioChannel,
                  ...(radioChannel === 'direct' ? { recipientId: effectiveDirectTarget } : {}),
                });
                setRadioDraft('');
              }}
            >
              <input
                type="text"
                className="radio-input"
                value={radioDraft}
                maxLength={220}
                onChange={(e) => setRadioDraft(e.target.value)}
                placeholder={
                  radioChannel === 'alliance'
                    ? 'İttifak üyelerine şifreli mesaj gönder...'
                    : radioChannel === 'direct'
                      ? 'Seçili sığınağa özel telsiz mesajı gönder...'
                      : '104.8 MHz üzerinden şehre telsiz anonsu gönder...'
                }
              />
              <button type="submit" className="small primary" disabled={!radioDraft.trim()}>
                Anons Geç
              </button>
            </form>
          </div>

          {/* City Open Trade Market */}
          <div className="card">
            <div className="section-head">
              <h4>Açık takas pazarı</h4>
              <span className="mono small muted">{(cityState?.tradeOffers ?? []).length} aktif ilan</span>
            </div>

            <div className="trade-offer-create">
              <div className="mono small muted">YENİ TAKAS İLANI VER</div>
              <div className="trade-offer-form-row">
                <div className="trade-offer-side">
                  <span className="small muted">Vereceğin:</span>
                  <select
                    value={offerItem}
                    onChange={(e) => setOfferItem(e.target.value as ItemId)}
                  >
                    {ITEM_IDS.map((id) => (
                      <option key={id} value={id}>
                        {ITEMS[id].name} (Stok: {count(state.inventory, id)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={offerQty}
                    onChange={(e) => setOfferQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <div className="trade-offer-side">
                  <span className="small muted">İstediğin:</span>
                  <select
                    value={requestItem}
                    onChange={(e) => setRequestItem(e.target.value as ItemId)}
                  >
                    {ITEM_IDS.map((id) => (
                      <option key={id} value={id}>
                        {ITEMS[id].name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={requestQty}
                    onChange={(e) => setRequestQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <button
                  type="button"
                  className="small primary"
                  disabled={count(state.inventory, offerItem) < offerQty}
                  onClick={() => void createCityTradeOffer(offerItem, offerQty, requestItem, requestQty)}
                >
                  İlan Yayınla
                </button>
              </div>
            </div>

            <ul className="trade-visual-list">
              {(cityState?.tradeOffers ?? []).map((offer) => {
                const isOwn = offer.sellerId === playerId;
                const canAccept = !isOwn && count(state.inventory, offer.requestItem) >= offer.requestQty;
                return (
                  <li key={offer.id} className="trade-visual-row">
                    <div className="trade-item-left">
                      <ItemThumb item={offer.offerItem} size={40} qty={offer.offerQty} />
                      <div>
                        <strong>
                          {offer.offerQty}× {ITEMS[offer.offerItem].name} ↔ {offer.requestQty}×{' '}
                          {ITEMS[offer.requestItem].name}
                        </strong>
                        <div className="muted small mono">
                          Satıcı: {offer.sellerName} {isOwn ? '(Senin İlanın)' : ''}
                        </div>
                      </div>
                    </div>
                    {isOwn && (
                      <button type="button" className="small" onClick={() => void cancelCityTradeOffer(offer)}>
                        İlanı Kaldır
                      </button>
                    )}
                    {!isOwn && (
                      <button
                        type="button"
                        className={canAccept ? 'small primary' : 'small'}
                        disabled={!canAccept}
                        onClick={() => void acceptCityTradeOffer(offer)}
                      >
                        Takası Kabul Et
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <SeasonBoard city={cityState} playerId={playerId} />

        {/* Online Player Shelters & Night Raids */}
        <div className="card" style={{ marginTop: '1rem' }}>
          <div className="section-head">
            <div>
              <h4>Diğer sığınaklar ve gece baskını</h4>
              <p className="muted small">
                Baskın bir gece emridir: seçtiğin kişi bu gece o sığınağa gider, gece herkesle birlikte çözülür ve sonucu
                sabah raporunda görürsün. Evinde olan taraf güçlüdür; dışarıdakiler savunmaya katılmaz. Bir gecede tek
                sığınağa gidilir, yakın zamanda soyulmuş evden az şey çıkar, kendinden çok küçük sığınağa saldırmak
                ekibin moralini ve sicilini düşürür.
              </p>
            </div>
            <div className="raider-picker">
              <span className="small muted mono">Kim gidecek:</span>
              <select value={effectiveRaiderId} onChange={(e) => setSelectedRaiderId(e.target.value)}>
                {active.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Savaş: {combatPower(c, c.equipment.weapon, true, state)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid tight">
            {otherShelters.map((sh) => {
              const isProtected = sh.shielded;
              const pact = state.sharedCity?.targets?.find((t) => t.id === sh.playerId)?.pact;
              const goers = active.filter(
                (c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === sh.playerId,
              );
              const order = (mode: 'raid' | 'scout') => {
                const c = active.find((x) => x.id === effectiveRaiderId);
                if (!c) return;
                dispatch({
                  type: 'setNightTask',
                  charId: c.id,
                  task: { kind: 'raidPlayer', targetPlayerId: sh.playerId, weapon: c.equipment.weapon, mode },
                });
              };
              return (
                <div key={sh.playerId} className="card shelter-node-card">
                  <div className="facility-head">
                    <strong>{sh.playerName}</strong>
                    <Chip tone={isProtected || sh.waiting ? 'cold' : 'warn'}>
                      {sh.waiting ? 'Yeni sezonu bekliyor' : sh.finished ? 'Sezonu bitti' : isProtected ? `Kalkan (${sh.shieldTurnsLeft} tur)` : 'Baskına açık'}
                    </Chip>
                  </div>
                  <div className="small muted mono">
                    Bölge: {sh.district} · Gün: {sh.day} · Kişi: {sh.survivorCount}
                  </div>
                  <div className="chips">
                    <Chip tone="neutral">Savunma izlenimi: {sh.defenseEstimate}</Chip>
                    {sh.hasTrapAlarm && <Chip tone="bad">Tuzak ve alarm var</Chip>}
                    {pact && (
                      <Chip tone="good">{pact === 'alliance' ? 'Müttefik' : pact === 'truce' ? 'Ateşkes' : 'Haraç anlaşması'}</Chip>
                    )}
                    <Chip tone={sh.moralTier === 'İnsancıl' ? 'good' : sh.moralTier === 'Acımasız' ? 'bad' : 'neutral'}>
                      Sicil: {sh.moralTier}
                    </Chip>
                  </div>
                  {goers.length > 0 && (
                    <div className="raid-goers small">
                      Bu gece:{' '}
                      {goers.map((c) => (
                        <span key={c.id} className="raid-goer">
                          {firstNameOf(c.name)} ({c.orders.night.kind === 'raidPlayer' && c.orders.night.mode === 'scout' ? 'gözetleme' : 'baskın'}){' '}
                          <button
                            type="button"
                            className="raid-recall"
                            onClick={() => dispatch({ type: 'setNightTask', charId: c.id, task: { kind: 'sleep' } })}
                          >
                            geri çağır
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {!sh.finished && !sh.waiting && (
                    <div className="raid-actions">
                      <button
                        type="button"
                        className={isProtected || pact || !effectiveRaiderId ? 'small' : 'small primary'}
                        disabled={isProtected || !!pact || !effectiveRaiderId}
                        onClick={() => order('raid')}
                      >
                        {pact ? 'Anlaşma var' : isProtected ? 'Kalkan var' : 'Bu gece baskına gönder'}
                      </button>
                      <button type="button" className="small" disabled={!effectiveRaiderId} onClick={() => order('scout')}>
                        Gözetlemeye gönder
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <PactPanel
            state={state}
            playerId={playerId}
            shelters={otherShelters.filter((s) => !s.waiting)}
            pacts={pacts}
            actions={pactActions}
          />

          {(cityState?.raidLogs ?? []).length > 0 && (
            <div className="raid-logs-box">
              <span className="mono small muted">SON ŞEHİR BASKIN KAYITLARI:</span>
              <ul className="raid-log-list">
                {(cityState?.raidLogs ?? []).slice(0, 4).map((log) => (
                  <li key={log.id} className="small">
                    <span className="mono muted">[{log.turn}. tur]</span> {log.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Section>
      )}

      {/* REGIONAL FACTIONS & DIPLOMACY */}
      {view === 'diplomacy' && (
        <Section
          title="Açık istekler"
          subtitle="Fraksiyonlar senden malzeme ya da savunma desteği istiyor. Teslim edersen ödül alırsın ama rakipleri bundan hoşlanmaz; süresi geçen istek itibar kaybettirir."
        >
          <FactionRequestList state={state} dispatch={dispatch} requests={state.factionRequests ?? []} empty="Şu an kimse senden bir şey istemiyor." />
        </Section>
      )}

      {(view === 'diplomacy') && (
      <Section
        title="Fraksiyonlar"
        subtitle="Mahalleleri tutan gruplarla ilişkini yönet. Dost (+25) bölgelerde risk yarıya iner, düşman (-20) bölgeler ve geçişler tehlikelidir. Her destek fraksiyonun en zayıf bölgesini güçlendirir; istihbarat bölgelerini haritaya ekler."
      >
        <div className="grid two">
          {(Object.keys(INITIAL_FACTIONS) as FactionId[]).map((fId) => {
            const standing = state.factions[fId] ?? INITIAL_FACTIONS[fId];
            const rep = standing.reputation;
            const repTone = rep >= 25 ? 'good' : rep <= -20 ? 'bad' : 'neutral';
            const repLabel = rep >= 40 ? 'Müttefik' : rep >= 15 ? 'Dostane' : rep <= -25 ? 'Düşman' : 'Mesafeli';
            return (
              <div key={fId} className="card faction-card">
                <div className="facility-head">
                  <div>
                    <strong>{standing.name}</strong>
                    <div className="muted small mono">
                      Bölgeler:{' '}
                      {districtsOf(state, fId)
                        .map((d) => (state.districts[d].fog === 'hidden' ? '?' : DISTRICTS[d].name))
                        .join(', ') || 'yok'}
                    </div>
                  </div>
                  <Chip tone={repTone}>
                    {repLabel} ({rep >= 0 ? `+${rep}` : rep})
                  </Chip>
                </div>
                <p className="muted small">{standing.description}</p>
                <FactionActions state={state} dispatch={dispatch} factionId={fId} />
              </div>
            );
          })}
        </div>
      </Section>
      )}

      {/* BLACK MARKET TRADER */}
      {(view === 'market') && (
      <Section
        title="Kara borsa"
        subtitle={
          state.sharedCity
            ? 'Bu tüccar şehirdeki bütün sığınaklarla ortak: aldığın mal başkasına kalmaz, başkasının aldığı sana. Alışveriş geri alınamaz.'
            : undefined
        }
        aside={
          <div className="chips">
            <Chip tone="warn">Takas Bakiyesi: {state.tradeCredit}</Chip>
            <Chip tone="neutral">Yenilenme: {state.trader.restockDay}. gün</Chip>
          </div>
        }
      >
        <TraderStall state={state} dispatch={dispatch} />
      </Section>
      )}

      {/* CHURCH BASEMENT DONATION */}
      {(view === 'market') && (
      <Section
        title="Kilisedeki aileler"
        aside={
          <div className="chips">
            <Chip tone="good">Yardım edilen: {state.helped}</Chip>
            <Chip tone={state.moralRecord >= 0 ? 'good' : 'bad'}>Ahlaki sicil: {state.moralRecord}</Chip>
          </div>
        }
      >
        <ChurchShelter state={state} dispatch={dispatch} />
      </Section>
      )}
    </div>
  );
}
