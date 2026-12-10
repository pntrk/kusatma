import {
  ARCHETYPES,
  CATEGORY_NAMES,
  DISTRICTS,
  HOME_DISTRICT,
  INITIAL_FACTIONS,
  ITEMS,
  ITEM_IDS,
  LOCATIONS,
  LOCATION_IDS,
  canAssignMission,
  activeCharacters,
  allocateWeapons,
  buyPrice,
  count,
  marketMult,
  dailyPowerBalance,
  districtsOf,
  factionAttitude,
  hasActiveArchetype,
  healthLabel,
  homeDefense,
  isContested,
  isOffensiveActive,
  isWinter,
  neighbors,
  raidChance,
  sellPrice,
  type DistrictId,
  type FactionId,
  type GameState,
  type ItemId,
  type LocationId,
  type NightMission,
} from '@kusatma/rules';
import { ARCHETYPE_PORTRAITS, HUB_IMAGES, LOCATION_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { ATTITUDE_LABELS, ATTITUDE_TONE, controllerColor, controllerShort } from '../territoryUi';
import { ITEM_FLAVOR, ItemThumb } from './ItemMedia';
import { FactionRequestList } from './FactionRequests';
import { Chip } from './ui';

/** Şehir haritasında tıklanabilen sabit yerler. */
export type CityPlace =
  | { kind: 'home' }
  | { kind: 'trader' }
  | { kind: 'church' }
  | { kind: 'district'; id: DistrictId };

function repLabel(rep: number): { text: string; tone: 'good' | 'neutral' | 'bad' } {
  const tone = rep >= 25 ? 'good' : rep <= -20 ? 'bad' : 'neutral';
  const text = rep >= 40 ? 'Müttefik' : rep >= 15 ? 'Dostane' : rep <= -25 ? 'Düşman' : 'Mesafeli';
  return { text: `${text} (${rep >= 0 ? `+${rep}` : rep})`, tone };
}

/** Bir fraksiyonla yapılabilecek ilişki hamleleri (Fraksiyonlar sekmesi ve harita panelleri ortak kullanır). */
export function FactionActions({ state, dispatch, factionId }: { state: GameState; dispatch: Dispatch; factionId: FactionId }) {
  const standing = state.factions[factionId] ?? INITIAL_FACTIONS[factionId];
  const inv = state.inventory;
  return (
    <div className="faction-actions" data-guide="faction-actions">
      {factionId === 'trader' && (
        <button
          type="button"
          className="small"
          disabled={count(inv, 'cigarettes') < 2 && count(inv, 'coffee') < 2}
          onClick={() => dispatch({ type: 'factionAction', factionId: 'trader', actionKind: 'bribe' })}
        >
          İkram Gönder (2 Sigara/Kahve · +10 İtibar)
        </button>
      )}
      {factionId === 'church' && (
        <button
          type="button"
          className="small"
          disabled={count(inv, 'canned') < 1 && count(inv, 'bandage') < 1}
          onClick={() => dispatch({ type: 'factionAction', factionId: 'church', actionKind: 'aid' })}
        >
          Yardım Kolisi Gönder (+12 İtibar · +Moral)
        </button>
      )}
      {factionId === 'gang' && (
        <>
          <button
            type="button"
            className="small"
            disabled={count(inv, 'cigarettes') < 2 && count(inv, 'coffee') < 2}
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
      {factionId === 'military' && (
        <button
          type="button"
          className="small"
          disabled={(state.structures.radio ?? 0) === 0 || state.powerStorage < 8}
          onClick={() => dispatch({ type: 'factionAction', factionId: 'military', actionKind: 'intel' })}
        >
          Telsiz İstihbaratı Paylaş (-8 Ah · +14 İtibar · +6 kr)
        </button>
      )}
    </div>
  );
}

function FactionStrip({ state, dispatch, factionId }: { state: GameState; dispatch: Dispatch; factionId: FactionId }) {
  const standing = state.factions[factionId] ?? INITIAL_FACTIONS[factionId];
  const rep = repLabel(standing.reputation);
  return (
    <div className="hp-faction">
      <div className="hp-faction-head">
        <strong>{standing.name}</strong>
        <Chip tone={rep.tone}>{rep.text}</Chip>
      </div>
      <p className="muted small no-margin">{standing.description}</p>
      <FactionActions state={state} dispatch={dispatch} factionId={factionId} />
    </div>
  );
}

/** Kara borsa tezgahı: al/sat listeleri. */
export function TraderStall({ state, dispatch, compact = false }: { state: GameState; dispatch: Dispatch; compact?: boolean }) {
  const traderItems = ITEM_IDS.filter((id) => count(state.trader.stock, id) > 0);
  const ownItems = ITEM_IDS.filter((id) => count(state.inventory, id) > 0);
  const hasMerchant = hasActiveArchetype(state, 'merchant');
  const hasEngineer = hasActiveArchetype(state, 'engineer');

  return (
    <>
      <div className={`hub-banner card ${compact ? 'compact' : ''}`}>
        <div className="hub-banner-art">
          <img src={HUB_IMAGES.trader} alt="Sokak köşesindeki kara borsa tüccarı" />
        </div>
        <div className="hub-banner-body">
          <h3>Kemer altındaki takas tezgâhı</h3>
          <p className="muted">
            Sokağın köşesindeki tüccar her 4 günde bir şehre sızan yeni mallar getirir (sıradaki yenilenme:{' '}
            <strong>{state.trader.restockDay}. gün</strong>). Fazla malzemeni satarak takas bakiyesi biriktir, eksik erzak ve
            mühimmatı al.
          </p>
          <div className="chips">
            {compact && <Chip tone="warn">Takas Bakiyesi: {state.tradeCredit} kr</Chip>}
            {hasMerchant && <Chip tone="good">Esnaf avantajı aktif (daha uygun alış/satış)</Chip>}
            {hasEngineer && <Chip tone="good">Mühendis avantajı aktif (elektronik ve pil ×2 değere satılır)</Chip>}
            {!hasMerchant && !hasEngineer && (
              <Chip tone="neutral">Para geçmiyor; yalnızca mal karşılığı takas kredisi işliyor.</Chip>
            )}
            {state.sharedCity?.supply && (
              <>
                <Chip tone={state.sharedCity.supply.food < 0.4 ? 'bad' : 'neutral'}>
                  Şehirde yiyecek: %{Math.round(state.sharedCity.supply.food * 100)}
                </Chip>
                <Chip tone={state.sharedCity.supply.medical < 0.4 ? 'bad' : 'neutral'}>
                  Şehirde ilaç: %{Math.round(state.sharedCity.supply.medical * 100)}
                </Chip>
              </>
            )}
          </div>
          {state.sharedCity && (
            <p className="muted small">
              Ortak tezgâh: herkes aynı tüccardan alır, sattığın mal tezgâha geçer. Çok alınan mal pahalanır, çok satılan
              ucuzlar; fiyatlar her gece biraz yatışır. Şehirde yiyecek ve ilaç azaldıkça bunlar da pahalanır.
            </p>
          )}
        </div>
      </div>

      <div className={compact ? 'stack' : 'grid two'}>
        <div className="card">
          <div className="section-head">
            <h4>Tüccarın tezgâhı</h4>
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
                          <MarketTrend state={state} item={id} />
                        </div>
                      </div>
                    </div>
                    <button
                      className={canAfford ? 'small soft' : 'small'}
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
            <h4>Sığınaktaki malların</h4>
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
                          <MarketTrend state={state} item={id} />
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
    </>
  );
}

/** Ortak şehirde fiyatın yönü (talep ve kıtlık). Tek oyunculuda görünmez. */
function MarketTrend({ state, item }: { state: GameState; item: ItemId }) {
  if (!state.sharedCity) return null;
  const m = marketMult(state, item);
  if (m > 1.04) return <span className="bad-text" title={`Piyasa katı ×${m.toFixed(2)}`}> · ▲ pahalı ×{m.toFixed(2)}</span>;
  if (m < 0.96) return <span className="good-text" title={`Piyasa katı ×${m.toFixed(2)}`}> · ▼ ucuz ×{m.toFixed(2)}</span>;
  return null;
}

/** Kilise mahzeni: bağış kolileri. */
export function ChurchShelter({ state, dispatch, compact = false }: { state: GameState; dispatch: Dispatch; compact?: boolean }) {
  const donatable = ITEM_IDS.filter(
    (id) => count(state.inventory, id) > 0 && (ITEMS[id].category === 'food' || ITEMS[id].category === 'medical'),
  );
  return (
    <div className={`hub-banner card ${compact ? 'compact' : ''}`}>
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
          {compact && <Chip tone="good">Yardım edilen: {state.helped}</Chip>}
          {compact && <Chip tone={state.moralRecord >= 0 ? 'good' : 'bad'}>Ahlaki sicil: {state.moralRecord}</Chip>}
          <Chip tone={state.donatedToday ? 'good' : 'neutral'}>
            {state.donatedToday ? 'Bugün sığınaktakilerin morali bağışla yükseldi' : 'Bugün henüz moral artışı alınmadı'}
          </Chip>
        </div>

        {donatable.length === 0 ? (
          <p className="muted small">Deponda bağışlanabilecek gıda veya tıbbi malzeme yok.</p>
        ) : (
          <div className="donate-cards">
            {donatable.map((id) => (
              <button key={id} type="button" className="donate-parcel" onClick={() => dispatch({ type: 'donate', item: id })}>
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
  );
}

function OffensiveStatus({
  state,
  district,
  onOpenLocation,
}: {
  state: GameState;
  district: DistrictId;
  onOpenLocation?: (id: LocationId, mission?: NightMission) => void;
}) {
  const offs = state.offensives.filter((o) => o.target === district);
  if (offs.length === 0) return null;
  const supportLoc = onOpenLocation
    ? LOCATION_IDS.find((l) => LOCATIONS[l].district === district && canAssignMission(state, l, 'support'))
    : undefined;
  return (
    <>
      {offs.map((o) => {
        const active = isOffensiveActive(o, state.day);
        const wait = o.startDay - state.day;
        return (
          <div key={o.id} className={`hp-front ${active ? 'active' : 'planned'}`}>
            <strong>{active ? '⚔ Saldırı altında' : '⚠ Saldırı hazırlığı'}</strong>
            <span>
              {INITIAL_FACTIONS[o.attacker].name}{' '}
              {active ? `${o.endDay - state.day + 1} gün daha yüklenecek.` : `${wait === 1 ? 'yarın' : `${wait} gün sonra`} saldıracak.`} Hakimiyet{' '}
              {state.districts[district].hold}; sıfıra düşerse mahalle el değiştirir.
            </span>
            {supportLoc && onOpenLocation && (
              <button type="button" className="small front-support" onClick={() => onOpenLocation(supportLoc, 'support')}>
                ⚔ Cepheye destek gönder
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

function OpenFullButton({ label, onClick }: { label: string; onClick?: () => void }) {
  if (!onClick) return null;
  return (
    <button type="button" className="small hp-open-full" onClick={onClick}>
      {label} →
    </button>
  );
}

function HomePanel({
  state,
  dispatch,
  onOpenShelter,
  onOpenLocation,
}: {
  state: GameState;
  dispatch: Dispatch;
  onOpenShelter?: () => void;
  onOpenLocation?: (id: LocationId, mission?: NightMission) => void;
}) {
  const crew = activeCharacters(state);
  const food = count(state.inventory, 'canned') + count(state.inventory, 'meal') + count(state.inventory, 'vegetables') + count(state.inventory, 'rawFood');
  const water = count(state.inventory, 'cleanWater');
  const wood = count(state.inventory, 'wood');
  const defense = homeDefense(state, allocateWeapons(state)).total;
  const raid = raidChance(state, false);
  const power = dailyPowerBalance(state);
  const winter = isWinter(state);
  return (
    <div className="hub-panel">
      <div className="hp-art">
        <img src={winter ? HUB_IMAGES.shelterWinter : HUB_IMAGES.shelter} alt="Sığınağın" />
      </div>
      <h3>Sığınağın</h3>
      <OffensiveStatus state={state} district={HOME_DISTRICT} onOpenLocation={onOpenLocation} />
      {(state.raidShieldUntil ?? 0) >= state.day && (
        <div className="hp-front shield">
          <strong>🛡 Çete koruması</strong>
          <span>{state.raidShieldUntil - state.day + 1} gece daha kimse kapına gelmeyecek.</span>
        </div>
      )}
      <FactionRequestList state={state} dispatch={dispatch} requests={state.factionRequests.filter((r) => r.district === HOME_DISTRICT)} />
      <p className="muted small">
        Eski Mahalle'deki bodrum. Gece dışarı çıkan her kişi evi biraz daha savunmasız bırakır; burayı ayakta tutan şey
        erzak, ısı ve nöbet.
      </p>
      <div className="hp-stats">
        <div><span>Yiyecek</span><strong>{food}</strong></div>
        <div><span>Temiz su</span><strong>{water}</strong></div>
        <div><span>Odun</span><strong>{wood}</strong></div>
        <div><span>Savunma</span><strong>{defense.toFixed(1)}</strong></div>
        <div><span>Baskın riski</span><strong>%{Math.round(raid * 100)}</strong></div>
        <div><span>Enerji</span><strong>{power.net >= 0 ? `+${power.net}` : power.net} Ah</strong></div>
      </div>
      <h5 className="hd-sub">İçeridekiler</h5>
      <ul className="hp-crew">
        {crew.map((c) => (
          <li key={c.id}>
            <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
            <span>
              <strong>{c.name}</strong>
              <em>
                {ARCHETYPES[c.archetype].name} · {healthLabel(c.health)}
              </em>
            </span>
          </li>
        ))}
      </ul>
      <OpenFullButton label="Sığınağa git" onClick={onOpenShelter} />
    </div>
  );
}

function DistrictPanel({
  state,
  dispatch,
  id,
  onOpenLocation,
  onOpenPlace,
}: {
  state: GameState;
  dispatch: Dispatch;
  id: DistrictId;
  onOpenLocation: (id: LocationId, mission?: NightMission) => void;
  onOpenPlace: (p: CityPlace) => void;
}) {
  const def = DISTRICTS[id];
  const d = state.districts[id];
  const attitude = factionAttitude(state, d.controller);
  const places = LOCATION_IDS.filter((l) => LOCATIONS[l].district === id);
  const near = neighbors(id);
  return (
    <div className="hub-panel">
      <div className="hp-district-badge" style={{ ['--ctl' as string]: controllerColor(d.controller) }}>
        {controllerShort(d.controller)}
      </div>
      <h3>{def.name}</h3>
      <p className="muted small">{def.description}</p>
      <div className="chips">
        <Chip tone={d.controller ? ATTITUDE_TONE[attitude] : 'neutral'}>
          {d.controller ? `${controllerShort(d.controller)} · ${ATTITUDE_LABELS[attitude]}` : 'Bağımsız sivil mahalle'}
        </Chip>
        <Chip tone={isContested(d) ? 'bad' : 'neutral'}>
          Hakimiyet {d.hold}
          {isContested(d) ? ' · çekişmeli' : ''}
        </Chip>
        {d.fog === 'rumored' && <Chip tone="warn">Yalnızca söylenti, keşfedilmedi</Chip>}
      </div>
      <OffensiveStatus state={state} district={id} onOpenLocation={onOpenLocation} />
      <FactionRequestList
        state={state}
        dispatch={dispatch}
        requests={state.factionRequests.filter((r) => r.district === id || (r.kind === 'supply' && d.controller && r.faction === d.controller))}
      />
      {d.controller && (
        <p className="small muted">
          {attitude === 'friendly'
            ? 'Burayı tutanlar dostun: keşif riski yarıya iner.'
            : attitude === 'hostile'
              ? 'Burayı tutanlar sana düşman: keşifler ve geçişler daha tehlikeli.'
              : 'Burayı tutanlar sana mesafeli. İlişkiyi düzeltirsen yollar güvenli hale gelir.'}
        </p>
      )}

      {places.length > 0 && (
        <>
          <h5 className="hd-sub">Buradaki yerler</h5>
          <div className="hd-gates">
            {places.map((l) => (
              <button key={l} type="button" className="hd-gate" onClick={() => onOpenLocation(l)}>
                <img src={LOCATION_IMAGES[l]} alt="" />
                <span>
                  <strong>{LOCATIONS[l].name}</strong>
                  <em>keşif planla →</em>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {def.home && (
        <button type="button" className="hd-gate" onClick={() => onOpenPlace({ kind: 'home' })}>
          <img src={HUB_IMAGES.shelter} alt="" />
          <span>
            <strong>Sığınağın</strong>
            <em>durumu gör →</em>
          </span>
        </button>
      )}

      <h5 className="hd-sub">Komşu bölgeler</h5>
      <div className="chips">
        {near.map((n) => {
          const nd = state.districts[n];
          const hidden = nd.fog === 'hidden';
          return (
            <button
              key={n}
              type="button"
              className="chip-btn"
              disabled={hidden}
              onClick={() => onOpenPlace({ kind: 'district', id: n })}
              style={{ ['--ctl' as string]: hidden ? '#666' : controllerColor(nd.controller) }}
            >
              {hidden ? 'Bilinmeyen bölge' : DISTRICTS[n].name}
            </button>
          );
        })}
      </div>

      {d.controller && (
        <>
          <h5 className="hd-sub">Bu bölgeyi tutanlarla ilişki</h5>
          <FactionStrip state={state} dispatch={dispatch} factionId={d.controller} />
          <p className="muted small">
            Bölgeleri: {districtsOf(state, d.controller).map((x) => (state.districts[x].fog === 'hidden' ? '?' : DISTRICTS[x].name)).join(', ')}
          </p>
        </>
      )}
    </div>
  );
}

/** Haritadaki sabit yerlerin (sığınak, kara borsa, kilise, bölge işaretleri) yan paneli. */
export function CityPlacePanel({
  state,
  dispatch,
  place,
  onOpenLocation,
  onOpenPlace,
  onOpenShelter,
  onOpenMarket,
}: {
  state: GameState;
  dispatch: Dispatch;
  place: CityPlace;
  onOpenLocation: (id: LocationId, mission?: NightMission) => void;
  onOpenPlace: (p: CityPlace) => void;
  onOpenShelter?: () => void;
  onOpenMarket?: () => void;
}) {
  if (place.kind === 'home')
    return <HomePanel state={state} dispatch={dispatch} onOpenShelter={onOpenShelter} onOpenLocation={onOpenLocation} />;
  if (place.kind === 'district')
    return (
      <DistrictPanel
        state={state}
        dispatch={dispatch}
        id={place.id}
        onOpenLocation={onOpenLocation}
        onOpenPlace={onOpenPlace}
      />
    );
  if (place.kind === 'trader')
    return (
      <div className="hub-panel">
        <TraderStall state={state} dispatch={dispatch} compact />
        <FactionRequestList state={state} dispatch={dispatch} requests={state.factionRequests.filter((r) => r.faction === 'trader')} />
        <h5 className="hd-sub">Lonca ile ilişki</h5>
        <FactionStrip state={state} dispatch={dispatch} factionId="trader" />
        <OpenFullButton label="Pazar ekranında aç" onClick={onOpenMarket} />
      </div>
    );
  return (
    <div className="hub-panel">
      <FactionRequestList state={state} dispatch={dispatch} requests={state.factionRequests.filter((r) => r.faction === 'church')} />
      <ChurchShelter state={state} dispatch={dispatch} compact />
      <h5 className="hd-sub">Cemaat ile ilişki</h5>
      <FactionStrip state={state} dispatch={dispatch} factionId="church" />
      <OpenFullButton label="Pazar ekranında aç" onClick={onOpenMarket} />
    </div>
  );
}

export function cityPlaceLabel(place: CityPlace): string {
  if (place.kind === 'home') return 'Sığınağın';
  if (place.kind === 'trader') return 'Kara Borsa';
  if (place.kind === 'church') return 'Aziz Nikola Kilisesi';
  return DISTRICTS[place.id].name;
}
