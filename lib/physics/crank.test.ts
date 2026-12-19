import { describe, expect, it } from 'vitest';
import { createCrank, isCrankIdle, launch, spinProgress, stepCrank, type CrankState } from './crank';
import { TUNE } from './tune';

const s0 = TUNE.sling;
const DT = 1 / TUNE.physics.stepHz;

/** Steps until the spin stops; returns the step count and the largest jump of the angle. */
function runToStop(s: CrankState): { steps: number; maxJump: number } {
  let steps = 0;
  let maxJump = 0;
  while (!isCrankIdle(s) && steps < 10_000) {
    const before = s.angle;
    stepCrank(s, DT, s0);
    maxJump = Math.max(maxJump, Math.abs(s.angle - before));
    steps++;
  }
  return { steps, maxJump };
}

describe('crank (slingshot spin)', () => {
  it('spins with the minimum force at strength 0', () => {
    const s = createCrank();
    launch(s, 0, 1, s0);
    expect(s.omega).toBeCloseTo(s0.minOmega, 9);
    stepCrank(s, DT, s0);
    expect(s.angle).toBeGreaterThan(0);
  });

  it('caps the start speed at maxOmega', () => {
    const s = createCrank();
    launch(s, 5, 1, s0);
    expect(s.omega).toBeCloseTo(s0.maxOmega, 9);
    let peak = 0;
    while (!isCrankIdle(s)) {
      stepCrank(s, DT, s0);
      peak = Math.max(peak, Math.abs(s.omega));
    }
    expect(peak).toBeLessThanOrEqual(s0.maxOmega);
  });

  it.each([1, -1] as const)('turns in direction %i', (dir) => {
    const s = createCrank();
    launch(s, 0.5, dir, s0);
    runToStop(s);
    expect(Math.sign(s.angle)).toBe(dir);
  });

  it('stops in durationSec, within one step', () => {
    for (const duration of [s0.spinSec, s0.reducedSpinSec]) {
      const s = createCrank();
      launch(s, 1, 1, s0, duration);
      const { steps } = runToStop(s);
      expect(Math.abs(steps - duration / DT)).toBeLessThanOrEqual(1);
      expect(s.omega).toBe(0);
      expect(spinProgress(s)).toBe(1);
    }
  });

  it('keeps the angle continuous across launches', () => {
    const s = createCrank();
    launch(s, 1, 1, s0);
    for (let i = 0; i < 100; i++) stepCrank(s, DT, s0);
    const mid = s.angle;
    expect(spinProgress(s)).toBeGreaterThan(0);
    expect(spinProgress(s)).toBeLessThan(1);
    launch(s, 1, -1, s0);
    expect(s.angle).toBe(mid);
    const { maxJump } = runToStop(s);
    expect(maxJump).toBeLessThanOrEqual(s0.maxOmega * DT + 1e-9);
    runToStop(s);
    launch(s, 0.3, 1, s0);
    expect(runToStop(s).maxJump).toBeLessThanOrEqual(s0.maxOmega * DT + 1e-9);
  });
});
