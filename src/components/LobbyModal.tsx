/**
 * Çok Oyunculu Şehir Lobisi ve Maç Kurulum Ekranı:
 * - Çağrı adı (Sığınak adı) düzenleme
 * - Şehir adı, Tur süresi (2 dk / 4 dk / 8 dk / 15 dk), Sezon uzunluğu (35 / 50 / 70 tur) ve Bot sığınak sayısı (2–7)
 * - Şehirdeki tüm aktif oyuncu/bot sığınaklarının doktrini, bölge hakimiyeti, savunma puanı ve "Hazır" durumu
 * - Davet bağlantısı kopyalama ve Yeni Maç / Sezon Sıfırlama
 */
import { DOCTRINES, type MultiplayerCityState } from '@kusatma/rules';
import { useState } from 'react';

export interface LobbyConfigPayload {
  cityName?: string;
  turnSeconds?: number;
  seasonTurns?: number;
  botCount?: number;
}

export function LobbyModal({
  city,
  playerId,
  playerName,
  onRename,
  isLocal,
  onSaveConfig,
  onRestartMatch,
  onClose,
}: {
  city: MultiplayerCityState | null;
  playerId: string;
  playerName: string;
  onRename: (name: string) => void;
  isLocal: boolean;
  onSaveConfig: (cfg: LobbyConfigPayload) => void;
  onRestartMatch: () => void;
  onClose: () => void;
}) {
  const currentBots = (city?.shelters ?? []).filter((s) => s.bot).length;
  const [callsign, setCallsign] = useState(playerName);
  const [cityName, setCityName] = useState(city?.cityName ?? 'Kuşatma Altındaki Şehir');
  const [turnSeconds, setTurnSeconds] = useState(city?.turnSeconds ?? 240);
  const [seasonTurns, setSeasonTurns] = useState(city?.season?.lastTurn ?? 50);
  const [botCount, setBotCount] = useState(currentBots || 5);
  const [copied, setCopied] = useState(false);

  const handleApply = () => {
    if (callsign.trim() && callsign.trim() !== playerName) {
      onRename(callsign.trim());
    }
    // Canlı sunucuda şehir ayarlarını yalnız yönetici değiştirir; oyuncu yalnız kendi adını değiştirir.
    if (isLocal) {
      onSaveConfig({
        cityName: cityName.trim() || 'Kuşatma Altındaki Şehir',
        turnSeconds,
        seasonTurns,
        botCount,
      });
    }
    onClose();
  };

  const handleCopyInvite = () => {
    try {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const shelters = city?.shelters ?? [];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="lobby-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Çok Oyunculu Şehir Lobisi ve Maç Kurulumu"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmd-section-head" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="cmd-h" style={{ marginBottom: 4 }}>
              Çok Oyunculu Şehir Lobisi ve Maç Kurulumu
            </h2>
            <p className="muted small" style={{ margin: 0 }}>
              {isLocal
                ? 'Ortak şehir saati ve stratejik bot sığınaklarıyla çalışan yerel/hibrit çok oyunculu maç.'
                : 'Canlı sunucuda eşzamanlı tur saatiyle çalışan çok oyunculu strateji maçı.'}
            </p>
          </div>
          <button type="button" className="small" onClick={onClose} aria-label="Kapat">
            ✕
          </button>
        </div>

        <div className="lobby-grid">
          <label className="cmd-field">
            <span>Sığınak Çağrı Adın</span>
            <input
              type="text"
              value={callsign}
              maxLength={24}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="Sığınak_74"
            />
          </label>

          <label className="cmd-field">
            <span>Şehir / Operasyon Adı</span>
            <input
              type="text"
              value={cityName}
              maxLength={36}
              onChange={(e) => setCityName(e.target.value)}
              disabled={!isLocal}
              placeholder="Kuşatma Altındaki Şehir"
            />
          </label>

          <label className="cmd-field">
            <span>Tur Süresi (Canlı Saat)</span>
            <select disabled={!isLocal} value={turnSeconds} onChange={(e) => setTurnSeconds(Number(e.target.value))}>
              <option value={120}>Hızlı (2 dakika / tur)</option>
              <option value={240}>Normal (4 dakika / tur)</option>
              <option value={480}>Taktiksel (8 dakika / tur)</option>
              <option value={900}>Uzun Strateji (15 dakika / tur)</option>
            </select>
          </label>

          <label className="cmd-field">
            <span>Sezon Uzunluğu</span>
            <select disabled={!isLocal} value={seasonTurns} onChange={(e) => setSeasonTurns(Number(e.target.value))}>
              <option value={35}>Kısa Sezon (35 Tur)</option>
              <option value={50}>Standart Sezon (50 Tur)</option>
              <option value={70}>Uzun Kuşatma (70 Tur)</option>
            </select>
          </label>

          {isLocal && (
            <label className="cmd-field">
              <span>Rakip / Müttefik Bot Sığınak Sayısı</span>
              <select value={botCount} onChange={(e) => setBotCount(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} Bot Sığınak (Toplam {n + 1} Sığınak)
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {!isLocal && (
          <p className="muted small" style={{ margin: 0 }}>
            Şehir adı, tur süresi ve sezon uzunluğu herkesi etkilediği için yalnız sunucu yöneticisi değiştirebilir.
          </p>
        )}

        <div>
          <div className="cmd-section-head" style={{ marginBottom: 6 }}>
            <strong className="small">
              Şehirdeki Sığınaklar ({shelters.length}) · Sezon {city?.season?.number ?? 1} · Tur {city?.turn ?? 1}/
              {city?.season?.lastTurn ?? seasonTurns}
            </strong>
            <button type="button" className="small" onClick={handleCopyInvite}>
              {copied ? '✓ Bağlantı Kopyalandı' : '🔗 Lobi Bağlantısını Kopyala'}
            </button>
          </div>

          <div className="lobby-shelters">
            {shelters.map((s) => {
              const doc = s.doctrine ? DOCTRINES[s.doctrine] : null;
              const isMe = s.playerId === playerId;
              return (
                <div key={s.playerId} className="lobby-shelter-row">
                  <div>
                    <strong>
                      {s.playerName} {isMe ? '(Sen)' : ''}
                    </strong>{' '}
                    <span className="muted small">
                      · {s.bot ? '🤖 Stratejik Bot' : s.online ? '🟢 Çevrimiçi' : '⚪ Çevrimdışı'}
                      {doc ? ` · ${doc.icon} ${doc.name} Sv.${s.doctrineLevel ?? 1}` : ''}
                      {(s.controlledDistricts ?? 0) > 0 ? ` · 🏙 ${s.controlledDistricts} Mahalle` : ''}
                    </span>
                  </div>
                  <div className="mono small">
                    Savunma {s.defenseScore?.toFixed(1) ?? '0.0'} ·{' '}
                    <span style={{ color: s.readyForNextTurn ? 'var(--good)' : 'var(--muted)' }}>
                      {s.finished ? 'Elendi' : s.readyForNextTurn ? '✓ Hazır' : 'Planlıyor…'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="cmd-section-head" style={{ marginBottom: 0, marginTop: 4 }}>
          {isLocal ? (
            <button
              type="button"
              className="small"
              onClick={() => {
                onClose();
                onRestartMatch();
              }}
            >
              ↻ Yeni Maç / Sezonu Sıfırla
            </button>
          ) : (
            <span />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="small" onClick={onClose}>
              Vazgeç
            </button>
            <button type="button" className="cmd-upgrade-btn small" onClick={handleApply}>
              {isLocal ? '✓ Lobi Ayarlarını Uygula' : '✓ Adımı Kaydet'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
