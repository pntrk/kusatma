import {
  activeCharacters,
  isBroken,
  type GameAction,
  type GameState,
  type MultiplayerCityState,
} from '@kusatma/rules';
import { useState } from 'react';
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
  const active = activeCharacters(state);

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
              Kimin gideceğini seç, haritada hedefleri karşılaştır, tek tuşla gönder. Rozetler seçili kişinin başarı şansını ve getireceği eşya sayısını gösterir.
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
                  : `Binaya Gir · ${liveReadyScout!.name.split(' ')[0]} →`}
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
          onStartLiveScavenge={onStartLiveScavenge}
          liveDoneIds={state.liveScavengedIds ?? []}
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
