import {
  CATEGORY_NAMES,
  INITIAL_FACTIONS,
  ITEMS,
  ITEM_IDS,
  DISTRICTS,
  activeCharacters,
  districtsOf,
  buyPrice,
  combatPower,
  count,
  hasActiveArchetype,
  isBroken,
  sellPrice,
  type CityTradeOffer,
  type FactionId,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
} from '@kusatma/rules';
import { useState } from 'react';
import { HUB_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { ITEM_FLAVOR, ItemThumb } from './ItemMedia';
import { Chip, Section } from './ui';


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
  createCityTradeOffer,
  acceptCityTradeOffer,
  executePlayerRaid,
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
  sendRadioMessage: (text: string) => Promise<void>;
  createCityTradeOffer: (offerItem: ItemId, offerQty: number, requestItem: ItemId, requestQty: number) => Promise<void>;
  acceptCityTradeOffer: (offer: CityTradeOffer) => Promise<void>;
  executePlayerRaid: (targetPlayerId: string, characterId: string) => Promise<void>;
}) {
  const traderItems = ITEM_IDS.filter((id) => count(state.trader.stock, id) > 0);
  const ownItems = ITEM_IDS.filter((id) => count(state.inventory, id) > 0);
  const donatable = ownItems.filter((id) => ITEMS[id].category === 'food' || ITEMS[id].category === 'medical');
  const hasMerchant = hasActiveArchetype(state, 'merchant');
  const hasEngineer = hasActiveArchetype(state, 'engineer');

  const active = activeCharacters(state).filter((c) => !isBroken(c));
  const [selectedRaiderId, setSelectedRaiderId] = useState<string>(active[0]?.id ?? '');
  const [radioDraft, setRadioDraft] = useState('');
  const [offerItem, setOfferItem] = useState<ItemId>(ownItems[0] ?? 'canned');
  const [offerQty, setOfferQty] = useState<number>(1);
  const [requestItem, setRequestItem] = useState<ItemId>('meds');
  const [requestQty, setRequestQty] = useState<number>(1);

  const effectiveRaiderId =
    active.some((c) => c.id === selectedRaiderId) ? selectedRaiderId : (active[0]?.id ?? '');

  const otherShelters = (cityState?.shelters ?? []).filter((s) => s.playerId !== playerId);

  return (
    <div className="stack">
      {/* MULTIPLAYER ONLINE SHARED CITY HUB */}
      {(view === 'online') && (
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
              <h4>Telsiz Frekansı [104.8 MHz]</h4>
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

            <div className="radio-feed">
              {(cityState?.radioMessages ?? []).length === 0 ? (
                <p className="muted small">Frekans şu an sessiz.</p>
              ) : (
                (cityState?.radioMessages ?? []).slice(0, 10).map((msg) => (
                  <div key={msg.id} className="radio-msg">
                    <div className="radio-msg-head">
                      <strong className="mono accent-text">{msg.senderName}</strong>
                      <span className="mono muted small">
                        [{msg.frequency}] · {msg.timestamp}
                      </span>
                    </div>
                    <p className="small">{msg.text}</p>
                  </div>
                ))
              )}
            </div>

            <form
              className="radio-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!radioDraft.trim()) return;
                void sendRadioMessage(radioDraft);
                setRadioDraft('');
              }}
            >
              <input
                type="text"
                className="radio-input"
                value={radioDraft}
                maxLength={220}
                onChange={(e) => setRadioDraft(e.target.value)}
                placeholder="104.8 MHz üzerinden şehre telsiz anonsu gönder..."
              />
              <button type="submit" className="small primary" disabled={!radioDraft.trim()}>
                Anons Geç
              </button>
            </form>
          </div>

          {/* City Open Trade Market */}
          <div className="card">
            <div className="section-head">
              <h4>Şehir Açık Takas Pazarı</h4>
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

        {/* Online Player Shelters & Night Raids */}
        <div className="card" style={{ marginTop: '1rem' }}>
          <div className="section-head">
            <div>
              <h4>Şehirdeki Diğer Oyuncu Sığınakları ve Gece Baskını</h4>
              <p className="muted small">
                Koruma kalkanı olmayan sığınaklara gece baskını düzenleyebilirsin. Dikkat: Alarm ve tuzak sistemi kurulu
                sığınaklara yapılan baskınlar deşifre olabilir ve ahlaki sicilini düşürür.
              </p>
            </div>
            <div className="raider-picker">
              <span className="small muted mono">Baskıncı Seç:</span>
              <select
                value={effectiveRaiderId}
                onChange={(e) => setSelectedRaiderId(e.target.value)}
              >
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
              const isProtected = sh.protectedUntilDay >= state.day;
              return (
                <div key={sh.playerId} className="card shelter-node-card">
                  <div className="facility-head">
                    <strong>{sh.playerName}</strong>
                    <Chip tone={isProtected ? 'cold' : 'warn'}>
                      {isProtected ? `Kalkan (${sh.protectedUntilDay}. güne dek)` : 'Baskına Açık'}
                    </Chip>
                  </div>
                  <div className="small muted mono">
                    Bölge: {sh.district} · Gün: {sh.day} · Kişi: {sh.survivorCount}
                  </div>
                  <div className="chips">
                    <Chip tone="neutral">
                      Savunma: {sh.defenseEstimate} ({sh.defenseScore})
                    </Chip>
                    {sh.hasTrapAlarm && <Chip tone="bad">Tuzak & Alarm Aktif</Chip>}
                    <Chip tone={sh.moralTier === 'İnsancıl' ? 'good' : sh.moralTier === 'Acımasız' ? 'bad' : 'neutral'}>
                      Sicil: {sh.moralTier}
                    </Chip>
                  </div>
                  <button
                    type="button"
                    className={isProtected || !effectiveRaiderId ? 'small' : 'small primary'}
                    disabled={isProtected || !effectiveRaiderId}
                    onClick={() => void executePlayerRaid(sh.playerId, effectiveRaiderId)}
                  >
                    {isProtected ? 'Koruma Kalkanı Aktif' : 'Gece Baskını Düzenle'}
                  </button>
                </div>
              );
            })}
          </div>

          {(cityState?.raidLogs ?? []).length > 0 && (
            <div className="raid-logs-box">
              <span className="mono small muted">SON ŞEHİR BASKIN KAYITLARI:</span>
              <ul className="raid-log-list">
                {(cityState?.raidLogs ?? []).slice(0, 4).map((log) => (
                  <li key={log.id} className="small">
                    <span className="mono muted">[{log.day}. Gün]</span> {log.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Section>
      )}

      {/* REGIONAL FACTIONS & DIPLOMACY */}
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
                <div className="faction-actions" data-guide="faction-actions">
                  {fId === 'trader' && (
                    <button
                      type="button"
                      className="small"
                      disabled={count(state.inventory, 'cigarettes') < 2 && count(state.inventory, 'coffee') < 2}
                      onClick={() => dispatch({ type: 'factionAction', factionId: 'trader', actionKind: 'bribe' })}
                    >
                      İkram Gönder (2 Sigara/Kahve · +10 İtibar)
                    </button>
                  )}
                  {fId === 'church' && (
                    <button
                      type="button"
                      className="small"
                      disabled={count(state.inventory, 'canned') < 1 && count(state.inventory, 'bandage') < 1}
                      onClick={() => dispatch({ type: 'factionAction', factionId: 'church', actionKind: 'aid' })}
                    >
                      Yardım Kolisi Gönder (+12 İtibar · +Moral)
                    </button>
                  )}
                  {fId === 'gang' && (
                    <>
                      <button
                        type="button"
                        className="small"
                        disabled={count(state.inventory, 'cigarettes') < 2 && count(state.inventory, 'coffee') < 2}
                        onClick={() => dispatch({ type: 'factionAction', factionId: 'gang', actionKind: 'bribe' })}
                      >
                        Haraç / Sigara Ver (+10 İtibar)
                      </button>
                      <button
                        type="button"
                        className="small primary"
                        disabled={Boolean(standing.bridgePassGranted) || state.tradeCredit < 12}
                        onClick={() => dispatch({ type: 'factionAction', factionId: 'gang', actionKind: 'pass' })}
                      >
                        {standing.bridgePassGranted ? 'Köprü Geçiş İzni Alındı' : 'Köprü Geçiş İzni Al (-12 kr)'}
                      </button>
                    </>
                  )}
                  {fId === 'military' && (
                    <button
                      type="button"
                      className="small"
                      disabled={(state.structures.radio ?? 0) === 0 || state.powerStorage < 8}
                      onClick={() => dispatch({ type: 'factionAction', factionId: 'military', actionKind: 'intel' })}
                    >
                      Telsiz İstihbaratı Paylaş (-8 kWh · +14 İtibar · +6 kr)
                    </button>
                  )}
                </div>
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
        aside={
          <div className="chips">
            <Chip tone="warn">Takas Bakiyesi: {state.tradeCredit}</Chip>
            <Chip tone="neutral">Yenilenme: {state.trader.restockDay}. gün</Chip>
          </div>
        }
      >
        <div className="hub-banner card">
          <div className="hub-banner-art">
            <img src={HUB_IMAGES.trader} alt="Sokak köşesindeki kara borsa tüccarı" />
          </div>
          <div className="hub-banner-body">
            <h3>Kemer Altındaki Takas Tezgahı</h3>
            <p className="muted">
              Sokağın köşesindeki tüccar her 4 günde bir şehre sızan yeni mallar getirir (sıradaki yenilenme:{' '}
              <strong>{state.trader.restockDay}. gün</strong>). Fazla malzemeni satarak takas bakiyesi biriktir, eksik erzak ve
              mühimmatı al.
            </p>
            <div className="chips">
              {hasMerchant && <Chip tone="good">Esnaf avantajı aktif (daha uygun alış/satış)</Chip>}
              {hasEngineer && <Chip tone="good">Mühendis avantajı aktif (elektronik ve pil ×2 değere satılır)</Chip>}
              {!hasMerchant && !hasEngineer && (
                <Chip tone="neutral">Para geçmiyor; yalnızca mal karşılığı takas kredisi işliyor.</Chip>
              )}
            </div>
          </div>
        </div>

        <div className="grid two">
          <div className="card">
            <div className="section-head">
              <h4>Tüccarın Tezgahı</h4>
              <span className="muted small mono">{traderItems.length} kalem mal</span>
            </div>
            {traderItems.length === 0 ? (
              <p className="muted small">Tezgahta hiçbir şey kalmadı. {state.trader.restockDay}. günü bekle.</p>
            ) : (
              <ul className="trade-visual-list">
                {traderItems.map((id) => {
                  const price = buyPrice(state, id);
                  const canAfford = state.tradeCredit >= price;
                  const qty = count(state.trader.stock, id);
                  return (
                    <li key={id} className="trade-visual-row" title={ITEM_FLAVOR[id]}>
                      <div className="trade-item-left">
                        <ItemThumb item={id} size={46} qty={qty} />
                        <div>
                          <strong>{ITEMS[id].name}</strong>
                          <div className="muted small">
                            {CATEGORY_NAMES[ITEMS[id].category]}
                            {ITEMS[id].nutrition ? ` · +${ITEMS[id].nutrition} tok` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        className={canAfford ? 'small primary' : 'small'}
                        disabled={!canAfford}
                        onClick={() => dispatch({ type: 'buy', item: id })}
                      >
                        Al · {price} kr
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="section-head">
              <h4>Sığınaktaki Malların</h4>
              <span className="muted small mono">Bakiye: {state.tradeCredit} kr</span>
            </div>
            {ownItems.length === 0 ? (
              <p className="muted small">Deponda takas edilecek bir şey kalmadı.</p>
            ) : (
              <ul className="trade-visual-list">
                {ownItems.map((id) => {
                  const price = sellPrice(state, id);
                  const qty = count(state.inventory, id);
                  const isBoosted = hasEngineer && (id === 'electronics' || id === 'battery');
                  return (
                    <li key={id} className="trade-visual-row" title={ITEM_FLAVOR[id]}>
                      <div className="trade-item-left">
                        <ItemThumb item={id} size={46} qty={qty} />
                        <div>
                          <strong>{ITEMS[id].name}</strong>
                          <div className="muted small">
                            {CATEGORY_NAMES[ITEMS[id].category]}
                            {isBoosted && <span className="good-text"> · ×2 Mühendis fiyatı</span>}
                          </div>
                        </div>
                      </div>
                      <button className="small" onClick={() => dispatch({ type: 'sell', item: id })}>
                        Sat · +{price} kr
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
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
        <div className="hub-banner card">
          <div className="hub-banner-art">
            <img src={HUB_IMAGES.church} alt="Kilise bodrumunda sığınan aileler" />
          </div>
          <div className="hub-banner-body">
            <h3>Aziz Nikola Kilisesi Mahzeni</h3>
            <p className="muted">
              Yıkık kilisenin taş mahzeninde çocuklu aileler ve yaşlılar barınıyor. Yiyecek ya da ilaç paylaşmak hem sezon
              sonundaki insani sicilini yükseltir hem de sığınaktakilerin moralini ayakta tutar (moral artışı günde bir kez
              uygulanır).
            </p>
            <div className="chips">
              <Chip tone={state.donatedToday ? 'good' : 'neutral'}>
                {state.donatedToday ? 'Bugün sığınaktakilerin morali bağışla yükseldi' : 'Bugün henüz moral artışı alınmadı'}
              </Chip>
            </div>

            {donatable.length === 0 ? (
              <p className="muted small">Deponda bağışlanabilecek gıda veya tıbbi malzeme yok.</p>
            ) : (
              <div className="donate-cards">
                {donatable.map((id) => (
                  <button key={id} className="donate-parcel" onClick={() => dispatch({ type: 'donate', item: id })}>
                    <ItemThumb item={id} size={44} qty={count(state.inventory, id)} />
                    <div className="donate-parcel-info">
                      <strong>1 {ITEMS[id].name} bağışla</strong>
                      <span className="muted small mono">+1 Yardım · +1 Sicil · +4 XP</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Section>
      )}
    </div>
  );
}
