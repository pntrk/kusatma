import { GearWarning } from './NightThreat';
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
import { useCallback, useMemo, useState } from 'react';
import { targetIntel } from '../expedition';
import { CrewPickBar, TargetCard } from './ExpeditionPanel';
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
import { ItemThumb } from './ItemMedia';
import { Chip, Segmented } from './ui';
import { ATTITUDE_LABELS, ATTITUDE_TONE, controllerColor, controllerShort } from '../territoryUi';

export function MapTab({
  state,
  previous,
  cityState,
  dispatch,
  onJumpToMultiplayer,
  onOpenShelter,
  onOpenMarket,
  onStartLiveScavenge,
  liveDoneIds,
}: {
  /** Canlı keşif: atanan kişiyi binaya sokar. */
  onStartLiveScavenge?: (charId: string) => void;
  /** Bu gece binadan dönmüş kişiler. */
  liveDoneIds?: string[];
  state: GameState;
  previous?: GameState | null;
  cityState: MultiplayerCityState | null;
  dispatch: Dispatch;
  onJumpToMultiplayer?: () => void;
  onOpenShelter?: () => void;
  onOpenMarket?: () => void;
}) {
  const crewNow = activeCharacters(state);
  const [focusId, setFocusId] = useState<string | null>(
    () =>
      (crewNow.find((c) => c.orders.night.kind === 'scavenge') ?? crewNow.find((c) => !isBroken(c)) ?? crewNow[0])?.id ??
      null,
  );
  const focusChar = crewNow.find((c) => c.id === focusId) ?? null;
  const intel = useMemo(() => (focusChar ? targetIntel(state, focusChar) : null), [state, focusChar]);
  const [selectedId, setSelectedId] = useState<LocationId>(() => {
    const n = focusChar?.orders.night;
    if (n?.kind === 'scavenge') return n.locationId;
    const best = intel && (Object.values(intel).find((t) => t.best)?.id ?? null);
    return best ?? 'apartment';
  });
  const focusOn = (id: string) => {
    setFocusId(id);
    const c = crewNow.find((x) => x.id === id);
    const n = c?.orders.night;
    if (n?.kind === 'scavenge') {
      setSelectedId(n.locationId);
    } else if (c) {
      const best = Object.values(targetIntel(state, c)).find((t) => t.best);
      if (best) setSelectedId(best.id);
    }
  };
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
    // Pine dokununca hedef kartı güncellenir; ayrıntılı çekmece yalnızca görev türüyle açılır
    setDrawerOpen(!!mission);
  };
  const visibleOffensives = (state.offensives ?? []).filter((o) => state.districts[o.target].fog !== 'hidden');
  const active = activeCharacters(state);
  const hiddenDistricts = DISTRICT_IDS.filter((id) => state.districts[id].fog === 'hidden');
  const hiddenLocations = state.locations.filter((l) => state.districts[LOCATIONS[l.id].district].fog === 'hidden').length;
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

  const [cityDeckTab, setCityDeckTab] = useState<'targets' | 'front'>('targets');
  const activeRequestsCount = (state.factionRequests ?? []).length;

  return (
    <div className="strategy-hud-screen">
      <div className="city-recon-layout single">
        <CrewPickBar state={state} focusId={focusId} onFocus={focusOn} />
        <div className="xp-layout">
        <CityMap3DScene
          pinIntel={intel ?? undefined}
          intelFor={focusChar?.name}
          hideInspector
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
        <TargetCard
          state={state}
          locationId={selectedId}
          intel={intel?.[selectedId]}
          focus={focusChar}
          onSend={(id) => assignToLocation(id, selectedId, 'search')}
          onRecall={unassignCharacter}
          onStance={(id, stance) => patchScavenger(id, { stance })}
          onDetails={() => setDrawerOpen(true)}
          onEnterBuilding={onStartLiveScavenge}
          enteredAlready={!!focusChar && (liveDoneIds ?? []).includes(focusChar.id)}
        />
        </div>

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
                            <span
                              className="mono accent-text"
                              title={`Taban çanta: ${slotInfo.totalSlots} slot (etkin: ${sim.effectiveSlots} slot)`}
                            >
                              🎒 Çanta {sim.effectiveSlots} Slot
                              {rowMission === 'search' ? ` (Tahmini ${sim.expectedLootMin}–${sim.expectedLootMax} eşya)` : ''}
                            </span>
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
                            ? `${MISSION_ICONS[draft]} ${draft === 'search' ? `Gönder (${sim.expectedLootMin}–${sim.expectedLootMax}/${sim.effectiveSlots} Slot)` : MISSION_LABELS[draft]}`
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

                          <GearWarning sim={sim} />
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
                                <div className="sim-stat sim-stat-wide">
                                  <div className="backpack-slot-head">
                                    <span className="muted small">🎒 Çanta Doluluk &amp; Tahmini Ganimet</span>
                                    <strong className="mono good-text">
                                      {sim.expectedLootMin}–{sim.expectedLootMax} / {sim.effectiveSlots} Slot
                                      {sim.intel ? ' (+1 gözcü notu)' : ''}
                                      {sim.hasRecommendedTool ? ' (+2 önerilen alet)' : ''}
                                    </strong>
                                  </div>
                                  <div className="backpack-slot-pips" aria-label={`Çanta kapasitesi ${sim.effectiveSlots} slot`}>
                                    {Array.from({ length: Math.max(1, sim.effectiveSlots) }, (_, idx) => {
                                      const slotNum = idx + 1;
                                      const stateClass =
                                        slotNum <= sim.expectedLootMin
                                          ? 'guaranteed'
                                          : slotNum <= sim.expectedLootMax
                                            ? 'probable'
                                            : 'empty';
                                      return (
                                        <span
                                          key={slotNum}
                                          className={`bp-pip ${stateClass}`}
                                          title={
                                            stateClass === 'guaranteed'
                                              ? `Slot ${slotNum}: Garanti ganimet`
                                              : stateClass === 'probable'
                                                ? `Slot ${slotNum}: Olası ganimet`
                                                : `Slot ${slotNum}: Boş / ek kapasite`
                                          }
                                        />
                                      );
                                    })}
                                  </div>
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

      {/* Altta Sekmeli Kompakt Şehir Taktik Çekmecesi (Tekrarlayan 8 büyük kart kaldırıldı) */}
      <section className="strategy-command-deck" aria-label="Şehir taktik komuta paneli">
        <div className="deck-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={cityDeckTab === 'targets'}
            className={`deck-tab ${cityDeckTab === 'targets' ? 'on' : ''}`}
            onClick={() => setCityDeckTab('targets')}
          >
            <span>Bölgeler &amp; Hızlı Hedefler</span>
            <em className="deck-badge">
              {DISTRICT_IDS.length - hiddenDistricts.length}/{DISTRICT_IDS.length} mahalle
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={cityDeckTab === 'front'}
            className={`deck-tab ${cityDeckTab === 'front' ? 'on' : ''}`}
            onClick={() => setCityDeckTab('front')}
          >
            <span>Cephe &amp; Fraksiyon İstekleri</span>
            {(visibleOffensives.length > 0 || activeRequestsCount > 0) && (
              <em className={`deck-badge ${visibleOffensives.length > 0 ? 'alert' : ''}`}>
                {visibleOffensives.length > 0 ? `${visibleOffensives.length} cephe` : `${activeRequestsCount} istek`}
              </em>
            )}
          </button>
        </div>

        <div className="deck-panel">
          {cityDeckTab === 'targets' && (
            <div className="deck-stack">
              {/* Kompakt Hızlı Mekân Seçici Şerit (Harita üzerindeki pinlerle senkronize) */}
              <div className="quick-location-strip" role="list" aria-label="Bilinen keşif noktaları">
                {state.locations.map((loc) => {
                  const def = LOCATIONS[loc.id];
                  const fog = state.districts[def.district].fog;
                  if (fog === 'hidden') return null;
                  const going = active.filter((c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === loc.id);
                  const bridgeOk = isBridgeAccessible(state, loc.id);
                  const riskTone = !bridgeOk ? 'bad' : def.risk < 0.2 ? 'good' : def.risk < 0.4 ? 'warn' : 'bad';
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      role="listitem"
                      className={`qls-pill ${selectedId === loc.id ? 'selected' : ''}`}
                      onClick={() => openLocation(loc.id)}
                      title={`${def.name} — Keşif emri ve simülasyon çekmecesini aç`}
                    >
                      <img className="qls-thumb" src={LOCATION_IMAGES[loc.id]} alt="" />
                      <span className="qls-info">
                        <strong>{def.name}</strong>
                        <small className={`${riskTone}-text`}>
                          {!bridgeOk ? '🔒 Köprü ötesi' : fog === 'rumored' ? '? Keşfedilmedi' : `Risk: ${riskLabel(def.risk)}`}
                          {loc.lastSeenAbundance && fog === 'scouted' ? ` · ${ABUNDANCE_LABELS[loc.lastSeenAbundance]}` : ''}
                        </small>
                      </span>
                      {going.length > 0 && (
                        <span className="qls-scouts">
                          {going.map((c) => (
                            <img key={c.id} src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} title={c.name} />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="territory-strip">
                {DISTRICT_IDS.filter((id) => state.districts[id].fog !== 'hidden').map((id) => {
                  const d = state.districts[id];
                  const att = factionAttitude(state, d.controller);
                  return (
                    <div
                      key={id}
                      className="territory-cell"
                      style={{ ['--ctl' as string]: controllerColor(d.controller) }}
                    >
                      <strong>{DISTRICTS[id].name}</strong>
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
                    </div>
                  );
                })}
                {hiddenDistricts.length > 0 && (
                  <button
                    type="button"
                    className="territory-cell hidden-fog territory-fog-summary"
                    onClick={() => setHiddenDistrict(hiddenDistricts[0]!)}
                    title="Sisli mahalleler: komşu mahalleyi keşfet, telsizi dinle ya da fraksiyonlardan istihbarat al"
                  >
                    <strong>{hiddenDistricts.length} mahalle sisin içinde</strong>
                    <span className="muted">{hiddenLocations} mekân bilinmiyor · nasıl açılır?</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {cityDeckTab === 'front' && (
            <div className="deck-stack">
              {visibleOffensives.length === 0 ? (
                <p className="muted small no-margin">Şu an bilinen bir cephe saldırısı yok.</p>
              ) : (
                <ul className="front-list">
                  {visibleOffensives.map((o) => {
                    const activeOff = isOffensiveActive(o, state.day);
                    const wait = o.startDay - state.day;
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          className={`front-row ${activeOff ? 'active' : 'planned'}`}
                          onClick={() => openPlace({ kind: 'district', id: o.target })}
                        >
                          <span className="front-icon">{activeOff ? '⚔' : '⚠'}</span>
                          <span className="front-text">
                            <strong>
                              {INITIAL_FACTIONS[o.attacker].name} → {DISTRICTS[o.target].name}
                            </strong>
                            <em>
                              {activeOff
                                ? `Saldırı sürüyor, ${o.endDay - state.day + 1} gün daha`
                                : wait === 1
                                  ? 'Yarın başlıyor'
                                  : `${wait} gün sonra başlıyor`}{' '}
                              · hakimiyet {state.districts[o.target].hold}
                              {o.target === HOME_DISTRICT ? ' · senin mahallen' : ''}
                            </em>
                          </span>
                          <span className="front-go">Ayrıntı ›</span>
                        </button>
                        {(() => {
                          const loc = LOCATION_IDS.find(
                            (l) => LOCATIONS[l].district === o.target && canAssignMission(state, l, 'support'),
                          );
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
            </div>
          )}
        </div>
      </section>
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
