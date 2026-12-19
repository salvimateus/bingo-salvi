import { useId, useMemo } from 'react';
import { COLUMN_LETTERS } from '@/lib/bingo';
import { CALLER_MESSAGES as M } from './messages';
import styles from './DrawBoard.module.css';

const PER_ROW = 15;
const ROW_CLASS = [styles.rowB, styles.rowI, styles.rowN, styles.rowG, styles.rowO];

export interface DrawBoardProps {
  /** Revealed draws in draw order. */
  revealed: readonly number[];
}

export function DrawBoard({ revealed }: DrawBoardProps) {
  const headingId = useId();
  const drawnSet = useMemo(() => new Set(revealed), [revealed]);
  const last = revealed.length > 0 ? revealed[revealed.length - 1] : null;

  return (
    <section className={`surface ${styles.board}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="visually-hidden">
        {M.board.heading}
      </h2>
      {COLUMN_LETTERS.map((letter, row) => (
        <div key={letter} className={`${styles.row} ${ROW_CLASS[row]}`}>
          <span className={styles.letter} aria-hidden="true">
            {letter}
          </span>
          <ol className={styles.numbers} role="list" aria-label={M.board.rowLabel(letter)}>
            {Array.from({ length: PER_ROW }, (_, i) => {
              const n = row * PER_ROW + i + 1;
              const drawn = drawnSet.has(n);
              const isLast = n === last;
              return (
                <li key={n} className={styles.cell} data-drawn={drawn || undefined} data-last={isLast || undefined}>
                  {n}
                  {drawn && <span className="visually-hidden">, {isLast ? `${M.board.drawn}, ${M.board.last}` : M.board.drawn}</span>}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
}
