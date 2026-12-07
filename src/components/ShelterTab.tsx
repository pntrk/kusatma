import { useStory } from './CharacterStory';
import { CHARACTER_STORIES } from '../stories';
import {
  firstName,
  ARCHETYPES,
  LOCATIONS,
  TRAITS,
  activeCharacters,
  maxCharacters,
  outdoorTemp,
  snowDepth,
  type GameState,
} from '@kusatma/rules';
import { ClimatePanel } from './ClimatePanel';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch } from '../store';
import { CrewBoard } from './CrewBoard';
import { DefensePanel } from './RaidPanels';
import { ReportView } from './ReportList';
import { Shelter3DScene } from './Shelter3DScene';
import { Chip, Section } from './ui';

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
  const gone = state.characters.filter((c) => c.status !== 'active');
  const latest = state.reports[0];
  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const story = useStory();
  return (
    <div className="stack">
      {story.node}
      {/* Active City Events Banner */}
      {state.cityEvents && state.cityEvents.length > 0 && (
        <div className="city-events-strip">
          {state.cityEvents.map((ev) => (
            <div key={ev.id} className={`card city-event-banner kind-${ev.kind}`}>
              <div>
                <span className="small muted">Şehir olayı · {ev.daysRemaining} gün kaldı</span>
                <h4>{ev.title}</h4>
                <p className="muted small">{ev.description}</p>
              </div>
              {ev.targetLocation && (
                <button type="button" className="small primary" onClick={onOpenMap}>
                  {LOCATIONS[ev.targetLocation].name} →
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Interactive 2D Hand-Drawn Cutaway Shelter Scene */}
      <Shelter3DScene
        state={state}
        previous={previous}
        dispatch={dispatch}
        selectedCharId={selectedCharId}
        onSelectChar={(id) => setSelectedCharId(id)}
        onOpenChar={(id) => {
          setSelectedCharId(id);
          setOpenRequest({ id, at: Date.now() });
        }}
        onOpenWorkshop={onOpenWorkshop}
        onOpenMap={onOpenMap}
      />

      {(outdoorTemp(state, state.day) <= 6 || snowDepth(state, state.day - 1) > 0 || (state.structures.heater ?? 0) > 0) && (
        <ClimatePanel state={state} dispatch={dispatch} />
      )}

      {newcomer && (
        <section className="card newcomer-card">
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
            <button type="button" className="small story-open" onClick={() => story.open(newcomer)}>
              <span aria-hidden="true">✎</span> Hikâyesini dinle
            </button>
            <div className="row">
              <button className="primary" disabled={roomFull} onClick={() => dispatch({ type: 'acceptNewcomer' })}>
                Sığınağa kabul et
              </button>
              <button onClick={() => dispatch({ type: 'rejectNewcomer' })}>Kapıyı kapat</button>
              {roomFull ? (
                <span className="warning">
                  Sığınakta boş yer yok ({active.length}/{maxCharacters(state.xp)}). Seviye atlayınca yeni yer açılır.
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
        openRequest={openRequest}
        onPickTarget={onOpenMap}
        onOpenRaids={onOpenRaids}
        onAutoPlan={onAutoPlan}
      />

      <DefensePanel state={state} dispatch={dispatch} />

      {latest && (
        <details className="lastnight" open={latest.day > 0}>
          <summary>
            {latest.day === 0 ? 'Başlangıç' : `${latest.day}. gece olanlar`} <span className="muted">({latest.entries.length})</span>
          </summary>
          <ReportView report={latest} compact />
        </details>
      )}

      {state.relationships && state.relationships.length > 0 && (
        <section className="bonds">
          <h3>İlişkiler</h3>
          <ul>
            {state.relationships.map((rel) => {
              const charA = state.characters.find((x) => x.id === rel.charA);
              const charB = state.characters.find((x) => x.id === rel.charB);
              if (!charA || !charB || charA.status !== 'active' || charB.status !== 'active') return null;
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
                    {firstName(charA.name)} & {firstName(charB.name)}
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
        <Section title="Kaybettiklerimiz">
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
        </Section>
      )}
    </div>
  );
}
