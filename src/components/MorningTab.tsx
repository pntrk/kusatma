import {
  ARCHETYPES,
  TRAITS,
  WEATHER_ICONS,
  WEATHER_LABELS,
  activeCharacters,
  characterFatigueStatus,
  characterHealthStatus,
  characterMoraleStatus,
  characterProvisionsStatus,
  computeCausalChains,
  formatTemp,
  getSeasonPhase,
  maxCharacters,
  outdoorTemp,
  roomClimate,
  snowDepth,
  weatherOn,
  type GameState,
} from '@kusatma/rules';
import { useState } from 'react';
import type { Screen } from '../alerts';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch } from '../store';
import { CHARACTER_STORIES } from '../stories';
import { useStory } from './CharacterStory';
import { WhyChainBadge } from './ForecastStrip';
import { ReportView } from './ReportList';
import { Chip } from './ui';

const SCREEN_MAP = {
  morning: 'command',
  shelter: 'shelter',
  night: 'city',
} as const satisfies Record<'morning' | 'shelter' | 'night', Screen>;

/**
 * 1. Ekran: SABAH
 * - Gece ne oldu? (3D sonuç sinematiği tekrar oynatma + kısa sabah raporu)
 * - "Dikkat & Neden?" kartları: her kötü sonucun neden-sonuç zinciri ("Mehmet hasta ← ev 4°C ← soba yok")
 * - Kapıda bekleyen yeni gelen (varsa kabul/ret)
 * - Ekibin sabah 4-seviyeli durumu (Erzak, Sağlık, Yorgunluk, Moral)
 */
export function MorningTab({
  state,
  dispatch,
  onNavigate,
  onPlayCinematic,
}: {
  state: GameState;
  dispatch: Dispatch;
  onNavigate: (screen: Screen) => void;
  onPlayCinematic: () => void;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const story = useStory();
  const active = activeCharacters(state);
  const latest = state.reports[0];
  const olderReports = state.reports.slice(1, 6);
  const chains = computeCausalChains(state);
  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);

  const phase = getSeasonPhase(state, state.day);
  const todayWeather = weatherOn(state, state.day);
  const outTemp = outdoorTemp(state, state.day);
  const room = roomClimate(state);
  const snowCm = snowDepth(state, state.day);

  return (
    <div className="morning-screen" data-testid="morning-screen">
      {story.node}

      {/* ÜST BAŞLIK: Günün Özeti, 3D Sinematik Oynatıcı ve Sığınak Planlamasına Geçiş */}
      <header className="morning-hero card">
        <div className="morning-hero-left">
          <span className="morning-eyebrow">
            {state.day}. SABAH · {phase.name.toUpperCase()} · {WEATHER_ICONS[todayWeather]} {WEATHER_LABELS[todayWeather]} (
            {formatTemp(outTemp)})
          </span>
          <h2>
            {state.day === 1
              ? 'Kuşatmanın İlk Sabahı — Sığınakta Hazırlık'
              : `${state.day - 1}. Gecenin Ardından Sabah Raporu`}
          </h2>
          <p className="muted small no-margin">
            Bodrum sıcaklığı <strong className="tabular-nums">{formatTemp(room.temp)}</strong>
            {snowCm > 0 ? ` · Dışarıda ${snowCm} cm kar örtüsü var.` : ' · Yollar açık.'} Gece yaşananların neden-sonuç
            zincirini incele, ardından sığınakta gündüz işlerini ve kış hazırlığını planla.
          </p>
        </div>

        <div className="morning-hero-actions">
          <button
            type="button"
            className="morning-cinema-btn"
            onClick={onPlayCinematic}
            title="Gece yaşananların 5–10 saniyelik 3D/karakalem sonuç sinematiğini oynat (Space ile geçilebilir)"
          >
            <span aria-hidden="true">▶</span>
            <span>Gece Sinematiğini İzle</span>
          </button>
          <button
            type="button"
            className="primary morning-next-btn"
            onClick={() => onNavigate('shelter')}
          >
            <span>2. Sığınak Planlamasına Geç →</span>
          </button>
        </div>
      </header>

      {/* KAPIDA YENİ GELEN VARSA SABAH KARARI */}
      {newcomer && (
        <section className="card newcomer-card compact" aria-label="Kapıdaki yeni gelen">
          <div className="newcomer-portrait">
            <img src={ARCHETYPE_PORTRAITS[newcomer.archetype]} alt={newcomer.name} />
          </div>
          <div className="newcomer-body">
            <div className="newcomer-eyebrow">SABAH KARANLIĞINDA KAPI ÇALINDI</div>
            <h3>
              {newcomer.name}, {newcomer.age} yaşında · {ARCHETYPES[newcomer.archetype].name} (
              {ARCHETYPES[newcomer.archetype].gender})
            </h3>
            <div className="chips">
              <Chip tone="good">Temel Güç: {ARCHETYPES[newcomer.archetype].basePower} / 10</Chip>
              <Chip tone="warn">Çanta: {ARCHETYPES[newcomer.archetype].baseBackpackSlots} Slot</Chip>
              <Chip tone="good">{ARCHETYPES[newcomer.archetype].strength}</Chip>
              {newcomer.traits.map((t) => (
                <Chip
                  key={t}
                  tone={TRAITS[t].kind === 'positive' ? 'good' : TRAITS[t].kind === 'negative' ? 'bad' : 'warn'}
                  title={TRAITS[t].description}
                >
                  {TRAITS[t].name}
                </Chip>
              ))}
            </div>
            <blockquote className="backstory">“{CHARACTER_STORIES[newcomer.archetype].hook}”</blockquote>
            <div className="row">
              <button type="button" className="small story-open" onClick={() => story.open(newcomer)}>
                ✎ Hikâyesini dinle
              </button>
              <button className="primary" disabled={roomFull} onClick={() => dispatch({ type: 'acceptNewcomer' })}>
                Sığınağa kabul et
              </button>
              <button onClick={() => dispatch({ type: 'rejectNewcomer' })}>Kapıyı kapat</button>
              {roomFull && (
                <span className="warning">
                  Sığınakta boş yer yok ({active.length}/{maxCharacters(state.xp)}).
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      <div className="morning-grid">
        {/* SOL SÜTUN: DİKKAT & NEDEN-SONUÇ KARTLARI */}
        <section className="morning-attention-col" aria-label="Dikkat ve neden-sonuç zincirleri">
          <div className="morning-section-head">
            <h3>Dikkat &amp; Neden-Sonuç Zinciri</h3>
            <span className="small muted">Her uyarının kaynağı ve çözümü</span>
          </div>

          {chains.length > 0 ? (
            <div className="morning-chains-list">
              {chains.map((ch) => (
                <article key={ch.id} className={`morning-chain-card card tone-${ch.tone}`}>
                  <div className="morning-chain-top">
                    <div className="morning-chain-title">
                      <span className={`morning-tone-pill tone-${ch.tone}`}>
                        {ch.tone === 'bad' ? 'Kritik' : ch.tone === 'warn' ? 'Uyarı' : 'Bilgi'}
                      </span>
                      <strong>{ch.headline}</strong>
                    </div>
                    <WhyChainBadge chain={ch} onNavigate={onNavigate} />
                  </div>

                  {/* Doğrudan görünür Neden ← Sonuç adımları */}
                  <div className="morning-chain-inline" aria-label="Neden zinciri">
                    {ch.chain.map((step, idx) => (
                      <span key={idx} className="morning-chain-node">
                        {idx > 0 && (
                          <span className="morning-chain-arrow" aria-hidden="true">
                            ←
                          </span>
                        )}
                        <span>{step}</span>
                      </span>
                    ))}
                  </div>

                  <div className="morning-chain-footer">
                    <span className="small muted">
                      <strong>Çözüm:</strong> {ch.remedy}
                    </span>
                    {ch.targetScreen && (
                      <button
                        type="button"
                        className="small"
                        onClick={() => onNavigate(SCREEN_MAP[ch.targetScreen!])}
                      >
                        {ch.targetScreen === 'shelter' ? 'Sığınakta Çöz →' : 'Gece Haritasında Çöz →'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card morning-calm-card">
              <strong>Sığınakta Acil Bir Kriz Yok</strong>
              <p className="small muted no-margin">
                Isı, erzak, sağlık ve savunma dengede. Kış sertleşmeden önce yakıt ve konserve stoklarını artırmaya odaklanabilirsin.
              </p>
            </div>
          )}

          {/* EKİBİN 4 SEVİYELİ SABAH DURUMU */}
          <div className="morning-section-head" style={{ marginTop: '1rem' }}>
            <h3>Ekibin Sabah Durumu (4 Temel Gösterge)</h3>
            <span className="small muted">Erzak · Sağlık · Yorgunluk · Moral</span>
          </div>

          <div className="morning-crew-cards">
            {active.map((c) => {
              const prov = characterProvisionsStatus(c, state);
              const hlth = characterHealthStatus(c, state);
              const fatg = characterFatigueStatus(c);
              const morl = characterMoraleStatus(c, state);
              const charChain = chains.find((ch) => ch.id.endsWith(`_${c.id}`));

              return (
                <div key={c.id} className="morning-crew-row card">
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} className="morning-crew-avatar" />
                  <div className="morning-crew-main">
                    <div className="morning-crew-name-line">
                      <strong>{c.name}</strong>
                      <span className="small muted">{ARCHETYPES[c.archetype].name}</span>
                      {charChain && <WhyChainBadge chain={charChain} onNavigate={onNavigate} compact />}
                    </div>
                    <div className="morning-crew-tiers">
                      <span className={`tier-pill tier-${prov.tier}`} title={prov.detail}>
                        <b>Erzak:</b> {prov.label}
                      </span>
                      <span className={`tier-pill tier-${hlth.tier}`} title={hlth.detail}>
                        <b>Sağlık:</b> {hlth.label}
                      </span>
                      <span className={`tier-pill tier-${fatg.tier}`} title={fatg.detail}>
                        <b>Yorgunluk:</b> {fatg.label}
                      </span>
                      <span className={`tier-pill tier-${morl.tier}`} title={morl.detail}>
                        <b>Moral:</b> {morl.label}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SAĞ SÜTUN: GECE RAPORU ÖZETİ */}
        <section className="morning-report-col" aria-label="Gece raporu">
          <div className="morning-section-head">
            <h3>{latest?.day === 0 ? 'Başlangıç Kaydı' : `${latest?.day}. Gece Raporu`}</h3>
            {olderReports.length > 0 && (
              <button type="button" className="small" onClick={() => setShowHistory((v) => !v)}>
                {showHistory ? 'Eski Raporları Gizle' : `Önceki Günler (${olderReports.length})`}
              </button>
            )}
          </div>

          {latest && (
            <div className="card morning-report-card">
              <ReportView report={latest} />
            </div>
          )}

          {showHistory &&
            olderReports.map((rep) => (
              <div key={rep.day} className="card morning-report-card older" style={{ marginTop: '0.75rem' }}>
                <h4 style={{ margin: '0 0 0.5rem 0' }}>{rep.day === 0 ? 'Başlangıç' : `${rep.day}. Gece Raporu`}</h4>
                <ReportView report={rep} compact />
              </div>
            ))}
        </section>
      </div>
    </div>
  );
}
