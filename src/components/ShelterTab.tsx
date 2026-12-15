import {
  ARCHETYPES,
  AUTO_RULE_IDS,
  AUTO_RULE_INFO,
  ITEMS,
  LOCATIONS,
  RECIPES,
  RECIPES_BY_ID,
  STRUCTURES,
  TRAITS,
  activeCharacters,
  characterFatigueStatus,
  characterHealthStatus,
  characterMoraleStatus,
  characterProvisionsStatus,
  computeCausalChains,
  count,
  craftBlocker,
  dailyPowerBalance,
  formatTemp,
  isBroken,
  isSolarClearedToday,
  isSolarSnowCovered,
  kitchenBlocker,
  maxCharacters,
  previewDayTaskImpact,
  previewRecipeImpact,
  roomClimate,
  simulateNightDefense,
  type CityEvent,
  type DayTask,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
  type RationPolicy,
  type Recipe,
  firstNameOf,
} from '@kusatma/rules';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, STRUCTURE_IMAGES } from '../art';
import type { Dispatch } from '../store';
import { CHARACTER_STORIES } from '../stories';
import { useStory } from './CharacterStory';
import { CrewBoard } from './CrewBoard';
import { WhyChainBadge } from './ForecastStrip';
import { KitchenWaterPanel } from './KitchenWaterPanel';
import { DefensePanel } from './RaidPanels';
import { Shelter3DScene } from './Shelter3DScene';
import { StorageTab } from './StorageTab';
import { WinterPanel } from './WinterPanel';
import { Chip } from './ui';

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

const DAY_ZONES: { kind: DayTask['kind']; icon: string; label: string }[] = [
  { kind: 'craft', icon: '⚒', label: 'Atölye' },
  { kind: 'cook', icon: '🍲', label: 'Mutfak & Su' },
  { kind: 'treat', icon: '🩹', label: 'Revir' },
  { kind: 'clearPanels', icon: '❄', label: 'Kar Temizle' },
  { kind: 'water', icon: '💧', label: 'Su Taşı' },
  { kind: 'radio', icon: '📡', label: 'Telsiz' },
  { kind: 'rest', icon: '🛏', label: 'Dinlen' },
];

const RATION_OPTIONS: { id: RationPolicy; label: string; hint: string }[] = [
  { id: 'generous', label: 'Bol', hint: 'Hızlı moral & toparlanma, yüksek erzak tüketimi' },
  { id: 'measured', label: 'Ölçülü', hint: 'Dengeli standart porsiyon' },
  { id: 'strict', label: 'Kısıntı', hint: 'Az erzak harcar ama moral düşer, yorgunluk ve bitkinlik artar' },
];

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

function dayZoneBlocker(state: GameState, kind: DayTask['kind']): string | null {
  if (kind === 'cook') return kitchenBlocker(state);
  if (kind === 'radio' && (state.structures.radio ?? 0) === 0) return 'Önce Telsiz kur.';
  if (kind === 'clearPanels' && (state.structures.solarPanel ?? 0) === 0) return 'Önce Güneş Paneli kur.';
  return null;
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
}: {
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
  const [dragCharId, setDragCharId] = useState<string | null>(null);
  const [dropHoverTask, setDropHoverTask] = useState<DayTask['kind'] | null>(null);
  const [openRequest, setOpenRequest] = useState<{ id: string; at: number } | null>(null);
  const [deckTab, setDeckTab] = useState<ShelterDeckTab>('crew');
  const [craftMode, setCraftMode] = useState<CraftMode>('queue');
  const [systemMode, setSystemMode] = useState<SystemMode>('climate');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('winter');

  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const story = useStory();
  const defense = simulateNightDefense(state);
  const room = roomClimate(state);
  const power = dailyPowerBalance(state);
  const chains = computeCausalChains(state);
  const solarCovered = (state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state);
  const rationPolicy: RationPolicy = state.rationPolicy ?? 'measured';

  const heardUpcoming = (state.upcomingEvents ?? []).filter((u) => u.heard && u.startDay > state.day);
  const focusedChar = active.find((c) => c.id === (dragCharId ?? selectedCharId)) ?? active[0] ?? null;
  const visibleRecipes = RECIPES.filter((r) => matchesQueueFilter(r, queueFilter));

  const assignDayTask = (charId: string, kind: DayTask['kind']) => {
    const blocker = dayZoneBlocker(state, kind);
    if (blocker) return;
    if (kind === 'clearPanels') {
      dispatch({ type: 'clearSolarPanels', charId });
    } else {
      dispatch({ type: 'setDayTask', charId, task: { kind } });
    }
  };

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

              {/* Hızlı Tayın Politikası + Gündüz İş Atama */}
              <section className="card shelter-dnd-board" aria-label="Gündüz görev ve tayın panosu">
                <div className="shelter-dnd-head">
                  <div className="shelter-ration-bar">
                    <span className="small muted">Tayın:</span>
                    <div className="segmented">
                      {RATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.hint}
                          className={rationPolicy === opt.id ? 'active' : ''}
                          onClick={() => dispatch({ type: 'setRationPolicy', policy: opt.id })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <span className="small muted">
                      {RATION_OPTIONS.find((o) => o.id === rationPolicy)?.hint}
                    </span>
                  </div>
                  {onAutoPlan && (
                    <button type="button" className="small" onClick={onAutoPlan}>
                      Önerilen Plan
                    </button>
                  )}
                </div>

                <div className="shelter-dnd-crew" role="list">
                  {active.map((c) => {
                    const broken = isBroken(c);
                    const prov = characterProvisionsStatus(c, state);
                    const hlth = characterHealthStatus(c, state);
                    const fatg = characterFatigueStatus(c);
                    const morl = characterMoraleStatus(c, state);
                    const charChain = chains.find((ch) => ch.id.endsWith(`_${c.id}`));
                    const isSelected = focusedChar?.id === c.id;
                    const activeZone = DAY_ZONES.find((z) => z.kind === c.orders.day.kind);

                    return (
                      <div
                        key={c.id}
                        role="listitem"
                        draggable={!broken}
                        onDragStart={(e) => {
                          setDragCharId(c.id);
                          setSelectedCharId(c.id);
                          e.dataTransfer.setData('text/plain', c.id);
                        }}
                        onDragEnd={() => {
                          setDragCharId(null);
                          setDropHoverTask(null);
                        }}
                        onClick={() => setSelectedCharId(c.id)}
                        className={`shelter-dnd-char ${isSelected ? 'is-selected' : ''} ${broken ? 'is-broken' : ''}`}
                      >
                        <div className="shelter-dnd-char-top">
                          <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />
                          <div className="shelter-dnd-char-meta">
                            <strong>{c.name}</strong>
                            <span className="small muted">
                              {activeZone ? `${activeZone.icon} ${activeZone.label}` : 'Dinlenme'}
                            </span>
                          </div>
                          {charChain && <WhyChainBadge chain={charChain} compact />}
                        </div>
                        <div className="shelter-dnd-tiers small">
                          <span className={`tier-text tier-${prov.tier}`} title={prov.detail}>
                            Erzak: {prov.label}
                          </span>
                          <span className="tb-sep">·</span>
                          <span className={`tier-text tier-${hlth.tier}`} title={hlth.detail}>
                            Sağlık: {hlth.label}
                          </span>
                          <span className="tb-sep">·</span>
                          <span className={`tier-text tier-${fatg.tier}`} title={fatg.detail}>
                            Yorg: {fatg.label}
                          </span>
                          <span className="tb-sep">·</span>
                          <span className={`tier-text tier-${morl.tier}`} title={morl.detail}>
                            Moral: {morl.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="shelter-dnd-zones" aria-label="Gündüz iş istasyonları">
                  {DAY_ZONES.map((z) => {
                    const blocker = dayZoneBlocker(state, z.kind);
                    const assigned = active.filter((c) => c.orders.day.kind === z.kind);
                    const impactText = focusedChar ? previewDayTaskImpact(state, focusedChar, z.kind) : '';
                    const isSnowUrgent = z.kind === 'clearPanels' && solarCovered;

                    return (
                      <div
                        key={z.kind}
                        className={`shelter-dnd-zone ${dropHoverTask === z.kind ? 'is-hover' : ''} ${
                          blocker ? 'is-disabled' : ''
                        } ${isSnowUrgent ? 'is-urgent' : ''}`}
                        onDragOver={(e) => {
                          if (blocker) return;
                          e.preventDefault();
                          setDropHoverTask(z.kind);
                        }}
                        onDragLeave={() => setDropHoverTask(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          const id = e.dataTransfer.getData('text/plain') || dragCharId;
                          if (id && !blocker) assignDayTask(id, z.kind);
                          setDropHoverTask(null);
                        }}
                        onClick={() => {
                          if (focusedChar && !blocker) assignDayTask(focusedChar.id, z.kind);
                        }}
                        title={blocker ?? impactText}
                      >
                        <div className="shelter-dnd-zone-top">
                          <strong>
                            {z.icon} {z.label}
                          </strong>
                          {assigned.length > 0 && (
                            <span className="shelter-dnd-assigned">
                              {assigned.map((a) => firstNameOf(a.name)).join(', ')}
                            </span>
                          )}
                        </div>
                        <span className="small muted">{blocker ?? impactText}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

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
                    {visibleRecipes.map((r) => {
                      const blocker = craftBlocker(state, r.id);
                      const impact = previewRecipeImpact(state, r.id);
                      const img =
                        r.output.kind === 'structure'
                          ? STRUCTURE_IMAGES[r.output.structure]
                          : ITEM_IMAGES[r.output.item];
                      const inputs = Object.entries(r.inputs) as [ItemId, number][];

                      return (
                        <article key={r.id} className={`card shelter-recipe-card ${blocker ? 'is-blocked' : ''}`}>
                          <div className="shelter-recipe-top">
                            {img && <img src={img} alt={r.name} className="shelter-recipe-img" />}
                            <div className="shelter-recipe-title">
                              <strong>{r.name}</strong>
                              <span className="small muted">
                                {r.work} iş puanı
                                {r.requires ? ` · ${STRUCTURES[r.requires].name}` : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              className={`small ${blocker ? '' : 'primary'}`}
                              disabled={!!blocker}
                              title={blocker ?? `${r.name} tarifini kuyruğa ekle`}
                              onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                            >
                              + Ekle
                            </button>
                          </div>

                          <p className="shelter-recipe-impact small">{impact}</p>

                          <div className="shelter-recipe-inputs small">
                            {inputs.map(([itemId, qty]) => {
                              const have = count(state.inventory, itemId);
                              return (
                                <span key={itemId} className={have < qty ? 'bad-text' : 'muted'}>
                                  {ITEMS[itemId].name}: {have}/{qty}
                                </span>
                              );
                            })}
                          </div>
                        </article>
                      );
                    })}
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
