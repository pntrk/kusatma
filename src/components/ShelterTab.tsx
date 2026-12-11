import {
  ARCHETYPES,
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
  type Recipe,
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
import { ReportView } from './ReportList';
import { Shelter3DScene } from './Shelter3DScene';
import { WinterPanel } from './WinterPanel';
import { Chip } from './ui';

type ShelterDeckTab = 'crew' | 'winter' | 'queue' | 'kitchen' | 'defense' | 'intel';
type QueueFilter = 'winter' | 'provisions' | 'defense' | 'all';

const UPCOMING_HINTS: Record<CityEvent['kind'], string> = {
  convoy: 'Yardım sandıkları atılacak: o gece oraya keşifçi gönder.',
  gridSpark: 'Şebeke birkaç saat gelecek: aküler dolar, elektriği şimdiden idare etmen gerekmez.',
  epidemic: 'Salgın bekleniyor: antibiyotik ve temiz su ayır, keşfi azalt.',
  waterTaint: 'Kuyular kirlenecek: şimdiden temiz su biriktir, filtreyi çalıştır.',
  sniperCurfew: 'Bulvarlarda keskin nişancı: o gecelerde keşfi azalt ya da temkinli git.',
  shelling: 'Topçu ateşi bekleniyor: o gece keşfe çıkma; avludaki düzenekler isabet alabilir.',
};

const DAY_ZONES: { kind: DayTask['kind']; icon: string; label: string }[] = [
  { kind: 'craft', icon: '⚒', label: 'Atölye / Üretim' },
  { kind: 'cook', icon: '🍲', label: 'Mutfak & Su Arıtma' },
  { kind: 'treat', icon: '🩹', label: 'Revir (Tedavi)' },
  { kind: 'clearPanels', icon: '❄', label: 'Panel Kar Temizliği' },
  { kind: 'water', icon: '💧', label: 'Çeşmeden Su Taşı' },
  { kind: 'radio', icon: '📡', label: 'Telsiz Dinleme' },
  { kind: 'rest', icon: '🛏', label: 'Dinlenme' },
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
  if (kind === 'radio' && (state.structures.radio ?? 0) === 0) return 'Önce Telsiz İstasyonu kur.';
  if (kind === 'clearPanels' && (state.structures.solarPanel ?? 0) === 0) return 'Önce Güneş Paneli kur.';
  return null;
}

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
  const [dragCharId, setDragCharId] = useState<string | null>(null);
  const [dropHoverTask, setDropHoverTask] = useState<DayTask['kind'] | null>(null);
  const [openRequest, setOpenRequest] = useState<{ id: string; at: number } | null>(null);
  const [deckTab, setDeckTab] = useState<ShelterDeckTab>('crew');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('winter');

  const gone = state.characters.filter((c) => c.status !== 'active');
  const latest = state.reports[0];
  const newcomer = state.pendingNewcomer;
  const roomFull = active.length >= maxCharacters(state.xp);
  const story = useStory();
  const defense = simulateNightDefense(state);
  const room = roomClimate(state);
  const power = dailyPowerBalance(state);
  const chains = computeCausalChains(state);
  const solarCovered = (state.structures.solarPanel ?? 0) > 0 && isSolarSnowCovered(state) && !isSolarClearedToday(state);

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

  return (
    <div className="strategy-hud-screen" data-testid="shelter-screen">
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
        onOpenWorkshop={() => setDeckTab('queue')}
        onOpenMap={onOpenMap}
        onOpenPower={() => setDeckTab('winter')}
      />

      {/* Altta Sekmeli Strateji Komuta Çekmecesi */}
      <section className="strategy-command-deck" aria-label="Sığınak komuta paneli">
        <div className="deck-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'crew'}
            className={`deck-tab ${deckTab === 'crew' ? 'on' : ''}`}
            onClick={() => setDeckTab('crew')}
          >
            <span>Ekip &amp; İşler</span>
            <em className="deck-badge">{active.length} kişi</em>
            {newcomer && <em className="deck-badge alert">Kapıda biri var!</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={deckTab === 'winter'}
            className={`deck-tab ${deckTab === 'winter' ? 'on' : ''}`}
            onClick={() => setDeckTab('winter')}
          >
            <span>Kış, Isı &amp; Enerji</span>
            <em
              className={`deck-badge ${
                state.powerStorage <= 0 || room.band === 'freezing' || room.band === 'veryCold'
                  ? 'alert'
                  : power.net < 0 || room.band === 'cold' || solarCovered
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
            aria-selected={deckTab === 'queue'}
            className={`deck-tab ${deckTab === 'queue' ? 'on' : ''}`}
            onClick={() => setDeckTab('queue')}
          >
            <span>Üretim Kuyruğu</span>
            <em className="deck-badge">
              {state.craftQueue.length > 0 ? `${state.craftQueue.length} iş` : 'Tek kuyruk'}
            </em>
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
            aria-selected={deckTab === 'intel'}
            className={`deck-tab ${deckTab === 'intel' ? 'on' : ''}`}
            onClick={() => setDeckTab('intel')}
          >
            <span>Rapor &amp; Bağlar</span>
            {latest && <em className="deck-badge">{latest.entries.length}</em>}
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
                      {roomFull && (
                        <span className="warning">
                          Sığınakta boş yer yok ({active.length}/{maxCharacters(state.xp)}).
                        </span>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Sürükle-Bırak Gündüz İş Atama Panosu + 4 Kademeli Durum & Neden? Zinciri */}
              <section className="card shelter-dnd-board" aria-label="Sürükle bırak gündüz görev panosu">
                <div className="shelter-dnd-head">
                  <div>
                    <h4>Gündüz İş Atama (Sürükle-Bırak veya Tıkla)</h4>
                    <p className="small muted no-margin">
                      Bir karakter kartını aşağıdaki iş istasyonlarına sürükle ya da seçip istasyona tıkla. Kötü
                      göstergelerde “Neden?” düğmesiyle zinciri gör.
                    </p>
                  </div>
                  {onAutoPlan && (
                    <button type="button" className="small" onClick={onAutoPlan}>
                      ⚡ Önerilen Planı Uygula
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
                        <div className="shelter-dnd-tiers">
                          <span className={`tier-pill tier-${prov.tier}`} title={prov.detail}>
                            Erzak: {prov.label}
                          </span>
                          <span className={`tier-pill tier-${hlth.tier}`} title={hlth.detail}>
                            Sağlık: {hlth.label}
                          </span>
                          <span className={`tier-pill tier-${fatg.tier}`} title={fatg.detail}>
                            Yorg: {fatg.label}
                          </span>
                          <span className={`tier-pill tier-${morl.tier}`} title={morl.detail}>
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
                              {assigned.map((a) => a.name.split(' ')[0]).join(', ')}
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
            </div>
          )}

          {deckTab === 'winter' && <WinterPanel state={state} dispatch={dispatch} />}

          {deckTab === 'queue' && (
            <div className="shelter-single-queue">
              <div className="shelter-queue-head card">
                <div>
                  <h4>Tek Üretim Kuyruğu (Yapı · Isı · Erzak · Teçhizat)</h4>
                  <p className="small muted no-margin">
                    Tüm üretim, ısıtma ve erzak tarifleri tek kuyrukta birleşir. Her tarifin altında beklenen etki
                    önizlemesi görünür.
                  </p>
                </div>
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
                  <button type="button" className="small" onClick={onOpenWorkshop}>
                    🔧 Ekipman Bakımı &amp; Yükseltmeler →
                  </button>
                </div>
              </div>

              {state.craftQueue.length > 0 && (
                <div className="card shelter-active-queue">
                  <div className="shelter-active-queue-head">
                    <strong>Sıradaki İşler ({state.craftQueue.length})</strong>
                    <span className="small muted">Gündüz Atölye görevindeki ekip üyeleri sırayla işler</span>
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
                            title="Kuyruktan çıkar ve malzemeyi iade et"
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
                            {r.requires ? ` · ${STRUCTURES[r.requires].name} gerekir` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`small ${blocker ? '' : 'primary'}`}
                          disabled={!!blocker}
                          title={blocker ?? `${r.name} tarifini kuyruğa ekle`}
                          onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                        >
                          + Kuyruğa Ekle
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
                        {blocker && <span className="warn-text">· {blocker}</span>}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {deckTab === 'kitchen' && <KitchenWaterPanel state={state} dispatch={dispatch} />}

          {deckTab === 'defense' && <DefensePanel state={state} dispatch={dispatch} />}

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
