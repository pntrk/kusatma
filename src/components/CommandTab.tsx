/**
 * Komuta: oyunun ana ekranı. Tek bakışta günün iş bölümü, gecenin planı, saldırı ve savunma puanı.
 *
 * - Gündüz: her kişiye tek dokunuşla iş (mutfak, atölye, su, revir, bahçe, telsiz, dinlen).
 * - Gece: uyku, nöbet, yağma (istikamet, tavır, arama önceliği) ya da başka sığınağa baskın.
 *   Dışarı çıkanın silahı, zırhı, aleti, çantası ve baskında yanına aldığı molotof/patlayıcı burada.
 * - Savunma: sığınağın bu geceki savunma puanı ve atölyede gündüzden hazırlanacak savunma eşyaları.
 */
import {
  ARCHETYPES,
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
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
  type GameAction,
  type GameState,
  type ItemId,
  type LocationId,
  type NightTask,
  type SearchFocus,
  type SharedRaidTarget,
  type WeaponChoice,
} from '@kusatma/rules';
import { useMemo } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES } from '../art';
import { ARMOR_IDS, weaponOptions } from '../weaponsUi';
import type { Dispatch } from '../store';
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
  { kind: 'scavenge', label: 'Yağma', hint: 'Şehirde bir mekâna gider, çantasını doldurup döner.' },
  { kind: 'raidPlayer', label: 'Baskın', hint: 'Başka bir sığınağa baskın yapar.' },
];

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

function bestKnownLocation(state: GameState): LocationId | null {
  const known = LOCATION_IDS.filter((id) => canTargetLocation(state, id));
  return known.sort((a, b) => LOCATIONS[a].risk - LOCATIONS[b].risk)[0] ?? null;
}

function nightWeapon(c: Character): WeaponChoice {
  const t = c.orders.night;
  return t.kind === 'scavenge' || t.kind === 'raidPlayer' ? t.weapon : c.equipment.weapon;
}

function ScoreBadge({ label, value, tone }: { label: string; value: number; tone: 'def' | 'atk' }) {
  return (
    <div className={`cmd-score cmd-score-${tone}`}>
      <span className="cmd-score-label">{label}</span>
      <strong className="cmd-score-value">{value.toFixed(1)}</strong>
      <span className="cmd-score-tier">{scoreLabel(value)}</span>
    </div>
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
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind: 'scavenge', locationId: loc, stance: 'cautious', weapon, focus: 'any' } });
    } else {
      const open = targets.filter((t) => !t.pact && t.shieldTurnsLeft === 0);
      const pick = [...open].sort((a, b) => (a.defenseScore ?? 0) - (b.defenseScore ?? 0))[0] ?? targets[0];
      if (!pick) return;
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind: 'raidPlayer', targetPlayerId: pick.id, weapon } });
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
        <div className="cmd-atk" title="Saldırı puanı: silah, zırh, alet ve kişinin gücü">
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
                title={j.kind === 'raidPlayer' && targets.length === 0 ? 'Şehirde baskın yapılabilecek sığınak yok.' : j.hint}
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
                  {LOCATIONS[id].name} · risk %{Math.round(LOCATIONS[id].risk * 100)}
                </option>
              ))}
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
            <select value={night.targetPlayerId} onChange={(e) => patchNight({ targetPlayerId: e.target.value })}>
              {targets.map((t) => (
                <option key={t.id} value={t.id} disabled={!!t.pact || t.shieldTurnsLeft > 0}>
                  {t.name} · savunma {t.defenseScore?.toFixed(1) ?? '?'}
                  {t.pact ? ' · anlaşmalı' : t.shieldTurnsLeft > 0 ? ` · kalkan ${t.shieldTurnsLeft} tur` : ''}
                </option>
              ))}
            </select>
          </label>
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
          {target && (
            <p className="cmd-odds">
              Saldırı <strong>{atk.toFixed(1)}</strong> ↔ savunma <strong>{target.defenseScore?.toFixed(1) ?? '?'}</strong> (ev avantajıyla ×
              {PVP_RAID.homeAdvantage}) · tahmini kazanma <strong>%{raidOdds(atk, target.defenseScore ?? 0, PVP_RAID.homeAdvantage)}</strong>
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
  dispatch,
  dispatchMany,
  onOpenWorkshop,
  onOpenCity,
}: {
  state: GameState;
  dispatch: Dispatch;
  dispatchMany: (a: GameAction[]) => number;
  onOpenWorkshop: () => void;
  onOpenCity: () => void;
}) {
  const crew = activeCharacters(state);
  const targets = state.sharedCity?.targets ?? [];
  const def = useMemo(() => defenseBreakdown(state), [state]);
  const spots = useMemo(() => assignSleepSpots(state.characters, state.structures), [state.characters, state.structures]);
  const crafters = crew.filter((c) => c.orders.day.kind === 'craft' && !isBroken(c)).length;
  const cooks = crew.filter((c) => c.orders.day.kind === 'cook' && !isBroken(c)).length;
  const raiders = crew.filter((c) => c.orders.night.kind === 'raidPlayer');
  const totalAtk = raiders.reduce((n, c) => n + attackScore(state, c), 0);

  const defenseList = DEFENSE_RECIPES.filter((id) => RECIPES_BY_ID[id]).map((id) => ({
    id,
    recipe: RECIPES_BY_ID[id]!,
    blocker: craftBlocker(state, id),
    gain: defenseGain(state, id),
    queued: state.craftQueue.filter((j) => j.recipeId === id).length,
  }));

  return (
    <div className="cmd">
      <section className="cmd-scores" aria-label="Saldırı ve savunma">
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
        {raiders.length > 0 && <ScoreBadge label="Baskın saldırısı" value={totalAtk} tone="atk" />}
      </section>

      {def.guards === 0 && def.home > 0 && (
        <p className="cmd-warn">Bu gece kimse nöbet tutmuyor: baskın gelirse uyuyanlar geç uyanır.</p>
      )}
      {def.home === 0 && <p className="cmd-warn">Bu gece evde kimse kalmıyor: sığınak savunmasız.</p>}

      <section className="cmd-crew" aria-label="Ekip emirleri">
        <h2 className="cmd-h">
          Ekip <span className="muted small">({crew.length}/{maxCharacters(state.xp)} kişi · en çok 3)</span>
        </h2>
        <div className="cmd-crew-grid">
          {crew.map((c) => (
            <CrewOrders key={c.id} state={state} c={c} dispatch={dispatch} dispatchMany={dispatchMany} targets={targets} />
          ))}
        </div>
      </section>

      <section className="cmd-night-plan" aria-label="Nöbet ve uyku">
        <h2 className="cmd-h">Nöbet ve uyku</h2>
        <ul className="cmd-list">
          {crew.map((c) => {
            const t = c.orders.night;
            const where =
              t.kind === 'guard'
                ? 'Kapıda nöbette'
                : t.kind === 'sleep'
                  ? `${SLEEP_AT[spots[c.id] ?? 'floor']} uyuyor`
                  : t.kind === 'scavenge'
                    ? `${LOCATIONS[t.locationId].name} yolunda`
                    : `${targets.find((x) => x.id === t.targetPlayerId)?.name ?? 'Baskında'}`;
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

      {targets.length > 0 && (
        <section className="cmd-city" aria-label="Şehirdeki sığınaklar">
          <h2 className="cmd-h">Şehirdeki sığınaklar</h2>
          <table className="cmd-table">
            <thead>
              <tr>
                <th>Sığınak</th>
                <th>Savunma</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {[...targets]
                .sort((a, b) => (a.defenseScore ?? 0) - (b.defenseScore ?? 0))
                .map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td className="mono">
                      {t.defenseScore?.toFixed(1) ?? '?'} <span className="muted small">{scoreLabel(t.defenseScore ?? 0)}</span>
                    </td>
                    <td className="small">
                      {t.pact ? 'Anlaşmalı' : t.shieldTurnsLeft > 0 ? `Kalkan ${t.shieldTurnsLeft} tur` : 'Baskına açık'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          <button type="button" className="link" onClick={onOpenCity}>
            Harita, pazar ve anlaşmalar →
          </button>
        </section>
      )}
    </div>
  );
}
