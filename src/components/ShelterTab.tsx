import {
  ARCHETYPES,
  AUTO_RULE_IDS,
  AUTO_RULE_INFO,
  LOCATIONS,
  RECIPES,
  RECIPES_BY_ID,
  TRAITS,
  activeCharacters,
  dailyPowerBalance,
  formatTemp,
  isSolarClearedToday,
  isSolarSnowCovered,
  maxCharacters,
  roomClimate,
  simulateNightDefense,
  type CityEvent,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
  type Recipe,
} from '@kusatma/rules';
import { useEffect, useState } from 'react';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch } from '../store';
import { CHARACTER_STORIES } from '../stories';
import { useStory } from './CharacterStory';
import { CrewBoard } from './CrewBoard';
import { PlanBoard } from './PlanBoard';
import { RecipeCard, sortRecipes } from './RecipeCard';
import { recipeReadiness } from '../plan';
import { KitchenWaterPanel } from './KitchenWaterPanel';
import { DefensePanel } from './RaidPanels';
import { Shelter3DScene } from './Shelter3DScene';
import { StorageTab } from './StorageTab';
import { WinterPanel } from './WinterPanel';
import { Chip } from './ui';
import { fakeCharForFigure } from '../figureChar';
import { DoorScene } from './DoorScene';

type ShelterDeckTab = 'crew' | 'craft' | 'systems';
type CraftMode = 'queue' | 'gear';
type SystemMode = 'climate' | 'kitchen' | 'defense';
type QueueFilter = 'winter' | 'provisions' | 'defense' | 'all';

const UPCOMING_HINTS: Record<CityEvent['kind'], string> = {
  convoy: 'Yardım sandıkları atılacak: o gece oraya keşifçi gönder.',
  gridSpark: 'Şebeke birkaç saat gelecek: aküler dolar.',
  epidemic: 'Salgın bekleniyor: antibiyotik ve temiz su ayır.',
  waterTaint: 'Kuyular kirlenecek: temiz su biriktir, filtreyi çalıştır.',
  sniperCurfew: 'Bulvarlarda keskin nişancı: gece keşfinde temkinli git.',
  shelling: 'Topçu ateşi bekleniyor: o gece keşfe çıkma.',
};

const WINTER_RECIPE_IDS = new Set([
  'build_heater',
  'build_insulation',
  'build_solarPanel',
  'build_batteryBank',
  'build_generator',
  'build_dynamo',
  'build_airPurifier',
  'craft_charcoal',
  'craft_warmCoat',
]);

const PROVISION_RECIPE_IDS = new Set([
  'build_stove',
  'build_waterFilter',
  'build_rainCollector',
  'build_waterTank',
  'build_cooler',
  'build_garden',
  'cook_meal',
  'cook_veggie_stew',
  'filter_water',
  'filter_water_charcoal',
  'can_food',
]);

function matchesQueueFilter(r: Recipe, f: QueueFilter): boolean {
  if (f === 'all') return true;
  if (f === 'winter') return WINTER_RECIPE_IDS.has(r.id);
  if (f === 'provisions') return PROVISION_RECIPE_IDS.has(r.id);
  return !WINTER_RECIPE_IDS.has(r.id) && !PROVISION_RECIPE_IDS.has(r.id);
}

export function ShelterTab({
  state,
  cityState,
  dispatch,
  onOpenMap,
  onOpenRaids,
  onAutoPlan,
  onInspectItem,
  onOpenDoorVisitor,
  previous,
  focusTab,
}: {
  /** Tur akışından gelen sekme açma isteği. */
  focusTab?: { tab: 'crew' | 'craft'; at: number } | null;
  state: GameState;
  cityState?: MultiplayerCityState | null;
  previous?: GameState | null;
  dispatch: Dispatch;
  onAutoPlan?: () => void;
  onOpenWorkshop?: () => void;
  onOpenMap: () => void;
  onOpenRaids?: () => void;
  onInspectItem?: (item: ItemId) => void;
  onOpenDoorVisitor?: () => void;
}) {
  const active = activeCharacters(state);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [openRequest, setOpenRequest] = useState<{ id: string; at: number } | null>(null);
  const [deckTab, setDeckTab] = useState<ShelterDeckTab>(focusTab?.tab ?? 'crew');
  useEffect(() => {
    if (!focusTab) return;
    setDeckTab(focusTab.tab);
    // Sahnenin altındaki komuta paneline kaydır
    requestAnimationFrame(() =>
      document.querySelector('.strategy-command-deck')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }, [focusTab]);
  const [craftMode, setCraftMode] = useState<CraftMode>('queue');
  const [systemMode, setSystemMode] = useState<SystemMode>('climate');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('winter');

  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const story = useStory();
  const defense = simulateNightDefense(state);
  const room = roomClimate(state);
  const power = dailyPowerBalance(state);
  const solarCovered = (state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state);

  const heardUpcoming = (state.upcomingEvents ?? []).filter((u) => u.heard && u.startDay > state.day);
  const [readyOnly, setReadyOnly] = useState(false);
  const visibleRecipes = sortRecipes(
    state,
    RECIPES.filter((r) => matchesQueueFilter(r, queueFilter)).filter((r) => {
      const rd = recipeReadiness(state, r);
      return rd !== 'done' && (!readyOnly || rd === 'ready');
    }),
  );


  const systemsAlert =
    state.powerStorage <= 0 || room.band === 'freezing' || room.band === 'veryCold';
  const systemsWarn =
    power.net < 0 || room.band === 'cold' || solarCovered || defense.repelSuccessPct < 50;

  return (
    <div className="strategy-hud-screen" data-testid="shelter-screen">
      {story.node}

      {/* Aktif Şehir Olayları (yalnız varsa tek kompakt şerit) */}
      {(state.cityEvents.length > 0 || heardUpcoming.length > 0) && (
        <div className="city-events-strip compact">
          {heardUpcoming.map((u) => (
            <div key={u.event.id} className={`city-event-pill upcoming kind-${u.event.kind}`}>
              <span className="event-tag">Telsiz · {u.startDay - state.day <= 1 ? 'yarın' : `${u.startDay - state.day}g`}</span>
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
              <span className="event-tag">Olay · {ev.daysRemaining}g</span>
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

      {/* Merkezde Etkileşimli Sığınak Kesit Sahnesi */}
      <Shelter3DScene
        state={state}
        cityState={cityState}
        previous={previous}
        dispatch={dispatch}
        selectedCharId={selectedCharId}
        onSelectChar={(id) => setSelectedCharId(id)}
        onOpenChar={(id) => {
          setSelectedCharId(id);
          setDeckTab('crew');
          setOpenRequest({ id, at: Date.now() });
        }}
        onOpenWorkshop={() => {
          setDeckTab('craft');
          setCraftMode('queue');
        }}
        onOpenMap={onOpenMap}
        onOpenPower={() => {
          setDeckTab('systems');
          setSystemMode('climate');
        }}
        onOpenDoorVisitor={onOpenDoorVisitor}
      />

      {/* 3 ODAKLI SIĞINAK SEKMESİ: Ekip & Tayın | Üretim & Depo | Isı, Su & Savunma */}
      <section className="strategy-command-deck" aria-label="Sığınak komuta paneli">
        <div className="deck-tabs deck-tabs-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'crew'}
            className={`deck-tab ${deckTab === 'crew' ? 'on' : ''}`}
            onClick={() => setDeckTab('crew')}
          >
            <span>Ekip &amp; Tayın</span>
            <em className={`deck-badge ${newcomer ? 'alert' : ''}`}>
              {newcomer ? 'Kapıda biri var' : `${active.length} kişi`}
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'craft'}
            className={`deck-tab ${deckTab === 'craft' ? 'on' : ''}`}
            onClick={() => setDeckTab('craft')}
          >
            <span>Üretim &amp; Depo</span>
            <em className="deck-badge">
              {state.craftQueue.length > 0 ? `${state.craftQueue.length} sırada` : 'Atölye & Ekipman'}
            </em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'systems'}
            className={`deck-tab ${deckTab === 'systems' ? 'on' : ''}`}
            onClick={() => setDeckTab('systems')}
          >
            <span>Isı, Su &amp; Savunma</span>
            <em className={`deck-badge ${systemsAlert ? 'alert' : systemsWarn ? 'warn' : ''}`}>
              {formatTemp(room.temp)} · Savunma %{defense.repelSuccessPct}
            </em>
          </button>
        </div>

        <div className="deck-panel">
          {/* SEKME 1: EKİP & TAYIN */}
          {deckTab === 'crew' && (
            <div className="deck-stack">
              {newcomer && (
                <DoorScene
                  key={newcomer.name}
                  character={fakeCharForFigure(newcomer.archetype, newcomer.name, 'none', 80)}
                  label={`${newcomer.name} kapıda sığınma istiyor`}
                />
              )}
              {newcomer && (
                <section className="card newcomer-card compact">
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
                    </div>
                  </div>
                </section>
              )}

              <PlanBoard
                state={state}
                dispatch={dispatch}
                onAutoPlan={onAutoPlan}
                onOpenMap={onOpenMap}
                onOpenRaids={onOpenRaids}
                onOpenChar={(id) => {
                  setSelectedCharId(id);
                  setOpenRequest({ id, at: Date.now() });
                }}
              />

              <CrewBoard
                state={state}
                dispatch={dispatch}
                selectedCharId={selectedCharId}
                onSelectChar={setSelectedCharId}
                openRequest={openRequest}
                onPickTarget={onOpenMap}
                onOpenRaids={onOpenRaids}
                hideOrders
              />

              {/* Katlanabilir Otomatik İdare (görsel gürültüyü azaltır) */}
              <details className="card shelter-auto-details">
                <summary>
                  <span>Otomatik İdare Koşulları (Çevrimiçi Yokluk Güvenliği)</span>
                  <span className="small muted mono">{state.autoRules?.length ?? 0}/3 aktif</span>
                </summary>
                <div className="shelter-auto-list">
                  {AUTO_RULE_IDS.map((ruleId) => {
                    const info = AUTO_RULE_INFO[ruleId];
                    const on = (state.autoRules ?? []).includes(ruleId);
                    return (
                      <label key={ruleId} className={`shelter-auto-row ${on ? 'is-on' : ''}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) =>
                            dispatch({ type: 'toggleAutoRule', rule: ruleId, enabled: e.target.checked })
                          }
                        />
                        <span>
                          <strong>{info.name}</strong>
                          <span className="small muted"> — {info.short}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </details>
            </div>
          )}

          {/* SEKME 2: ÜRETİM & DEPO (Eski 4. Ekran Atölye/Ekipman buraya bütünleştirildi) */}
          {deckTab === 'craft' && (
            <div className="shelter-single-queue">
              <div className="shelter-subswitch card">
                <div className="segmented">
                  <button
                    type="button"
                    className={craftMode === 'queue' ? 'active' : ''}
                    onClick={() => setCraftMode('queue')}
                  >
                    Üretim Kuyruğu &amp; Yapılar
                  </button>
                  <button
                    type="button"
                    className={craftMode === 'gear' ? 'active' : ''}
                    onClick={() => setCraftMode('gear')}
                  >
                    Ekipman, Bakım &amp; Yükseltmeler
                  </button>
                </div>

                {craftMode === 'queue' && (
                  <div className="shelter-queue-filters">
                    {(
                      [
                        ['winter', 'Kış & Enerji'],
                        ['provisions', 'Erzak & Su'],
                        ['defense', 'Savunma & Teçhizat'],
                        ['all', 'Tümü'],
                      ] as [QueueFilter, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={`small ${queueFilter === id ? 'primary' : ''}`}
                        onClick={() => setQueueFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                    <label className="rc-ready-toggle small">
                      <input type="checkbox" checked={readyOnly} onChange={(e) => setReadyOnly(e.target.checked)} />
                      Yalnızca şimdi yapılabilenler
                    </label>
                  </div>
                )}
              </div>

              {craftMode === 'queue' ? (
                <>
                  {state.craftQueue.length > 0 && (
                    <div className="card shelter-active-queue">
                      <div className="shelter-active-queue-head">
                        <strong>Sıradaki İşler ({state.craftQueue.length})</strong>
                        <span className="small muted">Gündüz Atölye görevindekiler sırayla işler</span>
                      </div>
                      <div className="shelter-active-queue-list">
                        {state.craftQueue.map((job, idx) => {
                          const r = RECIPES_BY_ID[job.recipeId];
                          if (!r) return null;
                          return (
                            <div key={`${job.recipeId}-${idx}`} className="shelter-queue-pill">
                              <span>
                                {idx + 1}. <strong>{r.name}</strong> ({job.progress}/{r.work})
                              </span>
                              <button
                                type="button"
                                className="small"
                                onClick={() => dispatch({ type: 'cancelCraft', index: idx })}
                              >
                                İptal
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="shelter-recipes-grid">
                    {visibleRecipes.length === 0 && (
                      <p className="small muted no-margin">
                        {readyOnly
                          ? 'Bu grupta elindeki malzemeyle yapılabilecek bir şey yok. Filtreyi kapatıp neyin eksik olduğuna bak.'
                          : 'Bu gruptaki her şey kurulu.'}
                      </p>
                    )}
                    {visibleRecipes.map((r) => (
                      <RecipeCard key={r.id} state={state} recipe={r} dispatch={dispatch} />
                    ))}
                  </div>
                </>
              ) : (
                <StorageTab state={state} dispatch={dispatch} view="gear" onJumpToMap={onOpenMap} onInspectItem={onInspectItem} />
              )}
            </div>
          )}

          {/* SEKME 3: ISI, SU & SAVUNMA */}
          {deckTab === 'systems' && (
            <div className="deck-stack">
              <div className="shelter-subswitch card">
                <div className="segmented">
                  <button
                    type="button"
                    className={systemMode === 'climate' ? 'active' : ''}
                    onClick={() => setSystemMode('climate')}
                  >
                    Isı, Kar &amp; Enerji ({formatTemp(room.temp)})
                  </button>
                  <button
                    type="button"
                    className={systemMode === 'kitchen' ? 'active' : ''}
                    onClick={() => setSystemMode('kitchen')}
                  >
                    Mutfak &amp; Su Arıtma
                  </button>
                  <button
                    type="button"
                    className={systemMode === 'defense' ? 'active' : ''}
                    onClick={() => setSystemMode('defense')}
                  >
                    Savunma &amp; Uyku (%{defense.repelSuccessPct})
                  </button>
                </div>
              </div>

              {systemMode === 'climate' && <WinterPanel state={state} dispatch={dispatch} />}
              {systemMode === 'kitchen' && <KitchenWaterPanel state={state} dispatch={dispatch} />}
              {systemMode === 'defense' && <DefensePanel state={state} dispatch={dispatch} />}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
