import { useMemo, useState } from 'react';
import {
  DISTRICTS,
  ITEMS,
  NIGHT_STANCE_INFO,
  RAID,
  RECIPES_BY_ID,
  WEAPONS,
  WEAPON_IDS,
  activeCharacters,
  allocateWeapons,
  count,
  craftBlocker,
  defenseTier,
  entryStrength,
  hasRivalIntel,
  homeSnapshot,
  isBroken,
  previewRivalRaid,
  rivalRaidBlocker,
  rivalSnapshot,
  simulateNightDefense,
  type Character,
  type GameAction,
  type GameState,
  type ItemId,
  type NightStance,
  type RivalShelter,
  type WeaponChoice,
  exposureReasons,
} from '@kusatma/rules';
import { ARCHETYPE_PORTRAITS } from '../art';
import type { Dispatch } from '../store';
import { weaponHint, weaponOptions } from '../weaponsUi';
import { ItemThumb } from './ItemMedia';

const TIER_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Sivil grup',
  2: 'Silahlı grup',
  3: 'Tahkimatlı karargâh',
};

function grudgeLabel(r: RivalShelter): { text: string; tone: 'good' | 'warn' | 'bad' | 'neutral' } {
  if (!r.knowsYou) return { text: r.grudge > 0 ? 'Saldırganı bilmiyorlar' : 'Seni tanımıyorlar', tone: 'neutral' };
  if (r.grudge >= RAID.grudge.retaliate) return { text: 'İntikam peşinde', tone: 'bad' };
  if (r.grudge >= 20) return { text: 'Sana kin besliyor', tone: 'warn' };
  return { text: 'Seni tanıyorlar', tone: 'good' };
}

const STANCES: NightStance[] = ['none', 'watch', 'hide', 'ambush'];

/** Gece duruşu: baskına karşı o geceki hazırlık. Değiştirilene kadar her gece sürer. */
export function StancePicker({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const current = state.nightStance ?? 'none';
  return (
    <div className="dp-stance" role="radiogroup" aria-label="Gece duruşu">
      <span className="dp-stance-label small">Gece duruşu</span>
      <div className="dp-stance-row">
        {STANCES.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={current === s}
            className={`small ${current === s ? 'is-on' : ''}`}
            onClick={() => dispatch({ type: 'setNightStance', stance: s })}
          >
            {NIGHT_STANCE_INFO[s].name}
          </button>
        ))}
      </div>
      <p className="small muted dp-stance-note">
        {NIGHT_STANCE_INFO[current].short} Rakipler bunu yalnız gözetleyerek öğrenir.
      </p>
    </div>
  );
}

/** Sığınak ekranındaki savunma özeti: kapı, tuzaklar, nöbet ve zula. */
export function DefensePanel({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const sim = simulateNightDefense(state);
  const snap = homeSnapshot(state, allocateWeapons(state));
  const threats = (state.rivals ?? []).filter((r) => r.knowsYou && r.grudge >= 20);
  const builds: { recipe: string; have: number; label: string }[] = [
    { recipe: 'build_steelDoor', have: state.structures.steelDoor ?? 0, label: 'Çelik kapı' },
    { recipe: 'build_barricade', have: state.structures.barricade ?? 0, label: 'Barikat' },
    { recipe: 'build_hiddenStash', have: state.structures.hiddenStash ?? 0, label: 'Gizli zula' },
    { recipe: 'craft_barbedWire', have: count(state.inventory, 'barbedWire'), label: 'Dikenli tel' },
    { recipe: 'craft_bearTrap', have: count(state.inventory, 'bearTrap'), label: 'Ayı kapanı' },
    { recipe: 'craft_molotov', have: count(state.inventory, 'molotov'), label: 'Molotof' },
  ];
  const tone = sim.repelSuccessPct >= 65 ? 'good' : sim.repelSuccessPct >= 40 ? 'warn' : 'bad';
  const stealTone = sim.expectedMaxStolen === 0 ? 'good' : sim.stealReductionPct >= 50 ? 'warn' : 'bad';
  return (
    <details className="card defense-panel" open>
      <summary>
        <span className="dp-title">🛡 Gece savunması</span>
        <span className="dp-sum">
          Baskın riski %{sim.raidChancePct} · <span className={`${tone}-text`}>püskürtme %{sim.repelSuccessPct}</span>
        </span>
      </summary>
      {exposureReasons(state).length > 0 && (
        <p className="dp-exposure small">
          Sığınak göze batıyor:{' '}
          {exposureReasons(state)
            .map((r) => `${r.label} (+%${Math.round(r.add * 100)})`)
            .join(' · ')}
        </p>
      )}
      <StancePicker state={state} dispatch={dispatch} />
      <div className="dp-grid">
        <div className="dp-stat">
          <span>Giriş</span>
          <strong className={sim.entry >= sim.raiderBreach ? 'good-text' : 'warn-text'}>
            {sim.entry} / {sim.raiderBreach}
          </strong>
          <em>kapı+barikat / yağmacı kırma gücü</em>
        </div>
        <div className="dp-stat">
          <span>Fark etme</span>
          <strong>%{sim.detectPct}</strong>
          <em>{sim.entry > sim.raiderBreach ? 'kapıyı zorlamak herkesi uyandırır' : 'nöbet, alarm, projektör'}</em>
        </div>
        <div className="dp-stat">
          <span>Savunma gücü</span>
          <strong>{sim.defenseScore}</strong>
          <em>
            ortalama yağmacı {sim.threatMin}–{sim.threatMax}
          </em>
        </div>
        <div className="dp-stat">
          <span>Zula</span>
          <strong>%{sim.hiddenPct}</strong>
          <em>yağmada bulunamaz</em>
        </div>
      </div>
      <div className="dp-steal-meter" data-testid="defense-steal-meter">
        <div className="dp-steal-head">
          <span>
            <strong>Tahmini Soygun Kaybı</strong>{' '}
            <em className="muted small">(savunma puanı ile ters orantılı)</em>
          </span>
          <strong className={`${stealTone}-text mono`}>
            {sim.expectedMaxStolen === 0
              ? 'Tam Koruma (0 eşya çalınabilir)'
              : `En fazla ${sim.expectedMaxStolen} / ${sim.raiderMaxCarry} eşya`}
          </strong>
        </div>
        <div className="dp-steal-bar" role="progressbar" aria-valuenow={sim.stealReductionPct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${sim.stealReductionPct}%` }} className={`tone-${stealTone}`} />
        </div>
        <div className="dp-steal-foot small muted">
          <span>
            Savunma etkisi: soygun kapasitesi <strong className="good-text">−%{sim.stealReductionPct}</strong> (
            {sim.savedByDefense} eşya savunmayla kurtarılır)
          </span>
          <span>Tam koruma eşiği: 18 savunma gücü</span>
        </div>
      </div>
      <ul className="dp-defenders">
        {snap.defenders.length === 0 && <li className="bad-text small">Bu gece evde kimse yok: kapı ve tuzaklar tek başına.</li>}
        {snap.defenders.map((d) => {
          const c = state.characters.find((x) => x.id === d.id);
          const w = allocateWeapons(state).defenders[d.id]?.weapon ?? 'none';
          return (
            <li key={d.id}>
              {c && <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />}
              <span>
                <strong>{d.name}</strong>
                <em>
                  {d.awake ? 'Nöbette' : 'Uyuyor (geç uyanır)'} · {w === 'none' ? 'silahsız' : WEAPONS[w].name}
                </em>
              </span>
              <b>{d.power.toFixed(1)}</b>
            </li>
          );
        })}
      </ul>
      <div className="dp-traps small">
        <span>Kapan {snap.bearTrap}</span>
        <span>Tel {Math.min(snap.barbedWire, RAID.barbedWire.max)}</span>
        <span>Şok {snap.shock}</span>
        <span>Molotof {snap.molotov}</span>
        <span className={snap.alarmOnline ? 'good-text' : snap.trapAlarm > 0 ? 'warn-text' : ''}>
          {snap.alarmOnline
            ? 'Alarm & kamera aktif (−5 Ah)'
            : snap.trapAlarm > 0
              ? !(state.powerSwitches?.trapAlarm ?? true)
                ? 'Alarm & kamera (şalter kapalı)'
                : 'Alarm & kamera (akü yetersiz)'
              : 'Alarm & kamera yok'}
        </span>
        <span className={snap.floodlight ? 'good-text' : (state.structures.floodlight ?? 0) > 0 ? 'warn-text' : ''}>
          {snap.floodlight
            ? 'Projektör aktif (−5 Ah)'
            : (state.structures.floodlight ?? 0) > 0
              ? !(state.powerSwitches?.floodlight ?? true)
                ? 'Projektör (şalter kapalı)'
                : 'Projektör (akü yetersiz)'
              : 'Projektör yok'}
        </span>
      </div>
      {threats.length > 0 && (
        <div className="dp-threats">
          {threats.map((r) => (
            <p key={r.id} className="small bad-text">
              ⚠ {r.name} ({r.leader}) sana kin besliyor
              {r.grudge >= RAID.grudge.retaliate ? '; misilleme gelebilir.' : '.'}
            </p>
          ))}
        </div>
      )}
      <div className="dp-builds">
        {builds.map((b) => {
          const blocker = craftBlocker(state, b.recipe);
          return (
            <button
              key={b.recipe}
              type="button"
              className="small"
              disabled={!!blocker}
              title={blocker ?? `${RECIPES_BY_ID[b.recipe]?.name}: atölye kuyruğuna ekle`}
              onClick={() => dispatch({ type: 'enqueueCraft', recipeId: b.recipe })}
            >
              + {b.label} <span className="muted">({b.have})</span>
            </button>
          );
        })}
      </div>
    </details>
  );
}

/** Şehir ekranındaki baskın planlayıcı: hedef sığınaklar, ekip, teçhizat ve önizleme. */
export function RaidTab({
  state,
  dispatchMany,
}: {
  state: GameState;
  dispatchMany: (actions: GameAction[]) => number;
}) {
  const rivals = state.rivals ?? [];
  const [selected, setSelected] = useState<string>(rivals[0]?.id ?? '');
  const rival = rivals.find((r) => r.id === selected) ?? rivals[0];
  const crew = activeCharacters(state);
  const assigned = crew.filter((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === rival?.id);
  const [picked, setPicked] = useState<string[]>(() => assigned.map((c) => c.id));
  const [weapons, setWeapons] = useState<Record<string, WeaponChoice>>({});
  const [molotov, setMolotov] = useState(0);
  const [charges, setCharges] = useState(0);
  const [mode, setMode] = useState<'raid' | 'scout'>('raid');

  // Seçilmeyen silahlar: baskına çıkanlara depodaki en güçlü silahlar sırayla dağıtılır.
  const autoWeapons = useMemo(() => {
    const left: Partial<Record<WeaponChoice, number>> = {};
    for (const w of WEAPON_IDS) left[w] = count(state.inventory, w);
    const out: Record<string, WeaponChoice> = {};
    for (const id of picked) {
      const c = crew.find((x) => x.id === id);
      const fixed = weapons[id] ?? (c?.orders.night.kind === 'raidPlayer' ? c.orders.night.weapon : undefined);
      if (fixed && fixed !== 'none') left[fixed] = (left[fixed] ?? 0) - 1;
    }
    for (const id of picked) {
      const c = crew.find((x) => x.id === id);
      if (weapons[id] || c?.orders.night.kind === 'raidPlayer') continue;
      const w = WEAPON_IDS.find((x) => (left[x] ?? 0) > 0);
      out[id] = w ?? 'none';
      if (w) left[w] = (left[w] ?? 0) - 1;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, picked, weapons]);
  const weaponFor = (c: Character): WeaponChoice => {
    if (weapons[c.id]) return weapons[c.id]!;
    if (autoWeapons[c.id]) return autoWeapons[c.id]!;
    const n = c.orders.night;
    if (n.kind === 'raidPlayer' || n.kind === 'scavenge') return n.weapon;
    return c.equipment.weapon;
  };

  // Önizleme: seçilen kişilere seçilen silahlarla baskın emri verilmiş gibi.
  const previewState = useMemo(() => {
    if (!rival) return state;
    return {
      ...state,
      characters: state.characters.map((c) =>
        picked.includes(c.id)
          ? { ...c, orders: { ...c.orders, night: { kind: 'raidPlayer' as const, targetPlayerId: rival.id, weapon: weaponFor(c) } } }
          : c,
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, rival, picked, weapons, autoWeapons]);
  const preview = rival && picked.length > 0 ? previewRivalRaid(previewState, rival.id, picked, { molotov, breachCharge: charges }) : null;

  if (!rival) return <p className="muted">Şehirde başka sığınak bilinmiyor.</p>;
  const blocker = rivalRaidBlocker(rival, state.day);
  const intel = hasRivalIntel(rival, state.day);
  const snap = rivalSnapshot(rival, state.day);
  const homeLeft = crew.filter((c) => !picked.includes(c.id) && c.orders.night.kind !== 'scavenge').length;

  const send = () => {
    const actions: GameAction[] = picked.map((id, i) => ({
      type: 'setNightTask',
      charId: id,
      task: {
        kind: 'raidPlayer',
        targetPlayerId: rival.id,
        weapon: weaponFor(crew.find((c) => c.id === id)!),
        mode,
        // Tek kullanımlıkları ilk kişi taşır.
        kit: i === 0 ? { molotov, breachCharge: charges } : undefined,
      },
    }));
    for (const c of assigned) {
      if (!picked.includes(c.id)) actions.push({ type: 'setNightTask', charId: c.id, task: { kind: 'sleep' } });
    }
    dispatchMany(actions);
  };

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="raid-tab stack">
      <p className="muted small raid-intro">
        Gece en donanımlı insanlarını başka bir sığınağa gönderebilirsin. Kapıyı kırmak için levye, kürek ya da patlayıcı;
        çatışma için silah ve cephane gerekir. Evde kalanlar bu gece daha az kişiyle nöbet tutar. Tanınırsan intikam
        gelebilir; sivillerin deposunu boşaltmak sicilini de lekeler.
      </p>
      <div className="raid-targets" role="listbox" aria-label="Hedef sığınaklar">
        {rivals.map((r) => {
          const g = grudgeLabel(r);
          const b = rivalRaidBlocker(r, state.day);
          const seen = hasRivalIntel(r, state.day);
          const goers = crew.filter((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === r.id).length;
          return (
            <button
              key={r.id}
              type="button"
              role="option"
              aria-selected={r.id === rival.id}
              className={`raid-target tier-${r.tier} ${r.id === rival.id ? 'on' : ''}`}
              onClick={() => {
                setSelected(r.id);
                setPicked(
                  crew.filter((c) => c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId === r.id).map((c) => c.id),
                );
              }}
            >
              <strong>{r.name}</strong>
              <span className="muted small">
                {DISTRICTS[r.district].name} · {TIER_LABEL[r.tier]}
              </span>
              <span className="rt-chips">
                <em className={`chip ${seen ? 'good' : ''}`}>{seen ? `Savunma: ${defenseTier(rivalSnapshot(r, state.day))}` : 'Savunma: ?'}</em>
                <em className={`chip ${g.tone}`}>{g.text}</em>
                {b && <em className="chip">🛡 korumada</em>}
                {goers > 0 && <em className="chip warn">🗡 {goers} kişi gidiyor</em>}
              </span>
            </button>
          );
        })}
      </div>

      <section className="card raid-plan">
        <h3>
          {rival.name} <span className="muted small">· {rival.leader}</span>
        </h3>
        <p className="muted small">{rival.blurb}</p>
        {intel ? (
          <div className="raid-intel small">
            <span>Giriş {entryStrength(snap).toFixed(1)}</span>
            <span>Nöbetçi {snap.defenders.filter((d) => d.awake).length} / {snap.defenders.length} kişi</span>
            <span>Silahlar: {rival.defense.arms.map((w) => (w === 'none' ? 'yok' : WEAPONS[w].name)).join(', ')}</span>
            <span>Kapan {snap.bearTrap} · Tel {snap.barbedWire} · Molotof {snap.molotov}</span>
            <span>{snap.trapAlarm > 0 ? 'Alarm var' : 'Alarm yok'} · {snap.floodlight ? 'Projektör var' : 'Projektör yok'}</span>
            <span>Zula %{Math.round(RAID.hiddenShare[snap.hiddenStash]! * 100)}</span>
          </div>
        ) : (
          <p className="small warn-text">Savunması bilinmiyor. Önce bir gözcü gönderirsen kapıları, tuzakları ve nöbet düzenini öğrenirsin.</p>
        )}

        <div className="segmented raid-mode">
          <button type="button" className={mode === 'raid' ? 'active' : ''} onClick={() => setMode('raid')}>
            🗡 Baskın
          </button>
          <button type="button" className={mode === 'scout' ? 'active' : ''} onClick={() => setMode('scout')}>
            👁 Gözetle
          </button>
        </div>

        <ul className="raid-crew">
          {crew.map((c) => {
            const broken = isBroken(c);
            const on = picked.includes(c.id);
            const elsewhere = c.orders.night.kind === 'scavenge' ? 'şehirde görevde' : c.orders.night.kind === 'raidPlayer' && c.orders.night.targetPlayerId !== rival.id ? 'başka baskında' : '';
            return (
              <li key={c.id} className={on ? 'on' : ''}>
                <label>
                  <input type="checkbox" checked={on} disabled={broken} onChange={() => toggle(c.id)} />
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" />
                  <span>
                    <strong>{c.name}</strong>
                    <em>
                      {broken ? 'morali çöktü' : `yorgunluk ${c.fatigue} · sağlık ${c.health}`}
                      {elsewhere && ` · ${elsewhere}`}
                    </em>
                  </span>
                </label>
                {on && mode === 'raid' && (
                  <select
                    aria-label={`${c.name} silahı`}
                    value={weaponFor(c)}
                    onChange={(e) => setWeapons((w) => ({ ...w, [c.id]: e.target.value as WeaponChoice }))}
                  >
                    {weaponOptions(state).map((o) => (
                      <option key={o.value} value={o.value} disabled={o.disabled} title={weaponHint(o.value)}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            );
          })}
        </ul>

        {mode === 'raid' && (
          <div className="raid-kit">
            <KitStepper item="molotov" value={molotov} max={count(state.inventory, 'molotov')} onChange={setMolotov} />
            <KitStepper item="breachCharge" value={charges} max={count(state.inventory, 'breachCharge')} onChange={setCharges} />
          </div>
        )}

        {preview && mode === 'raid' && (
          <div className={`raid-preview ${preview.blocked ? 'blocked' : ''}`}>
            <div>
              <span>Kazanma</span>
              <strong className={preview.winPct >= 60 ? 'good-text' : preview.winPct >= 35 ? 'warn-text' : 'bad-text'}>
                {intel ? `%${preview.winPct}` : `~%${Math.round(preview.winPct / 10) * 10}`}
              </strong>
            </div>
            <div>
              <span>Fark edilme</span>
              <strong>%{preview.detectPct}</strong>
            </div>
            <div>
              <span>Kapı</span>
              <strong className={preview.breach >= preview.entry ? 'good-text' : 'warn-text'}>
                {intel ? `${preview.breach} / ${preview.entry}` : `${preview.breach} / ?`}
              </strong>
            </div>
            <div>
              <span>Taşıma</span>
              <strong>{preview.capacity} parça</strong>
            </div>
            {preview.blocked && <p className="small bad-text">Bu ekip kapıyı aşamaz: levye, kürek ya da kapı patlayıcısı ekle.</p>}
          </div>
        )}
        {homeLeft === 0 && picked.length > 0 && (
          <p className="small bad-text">Evde kimse kalmayacak: bu gece sığınağına baskın gelme ihtimali artar.</p>
        )}
        {blocker && mode === 'raid' && <p className="small warn-text">Şu an baskın yapılamaz: {blocker}.</p>}
        <div className="row">
          <button type="button" className="primary" disabled={picked.length === 0 || (mode === 'raid' && !!blocker)} onClick={send}>
            {mode === 'raid' ? `${picked.length} kişiyi baskına gönder` : `${picked.length} kişiyle gözetle`}
          </button>
          {assigned.length > 0 && (
            <button
              type="button"
              onClick={() => {
                dispatchMany(assigned.map((c) => ({ type: 'setNightTask', charId: c.id, task: { kind: 'sleep' } })));
                setPicked([]);
              }}
            >
              Vazgeç
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function KitStepper({ item, value, max, onChange }: { item: ItemId; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="kit-stepper">
      <ItemThumb item={item} />
      <span>
        {ITEMS[item].name} <em className="muted">({max} depoda)</em>
      </span>
      <button type="button" className="small" disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label="Azalt">
        −
      </button>
      <b>{Math.min(value, max)}</b>
      <button type="button" className="small" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Artır">
        +
      </button>
    </div>
  );
}
