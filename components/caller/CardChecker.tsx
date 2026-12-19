'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { BingoGrid } from '@/components/bingo/BingoGrid';
import {
  CODE_LENGTH,
  WIN_LINES,
  checkWins,
  generateCard,
  markedFromDrawn,
  validateCode,
  type Card,
  type WinResult,
} from '@/lib/bingo';
import { CALLER_MESSAGES as M, lineName } from './messages';
import styles from './CardChecker.module.css';

const CM = M.checker;

export interface CardCheckerProps {
  /** Revealed draws: a ball in flight does not count yet. */
  revealed: readonly number[];
  onOpenChange(open: boolean): void;
}

interface Verdict {
  wins: WinResult;
  winningCells: ReadonlySet<number>;
  minMissing: number;
}

function judge(card: Card, drawn: ReadonlySet<number>): { isMarked: (i: number) => boolean; verdict: Verdict } {
  const isMarked = markedFromDrawn(card, drawn);
  const wins = checkWins(isMarked);
  const winningCells = new Set(wins.lines.flatMap((line) => line.cells));
  const minMissing = Math.min(...WIN_LINES.map((line) => line.cells.filter((i) => !isMarked(i)).length));
  return { isMarked, verdict: { wins, winningCells, minMissing } };
}

export function CardChecker({ revealed, onOpenChange }: CardCheckerProps) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const inputId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange(next);
  };

  // Esc and form close reach this handler; it keeps the state in sync and returns the focus.
  const handleClose = () => {
    if (open) changeOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const validation = useMemo(() => validateCode(value), [value]);
  const card = useMemo(() => (validation.ok ? generateCard(validation.code) : null), [validation]);
  const drawnSet = useMemo(() => new Set(revealed), [revealed]);
  const result = useMemo(() => (card ? judge(card, drawnSet) : null), [card, drawnSet]);

  let error: string | null = null;
  if (!validation.ok) {
    if (validation.reason === 'invalid-chars') error = CM.invalidChars(validation.invalidChars);
    else if (validation.reason === 'too-long') error = CM.wrongLength;
    else if (validation.reason === 'too-short' && touched) error = CM.wrongLength;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (validation.ok) inputRef.current?.blur();
  };

  return (
    <>
      <button ref={triggerRef} type="button" className="btn btn-secondary" onClick={() => changeOpen(true)}>
        {CM.button}
      </button>

      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onClose={handleClose}>
        <div className={styles.panel}>
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {CM.title}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => changeOpen(false)}>
              {CM.close}
            </button>
          </header>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <label htmlFor={inputId} className={styles.label}>
              {CM.inputLabel}
            </label>
            <input
              ref={inputRef}
              id={inputId}
              className={styles.input}
              type="text"
              name="card-code"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setTouched(false);
              }}
              onBlur={() => setTouched(true)}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              enterKeyHint="done"
              maxLength={CODE_LENGTH + 2}
              aria-invalid={error !== null || undefined}
              aria-describedby={messageId}
            />
            <p
              id={messageId}
              className={styles.message}
              data-error={error !== null || undefined}
              aria-live="polite"
            >
              {error ?? (card ? '\u00a0' : CM.inputHint)}
            </p>
          </form>

          {card && result && (
            <section className={styles.result} aria-labelledby={`${titleId}-card`}>
              <h3 id={`${titleId}-card`} className={styles.cardHeading}>
                {CM.cardHeading(card.code)}
              </h3>
              <VerdictText verdict={result.verdict} />
              <BingoGrid
                key={card.code}
                card={card}
                isMarked={result.isMarked}
                winningCells={result.verdict.winningCells}
                label={CM.gridLabel}
                variant="check"
              />
            </section>
          )}
        </div>
      </dialog>
    </>
  );
}

function VerdictText({ verdict }: { verdict: Verdict }) {
  const { wins, minMissing } = verdict;
  if (wins.full) {
    return (
      <p className={styles.verdict} data-status="full" role="status">
        {CM.full}
      </p>
    );
  }
  if (wins.lines.length > 0) {
    return (
      <div className={styles.verdict} data-status="line" role="status">
        <p className={styles.verdictTitle}>{CM.lines}</p>
        <ul className={styles.lines} role="list">
          {wins.lines.map((line) => (
            <li key={line.id}>{lineName(line)}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className={styles.verdict} data-status="none" role="status">
      <p className={styles.verdictTitle}>{CM.none}</p>
      <p>{CM.missing(minMissing)}</p>
    </div>
  );
}
