import {
  ARCHETYPES,
  LOCATIONS,
  RAID_GRACE_DAYS,
  STRUCTURES,
  TRAITS,
  activeCharacters,
  allocateWeapons,
  count,
  dailyPowerBalance,
  homeDefense,
  isWinter,
  maxCharacters,
  simulateNightDefense,
  type GameState,
  type StructureId,
} from '@kusatma/rules';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS, STRUCTURE_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { CharacterCard } from './CharacterCard';
import { StatIcon } from './icons';
import { ReportView } from './ReportList';
import { Shelter3DScene } from './Shelter3DScene';
import { Chip, Section } from './ui';

export function ShelterTab({
  state,
  dispatch,
  onOpenWorkshop,
  onOpenMap,
}: {
  state: GameState;
  dispatch: Dispatch;
  onOpenWorkshop: () => void;
  onOpenMap: () => void;
}) {
  const active = activeCharacters(state);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(active[0]?.id ?? null);
  const gone = state.characters.filter((c) => c.status !== 'active');
  const latest = state.reports[0];
  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const winter = isWinter(state);

  const alloc = allocateWeapons(state);
  const defense = homeDefense(state, alloc);
  const defenseSim = simulateNightDefense(state);
  const scouts = active.filter((c) => c.id in alloc.scavengers);
  const nobodyHome = defense.guards.length + defense.sleepers.length === 0;
  const beds = state.structures.bed ?? 0;
  const hasHeater = (state.structures.heater ?? 0) > 0;
  const woodCount = count(state.inventory, 'wood');
  const winterWarm = !winter || (hasHeater && woodCount >= 2);
  const power = dailyPowerBalance(state);

  return (
    <div className="stack">
      {/* Active City Events Banner */}
      {state.cityEvents && state.cityEvents.length > 0 && (
        <div className="city-events-strip">
          {state.cityEvents.map((ev) => (
            <div key={ev.id} className={`card city-event-banner kind-${ev.kind}`}>
              <div>
                <span className="mono small muted">AKTİF ŞEHİR OLAYI ({ev.daysRemaining} GÜN KALDI)</span>
                <h4>{ev.title}</h4>
                <p className="muted small">{ev.description}</p>
              </div>
              {ev.targetLocation && (
                <button type="button" className="small primary" onClick={onOpenMap}>
                  {LOCATIONS[ev.targetLocation].name} Haritasına Git →
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Interactive 2D Hand-Drawn Cutaway Shelter Scene */}
      <Shelter3DScene
        state={state}
        selectedCharId={selectedCharId}
        onSelectChar={(id) => setSelectedCharId(id)}
        onOpenWorkshop={onOpenWorkshop}
        onOpenMap={onOpenMap}
      />

      {/* Tactical Night Raid & Shelter Defense Simulator */}
      <section className={`shelter-hero ${winter ? 'winter' : ''}`}>
        <div className="shelter-ops-bar">
          <div className="ops-block">
            <span className="ops-title">
              <StatIcon kind="defense" size={14} /> Gece Baskını &amp; Savunma Simülasyonu
            </span>
            <div className="ops-value">
              Savunma: <strong>{defenseSim.defenseScore}</strong> vs Tehdit:{' '}
              <strong>
                {defenseSim.threatMin}–{defenseSim.threatMax}
              </strong>{' '}
              · Püskürtme:{' '}
              <strong
                className={
                  defenseSim.repelSuccessPct >= 75
                    ? 'good-text'
                    : defenseSim.repelSuccessPct >= 50
                      ? 'warn-text'
                      : 'bad-text'
                }
              >
                %{defenseSim.repelSuccessPct}
              </strong>
            </div>
            <div className="muted small">
              {state.day <= RAID_GRACE_DAYS ? (
                `İlk ${RAID_GRACE_DAYS} gün yağmacı koruması aktif (${RAID_GRACE_DAYS - state.day + 1} gece kaldı).`
              ) : (
                <>
                  Baskın olasılığı <strong>%{defenseSim.raidChancePct}</strong> · {defense.guards.length} nöbetçi,{' '}
                  {defense.sleepers.length} uyuyan ({beds} yatak).
                  {defenseSim.floodlightOnline && <span className="good-text"> · Projektör Aktif (%-25 risk)</span>}
                  {nobodyHome && <strong className="bad-text"> · Sığınak bu gece tamamen boş!</strong>}
                </>
              )}
            </div>
          </div>

          <div className="ops-block">
            <span className="ops-title">
              <StatIcon kind="power" size={14} /> Elektrik, Ev Aletleri ve Keşif
            </span>
            <div className="ops-value">
              Batarya: <strong>{state.powerStorage} kWh</strong> ({power.net >= 0 ? `+${power.net}` : power.net}/gün) ·{' '}
              {winter ? (
                <span className={winterWarm ? 'good-text' : 'bad-text'}>
                  {winterWarm ? 'Soba Yanıyor' : 'Dondurucu Soğuk!'}
                </span>
              ) : (
                <span>Sonbahar ({state.winterStart - state.day} gün sonra kış)</span>
              )}
            </div>
            <div className="muted small">
              {scouts.length > 0 ? (
                scouts
                  .map((c) => {
                    const n = c.orders.night;
                    return n.kind === 'scavenge' ? `${c.name} → ${LOCATIONS[n.locationId].name}` : c.name;
                  })
                  .join(' · ')
              ) : (
                <span>Bu gece keşfe çıkan yok.</span>
              )}
            </div>
          </div>

          <div className="ops-structures">
            <div className="ops-structures-head">
              <span className="ops-title">Sığınak İstasyonları &amp; Ev Aletleri ({Object.keys(STRUCTURES).length})</span>
              <button type="button" className="text-btn" onClick={onOpenWorkshop}>
                Mühendislik &amp; Atölye →
              </button>
            </div>
            <div className="structure-pills">
              {(Object.keys(STRUCTURES) as StructureId[]).map((id) => {
                const n = state.structures[id] ?? 0;
                return (
                  <span
                    key={id}
                    className={`structure-pill ${n > 0 ? 'built' : 'missing'}`}
                    title={`${STRUCTURES[id].name}: ${STRUCTURES[id].description}`}
                  >
                    <img className="mini-struct-icon" src={STRUCTURE_IMAGES[id]} alt="" />
                    <span>{STRUCTURES[id].name}</span>
                    {n > 0 && <strong>×{n}</strong>}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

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
            <blockquote className="backstory">“{newcomer.backstory}”</blockquote>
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

      {latest && (
        <Section title="Sabah Raporu">
          <ReportView report={latest} compact />
        </Section>
      )}

      <Section
        title={`Sığınaktakiler (${active.length}/${maxCharacters(state.xp)})`}
        subtitle="Her karakterin kendine özgü gücü ve çanta envanter slotu (ganimet toplama kapasitesi) vardır. Ekipman, sırt çantası, gündüz görevi ve gece planını belirle."
      >
        <div className="grid">
          {active.map((c) => (
            <CharacterCard
              key={c.id}
              state={state}
              c={c}
              dispatch={dispatch}
              highlighted={c.id === selectedCharId}
            />
          ))}
        </div>
      </Section>

      {/* Character Relationships & Group Dynamics */}
      {state.relationships && state.relationships.length > 0 && (
        <Section
          title="Sığınak İçi İlişkiler ve Diyaloglar"
          subtitle="Birlikte çalışan ve nöbet tutan sivillerin bağı güçlenir; bencil kararlar grup içinde gerginlik yaratır."
        >
          <div className="grid two">
            {state.relationships.map((rel) => {
              const charA = state.characters.find((x) => x.id === rel.charA);
              const charB = state.characters.find((x) => x.id === rel.charB);
              if (!charA || !charB) return null;
              const statusLabel =
                rel.status === 'bonded'
                  ? 'Güçlü Dayanışma'
                  : rel.status === 'neutral'
                    ? 'Dengeli İletişim'
                    : rel.status === 'tense'
                      ? 'Gerginlik'
                      : 'Açık Çatışma';
              const tone = rel.status === 'bonded' ? 'good' : rel.status === 'neutral' ? 'neutral' : 'bad';

              return (
                <div key={rel.pairKey} className="card relationship-card">
                  <div className="relationship-head">
                    <div className="relationship-avatars">
                      <img src={ARCHETYPE_PORTRAITS[charA.archetype]} alt={charA.name} />
                      <img src={ARCHETYPE_PORTRAITS[charB.archetype]} alt={charB.name} />
                      <strong>
                        {charA.name} &amp; {charB.name}
                      </strong>
                    </div>
                    <Chip tone={tone}>
                      {statusLabel} ({rel.affinity >= 0 ? `+${rel.affinity}` : rel.affinity})
                    </Chip>
                  </div>
                  <p className="muted small italic">“{rel.lastDialogue}”</p>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {gone.length > 0 && (
        <Section title="Artık Aramızda Olmayanlar" subtitle="Bu kuşatmada kaybettiğimiz ya da karanlığa karışanlar.">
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
