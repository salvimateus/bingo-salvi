import type { Tune } from './tune';

export type CrankMode = 'idle' | 'spin';

/** The cage spin model: a slingshot kick that decays to a full stop. */
export interface CrankState {
  /** Continuous, never wrapped: physics needs a continuous angle. */
  angle: number;
  omega: number;
  mode: CrankMode;
  elapsed: number;
  duration: number;
  omega0: number;
  dir: 1 | -1;
  /** The angle at the launch; the spin angle is integrated from it in closed form. */
  startAngle: number;
}

type SlingTune = Tune['sling'];

export const createCrank = (): CrankState => ({
  angle: 0,
  omega: 0,
  mode: 'idle',
  elapsed: 0,
  duration: 0,
  omega0: 0,
  dir: 1,
  startAngle: 0,
});

/**
 * A slingshot kick: strength 0..1 (clamped) maps to omega0 between `minOmega` and `maxOmega`;
 * the spin decays to a full stop in `durationSec`.
 */
export function launch(s: CrankState, strength: number, dir: 1 | -1, t: SlingTune, durationSec: number = t.spinSec): void {
  const k = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
  s.omega0 = t.minOmega + (t.maxOmega - t.minOmega) * k;
  s.dir = dir < 0 ? -1 : 1;
  s.duration = Math.max(durationSec, 1e-3);
  s.elapsed = 0;
  s.startAngle = s.angle;
  s.omega = s.dir * s.omega0;
  s.mode = 'spin';
}

/** omega = omega0 · (1 − p)^decayPower, with the exact stop at p = 1. */
export function stepCrank(s: CrankState, dt: number, t: SlingTune): void {
  if (s.mode !== 'spin') return;
  s.elapsed = Math.min(s.duration, s.elapsed + dt);
  const p = s.elapsed / s.duration;
  const n = t.decayPower;
  const rest = 1 - p;
  // closed-form integral of the decay, so the total turn does not depend on the step size
  s.angle = s.startAngle + (s.dir * s.omega0 * s.duration * (1 - Math.pow(rest, n + 1))) / (n + 1);
  s.omega = s.dir * s.omega0 * Math.pow(rest, n);
  if (p >= 1) {
    s.omega = 0;
    s.mode = 'idle';
  }
}

export const spinProgress = (s: CrankState): number => (s.mode === 'spin' ? s.elapsed / s.duration : 1);

export const isCrankIdle = (s: CrankState): boolean => s.mode === 'idle';
