import {
  ABUNDANCE_LABELS,
  ARCHETYPES,
  DISTRICTS,
  HOME_DISTRICT,
  INITIAL_FACTIONS,
  isOffensiveActive,
  DISTRICT_IDS,
  TERRITORY,
  factionAttitude,
  isContested,
  HOSTILITY_NAMES,
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
  STANCE_LABELS,
  MISSION_LABELS,
  NIGHT_MISSIONS,
  canAssignMission,
  canSupportAt,
  hasIntel,
  missionOf,
  offensiveAgainst,
  neighbors,
  activeCharacters,
  backpackSlotBreakdown,
  characterPowerBreakdown,
  count,
  hasActiveArchetype,
  isBridgeAccessible,
  isBroken,
  planRoute,
  roadState,
  routeOpenTo,
  snowDepth,
  riskLabel,
  simulateScavenge,
  type DistrictId,
  type GameState,
  type ItemId,
  type LocationId,
  type MultiplayerCityState,
  type NightMission,
  type Stance,
  type SearchFocus,
  type WeaponChoice,
  ITEM_RARITY,
  RARITY_LABELS,
} from '@kusatma/rules';
import { useCallback, useState } from 'react';
import { useLatest } from '../fx';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES, LOCATION_MAP_META } from '../art';
import type { Dispatch } from '../store';
import { weaponOptions } from '../weaponsUi';
import { CityMap3DScene } from './CityMap3DScene';
import { Drawer } from './Drawer';
import { CityPlacePanel, cityPlaceLabel, type CityPlace } from './HubPanels';
import { FactionRequestList } from './FactionRequests';
import { MISSION_ICONS, MissionPicker } from './MissionPicker';
import { SearchFocusPicker } from './SearchFocusPicker';
import { StatIcon } from './icons';
import { ItemThumb } from './ItemMedia';
import { Chip, Section, Segmented } from './ui';
import { ATTITUDE_LABELS, ATTITUDE_TONE, controllerColor, controllerShort } from '../territoryUi';

export function MapTab({
  state,
  previous,
  cityState,
  dispatch,
  onJumpToMultiplayer,
  onOpenShelter,
  onOpenMarket,
}: {
  state: GameState;
  previous?: GameState | null;
  cityState: MultiplayerCityState | null;
  dispatch: Dispatch;
  onJumpToMultiplayer?: () => void;
  onOpenShelter?: () => void;
  onOpenMarket?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<LocationId>('apartment');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hiddenDistrict, setHiddenDistrict] = useState<DistrictId | null>(null);
  const shownHidden = useLatest(hiddenDistrict);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const closeHidden = useCallback(() => setHiddenDistrict(null), []);
  const [missionDraft, setMissionDraft] = useState<NightMission>('search');
  const [place, setPlace] = useState<CityPlace | null>(null);
  const shownPlace = useLatest(place);
  const closePlace = useCallback(() => setPlace(null), []);
  const openPlace = (p: CityPlace) => {
    setDrawerOpen(false);
    setHiddenDistrict(null);
    setPlace(p);
  };
  const openLocation = (id: LocationId, mission?: NightMission) => {
    const district = LOCATIONS[id].district;
    if (mission) setMissionDraft(mission);
    setPlace(null);
    if (state.districts[district].fog === 'hidden') {
      setDrawerOpen(false);
      setHiddenDistrict(district);
      return;
    }
    setHiddenDistrict(null);
    setSelectedId(id);
    setDrawerOpen(true);
  };
  const visibleOffensives = (state.offensives ?? []).filter((o) => state.districts[o.target].fog !== 'hidden');
  const journalist = hasActiveArchetype(state, 'journalist');
  const active = activeCharacters(state);
  const inv = state.inventory;
  const hasAmmo = count(inv, 'ammo') > 0;

  const selectedState = state.locations.find((l) => l.id === selectedId)!;
  const selectedDef = LOCATIONS[selectedId];
  const selectedMeta = LOCATION_MAP_META[selectedId];
  const selectedLootIds = (Object.keys(selectedDef.stock) as ItemId[]).filter((k) => (selectedDef.stock[k] ?? 0) > 0);
  const bridgeAccessible = isBridgeAccessible(state, selectedId);
  const selDistrict = state.districts[selectedDef.district];
  const selRumored = selDistrict.fog === 'rumored';
  const selAttitude = factionAttitude(state, selDistrict.controller);
  const supportOk = canSupportAt(state, selectedId);
  const draft: NightMission = missionDraft === 'support' && !supportOk ? 'search' : missionDraft;
  const draftOk = canAssignMission(state, selectedId, draft);
  const selIntel = hasIntel(selectedState, state.day);
  const selOffensive = offensiveAgainst(state, selectedDef.district);

  const assignToLocation = (charId: string, locationId: LocationId, mission: NightMission) => {
    const c = active.find((x) => x.id === charId);
    if (!c) return;
    const prev = c.orders.night.kind === 'scavenge' ? c.orders.night : null;
    const defaultWeapon: WeaponChoice =
      c.equipment?.weapon && c.equipment.weapon !== 'none'
        ? c.equipment.weapon
        : count(inv, 'knife') > 0
          ? 'knife'
          : 'none';
    dispatch({
      type: 'setNightTask',
      charId,
      task: {
        kind: 'scavenge',
        locationId,
        stance: mission === 'scout' ? 'cautious' : (prev?.stance ?? 'cautious'),
        weapon: prev?.weapon ?? defaultWeapon,
        mission,
        focus: prev?.focus,
      },
    });
  };

  const unassignCharacter = (charId: string) => {
    dispatch({ type: 'setNightTask', charId, task: { kind: 'sleep' } });
  };

  const patchScavenger = (
    charId: string,
    patch: Partial<{ stance: Stance; weapon: WeaponChoice; mission: NightMission; focus: SearchFocus }>,
  ) => {
    const c = active.find((x) => x.id === charId);
    if (!c || c.orders.night.kind !== 'scavenge') return;
    dispatch({ type: 'setNightTask', charId, task: { ...c.orders.night, ...patch } });
  };

  return (
    <div className="stack">
      <Section
        title="Şehir"
        subtitle={
          journalist
            ? 'Gazeteciniz Zeynep Aksoy ve telsiz istasyonu her sabah bölgelerdeki kalan malzeme yoğunluğunu raporluyor. Haritadan bir bölge seçerek karakterlerin gücüne ve çanta slotuna göre gece operasyonunu planla.'
            : 'Şehrin çoğu sisin içinde: bir bölgeye ilk giden onu ve komşu yolları haritaya işler. Uzak hedefler daha zengin ama yolu uzun ve riskli; mahalleleri tutan fraksiyonlar da işini kolaylaştırır ya da zorlaştırır. Doğu yakası için köprü onarımı, kürek+levye ya da geçiş izni gerekir.'
        }
      >
        <div className="city-recon-layout single">
          <CityMap3DScene
            state={state}
            previous={previous ?? null}
            cityState={cityState}
            selectedId={selectedId}
            onSelectLocation={openLocation}
            onSelectHidden={(d) => {
              setDrawerOpen(false);
              setPlace(null);
              setHiddenDistrict(d);
            }}
            onSelectPlace={openPlace}
            onSelectPlayerShelter={() => onJumpToMultiplayer?.()}
            onRepairBridge={() => dispatch({ type: 'clearBridge' })}
          />

          <Drawer open={drawerOpen} onClose={closeDrawer} label={selectedDef.name} className="loc-drawer">
          <div className="location-inspector in-drawer">
            <div className="inspector-art">
              <img src={LOCATION_IMAGES[selectedId]} alt={selectedDef.name} />
              <span className="district-badge">{selectedMeta.district}</span>
            </div>

            <div className="inspector-body">
              <h3>{selectedDef.name}</h3>
              <p className="muted">{selectedDef.description}</p>

              <div className="chips">
                {selRumored ? (
                  <Chip tone="warn">Keşfedilmedi · ilk ziyaret riski +%{Math.round((TERRITORY.unscoutedRisk - 1) * 100)}</Chip>
                ) : (
                  <Chip tone={selectedDef.risk < 0.2 ? 'good' : selectedDef.risk < 0.4 ? 'warn' : 'bad'}>
                    Risk: {riskLabel(selectedDef.risk)} (%{Math.round(selectedDef.risk * 100)})
                  </Chip>
                )}
                <Chip tone={selDistrict.controller ? ATTITUDE_TONE[selAttitude] : 'neutral'}>
                  <span className="ctl-dot" style={{ background: controllerColor(selDistrict.controller) }} />
                  {controllerShort(selDistrict.controller)}
                  {selDistrict.controller ? ` (${ATTITUDE_LABELS[selAttitude]})` : ''} · hakimiyet {selDistrict.hold}
                  {isContested(selDistrict) ? ' · çekişmeli' : ''}
                </Chip>
                <Chip tone={selectedDef.hostility === 'vulnerable' ? 'warn' : 'neutral'}>
                  {HOSTILITY_NAMES[selectedDef.hostility]}
                </Chip>
                {selectedDef.acrossBridge && (
                  <Chip tone={bridgeAccessible ? 'good' : 'bad'}>
                    {bridgeAccessible ? 'Köprü Geçişi Açık' : 'Köprü Kapalı (Onarım / Kürek+Levye Gerekli) · gözcü geçebilir'}
                  </Chip>
                )}
                {selIntel && (
                  <Chip tone="good" title="Gözetleme notları: karşılaşma riski düşer, çantaya 1 birim fazla sığar.">
                    👁 Gözcü notları · {(selectedState.intelUntil ?? state.day) - state.day + 1} gün (risk −%
                    {Math.round((1 - NIGHT_MISSIONS.intel.riskMult) * 100)}, +{NIGHT_MISSIONS.intel.capBonus} slot)
                  </Chip>
                )}
                {selOffensive && (
                  <Chip tone="bad" title="Bu mahalleye Cepheye destek görevi gönderebilirsin.">
                    ⚔ {INITIAL_FACTIONS[selOffensive.attacker].name}{' '}
                    {isOffensiveActive(selOffensive, state.day) ? 'saldırıyor' : 'saldırı hazırlığında'} · destek gönderilebilir
                  </Chip>
                )}
                {selectedDef.recommendedTool && selectedDef.recommendedTool !== 'none' && (
                  <Chip tone="good">Önerilen Alet: {ITEMS[selectedDef.recommendedTool].name} (+2 Çanta Slotu)</Chip>
                )}
                <Chip tone="neutral">
                  {selectedState.lastSeenAbundance && !selRumored
                    ? `Kalan stok: ${ABUNDANCE_LABELS[selectedState.lastSeenAbundance]}`
                    : 'Stok bilinmiyor'}
                </Chip>
              </div>

              <RouteSummary state={state} locationId={selectedId} />

              <div className="loot-preview-block">
                <span className="small muted mono">BULUNABİLECEK EŞYALAR:</span>
                {selRumored ? (
                  <p className="small muted no-margin">
                    Bölge henüz keşfedilmedi. Birini göndermeden ne bulunacağı belli değil; ilk ziyaret haritayı ve
                    komşu yolları açar.
                  </p>
                ) : (
                  <div className="loot-thumbs-row">
                    {selectedLootIds.map((itemId) => (
                      <div
                        key={itemId}
                        className={`loot-thumb-card rarity-${ITEM_RARITY[itemId]}`}
                        title={RARITY_LABELS[ITEM_RARITY[itemId]]}
                      >
                        <ItemThumb item={itemId} size={36} />
                        <span className="loot-name">
                          <span className="small">{ITEMS[itemId].name}</span>
                          {ITEM_RARITY[itemId] !== 'common' && (
                            <span className="loot-rarity">{RARITY_LABELS[ITEM_RARITY[itemId]]}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="inspector-assign">
                <div className="small muted mono">BU GECE GÖREVLENDİR (GÜÇ &amp; ÇANTA SLOTU ANALİZİ):</div>
                <MissionPicker value={draft} onChange={setMissionDraft} supportEnabled={supportOk} />
                {active.map((c) => {
                  const goingHere = c.orders.night.kind === 'scavenge' && c.orders.night.locationId === selectedId;
                  const goingElsewhere =
                    c.orders.night.kind === 'scavenge' && c.orders.night.locationId !== selectedId
                      ? LOCATIONS[c.orders.night.locationId].name
                      : null;
                  const broken = isBroken(c);
                  const slotInfo = backpackSlotBreakdown(c, state);
                  const activeWeapon =
                    c.orders.night.kind === 'scavenge' ? c.orders.night.weapon : c.equipment.weapon;
                  const pwrInfo = characterPowerBreakdown(c, activeWeapon, hasAmmo, state);
                  const stance = c.orders.night.kind === 'scavenge' ? c.orders.night.stance : 'cautious';
                  const rowMission: NightMission = goingHere ? missionOf(c.orders.night) : draft;
                  const sim = simulateScavenge(state, c, selectedId, stance, activeWeapon, rowMission);

                  return (
                    <div key={c.id} className={`assign-row ${goingHere ? 'assigned' : ''}`}>
                      <div className="assign-person">
                        <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                        <div>
                          <strong>{c.name}</strong>
                          <div className="muted small">
                            {ARCHETYPES[c.archetype].name} ·{' '}
                            <span className="mono good-text">Güç {pwrInfo.equippedPower10}</span> ·{' '}
                            <span className="mono accent-text">Çanta {slotInfo.totalSlots} Slot</span>
                          </div>
                          <div className="muted small">
                            {broken
                              ? 'Morali Çökmüş'
                              : goingHere
                                ? `${MISSION_ICONS[rowMission]} ${MISSION_LABELS[rowMission]} · Başarı %${sim.overallSuccessPct}`
                                : goingElsewhere
                                  ? `Hedef: ${goingElsewhere}`
                                  : c.orders.night.kind === 'guard'
                                    ? `Nöbette (Tahmini Başarı %${sim.overallSuccessPct})`
                                    : `Uyuyacak (Tahmini Başarı %${sim.overallSuccessPct})`}
                          </div>
                        </div>
                      </div>

                      {goingHere ? (
                        <button type="button" className="small" onClick={() => unassignCharacter(c.id)}>
                          İptal et
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="small primary"
                          data-guide="scout-send"
                          disabled={broken || !draftOk}
                          onClick={() => assignToLocation(c.id, selectedId, draft)}
                        >
                          {draftOk
                            ? `${MISSION_ICONS[draft]} ${draft === 'search' ? `Gönder (${sim.effectiveSlots} Slot)` : MISSION_LABELS[draft]}`
                            : !routeOpenTo(state, selectedId)
                              ? '❄ Yol karla kapalı'
                              : !bridgeAccessible
                              ? 'Köprü kapalı'
                              : 'Uygun değil'}
                        </button>
                      )}

                      {goingHere && c.orders.night.kind === 'scavenge' && (
                        <div className="assign-controls">
                          <MissionPicker
                            value={rowMission}
                            hint={false}
                            searchEnabled={canAssignMission(state, selectedId, 'search')}
                            supportEnabled={supportOk}
                            onChange={(m) =>
                              patchScavenger(c.id, m === 'scout' ? { mission: m, stance: 'cautious' } : { mission: m })
                            }
                          />
                          {rowMission !== 'scout' && (
                            <Segmented<Stance>
                              value={c.orders.night.stance}
                              options={[
                                { value: 'cautious', label: STANCE_LABELS.cautious },
                                { value: 'aggressive', label: STANCE_LABELS.aggressive },
                              ]}
                              onChange={(nextStance) => patchScavenger(c.id, { stance: nextStance })}
                            />
                          )}
                          {rowMission === 'search' && (
                            <SearchFocusPicker
                              state={state}
                              locationId={selectedId}
                              value={c.orders.night.focus ?? 'any'}
                              intel={sim.intel}
                              onChange={(focus) => patchScavenger(c.id, { focus })}
                            />
                          )}
                          <Segmented<WeaponChoice>
                            value={c.orders.night.weapon}
                            options={weaponOptions(state)}
                            onChange={(weapon) => patchScavenger(c.id, { weapon })}
                          />

                          {/* Live Tactical Scavenge & Backpack Simulator */}
                          <div className="tactical-sim-box">
                            <div className="tactical-sim-head">
                              <span className="mono small">OPERASYON SİMÜLASYONU</span>
                              <span
                                className={`mono small ${
                                  sim.overallSuccessPct >= 75
                                    ? 'good-text'
                                    : sim.overallSuccessPct >= 50
                                      ? 'warn-text'
                                      : 'bad-text'
                                }`}
                              >
                                Başarı: %{sim.overallSuccessPct}
                              </span>
                            </div>
                            <div className="tactical-sim-grid">
                              <div className="sim-stat">
                                <span className="muted small">Sessiz Sızma</span>
                                <strong className="mono">%{sim.stealthSuccessPct}</strong>
                              </div>
                              <div className="sim-stat">
                                <span className="muted small">Çatışma Zaferi</span>
                                <strong className="mono">
                                  %{sim.combatWinPct} ({sim.combatScore} vs {sim.enemyThreatScore})
                                </strong>
                              </div>
                              <div className="sim-stat">
                                <span className="muted small">Yaralanma Riski</span>
                                <strong
                                  className={`mono ${
                                    sim.injuryRiskPct <= 20
                                      ? 'good-text'
                                      : sim.injuryRiskPct <= 45
                                        ? 'warn-text'
                                        : 'bad-text'
                                  }`}
                                >
                                  %{sim.injuryRiskPct}
                                </strong>
                              </div>
                              <div className="sim-stat">
                                <span className="muted small">Yol Riski</span>
                                <strong
                                  className={`mono ${
                                    sim.routeRiskPct <= 6 ? 'good-text' : sim.routeRiskPct <= 15 ? 'warn-text' : 'bad-text'
                                  }`}
                                >
                                  %{sim.routeRiskPct}
                                  {sim.route.fatigue ? ` · +${sim.route.fatigue} yorgunluk` : ''}
                                </strong>
                              </div>
                              {rowMission === 'search' ? (
                                <div className="sim-stat">
                                  <span className="muted small">Çanta Kapasitesi</span>
                                  <strong className="mono good-text">
                                    {sim.expectedLootMin}–{sim.expectedLootMax} birim ({sim.effectiveSlots} Slot)
                                    {sim.intel ? ' · notlu' : ''}
                                  </strong>
                                </div>
                              ) : rowMission === 'scout' ? (
                                <div className="sim-stat">
                                  <span className="muted small">Kazanç</span>
                                  <strong className="mono good-text">
                                    Ganimet yok · {NIGHT_MISSIONS.scout.intelDays} gün gözcü notu
                                  </strong>
                                </div>
                              ) : (
                                <div className="sim-stat">
                                  <span className="muted small">Kazanç</span>
                                  <strong className="mono good-text">
                                    Hakimiyet +{NIGHT_MISSIONS.support.hold} ·{' '}
                                    {selDistrict.controller
                                      ? `savunana +${NIGHT_MISSIONS.support.defenderRep} itibar`
                                      : 'sivillere yardım, ahlak +1'}
                                  </strong>
                                </div>
                              )}
                              {sim.partners > 0 && (
                                <div className="sim-stat">
                                  <span className="muted small">Ekip</span>
                                  <strong className="mono good-text">
                                    {sim.partners + 1} kişi · risk −%{Math.round((1 - NIGHT_MISSIONS.pair.riskMult) * 100)}
                                  </strong>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          </Drawer>

          <Drawer open={!!hiddenDistrict} onClose={closeHidden} label="Bilinmeyen bölge" className="loc-drawer">
            {shownHidden && (
              <HiddenDistrictInfo state={state} district={shownHidden} onOpenLocation={openLocation} />
            )}
          </Drawer>

          <Drawer
            open={!!place}
            onClose={closePlace}
            label={shownPlace ? cityPlaceLabel(shownPlace) : 'Yer'}
            className="loc-drawer place-drawer"
          >
            {shownPlace && (
              <CityPlacePanel
                state={state}
                dispatch={dispatch}
                place={shownPlace}
                onOpenLocation={openLocation}
                onOpenPlace={openPlace}
                onOpenShelter={onOpenShelter}
                onOpenMarket={onOpenMarket}
              />
            )}
          </Drawer>
        </div>
      </Section>

      <Section
        title="Cephe ve istekler"
        subtitle="Fraksiyonlar birkaç gün süren saldırılar yapıyor; bir mahalle düşerse oradaki riskler ve dostların değişir. Savunmaya yardım edebilir ya da isteklere yanıt verebilirsin."
      >
        {visibleOffensives.length === 0 ? (
          <p className="muted small">Şu an bilinen bir saldırı yok.</p>
        ) : (
          <ul className="front-list">
            {visibleOffensives.map((o) => {
              const active = isOffensiveActive(o, state.day);
              const wait = o.startDay - state.day;
              return (
                <li key={o.id}>
                  <button type="button" className={`front-row ${active ? 'active' : 'planned'}`} onClick={() => openPlace({ kind: 'district', id: o.target })}>
                    <span className="front-icon">{active ? '⚔' : '⚠'}</span>
                    <span className="front-text">
                      <strong>
                        {INITIAL_FACTIONS[o.attacker].name} → {DISTRICTS[o.target].name}
                      </strong>
                      <em>
                        {active ? `Saldırı sürüyor, ${o.endDay - state.day + 1} gün daha` : wait === 1 ? 'Yarın başlıyor' : `${wait} gün sonra başlıyor`} · hakimiyet{' '}
                        {state.districts[o.target].hold}
                        {o.target === HOME_DISTRICT ? ' · senin mahallen' : ''}
                      </em>
                    </span>
                    <span className="front-go">Ayrıntı ›</span>
                  </button>
                  {(() => {
                    const loc = LOCATION_IDS.find((l) => LOCATIONS[l].district === o.target && canAssignMission(state, l, 'support'));
                    return loc ? (
                      <button type="button" className="small front-support" onClick={() => openLocation(loc, 'support')}>
                        ⚔ Destek gönder
                      </button>
                    ) : null;
                  })()}
                </li>
              );
            })}
          </ul>
        )}
        <FactionRequestList state={state} dispatch={dispatch} requests={state.factionRequests ?? []} compact />
      </Section>

      <Section title="Bölgeler" subtitle="Mahalleleri kim tutuyor? Hakimiyet 35'in altına düşerse bölge çekişmeli olur.">
        <div className="territory-strip">
          {DISTRICT_IDS.map((id) => {
            const d = state.districts[id];
            const hidden = d.fog === 'hidden';
            const att = factionAttitude(state, d.controller);
            return (
              <div
                key={id}
                className={`territory-cell ${hidden ? 'hidden-fog' : ''}`}
                style={{ ['--ctl' as string]: controllerColor(d.controller) }}
              >
                <strong>{hidden ? 'Bilinmeyen bölge' : DISTRICTS[id].name}</strong>
                {hidden ? (
                  <span className="muted">Sisin içinde</span>
                ) : (
                  <>
                    <span className="muted">
                      {DISTRICTS[id].home ? 'Sığınağın · ' : ''}
                      {controllerShort(d.controller)}
                      {d.controller ? ` (${ATTITUDE_LABELS[att]})` : ''}
                      {isContested(d) ? ' · ⚔ çekişmeli' : ''}
                      {d.fog === 'rumored' ? ' · keşfedilmedi' : ''}
                    </span>
                    <span className="hold-bar" title={`Hakimiyet ${d.hold}`}>
                      <i style={{ width: `${Math.min(100, (d.hold / TERRITORY.maxHold) * 100)}%` }} />
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="grid">
          {state.locations.map((loc) => {
            const def = LOCATIONS[loc.id];
            const fog = state.districts[def.district].fog;
            if (fog === 'hidden') {
              return (
                <article
                  key={loc.id}
                  className="card location-card fogged"
                  onClick={() => setHiddenDistrict(def.district)}
                >
                  <div className="location-card-art">
                    <img src={LOCATION_IMAGES[loc.id]} alt="" loading="lazy" />
                  </div>
                  <div className="location-card-body">
                    <h3>Bilinmeyen bölge</h3>
                    <p className="muted small">
                      Sisin içinde. Komşu mahalleyi keşfet, telsizi dinle ya da fraksiyonlardan istihbarat al.
                    </p>
                  </div>
                </article>
              );
            }
            const going = active.filter((c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === loc.id);
            const risk = riskLabel(def.risk);
            const lootPreview = (Object.keys(def.stock) as ItemId[]).slice(0, 6);
            const bridgeOk = isBridgeAccessible(state, loc.id);
            return (
              <article
                key={loc.id}
                className={`card location-card ${selectedId === loc.id ? 'selected' : ''}`}
                onClick={() => openLocation(loc.id)}
              >
                <div className="location-card-art">
                  <img src={LOCATION_IMAGES[loc.id]} alt={def.name} loading="lazy" />
                  <div className="location-card-badges">
                    <Chip tone={def.risk < 0.2 ? 'good' : def.risk < 0.4 ? 'warn' : 'bad'}>Risk: {risk}</Chip>
                    <Chip tone={def.hostility === 'vulnerable' ? 'warn' : 'neutral'}>{HOSTILITY_NAMES[def.hostility]}</Chip>
                    {def.acrossBridge && (
                      <Chip tone={bridgeOk ? 'good' : 'bad'}>{bridgeOk ? 'Köprü Açık' : 'Köprü Ötesi'}</Chip>
                    )}
                  </div>
                </div>
                <div className="location-card-body">
                  <h3>{def.name}</h3>
                  <p className="muted small">{def.description}</p>
                  {fog === 'scouted' ? (
                    <div className="location-loot-strip">
                      {lootPreview.map((itemId) => (
                        <ItemThumb key={itemId} item={itemId} size={34} />
                      ))}
                    </div>
                  ) : (
                    <p className="small warn-text no-margin">Keşfedilmedi: içerik bilinmiyor.</p>
                  )}
                  <div className="location-card-foot">
                    <span className="small muted mono">
                      {loc.lastSeenAbundance && fog === 'scouted'
                        ? `Stok: ${ABUNDANCE_LABELS[loc.lastSeenAbundance]}${loc.lastVisitDay ? ` (${loc.lastVisitDay}. gün)` : ''}`
                        : 'Henüz keşfedilmedi'}
                    </span>
                    {going.length > 0 && (
                      <span className="small accent-text">
                        <StatIcon kind="night" size={12} /> {going.map((c) => c.name).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Section>
    </div>
  );
}

function RouteSummary({ state, locationId }: { state: GameState; locationId: LocationId }) {
  const route = planRoute(state, locationId);
  if (route.hops === 0) {
    return <p className="route-line no-margin">Rota: sığınağın mahallesinde · yol riski yok</p>;
  }
  if (route.closed) {
    return (
      <p className="route-line no-margin route-snow closed" data-testid="route-closed">
        ❄ Yol karla kapalı ({snowDepth(state, state.day)} cm): {route.edges.filter((e) => roadState(e, snowDepth(state, state.day)) === 'closed').map((e) => e.name).join(', ')}. Kar oturana kadar bu mekâna gidilemez.
      </p>
    );
  }
  return (
    <p className="route-line no-margin">
      {route.detour && <span className="route-snow">❄ Kısa yol karla kapalı, dolambaçlı yoldan · </span>}
      {route.deepSnow.length > 0 && (
        <span className="route-snow">❄ Derin kar: {route.deepSnow.map((e) => e.name).join(', ')} · </span>
      )}
      Rota: {route.districts.map((d) => DISTRICTS[d].name).join(' → ')} · {route.hops} durak · yol riski %
      {Math.round(route.danger * 100)}
      {route.fatigue ? ` · +${route.fatigue} yorgunluk` : ''}
      {route.hostileTransit.length > 0
        ? ` · düşman bölgeden geçiş: ${route.hostileTransit.map((d) => DISTRICTS[d].name).join(', ')}`
        : ''}
    </p>
  );
}

/** Sisli (bilinmeyen) bir bölgeye tıklanınca: nasıl açılacağı ve komşu bilinen yerler. */
function HiddenDistrictInfo({
  state,
  district,
  onOpenLocation,
}: {
  state: GameState;
  district: DistrictId;
  onOpenLocation: (id: LocationId) => void;
}) {
  const known = neighbors(district).filter((n) => state.districts[n].fog !== 'hidden');
  const gateways = LOCATION_IDS.filter((id) => known.includes(LOCATIONS[id].district));
  return (
    <div className="hidden-district">
      <div className="hd-fog" aria-hidden="true">
        ?
      </div>
      <h3>Bilinmeyen bölge</h3>
      <p className="muted">
        Bu mahalle hâlâ sisin içinde. Orada ne olduğunu, kimin tuttuğunu ve yolun ne kadar riskli olduğunu bilmiyoruz.
      </p>
      <h5 className="hd-sub">Nasıl açılır?</h5>
      <ul className="hd-ways">
        <li>
          <strong>Komşu bölgeye keşif:</strong> komşu bir yere giden ekip, dönüşte buranın yolunu haritaya işler.
        </li>
        <li>
          <strong>Telsiz:</strong> gündüz telsiz başında biri olursa bazen sisli bir bölgeyi yakalar.
        </li>
        <li>
          <strong>Fraksiyon istihbaratı:</strong> Fraksiyonlar sekmesinden istihbarat almak o fraksiyonun bölgelerini açar.
        </li>
      </ul>
      {gateways.length > 0 && (
        <>
          <h5 className="hd-sub">Buraya açılan yerler</h5>
          <div className="hd-gates">
            {gateways.map((id) => (
              <button key={id} type="button" className="hd-gate" onClick={() => onOpenLocation(id)}>
                <img src={LOCATION_IMAGES[id]} alt="" />
                <span>
                  <strong>{LOCATIONS[id].name}</strong>
                  <em>{DISTRICTS[LOCATIONS[id].district].name} · keşif planla →</em>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
