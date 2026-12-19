import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../random';
import { createCageSim } from './cage-sim';
import { createCrank, isCrankIdle, launch, spinProgress, stepCrank } from './crank';
import { wrapPi } from './gate';
import { TUNE, type Tune } from './tune';

const STEP_MS = 1000 / TUNE.physics.stepHz;
const DT = STEP_MS / 1000;
const MAX_DRAW_MS = 8000;
const MAX_SETTLE_SEC = 6;
const MAX_REST_AFTER_STOP_SEC = 3;
const PIN_MIN_OMEGA = 0.5;
const { cx, cy, radius, thickness } = TUNE.cage;

function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  order.forEach(([, i], rank) => (out[i] = rank));
  return out;
}

function spearman(a: readonly number[], b: readonly number[]): number {
  const ra = ranks(a);
  const rb = ranks(b);
  const n = a.length;
  let d2 = 0;
  for (let i = 0; i < n; i++) d2 += (ra[i] - rb[i]) ** 2;
  return 1 - (6 * d2) / (n * (n * n - 1));
}

interface MixResult {
  /** Spearman rank correlation of the angular order in the cage frame, before vs after. */
  rho: number;
  /** Mean fraction of balls in the wall band that move with the wall. */
  pinned: number;
  /** Seconds from the stop of the cage to the rest of the pile. */
  restSec: number;
}

/** Launches a settled cage with the slingshot profile and measures how much the balls mix. */
function measureMixing(tune: Tune, strength: number, seed: number): MixResult {
  const sim = createCageSim(tune, mulberry32(seed), { onExit: () => {}, onPresented: () => {} });
  sim.setAvailable(
    Array.from({ length: 75 }, (_, i) => i + 1),
    'settled',
  );
  for (let i = 0; i < MAX_SETTLE_SEC / DT && !sim.isAtRest(); i++) sim.step(STEP_MS, 0);

  // Angles in the cage frame, measured from the circular mean of the pile: a rigid turn of the
  // whole pile keeps the order, and the ±π seam does not cut the pile.
  const cageFrameAngles = (cageAngle: number) => {
    const raw = new Map<number, number>();
    let sx = 0;
    let sy = 0;
    sim.forEachBall((b) => {
      const a = Math.atan2(b.y - cy, b.x - cx) - cageAngle;
      raw.set(b.number, a);
      sx += Math.cos(a);
      sy += Math.sin(a);
    });
    const mean = Math.atan2(sy, sx);
    const out = new Map<number, number>();
    for (const [n, a] of raw) out.set(n, wrapPi(a - mean));
    return out;
  };
  const before = cageFrameAngles(0);

  const crank = createCrank();
  launch(crank, strength, 1, tune.sling);
  let pinnedSum = 0;
  let samples = 0;
  const wallBand = radius - tune.ball.radius - 2;
  for (let i = 0; !isCrankIdle(crank); i++) {
    stepCrank(crank, DT, tune.sling);
    sim.step(STEP_MS, crank.angle);
    const w = crank.omega;
    // sample while the wall moves fast enough to tell a pinned ball from a resting one
    if (i % 6 !== 0 || Math.abs(w) < PIN_MIN_OMEGA) continue;
    let pinned = 0;
    let count = 0;
    sim.forEachBall((b) => {
      count++;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < wallBand) return;
      const vx = (b.x - b.px) / DT;
      const vy = (b.y - b.py) / DT;
      const wallSpeed = Math.abs(w) * dist;
      if (Math.hypot(vx + w * dy, vy - w * dx) < Math.max(20, 0.15 * wallSpeed)) pinned++;
    });
    pinnedSum += count ? pinned / count : 0;
    samples++;
  }
  const after = cageFrameAngles(crank.angle);
  const numbers = [...before.keys()].filter((n) => after.has(n));
  const rho = spearman(
    numbers.map((n) => before.get(n) ?? 0),
    numbers.map((n) => after.get(n) ?? 0),
  );
  let restSteps = 0;
  while (!sim.isAtRest() && restSteps < 10 / DT) {
    sim.step(STEP_MS, crank.angle);
    restSteps++;
  }
  sim.destroy();
  return { rho, pinned: pinnedSum / samples, restSec: restSteps * DT };
}

const MIX_SEEDS = [1, 2, 3, 4, 5, 6];

/** Mean |ρ| and pinned fraction over a few seeds, and the slowest rest. */
function mixSummary(tune: Tune, strength: number): MixResult {
  const runs = MIX_SEEDS.map((seed) => measureMixing(tune, strength, seed));
  const mean = (f: (r: MixResult) => number) => runs.reduce((s, r) => s + f(r), 0) / runs.length;
  return {
    rho: mean((r) => Math.abs(r.rho)),
    pinned: mean((r) => r.pinned),
    restSec: Math.max(...runs.map((r) => r.restSec)),
  };
}

describe('cage sim', () => {
  it('mixes the balls with every slingshot strength, and rests soon after the stop', { timeout: 60_000 }, () => {
    const results = [0, 0.5, 1].map((strength) => ({ strength, ...mixSummary(TUNE, strength) }));
    console.info(
      `cage-sim mixing: ${results
        .map((r) => `s ${r.strength}: |ρ| ${r.rho.toFixed(3)}, pinned ${(r.pinned * 100).toFixed(1)}%, rest ${r.restSec.toFixed(2)} s`)
        .join('; ')}`,
    );
    for (const r of results) {
      expect(r.rho).toBeLessThan(0.3);
      expect(r.pinned).toBeLessThan(0.15);
      expect(r.restSec).toBeLessThan(MAX_REST_AFTER_STOP_SEC);
    }
  });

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
      stepCrank(crank, DT, TUNE.sling);
      sim.step(STEP_MS, crank.angle);
      steps++;
    };

    for (let i = 0; i < MAX_SETTLE_SEC / DT && !sim.isAtRest(); i++) step();
    expect(sim.isAtRest()).toBe(true);

    const drawMs: number[] = [];
    while (available.length > 0) {
      // The slingshot flow: a launch, then the gate opens late in the spin after a hidden delay.
      launch(crank, random(), random() < 0.5 ? 1 : -1, TUNE.sling);
      const jitterSteps = Math.floor((random() * TUNE.draw.releaseJitterSec) / DT);
      while (spinProgress(crank) < TUNE.draw.releaseAt) step();
      for (let i = 0; i < jitterSteps; i++) step();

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
