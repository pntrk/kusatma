import {
  ARCHETYPES,
  DISTRICTS,
  LOCATIONS,
  LOCATION_IDS,
  activeCharacters,
  canTargetLocation,
  characterFatigueStatus,
  characterHealthStatus,
  characterProvisionsStatus,
  isBroken,
  locationDepletionStatus,
  previewNightScavengeImpact,
  type GameAction,
  type GameState,
  type LocationId,
  type MultiplayerCityState,
  type Stance,
  firstNameOf,
} from '@kusatma/rules';
import { useMemo, useState } from 'react';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch, PactProposal } from '../store';
import { CommandTab } from './CommandTab';
import { MapTab } from './MapTab';
import { RaidTab } from './RaidPanels';

type NightSubView = 'expedition' | 'command';

/**
 * 3. Ekran: GECE (Sadeleştirilmiş)
 * - Üstte sürükle-bırak Gece Keşif & Nöbet Planlayıcı (bölge tükenme + yol durumu dahil)
 * - Altta 2 odaklı görünüm: Şehir Haritası | Komuta & Savunma
 */
export function NightScreen({
  state,
  previous,
  playerId,
  cityState,
  dispatch,
  dispatchMany,
  onOpenShelter,
  onOpenWorkshop,
  onOpenMarket,
  onOpenRadio,
  onOpenLobby,
  onProposePact,
  onStartLiveScavenge,
  hasActiveScavenge,
}: {
  state: GameState;
  previous?: GameState | null;
  playerId: string;
  cityState: MultiplayerCityState | null;
  dispatch: Dispatch;
  dispatchMany: (a: GameAction[]) => number;
  onOpenShelter: () => void;
  onOpenWorkshop: () => void;
  onOpenMarket: () => void;
  onOpenRadio: () => void;
  onOpenLobby?: () => void;
  onProposePact?: (proposal: PactProposal) => void;
  onStartLiveScavenge?: (charId?: string) => void;
  hasActiveScavenge?: boolean;
  onEndTurn?: () => void;
  endTurnLabel?: string;
  endTurnDisabled?: boolean;
}) {
  const [subView, setSubView] = useState<NightSubView>('expedition');
  const [dragCharId, setDragCharId] = useState<string | null>(null);
  const [dropHoverLoc, setDropHoverLoc] = useState<LocationId | 'guard' | 'sleep' | null>(null);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);

  const active = activeCharacters(state);
  const focusedChar =
    active.find((c) => c.id === (dragCharId ?? selectedCharId)) ?? active[0] ?? null;

  const openLocations = useMemo(
    () =>
      LOCATION_IDS.filter((id) => canTargetLocation(state, id))
        .sort((a, b) => LOCATIONS[a].risk - LOCATIONS[b].risk)
        .slice(0, 6),
    [state],
  );

  const assignScavenge = (charId: string, locationId: LocationId, stance: Stance = 'cautious') => {
    const c = active.find((x) => x.id === charId);
    if (!c || isBroken(c)) return;
    const prev = c.orders.night.kind === 'scavenge' ? c.orders.night : null;
    dispatch({
      type: 'setNightTask',
      charId,
      task: {
        kind: 'scavenge',
        locationId,
        stance: prev?.stance ?? stance,
        weapon: prev?.weapon ?? c.equipment.weapon,
        mission: prev?.mission ?? 'search',
        focus: prev?.focus ?? 'any',
      },
    });
  };

  const setStance = (charId: string, stance: Stance) => {
    const c = active.find((x) => x.id === charId);
    if (!c || c.orders.night.kind !== 'scavenge') return;
    dispatch({
      type: 'setNightTask',
      charId,
      task: { ...c.orders.night, stance },
    });
  };

  const liveDoneIds = new Set(state.liveScavengedIds ?? []);
  const liveReadyScout = active.find(
    (c) =>
      c.orders.night.kind === 'scavenge' &&
      (c.orders.night.mission ?? 'search') === 'search' &&
      !isBroken(c) &&
      !liveDoneIds.has(c.id),
  );
  const scoutsCount = active.filter((c) => c.orders.night.kind === 'scavenge').length;
  const guardsCount = active.filter((c) => c.orders.night.kind === 'guard').length;
  const opsCount = active.filter((c) => c.orders.night.kind === 'raidPlayer').length;

  return (
    <div className="night-screen-shell" data-testid="night-screen">
      {/* ÜST GECE PLANLAMA ŞERİDİ */}
      <section className="card night-quick-planner" aria-label="Gece emirleri sürükle bırak panosu">
        <div className="night-planner-head">
          <div>
            <h3>Gece Görevleri</h3>
            <p className="small muted no-margin">
              Karakteri bölgeye ata, ardından binaya girip oda oda keşfet ve rakip oyuncularla karşılaş.
            </p>
          </div>
          <div className="night-head-actions">
            {onStartLiveScavenge && (hasActiveScavenge || liveReadyScout) && (
              <button
                type="button"
                className="primary live-scavenge-cta"
                onClick={() => onStartLiveScavenge(liveReadyScout?.id)}
              >
                {hasActiveScavenge
                  ? 'Canlı Keşfe Devam Et →'
                  : `Binaya Gir · ${firstNameOf(liveReadyScout!.name)} →`}
              </button>
            )}
            <div className="night-summary-counts small muted mono">
              <span>{scoutsCount} keşif</span>
              <span className="tb-sep">·</span>
              <span>{guardsCount} nöbet</span>
              {opsCount > 0 && (
                <>
                  <span className="tb-sep">·</span>
                  <span>{opsCount} operasyon</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Sürüklenebilir Karakter Kartları */}
        <div className="night-crew-drag-row" role="list" aria-label="Gece ekibi">
          {active.map((c) => {
            const broken = isBroken(c);
            const hlth = characterHealthStatus(c, state);
            const fatg = characterFatigueStatus(c);
            const prov = characterProvisionsStatus(c, state);
            const isSelected = focusedChar?.id === c.id;
            const n = c.orders.night;
            const impact =
              n.kind === 'scavenge'
                ? previewNightScavengeImpact(state, c, n.locationId, n.stance, n.weapon)
                : null;

            return (
              <div
                key={c.id}
                role="listitem"
                draggable={!broken}
                onDragStart={(e) => {
                  setDragCharId(c.id);
                  setSelectedCharId(c.id);
                  e.dataTransfer.setData('text/plain', c.id);
                }}
                onDragEnd={() => {
                  setDragCharId(null);
                  setDropHoverLoc(null);
                }}
                onClick={() => setSelectedCharId(c.id)}
                className={`night-drag-card ${isSelected ? 'is-selected' : ''} ${broken ? 'is-broken' : ''}`}
              >
                <div className="night-drag-card-top">
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                  <div className="night-drag-card-id">
                    <strong>{c.name}</strong>
                    <span className="small muted">{ARCHETYPES[c.archetype].name}</span>
                  </div>
                  <span className="night-order-tag">
                    {n.kind === 'scavenge'
                      ? LOCATIONS[n.locationId].name
                      : n.kind === 'guard'
                        ? 'Nöbet'
                        : n.kind === 'raidPlayer'
                          ? 'Operasyon'
                          : 'Uyku'}
                  </span>
                </div>

                <div className="night-drag-mini-tiers small">
                  <span className={`tier-text tier-${prov.tier}`}>{prov.label}</span>
                  <span className="tb-sep">·</span>
                  <span className={`tier-text tier-${hlth.tier}`}>{hlth.label}</span>
                  <span className="tb-sep">·</span>
                  <span className={`tier-text tier-${fatg.tier}`}>{fatg.label}</span>
                </div>

                {n.kind === 'scavenge' && impact && (
                  <div className="night-drag-impact">
                    <div className="night-stance-toggle">
                      <button
                        type="button"
                        className={`small ${n.stance === 'cautious' ? 'primary' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setStance(c.id, 'cautious');
                        }}
                      >
                        Temkinli
                      </button>
                      <button
                        type="button"
                        className={`small ${n.stance === 'aggressive' ? 'primary' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setStance(c.id, 'aggressive');
                        }}
                      >
                        Agresif
                      </button>
                      {onStartLiveScavenge && (n.mission ?? 'search') === 'search' && !broken && (
                        liveDoneIds.has(c.id) ? (
                          <span className="small good-text mono">Döndü ✓</span>
                        ) : (
                          <button
                            type="button"
                            className="small primary live-enter-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              onStartLiveScavenge(c.id);
                            }}
                          >
                            Binaya Gir →
                          </button>
                        )
                      )}
                    </div>
                    <span className="small muted">{impact.summary}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Hedef Bırakma Bölgeleri: Nöbet, Uyku ve Açık Şehir Bölgeleri */}
        <div className="night-drop-zones" aria-label="Gece hedef bırakma alanları">
          <div
            className={`night-drop-zone home-zone ${dropHoverLoc === 'guard' ? 'is-hover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropHoverLoc('guard');
            }}
            onDragLeave={() => setDropHoverLoc(null)}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain') || dragCharId;
              if (id) dispatch({ type: 'setNightTask', charId: id, task: { kind: 'guard' } });
              setDropHoverLoc(null);
            }}
            onClick={() => focusedChar && dispatch({ type: 'setNightTask', charId: focusedChar.id, task: { kind: 'guard' } })}
          >
            <strong>Evde Nöbet</strong>
            <span className="small muted">Tam güç savunma · Erken uyarı</span>
          </div>

          <div
            className={`night-drop-zone home-zone ${dropHoverLoc === 'sleep' ? 'is-hover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropHoverLoc('sleep');
            }}
            onDragLeave={() => setDropHoverLoc(null)}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain') || dragCharId;
              if (id) dispatch({ type: 'setNightTask', charId: id, task: { kind: 'sleep' } });
              setDropHoverLoc(null);
            }}
            onClick={() => focusedChar && dispatch({ type: 'setNightTask', charId: focusedChar.id, task: { kind: 'sleep' } })}
          >
            <strong>Evde Uyku</strong>
            <span className="small muted">Yorgunluğu atar, iyileşmeyi destekler</span>
          </div>

          {openLocations.map((locId) => {
            const loc = LOCATIONS[locId];
            const dep = locationDepletionStatus(state, locId);
            const preview = focusedChar
              ? previewNightScavengeImpact(state, focusedChar, locId, 'cautious', focusedChar.equipment.weapon)
              : null;
            const assignedCount = active.filter(
              (c) => c.orders.night.kind === 'scavenge' && c.orders.night.locationId === locId,
            ).length;

            const depClass =
              dep.tier === 'stripped'
                ? 'bad-text'
                : dep.tier === 'scarce'
                  ? 'warn-text'
                  : 'muted';

            return (
              <div
                key={locId}
                className={`night-drop-zone ${dropHoverLoc === locId ? 'is-hover' : ''} ${
                  preview?.roadLabel === 'Kapalı' ? 'is-road-closed' : ''
                } ${dep.tier === 'stripped' ? 'is-depleted' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropHoverLoc(locId);
                }}
                onDragLeave={() => setDropHoverLoc(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain') || dragCharId;
                  if (id) assignScavenge(id, locId);
                  setDropHoverLoc(null);
                }}
                onClick={() => focusedChar && assignScavenge(focusedChar.id, locId)}
                title={preview ? `${loc.name}: ${preview.summary}` : loc.name}
              >
                <div className="night-drop-zone-top">
                  <strong>{loc.name}</strong>
                  {assignedCount > 0 && <em className="night-zone-badge mono">{assignedCount} kişi</em>}
                </div>
                <div className="night-drop-sub small">
                  <span className="muted">{DISTRICTS[loc.district].name}</span>
                  <span className="tb-sep">·</span>
                  <span className={depClass}>{dep.label}</span>
                </div>
                {preview && (
                  <div className="night-drop-metrics small tabular-nums">
                    <span>Risk %{preview.riskPct}</span>
                    <span>· {preview.lootRange}</span>
                    <span
                      className={
                        preview.roadLabel === 'Kapalı'
                          ? 'bad-text'
                          : preview.roadLabel === 'Zor'
                            ? 'warn-text'
                            : 'good-text'
                      }
                    >
                      · {preview.roadLabel}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2 ODAKLI ALT GÖRÜNÜM: Şehir Haritası | Komuta & Savunma */}
      <div className="night-subtabs" role="tablist" aria-label="Gece görünümleri">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'expedition'}
          className={`deck-tab ${subView === 'expedition' ? 'on' : ''}`}
          onClick={() => setSubView('expedition')}
        >
          <span>Şehir Haritası &amp; Keşif</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'command'}
          className={`deck-tab ${subView === 'command' ? 'on' : ''}`}
          onClick={() => setSubView('command')}
        >
          <span>Komuta, Baskın &amp; Savunma</span>
        </button>
      </div>

      {subView === 'expedition' && (
        <MapTab
          state={state}
          previous={previous}
          cityState={cityState}
          dispatch={dispatch}
          onJumpToMultiplayer={onOpenRadio}
          onOpenShelter={onOpenShelter}
          onOpenMarket={onOpenMarket}
        />
      )}

      {subView === 'command' && (
        <div className="night-command-stack">
          <CommandTab
            state={state}
            playerId={playerId}
            dispatch={dispatch}
            dispatchMany={dispatchMany}
            onOpenWorkshop={onOpenWorkshop}
            onOpenCity={() => setSubView('expedition')}
            onOpenLobby={onOpenLobby}
            onProposePact={onProposePact}
          />
          <RaidTab state={state} dispatchMany={dispatchMany} />
        </div>
      )}
    </div>
  );
}
