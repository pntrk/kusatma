import {
  ARCHETYPES,
  TRAITS,
  WEATHER_ICONS,
  activeCharacters,
  activeWinterWave,
  computeCausalChains,
  count,
  difficultyProfile,
  formatTemp,
  getSeasonPhase,
  heatStock,
  maxCharacters,
  outdoorTemp,
  roomClimate,
  simulateNightDefense,
  snowDepth,
  strategicResourceRates,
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
import { GoalsCard } from './GoalsCard';
import { ReportView } from './ReportList';
import { Chip } from './ui';
import { fakeCharForFigure } from '../figureChar';
import { DoorScene } from './DoorScene';

const SCREEN_MAP = {
  morning: 'command',
  shelter: 'shelter',
  night: 'city',
} as const satisfies Record<'morning' | 'shelter' | 'night', Screen>;

/**
 * 1. Ekran: SABAH (Sadeleştirilmiş Kriz & Karar Masası)
 * - Günün özeti + tek satırlık kaynak/kış/baskın öngörüsü
 * - Kapıda bekleyen yeni gelen (varsa)
 * - Sol: Dikkat & Neden-Sonuç Zincirleri
 * - Sağ: Gece Raporu
 */
export function MorningTab({
  state,
  dispatch,
  onNavigate,
  onAutoPlan,
}: {
  state: GameState;
  dispatch: Dispatch;
  onNavigate: (screen: Screen) => void;
  onAutoPlan?: () => void;
  onEndTurn?: () => void;
  endTurnLabel?: string;
  endTurnDisabled?: boolean;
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
  const diff = difficultyProfile(state);
  const todayWeather = weatherOn(state, state.day);
  const tomorrowWeather = weatherOn(state, state.day + 1);
  const tomorrowTemp = outdoorTemp(state, state.day + 1);
  const outTemp = outdoorTemp(state, state.day);
  const room = roomClimate(state);
  const snowCm = snowDepth(state, state.day);
  const wave = activeWinterWave(state, state.day);
  const rates = strategicResourceRates(state);
  const defense = simulateNightDefense(state);

  const waterTotal = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');
  const fuel = heatStock(state.inventory);
  const fuelDays = room.need > 0 ? Math.floor(fuel / room.need) : 99;

  return (
    <div className="morning-screen" data-testid="morning-screen">
      {story.node}

      {/* ÜST ÖZET & TEK SATIR STRATEJİK ÖNGÖRÜ */}
      <header className="morning-hero card">
        <div className="morning-hero-left">
          <span className="morning-eyebrow mono">
            {state.day}. SABAH · {phase.name.toUpperCase()} · {diff.label.toUpperCase()} · {WEATHER_ICONS[todayWeather]}{' '}
            {formatTemp(outTemp)}
          </span>
          <h2>
            {state.day === 1
              ? 'Kuşatmanın İlk Sabahı'
              : `${state.day - 1}. Gecenin Özeti`}
          </h2>
          <div className="morning-runway-line small tabular-nums">
            <span>
              Bodrum: <strong className={room.band === 'freezing' || room.band === 'veryCold' ? 'bad-text' : ''}>{formatTemp(room.temp)}</strong>
            </span>
            <span className="tb-sep">·</span>
            <span>
              Yarın: <strong>{WEATHER_ICONS[tomorrowWeather]} {formatTemp(tomorrowTemp)}</strong>
            </span>
            <span className="tb-sep">·</span>
            <span>
              Yiyecek: <strong className={rates.foodDaysRemaining <= 2 ? 'warn-text' : ''}>{rates.foodDaysRemaining >= 99 ? '∞' : `${rates.foodDaysRemaining} gün`}</strong>
            </span>
            <span className="tb-sep">·</span>
            <span>
              Su: <strong className={waterTotal <= active.length ? 'warn-text' : ''}>{waterTotal}</strong>
            </span>
            <span className="tb-sep">·</span>
            <span>
              Yakıt: <strong className={fuelDays <= 2 && room.need > 0 ? 'warn-text' : ''}>{fuelDays >= 99 ? `${fuel} birim` : `${fuelDays} gece`}</strong>
            </span>
            <span className="tb-sep">·</span>
            <span>
              Baskın: <strong className={defense.raidChancePct >= 35 ? 'bad-text' : ''}>%{defense.raidChancePct}</strong>
            </span>
            {snowCm > 0 && (
              <>
                <span className="tb-sep">·</span>
                <span>Kar: <strong>{snowCm} cm</strong></span>
              </>
            )}
            {wave && (
              <>
                <span className="tb-sep">·</span>
                <span className="bad-text"><strong>{wave.title}</strong></span>
              </>
            )}
          </div>
        </div>

        <div className="morning-hero-actions">
          {onAutoPlan && !state.gameOver && (
            <button
              type="button"
              className="small"
              onClick={onAutoPlan}
              title="Gündüz işleri, nöbet ve güvenli keşif için önerilen planı uygula"
            >
              Önerilen Plan
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => onNavigate('shelter')}
          >
            2. Sığınak →
          </button>
        </div>
      </header>

      {/* KAPIDA YENİ GELEN VARSA SABAH KARARI */}
      {newcomer && (
        <DoorScene
          key={newcomer.name}
          character={fakeCharForFigure(newcomer.archetype, newcomer.name, 'none', 80)}
          label={`${newcomer.name} kapıda sığınma istiyor`}
        />
      )}
      {newcomer && (
        <section className="card newcomer-card compact" aria-label="Kapıdaki yeni gelen">
          <div className="newcomer-portrait">
            <img src={ARCHETYPE_PORTRAITS[newcomer.archetype]} alt={newcomer.name} />
          </div>
          <div className="newcomer-body">
            <div className="newcomer-eyebrow">KAPI ÇALINDI</div>
            <h3>
              {newcomer.name}, {newcomer.age} · {ARCHETYPES[newcomer.archetype].name}
            </h3>
            <div className="chips">
              <Chip tone="good">Güç: {ARCHETYPES[newcomer.archetype].basePower}/10</Chip>
              <Chip tone="warn">Çanta: {ARCHETYPES[newcomer.archetype].baseBackpackSlots}</Chip>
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
                Hikâyesi
              </button>
              <button className="primary" disabled={roomFull} onClick={() => dispatch({ type: 'acceptNewcomer' })}>
                Kabul et
              </button>
              <button onClick={() => dispatch({ type: 'rejectNewcomer' })}>Kapıyı kapat</button>
              {roomFull && (
                <span className="warning">
                  Sığınak dolu ({active.length}/{maxCharacters(state.xp)}).
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {!state.gameOver && <GoalsCard state={state} dispatch={dispatch} onNavigate={onNavigate} />}

      <div className="morning-grid">
        {/* SOL SÜTUN: DİKKAT & NEDEN-SONUÇ KARTLARI */}
        <section className="morning-attention-col" aria-label="Dikkat ve neden-sonuç zincirleri">
          <div className="morning-section-head">
            <h3>Kritik Uyarılar &amp; Nedenler</h3>
            <span className="small muted">
              {chains.length > 0 ? `${chains.length} aktif sorun` : 'Denge yerinde'}
            </span>
          </div>

          {chains.length > 0 ? (
            <div className="morning-chains-list">
              {chains.map((ch) => (
                <article key={ch.id} className={`morning-chain-card card tone-${ch.tone}`}>
                  <div className="morning-chain-top">
                    <div className="morning-chain-title">
                      <span className={`morning-tone-label tone-${ch.tone}`}>
                        {ch.tone === 'bad' ? 'Kritik' : ch.tone === 'warn' ? 'Uyarı' : 'Bilgi'}
                      </span>
                      <strong>{ch.headline}</strong>
                    </div>
                    <WhyChainBadge chain={ch} onNavigate={onNavigate} />
                  </div>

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
                    <span className="small muted">{ch.remedy}</span>
                    {ch.targetScreen && (
                      <button
                        type="button"
                        className="small"
                        onClick={() => onNavigate(SCREEN_MAP[ch.targetScreen!])}
                      >
                        {ch.targetScreen === 'shelter' ? 'Sığınak →' : 'Gece →'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card morning-calm-card">
              <strong>Acil Kriz Yok</strong>
              <p className="small muted no-margin">
                Isı, erzak ve sağlık dengede. Kış ilerlemeden yakıt, konserve ve antibiyotik stoğunu güçlendir.
              </p>
            </div>
          )}
        </section>

        {/* SAĞ SÜTUN: GECE RAPORU ÖZETİ */}
        <section className="morning-report-col" aria-label="Gece raporu">
          <div className="morning-section-head">
            <h3>{latest?.day === 0 ? 'Başlangıç Kaydı' : `${latest?.day}. Gece Raporu`}</h3>
            {olderReports.length > 0 && (
              <button type="button" className="small" onClick={() => setShowHistory((v) => !v)}>
                {showHistory ? 'Gizle' : `Önceki (${olderReports.length})`}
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
              <div key={rep.day} className="card morning-report-card older" style={{ marginTop: '0.65rem' }}>
                <h4 style={{ margin: '0 0 0.45rem 0' }}>{rep.day === 0 ? 'Başlangıç' : `${rep.day}. Gece`}</h4>
                <ReportView report={rep} compact />
              </div>
            ))}
        </section>
      </div>
    </div>
  );
}
