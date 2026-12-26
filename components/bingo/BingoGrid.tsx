'use client';

import { useState, type CSSProperties } from 'react';
import { BellIcon } from '@/components/ui/BellIcon';
import { FX } from '@/components/ui/fx-tune';
import type { Card } from '@/lib/bingo';
import styles from './BingoGrid.module.css';

export interface BingoGridProps {
  card: Card;
  /** The center is always marked. */
  isMarked: (index: number) => boolean;
  /** Present: interactive cells. Absent: read-only cells. */
  onToggle?: (index: number) => void;
  /** Cells of complete lines: gold highlight. */
  winningCells?: ReadonlySet<number>;
  /** Accessible name of the grid. */
  label: string;
  /** `check` is the compact size of the caller dialog. */
  variant?: 'player' | 'check';
  /** The cells flip from the card back, one diagonal wave from the top left. */
  dealing?: boolean;
}

const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export const COLUMN_CLASS = [styles.colB, styles.colI, styles.colN, styles.colG, styles.colO];

interface Stamp {
  index: number;
  seq: number;
}

const dealStyle = (index: number) =>
  ({
    '--deal-delay': `${(index % 5) * FX.deal.columnMs + Math.floor(index / 5) * FX.deal.rowMs}ms`,
    '--deal-duration': `${FX.deal.flipMs}ms`,
  }) as CSSProperties;

export function BingoGrid({
  card,
  isMarked,
  onToggle,
  winningCells,
  label,
  variant = 'player',
  dealing = false,
}: BingoGridProps) {
  // Only the cell that the user just toggled gets the stamp, never a cell that was marked on load.
  const [stamp, setStamp] = useState<Stamp | null>(null);

  const toggle = (index: number) => {
    if (!onToggle) return;
    setStamp((prev) => ({ index, seq: (prev?.seq ?? 0) + 1 }));
    onToggle(index);
  };

  return (
    <div className={styles.wrap} data-variant={variant}>
      <div className={styles.grid} role="group" aria-label={label}>
        {LETTERS.map((letter, col) => (
          <div key={letter} className={`${styles.head} ${COLUMN_CLASS[col]}`} aria-hidden="true">
            {letter}
          </div>
        ))}

        {card.cells.map((value, index) => {
          const letter = LETTERS[index % 5];
          const win = winningCells?.has(index) ?? false;
          const deal = dealing ? { 'data-deal': true, style: dealStyle(index) } : undefined;

          if (value === null) {
            return (
              <div
                key={index}
                className={`${styles.cell} ${styles.free}`}
                data-marked="true"
                data-win={win || undefined}
                {...deal}
              >
                <BellIcon className={styles.bell} />
                <span className={styles.freeLabel}>LIVRE</span>
                <span className="visually-hidden">, marcado</span>
              </div>
            );
          }

          const marked = isMarked(index);
          const stampSeq = marked && stamp && stamp.index === index ? stamp.seq : null;
          const content = (
            <>
              <span className="visually-hidden">{letter} </span>
              <span className={styles.number}>{value}</span>
              {stampSeq !== null && <span key={stampSeq} className={styles.stamp} aria-hidden="true" />}
            </>
          );

          if (onToggle) {
            return (
              <button
                key={index}
                type="button"
                className={styles.cell}
                aria-pressed={marked}
                data-marked={marked || undefined}
                data-win={win || undefined}
                onClick={() => toggle(index)}
                {...deal}
              >
                {content}
              </button>
            );
          }

          return (
            <div
              key={index}
              className={styles.cell}
              data-marked={marked || undefined}
              data-win={win || undefined}
              {...deal}
            >
              {content}
              {marked && <span className="visually-hidden">, marcado</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
