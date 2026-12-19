import { describe, expect, it } from 'vitest';
import {
  beginDrag,
  crankHandlePosition,
  createCrank,
  dragTo,
  endDrag,
  fullTurns,
  impulse,
  startAuto,
  stepCrank,
  type CrankState,
} from './crank';
import { TAU, wrapPi } from './gate';
import { TUNE } from './tune';

const c = TUNE.crank;
const DT = 1 / TUNE.physics.stepHz;

/** Drags the pointer at a constant angular speed, feeding wrapped atan2-like angles. */
function dragAt(s: CrankState, omega: number, seconds: number): void {
  let pointer = 0;
  beginDrag(s, wrapPi(pointer));
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    pointer += omega * DT;
    dragTo(s, wrapPi(pointer), c);
    stepCrank(s, DT, c);
  }
}

describe('crank', () => {
  it('unwraps the pointer angle across the ±π seam', () => {
    const s = createCrank();
    beginDrag(s, 3.1);
    dragTo(s, -3.1, c);
    expect(s.target).toBeCloseTo(TAU - 6.2, 6);
    dragTo(s, 3.1, c);
    expect(s.target).toBeCloseTo(0, 6);
  });

  it.each([1, -1])('counts 2 full turns in direction %i', (dir) => {
    const s = createCrank();
    dragAt(s, dir * 4, (2.05 * TAU) / 4);
    endDrag(s);
    expect(fullTurns(s)).toBe(2);
    expect(Math.sign(s.angle)).toBe(dir);
  });

  it('does not count a slow tremor', () => {
    const s = createCrank();
    beginDrag(s, 0);
    const amp = 0.05;
    const freq = 0.5; // peak speed 2π·f·amp ≈ 0.16 rad/s, below countMinOmega
    for (let i = 0; i < 20 / DT; i++) {
      dragTo(s, amp * Math.sin(TAU * freq * i * DT), c);
      stepCrank(s, DT, c);
    }
    expect(s.travel).toBe(0);
    expect(fullTurns(s)).toBe(0);
  });

  it('credits the turns to release after an auto turn', () => {
    const s = createCrank();
    startAuto(s, c.reducedAutoSec, 1);
    for (let i = 0; i < (c.reducedAutoSec + 0.5) / DT; i++) stepCrank(s, DT, c);
    expect(s.mode).toBe('idle');
    expect(fullTurns(s)).toBeGreaterThanOrEqual(c.turnsToRelease);
  });

  it('coasts to a stop in under 2.5 s from maxOmega', () => {
    const s = createCrank();
    impulse(s, c.maxOmega, c);
    let seconds = 0;
    while (s.mode !== 'idle' && seconds < 10) {
      stepCrank(s, DT, c);
      seconds += DT;
    }
    expect(s.mode).toBe('idle');
    expect(seconds).toBeLessThan(2.5);
  });

  it('never passes maxOmega', () => {
    const s = createCrank();
    let pointer = 0;
    beginDrag(s, 0);
    for (let i = 0; i < 2 / DT; i++) {
      pointer += 30 * DT;
      dragTo(s, wrapPi(pointer), c);
      stepCrank(s, DT, c);
      expect(Math.abs(s.omega)).toBeLessThanOrEqual(c.maxOmega);
    }
    endDrag(s);
    impulse(s, 100, c);
    for (let i = 0; i < 3 / DT; i++) {
      stepCrank(s, DT, c);
      expect(Math.abs(s.omega)).toBeLessThanOrEqual(c.maxOmega);
    }
    startAuto(s, c.autoMaxSec, -1);
    for (let i = 0; i < c.autoMaxSec / DT; i++) {
      stepCrank(s, DT, c);
      expect(Math.abs(s.omega)).toBeLessThanOrEqual(c.maxOmega);
    }
  });

  it('puts the handle on the right of the center at angle 0', () => {
    const p = crankHandlePosition(0, TUNE);
    expect(p.x).toBeCloseTo(TUNE.cage.cx + c.armFactor * TUNE.cage.radius, 6);
    expect(p.y).toBeCloseTo(TUNE.cage.cy, 6);
  });
});
