import { TAU, wrapPi } from './gate';
import type { Tune } from './tune';

export type CrankMode = 'idle' | 'drag' | 'coast' | 'auto';

export interface CrankState {
  angle: number;
  omega: number;
  mode: CrankMode;
  target: number;
  lastPointer: number;
  omegaEma: number;
  travel: number;
  autoElapsed: number;
  autoDuration: number;
  autoDir: 1 | -1;
}

type CrankTune = Tune['crank'];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const createCrank = (): CrankState => ({
  angle: 0,
  omega: 0,
  mode: 'idle',
  target: 0,
  lastPointer: 0,
  omegaEma: 0,
  travel: 0,
  autoElapsed: 0,
  autoDuration: 0,
  autoDir: 1,
});

export function beginDrag(s: CrankState, pointerAngle: number): void {
  if (s.mode === 'auto') return;
  s.mode = 'drag';
  s.lastPointer = pointerAngle;
  s.target = s.angle;
  s.omegaEma = s.omega;
}

export function dragTo(s: CrankState, pointerAngle: number, t: CrankTune): void {
  if (s.mode !== 'drag') return;
  s.target += wrapPi(pointerAngle - s.lastPointer); // unwrap across the atan2 seam
  s.lastPointer = pointerAngle;
  s.target = s.angle + clamp(s.target - s.angle, -t.maxLag, t.maxLag); // no wind-up of hidden turns
}

export function endDrag(s: CrankState): void {
  if (s.mode !== 'drag') return;
  s.mode = 'coast';
  s.omega = s.omegaEma;
}

export function startAuto(s: CrankState, durationSec: number, dir: 1 | -1): void {
  s.mode = 'auto';
  s.autoElapsed = 0;
  s.autoDuration = Math.max(durationSec, 1e-3);
  s.autoDir = dir;
}

export function impulse(s: CrankState, deltaOmega: number, t: CrankTune): void {
  if (s.mode === 'auto' || s.mode === 'drag') return;
  s.mode = 'coast';
  s.omega = clamp(s.omega + deltaOmega, -t.maxOmega, t.maxOmega);
}

function envelope(p: number, rampFrac: number): number {
  const up = Math.min(1, p / rampFrac);
  const down = Math.min(1, (1 - p) / (rampFrac * 1.6));
  const e = Math.max(0, Math.min(up, down));
  return e * e * (3 - 2 * e);
}

export function stepCrank(s: CrankState, dt: number, t: CrankTune): void {
  let omega = 0;
  if (s.mode === 'drag') {
    omega = clamp((s.target - s.angle) / dt, -t.maxOmega, t.maxOmega);
    s.omegaEma += (omega - s.omegaEma) * Math.min(1, dt / t.releaseSmoothingSec);
  } else if (s.mode === 'coast') {
    omega = clamp(s.omega, -t.maxOmega, t.maxOmega) * Math.exp(-dt / t.coastTau);
    if (Math.abs(omega) < t.stopOmega) {
      omega = 0;
      s.mode = 'idle';
    }
  } else if (s.mode === 'auto') {
    s.autoElapsed += dt;
    const p = Math.min(1, s.autoElapsed / s.autoDuration);
    omega = s.autoDir * Math.min(t.autoOmega, t.maxOmega) * envelope(p, Math.min(0.3, t.rampSec / s.autoDuration));
    if (p >= 1) {
      omega = 0;
      s.mode = 'idle';
      s.travel = Math.max(s.travel, t.turnsToRelease * TAU);
    }
  }
  s.omega = omega;
  const d = omega * dt;
  s.angle += d; // never wrap: physics needs a continuous angle
  if (s.mode === 'auto' || Math.abs(omega) >= t.countMinOmega) s.travel += Math.abs(d);
}

export const isCrankIdle = (s: CrankState): boolean => s.mode === 'idle';

export const fullTurns = (s: CrankState): number => Math.floor(s.travel / TAU + 1e-9);

export const turnProgress = (s: CrankState): number => s.travel / TAU;

export function resetTurns(s: CrankState): void {
  s.travel = 0;
}

/** Handle position in world units: starts on the right (angle 0) and turns with the cage. */
export function crankHandlePosition(cageAngle: number, t: Tune): { x: number; y: number } {
  const arm = t.crank.armFactor * t.cage.radius;
  return { x: t.cage.cx + arm * Math.cos(cageAngle), y: t.cage.cy + arm * Math.sin(cageAngle) };
}
