import { GearWarning } from './NightThreat';
import {
  ABUNDANCE_LABELS,
  ARCHETYPES,
  HOSTILITY_NAMES,
  ILLNESS_LABELS,
  ITEMS,
  LOCATIONS,
  LOCATION_IDS,
  canAssignMission,
  routeOpenTo,
  missionOf,
  type NightMission,
  SPECIAL_CONDITION_LABELS,
  TRAITS,
  WOUND_LABELS,
  activeCharacters,
  backpackSlotBreakdown,
  characterPowerBreakdown,
  count,
  describeSimMood,
  fatigueLabel,
  healthLabel,
  hungerLabel,
  thirstLabel,
  isBroken,
  isWinter,
  itemDurability,
  moraleLabel,
  riskLabel,
  simulateScavenge,
  MASTERY,
  SKILLS,
  SKILL_IDS,
  rankProgress,
  skillPerk,
  skillRank,
  type Character,
  type EatChoice,
  type GameState,
  type LocationId,
  type PackChoice,
  type Stance,
  type SearchFocus,
  type ToolChoice,
  type WeaponChoice,
  ammoOf,
  type ItemId,
} from '@kusatma/rules';
import { useState } from 'react';
import { ARCHETYPE_PORTRAITS, ITEM_IMAGES, LOCATION_IMAGES } from '../art';
import { ARMOR_IDS, weaponHint, weaponOptions } from '../weaponsUi';
import type { Dispatch } from '../store';
import { CHARACTER_STORIES } from '../stories';
import { StatIcon } from './icons';
import { ItemThumb } from './ItemMedia';
import { resolveActorGait, resolveActorPose, type ActorPose } from './LivingActors';
import { MissionPicker } from './MissionPicker';
import { SearchFocusPicker } from './SearchFocusPicker';
import { useStory } from './CharacterStory';
import { SurvivorShowcase } from './SurvivorFigure';
import { retargetForMission } from '../plan';
import { Chip, Meter, Segmented } from './ui';

type DayKind = Character['orders']['day']['kind'];
type NightKind = 'sleep' | 'guard' | 'scavenge';

const DAY_BADGE: Record<DayKind, string> = {
  rest: 'Gündüz: Dinleniyor',
  craft: 'Gündüz: Atölyede',
  cook: 'Gündüz: Mutfakta',
  treat: 'Gündüz: Revirde',
  garden: 'Gündüz: Bahçede',
  radio: 'Gündüz: Telsizde',
  water: 'Gündüz: Su taşıyor',
  clearPanels: 'Gündüz: Panel temizliyor',
};

const NIGHT_BADGE: Record<NightKind, string> = {
  sleep: 'Gece: Uyuyacak',
  guard: 'Gece: Nöbette',
  scavenge: 'Gece: Keşifte',
};

export function CharacterCard({
  state,
  c,
  dispatch,
  highlighted,
}: {
  state: GameState;
  c: Character;
  dispatch: Dispatch;
  highlighted?: boolean;
}) {
  const night = c.orders.night;
  const story = useStory();
  const [show3D, setShow3D] = useState(false);
  const [studioPose, setStudioPose] = useState<'auto' | 'guard' | 'craft'>('auto');
  const inv = state.inventory;
  const broken = isBroken(c);
  const simMood = describeSimMood(c, state);
  const keepsake = CHARACTER_STORIES[c.archetype]?.keepsake;
  const activeMates = activeCharacters(state).filter((m) => m.id !== c.id);
  const mateBonds = activeMates
    .map((mate) => {
      const rel = state.relationships.find(
        (r) => (r.charA === c.id && r.charB === mate.id) || (r.charA === mate.id && r.charB === c.id),
      );
      if (!rel) return null;
      const statusLabel =
        rel.status === 'bonded'
          ? 'Kenetlenmiş'
          : rel.status === 'tense'
            ? 'Gergin'
            : rel.status === 'conflicted'
              ? 'Çatışmalı'
              : rel.affinity >= 20
                ? 'Güveniyor'
                : 'Mesafeli';
      const tone: 'good' | 'warn' | 'bad' =
        rel.status === 'bonded' || rel.affinity >= 20
          ? 'good'
          : rel.status === 'conflicted'
            ? 'bad'
            : rel.status === 'tense'
              ? 'warn'
              : 'good';
      return { id: mate.id, name: mate.name.replace(/^Dr\. /, '').split(' ')[0]!, statusLabel, tone };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const activeWeapon: WeaponChoice =
    night.kind === 'scavenge' || night.kind === 'raidPlayer'
      ? night.weapon
      : c.equipment?.weapon && c.equipment.weapon !== 'none'
        ? c.equipment.weapon
        : count(inv, 'rifle') > 0 && count(inv, 'ammo') > 0
          ? 'rifle'
          : count(inv, 'pistol') > 0 && count(inv, 'ammo') > 0
            ? 'pistol'
            : count(inv, 'knife') > 0
              ? 'knife'
              : 'none';

  const activeAmmo = ammoOf(activeWeapon);
  const hasAmmo = activeAmmo ? count(inv, activeAmmo) > 0 : count(inv, 'ammo') > 0;
  const archDef = ARCHETYPES[c.archetype];
  const powerInfo = characterPowerBreakdown(c, activeWeapon, hasAmmo, state);
  const slotInfo = backpackSlotBreakdown(c, state);

  const setNight = (kind: NightKind) => {
    if (kind === 'scavenge') {
      const prev = night.kind === 'scavenge' ? night : null;
      const defaultWeapon: WeaponChoice =
        c.equipment?.weapon && c.equipment.weapon !== 'none'
          ? c.equipment.weapon
          : count(inv, 'knife') > 0
            ? 'knife'
            : 'none';
      dispatch({
        type: 'setNightTask',
        charId: c.id,
        task: {
          kind: 'scavenge',
          locationId: prev?.locationId ?? 'apartment',
          stance: prev?.stance ?? 'cautious',
          weapon: prev?.weapon ?? defaultWeapon,
          focus: prev?.focus,
        },
      });
    } else {
      dispatch({ type: 'setNightTask', charId: c.id, task: { kind } });
    }
  };

  const patchScavenge = (patch: Partial<{ locationId: LocationId; stance: Stance; weapon: WeaponChoice; focus: SearchFocus }>) => {
    if (night.kind !== 'scavenge') return;
    dispatch({ type: 'setNightTask', charId: c.id, task: { ...night, ...patch } });
  };
  const mission: NightMission = missionOf(night);
  const switchMission = (m: NightMission) => {
    if (night.kind !== 'scavenge') return;
    const next = retargetForMission(state, c, night, m);
    if (next) dispatch({ type: 'setNightTask', charId: c.id, task: next });
  };
  const supportAny = LOCATION_IDS.some((l) => canAssignMission(state, l, 'support'));

  const targetLocState =
    night.kind === 'scavenge' ? state.locations.find((l) => l.id === night.locationId) ?? null : null;
  const targetLocDef = night.kind === 'scavenge' ? LOCATIONS[night.locationId] : null;
  const scavengeSim =
    night.kind === 'scavenge'
      ? simulateScavenge(state, c, night.locationId, night.stance, night.weapon, missionOf(night))
      : null;

  const isSmoker = c.traits.includes('smoker');
  const isCoffeeAddict = c.traits.includes('coffeeAddict');
  const isDiabetic = c.traits.includes('diabetic');

  const nightKindDisplay: NightKind = night.kind === 'raidPlayer' ? 'scavenge' : night.kind;

  // Build visual backpack slot cells
  const visualCells: { kind: 'base' | 'bonus' | 'locked'; label: string }[] = [];
  for (let i = 0; i < slotInfo.baseSlots; i++) {
    visualCells.push({ kind: 'base', label: `Temel Çanta Slotu #${i + 1}` });
  }
  const bonusCount = slotInfo.traitBonus + slotInfo.packBonus + slotInfo.toolBonus + slotInfo.masteryBonus;
  for (let i = 0; i < bonusCount; i++) {
    visualCells.push({ kind: 'bonus', label: 'Ekipman, özellik ya da ustalıktan gelen ek yer' });
  }
  for (let i = 0; i < slotInfo.penaltySlots && visualCells.length > 4; i++) {
    const idx = visualCells.length - 1 - i;
    if (idx >= 0) {
      visualCells[idx] = { kind: 'locked', label: 'Yorgunluk / Yara nedeniyle kullanılamayan slot' };
    }
  }

  return (
    <article
      className={`card character ${broken ? 'broken' : ''} ${c.wound > 0 ? 'wounded' : ''} ${highlighted ? 'highlighted-char' : ''}`}
    >
      <header className="dossier-top">
        <div className="portrait-frame">
          <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={`${c.name} — ${archDef.name}`} loading="lazy" />
          {c.wound > 0 && <span className="portrait-pip wound" title={WOUND_LABELS[c.wound]} />}
          {c.illness > 0 && <span className="portrait-pip sick" title={ILLNESS_LABELS[c.illness]} />}
        </div>

        <div className="dossier-meta">
          <div className="dossier-title-row">
            <h3>{c.name}</h3>
            <span className="archetype-tag">{archDef.name}</span>
          </div>
          <div className="muted small mono">
            {archDef.gender} · {c.age} yaş · {c.joinedDay}. günden beri sığınakta
          </div>

          <div className="chips">
            {c.traits.map((t) => (
              <Chip
                key={t}
                tone={TRAITS[t].kind === 'positive' ? 'good' : TRAITS[t].kind === 'negative' ? 'bad' : 'warn'}
                title={TRAITS[t].description}
              >
                {TRAITS[t].name}
              </Chip>
            ))}
            {c.wound > 0 && <Chip tone="bad">{WOUND_LABELS[c.wound]}</Chip>}
            {c.illness > 0 && <Chip tone="warn">{ILLNESS_LABELS[c.illness]}</Chip>}
            {c.specialCondition && c.specialCondition !== 'none' && (
              <Chip tone="bad">{SPECIAL_CONDITION_LABELS[c.specialCondition]}</Chip>
            )}
          </div>
          {c.traits.length > 0 && (
            <ul className="trait-absent small" aria-label="Sen yokken ne yapar">
              {c.traits.map((t) => (
                <li key={t}>
                  <strong>{TRAITS[t].name}</strong>
                  <span>{TRAITS[t].description}</span>
                  <em>Sen yokken: {TRAITS[t].absent}</em>
                </li>
              ))}
            </ul>
          )}

          <div className="tactical-pills">
            <span
              title={`Temel Güç: ${powerInfo.basePower10}/10 · Silah: +${powerInfo.weaponBonus} · Zırh: +${powerInfo.armorBonus} · Ceza: -${powerInfo.penalty}`}
            >
              <StatIcon kind="combat" size={13} /> Güç:{' '}
              <strong>{powerInfo.equippedPower10.toFixed(1)}</strong>{' '}
              <span className="muted mono">({powerInfo.basePower10}/10)</span>
            </span>
            <span
              title={`Temel Çanta: ${slotInfo.baseSlots} slot · Sırt Çantası: +${slotInfo.packBonus} · Özellik/Alet: +${slotInfo.traitBonus + slotInfo.toolBonus} · Yorgunluk/Yara: -${slotInfo.penaltySlots}`}
            >
              <StatIcon kind="carry" size={13} /> Çanta: <strong>{slotInfo.totalSlots} yer</strong>
            </span>
            {isSmoker && (
              <span className={count(inv, 'cigarettes') === 0 ? 'bad-text' : ''} title="Sigara bağımlılığı için günlük stok">
                <img className="mini-item-icon" src={ITEM_IMAGES.cigarettes} alt="" /> {count(inv, 'cigarettes')}
              </span>
            )}
            {isCoffeeAddict && (
              <span className={count(inv, 'coffee') === 0 ? 'bad-text' : ''} title="Kahve bağımlılığı için günlük stok">
                <img className="mini-item-icon" src={ITEM_IMAGES.coffee} alt="" /> {count(inv, 'coffee')}
              </span>
            )}
            {isDiabetic && (
              <span className={count(inv, 'insulin') === 0 ? 'bad-text' : 'good-text'} title="Diyabet için insülin stoğu">
                İnsülin: {count(inv, 'insulin')}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Visual Backpack Inventory Slot Grid & Combat Power Bar */}
      <div className="backpack-slot-panel">
        <div className="backpack-slot-header">
          <span className="mono small">
            Çanta (taşıyabileceği ganimet):{' '}
            <strong>
              {slotInfo.totalSlots} / {slotInfo.maxPotentialSlots} yer
            </strong>
          </span>
          <span className="mono small muted">
            Temel {slotInfo.baseSlots}
            {slotInfo.packBonus > 0 ? ` + Çanta ${slotInfo.packBonus}` : ''}
            {slotInfo.traitBonus + slotInfo.toolBonus > 0 ? ` + Bonus ${slotInfo.traitBonus + slotInfo.toolBonus}` : ''}
            {slotInfo.masteryBonus > 0 ? ` + Ustalık ${slotInfo.masteryBonus}` : ''}
            {slotInfo.penaltySlots > 0 ? ` − Kayıp ${slotInfo.penaltySlots}` : ''}
          </span>
        </div>
        <div className="backpack-slot-grid" aria-label="Çanta envanter slotları">
          {visualCells.map((cell, idx) => (
            <span
              key={idx}
              className={`backpack-slot-cell ${cell.kind}`}
              title={`${idx + 1}. Slot — ${cell.label}`}
            >
              {cell.kind === 'locked' ? '✕' : idx + 1}
            </span>
          ))}
        </div>
        <div className="backpack-specialty-note small muted">
          Uzmanlık: <strong className="good-text">{archDef.scavengeSpecialty}</strong>
        </div>
      </div>

      <div className="sim-persona-card" aria-label="Sim kişilik ve ruh hali">
        <div className="sim-persona-head">
          <span className="sim-temperament mono small">{simMood.temperament}</span>
          <Chip tone={simMood.tone}>{simMood.label}</Chip>
        </div>
        <p className="sim-thought">“{simMood.thought}”</p>
        <div className="sim-persona-foot small muted">
          {keepsake && (
            <span className="sim-keepsake" title="Sığınağa gelirken yanında getirdiği kişisel yadigâr">
              ✦ Yadigâr: <strong>{keepsake}</strong>
            </span>
          )}
          {mateBonds.length > 0 && (
            <span className="sim-bonds">
              Bağlar:{' '}
              {mateBonds.map((b) => (
                <em key={b.id} className={`sim-bond-pill tone-${b.tone}`}>
                  {b.name}: {b.statusLabel}
                </em>
              ))}
            </span>
          )}
        </div>
      </div>

      <div className="backstory-row">
        <blockquote className="backstory">“{c.backstory}”</blockquote>
        <div className="dossier-story-btns">
          <button
            type="button"
            className={`small ${show3D ? 'primary' : ''}`}
            onClick={() => setShow3D((v) => !v)}
            aria-expanded={show3D}
          >
            {show3D ? '3B Kapat' : '⟲ 3B Vitrin'}
          </button>
          <button type="button" className="small story-open" onClick={() => story.open(c)}>
            <span aria-hidden="true">✎</span> Hikâyesi
          </button>
        </div>
      </div>
      {show3D && (
        <div className="dossier-3d-stage">
          <SurvivorShowcase
            key={`${c.id}_${studioPose}`}
            className="dossier-showcase"
            character={c}
            pose={
              studioPose === 'guard'
                ? 'guard'
                : studioPose === 'craft'
                  ? 'craft'
                  : (() => {
                      const rp = resolveActorPose(c, false, false, state);
                      return (rp === 'walk' || rp === 'climb' ? 'rest' : rp) as ActorPose;
                    })()
            }
            gait={resolveActorGait(c)}
            winter={isWinter(state)}
            fallback={<img src={ARCHETYPE_PORTRAITS[c.archetype]} alt={c.name} />}
          />
          <div className="dossier-3d-controls">
            <span className="mono small muted">360° 3B Sim Tiplemesi &amp; Donanım</span>
            <div className="dossier-pose-pills" role="group" aria-label="3B duruş önizleme">
              <button
                type="button"
                className={`small ${studioPose === 'auto' ? 'primary' : ''}`}
                onClick={() => setStudioPose('auto')}
              >
                Doğal Duruş
              </button>
              <button
                type="button"
                className={`small ${studioPose === 'craft' ? 'primary' : ''}`}
                onClick={() => setStudioPose('craft')}
              >
                İş / Atölye
              </button>
              <button
                type="button"
                className={`small ${studioPose === 'guard' ? 'primary' : ''}`}
                onClick={() => setStudioPose('guard')}
              >
                Nöbet / Silah
              </button>
            </div>
          </div>
        </div>
      )}
      {story.node}

      <div className="archetype-notes">
        <span className="good-text">+ {archDef.strength}</span>
        {archDef.weakness !== '—' && (
          <span className="muted"> · − {archDef.weakness}</span>
        )}
      </div>

      <MasteryBlock c={c} />

      <div className="meters">
        <Meter label="Açlık" value={c.hunger} invert text={hungerLabel(c.hunger)} icon={<StatIcon kind="hunger" size={13} />} />
        <Meter label="Susuzluk" value={c.thirst} invert text={thirstLabel(c.thirst)} icon={<StatIcon kind="thirst" size={13} />} />
        <Meter
          label="Yorgunluk"
          value={c.fatigue}
          invert
          text={fatigueLabel(c.fatigue)}
          icon={<StatIcon kind="fatigue" size={13} />}
        />
        <Meter label="Sağlık" value={c.health} text={healthLabel(c.health)} icon={<StatIcon kind="health" size={13} />} />
        <Meter label="Moral" value={c.morale} text={moraleLabel(c.morale)} icon={<StatIcon kind="morale" size={13} />} />
      </div>

      {broken && (
        <div className="broken-banner">
          Morali çökmüş ({c.brokenDays}. gün). Emirleri yerine getirmiyor ve keşfe çıkmıyor. Ağrı kesici veya bağış ile moralini
          toparlamalısın.
        </div>
      )}

      {/* Character Equipment Loadout Slots (4 Slots: Weapon, Armor, Tool, Backpack) */}
      <div className="equipment-slots-bar four-slots">
        <div className="equip-slot">
          <span className="mono small muted">Silah</span>
          <select
            value={c.equipment?.weapon ?? 'none'}
            onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'weapon', value: e.target.value })}
          >
            <option value="none">Silahsız</option>
            {weaponOptions(state, { onlyOwned: true })
              .filter((o) => o.value !== 'none')
              .map((o) => (
                <option key={o.value} value={o.value} title={weaponHint(o.value)}>
                  {ITEMS[o.value as ItemId].name} (%{itemDurability(state, o.value as ItemId)})
                </option>
              ))}
          </select>
        </div>

        <div className="equip-slot">
          <span className="mono small muted">Zırh</span>
          <select
            value={c.equipment?.armor ?? 'none'}
            onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'armor', value: e.target.value })}
          >
            <option value="none">Zırhsız</option>
            {ARMOR_IDS.filter((a) => count(inv, a) > 0).map((a) => (
              <option key={a} value={a}>
                {ITEMS[a].name} (%{itemDurability(state, a)})
              </option>
            ))}
          </select>
        </div>

        <div className="equip-slot">
          <span className="mono small muted">Alet (+Slot)</span>
          <select
            value={c.equipment?.tool ?? 'none'}
            onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'tool', value: e.target.value as ToolChoice })}
          >
            <option value="none">Yok</option>
            {count(inv, 'crowbar') > 0 && <option value="crowbar">Levye (+1 Slot · %{itemDurability(state, 'crowbar')})</option>}
            {count(inv, 'lockpick') > 0 && <option value="lockpick">Maymuncuk (%{itemDurability(state, 'lockpick')})</option>}
            {count(inv, 'flashlight') > 0 && (
              <option value="flashlight">El Feneri (+1 Slot · %{itemDurability(state, 'flashlight')})</option>
            )}
            {count(inv, 'shovel') > 0 && <option value="shovel">Kürek (+1 Slot · %{itemDurability(state, 'shovel')})</option>}
            {count(inv, 'nightScope') > 0 && (
              <option value="nightScope">Gece Dürbünü (baskında gizlilik · %{itemDurability(state, 'nightScope')})</option>
            )}
          </select>
        </div>

        <div className="equip-slot">
          <span className="mono small muted">Sırt Çantası</span>
          <select
            value={c.equipment?.pack ?? 'none'}
            onChange={(e) => dispatch({ type: 'setEquipment', charId: c.id, slot: 'pack', value: e.target.value as PackChoice })}
          >
            <option value="none">Standart ({archDef.baseBackpackSlots} slot)</option>
            {count(inv, 'tacticalPack') > 0 && (
              <option value="tacticalPack">Takviyeli Çanta (+3 Slot)</option>
            )}
          </select>
        </div>
      </div>

      <div className="orders">
        <div className="order-status-bar">
          <span>
            <StatIcon kind="day" size={13} /> {DAY_BADGE[c.orders.day.kind]}
          </span>
          <span className={nightKindDisplay === 'scavenge' ? 'accent-text' : nightKindDisplay === 'guard' ? 'good-text' : ''}>
            <StatIcon kind="night" size={13} /> {NIGHT_BADGE[nightKindDisplay]}
          </span>
        </div>

        <div className="order">
          <span className="order-label">Gündüz</span>
          <Segmented<DayKind>
            value={c.orders.day.kind}
            options={[
              { value: 'rest', label: 'Dinlen' },
              { value: 'craft', label: 'Atölye' },
              { value: 'treat', label: 'Revir' },
              { value: 'garden', label: 'Bahçe', disabled: (state.structures.garden ?? 0) === 0 },
              { value: 'radio', label: 'Telsiz', disabled: (state.structures.radio ?? 0) === 0 },
              { value: 'water', label: 'Su taşı' },
            ]}
            onChange={(kind) => dispatch({ type: 'setDayTask', charId: c.id, task: { kind } })}
          />
        </div>

        <div className="order">
          <span className="order-label">Gece</span>
          <Segmented<NightKind>
            value={nightKindDisplay}
            options={[
              { value: 'sleep', label: 'Uyu' },
              { value: 'guard', label: 'Nöbet tut' },
              { value: 'scavenge', label: 'Keşfe çık' },
            ]}
            onChange={setNight}
          />
        </div>

        {night.kind === 'scavenge' && (
          <div className="order">
            <span className="order-label">Görev</span>
            <MissionPicker value={mission} onChange={switchMission} supportEnabled={supportAny} />
          </div>
        )}

        {night.kind === 'scavenge' && targetLocDef && scavengeSim && (
          <div className="scavenge-box">
            <div className="scavenge-preview">
              <img src={LOCATION_IMAGES[night.locationId]} alt={targetLocDef.name} loading="lazy" />
              <div className="scavenge-preview-info">
                <select
                  value={night.locationId}
                  onChange={(e) => patchScavenge({ locationId: e.target.value as LocationId })}
                >
                  {LOCATION_IDS.map((id) => {
                    const bridgeOk = canAssignMission(state, id, mission);
                    const fog = state.districts?.[LOCATIONS[id].district]?.fog ?? 'scouted';
                    if (fog === 'hidden') {
                      return (
                        <option key={id} value={id} disabled>
                          Bilinmeyen bölge [Sis]
                        </option>
                      );
                    }
                    return (
                      <option key={id} value={id} disabled={!bridgeOk}>
                        {LOCATIONS[id].name} · {fog === 'rumored' ? 'Keşfedilmedi' : `Risk: ${riskLabel(LOCATIONS[id].risk)}`}
                        {!bridgeOk
                          ? !routeOpenTo(state, id)
                            ? ' [Karla kapalı]'
                            : mission === 'support'
                              ? ' [Cephe yok]'
                              : ' [Köprü Kapalı]'
                          : ''}
                      </option>
                    );
                  })}
                </select>
                <div className="chips">
                  <Chip tone={targetLocDef.risk < 0.2 ? 'good' : targetLocDef.risk < 0.4 ? 'warn' : 'bad'}>
                    Risk: {riskLabel(targetLocDef.risk)}
                  </Chip>
                  <Chip tone={targetLocDef.hostility === 'vulnerable' ? 'warn' : 'neutral'}>
                    {HOSTILITY_NAMES[targetLocDef.hostility]}
                  </Chip>
                  {targetLocDef.recommendedTool && targetLocDef.recommendedTool !== 'none' && (
                    <Chip tone={c.equipment.tool === targetLocDef.recommendedTool ? 'good' : 'neutral'}>
                      Önerilen: {ITEMS[targetLocDef.recommendedTool].name}
                    </Chip>
                  )}
                  {targetLocState?.lastSeenAbundance && (
                    <Chip tone="neutral">Stok: {ABUNDANCE_LABELS[targetLocState.lastSeenAbundance]}</Chip>
                  )}
                  {scavengeSim.intel && <Chip tone="good">👁 Gözcü notları</Chip>}
                  {scavengeSim.partners > 0 && <Chip tone="good">Ekip: {scavengeSim.partners + 1} kişi</Chip>}
                </div>
              </div>
            </div>

            {mission !== 'scout' && (
              <Segmented<Stance>
                value={night.stance}
                options={[
                  { value: 'cautious', label: 'Temkinli duruş' },
                  { value: 'aggressive', label: 'Agresif duruş' },
                ]}
                onChange={(stance) => patchScavenge({ stance })}
              />
            )}

            {mission === 'search' && (
              <SearchFocusPicker
                state={state}
                locationId={night.locationId}
                value={night.focus ?? 'any'}
                intel={scavengeSim?.intel ?? false}
                onChange={(focus) => patchScavenge({ focus })}
              />
            )}

            <div className="loadout-row">
              <Segmented<WeaponChoice>
                value={night.weapon}
                options={weaponOptions(state)}
                onChange={(weapon) => patchScavenge({ weapon })}
              />
            </div>

            <GearWarning sim={scavengeSim} />
            {/* Live Tactical Scavenge & Backpack Simulator */}
            <div className="tactical-sim-box">
              <div className="tactical-sim-head">
                <span className="mono small">TAKTİK KEŞİF &amp; ÇANTA SİMÜLASYONU</span>
                <span className={`mono small ${scavengeSim.overallSuccessPct >= 75 ? 'good-text' : scavengeSim.overallSuccessPct >= 50 ? 'warn-text' : 'bad-text'}`}>
                  Başarı Olasılığı: %{scavengeSim.overallSuccessPct}
                </span>
              </div>
              <div className="tactical-sim-grid">
                <div className="sim-stat">
                  <span className="muted small">Sessiz Sızma</span>
                  <strong className="mono">%{scavengeSim.stealthSuccessPct}</strong>
                </div>
                <div className="sim-stat">
                  <span className="muted small">Çatışma Üstünlüğü</span>
                  <strong className={`mono ${scavengeSim.combatWinPct >= 65 ? 'good-text' : 'warn-text'}`}>
                    %{scavengeSim.combatWinPct} ({scavengeSim.combatScore} vs {scavengeSim.enemyThreatScore})
                  </strong>
                </div>
                <div className="sim-stat">
                  <span className="muted small">Yaralanma Riski</span>
                  <strong className={`mono ${scavengeSim.injuryRiskPct <= 20 ? 'good-text' : scavengeSim.injuryRiskPct <= 45 ? 'warn-text' : 'bad-text'}`}>
                    %{scavengeSim.injuryRiskPct}
                  </strong>
                </div>
                <div className="sim-stat">
                  <span className="muted small">{mission === 'search' ? 'Beklenen Ganimet' : 'Kazanç'}</span>
                  <strong className="mono good-text">
                    {mission === 'search'
                      ? `${scavengeSim.expectedLootMin}–${scavengeSim.expectedLootMax} birim (${scavengeSim.effectiveSlots} slot)${scavengeSim.intel ? ' · notlu' : ''}`
                      : mission === 'scout'
                        ? 'Ganimet yok · gözcü notları'
                        : 'Hakimiyet ve itibar'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="loadout-extras">
              {(() => {
                const ammo = ammoOf(night.weapon);
                if (!ammo) return null;
                const n = count(inv, ammo);
                return (
                  <span className={`small ${n > 0 ? 'good-text' : 'warn-text'}`}>
                    <img className="mini-item-icon" src={ITEM_IMAGES[ammo]} alt="" />{' '}
                    {n > 0 ? `${ITEMS[ammo].name} hazır (${n})` : `${ITEMS[ammo].name} yok (silah tam güç vermez)`}
                  </span>
                );
              })()}
              {c.equipment.tool !== 'none' && (
                <span className="small good-text">
                  Kuşanılan Alet: {ITEMS[c.equipment.tool].name}
                  {scavengeSim.hasRecommendedTool ? ' (+2 Bölge Uyum Slotu!)' : ' (+1 Çanta Slotu)'}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="order">
          <span className="order-label">Hemen Ver</span>
          <div className="ration-picker">
            {(
              [
                { item: 'meal' as const, label: 'Sıcak Yemek', relief: '−45 açlık, +3 moral' },
                { item: 'canned' as const, label: 'Konserve', relief: '−35 açlık' },
                { item: 'vegetables' as const, label: 'Taze Sebze', relief: '−30 açlık, +3 sağlık' },
                { item: 'rawFood' as const, label: 'Çiğ Gıda', relief: '−20 açlık' },
                { item: 'cleanWater' as const, label: 'İçme Suyu', relief: '−50 susuzluk' },
                { item: 'dirtyWater' as const, label: 'Ham Su', relief: '−50 susuzluk, kaynatmak yakıt harcar' },
              ] as const
            ).map((opt) => {
              const qty = count(inv, opt.item);
              const isWater = opt.item === 'cleanWater' || opt.item === 'dirtyWater';
              const urgent = isWater ? c.thirst >= 50 : c.hunger >= 50;
              return (
                <button
                  key={opt.item}
                  type="button"
                  disabled={qty <= 0}
                  title={`${opt.label} hemen ver (${opt.relief}, stok: ${qty})`}
                  className={`ration-btn ${qty > 0 && urgent ? 'active' : ''}`}
                  onClick={() => dispatch({ type: 'useItem', item: opt.item, charId: c.id })}
                >
                  <ItemThumb item={opt.item} size={24} dimmed={qty === 0} />
                  <span className="mono">
                    {opt.label} ({qty})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="order">
          <span className="order-label">Tayın</span>
          <div className="ration-picker">
            {(
              [
                {
                  value: 'auto',
                  label: 'Oto',
                  title: `Mutfaktaki tayın düzenine göre (${{ generous: 'doyurucu', measured: 'ölçülü', strict: 'kısıntı' }[state.rationPolicy ?? 'measured']}) en iyi yemekten yer`,
                },
                { value: 'none', label: 'Yok', title: 'Bugün yemek verilmesin' },
                { value: 'meal', item: 'meal' as const, title: `Pişmiş yemek (+45 tok, stok: ${count(inv, 'meal')})` },
                { value: 'canned', item: 'canned' as const, title: `Konserve (+35 tok, stok: ${count(inv, 'canned')})` },
                {
                  value: 'vegetables',
                  item: 'vegetables' as const,
                  title: `Taze sebze (+30 tok, +sağlık, stok: ${count(inv, 'vegetables')})`,
                },
                { value: 'rawFood', item: 'rawFood' as const, title: `Çiğ yiyecek (+20 tok, stok: ${count(inv, 'rawFood')})` },
              ] as { value: EatChoice; label?: string; item?: 'meal' | 'canned' | 'vegetables' | 'rawFood'; title: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                title={opt.title}
                className={`ration-btn ${c.orders.eat === opt.value ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'setEat', charId: c.id, eat: opt.value })}
              >
                {opt.item ? (
                  <>
                    <ItemThumb item={opt.item} size={24} dimmed={count(inv, opt.item) === 0} />
                    <span className="mono">{count(inv, opt.item)}</span>
                  </>
                ) : (
                  <span>{opt.label}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="order">
          <span className="order-label">Revir</span>
          <Segmented<'auto' | 'none'>
            value={c.orders.medicine}
            options={[
              {
                value: 'auto',
                label: (
                  <span className="inline-icon">
                    Oto Tedavi ({count(inv, 'bandage') + count(inv, 'sterileKit')} Sargı/Kit ·{' '}
                    {count(inv, 'meds') + count(inv, 'antibiotics')} İlaç)
                  </span>
                ),
                title: 'Yara, enfeksiyon veya diyabet varsa uygun tıbbi malzemeyi otomatik kullanır',
              },
              { value: 'none', label: 'Sakla' },
            ]}
            onChange={(medicine) => dispatch({ type: 'setMedicine', charId: c.id, medicine })}
          />
        </div>
      </div>
    </article>
  );
}

/** Ustalık: beş işteki basamak, sonraki basamağa kalan ve kazandırdığı. */
function MasteryBlock({ c }: { c: Character }) {
  return (
    <div className="mastery-block">
      <div className="mastery-head">
        <strong>Ustalık</strong>
        <span className="small muted">Aynı işi yaptıkça ustalaşır; usta biriyle çalışırsa iki kat hızlı öğrenir.</span>
      </div>
      <ul className="mastery-list">
        {SKILL_IDS.map((id) => {
          const rank = skillRank(c, id);
          const prog = rankProgress(c, id);
          const pct = prog ? Math.round((prog.have / prog.need) * 100) : 100;
          return (
            <li key={id} className={`mastery-row rank-${rank}`}>
              <span className="mastery-name">{SKILLS[id].name}</span>
              <span className="mastery-rank">{MASTERY.rankNames[rank]}</span>
              <span className="mastery-track" title={prog ? `Sonraki basamağa ${prog.need - prog.have} gün/gece` : 'En üst basamak'}>
                <i style={{ width: `${pct}%` }} />
              </span>
              <span className="mastery-perk small muted">{rank > 0 ? skillPerk(id, rank) : prog ? `${prog.need - prog.have} gün sonra: ${skillPerk(id, 1)}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
