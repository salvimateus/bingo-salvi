'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BingoGrid } from '@/components/bingo/BingoGrid';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { burstConfetti, type ConfettiOptions } from '@/components/ui/confetti';
import { DEAL_MS, FX, REDUCED_DEAL_MS } from '@/components/ui/fx-tune';
import { usePersistedStore } from '@/hooks/use-persisted-store';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { checkWins, generateCard, markedFromSet, type WinResult } from '@/lib/bingo';
import { vibrate } from '@/lib/haptics';
import { clearMarks, markedSet, replaceCard, toggleMark, type PlayerState } from '@/lib/player-state';
import { playerStore } from '@/lib/stores';
import { CardCode } from './CardCode';
import { FaceDownCard } from './FaceDownCard';
import { GridSkeleton } from './GridSkeleton';
import { PLAYER_MESSAGES as M } from './messages';
import { WinBanner, type BannerStatus } from './WinBanner';
import styles from './PlayerCard.module.css';

type PendingDialog = 'new-card' | 'clear-marks' | null;
type Origin = Pick<ConfettiOptions, 'x' | 'y'>;

const winsOf = (s: PlayerState): WinResult => checkWins(markedFromSet(markedSet(s)));

/** A card that the player dealt by a tap in this view: only such a card plays the deal. */
interface Deal {
  code: string;
  /** It replaced another card. */
  swap: boolean;
  /** The flip is not over: the cells are still face down, so taps do not count. */
  running: boolean;
}

function bannerStatus(state: PlayerState | null, wins: WinResult | null): BannerStatus {
  if (!state) return 'idle';
  if (!wins) return 'start';
  if (wins.full) return 'full';
  return wins.lines.length > 0 ? 'line' : 'hint';
}

export function PlayerCard() {
  const state = usePersistedStore(playerStore);
  const [dialog, setDialog] = useState<PendingDialog>(null);
  const [deal, setDeal] = useState<Deal | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLElement>(null);
  const dealTimerRef = useRef<number | undefined>(undefined);
  const reducedMotion = usePrefersReducedMotion();

  const code = state?.code;
  const card = useMemo(() => (code ? generateCard(code) : null), [code]);
  const marks = useMemo(() => (state ? markedSet(state) : null), [state]);
  const isMarked = useMemo(() => (marks ? markedFromSet(marks) : null), [marks]);
  const wins = useMemo(() => (card && isMarked ? checkWins(isMarked) : null), [card, isMarked]);
  const dealtNow = deal !== null && deal.code === code;
  const dealing = dealtNow && deal.running;
  const focusCode = deal && !deal.swap ? deal.code : null;

  useEffect(() => () => window.clearTimeout(dealTimerRef.current), []);

  // The generate button leaves the page, so the focus goes to the code. A swap returns it to the dialog trigger.
  useEffect(() => {
    if (focusCode) codeRef.current?.focus({ preventScroll: true });
  }, [focusCode]);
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
    // A double tap on the generate button lands on a cell. The code check frees a card from another tab.
    if (deal?.running && deal.code === prev.code) return;
    const next = toggleMark(prev, index);
    if (next === prev) return;
    // Read the layout before the state write.
    const origin = confettiOrigin();
    playerStore.update((s) => toggleMark(s, index));
    celebrate(winsOf(prev), winsOf(next), next.marks.length > prev.marks.length, origin);
  };

  const dealCard = (swap: boolean) => {
    playerStore.update(replaceCard);
    const next = playerStore.getSnapshot()?.code;
    if (!next) return;
    setDeal({ code: next, swap, running: true });
    vibrate(12);
    window.clearTimeout(dealTimerRef.current);
    dealTimerRef.current = window.setTimeout(
      () => {
        setDeal((current) => current && { ...current, running: false });
        burstConfetti({ ...confettiOrigin(), count: FX.confetti.reveal });
        vibrate([20, 40, 30]);
      },
      reducedMotion ? REDUCED_DEAL_MS : DEAL_MS,
    );
  };

  const confirmNewCard = () => {
    setDialog(null);
    dealCard(true);
  };

  const confirmClearMarks = () => {
    setDialog(null);
    playerStore.update(clearMarks);
  };

  const hasMarks = (state?.marks.length ?? 0) > 0;

  return (
    <div className={styles.root}>
      <CardCode ref={codeRef} code={code} pop={dealing} />

      <WinBanner status={bannerStatus(state, wins)} />

      {/* Always mounted, so the change is announced. The first deal is read by the focus on the code. */}
      <p className="visually-hidden" role="status">
        {deal?.swap && dealtNow ? M.dealt(deal.code) : ''}
      </p>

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
            dealing={dealing}
          />
        ) : state ? (
          <FaceDownCard onDeal={() => dealCard(false)} />
        ) : (
          <GridSkeleton />
        )}
      </div>

      <div className={styles.actions} data-empty={!card || undefined}>
        <button
          type="button"
          className={`btn btn-secondary ${styles.action}`}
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

      {state && playerStore.lastWriteFailed && (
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
