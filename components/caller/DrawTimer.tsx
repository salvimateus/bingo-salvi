import type { Ref } from 'react';
import { CALLER_MESSAGES } from './messages';
import styles from './DrawTimer.module.css';

const M = CALLER_MESSAGES.machine;

export type TimerState =
  | { kind: 'idle' }
  | { kind: 'aiming'; percent: number; dir: 1 | -1 }
  | { kind: 'spinning'; seconds: number }
  | { kind: 'releasing' };

interface DrawTimerProps {
  state: TimerState;
  /** The render loop writes `--draw-progress` (0..1) on this element, with no React render. */
  ref?: Ref<HTMLDivElement>;
}

const directionText = (dir: 1 | -1) => (dir === 1 ? M.clockwise : M.counterclockwise);

/** Screen reader text: the aim is announced in steps of 10%, so a drag does not flood the live region. */
function announcement(state: TimerState): string {
  switch (state.kind) {
    case 'aiming':
      return `${M.aimStrength(Math.round(state.percent / 10) * 10)}, ${directionText(state.dir)}`;
    case 'spinning':
      return M.spinning(state.seconds);
    case 'releasing':
      return M.releasing;
    default:
      return M.aimHint;
  }
}

export function DrawTimer({ state, ref }: DrawTimerProps) {
  return (
    <div ref={ref} className={styles.timer} data-kind={state.kind}>
      {(state.kind === 'spinning' || state.kind === 'releasing') && (
        <span className={styles.dial} aria-hidden="true">
          <svg className={styles.ring} viewBox="0 0 36 36" focusable="false">
            <circle className={styles.track} cx="18" cy="18" r="15" />
            <circle className={styles.progress} cx="18" cy="18" r="15" pathLength="1" />
          </svg>
          {state.kind === 'spinning' && <span className={styles.seconds}>{state.seconds}</span>}
        </span>
      )}
      {state.kind === 'aiming' ? (
        <span className={styles.aim} aria-hidden="true">
          <span className={styles.strength}>{M.aimStrength(state.percent)}</span>
          <span className={styles.direction}>{directionText(state.dir)}</span>
        </span>
      ) : (
        state.kind !== 'spinning' && (
          <span className={styles.label} aria-hidden="true">
            {state.kind === 'releasing' ? M.releasing : M.aimHint}
          </span>
        )
      )}
      <span className="visually-hidden" aria-live="polite">
        {announcement(state)}
      </span>
    </div>
  );
}
