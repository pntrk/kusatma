import { ITEMS, count, type DoorVisitor, type GameState, type ItemId } from '@kusatma/rules';
import { play } from '../sound';
import { fakeCharForFigure } from '../figureChar';
import { DoorScene } from './DoorScene';

interface Props {
  visitor: DoorVisitor;
  state: GameState;
  onChoose: (choiceId: string) => void;
  onClose: () => void;
}

const KIND_LABEL: Record<DoorVisitor['kind'], string> = {
  neighbor: 'Mahalle Komşusu',
  trader: 'Kapı Önü Takasçısı',
  refugee: 'Sığınmacı / Yaralı',
  family: 'Yardım Arayan Aile',
};

export function DoorVisitorModal({ visitor, state, onChoose, onClose }: Props) {
  const canAfford = (cost?: Partial<Record<ItemId, number>>) => {
    if (!cost) return true;
    return (Object.entries(cost) as [ItemId, number][]).every(([item, qty]) => count(state.inventory, item) >= qty);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Kapı Ziyaretçisi: ${visitor.visitorName}`}>
      <div className="door-modal">
        <div className="door-modal-head">
          <div>
            <span className="door-kicker">
              Sığınak Kapısı · {KIND_LABEL[visitor.kind]} · {visitor.roleLabel}
            </span>
            <h2>{visitor.visitorName}</h2>
          </div>
          <button type="button" className="small" onClick={onClose}>
            Sonra Bak
          </button>
        </div>

        <DoorScene
          character={fakeCharForFigure(visitor.look, visitor.visitorName, 'none', visitor.hurt ? 40 : 90)}
          hurt={visitor.hurt}
          dusk={visitor.appearHour >= 17}
          label={`${visitor.visitorName} kapıda`}
        />

        <p className="door-greeting">{visitor.greeting}</p>

        <div className="door-choices">
          {visitor.choices.map((ch) => {
            const affordable = canAfford(ch.cost);
            const missingText = !affordable && ch.cost
              ? (Object.entries(ch.cost) as [ItemId, number][])
                  .filter(([item, qty]) => count(state.inventory, item) < qty)
                  .map(([item, qty]) => `${qty} ${ITEMS[item].name} eksik`)
                  .join(', ')
              : null;

            return (
              <button
                key={ch.id}
                type="button"
                className={`door-choice-btn ${ch.moralDelta > 0 ? 'is-kind' : ch.moralDelta < 0 ? 'is-harsh' : ''}`}
                disabled={!affordable}
                onClick={() => {
                  play(ch.moralDelta > 0 ? 'console' : 'confirm');
                  onChoose(ch.id);
                }}
              >
                <div className="door-choice-main">
                  <strong>{ch.label}</strong>
                  <span className="muted small">{missingText ?? ch.detail}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
