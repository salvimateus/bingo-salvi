import type { Ref } from 'react';
import styles from './TurnCounter.module.css';

interface TurnCounterProps {
  turns: number;
  target: number;
  /** The render loop writes `--turn-progress` (0..1) on this element, with no React render. */
  ref?: Ref<HTMLDivElement>;
}

export function TurnCounter({ turns, target, ref }: TurnCounterProps) {
  const ready = turns >= target;
  return (
    <div ref={ref} className={styles.counter} data-ready={ready || undefined}>
      <svg className={styles.ring} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="18" cy="18" r="14" />
        <circle className={styles.progress} cx="18" cy="18" r="14" pathLength="1" />
      </svg>
      <span className={styles.label} aria-live="polite">
        {ready ? 'Pronto!' : `Voltas ${turns} de ${target}`}
      </span>
    </div>
  );
}
