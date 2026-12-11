import { useEffect, useState } from 'react';
import type { MultiplayerCityState } from '@kusatma/rules';
import { DAY_SPEEDS } from '../localCity';

/** Gerçek süreden oyun içi saat: gün 07:00'de başlar, gece 21:00'de çöker. */
function gameClock(progress: number): string {
  const minutes = 7 * 60 + Math.round(progress * 14 * 60);
  const h = Math.floor(minutes / 60);
  const m = Math.floor((minutes % 60) / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function left(ms: number): string {
  if (ms <= 0) return 'şimdi';
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m} dk ${String(sec).padStart(2, '0')} sn` : `${sec} sn`;
}

/**
 * Botlu şehrin saati: gün kendiliğinden ilerler, süre dolunca gece herkes için çöker.
 * "Hazırım" ile beklemeden geceye geçilir; hız seçilebilir.
 */
export function DayClock({
  city,
  ready,
  speed,
  onSpeed,
  onCancelReady,
  onOpenLobby,
}: {
  city: MultiplayerCityState | null;
  ready: boolean;
  speed: number;
  onSpeed: (seconds: number) => void;
  onCancelReady: () => void;
  onOpenLobby?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);
  if (!city) return null;
  const total = city.turnSeconds * 1000;
  const remaining = Math.max(0, city.nextNightAt - now);
  const progress = Math.min(1, Math.max(0, 1 - remaining / total));
  const live = city.shelters.filter((s) => !s.finished && !s.waiting);
  const late = remaining < 30_000;
  return (
    <div className={`day-clock ${late ? 'is-late' : ''} ${ready ? 'is-ready' : ''}`} role="status" aria-live="off">
      <div className="day-clock-row">
        <strong className="day-clock-time mono">{gameClock(progress)}</strong>
        <span>
          {ready ? 'Emirler verildi, gece çöküyor…' : <>Gece 21:00'de · <b>{left(remaining)}</b> kaldı</>}
        </span>
        <span className="muted small">
          {city.cityName} · Tur {city.turn}
          {city.season ? `/${city.season.lastTurn}` : ''} · {live.length} sığınak
        </span>
        <span className="day-clock-speed" role="group" aria-label="Gün uzunluğu">
          {DAY_SPEEDS.map((s) => (
            <button
              key={s.seconds}
              type="button"
              className={`small ${speed === s.seconds ? 'is-on' : ''}`}
              onClick={() => onSpeed(s.seconds)}
              title={`Bir gün ${s.hint} sürer`}
            >
              {s.label}
            </button>
          ))}
          {onOpenLobby && (
            <button type="button" className="small" onClick={onOpenLobby} title="Çok oyunculu şehir lobisi ve maç ayarları">
              ⚙ Lobi
            </button>
          )}
        </span>
        {ready && (
          <button type="button" className="small" onClick={onCancelReady}>
            Emirleri değiştir
          </button>
        )}
      </div>
      <div className="day-clock-track" aria-hidden="true">
        <span className="day-clock-fill" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
