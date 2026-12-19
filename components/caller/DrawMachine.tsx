'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { FX } from '@/components/ui/fx-tune';
import { vibrate } from '@/lib/haptics';
import { createCageSim } from '@/lib/physics/cage-sim';
import { createCrank, isCrankIdle, launch, spinProgress, stepCrank } from '@/lib/physics/crank';
import { TAU } from '@/lib/physics/gate';
import { createFixedLoop } from '@/lib/physics/loop';
import { createCageRenderer } from '@/lib/physics/renderer';
import { readThemeColors } from '@/lib/physics/theme-colors';
import { TUNE } from '@/lib/physics/tune';
import { cryptoRandom } from '@/lib/random';
import { sfx } from '@/lib/sfx';
import styles from './DrawMachine.module.css';
import { DrawTimer, type TimerState } from './DrawTimer';
import { CALLER_MESSAGES } from './messages';

const M = CALLER_MESSAGES.machine;

export type MachinePhase = 'idle' | 'aiming' | 'spinning' | 'releasing' | 'presenting';

export interface DrawMachineController {
  /** Launch with the given strength (0..1) and direction, or random ones (crypto) when omitted. False if the phase is not idle, the machine is disabled, or the cage is empty. */
  startDraw(opts?: { strength?: number; direction?: 1 | -1; durationSec?: number }): boolean;
}

export interface DrawMachineProps {
  /** Memoized by the parent: a new array means the set changed. */
  available: readonly number[];
  /** A dialog is open or the game is over: no new draw starts (the knob ignores input); a draw in progress continues. */
  disabled: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  /** Not `ref`: it passes through next/dynamic. */
  controllerRef: RefObject<DrawMachineController | null>;
  /** 'aiming' while the knob is pulled. */
  onPhaseChange(phase: MachinePhase): void;
  /** Integer seconds left of the spin while 'spinning' (3, 2, 1); null otherwise. */
  onCountdown(secondsLeft: number | null): void;
  /** At the exit: persist the draw now. */
  onDrawn(n: number): void;
  /** The ball settled in the tube: viewport px of its center and its diameter. */
  onPresented(n: number, from: { x: number; y: number; size: number }): void;
}

interface Machine extends DrawMachineController {
  setAvailable(numbers: readonly number[]): void;
  disable(): void;
}

interface Draw {
  spinSec: number;
  releaseAtSec: number;
  elapsed: number;
}

interface Vec {
  x: number;
  y: number;
}

interface Aim {
  /** |pull| / maxPull, 0..1. */
  len: number;
  strength: number;
  dir: 1 | -1;
}

/** Slingshot drawing in world units (the SVG viewBox is the world box). */
const SLING = {
  /** The fork sits on the right side of the cage, fixed in the world. */
  anchorFactor: 0.8,
  postGap: 26,
  postRadius: 5,
  knobRadius: 13,
  aimScale: 1.15,
  /** Strength share of a straight radial pull; a fully tangential pull gets 1. */
  radialShare: 0.35,
  /** Below this |sin θ| the pull is almost radial and the direction keeps its last value. */
  minTangentSin: 0.15,
  arrowRadiusFactor: 0.62,
  arrowMinSweep: 0.35 * Math.PI,
  arrowMaxSweep: 1.5 * Math.PI,
  keyStep: 0.1,
  snapMs: 450,
  snapTauMs: 90,
  snapPeriodMs: 160,
  ballRadius: 6,
  flightMs: 150,
  burstCount: 8,
  burstMs: 380,
  burstDistance: 20,
  burstRadius: 2.6,
} as const;

const STEP_MS = 1000 / TUNE.physics.stepHz;
const RATCHET_STEP = TAU / 8;
const { cx: CX, cy: CY, radius: CAGE_R } = TUNE.cage;
const { width: WORLD_W, height: WORLD_H } = TUNE.world;
const AX = CX + SLING.anchorFactor * CAGE_R;
const AY = CY;
/** Radial unit vector at the anchor (from the cage center). */
const RAD_LEN = Math.hypot(AX - CX, AY - CY);
const RAD: Vec = { x: (AX - CX) / RAD_LEN, y: (AY - CY) / RAD_LEN };
/** The pull direction that launches clockwise: F = -pull, torque = r × F > 0. */
const CW_PULL: Vec = { x: RAD.y, y: -RAD.x };
const ARROW_R = CAGE_R * SLING.arrowRadiusFactor;
/** The pulled knob stays this far (CSS px) from the viewport edges. */
const VIEWPORT_MARGIN = 8;
const BURST_PARTS = Array.from({ length: SLING.burstCount }, (_, i) => i);
const STAGE_STYLE = { '--knob-size': `${TUNE.sling.knobSizeCss}px` } as CSSProperties;
const TIMER_IDLE: TimerState = { kind: 'idle' };
const TIMER_RELEASING: TimerState = { kind: 'releasing' };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ZERO: Vec = { x: 0, y: 0 };

/** Leaf green, then gold, then red with the strength. */
function bandColor(strength: number): string {
  if (strength <= 0.5) return `color-mix(in oklch, var(--gold) ${Math.round(strength * 200)}%, var(--leaf))`;
  return `color-mix(in oklch, var(--berry) ${Math.round((strength - 0.5) * 200)}%, var(--gold))`;
}

function arrowPath(strength: number, dir: 1 | -1): string {
  const sweep = SLING.arrowMinSweep + (SLING.arrowMaxSweep - SLING.arrowMinSweep) * strength;
  const a0 = -Math.PI / 2;
  const a1 = a0 + dir * sweep;
  const x0 = CX + ARROW_R * Math.cos(a0);
  const y0 = CY + ARROW_R * Math.sin(a0);
  const x1 = CX + ARROW_R * Math.cos(a1);
  const y1 = CY + ARROW_R * Math.sin(a1);
  const large = sweep > Math.PI ? 1 : 0;
  const flag = dir === 1 ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${ARROW_R} ${ARROW_R} 0 ${large} ${flag} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/** Where a stone thrown from the anchor along `u` (unit, world) meets the inner side of the ring. */
function ringHit(u: Vec): Vec {
  const dx = AX - CX;
  const dy = AY - CY;
  const b = dx * u.x + dy * u.y;
  const t = -b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy - CAGE_R * CAGE_R)));
  return { x: AX + u.x * t, y: AY + u.y * t };
}

export function DrawMachine(props: DrawMachineProps) {
  const { available, disabled, soundEnabled, controllerRef } = props;
  const propsRef = useRef(props);
  const stageRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const slingRef = useRef<SVGSVGElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<HTMLDivElement>(null);
  const machineRef = useRef<Machine | null>(null);
  const [timer, setTimer] = useState<TimerState>(TIMER_IDLE);
  const uid = useId();
  const markerId = `${uid}-arrow`;
  const keysId = `${uid}-keys`;

  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useImperativeHandle(
    controllerRef,
    () => ({
      startDraw: (opts) => machineRef.current?.startDraw(opts) ?? false,
    }),
    [],
  );

  useEffect(() => {
    const stage = stageRef.current;
    const back = backRef.current;
    const front = frontRef.current;
    const svg = slingRef.current;
    const knob = knobRef.current;
    const timerEl = timerRef.current;
    if (!stage || !back || !front || !svg || !knob || !timerEl) return;
    const part = <T extends SVGElement>(name: string) => svg.querySelector<T>(`[data-part="${name}"]`);
    const bandA = part<SVGLineElement>('band-a');
    const bandB = part<SVGLineElement>('band-b');
    const knobDot = part<SVGGElement>('knob');
    const arrow = part<SVGPathElement>('arrow');
    const path = part<SVGLineElement>('path');
    const snowball = part<SVGCircleElement>('snowball');
    const flakes = BURST_PARTS.map((i) => part<SVGCircleElement>(`flake-${i}`));
    if (!bandA || !bandB || !knobDot || !arrow || !path || !snowball || flakes.some((f) => !f)) return;

    let renderer: ReturnType<typeof createCageRenderer>;
    try {
      renderer = createCageRenderer(back, front, TUNE, readThemeColors());
    } catch {
      return; // no 2D canvas: the stage stays empty
    }

    const crank = createCrank();
    let phase: MachinePhase = 'idle';
    let draw: Draw | null = null;
    let shownSeconds: number | null = null;
    let ballCount = 0;
    let prevAngle = 0;
    let ratchetBucket = 0;
    let progressShown = -1;
    let synced = false;
    let shake: Animation | null = null;
    // aim: pull vector of the knob from the anchor, in CSS px
    let pointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let maxPull: number = TUNE.sling.maxPullCss;
    let pull: Vec = ZERO;
    let lastDir: 1 | -1 = 1;
    let keyAim = false;
    let aimShown = '';
    let snap: { from: Vec; start: number } | null = null;
    let flight: { start: number; to: Vec; strength: number; dir: 1 | -1; durationSec?: number } | null = null;
    let burst: { start: number; at: Vec; angles: number[] } | null = null;

    const setPhase = (next: MachinePhase) => {
      if (phase === next) return;
      phase = next;
      propsRef.current.onPhaseChange(next);
    };

    const showCountdown = (seconds: number | null) => {
      if (seconds === shownSeconds) return;
      shownSeconds = seconds;
      propsRef.current.onCountdown(seconds);
    };

    const readMaxPull = () => Math.max(1, Math.min(TUNE.sling.maxPullCss, stage.clientWidth * 0.4));

    // The stage rect, read once per gesture: the knob may leave the stage but not the viewport.
    let stageRect = { left: 0, top: 0 };
    const readStageRect = () => {
      const r = stage.getBoundingClientRect();
      stageRect = { left: r.left, top: r.top };
    };

    /** Clamps a pull to the `maxPull` circle, then keeps the visible knob inside the viewport. */
    const clampPull = (p: Vec): Vec => {
      const d = Math.hypot(p.x, p.y);
      const k = d > maxPull ? maxPull / d : 1;
      const a = renderer.worldToCss(AX, AY);
      const margin = VIEWPORT_MARGIN + SLING.knobRadius * SLING.aimScale * (renderer.cssScale || 1);
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const kx = clamp(stageRect.left + a.x + p.x * k, margin, vw - margin);
      const ky = clamp(stageRect.top + a.y + p.y * k, margin, vh - margin);
      return { x: kx - stageRect.left - a.x, y: ky - stageRect.top - a.y };
    };

    /** The stone flies opposite to the pull; the spin follows the torque of that throw at the anchor. */
    const aimOf = (p: Vec): Aim => {
      const d = Math.hypot(p.x, p.y);
      if (d < 1e-6) return { len: 0, strength: 0, dir: lastDir };
      const len = clamp(d / maxPull, 0, 1);
      const sin = (RAD.x * p.y - RAD.y * p.x) / d; // cross(r̂, pull) / |pull|
      if (Math.abs(sin) >= SLING.minTangentSin) lastDir = sin > 0 ? -1 : 1; // torque = r × (-pull)
      return { len, strength: len * (SLING.radialShare + (1 - SLING.radialShare) * Math.abs(sin)), dir: lastDir };
    };

    // Slingshot overlay: knob, bands, trajectory and arrow follow the pull with no React render.
    const drawSling = (p: Vec, aim: Aim | null) => {
      const scale = renderer.cssScale || 1;
      const kx = AX + p.x / scale;
      const ky = AY + p.y / scale;
      for (const band of [bandA, bandB]) {
        band.setAttribute('x2', kx.toFixed(2));
        band.setAttribute('y2', ky.toFixed(2));
      }
      knobDot.setAttribute('transform', `translate(${kx.toFixed(2)} ${ky.toFixed(2)}) scale(${aim ? SLING.aimScale : 1})`);
      svg.style.setProperty('--sling-color', bandColor(aim ? aim.strength : 0));
      svg.toggleAttribute('data-aiming', aim !== null);
      if (aim) {
        arrow.setAttribute('d', arrowPath(aim.strength, aim.dir));
        const d = Math.hypot(p.x, p.y);
        const hit = d > 1e-6 ? ringHit({ x: -p.x / d, y: -p.y / d }) : { x: AX, y: AY };
        path.setAttribute('x1', kx.toFixed(2));
        path.setAttribute('y1', ky.toFixed(2));
        path.setAttribute('x2', hit.x.toFixed(2));
        path.setAttribute('y2', hit.y.toFixed(2));
      }
      const a = renderer.worldToCss(AX, AY);
      const half = TUNE.sling.knobSizeCss / 2;
      knob.style.transform = `translate(${(a.x - half + p.x).toFixed(1)}px, ${(a.y - half + p.y).toFixed(1)}px)`;
    };

    const showAim = () => {
      const aim = aimOf(pull);
      drawSling(pull, aim);
      const percent = Math.round(aim.strength * 100);
      const key = `${percent}:${aim.dir}`;
      if (key === aimShown) return;
      aimShown = key;
      setTimer({ kind: 'aiming', percent, dir: aim.dir });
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
        draw = null;
        setPhase('presenting');
        setTimer(TIMER_IDLE);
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

    const canAim = () => phase === 'idle' && flight === null && !propsRef.current.disabled && ballCount > 0;

    const beginAim = () => {
      maxPull = readMaxPull();
      readStageRect();
      pull = ZERO;
      lastDir = 1;
      knob.dataset.aiming = '';
      setPhase('aiming');
      showAim();
    };

    const endAim = () => {
      pointerId = null;
      keyAim = false;
      aimShown = '';
      delete knob.dataset.aiming;
    };

    const cancelAim = () => {
      if (phase !== 'aiming' || flight) return;
      const id = pointerId;
      endAim();
      if (id !== null && knob.hasPointerCapture(id)) knob.releasePointerCapture(id);
      snap = propsRef.current.reducedMotion ? null : { from: pull, start: performance.now() };
      pull = ZERO;
      drawSling(snap?.from ?? ZERO, null);
      setPhase('idle');
      setTimer(TIMER_IDLE);
      wake();
    };

    /** The stone hits the ring: the cage starts to spin. */
    const startSpin = (strength: number, dir: 1 | -1, durationSec?: number) => {
      const reduced = propsRef.current.reducedMotion;
      const spinSec = Math.max(0.1, durationSec ?? (reduced ? TUNE.sling.reducedSpinSec : TUNE.sling.spinSec));
      const jitter = reduced ? TUNE.draw.reducedReleaseJitterSec : TUNE.draw.releaseJitterSec;
      launch(crank, strength, dir, TUNE.sling, spinSec);
      draw = { spinSec, releaseAtSec: spinSec * TUNE.draw.releaseAt + cryptoRandom() * jitter, elapsed: 0 };
      setPhase('spinning');
      const seconds = Math.ceil(spinSec);
      showCountdown(seconds);
      setTimer({ kind: 'spinning', seconds });
      sfx.tick();
      wake();
    };

    /** Releases the slingshot from the pull `from` (CSS px): snap back, snowball flight, then the spin at the impact. */
    const fire = (strength: number, dir: 1 | -1, from: Vec, durationSec?: number) => {
      endAim();
      setPhase('aiming'); // the draw is committed: no new aim until the spin starts
      pull = ZERO;
      const reduced = propsRef.current.reducedMotion;
      snap = reduced ? null : { from, start: performance.now() };
      drawSling(snap?.from ?? ZERO, null);
      sfx.snap();
      if (reduced) {
        startSpin(strength, dir, durationSec);
        return;
      }
      // a zero pull (keyboard Enter at rest) throws along the clockwise tangent
      const d = Math.hypot(from.x, from.y);
      const u = d > 1e-6 ? { x: -from.x / d, y: -from.y / d } : { x: -CW_PULL.x, y: -CW_PULL.y };
      flight = { start: performance.now(), to: ringHit(u), strength, dir, durationSec };
      wake();
    };

    const stepFlight = (now: number) => {
      if (!flight) return;
      const t = (now - flight.start) / SLING.flightMs;
      if (t < 1) {
        const x = AX + (flight.to.x - AX) * t;
        const y = AY + (flight.to.y - AY) * t;
        snowball.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
        snowball.style.opacity = '1';
        return;
      }
      const { to, strength, dir, durationSec } = flight;
      flight = null;
      snowball.style.opacity = '0';
      burst = { start: now, at: to, angles: BURST_PARTS.map(() => Math.random() * TAU) };
      sfx.thud();
      shakeStage();
      startSpin(strength, dir, durationSec);
    };

    const stepBurst = (now: number) => {
      if (!burst) return;
      const t = (now - burst.start) / SLING.burstMs;
      const done = t >= 1;
      const ease = 1 - (1 - Math.min(1, t)) ** 2;
      flakes.forEach((flake, i) => {
        if (!flake || !burst) return;
        const a = burst.angles[i];
        const r = SLING.burstDistance * ease * (0.6 + 0.4 * ((i % 3) / 2));
        flake.setAttribute('transform', `translate(${(burst.at.x + Math.cos(a) * r).toFixed(2)} ${(burst.at.y + Math.sin(a) * r).toFixed(2)})`);
        flake.style.opacity = done ? '0' : (1 - t).toFixed(2);
      });
      if (done) burst = null;
    };

    const stepDraw = (dt: number) => {
      if (phase === 'spinning' && draw) {
        draw.elapsed += dt;
        if (draw.elapsed >= draw.releaseAtSec) {
          draw = null;
          showCountdown(null);
          if (sim.openGate()) {
            setPhase('releasing');
            setTimer(TIMER_RELEASING);
            sfx.chime();
          } else {
            setPhase('idle');
            setTimer(TIMER_IDLE);
          }
        } else {
          const seconds = Math.max(1, Math.ceil(draw.spinSec - draw.elapsed - 1e-9));
          if (seconds !== shownSeconds) {
            showCountdown(seconds);
            setTimer({ kind: 'spinning', seconds });
            sfx.tick();
          }
        }
      }
      // the gate can close with no exit when the parent empties the cage
      if (phase === 'releasing' && sim.phase === 'idle' && !sim.gateOpen) {
        setPhase('idle');
        setTimer(TIMER_IDLE);
      }
    };

    const stepSnap = (now: number) => {
      if (!snap) return;
      const t = now - snap.start;
      if (t >= SLING.snapMs) {
        snap = null;
        drawSling(ZERO, null);
        return;
      }
      const k = Math.exp(-t / SLING.snapTauMs) * Math.cos((TAU * t) / SLING.snapPeriodMs);
      drawSling({ x: snap.from.x * k, y: snap.from.y * k }, null);
    };

    const showProgress = () => {
      let value = 0;
      if (phase === 'releasing') value = 1;
      else if (phase === 'spinning') value = clamp(spinProgress(crank), 0, 1);
      value = Math.round(value * 100) / 100;
      if (value === progressShown) return;
      progressShown = value;
      timerEl.style.setProperty('--draw-progress', String(value));
    };

    const loop = createFixedLoop({
      stepMs: STEP_MS,
      maxSubSteps: TUNE.physics.maxStepsPerFrame,
      maxFrameMs: TUNE.physics.maxFrameMs,
      step(dtMs) {
        prevAngle = crank.angle;
        stepCrank(crank, dtMs / 1000, TUNE.sling);
        sim.step(dtMs, crank.angle);
        stepDraw(dtMs / 1000);
        const bucket = Math.floor(crank.angle / RATCHET_STEP);
        if (bucket !== ratchetBucket) {
          ratchetBucket = bucket;
          sfx.ratchet();
        }
      },
      render(alpha) {
        const cageAngle = prevAngle + (crank.angle - prevAngle) * alpha;
        renderer.draw({ cageAngle, alpha, gateOpen: sim.gateOpen, sim });
        const now = performance.now();
        stepSnap(now);
        stepFlight(now);
        stepBurst(now);
        showProgress();
      },
      shouldSleep: () =>
        (phase === 'idle' || phase === 'aiming') &&
        snap === null &&
        flight === null &&
        burst === null &&
        isCrankIdle(crank) &&
        sim.isAtRest(),
    });
    const wake = () => loop.wake();

    // Knob input
    const onPointerDown = (e: PointerEvent) => {
      if (pointerId !== null || keyAim || !canAim()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      sfx.unlock();
      pointerId = e.pointerId;
      try {
        knob.setPointerCapture(e.pointerId);
      } catch {
        // the pointer is already gone
      }
      downX = e.clientX;
      downY = e.clientY;
      beginAim();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pull = clampPull({ x: e.clientX - downX, y: e.clientY - downY });
      showAim();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (Math.hypot(pull.x, pull.y) < TUNE.sling.deadzoneCss) {
        cancelAim();
        return;
      }
      const aim = aimOf(pull);
      fire(aim.strength, aim.dir, pull);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) cancelAim();
    };

    const onContextMenu = (e: Event) => e.preventDefault();

    const KEY_AXES: Record<string, Vec> = {
      ArrowUp: CW_PULL,
      ArrowDown: { x: -CW_PULL.x, y: -CW_PULL.y },
      ArrowRight: RAD,
      ArrowLeft: { x: -RAD.x, y: -RAD.y },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const axis = KEY_AXES[key];
      if (!axis && key !== 'Enter' && key !== ' ' && key !== 'Escape') return;
      if (key === 'Escape') {
        if (keyAim) {
          e.preventDefault();
          cancelAim();
        }
        return;
      }
      e.preventDefault();
      if (pointerId !== null || flight) return;
      if (!keyAim) {
        if (!canAim()) return;
        sfx.unlock();
        keyAim = true;
        beginAim();
      }
      if (axis) {
        const step = SLING.keyStep * maxPull;
        pull = clampPull({ x: pull.x + axis.x * step, y: pull.y + axis.y * step });
        showAim();
        return;
      }
      // Enter or Space: a zero pull launches with the minimum force, clockwise
      if (Math.hypot(pull.x, pull.y) < 1e-6) {
        fire(0, 1, ZERO);
        return;
      }
      const aim = aimOf(pull);
      fire(aim.strength, aim.dir, pull);
    };

    const onBlur = () => {
      if (keyAim) cancelAim();
    };

    knob.addEventListener('pointerdown', onPointerDown);
    knob.addEventListener('pointermove', onPointerMove);
    knob.addEventListener('pointerup', onPointerUp);
    knob.addEventListener('pointercancel', onPointerCancel);
    knob.addEventListener('lostpointercapture', onPointerCancel);
    knob.addEventListener('contextmenu', onContextMenu);
    knob.addEventListener('keydown', onKeyDown);
    knob.addEventListener('blur', onBlur);

    // Environment
    const resizeObserver = new ResizeObserver(() => {
      renderer.resize(stage.clientWidth, stage.clientHeight, window.devicePixelRatio || 1);
      drawSling(pull, phase === 'aiming' && !flight ? aimOf(pull) : null);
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
        ballCount = numbers.length;
        sim.setAvailable(numbers, settled ? 'settled' : 'drop');
        wake();
      },
      disable() {
        cancelAim();
      },
      startDraw(opts) {
        sfx.unlock();
        if (!canAim()) return false;
        maxPull = readMaxPull();
        readStageRect();
        if (opts?.strength === undefined && opts?.direction === undefined) {
          // a random pull vector: random angle, length 50% to 100%
          lastDir = cryptoRandom() < 0.5 ? 1 : -1; // used when the random pull is almost radial
          const angle = cryptoRandom() * TAU;
          const len = (0.5 + 0.5 * cryptoRandom()) * maxPull;
          const from = clampPull({ x: Math.cos(angle) * len, y: Math.sin(angle) * len });
          const aim = aimOf(from);
          fire(aim.strength, aim.dir, from, opts?.durationSec);
          return true;
        }
        const strength = clamp(opts.strength ?? 0.5 + 0.5 * cryptoRandom(), 0, 1);
        const dir = opts.direction ?? (cryptoRandom() < 0.5 ? 1 : -1);
        // a tangential pull of that strength, so the juice matches the launch
        const len = Math.max(strength, 0.25) * maxPull * dir;
        fire(strength, dir, clampPull({ x: CW_PULL.x * len, y: CW_PULL.y * len }), opts.durationSec);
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
      knob.removeEventListener('pointerdown', onPointerDown);
      knob.removeEventListener('pointermove', onPointerMove);
      knob.removeEventListener('pointerup', onPointerUp);
      knob.removeEventListener('pointercancel', onPointerCancel);
      knob.removeEventListener('lostpointercapture', onPointerCancel);
      knob.removeEventListener('contextmenu', onContextMenu);
      knob.removeEventListener('keydown', onKeyDown);
      knob.removeEventListener('blur', onBlur);
      if (pointerId !== null && knob.hasPointerCapture(pointerId)) knob.releasePointerCapture(pointerId);
      delete knob.dataset.aiming;
      shake?.cancel();
      sim.destroy();
      renderer.destroy();
    };
  }, []);

  useEffect(() => {
    machineRef.current?.setAvailable(available);
  }, [available]);

  useEffect(() => {
    if (disabled) machineRef.current?.disable();
  }, [disabled]);

  useEffect(() => {
    sfx.setEnabled(soundEnabled);
  }, [soundEnabled]);

  return (
    <div className={styles.root} style={STAGE_STYLE}>
      <div ref={stageRef} className={styles.stage}>
        <canvas ref={backRef} className={styles.canvas} aria-hidden="true" />
        <canvas ref={frontRef} className={styles.canvas} role="img" aria-label={M.canvasLabel(available.length)} />
        <DrawTimer ref={timerRef} state={timer} />
      </div>
      {/* The slingshot layer is outside the clipped stage, so the pulled knob and bands can leave it. */}
      <svg
        ref={slingRef}
        className={styles.sling}
        viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <marker id={markerId} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" className={styles.arrowHead} />
          </marker>
        </defs>
        <path data-part="arrow" className={styles.arrow} markerEnd={`url(#${markerId})`} />
        <line data-part="path" className={styles.path} x1={AX} y1={AY} x2={AX} y2={AY} />
        <line data-part="band-a" className={styles.band} x1={AX} y1={AY - SLING.postGap} x2={AX} y2={AY} />
        <line data-part="band-b" className={styles.band} x1={AX} y1={AY + SLING.postGap} x2={AX} y2={AY} />
        <circle className={styles.post} cx={AX} cy={AY - SLING.postGap} r={SLING.postRadius} />
        <circle className={styles.post} cx={AX} cy={AY + SLING.postGap} r={SLING.postRadius} />
        <g data-part="knob" transform={`translate(${AX} ${AY})`}>
          <circle className={styles.knobDot} r={SLING.knobRadius} />
          <circle className={styles.knobCore} r={SLING.knobRadius * 0.4} />
        </g>
        <circle data-part="snowball" className={styles.snowball} r={SLING.ballRadius} />
        {BURST_PARTS.map((i) => (
          <circle key={i} data-part={`flake-${i}`} className={styles.flake} r={SLING.burstRadius} />
        ))}
      </svg>
      <div className={styles.knobLayer}>
        <button
          ref={knobRef}
          type="button"
          className={styles.knob}
          aria-label={M.slingLabel}
          aria-describedby={keysId}
          aria-disabled={disabled || undefined}
        />
      </div>
      <span id={keysId} hidden>
        {M.slingKeys}
      </span>
    </div>
  );
}
