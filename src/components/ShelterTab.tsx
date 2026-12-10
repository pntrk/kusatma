import { useStory } from './CharacterStory';
import { CHARACTER_STORIES } from '../stories';
import {
  ARCHETYPES,
  LOCATIONS,
  TRAITS,
  activeCharacters,
  count,
  dailyPowerBalance,
  formatTemp,
  maxCharacters,
  roomClimate,
  simulateNightDefense,
  type CityEvent,
  type GameState,
} from '@kusatma/rules';
import { ClimatePanel } from './ClimatePanel';
import { KitchenWaterPanel } from './KitchenWaterPanel';
import { PowerPanel } from './PowerPanel';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch } from '../store';
import { CrewBoard } from './CrewBoard';
import { ChoresPanel } from './ChoresPanel';
import { DefensePanel } from './RaidPanels';
import { ReportView } from './ReportList';
import { Shelter3DScene } from './Shelter3DScene';
import { Chip } from './ui';

type ShelterDeckTab = 'crew' | 'kitchen' | 'defense' | 'power' | 'intel';

/** Telsizde önceden duyulan olay için ne yapılabileceği (kısa). */
const UPCOMING_HINTS: Record<CityEvent['kind'], string> = {
  convoy: 'Yardım sandıkları atılacak: o gece oraya keşifçi gönder.',
  gridSpark: 'Şebeke birkaç saat gelecek: aküler dolar, elektriği şimdiden idare etmen gerekmez.',
  epidemic: 'Salgın bekleniyor: antibiyotik ve temiz su ayır, keşfi azalt.',
  waterTaint: 'Kuyular kirlenecek: şimdiden temiz su biriktir, filtreyi çalıştır.',
  sniperCurfew: 'Bulvarlarda keskin nişancı: o gecelerde keşfi azalt ya da temkinli git.',
  shelling: 'Topçu ateşi bekleniyor: o gece keşfe çıkma; avludaki düzenekler isabet alabilir.',
};

export function ShelterTab({
  state,
  dispatch,
  onOpenWorkshop,
  onOpenMap,
  onOpenRaids,
  onAutoPlan,
  previous,
}: {
  state: GameState;
  previous?: GameState | null;
  dispatch: Dispatch;
  onAutoPlan?: () => void;
  onOpenWorkshop: () => void;
  onOpenMap: () => void;
  onOpenRaids?: () => void;
}) {
  const active = activeCharacters(state);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [openRequest, setOpenRequest] = useState<{ id: string; at: number } | null>(null);
  const [deckTab, setDeckTab] = useState<ShelterDeckTab>('crew');
  const gone = state.characters.filter((c) => c.status !== 'active');
  const latest = state.reports[0];
  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const story = useStory();
  const defense = simulateNightDefense(state);
  const room = roomClimate(state);
  const power = dailyPowerBalance(state);
  const activeBonds = (state.relationships ?? []).filter((rel) => {
    const a = state.characters.find((x) => x.id === rel.charA);
    const b = state.characters.find((x) => x.id === rel.charB);
    return a?.status === 'active' && b?.status === 'active';
  });
  const hungryOrThirstyCount = active.filter((c) => c.hunger >= 50 || c.thirst >= 50).length;
  const totalFood =
    count(state.inventory, 'meal') +
    count(state.inventory, 'canned') +
    count(state.inventory, 'vegetables') +
    count(state.inventory, 'rawFood');
  const totalCleanWater = count(state.inventory, 'cleanWater') + count(state.inventory, 'dirtyWater');

  const heardUpcoming = (state.upcomingEvents ?? []).filter((u) => u.heard && u.startDay > state.day);

  return (
    <div className="strategy-hud-screen">
      {story.node}

      {/* Kompakt Şehir Olayları Şeridi */}
      {(state.cityEvents.length > 0 || heardUpcoming.length > 0) && (
        <div className="city-events-strip compact">
          {heardUpcoming.map((u) => (
            <div key={u.event.id} className={`city-event-pill upcoming kind-${u.event.kind}`}>
              <span className="event-tag">Telsiz · {u.startDay - state.day <= 1 ? 'yarın' : `${u.startDay - state.day} gün sonra`}</span>
              <strong>{u.event.title}</strong>
              <span className="muted small event-desc">{UPCOMING_HINTS[u.event.kind]}</span>
              {u.event.targetLocation && (
                <button type="button" className="small primary" onClick={onOpenMap}>
                  {LOCATIONS[u.event.targetLocation].name} →
                </button>
              )}
            </div>
          ))}
          {state.cityEvents.map((ev) => (
            <div key={ev.id} className={`city-event-pill kind-${ev.kind}`}>
              <span className="event-tag">Şehir Olayı · {ev.daysRemaining}g</span>
              <strong>{ev.title}</strong>
              <span className="muted small event-desc">{ev.description}</span>
              {ev.targetLocation && (
                <button type="button" className="small primary" onClick={onOpenMap}>
                  {LOCATIONS[ev.targetLocation].name} →
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Merkezde 2D El Çizimi Sığınak Kesit Sahnesi */}
      <Shelter3DScene
        state={state}
        previous={previous}
        dispatch={dispatch}
        selectedCharId={selectedCharId}
        onSelectChar={(id) => setSelectedCharId(id)}
        onOpenChar={(id) => {
          setSelectedCharId(id);
          setDeckTab('crew');
          setOpenRequest({ id, at: Date.now() });
        }}
        onOpenWorkshop={onOpenWorkshop}
        onOpenMap={onOpenMap}
        onOpenPower={() => setDeckTab('power')}
      />

      {/* Altta Sekmeli Kompakt Strateji Komuta Çekmecesi */}
      <section className="strategy-command-deck" aria-label="Sığınak komuta paneli">
        <div className="deck-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'crew'}
            className={`deck-tab ${deckTab === 'crew' ? 'on' : ''}`}
            onClick={() => setDeckTab('crew')}
          >
            <span>Ekip &amp; Emirler</span>
            <em className="deck-badge">{active.length} kişi</em>
            {newcomer && <em className="deck-badge alert">Kapıda biri var!</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'kitchen'}
            className={`deck-tab ${deckTab === 'kitchen' ? 'on' : ''}`}
            onClick={() => setDeckTab('kitchen')}
          >
            <span>Mutfak &amp; Su</span>
            <em className={`deck-badge ${hungryOrThirstyCount > 0 ? 'alert' : ''}`}>
              {hungryOrThirstyCount > 0
                ? `${hungryOrThirstyCount} aç/susuz`
                : `🍲 ${totalFood} · 💧 ${totalCleanWater}`}
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'defense'}
            className={`deck-tab ${deckTab === 'defense' ? 'on' : ''}`}
            onClick={() => setDeckTab('defense')}
          >
            <span>Savunma &amp; Uyku</span>
            <em className={`deck-badge ${defense.repelSuccessPct < 50 ? 'warn' : ''}`}>
              {defense.guardCount} nöbet · %{defense.repelSuccessPct}
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'power'}
            className={`deck-tab ${deckTab === 'power' ? 'on' : ''}`}
            onClick={() => setDeckTab('power')}
          >
            <span>Isı &amp; Elektrik</span>
            <em
              className={`deck-badge ${
                state.powerStorage <= 0 || room.band === 'freezing' || room.band === 'veryCold'
                  ? 'alert'
                  : power.net < 0 || room.band === 'cold'
                    ? 'warn'
                    : ''
              }`}
            >
              {formatTemp(room.temp)} · ⚡ {state.powerStorage} Ah
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'intel'}
            className={`deck-tab ${deckTab === 'intel' ? 'on' : ''}`}
            onClick={() => setDeckTab('intel')}
          >
            <span>Rapor &amp; İlişkiler</span>
            {latest && <em className="deck-badge">{latest.entries.length} kayıt</em>}
          </button>
        </div>

        <div className="deck-panel">
          {deckTab === 'crew' && (
            <div className="deck-stack">
              {newcomer && (
                <section className="card newcomer-card compact">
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
                      <Chip tone="warn">Çanta Kapasitesi: {ARCHETYPES[newcomer.archetype].baseBackpackSlots} Slot</Chip>
                      <Chip tone="good">{ARCHETYPES[newcomer.archetype].strength}</Chip>
                      {ARCHETYPES[newcomer.archetype].weakness !== '—' && (
                        <Chip tone="neutral">{ARCHETYPES[newcomer.archetype].weakness}</Chip>
                      )}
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
                        <span aria-hidden="true">✎</span> Hikâyesini dinle
                      </button>
                      <button className="primary" disabled={roomFull} onClick={() => dispatch({ type: 'acceptNewcomer' })}>
                        Sığınağa kabul et
                      </button>
                      <button onClick={() => dispatch({ type: 'rejectNewcomer' })}>Kapıyı kapat</button>
                      {roomFull ? (
                        <span className="warning">
                          Sığınakta boş yer yok ({active.length}/{maxCharacters(state.xp)}).
                        </span>
                      ) : (
                        <span className="muted small">Kapıyı kapatmak empatik karakterlerin moralini sarsabilir.</span>
                      )}
                    </div>
                  </div>
                </section>
              )}

              <CrewBoard
                state={state}
                dispatch={dispatch}
                selectedCharId={selectedCharId}
                onSelectChar={setSelectedCharId}
                openRequest={openRequest}
                onPickTarget={onOpenMap}
                onOpenRaids={onOpenRaids}
                onAutoPlan={onAutoPlan}
              />
              <ChoresPanel state={state} dispatch={dispatch} />
            </div>
          )}

          {deckTab === 'kitchen' && <KitchenWaterPanel state={state} dispatch={dispatch} />}

          {deckTab === 'defense' && <DefensePanel state={state} dispatch={dispatch} />}

          {deckTab === 'power' && (
            <div className="deck-stack">
              <ClimatePanel state={state} dispatch={dispatch} />
              <PowerPanel state={state} dispatch={dispatch} />
            </div>
          )}

          {deckTab === 'intel' && (
            <div className="deck-intel-grid">
              {latest && (
                <div className="card intel-card">
                  <div className="intel-card-head">
                    <h3>{latest.day === 0 ? 'Başlangıç Raporu' : `${latest.day}. Gece Raporu`}</h3>
                    <span className="muted small">{latest.entries.length} olay</span>
                  </div>
                  <ReportView report={latest} compact />
                </div>
              )}

              <div className="intel-side-stack">
                {activeBonds.length > 0 && (
                  <section className="bonds card">
                    <h3>Ekip İlişkileri</h3>
                    <ul>
                      {activeBonds.map((rel) => {
                        const charA = state.characters.find((x) => x.id === rel.charA);
                        const charB = state.characters.find((x) => x.id === rel.charB);
                        if (!charA || !charB) return null;
                        const label =
                          rel.status === 'bonded'
                            ? 'Güçlü bağ'
                            : rel.status === 'neutral'
                              ? 'Dengeli'
                              : rel.status === 'tense'
                                ? 'Gergin'
                                : 'Çatışmalı';
                        return (
                          <li key={rel.pairKey} className={`bond ${rel.status}`} title={rel.lastDialogue}>
                            <span className="bond-faces">
                              <img src={ARCHETYPE_PORTRAITS[charA.archetype]} alt="" />
                              <img src={ARCHETYPE_PORTRAITS[charB.archetype]} alt="" />
                            </span>
                            <span className="bond-names">
                              {charA.name.split(' ')[0]} &amp; {charB.name.split(' ')[0]}
                            </span>
                            <span className="bond-state">
                              {label} {rel.affinity >= 0 ? `+${rel.affinity}` : rel.affinity}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {gone.length > 0 && (
                  <section className="card">
                    <h3>Kaybettiklerimiz</h3>
                    <div className="memorial-grid">
                      {gone.map((c) => (
                        <div key={c.id} className="card memorial-card">
                          <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                          <div>
                            <strong>{c.name}</strong>
                            <div className="muted small">
                              {ARCHETYPES[c.archetype].name} · {c.status === 'dead' ? 'Hayatını kaybetti' : 'Sığınağı terk etti'} (
                              {c.endedDay}. gün)
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
