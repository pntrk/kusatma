import { useEffect, useState } from 'react';
import type { MultiplayerCityState } from '@kusatma/rules';

function left(ms: number): string {
  if (ms <= 0) return 'şimdi';
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h} sa ${m} dk`;
  if (m > 0) return `${m} dk ${sec} sn`;
  return `${sec} sn`;
}

function clock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Ortak şehir saati: gecenin ne zaman çökeceği ve kaç sığınağın hazır olduğu.
 * Hazır olan oyuncu emirlerini kilitlemiştir; isterse geri alıp değiştirebilir.
 */
export function TurnClock({
  city,
  ready,
  shieldTurnsLeft,
  waiting = false,
  onCancelReady,
  onOpenLobby,
}: {
  city: MultiplayerCityState | null;
  ready: boolean;
  shieldTurnsLeft: number;
  waiting?: boolean;
  onCancelReady: () => void;
  onOpenLobby?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  if (!city) return null;
  const live = city.shelters.filter((s) => !s.finished && !s.waiting);
  const season = city.season;
  const readyCount = live.filter((s) => s.readyForNextTurn).length;
  const remaining = city.nextNightAt - now;
  return (
    <div className={`turn-clock ${ready ? 'is-ready' : ''}`} role="status">
      <span className="mono">
        {season ? `${season.number}. sezon · tur ${city.turn}/${season.lastTurn}` : `Şehir turu ${city.turn}`}
      </span>
      <span>
        Gece {clock(city.nextNightAt)}'de çöker ({left(remaining)})
        {city.earlyWhenAllReady ? ' · herkes hazırsa daha erken' : ''}
      </span>
      <span className="mono">
        Hazır: {readyCount}/{live.length}
      </span>
      {shieldTurnsLeft > 0 && !waiting && <span className="turn-clock-shield">Kalkan: {shieldTurnsLeft} tur</span>}
      {onOpenLobby && (
        <button type="button" className="small" onClick={onOpenLobby}>
          ⚙ Şehir Lobisi
        </button>
      )}
      {waiting && season && (
        <strong>
          Bu sezonun katılımı {season.joinUntilTurn}. turda kapandı. Yeni sezon en geç {Math.max(0, season.lastTurn - city.turn + 1)} tur
          sonra başlar; o zamana kadar şehri izleyebilirsin.
        </strong>
      )}
      {ready && (
        <>
          <strong>Gece emirlerin verildi; diğer sığınaklar bekleniyor.</strong>
          <button type="button" className="small" onClick={onCancelReady}>
            Emirleri değiştir
          </button>
        </>
      )}
    </div>
  );
}
