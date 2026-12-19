import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../random';
import { createCageSim } from './cage-sim';
import { createCrank, impulse, startAuto, stepCrank } from './crank';
import { TUNE } from './tune';

const STEP_MS = 1000 / TUNE.physics.stepHz;
const DT = STEP_MS / 1000;
const MAX_DRAW_MS = 8000;
const MAX_SETTLE_SEC = 6;
const { cx, cy, radius, thickness } = TUNE.cage;

describe('cage sim', () => {
  it('draws a full game of 75 unique balls, one exit per gate opening', { timeout: 60_000 }, () => {
    const random = mulberry32(20261219);
    const exits: number[] = [];
    const presented: number[] = [];
    const sim = createCageSim(TUNE, random, {
      onExit: (n) => exits.push(n),
      onPresented: (n) => presented.push(n),
    });
    const crank = createCrank();
    let available = Array.from({ length: 75 }, (_, i) => i + 1);
    sim.setAvailable(available, 'settled');

    let steps = 0;
    const t0 = performance.now();
    const step = () => {
      stepCrank(crank, DT, TUNE.crank);
      sim.step(STEP_MS, crank.angle);
      steps++;
    };

    for (let i = 0; i < MAX_SETTLE_SEC / DT && !sim.isAtRest(); i++) step();
    expect(sim.isAtRest()).toBe(true);

    const drawMs: number[] = [];
    while (available.length > 0) {
      // A random turn before each release: an auto turn, or a release while the cage coasts.
      const dir = random() < 0.5 ? 1 : -1;
      if (random() < 0.5) {
        startAuto(crank, 0.5 + random() * 1.5, dir);
        while (crank.mode === 'auto') step();
      } else {
        impulse(crank, dir * random() * TUNE.crank.maxOmega, TUNE.crank);
        const coastSteps = Math.floor(random() / DT);
        for (let i = 0; i < coastSteps; i++) step();
      }

      const before = exits.length;
      expect(sim.openGate()).toBe(true);
      expect(sim.openGate()).toBe(false);
      let waited = 0;
      while (exits.length === before && waited < MAX_DRAW_MS + 1000) {
        step();
        waited += STEP_MS;
      }
      expect(exits.length).toBe(before + 1);
      const n = exits[exits.length - 1];
      expect(available).toContain(n);
      drawMs.push(waited);
      available = available.filter((x) => x !== n);
      sim.setAvailable(available, 'drop');

      while (sim.phase !== 'idle') step();
      expect(presented[presented.length - 1]).toBe(n);
      expect(exits.length).toBe(before + 1);
      sim.forEachBall((b, exiting) => {
        expect(exiting).toBe(false);
        expect(Math.hypot(b.x - cx, b.y - cy)).toBeLessThanOrEqual(radius + thickness * 0.5);
      });
    }

    const msPerStep = (performance.now() - t0) / steps;
    let remaining = 0;
    sim.forEachBall(() => remaining++);
    expect(remaining).toBe(0);
    expect(sim.openGate()).toBe(false);
    sim.destroy();
    sim.destroy();

    expect(exits).toHaveLength(75);
    expect(new Set(exits).size).toBe(75);

    const sorted = [...drawMs].sort((a, b) => a - b);
    const pct = (p: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]);
    console.info(
      `cage-sim: p50 ${pct(0.5)} ms, p95 ${pct(0.95)} ms, worst ${pct(1)} ms, leaks ${sim.leaks}, ${msPerStep.toFixed(3)} ms/step`,
    );
    expect(sorted[sorted.length - 1]).toBeLessThanOrEqual(MAX_DRAW_MS);
  });
});
