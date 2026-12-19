'use client';

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { FX } from '@/components/ui/fx-tune';
import { vibrate } from '@/lib/haptics';
import { createCageSim } from '@/lib/physics/cage-sim';
import {
  beginDrag,
  crankHandlePosition,
  createCrank,
  dragTo,
  endDrag,
  fullTurns,
  impulse,
  isCrankIdle,
  resetTurns,
  startAuto,
  stepCrank,
  turnProgress,
} from '@/lib/physics/crank';
import { TAU } from '@/lib/physics/gate';
import { createFixedLoop } from '@/lib/physics/loop';
import { createCageRenderer } from '@/lib/physics/renderer';
import { readThemeColors } from '@/lib/physics/theme-colors';
import { TUNE } from '@/lib/physics/tune';
import { cryptoRandom } from '@/lib/random';
import { sfx } from '@/lib/sfx';
import styles from './DrawMachine.module.css';
import { TurnCounter } from './TurnCounter';

export type MachinePhase = 'idle' | 'auto' | 'releasing' | 'presenting';

export interface DrawMachineController {
  /** Opens the gate. False with fewer turns than needed, outside `idle`, or with no balls. */
  release(): boolean;
  /** False outside `idle` or while the handle is dragged. */
  autoTurn(opts?: { durationSec?: number }): boolean;
}

export interface DrawMachineProps {
  /** Memoized by the parent: a new array means the set changed. */
  available: readonly number[];
  /** A dialog is open or the game is over: the handle ignores drags. */
  disabled: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  /** Not `ref`: it passes through next/dynamic. */
  controllerRef: RefObject<DrawMachineController | null>;
  /** Only when the integer changes (0 after each exit). */
  onTurnsChange(turns: number): void;
  onPhaseChange(phase: MachinePhase): void;
  /** At the exit: persist the draw now. */
  onDrawn(n: number): void;
  /** The ball settled in the tube: viewport px of its center and its diameter. */
  onPresented(n: number, from: { x: number; y: number; size: number }): void;
}

interface Machine extends DrawMachineController {
  setAvailable(numbers: readonly number[]): void;
  cancelDrag(): void;
}

const STEP_MS = 1000 / TUNE.physics.stepHz;
const RATCHET_STEP = TAU / 8;
const HIT_HALF = TUNE.crank.hitSizeCss / 2;
const KEY_IMPULSE: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function ballsLabel(count: number): string {
  if (count === 0) return 'Globo do bingo vazio';
  return `Globo do bingo com ${count} ${count === 1 ? 'bola' : 'bolas'}`;
}

export function DrawMachine(props: DrawMachineProps) {
  const { available, disabled, soundEnabled, controllerRef } = props;
  const propsRef = useRef(props);
  const stageRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const machineRef = useRef<Machine | null>(null);
  const [turns, setTurns] = useState(0);

  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useImperativeHandle(
    controllerRef,
    () => ({
      release: () => machineRef.current?.release() ?? false,
      autoTurn: (opts) => machineRef.current?.autoTurn(opts) ?? false,
    }),
    [],
  );

  useEffect(() => {
    const stage = stageRef.current;
    const back = backRef.current;
    const front = frontRef.current;
    const handle = handleRef.current;
    const counter = counterRef.current;
    if (!stage || !back || !front || !handle || !counter) return;

    let renderer: ReturnType<typeof createCageRenderer>;
    try {
      renderer = createCageRenderer(back, front, TUNE, readThemeColors());
    } catch {
      return; // no 2D canvas: the stage stays empty
    }

    const crank = createCrank();
    let phase: MachinePhase = 'idle';
    let emittedTurns = 0;
    let chimed = false;
    let prevAngle = 0;
    let ratchetBucket = 0;
    let progressShown = -1;
    let synced = false;
    let pointerId: number | null = null;
    let center = { x: 0, y: 0 };
    let shake: Animation | null = null;

    const setPhase = (next: MachinePhase) => {
      if (phase === next) return;
      phase = next;
      propsRef.current.onPhaseChange(next);
    };

    const emitTurns = (n: number) => {
      if (n === emittedTurns) return;
      emittedTurns = n;
      setTurns(n);
      propsRef.current.onTurnsChange(n);
      if (n >= TUNE.crank.turnsToRelease && !chimed) {
        chimed = true;
        sfx.chime();
        vibrate(15);
      }
    };

    const shakeStage = () => {
      if (propsRef.current.reducedMotion || typeof stage.animate !== 'function') return;
      const px = FX.shake.px;
      shake?.cancel();
      shake = stage.animate(
        [
          { transform: 'translate(0, 0)' },
          { transform: `translate(${-px}px, ${px * 0.5}px)` },
          { transform: `translate(${px}px, ${-px * 0.5}px)` },
          { transform: `translate(${-px * 0.5}px, ${px * 0.3}px)` },
          { transform: 'translate(0, 0)' },
        ],
        { duration: FX.shake.ms, easing: 'ease-out' },
      );
    };

    const sim = createCageSim(TUNE, cryptoRandom, {
      onExit(n) {
        setPhase('presenting');
        resetTurns(crank);
        chimed = false;
        emitTurns(0);
        propsRef.current.onDrawn(n);
        sfx.pop();
        vibrate([20, 40, 70]);
        shakeStage();
      },
      onPresented(n, at) {
        setPhase('idle');
        const p = renderer.worldToCss(at.x, at.y);
        const rect = stage.getBoundingClientRect();
        propsRef.current.onPresented(n, {
          x: rect.left + p.x,
          y: rect.top + p.y,
          size: 2 * TUNE.ball.radius * renderer.cssScale,
        });
      },
      onImpact(intensity) {
        sfx.impact(intensity);
      },
    });

    const placeHandle = (cageAngle: number) => {
      const w = crankHandlePosition(cageAngle, TUNE);
      const p = renderer.worldToCss(w.x, w.y);
      handle.style.transform = `translate(${(p.x - HIT_HALF).toFixed(1)}px, ${(p.y - HIT_HALF).toFixed(1)}px)`;
    };

    const showProgress = () => {
      const value = Math.round(Math.min(1, turnProgress(crank) / TUNE.crank.turnsToRelease) * 100) / 100;
      if (value === progressShown) return;
      progressShown = value;
      counter.style.setProperty('--turn-progress', String(value));
    };

    const loop = createFixedLoop({
      stepMs: STEP_MS,
      maxSubSteps: TUNE.physics.maxStepsPerFrame,
      maxFrameMs: TUNE.physics.maxFrameMs,
      step(dtMs) {
        prevAngle = crank.angle;
        const wasAuto = crank.mode === 'auto';
        stepCrank(crank, dtMs / 1000, TUNE.crank);
        sim.step(dtMs, crank.angle);
        emitTurns(fullTurns(crank));
        if (wasAuto && crank.mode !== 'auto' && phase === 'auto') setPhase('idle');
        // the gate can close with no exit when the parent empties the cage
        if (phase === 'releasing' && sim.phase === 'idle' && !sim.gateOpen) setPhase('idle');
        const bucket = Math.floor(crank.angle / RATCHET_STEP);
        if (bucket !== ratchetBucket) {
          ratchetBucket = bucket;
          sfx.ratchet();
        }
      },
      render(alpha) {
        const cageAngle = prevAngle + (crank.angle - prevAngle) * alpha;
        renderer.draw({ cageAngle, alpha, gateOpen: sim.gateOpen, sim });
        placeHandle(cageAngle);
        showProgress();
      },
      shouldSleep: () => isCrankIdle(crank) && pointerId === null && sim.phase === 'idle' && sim.isAtRest(),
    });
    const wake = () => loop.wake();

    // Crank handle
    const pointerAngle = (e: PointerEvent) => Math.atan2(e.clientY - center.y, e.clientX - center.x);

    const finishDrag = () => {
      if (pointerId === null) return;
      const id = pointerId;
      pointerId = null;
      delete handle.dataset.dragging;
      endDrag(crank);
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
      wake();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pointerId !== null || propsRef.current.disabled || crank.mode === 'auto') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      sfx.unlock();
      pointerId = e.pointerId;
      try {
        handle.setPointerCapture(e.pointerId);
      } catch {
        // the pointer is already gone
      }
      const rect = stage.getBoundingClientRect();
      const c = renderer.worldToCss(TUNE.cage.cx, TUNE.cage.cy);
      center = { x: rect.left + c.x, y: rect.top + c.y };
      handle.dataset.dragging = '';
      beginDrag(crank, pointerAngle(e));
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      dragTo(crank, pointerAngle(e), TUNE.crank);
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerId === pointerId) finishDrag();
    };

    const onContextMenu = (e: Event) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      const dir = KEY_IMPULSE[e.key];
      if (!dir) return;
      e.preventDefault();
      if (propsRef.current.disabled || crank.mode === 'auto') return;
      sfx.unlock();
      impulse(crank, dir * TUNE.crank.keyImpulse, TUNE.crank);
      wake();
    };

    handle.addEventListener('pointerdown', onPointerDown);
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', onPointerEnd);
    handle.addEventListener('pointercancel', onPointerEnd);
    handle.addEventListener('lostpointercapture', onPointerEnd);
    handle.addEventListener('contextmenu', onContextMenu);
    handle.addEventListener('keydown', onKeyDown);

    // Environment
    const resizeObserver = new ResizeObserver(() => {
      renderer.resize(stage.clientWidth, stage.clientHeight, window.devicePixelRatio || 1);
      wake();
    });
    resizeObserver.observe(stage);

    const schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      renderer.setColors(readThemeColors());
      wake();
    };
    schemeQuery.addEventListener('change', onScheme);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') loop.stop();
      else wake();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // The renderer rebuilds its ball sprites when the UI font loads; draw them even if the loop sleeps.
    let fontFrame = 0;
    const onFontsLoaded = () => {
      cancelAnimationFrame(fontFrame);
      fontFrame = requestAnimationFrame(wake);
    };
    const fonts = 'fonts' in document ? document.fonts : null;
    fonts?.addEventListener('loadingdone', onFontsLoaded);

    machineRef.current = {
      setAvailable(numbers) {
        const settled = !synced || propsRef.current.reducedMotion;
        synced = true;
        sim.setAvailable(numbers, settled ? 'settled' : 'drop');
        wake();
      },
      cancelDrag() {
        finishDrag();
      },
      release() {
        sfx.unlock();
        if (phase !== 'idle' || fullTurns(crank) < TUNE.crank.turnsToRelease) return false;
        if (!sim.openGate()) return false;
        setPhase('releasing');
        wake();
        return true;
      },
      autoTurn(opts) {
        sfx.unlock();
        if (phase !== 'idle' || pointerId !== null || crank.mode === 'drag') return false;
        const { autoMinSec, autoMaxSec, reducedAutoSec } = TUNE.crank;
        const duration =
          opts?.durationSec ??
          (propsRef.current.reducedMotion ? reducedAutoSec : autoMinSec + cryptoRandom() * (autoMaxSec - autoMinSec));
        startAuto(crank, duration, cryptoRandom() < 0.5 ? 1 : -1);
        setPhase('auto');
        wake();
        return true;
      },
    };

    return () => {
      machineRef.current = null;
      loop.stop();
      fonts?.removeEventListener('loadingdone', onFontsLoaded);
      cancelAnimationFrame(fontFrame);
      resizeObserver.disconnect();
      schemeQuery.removeEventListener('change', onScheme);
      document.removeEventListener('visibilitychange', onVisibility);
      handle.removeEventListener('pointerdown', onPointerDown);
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', onPointerEnd);
      handle.removeEventListener('pointercancel', onPointerEnd);
      handle.removeEventListener('lostpointercapture', onPointerEnd);
      handle.removeEventListener('contextmenu', onContextMenu);
      handle.removeEventListener('keydown', onKeyDown);
      if (pointerId !== null && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      delete handle.dataset.dragging;
      shake?.cancel();
      sim.destroy();
      renderer.destroy();
    };
  }, []);

  useEffect(() => {
    machineRef.current?.setAvailable(available);
  }, [available]);

  useEffect(() => {
    if (disabled) machineRef.current?.cancelDrag();
  }, [disabled]);

  useEffect(() => {
    sfx.setEnabled(soundEnabled);
  }, [soundEnabled]);

  return (
    <div ref={stageRef} className={styles.stage}>
      <canvas ref={backRef} className={styles.canvas} aria-hidden="true" />
      <canvas ref={frontRef} className={styles.canvas} role="img" aria-label={ballsLabel(available.length)} />
      <TurnCounter ref={counterRef} turns={turns} target={TUNE.crank.turnsToRelease} />
      <button
        ref={handleRef}
        type="button"
        className={styles.handle}
        aria-label="Manivela: arraste em círculo para girar o globo"
        aria-disabled={disabled || undefined}
      />
    </div>
  );
}
