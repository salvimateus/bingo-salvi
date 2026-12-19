import { useId } from 'react';
import { formatBall, letterFor } from '@/lib/bingo';
import { TOTAL_BALLS, lastDrawn } from '@/lib/draw-state';
import { ballColorStyle } from './BallDisplay';
import { CALLER_MESSAGES as M } from './messages';
import styles from './RecentBalls.module.css';

const RECENT_COUNT = 5;

export interface RecentBallsProps {
  /** Revealed draws in draw order; null before hydration. */
  revealed: readonly number[] | null;
}

export function RecentBalls({ revealed }: RecentBallsProps) {
  const headingId = useId();
  const recent = revealed ? lastDrawn({ drawn: revealed }, RECENT_COUNT) : [];

  return (
    <section className={styles.recent} aria-labelledby={headingId}>
      <div className={styles.head}>
        <h2 id={headingId} className={styles.heading}>
          {M.recent.heading}
        </h2>
        <p className={styles.count} aria-live="polite" aria-atomic="true">
          <span className="visually-hidden">{M.recent.countLabel}: </span>
          {revealed ? M.recent.count(revealed.length, TOTAL_BALLS) : '\u00a0'}
        </p>
      </div>

      {revealed !== null && recent.length === 0 ? (
        <p className={styles.empty}>{M.recent.empty}</p>
      ) : (
        <ol className={styles.list} role="list">
          {recent.map((n, i) => (
            <li key={n} className={styles.ball} data-newest={i === 0 || undefined} style={ballColorStyle(n)}>
              <span className={styles.label} aria-hidden="true">
                <span className={styles.letter}>{letterFor(n)}</span>
                <span className={styles.number}>{n}</span>
              </span>
              <span className="visually-hidden">{formatBall(n)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
