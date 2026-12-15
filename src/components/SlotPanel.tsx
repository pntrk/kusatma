import { ARCHETYPE_PORTRAITS, STRUCTURE_IMAGES } from '../art';
import {
  STRUCTURES,
  activeCharacters,
  craftBlocker,
  type DayTask,
  type GameState,
  type StructureId,
  firstNameOf,
} from '@kusatma/rules';
import { structureSlotInfo } from '../plan';
import type { Dispatch } from '../store';
import { ItemThumb } from './ItemMedia';
import { LevelBadge, UpgradeBlock } from './Upgrades';
import { ClimatePanel } from './ClimatePanel';
import { KitchenWaterPanel } from './KitchenWaterPanel';
import { PowerPanel } from './PowerPanel';

const POWER_STRUCTURE_IDS = new Set<StructureId>([
  'batteryBank',
  'solarPanel',
  'generator',
  'dynamo',
  'trapAlarm',
  'floodlight',
  'airPurifier',
  'cooler',
  'radio',
]);

const TASK_VERB: Record<DayTask['kind'], string> = {
  craft: 'Atölyede çalışanlar',
  cook: 'Mutfaktakiler',
  garden: 'Bahçede çalışanlar',
  radio: 'Telsizi dinleyenler',
  rest: 'Dinlenenler',
  treat: 'Revirdekiler',
  water: 'Su taşıyanlar',
  clearPanels: 'Panel temizleyenler',
};

const TASK_HINT: Record<DayTask['kind'], string> = {
  craft: 'Atölyedekiler kuyruktaki işleri ilerletir.',
  cook: 'Aşçı gün boyu yemek pişirir ve suyu arıtır.',
  garden: 'Bahçıvan her gün sebze toplar.',
  radio: 'Telsizci sisli bölgeleri ve haberleri yakalar.',
  rest: 'Dinlenen yorgunluk atar; yatakta ve çekyatta uzanan daha çok toparlanır.',
  treat: 'Revirdekiler yaralıları tedavi eder.',
  water: 'Mahalle çeşmesinden bidonla su taşır; su kaynatılarak içilir.',
  clearPanels: 'Çatıdaki güneş panellerinden karı temizleyerek verimi %50’ye çıkarır.',
};

function daysText(d: number | null): string {
  if (d === null) return 'atölyede kimse yok';
  return d === 1 ? 'yarın biter' : `~${d} gün`;
}

/**
 * Sığınak kesitinde bir yuvaya tıklanınca yanında açılan panel:
 * durum, malzemeler, tek tıkla inşa, görevli atama ve açtığı tarifler.
 */
export function SlotPanel({
  state,
  id,
  dispatch,
  onOpenWorkshop,
}: {
  state: GameState;
  id: StructureId;
  dispatch: Dispatch;
  onOpenWorkshop: () => void;
}) {
  const def = STRUCTURES[id];
  const info = structureSlotInfo(state, id);
  const crew = activeCharacters(state);

  const status =
    info.built >= info.max
      ? { tone: 'good', text: info.max > 1 ? `Tamamı kurulu (${info.built}/${info.max})` : 'Kurulu' }
      : info.built > 0
        ? { tone: 'good', text: `Kurulu ${info.built}/${info.max}` }
        : info.queued.length > 0
          ? { tone: 'warn', text: 'Yapılıyor' }
          : { tone: 'neutral', text: 'Kurulu değil' };

  const missing = info.inputs.filter((i) => i.have < i.need);

  return (
    <div className={`slot-panel ${info.built > 0 ? 'is-built' : 'is-empty'}`}>
      <header className="sp-head">
        <div className={`sp-art ${info.built > 0 ? '' : 'dim'}`}>
          <img src={STRUCTURE_IMAGES[id]} alt="" draggable={false} />
        </div>
        <div className="sp-title">
          <strong>{def.name}</strong>
          <div className="sp-chips">
            <span className={`chip ${status.tone}`}>{status.text}</span>
            <LevelBadge state={state} id={id} />
            {def.powerDelta ? (
              <span className={`chip ${def.powerDelta > 0 ? 'good' : 'neutral'}`}>
                ⚡ {def.powerDelta > 0 ? `+${def.powerDelta}` : def.powerDelta}/gün
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <p className="sp-desc">{def.description}</p>

      {(id === 'heater' || id === 'insulation') && <ClimatePanel state={state} dispatch={dispatch} />}

      {(id === 'stove' || id === 'waterFilter' || id === 'rainCollector' || id === 'cooler' || id === 'distiller' || id === 'waterTank') && (
        <KitchenWaterPanel state={state} dispatch={dispatch} compact />
      )}

      {POWER_STRUCTURE_IDS.has(id) && <PowerPanel state={state} dispatch={dispatch} compact />}

      {info.queued.length > 0 && (
        <section className="sp-block">
          <h5>Yapım sürüyor</h5>
          {info.queued.map((q) => (
            <div key={q.index} className="sp-progress">
              <div className="meter-bar">
                <div className="meter-fill ok" style={{ width: `${Math.max(6, q.pct)}%` }} />
              </div>
              <span className="mono small">
                %{q.pct} · {daysText(q.daysLeft)}
              </span>
              <button
                type="button"
                className="small"
                onClick={() => dispatch({ type: 'cancelCraft', index: q.index })}
                title="Malzemeler depoya geri döner"
              >
                İptal
              </button>
            </div>
          ))}
        </section>
      )}

      {info.recipe && info.canBuildMore && (
        <section className="sp-block">
          <h5>{info.built > 0 ? 'Bir tane daha kur' : 'Kurmak için'}</h5>
          <ul className="sp-inputs">
            {info.inputs.map((i) => (
              <li key={i.item} className={i.have >= i.need ? 'ok' : 'short'}>
                <ItemThumb item={i.item} size={30} />
                <span className="sp-in-name">{i.name}</span>
                <span className="mono">
                  {i.have}/{i.need}
                </span>
              </li>
            ))}
          </ul>
          <div className="sp-build-row">
            <button
              type="button"
              className={`sp-build ${info.blocker ? '' : 'primary'}`}
              disabled={!!info.blocker}
              onClick={() => info.recipe && dispatch({ type: 'enqueueCraft', recipeId: info.recipe.id })}
            >
              {info.blocker
                ? missing.length > 1
                  ? `${missing.length} malzeme eksik`
                  : info.blocker
                : `${def.isAppliance ? 'Tasarla' : 'İnşa et'} · ${info.recipe.work} iş`}
            </button>
            {!info.blocker && <span className="muted small">{daysText(info.etaDays)}</span>}
          </div>
          {missing.length > 0 && (
            <p className="sp-tip">Eksikleri şehirde keşifte bulabilir ya da pazardan alabilirsin.</p>
          )}
        </section>
      )}

      <UpgradeBlock state={state} id={id} dispatch={dispatch} />

      {info.linkedTask && info.built > 0 && (
        <section className="sp-block">
          <h5>{TASK_VERB[info.linkedTask]}</h5>
          <div className="sp-crew">
            {crew.map((c) => {
              const on = c.orders.day.kind === info.linkedTask;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`sp-crew-btn ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  title={on ? `${c.name} burada. Dinlenmeye almak için tıkla.` : `${c.name} buraya ata`}
                  onClick={() =>
                    dispatch({
                      type: 'setDayTask',
                      charId: c.id,
                      task: { kind: on && info.linkedTask !== 'rest' ? 'rest' : info.linkedTask! },
                    })
                  }
                >
                  <img src={ARCHETYPE_PORTRAITS[c.archetype]} alt="" draggable={false} />
                  <span>{firstNameOf(c.name)}</span>
                </button>
              );
            })}
          </div>
          <p className="sp-tip">{TASK_HINT[info.linkedTask]}</p>
        </section>
      )}

      {info.unlocks.length > 0 && (
        <section className="sp-block">
          <h5>{info.built > 0 ? 'Burada üretilebilir' : 'Kurulunca açılır'}</h5>
          <ul className="sp-recipes">
            {info.unlocks.slice(0, 4).map((r) => {
              const blocker = craftBlocker(state, r.id);
              return (
                <li key={r.id}>
                  {r.output.kind === 'item' ? (
                    <ItemThumb item={r.output.item} size={28} qty={r.output.qty} dimmed={!!blocker} />
                  ) : (
                    <img className="sp-mini" src={STRUCTURE_IMAGES[r.output.structure]} alt="" />
                  )}
                  <span className="sp-in-name">{r.name}</span>
                  {info.built > 0 && (
                    <button
                      type="button"
                      className={`small ${blocker ? '' : 'primary'}`}
                      disabled={!!blocker}
                      title={blocker ?? `${r.work} iş puanı`}
                      onClick={() => dispatch({ type: 'enqueueCraft', recipeId: r.id })}
                    >
                      {blocker ? 'Eksik' : 'Üret'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="sp-foot">
        <button type="button" className="small" onClick={onOpenWorkshop}>
          Atölyede aç →
        </button>
      </footer>
    </div>
  );
}
