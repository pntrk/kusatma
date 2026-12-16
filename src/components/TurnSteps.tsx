import type { GameState } from '@kusatma/rules';
import type { Screen } from '../alerts';
import { turnSteps, type TurnStep } from '../turnSteps';

const ICON: Record<TurnStep['id'], string> = { plan: '👥', craft: '⚒', night: '🌙', goal: '🎯' };

/** Her ekranın üstünde: bu turda neyin tamam, neyin eksik olduğu; dokununca ilgili yere gider. */
export function TurnSteps({
  state,
  screen,
  onGo,
}: {
  state: GameState;
  screen: Screen;
  onGo: (step: TurnStep) => void;
}) {
  if (state.gameOver) return null;
  const steps = turnSteps(state);
  return (
    <nav className="turn-steps" aria-label="Bu turda yapılacaklar">
      {steps.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`turn-step tone-${s.tone} ${s.screen === screen ? 'is-here' : ''}`}
          onClick={() => onGo(s)}
          title={`${s.label}: ${s.detail}`}
        >
          <span className="turn-step-icon" aria-hidden="true">
            {s.tone === 'done' ? '✓' : ICON[s.id]}
          </span>
          <span className="turn-step-text">
            <strong>{s.label}</strong>
            <em>{s.detail}</em>
          </span>
        </button>
      ))}
    </nav>
  );
}
