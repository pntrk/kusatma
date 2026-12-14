/**
 * Komuta ve Stratejik Harekât Merkezi (War Room):
 * - Sığınak Doktrini ve Uzmanlık Ağacı (Askerî Garnizon, Ticaret Ağı, Mühendislik Ocağı, Gölge İstihbarat)
 * - Stratejik Şehir Haritası ve 7 Mahalle Hakimiyeti (nüfuz puanları, gecelik kaynak ikmali, tek tıkla devriye/yağma)
 * - Rakip ve Müttefik Sığınaklar Masası (istihbarat dosyaları, ortak savunma desteği, sabotaj, casusluk, baskın ve diplomasi)
 * - Ekip Gündüz/Gece Emirleri ve Atölye Savunma Hazırlığı
 */
import {
  NIGHT_STANCE_INFO,
  ARCHETYPES,
  DISTRICT_DIVIDENDS,
  DISTRICT_IDS,
  DISTRICTS,
  DOCTRINES,
  DOCTRINE_COSTS,
  DOCTRINE_IDS,
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
  MISSION_LABELS,
  PVP_RAID,
  RECIPES_BY_ID,
  SEARCH_FOCUS,
  SEARCH_FOCUS_IDS,
  SLEEP,
  STRUCTURES,
  activeCharacters,
  assignSleepSpots,
  attackScore,
  canTargetLocation,
  carryCapacity,
  count,
  craftBlocker,
  defenseBreakdown,
  defenseScore,
  isBroken,
  kitchenBlocker,
  maxCharacters,
  raidOdds,
  scoreLabel,
  simulateScavenge,
  type Character,
  type DayTask,
  type DistrictControlInfo,
  type DistrictId,
  type GameAction,
  type GameState,
  type ItemId,
  type LocationId,
  type NightMission,
  type NightTask,
  type PvpNightMode,
  type SabotageTarget,
  type SearchFocus,
  type SharedRaidTarget,
  type ShelterDoctrineId,
  type WeaponChoice,
} from '@kusatma/rules';
import { useMemo, useState } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES } from '../art';
import { ARMOR_IDS, weaponOptions } from '../weaponsUi';
import type { Dispatch, PactProposal } from '../store';
import { StatIcon } from './icons';

const SLEEP_AT: Record<keyof typeof SLEEP.spots, string> = {
  bed: 'Yatakta',
  sofa: 'Çekyatta',
  table: 'Masa başında',
  floor: 'Yerde',
};

type DayKind = DayTask['kind'];

const DAY_JOBS: { kind: DayKind; label: string; hint: string }[] = [
  { kind: 'cook', label: 'Mutfak', hint: 'Gün boyu ocak başında: eldeki malzemeyle yemek pişirir, suyu arıtır.' },
  { kind: 'craft', label: 'Atölye', hint: 'Atölye kuyruğundaki işleri (savunma eşyaları dahil) ilerletir.' },
  { kind: 'water', label: 'Su', hint: 'Mahalle çeşmesinden 2–4 bidon su taşır.' },
  { kind: 'treat', label: 'Revir', hint: 'Yaralı ve hastaları tedavi eder.' },
  { kind: 'garden', label: 'Bahçe', hint: 'Avlu bahçesinden sebze toplar.' },
  { kind: 'radio', label: 'Telsiz', hint: 'Şehrin frekanslarını dinler; stokları ve yaklaşan olayları duyar.' },
  { kind: 'rest', label: 'Dinlen', hint: 'Yorgunluk atar.' },
];

type NightKind = NightTask['kind'];

const NIGHT_JOBS: { kind: NightKind; label: string; hint: string }[] = [
  { kind: 'sleep', label: 'Uyku', hint: 'Evde uyur; baskında uyanır ama geç kalır.' },
  { kind: 'guard', label: 'Nöbet', hint: 'Uyanık bekler: baskını erken fark eder, savunmaya tam güçle katılır.' },
  { kind: 'scavenge', label: 'Bölge / Yağma', hint: 'Şehirde bir mekâna yağma, devriye veya keşif için gider.' },
  { kind: 'raidPlayer', label: 'Operasyon', hint: 'Başka bir sığınağa baskın, casusluk, sabotaj veya müttefik savunma desteği yapar.' },
];

const PVP_MODE_LABELS: Record<PvpNightMode, string> = {
  raid: '🗡 Baskın (Yağma)',
  scout: '👁 Casusluk (İstihbarat)',
  sabotage: '💣 Sabotaj (Sızma)',
  support: '🛡 Müttefik Savunma Desteği',
};

const SABOTAGE_TARGET_LABELS: Record<SabotageTarget, string> = {
  power: '⚡ Elektrik Şebekesi (-14 Ah Akü)',
  traps: '🪤 Tuzak Ağı (2 Tuzağı Sök)',
  barricade: '🧱 Dış Barikat (-1 Seviye)',
};

/** Gündüzden atölyede hazırlanabilen, geceyi doğrudan güçlendiren işler. */
const DEFENSE_RECIPES = [
  'build_barricade',
  'craft_barbedWire',
  'craft_bearTrap',
  'craft_molotov',
  'craft_molotov_alcohol',
  'build_steelDoor',
  'build_trapAlarm',
  'craft_shockTrapMod',
  'build_floodlight',
  'build_hiddenStash',
];

const TOOL_LABELS: Record<string, string> = {
  crowbar: 'Levye',
  lockpick: 'Maymuncuk',
  flashlight: 'El feneri',
  shovel: 'Kürek',
  nightScope: 'Gece dürbünü',
};

function dayJobBlocker(state: GameState, kind: DayKind): string | null {
  if (kind === 'cook') return kitchenBlocker(state);
  if (kind === 'garden' && (state.structures.garden ?? 0) === 0) return 'Önce atölyede Sebze Bahçesi kur.';
  if (kind === 'radio' && (state.structures.radio ?? 0) === 0) return 'Önce Telsiz İstasyonu kur.';
  return null;
}

/** Bir savunma tarifinin bitince savunma puanına katkısı. */
function defenseGain(state: GameState, recipeId: string): number {
  const r = RECIPES_BY_ID[recipeId];
  if (!r) return 0;
  const after: GameState =
    r.output.kind === 'structure'
      ? {
          ...state,
          structures: {
            ...state.structures,
            [r.output.structure]: Math.min(STRUCTURES[r.output.structure].max, (state.structures[r.output.structure] ?? 0) + 1),
          },
        }
      : { ...state, inventory: { ...state.inventory, [r.output.item]: count(state.inventory, r.output.item) + r.output.qty } };
  return Math.round((defenseScore(after) - defenseScore(state)) * 10) / 10;
}

function bestKnownLocation(state: GameState, districtId?: DistrictId): LocationId | null {
  const known = LOCATION_IDS.filter(
    (id) => canTargetLocation(state, id) && (!districtId || LOCATIONS[id].district === districtId),
  );
  return known.sort((a, b) => LOCATIONS[a].risk - LOCATIONS[b].risk)[0] ?? null;
}

function nightWeapon(c: Character): WeaponChoice {
  const t = c.orders.night;
  return t.kind === 'scavenge' || t.kind === 'raidPlayer' ? t.weapon : c.equipment.weapon;
}

function ScoreBadge({ label, value, tier, tone }: { label: string; value: string | number; tier?: string; tone: 'def' | 'atk' | 'territory' }) {
  return (
    <div className={`cmd-score cmd-score-${tone}`}>
      <span className="cmd-score-label">{label}</span>
      <strong className="cmd-score-value">{typeof value === 'number' ? value.toFixed(1) : value}</strong>
      <span className="cmd-score-tier">{tier ?? (typeof value === 'number' ? scoreLabel(value) : '')}</span>
    </div>
  );
}

function DoctrinePanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const curDoc = state.doctrine ? DOCTRINES[state.doctrine] : null;
  const curLevel = state.doctrineLevel ?? 1;
  const nextLevel = curLevel < 3 ? ((curLevel + 1) as 2 | 3) : null;
  const upgradeCost = nextLevel ? DOCTRINE_COSTS.upgrade[nextLevel] : 0;

  return (
    <section className="cmd-doctrine" aria-label="Sığınak Doktrini ve Uzmanlık Ağacı">
      <div className="cmd-section-head">
        <div>
          <h2 className="cmd-h">
            Sığınak Doktrini ve Uzmanlık Ağacı{' '}
            <span className="muted small">
              (Mevcut XP: <strong className="mono">{state.xp}</strong>)
            </span>
          </h2>
          <p className="muted small" style={{ margin: 0 }}>
            {curDoc
              ? `Aktif Doktrin: ${curDoc.icon} ${curDoc.name} · Seviye ${curLevel}/3 (${curDoc.tiers[curLevel].title} — ${curDoc.tiers[curLevel].summary})`
              : 'Sığınağının stratejik uzmanlığını seç (ilk seçim ücretsizdir, sonradan değiştirmek 15 XP tutar).'}
          </p>
        </div>
        {curDoc && nextLevel && (
          <button
            type="button"
            className="cmd-upgrade-btn"
            disabled={state.xp < upgradeCost}
            title={
              state.xp < upgradeCost
                ? `Seviye ${nextLevel} için ${upgradeCost} XP gerekli (mevcut: ${state.xp} XP)`
                : `${curDoc.tiers[nextLevel].title}: ${curDoc.tiers[nextLevel].summary}`
            }
            onClick={() => dispatch({ type: 'upgradeDoctrine' })}
          >
            ▲ Seviye {nextLevel} Yükselt ({upgradeCost} XP) · {curDoc.tiers[nextLevel].title}
          </button>
        )}
      </div>
      <div className="cmd-doctrine-grid">
        {DOCTRINE_IDS.map((id: ShelterDoctrineId) => {
          const d = DOCTRINES[id];
          const active = state.doctrine === id;
          const switchBlocked = !active && Boolean(state.doctrine) && state.xp < DOCTRINE_COSTS.switchCost;
          return (
            <button
              key={id}
              type="button"
              className={`cmd-doc-card ${active ? 'is-active' : ''}`}
              disabled={switchBlocked}
              onClick={() => dispatch({ type: 'setDoctrine', doctrine: id })}
              title={
                active
                  ? `${d.name} aktif (Seviye ${curLevel})`
                  : state.doctrine
                    ? `Doktrini değiştirmek ${DOCTRINE_COSTS.switchCost} XP gerektirir`
                    : `${d.name} doktrinini seç (Ücretsiz)`
              }
            >
              <div className="cmd-doc-top">
                <span className="cmd-doc-icon">{d.icon}</span>
                <strong>{d.name}</strong>
                {active ? (
                  <span className="cmd-doc-badge">Sv.{curLevel}/3</span>
                ) : (
                  <span className="cmd-doc-cost muted small">{state.doctrine ? `${DOCTRINE_COSTS.switchCost} XP` : 'Seç'}</span>
                )}
              </div>
              <p className="cmd-doc-tagline muted small">{d.tagline}</p>
              <div className="cmd-doc-tiers small">
                <div className={active && curLevel >= 1 ? 'is-unlocked' : 'muted'}>
                  <b>I.</b> {d.tiers[1].summary}
                </div>
                <div className={active && curLevel >= 2 ? 'is-unlocked' : 'muted'}>
                  <b>II.</b> {d.tiers[2].summary}
                </div>
                <div className={active && curLevel >= 3 ? 'is-unlocked' : 'muted'}>
                  <b>III.</b> {d.tiers[3].summary}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function StrategicWarMap({
  state,
  playerId,
  targets,
  onAssignDistrictOrder,
  onAssignRivalOrder,
  onProposePact,
  onOpenCity,
  onOpenLobby,
}: {
  state: GameState;
  playerId: string;
  targets: SharedRaidTarget[];
  onAssignDistrictOrder: (districtId: DistrictId, mission: NightMission) => void;
  onAssignRivalOrder: (targetId: string, mode: PvpNightMode, sabotageTarget?: SabotageTarget) => void;
  onProposePact?: (proposal: PactProposal) => void;
  onOpenCity: () => void;
  onOpenLobby?: () => void;
}) {
  const [selectedIntelId, setSelectedIntelId] = useState<string | null>(null);
  const [sabTargetByRival, setSabTargetByRival] = useState<Record<string, SabotageTarget>>({});
  const dcMap = state.sharedCity?.districtControl;
  const crew = activeCharacters(state);

  // Hangi mahallede bu gece kaç kişi görevlendirdik?
  const plannedByDistrict = useMemo(() => {
    const out: Partial<Record<DistrictId, { search: number; patrol: number }>> = {};
    for (const c of crew) {
      const t = c.orders.night;
      if (t.kind !== 'scavenge') continue;
      const d = LOCATIONS[t.locationId].district;
      const cur = out[d] ?? { search: 0, patrol: 0 };
      if (t.mission === 'patrol') cur.patrol += 1;
      else if ((t.mission ?? 'search') === 'search') cur.search += 1;
      out[d] = cur;
    }
    return out;
  }, [crew]);

  return (
    <section className="cmd-war-room" aria-label="Stratejik Şehir Haritası ve Bölge Hakimiyeti">
      <div className="cmd-section-head">
        <div>
          <h2 className="cmd-h">Stratejik Şehir Haritası ve Bölge Hakimiyeti</h2>
          <p className="muted small" style={{ margin: 0 }}>
            Mahallelerde yağma (+1 nüfuz) veya bölge devriyesi (+3 nüfuz) gezerek kontrolü ele geçir. Hakim olduğun her mahalle her gece
            depona stratejik kaynak ikmali ve sezon puanı (+25) kazandırır.
          </p>
        </div>
        <div className="cmd-head-actions">
          {onOpenLobby && (
            <button type="button" className="small" onClick={onOpenLobby}>
              ⚙ Şehir Lobisi ve Maç Ayarları
            </button>
          )}
          <button type="button" className="small" onClick={onOpenCity}>
            🗺 3B Şehir Haritası ve Pazar →
          </button>
        </div>
      </div>

      <div className="cmd-districts-grid">
        {DISTRICT_IDS.map((d) => {
          const info: DistrictControlInfo | undefined = dcMap?.[d];
          const myInf = (playerId && info?.influence?.[playerId]) || 0;
          const isMine = Boolean(playerId && info?.ownerId === playerId);
          const ownerTarget = info?.ownerId ? targets.find((t) => t.id === info.ownerId) : undefined;
          const isAllyOwner = ownerTarget?.pact === 'alliance';
          const knownLoc = bestKnownLocation(state, d);
          const planned = plannedByDistrict[d];
          return (
            <article
              key={d}
              className={`cmd-district-card ${isMine ? 'is-mine' : isAllyOwner ? 'is-ally' : info?.ownerId ? 'is-rival' : ''}`}
            >
              <div className="cmd-district-top">
                <strong>{DISTRICTS[d].name}</strong>
                <span className={`cmd-owner-badge ${isMine ? 'good' : isAllyOwner ? 'cold' : info?.ownerId ? 'bad' : 'muted'}`}>
                  {isMine
                    ? '★ Senin Kontrolünde'
                    : info?.ownerName
                      ? `${isAllyOwner ? '🤝 ' : '⚑ '}${info.ownerName} (${info.leadPoints})`
                      : 'Tarafsız Bölge'}
                </span>
              </div>
              <div className="cmd-district-dividend small">
                <span className="muted">Gece İkmali:</span>{' '}
                <strong>
                  {(Object.entries(DISTRICT_DIVIDENDS[d]) as [ItemId, number][])
                    .map(([id, q]) => `+${q} ${ITEMS[id].name}`)
                    .join(', ')}
                </strong>
              </div>
              <div className="cmd-district-meta small muted">
                <span>Senin nüfuzun: {myInf}</span>
                {planned && (planned.patrol > 0 || planned.search > 0) && (
                  <span className="cmd-planned-tag">
                    Bu gece: {planned.patrol > 0 ? `${planned.patrol} devriye` : ''}
                    {planned.patrol > 0 && planned.search > 0 ? ', ' : ''}
                    {planned.search > 0 ? `${planned.search} yağma` : ''}
                  </span>
                )}
              </div>
              <div className="cmd-district-actions">
                <button
                  type="button"
                  className="small"
                  disabled={!knownLoc}
                  title={
                    knownLoc
                      ? `${LOCATIONS[knownLoc].name} üzerinden bölge devriyesi gönder (+3 nüfuz, düşük risk)`
                      : 'Bu mahallede henüz açık bir mekân/yol yok.'
                  }
                  onClick={() => onAssignDistrictOrder(d, 'patrol')}
                >
                  🚩 Devriye (+3)
                </button>
                <button
                  type="button"
                  className="small"
                  disabled={!knownLoc}
                  title={knownLoc ? `${LOCATIONS[knownLoc].name} mekânına yağma gönder (+1 nüfuz, tam ganimet)` : 'Bu mahallede açık mekân yok.'}
                  onClick={() => onAssignDistrictOrder(d, 'search')}
                >
                  🎒 Yağmala (+1)
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {targets.length > 0 && (
        <div className="cmd-rivals-board">
          <div className="cmd-section-head" style={{ marginTop: 6 }}>
            <div>
              <h3 className="cmd-h" style={{ fontSize: '1.02rem' }}>
                Şehirdeki Sığınaklar · İstihbarat, Ortak Savunma ve Operasyon Masası
              </h3>
              <p className="muted small" style={{ margin: 0 }}>
                Casusluk ile rakip savunmasını ve deposunu öğren; Sabotaj ile baskın öncesi aküsünü, tuzaklarını veya barikatını çökert;
                Müttefiklerine gece savunma muhafızı gönder.
              </p>
            </div>
          </div>

          <div className="cmd-rivals-grid">
            {[...targets]
              .sort((a, b) => (a.defenseScore ?? 0) - (b.defenseScore ?? 0))
              .map((t) => {
                const doc = t.doctrine ? DOCTRINES[t.doctrine] : null;
                const intel = t.intel ?? state.sharedCity?.intelReports?.[t.id];
                const isAlly = t.pact === 'alliance';
                const canAttack = !t.pact && t.shieldTurnsLeft === 0;
                const sabTarget = sabTargetByRival[t.id] ?? 'power';
                const assignedHere = crew.filter(
                  (c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === t.id,
                );
                const showIntel = selectedIntelId === t.id || Boolean(intel);

                return (
                  <article
                    key={t.id}
                    className={`cmd-rival-card ${isAlly ? 'is-ally' : t.pact ? 'is-pact' : ''}`}
                  >
                    <header className="cmd-rival-head">
                      <div>
                        <strong>{t.name}</strong>
                        <div className="cmd-rival-tags small">
                          {doc && (
                            <span className="cmd-tag">
                              {doc.icon} {doc.name} Sv.{t.doctrineLevel ?? 1}
                            </span>
                          )}
                          {(t.controlledDistricts ?? 0) > 0 && (
                            <span className="cmd-tag">🏙 {t.controlledDistricts} Mahalle</span>
                          )}
                          {isAlly && <span className="cmd-tag is-ally">🤝 Müttefik</span>}
                          {t.pact === 'truce' && <span className="cmd-tag">🕊 Ateşkes</span>}
                          {t.pact === 'tribute' && <span className="cmd-tag">📦 Haraç</span>}
                          {t.shieldTurnsLeft > 0 && <span className="cmd-tag">🛡 Kalkan ({t.shieldTurnsLeft} tur)</span>}
                        </div>
                      </div>
                      <div className="cmd-rival-def">
                        <span className="muted small">Savunma</span>
                        <strong className="mono">{t.defenseScore?.toFixed(1) ?? '?'}</strong>
                        <span className="muted small">{scoreLabel(t.defenseScore ?? 0)}</span>
                      </div>
                    </header>

                    {assignedHere.length > 0 && (
                      <div className="cmd-assigned-banner small">
                        Bu gece görevli:{' '}
                        <strong>
                          {assignedHere
                            .map((c) => {
                              const m = c.orders.night.kind === 'raidPlayer' ? (c.orders.night.mode ?? 'raid') : 'raid';
                              return `${c.name} (${PVP_MODE_LABELS[m]})`;
                            })
                            .join(', ')}
                        </strong>
                      </div>
                    )}

                    {intel && showIntel ? (
                      <div className="cmd-intel-box small">
                        <div className="cmd-intel-head">
                          <strong>📋 İstihbarat Dosyası (Tur {intel.observedTurn})</strong>
                          <button
                            type="button"
                            className="link small"
                            onClick={() => setSelectedIntelId(selectedIntelId === t.id ? null : t.id)}
                          >
                            Gizle
                          </button>
                        </div>
                        <div className="cmd-intel-grid">
                          <span>İçeride: <b>{intel.defendersCount} kişi</b> ({intel.guardsCount} nöbetçi, {intel.armedCount} silahlı)</span>
                          <span>Kapı/Barikat: <b>{intel.steelDoor > 0 ? `Çelik Sv.${intel.steelDoor}` : 'Ahşap'} / Barikat {intel.barricade}</b></span>
                          <span>Tuzak/Alarm: <b>{intel.traps} tuzak · {intel.alarmOnline ? 'Alarm Aktif' : 'Alarm Yok'}</b></span>
                          <span>Akü Şebekesi: <b>{intel.powerStorage} Ah</b></span>
                          <span>Gece duruşu: <b>{NIGHT_STANCE_INFO[intel.stance ?? 'none'].name}</b></span>
                        </div>
                        {intel.topItems.length > 0 && (
                          <div className="cmd-intel-loot muted">
                            Tespit edilen depo: {intel.topItems.map((x) => `${x.qty} ${ITEMS[x.item]?.name ?? x.item}`).join(', ')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="cmd-intel-empty small muted">
                        Henüz güncel istihbarat dosyası yok. Casusluk emri vererek içerideki nöbetçi, tuzak, akü ve depo durumunu öğren.
                      </div>
                    )}

                    <div className="cmd-rival-actions">
                      <button
                        type="button"
                        className="small"
                        onClick={() => onAssignRivalOrder(t.id, 'scout')}
                        title="Fark edilme riski yarı yarıya azalır; rakibin nöbetçi, tuzak, akü ve depo istihbarat dosyasını çıkarır."
                      >
                        👁 Casusluk
                      </button>

                      {isAlly ? (
                        <button
                          type="button"
                          className="small is-ally-btn"
                          onClick={() => onAssignRivalOrder(t.id, 'support')}
                          title="Müttefik sığınağa bu gece uyanık muhafız gönderir; müttefikin savunmasını doğrudan güçlendirir."
                        >
                          🛡 Savunma Desteği Gönder
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="small is-raid-btn"
                            disabled={!canAttack}
                            onClick={() => onAssignRivalOrder(t.id, 'raid')}
                            title={
                              canAttack
                                ? `${t.name} sığınağına gece baskını emri ver`
                                : 'Anlaşma veya koruma kalkanı nedeniyle baskın yapılamaz.'
                            }
                          >
                            🗡 Baskın
                          </button>

                          <div className="cmd-sabotage-group">
                            <select
                              aria-label={`${t.name} sabotaj hedefi`}
                              value={sabTarget}
                              disabled={!canAttack}
                              onChange={(e) =>
                                setSabTargetByRival((prev) => ({ ...prev, [t.id]: e.target.value as SabotageTarget }))
                              }
                            >
                              <option value="power">⚡ Akü</option>
                              <option value="traps">🪤 Tuzak</option>
                              <option value="barricade">🧱 Barikat</option>
                            </select>
                            <button
                              type="button"
                              className="small"
                              disabled={!canAttack}
                              onClick={() => onAssignRivalOrder(t.id, 'sabotage', sabTarget)}
                              title="Baskınlardan önce çözülür; rakibin aküsünü boşaltır, tuzaklarını söker veya barikatını zayıflatır."
                            >
                              💣 Sabotaj
                            </button>
                          </div>
                        </>
                      )}

                      {!t.pact && onProposePact && (
                        <button
                          type="button"
                          className="small"
                          onClick={() => onProposePact({ kind: 'alliance', targetId: t.id })}
                          title={`${t.name} sığınağına telsizle ortak savunma ve istihbarat paylaşımı için İttifak öner.`}
                        >
                          🤝 İttifak Öner
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      )}
    </section>
  );
}

function CrewOrders({
  state,
  c,
  dispatch,
  dispatchMany,
  targets,
}: {
  state: GameState;
  c: Character;
  dispatch: Dispatch;
  dispatchMany: (a: GameAction[]) => number;
  targets: SharedRaidTarget[];
}) {
  const night = c.orders.night;
  const broken = isBroken(c);
  const weapon = nightWeapon(c);
  const outside = night.kind === 'scavenge' || night.kind === 'raidPlayer';
  const atk = attackScore(state, c);
  const inv = state.inventory;

  const setNight = (kind: NightKind) => {
    if (kind === 'sleep' || kind === 'guard') {
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind } });
    } else if (kind === 'scavenge') {
      const loc = night.kind === 'scavenge' ? night.locationId : bestKnownLocation(state);
      if (!loc) return;
      dispatch({
        type: 'setNightTask',
        charId: c.id,
        task: { kind: 'scavenge', locationId: loc, stance: 'cautious', weapon, focus: 'any', mission: 'search' },
      });
    } else {
      const open = targets.filter((t) => !t.pact && t.shieldTurnsLeft === 0);
      const pick = [...open].sort((a, b) => (a.defenseScore ?? 0) - (b.defenseScore ?? 0))[0] ?? targets[0];
      if (!pick) return;
      const defaultMode: PvpNightMode = pick.pact === 'alliance' ? 'support' : pick.pact || pick.shieldTurnsLeft > 0 ? 'scout' : 'raid';
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: pick.id, weapon, mode: defaultMode } });
    }
  };

  const patchNight = (patch: Partial<NightTask>) => {
    if (night.kind !== 'scavenge' && night.kind !== 'raidPlayer') return;
    dispatch({ type: 'setNightTask', charId: c.id, task: { ...night, ...patch } as NightTask });
  };

  const setWeapon = (w: WeaponChoice) => {
    const acts: GameAction[] = [{ type: 'setEquipment', charId: c.id, slot: 'weapon', value: w }];
    if (night.kind === 'scavenge' || night.kind === 'raidPlayer') acts.push({ type: 'setNightTask', charId: c.id, task: { ...night, weapon: w } });
    dispatchMany(acts);
  };

  const scav = night.kind === 'scavenge' ? simulateScavenge(state, c, night.locationId, night.stance, night.weapon, night.mission ?? 'search') : null;
  const target = night.kind === 'raidPlayer' ? targets.find((t) => t.id === night.targetPlayerId) : undefined;
  const pvpMode: PvpNightMode = night.kind === 'raidPlayer' ? (night.mode ?? 'raid') : 'raid';

  return (
    <article className={`cmd-person ${broken ? 'is-broken' : ''}`} data-char={c.id}>
      <header className="cmd-person-head">
        <img className="cmd-portrait" src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
        <div className="cmd-person-id">
          <strong>{c.name}</strong>
          <span className="muted small">{ARCHETYPES[c.archetype].name}</span>
          <div className="cmd-vitals">
            <span className={c.health < 40 ? 'bad-text' : ''} title="Sağlık">
              <StatIcon kind="health" size={12} /> {Math.round(c.health)}
            </span>
            <span className={c.hunger >= 60 ? 'bad-text' : ''} title="Açlık">
              <StatIcon kind="hunger" size={12} /> {Math.round(c.hunger)}
            </span>
            <span className={c.thirst >= 60 ? 'bad-text' : ''} title="Susuzluk">
              <StatIcon kind="thirst" size={12} /> {Math.round(c.thirst)}
            </span>
            <span className={c.fatigue >= 70 ? 'bad-text' : ''} title="Yorgunluk">
              <StatIcon kind="fatigue" size={12} /> {Math.round(c.fatigue)}
            </span>
          </div>
        </div>
        <div className="cmd-atk" title="Saldırı puanı: silah, zırh, alet, doktrin ve kişinin gücü">
          <span className="muted small">Saldırı</span>
          <strong>{atk.toFixed(1)}</strong>
        </div>
      </header>

      {broken && <p className="cmd-warn">Morali çökmüş: bugün iş tutmuyor, gece dışarı çıkamaz.</p>}

      <div className="cmd-row">
        <span className="cmd-row-label">Gündüz</span>
        <div className="cmd-chips" role="group" aria-label={`${c.name} gündüz işi`}>
          {DAY_JOBS.map((j) => {
            const blocked = dayJobBlocker(state, j.kind);
            return (
              <button
                key={j.kind}
                type="button"
                className={`cmd-chip ${c.orders.day.kind === j.kind ? 'is-on' : ''}`}
                disabled={!!blocked}
                title={blocked ?? j.hint}
                onClick={() => dispatch({ type: 'setDayTask', charId: c.id, task: { kind: j.kind } })}
              >
                {j.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cmd-row">
        <span className="cmd-row-label">Gece</span>
        <div className="cmd-chips" role="group" aria-label={`${c.name} gece görevi`}>
          {NIGHT_JOBS.map((j) => {
            const disabled =
              (j.kind === 'scavenge' && (broken || !bestKnownLocation(state))) ||
              (j.kind === 'raidPlayer' && (broken || targets.length === 0));
            return (
              <button
                key={j.kind}
                type="button"
                className={`cmd-chip ${night.kind === j.kind ? 'is-on' : ''} ${j.kind === 'raidPlayer' ? 'is-raid' : ''}`}
                disabled={disabled}
                title={j.kind === 'raidPlayer' && targets.length === 0 ? 'Şehirde operasyon yapılabilecek sığınak yok.' : j.hint}
                onClick={() => setNight(j.kind)}
              >
                {j.label}
              </button>
            );
          })}
        </div>
      </div>

      {night.kind === 'scavenge' && (
        <div className="cmd-plan">
          <label className="cmd-field">
            <span>İstikamet</span>
            <select value={night.locationId} onChange={(e) => patchNight({ locationId: e.target.value as LocationId })}>
              {LOCATION_IDS.filter((id) => canTargetLocation(state, id) || id === night.locationId).map((id) => (
                <option key={id} value={id}>
                  {LOCATIONS[id].name} ({DISTRICTS[LOCATIONS[id].district].name}) · risk %{Math.round(LOCATIONS[id].risk * 100)}
                </option>
              ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Görev Türü</span>
            <select
              value={night.mission ?? 'search'}
              onChange={(e) => patchNight({ mission: e.target.value as NightMission })}
            >
              <option value="search">🎒 {MISSION_LABELS.search} (+1 Nüfuz)</option>
              <option value="patrol">🚩 {MISSION_LABELS.patrol} (+3 Nüfuz)</option>
              <option value="scout">👁 {MISSION_LABELS.scout}</option>
            </select>
          </label>
          <label className="cmd-field">
            <span>Ne aranacak</span>
            <select value={night.focus ?? 'any'} onChange={(e) => patchNight({ focus: e.target.value as SearchFocus })}>
              {SEARCH_FOCUS_IDS.map((f) => (
                <option key={f} value={f}>
                  {SEARCH_FOCUS[f].label}
                </option>
              ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Tavır</span>
            <select value={night.stance} onChange={(e) => patchNight({ stance: e.target.value as 'cautious' | 'aggressive' })}>
              <option value="cautious">Temkinli (az risk)</option>
              <option value="aggressive">Atak (çok ganimet, çok risk)</option>
            </select>
          </label>
          {scav && (
            <p className="cmd-odds">
              Dönüş şansı <strong>%{scav.overallSuccessPct}</strong> · karşılaşma %{scav.encounterRiskPct} · çanta {scav.expectedLootMax} eşya
              {scav.needWeapon ? <span className="bad-text"> · {scav.needWeapon}</span> : null}
            </p>
          )}
        </div>
      )}

      {night.kind === 'raidPlayer' && (
        <div className="cmd-plan">
          <label className="cmd-field">
            <span>Hedef sığınak</span>
            <select
              value={night.targetPlayerId}
              onChange={(e) => {
                const nextTarget = targets.find((t) => t.id === e.target.value);
                const nextMode: PvpNightMode =
                  nextTarget?.pact === 'alliance'
                    ? 'support'
                    : nextTarget?.pact || (nextTarget?.shieldTurnsLeft ?? 0) > 0
                      ? 'scout'
                      : pvpMode === 'support'
                        ? 'raid'
                        : pvpMode;
                patchNight({ targetPlayerId: e.target.value, mode: nextMode });
              }}
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · savunma {t.defenseScore?.toFixed(1) ?? '?'}
                  {t.pact === 'alliance'
                    ? ' · 🤝 Müttefik'
                    : t.pact
                      ? ' · anlaşmalı'
                      : t.shieldTurnsLeft > 0
                        ? ` · kalkan ${t.shieldTurnsLeft} tur`
                        : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Operasyon Türü</span>
            <select
              value={pvpMode}
              onChange={(e) => patchNight({ mode: e.target.value as PvpNightMode })}
            >
              <option value="raid" disabled={Boolean(target?.pact) || (target?.shieldTurnsLeft ?? 0) > 0}>
                {PVP_MODE_LABELS.raid}
              </option>
              <option value="scout">{PVP_MODE_LABELS.scout}</option>
              <option value="sabotage" disabled={Boolean(target?.pact) || (target?.shieldTurnsLeft ?? 0) > 0}>
                {PVP_MODE_LABELS.sabotage}
              </option>
              <option value="support" disabled={target?.pact !== 'alliance'}>
                {PVP_MODE_LABELS.support}
              </option>
            </select>
          </label>
          {pvpMode === 'sabotage' && (
            <label className="cmd-field">
              <span>Sabotaj Hedefi</span>
              <select
                value={night.sabotageTarget ?? 'power'}
                onChange={(e) => patchNight({ sabotageTarget: e.target.value as SabotageTarget })}
              >
                {(['power', 'traps', 'barricade'] as SabotageTarget[]).map((st) => (
                  <option key={st} value={st}>
                    {SABOTAGE_TARGET_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {pvpMode === 'raid' && (
            <>
              <label className="cmd-field">
                <span>Molotof</span>
                <select
                  value={night.kit?.molotov ?? 0}
                  onChange={(e) => patchNight({ kit: { ...night.kit, molotov: Number(e.target.value) } })}
                >
                  {Array.from({ length: Math.min(3, count(inv, 'molotov')) + 1 }, (_, i) => (
                    <option key={i} value={i}>
                      {i} / {count(inv, 'molotov')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cmd-field">
                <span>Kapı patlayıcısı</span>
                <select
                  value={night.kit?.breachCharge ?? 0}
                  onChange={(e) => patchNight({ kit: { ...night.kit, breachCharge: Number(e.target.value) } })}
                >
                  {Array.from({ length: Math.min(2, count(inv, 'breachCharge')) + 1 }, (_, i) => (
                    <option key={i} value={i}>
                      {i} / {count(inv, 'breachCharge')}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {target && pvpMode === 'raid' && (
            <p className="cmd-odds">
              Saldırı <strong>{atk.toFixed(1)}</strong> ↔ savunma <strong>{target.defenseScore?.toFixed(1) ?? '?'}</strong> (ev avantajıyla ×
              {PVP_RAID.homeAdvantage}) · tahmini kazanma <strong>%{raidOdds(atk, target.defenseScore ?? 0, PVP_RAID.homeAdvantage)}</strong>
            </p>
          )}
          {target && pvpMode === 'scout' && (
            <p className="cmd-odds">
              Gözcü olarak sızar; fark edilme şansı yarı yarıya düşüktür ve hedefin nöbetçi, tuzak, akü ve depo istihbarat dosyasını çıkarır.
            </p>
          )}
          {target && pvpMode === 'sabotage' && (
            <p className="cmd-odds">
              Baskınlardan önce çözülür: <strong>{SABOTAGE_TARGET_LABELS[night.sabotageTarget ?? 'power']}</strong> hedefini çökertir.
            </p>
          )}
          {target && pvpMode === 'support' && (
            <p className="cmd-odds">
              Bu gece müttefik <strong>{target.name}</strong> sığınağında uyanık muhafız olarak nöbet tutar ve ortak savunmaya tam güçle katılır.
            </p>
          )}
        </div>
      )}

      {outside && (
        <div className="cmd-plan cmd-gear">
          <label className="cmd-field">
            <span>Silah</span>
            <select value={weapon} onChange={(e) => setWeapon(e.target.value as WeaponChoice)}>
              {weaponOptions(state, { onlyOwned: true }).map((o) => (
                <option key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Zırh</span>
            <select
              value={c.equipment.armor}
              onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'armor', value: e.target.value })}
            >
              <option value="none">Zırhsız</option>
              {ARMOR_IDS.filter((a) => count(inv, a) > 0).map((a) => (
                <option key={a} value={a}>
                  {ITEMS[a].name}
                </option>
              ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Alet</span>
            <select
              value={c.equipment.tool}
              onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'tool', value: e.target.value })}
            >
              <option value="none">Yok</option>
              {Object.keys(TOOL_LABELS)
                .filter((t) => count(inv, t as ItemId) > 0)
                .map((t) => (
                  <option key={t} value={t}>
                    {TOOL_LABELS[t]}
                  </option>
                ))}
            </select>
          </label>
          <label className="cmd-field">
            <span>Çanta</span>
            <select
              value={c.equipment.pack ?? 'none'}
              onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'pack', value: e.target.value })}
            >
              <option value="none">Standart çanta</option>
              {count(inv, 'tacticalPack') > 0 && <option value="tacticalPack">Takviyeli çanta (+3)</option>}
            </select>
          </label>
          <p className="cmd-odds muted">Çanta kapasitesi: {carryCapacity(c, state)} eşya</p>
        </div>
      )}
    </article>
  );
}

export function CommandTab({
  state,
  playerId = '',
  dispatch,
  dispatchMany,
  onOpenWorkshop,
  onOpenCity,
  onOpenLobby,
  onProposePact,
}: {
  state: GameState;
  playerId?: string;
  dispatch: Dispatch;
  dispatchMany: (a: GameAction[]) => number;
  onOpenWorkshop: () => void;
  onOpenCity: () => void;
  onOpenLobby?: () => void;
  onProposePact?: (proposal: PactProposal) => void;
}) {
  const crew = activeCharacters(state);
  const targets = state.sharedCity?.targets ?? [];
  const def = useMemo(() => defenseBreakdown(state), [state]);
  const spots = useMemo(() => assignSleepSpots(state.characters, state.structures), [state.characters, state.structures]);
  const crafters = crew.filter((c) => c.orders.day.kind === 'craft' && !isBroken(c)).length;
  const cooks = crew.filter((c) => c.orders.day.kind === 'cook' && !isBroken(c)).length;
  const raiders = crew.filter((c) => c.orders.night.kind === 'raidPlayer');
  const totalAtk = raiders.reduce((n, c) => n + attackScore(state, c), 0);

  const myDistrictCount = useMemo(() => {
    const dc = state.sharedCity?.districtControl;
    if (!dc || !playerId) return 0;
    return DISTRICT_IDS.filter((d) => dc[d]?.ownerId === playerId).length;
  }, [state.sharedCity?.districtControl, playerId]);

  // Tek tıkla bir mahalleye en uygun karakteri devriye veya yağmaya ata
  const handleAssignDistrictOrder = (districtId: DistrictId, mission: NightMission) => {
    const loc = bestKnownLocation(state, districtId);
    if (!loc) return;
    const available = crew
      .filter((c) => !isBroken(c))
      .sort((a, b) => {
        const aBusy = a.orders.night.kind === 'scavenge' || a.orders.night.kind === 'raidPlayer' ? 1 : 0;
        const bBusy = b.orders.night.kind === 'scavenge' || b.orders.night.kind === 'raidPlayer' ? 1 : 0;
        if (aBusy !== bBusy) return aBusy - bBusy;
        return a.fatigue - b.fatigue;
      });
    const pick = available[0];
    if (!pick) return;
    dispatch({
      type: 'setNightTask',
      charId: pick.id,
      task: {
        kind: 'scavenge',
        locationId: loc,
        stance: 'cautious',
        weapon: nightWeapon(pick),
        focus: 'any',
        mission,
      },
    });
  };

  // Tek tıkla bir rakip/müttefik sığınağa en uygun karakteri ata
  const handleAssignRivalOrder = (targetId: string, mode: PvpNightMode, sabotageTarget?: SabotageTarget) => {
    const available = crew
      .filter((c) => !isBroken(c))
      .sort((a, b) => attackScore(state, b) - attackScore(state, a));
    const pick = available[0];
    if (!pick) return;
    dispatch({
      type: 'setNightTask',
      charId: pick.id,
      task: {
        kind: 'raidPlayer',
        targetPlayerId: targetId,
        weapon: nightWeapon(pick),
        mode,
        ...(mode === 'sabotage' ? { sabotageTarget: sabotageTarget ?? 'power' } : {}),
      },
    });
  };

  const defenseList = DEFENSE_RECIPES.filter((id) => RECIPES_BY_ID[id]).map((id) => ({
    id,
    recipe: RECIPES_BY_ID[id]!,
    blocker: craftBlocker(state, id),
    gain: defenseGain(state, id),
    queued: state.craftQueue.filter((j) => j.recipeId === id).length,
  }));

  return (
    <div className="cmd">
      <section className="cmd-scores" aria-label="Saldırı, savunma ve hakimiyet">
        <ScoreBadge label="Savunma puanı" value={def.total} tone="def" />
        <div className="cmd-def-parts">
          <span title="Evde kalanların gücü (nöbetçiler tam, uyuyanlar uyanınca)">Kişiler {def.people}</span>
          <span title="Kapı ve barikat">Kapı {def.entry}</span>
          <span title="Alarm ve projektör">Cihaz {def.devices}</span>
          <span title="Ayı kapanı, dikenli tel, şok tuzağı, molotof">Tuzak {def.traps}</span>
          <span>
            Evde {def.home} kişi · nöbette {def.guards}
          </span>
        </div>
        <ScoreBadge
          label="Bölge Hakimiyeti"
          value={`${myDistrictCount}/7`}
          tier={myDistrictCount > 0 ? `+${myDistrictCount * 25} sezon puanı` : 'Mahalle devriyesi gönder'}
          tone="territory"
        />
        {raiders.length > 0 && <ScoreBadge label="Operasyon gücü" value={totalAtk} tone="atk" />}
      </section>

      {def.guards === 0 && def.home > 0 && (
        <p className="cmd-warn">Bu gece kimse nöbet tutmuyor: baskın veya sabotaj gelirse uyuyanlar geç uyanır.</p>
      )}
      {def.home === 0 && <p className="cmd-warn">Bu gece evde kimse kalmıyor: sığınak savunmasız.</p>}

      <DoctrinePanel state={state} dispatch={dispatch} />

      <StrategicWarMap
        state={state}
        playerId={playerId}
        targets={targets}
        onAssignDistrictOrder={handleAssignDistrictOrder}
        onAssignRivalOrder={handleAssignRivalOrder}
        onProposePact={onProposePact}
        onOpenCity={onOpenCity}
        onOpenLobby={onOpenLobby}
      />

      <section className="cmd-crew" aria-label="Ekip emirleri">
        <h2 className="cmd-h">
          Ekip Emirleri <span className="muted small">({crew.length}/{maxCharacters(state.xp)} kişi · en çok 3)</span>
        </h2>
        <div className="cmd-crew-grid">
          {crew.map((c) => (
            <CrewOrders key={c.id} state={state} c={c} dispatch={dispatch} dispatchMany={dispatchMany} targets={targets} />
          ))}
        </div>
      </section>

      <section className="cmd-night-plan" aria-label="Nöbet ve uyku">
        <h2 className="cmd-h">Gece Harekât Özeti</h2>
        <ul className="cmd-list">
          {crew.map((c) => {
            const t = c.orders.night;
            const where =
              t.kind === 'guard'
                ? 'Kapıda nöbette'
                : t.kind === 'sleep'
                  ? `${SLEEP_AT[spots[c.id] ?? 'floor']} uyuyor`
                  : t.kind === 'scavenge'
                    ? `${LOCATIONS[t.locationId].name} (${MISSION_LABELS[t.mission ?? 'search']})`
                    : `${targets.find((x) => x.id === t.targetPlayerId)?.name ?? 'Sığınak'} (${PVP_MODE_LABELS[t.mode ?? 'raid']})`;
            return (
              <li key={c.id}>
                <strong>{c.name}</strong> · {where}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="cmd-workshop" aria-label="Atölye savunma hazırlığı">
        <h2 className="cmd-h">
          Atölye: geceye savunma hazırla{' '}
          <span className="muted small">
            ({crafters > 0 ? `${crafters} kişi atölyede` : 'atölyede kimse yok, iş ilerlemez'}
            {state.craftQueue.length > 0 ? ` · kuyrukta ${state.craftQueue.length} iş` : ''})
          </span>
        </h2>
        <div className="cmd-def-grid">
          {defenseList.map(({ id, recipe, blocker, gain, queued }) => {
            const out = recipe.output;
            const img = out.kind === 'item' ? ITEM_IMAGES[out.item] : undefined;
            return (
              <button
                key={id}
                type="button"
                className="cmd-def-item"
                disabled={!!blocker}
                title={blocker ?? `${recipe.name}: ${Object.entries(recipe.inputs).map(([k, v]) => `${v} ${ITEMS[k as ItemId].name}`).join(', ')} · ${recipe.work} iş`}
                onClick={() => dispatch({ type: 'enqueueCraft', recipeId: id })}
              >
                {img ? <img src={img} alt="" /> : <span className="cmd-def-icon">⛨</span>}
                <span className="cmd-def-name">{recipe.name}</span>
                <span className="cmd-def-gain">{gain > 0 ? `+${gain} savunma` : 'zula / hazırlık'}</span>
                {queued > 0 && <span className="cmd-def-queued">kuyrukta {queued}</span>}
                {blocker && <span className="cmd-def-block">{blocker}</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="link" onClick={onOpenWorkshop}>
          Bütün atölye ve yapılar →
        </button>
      </section>

      <section className="cmd-kitchen" aria-label="Mutfak">
        <h2 className="cmd-h">Mutfak</h2>
        <p className="small">
          {cooks > 0 ? `${cooks} kişi mutfakta: ` : 'Mutfakta kimse yok. '}
          Ham yiyecek {count(state.inventory, 'rawFood')}, sebze {count(state.inventory, 'vegetables')}, kirli su{' '}
          {count(state.inventory, 'dirtyWater')} · hazır yemek {count(state.inventory, 'meal')}, içme suyu {count(state.inventory, 'cleanWater')}.
          {(state.structures.stove ?? 0) === 0 ? ' Ocak yok: aşçı açık ateşte pişirir (fazladan odun yakar). Atölyede ocak kurarsan yahni de pişer.' : ''}
        </p>
      </section>
    </div>
  );
}
