import { COLUMN_CLASS } from '@/components/bingo/BingoGrid';
import { COLUMN_LETTERS } from '@/lib/bingo';
import styles from './GridSkeleton.module.css';

const CELLS = 25;

export interface GridSkeletonProps {
  /** `loading` before hydration, `face-down` for a card that is not dealt yet. */
  variant?: 'loading' | 'face-down';
}

/** Same geometry as `BingoGrid` (player variant), so the change to the card does not move the layout. */
export function GridSkeleton({ variant = 'loading' }: GridSkeletonProps) {
  return (
    <div className={styles.wrap} data-variant={variant} aria-hidden="true">
      <div className={styles.grid}>
        {COLUMN_LETTERS.map((letter, col) => (
          <div key={letter} className={`${styles.head} ${COLUMN_CLASS[col]}`}>
            {variant === 'face-down' && letter}
          </div>
        ))}
        {Array.from({ length: CELLS }, (_, i) => (
          <div key={i} className={styles.cell} />
        ))}
      </div>
    </div>
  );
}
