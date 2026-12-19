'use client';

import { useMemo, useRef, useState } from 'react';
import { BingoGrid } from '@/components/bingo/BingoGrid';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { burstConfetti, type ConfettiOptions } from '@/components/ui/confetti';
import { FX } from '@/components/ui/fx-tune';
import { usePersistedStore } from '@/hooks/use-persisted-store';
import { checkWins, generateCard, markedFromSet, type WinResult } from '@/lib/bingo';
import { vibrate } from '@/lib/haptics';
import { clearMarks, markedSet, replaceCard, toggleMark, type PlayerState } from '@/lib/player-state';
import { playerStore } from '@/lib/stores';
import { CardCode } from './CardCode';
import { GridSkeleton } from './GridSkeleton';
import { PLAYER_MESSAGES as M } from './messages';
import { WinBanner, type BannerStatus } from './WinBanner';
import styles from './PlayerCard.module.css';

type PendingDialog = 'new-card' | 'clear-marks' | null;
type Origin = Pick<ConfettiOptions, 'x' | 'y'>;

const winsOf = (s: PlayerState): WinResult => checkWins(markedFromSet(markedSet(s)));

function bannerStatus(wins: WinResult | null): BannerStatus {
  if (!wins) return 'idle';
  if (wins.full) return 'full';
  return wins.lines.length > 0 ? 'line' : 'hint';
}

export function PlayerCard() {
  const state = usePersistedStore(playerStore);
  const [dialog, setDialog] = useState<PendingDialog>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const code = state?.code ?? null;
  const card = useMemo(() => (code === null ? null : generateCard(code)), [code]);
  const marks = useMemo(() => (state ? markedSet(state) : null), [state]);
  const isMarked = useMemo(() => (marks ? markedFromSet(marks) : null), [marks]);
  const wins = useMemo(() => (isMarked ? checkWins(isMarked) : null), [isMarked]);
  const winningCells = useMemo(
    (): ReadonlySet<number> => new Set(wins?.lines.flatMap((line) => line.cells) ?? []),
    [wins],
  );

  const confettiOrigin = (): Origin => {
    const rect = gridRef.current?.getBoundingClientRect();
    return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : {};
  };

  const celebrate = (before: WinResult, after: WinResult, marked: boolean, origin: Origin) => {
    if (after.full && !before.full) {
      burstConfetti({ ...origin, count: FX.confetti.full, spread: 150 });
      vibrate([40, 50, 40, 50, 160]);
    } else if (after.lines.length > before.lines.length) {
      burstConfetti({ ...origin, count: FX.confetti.win });
      vibrate([30, 40, 60]);
    } else if (marked) {
      vibrate(8);
    }
  };

  // Celebrations run only here, on the player's tap: a reload or hydration never triggers them.
  const handleToggle = (index: number) => {
    const prev = playerStore.getSnapshot();
    if (!prev) return;
    const next = toggleMark(prev, index);
    if (next === prev) return;
    // Read the layout before the state write.
    const origin = confettiOrigin();
    playerStore.update((s) => toggleMark(s, index));
    celebrate(winsOf(prev), winsOf(next), next.marks.length > prev.marks.length, origin);
  };

  const confirmNewCard = () => {
    setDialog(null);
    playerStore.update(replaceCard);
  };

  const confirmClearMarks = () => {
    setDialog(null);
    playerStore.update(clearMarks);
  };

  const hydrated = state !== null;
  const hasMarks = (state?.marks.length ?? 0) > 0;

  return (
    <div className={styles.root}>
      <CardCode code={code} />

      <WinBanner status={bannerStatus(wins)} />

      <div ref={gridRef}>
        {card && isMarked ? (
          <BingoGrid
            key={card.code}
            card={card}
            isMarked={isMarked}
            onToggle={handleToggle}
            winningCells={winningCells}
            label={M.gridLabel}
            variant="player"
          />
        ) : (
          <GridSkeleton />
        )}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={`btn btn-secondary ${styles.action}`}
          disabled={!hydrated}
          onClick={() => setDialog('new-card')}
        >
          {M.newCard.button}
        </button>
        <button
          type="button"
          className={`btn btn-ghost ${styles.action}`}
          // aria-disabled, not disabled: the dialog must be able to return the focus here after the marks clear.
          aria-disabled={!hasMarks}
          onClick={() => {
            if (hasMarks) setDialog('clear-marks');
          }}
        >
          {M.clearMarks.button}
        </button>
      </div>

      {hydrated && playerStore.lastWriteFailed && (
        <p className={styles.notice} role="status">
          {M.storageFailed}
        </p>
      )}

      <ConfirmDialog
        open={dialog === 'new-card'}
        tone="danger"
        title={M.newCard.title}
        description={M.newCard.description}
        confirmLabel={M.newCard.confirm}
        onConfirm={confirmNewCard}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'clear-marks'}
        title={M.clearMarks.title}
        description={M.clearMarks.description}
        confirmLabel={M.clearMarks.confirm}
        onConfirm={confirmClearMarks}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
