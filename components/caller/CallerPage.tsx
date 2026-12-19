'use client';

import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { ChristmasLights } from '@/components/ui/ChristmasLights';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { usePersistedStore } from '@/hooks/use-persisted-store';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { formatBall } from '@/lib/bingo';
import { TOTAL_BALLS, addDraw, isGameOver, remainingNumbers, resetDraws, undoLast } from '@/lib/draw-state';
import { sfx } from '@/lib/sfx';
import { drawStore, prefsStore } from '@/lib/stores';
import { BallDisplay, type BallDisplayHandle } from './BallDisplay';
import { CardChecker } from './CardChecker';
import { DebugHud } from './DebugHud';
import { DrawBoard } from './DrawBoard';
import type { DrawMachineController, MachinePhase } from './DrawMachine';
import { DrawMachineLazy } from './DrawMachineLazy';
import { CALLER_MESSAGES as M } from './messages';
import { RecentBalls } from './RecentBalls';
import styles from './CallerPage.module.css';

type PendingDialog = 'undo' | 'new-game' | null;

const EMPTY: readonly number[] = [];

/** A ref object that reports when the machine attaches or detaches its controller. */
function createControllerRef(onChange: (ready: boolean) => void): RefObject<DrawMachineController | null> {
  let value: DrawMachineController | null = null;
  return {
    get current() {
      return value;
    },
    set current(next) {
      value = next;
      onChange(next !== null);
    },
  };
}

function statusText(phase: MachinePhase, countdown: number | null, pending: number | null, gameOver: boolean): string {
  if (gameOver && pending === null) return M.status.gameOver;
  switch (phase) {
    case 'aiming':
      return M.status.aiming;
    case 'spinning':
      return countdown === null ? M.status.releasing : M.status.spinning(countdown);
    case 'releasing':
      return M.status.releasing;
    case 'presenting':
      return M.status.presenting;
    default:
      return pending === null ? M.status.idle : M.status.presenting;
  }
}

export function CallerPage() {
  const state = usePersistedStore(drawStore);
  const prefs = usePersistedStore(prefsStore);
  const reducedMotion = usePrefersReducedMotion();
  useWakeLock(true);

  const [phase, setPhase] = useState<MachinePhase>('idle');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [dialog, setDialog] = useState<PendingDialog>(null);
  const [checkerOpen, setCheckerOpen] = useState(false);
  const [machineReady, setMachineReady] = useState(false);
  const [controllerRef] = useState(() => createControllerRef(setMachineReady));

  const displayRef = useRef<BallDisplayHandle | null>(null);
  const pendingRef = useRef<number | null>(null);
  const flyingRef = useRef(false);

  const hydrated = state !== null;
  const drawn = state?.drawn ?? EMPTY;
  const available = useMemo(() => (state ? remainingNumbers(state) : EMPTY), [state]);
  const revealed = useMemo(
    () => (pending === null ? drawn : drawn.filter((n) => n !== pending)),
    [drawn, pending],
  );
  const gameOver = state ? isGameOver(state) : false;
  const soundEnabled = prefs?.sound ?? false;
  const busy = phase !== 'idle' || pending !== null;
  const dialogOpen = dialog !== null || checkerOpen;
  const lastBall = drawn.length > 0 ? drawn[drawn.length - 1] : null;
  const shownBall = revealed.length > 0 ? revealed[revealed.length - 1] : null;

  const canDraw = hydrated && machineReady && !busy && !gameOver;
  const canUndo = hydrated && drawn.length > 0 && !busy;
  const canNewGame = hydrated && !busy;
  const showGameOver = gameOver && pending === null;
  const status = hydrated ? statusText(phase, countdown, pending, gameOver) : '';

  const clearPending = useCallback(() => {
    pendingRef.current = null;
    flyingRef.current = false;
    setPending(null);
  }, []);

  const handleDrawn = useCallback((n: number) => {
    drawStore.update((s) => addDraw(s, n));
    pendingRef.current = n;
    flyingRef.current = false;
    setPending(n);
  }, []);

  const handlePresented = useCallback(
    (n: number, from: { x: number; y: number; size: number }) => {
      const display = displayRef.current;
      if (!display) {
        clearPending();
        return;
      }
      flyingRef.current = true;
      const final = (drawStore.getSnapshot()?.drawn.length ?? 0) >= TOTAL_BALLS;
      display.present(n, from, final);
    },
    [clearPending],
  );

  const handlePhaseChange = useCallback(
    (next: MachinePhase) => {
      setPhase(next);
      if (next !== 'idle') return;
      // The machine goes idle right before it presents; a draw that is never presented must not lock the page.
      window.setTimeout(() => {
        if (pendingRef.current !== null && !flyingRef.current) clearPending();
      }, 0);
    },
    [clearPending],
  );

  const handleArrive = useCallback(
    (n: number) => {
      if (pendingRef.current === n) clearPending();
    },
    [clearPending],
  );

  const startDraw = () => {
    sfx.unlock();
    controllerRef.current?.startDraw();
  };

  const toggleSound = () => {
    sfx.unlock();
    prefsStore.update((p) => ({ ...p, sound: !p.sound }));
  };

  const confirmUndo = () => {
    setDialog(null);
    drawStore.update(undoLast);
  };

  const confirmNewGame = () => {
    setDialog(null);
    drawStore.update(resetDraws);
  };

  return (
    <main className={`page ${styles.main}`}>
      <header className={styles.header}>
        <ChristmasLights />
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{M.heading}</h1>
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${styles.sound}`}
            aria-pressed={soundEnabled}
            onClick={toggleSound}
          >
            {soundEnabled ? M.sound.on : M.sound.off}
          </button>
        </div>
      </header>

      <div className={styles.stage}>
        {hydrated ? (
          <DrawMachineLazy
            available={available}
            disabled={dialogOpen || gameOver}
            reducedMotion={reducedMotion}
            soundEnabled={soundEnabled}
            controllerRef={controllerRef}
            onPhaseChange={handlePhaseChange}
            onCountdown={setCountdown}
            onDrawn={handleDrawn}
            onPresented={handlePresented}
          />
        ) : (
          <div className={styles.stagePlaceholder} role="status" aria-label={M.machine.loading} />
        )}
      </div>

      <BallDisplay ref={displayRef} ball={shownBall} reducedMotion={reducedMotion} onArrive={handleArrive} />

      <div className={styles.controls}>
        <button type="button" className={`btn btn-primary ${styles.draw}`} disabled={!canDraw} onClick={startDraw}>
          {showGameOver ? M.gameOver : M.draw}
        </button>
        <p className={styles.status} aria-live="polite">
          {status}
        </p>
      </div>

      <RecentBalls revealed={hydrated ? revealed : null} />

      <DrawBoard revealed={revealed} />

      <div className={styles.secondary}>
        <button type="button" className="btn btn-ghost" disabled={!canUndo} onClick={() => setDialog('undo')}>
          {M.undo.button}
        </button>
        <button type="button" className="btn btn-ghost" disabled={!canNewGame} onClick={() => setDialog('new-game')}>
          {M.newGame.button}
        </button>
        <CardChecker revealed={revealed} onOpenChange={setCheckerOpen} />
      </div>

      {hydrated && drawStore.lastWriteFailed && (
        <p className={styles.notice} role="status">
          {M.storageFailed}
        </p>
      )}

      <ConfirmDialog
        open={dialog === 'undo'}
        tone="danger"
        title={M.undo.title}
        description={lastBall === null ? undefined : M.undo.description(formatBall(lastBall))}
        confirmLabel={M.undo.confirm}
        onConfirm={confirmUndo}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'new-game'}
        tone="danger"
        title={M.newGame.title}
        description={M.newGame.description}
        confirmLabel={M.newGame.confirm}
        onConfirm={confirmNewGame}
        onCancel={() => setDialog(null)}
      />

      <DebugHud controllerRef={controllerRef} phase={phase} pending={pending} />
    </main>
  );
}
