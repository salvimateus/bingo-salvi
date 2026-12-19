'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { isGameOver, remainingNumbers } from '@/lib/draw-state';
import { drawStore } from '@/lib/stores';
import type { DrawMachineController, MachinePhase } from './DrawMachine';
import styles from './DebugHud.module.css';

interface BingoDebugApi {
  state(): { drawn: number[]; remaining: number[] };
  drawMany(n: number): Promise<number[]>;
}

declare global {
  interface Window {
    __bingo?: BingoDebugApi;
  }
}

export interface DebugHudProps {
  controllerRef: RefObject<DrawMachineController | null>;
  phase: MachinePhase;
  turns: number;
  pending: number | null;
}

interface Live {
  phase: MachinePhase;
  turns: number;
  pending: number | null;
}

const AUTO_TURN_SEC = 0.6;
const POLL_MS = 50;
const STEP_TIMEOUT_MS = 20_000;

const noopSubscribe = () => () => {};
const readDebugFlag = () => new URLSearchParams(window.location.search).get('debug') === '1';
const serverDebugFlag = () => false;

function waitFor(check: () => boolean, what: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const tick = () => {
      if (check()) return resolve();
      if (performance.now() - started > STEP_TIMEOUT_MS) return reject(new Error(`drawMany: timeout while waiting for ${what}`));
      window.setTimeout(tick, POLL_MS);
    };
    tick();
  });
}

/** Debug overlay and `window.__bingo`, only with `?debug=1`. */
export function DebugHud(props: DebugHudProps) {
  const enabled = useSyncExternalStore(noopSubscribe, readDebugFlag, serverDebugFlag);
  return enabled ? <DebugHudPanel {...props} /> : null;
}

function DebugHudPanel({ controllerRef, phase, turns, pending }: DebugHudProps) {
  const [fps, setFps] = useState(0);
  const liveRef = useRef<Live>({ phase, turns, pending });

  useEffect(() => {
    liveRef.current = { phase, turns, pending };
  });

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let since = performance.now();
    const tick = (now: number) => {
      frames++;
      if (now - since >= 1000) {
        setFps(Math.round((frames * 1000) / (now - since)));
        frames = 0;
        since = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const drawnNow = () => drawStore.getSnapshot()?.drawn ?? [];
    const settled = () => liveRef.current.phase === 'idle' && liveRef.current.pending === null;

    const drawOne = async (): Promise<number | null> => {
      await waitFor(settled, 'the machine to rest');
      const state = drawStore.getSnapshot();
      if (!state || isGameOver(state)) return null;
      const controller = controllerRef.current;
      if (!controller) throw new Error('drawMany: the machine is not ready');
      const before = state.drawn.length;

      if (liveRef.current.turns < 2) {
        if (!controller.autoTurn({ durationSec: AUTO_TURN_SEC })) throw new Error('drawMany: autoTurn was refused');
        await waitFor(() => liveRef.current.turns >= 2 && liveRef.current.phase === 'idle', 'two turns');
      }
      if (!controller.release()) throw new Error('drawMany: release was refused');
      await waitFor(() => drawnNow().length > before && settled(), 'the ball to reach the display');
      return drawnNow()[drawnNow().length - 1] ?? null;
    };

    const api: BingoDebugApi = {
      state() {
        const state = drawStore.getSnapshot() ?? { drawn: [] };
        return { drawn: [...state.drawn], remaining: remainingNumbers(state) };
      },
      async drawMany(n) {
        const out: number[] = [];
        for (let i = 0; i < n; i++) {
          const ball = await drawOne();
          if (ball === null) break;
          out.push(ball);
        }
        return out;
      },
    };

    window.__bingo = api;
    return () => {
      if (window.__bingo === api) delete window.__bingo;
    };
  }, [controllerRef]);

  return (
    <div className={styles.hud} aria-hidden="true">
      <span>{fps} fps</span>
      <span>{phase}</span>
      <span>voltas {turns}</span>
    </div>
  );
}
