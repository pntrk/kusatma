import {
  ABUNDANCE_LABELS,
  ARCHETYPES,
  HOSTILITY_NAMES,
  ITEMS,
  LOCATIONS,
  STANCE_LABELS,
  activeCharacters,
  backpackSlotBreakdown,
  characterPowerBreakdown,
  count,
  hasActiveArchetype,
  isBridgeAccessible,
  isBroken,
  riskLabel,
  simulateScavenge,
  type GameState,
  type ItemId,
  type LocationId,
  type MultiplayerCityState,
  type Stance,
  type WeaponChoice,
} from '@kusatma/rules';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS, LOCATION_IMAGES, LOCATION_MAP_META } from '../art';
import type { Dispatch } from '../store';
import { CityMap3DScene } from './CityMap3DScene';
import { StatIcon } from './icons';
import { ItemThumb } from './ItemMedia';
import { Chip, Section, Segmented } from './ui';

export function MapTab({
  state,
  cityState,
  dispatch,
  onJumpToMultiplayer,
}: {
  state: GameState;
  cityState: MultiplayerCityState | null;
  dispatch: Dispatch;
  onJumpToMultiplayer?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<LocationId>('apartment');
  const journalist = hasActiveArchetype(state, 'journalist');
  const active = activeCharacters(state);
  const inv = state.inventory;
  const hasAmmo = count(inv, 'ammo') > 0;

  const selectedState = state.locations.find((l) => l.id === selectedId)!;
  const selectedDef = LOCATIONS[selectedId];
  const selectedMeta = LOCATION_MAP_META[selectedId];
  const selectedLootIds = (Object.keys(selectedDef.stock) as ItemId[]).filter((k) => (selectedDef.stock[k] ?? 0) > 0);
  const bridgeAccessible = isBridgeAccessible(state, selectedId);

  const assignToLocation = (charId: string, locationId: LocationId) => {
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
        stance: prev?.stance ?? 'cautious',
        weapon: prev?.weapon ?? defaultWeapon,
      },
    });
  };

  const unassignCharacter = (charId: string) => {
    dispatch({ type: 'setNightTask', charId, task: { kind: 'sleep' } });
  };

  const patchScavenger = (charId: string, patch: Partial<{ stance: Stance; weapon: WeaponChoice }>) => {
    const c = active.find((x) => x.id === charId);
    if (!c || c.orders.night.kind !== 'scavenge') return;
    dispatch({ type: 'setNightTask', charId, task: { ...c.orders.night, ...patch } });
  };

  return (
    <div className="stack">
      <Section
        title="Kuşatma Altındaki Şehir — 2D İllüstrasyonlu Taktik Harita"
        subtitle={
          journalist
            ? 'Gazeteciniz Zeynep Aksoy ve telsiz istasyonu her sabah bölgelerdeki kalan malzeme yoğunluğunu raporluyor. Haritadan bir bölge seçerek karakterlerin gücüne ve çanta slotuna göre gece operasyonunu planla.'
            : 'Bölgeler sezon ilerledikçe yağmalanır. Nehrin doğu yakasına geçmek için Yıkık Köprü’yü onarmalı, kürek+levye bulundurmalı veya fraksiyon geçiş izni almalısın.'
        }
      >
        <div className="city-recon-layout">
          <CityMap3DScene
            state={state}
            cityState={cityState}
            selectedId={selectedId}
            onSelectLocation={(id) => setSelectedId(id)}
            onSelectPlayerShelter={() => onJumpToMultiplayer?.()}
            onRepairBridge={() => dispatch({ type: 'clearBridge' })}
          />

          <aside className="card location-inspector">
            <div className="inspector-art">
              <img src={LOCATION_IMAGES[selectedId]} alt={selectedDef.name} />
              <span className="district-badge">{selectedMeta.district}</span>
            </div>

            <div className="inspector-body">
              <h3>{selectedDef.name}</h3>
              <p className="muted">{selectedDef.description}</p>

              <div className="chips">
                <Chip tone={selectedDef.risk < 0.2 ? 'good' : selectedDef.risk < 0.4 ? 'warn' : 'bad'}>
                  Risk: {riskLabel(selectedDef.risk)} (%{Math.round(selectedDef.risk * 100)})
                </Chip>
                <Chip tone={selectedDef.hostility === 'vulnerable' ? 'warn' : 'neutral'}>
                  {HOSTILITY_NAMES[selectedDef.hostility]}
                </Chip>
                {selectedDef.acrossBridge && (
                  <Chip tone={bridgeAccessible ? 'good' : 'bad'}>
                    {bridgeAccessible ? 'Köprü Geçişi Açık' : 'Köprü Kapalı (Onarım / Kürek+Levye Gerekli)'}
                  </Chip>
                )}
                {selectedDef.recommendedTool && selectedDef.recommendedTool !== 'none' && (
                  <Chip tone="good">Önerilen Alet: {ITEMS[selectedDef.recommendedTool].name} (+2 Çanta Slotu)</Chip>
                )}
                <Chip tone="neutral">
                  {selectedState.lastSeenAbundance
                    ? `Kalan stok: ${ABUNDANCE_LABELS[selectedState.lastSeenAbundance]}`
                    : 'Stok bilinmiyor'}
                </Chip>
              </div>

              <div className="loot-preview-block">
                <span className="small muted mono">BULUNABİLECEK EŞYALAR:</span>
                <div className="loot-thumbs-row">
                  {selectedLootIds.map((itemId) => (
                    <div key={itemId} className="loot-thumb-card">
                      <ItemThumb item={itemId} size={36} />
                      <span className="small">{ITEMS[itemId].name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="inspector-assign">
                <div className="small muted mono">BU GECE GÖREVLENDİR (GÜÇ &amp; ÇANTA SLOTU ANALİZİ):</div>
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
                  const sim = simulateScavenge(state, c, selectedId, stance, activeWeapon);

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
                                ? `Seçili Bölgede · Başarı %${sim.overallSuccessPct}`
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
                          disabled={broken || !bridgeAccessible}
                          onClick={() => assignToLocation(c.id, selectedId)}
                        >
                          {bridgeAccessible ? `Gönder (${sim.effectiveSlots} Slot)` : 'Köprü kapalı'}
                        </button>
                      )}

                      {goingHere && c.orders.night.kind === 'scavenge' && (
                        <div className="assign-controls">
                          <Segmented<Stance>
                            value={c.orders.night.stance}
                            options={[
                              { value: 'cautious', label: STANCE_LABELS.cautious },
                              { value: 'aggressive', label: STANCE_LABELS.aggressive },
                            ]}
                            onChange={(nextStance) => patchScavenger(c.id, { stance: nextStance })}
                          />
                          <Segmented<WeaponChoice>
                            value={c.orders.night.weapon}
                            options={[
                              { value: 'none', label: 'Silahsız' },
                              {
                                value: 'knife',
                                label: `Bıçak (${count(inv, 'knife')})`,
                                disabled: count(inv, 'knife') === 0,
                              },
                              {
                                value: 'pistol',
                                label: `Tabanca (${count(inv, 'pistol')})`,
                                disabled: count(inv, 'pistol') === 0,
                              },
                              {
                                value: 'rifle',
                                label: `Tüfek (${count(inv, 'rifle')})`,
                                disabled: count(inv, 'rifle') === 0,
                              },
                            ]}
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
                                <span className="muted small">Çanta Kapasitesi</span>
                                <strong className="mono good-text">
                                  {sim.expectedLootMin}–{sim.expectedLootMax} birim ({sim.effectiveSlots} Slot)
                                </strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </Section>

      <Section title="Tüm Keşif Bölgeleri" subtitle="Detaylarını incelemek veya keşifçi atamak için bir bölge kartına tıkla.">
        <div className="grid">
          {state.locations.map((loc) => {
            const def = LOCATIONS[loc.id];
            const going = active.filter((c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === loc.id);
            const risk = riskLabel(def.risk);
            const lootPreview = (Object.keys(def.stock) as ItemId[]).slice(0, 6);
            const bridgeOk = isBridgeAccessible(state, loc.id);
            return (
              <article
                key={loc.id}
                className={`card location-card ${selectedId === loc.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(loc.id)}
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
                  <div className="location-loot-strip">
                    {lootPreview.map((itemId) => (
                      <ItemThumb key={itemId} item={itemId} size={34} />
                    ))}
                  </div>
                  <div className="location-card-foot">
                    <span className="small muted mono">
                      {loc.lastSeenAbundance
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
