import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../random';
import { createCageSim, finGeometry, type BallView, type CageSim } from './cage-sim';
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

/** A settled cage and the slingshot draw flow: the gate opens late in the spin after a hidden delay. */
function startGame(seed: number, numbers: readonly number[]) {
  const random = mulberry32(seed);
  const exits: number[] = [];
  const presented: number[] = [];
  const sim = createCageSim(TUNE, random, {
    onExit: (n) => exits.push(n),
    onPresented: (n) => presented.push(n),
  });
  const crank = createCrank();
  let available = [...numbers];
  let steps = 0;
  const step = () => {
    stepCrank(crank, DT, TUNE.sling);
    sim.step(STEP_MS, crank.angle);
    steps++;
  };
  sim.setAvailable(available, 'settled');
  for (let i = 0; i < MAX_SETTLE_SEC / DT && !sim.isAtRest(); i++) step();

  /** One draw, up to the presentation of the ball. */
  const draw = () => {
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
    available = available.filter((x) => x !== n);
    sim.setAvailable(available, 'drop');

    while (sim.phase !== 'idle') step();
    expect(presented[presented.length - 1]).toBe(n);
    expect(exits.length).toBe(before + 1);
    return { n, waited };
  };

  /** Steps until the spin stops and the sim rests. */
  const rest = () => {
    for (let i = 0; i < (2 * MAX_SETTLE_SEC) / DT && !(isCrankIdle(crank) && sim.isAtRest()); i++) step();
    expect(sim.isAtRest()).toBe(true);
  };

  return { sim, exits, draw, rest, step, angle: () => crank.angle, steps: () => steps, available: () => available };
}

/** Balls that show a gap to the ring, to every fin and to every other ball. */
function ballsInTheAir(sim: CageSim, cageAngle: number): number[] {
  const gap = 5;
  const r = TUNE.ball.radius;
  const fins = finGeometry(TUNE);
  const balls: BallView[] = [];
  sim.forEachBall((b) => balls.push(b));
  return balls
    .filter(({ number, x, y }) => {
      if (Math.hypot(x - cx, y - cy) >= radius - r - gap) return false;
      const onFin = fins.offsets.some((offset) => {
        const a = cageAngle + offset;
        const along = (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a);
        const proj = Math.min(radius, Math.max(radius - TUNE.cage.finLength, along));
        const dist = Math.hypot(x - cx - Math.cos(a) * proj, y - cy - Math.sin(a) * proj);
        return dist <= r + TUNE.cage.finThickness / 2 + gap;
      });
      return !onFin && !balls.some((o) => o.number !== number && Math.hypot(x - o.x, y - o.y) <= 2 * r + gap);
    })
    .map((b) => b.number);
}

const ALL_NUMBERS = Array.from({ length: 75 }, (_, i) => i + 1);

const positions = (sim: CageSim) => {
  const out = new Map<number, string>();
  sim.forEachBall((b) => out.set(b.number, `${b.x},${b.y}`));
  return out;
};

describe('cage sim', () => {
  it('mixes the balls with every slingshot strength, and rests soon after the stop', { timeout: 60_000 }, () => {
    const results = [0, 0.5, 1].map((strength) => ({ strength, ...mixSummary(TUNE, strength) }));
    console.info(
      `cage-sim mixing: ${results
        .map((r) => `s ${r.strength}: |ρ| ${r.rho.toFixed(3)}, pinned ${(r.pinned * 100).toFixed(1)}%, rest ${r.restSec.toFixed(2)} s`)
        .join('; ')}`,
    );
    for (const r of results) {
      expect(r.rho).toBeLessThan(0.2);
      expect(r.pinned).toBeLessThan(0.15);
      expect(r.restSec).toBeLessThan(MAX_REST_AFTER_STOP_SEC);
    }
  });

  it('moves the whole set on a refill, and no other ball when one ball returns', () => {
    const { sim, exits, draw, step, available } = startGame(7, ALL_NUMBERS);
    draw();
    draw();
    const before = positions(sim);
    sim.setAvailable([...available(), exits[1]], 'drop');
    const undone = positions(sim);
    expect(undone.size).toBe(before.size + 1);
    for (const [n, at] of before) expect(undone.get(n)).toBe(at);

    // a new game while the gate is open: the draw is dropped and every ball is placed again
    expect(sim.openGate()).toBe(true);
    sim.setAvailable([], 'drop');
    sim.setAvailable(ALL_NUMBERS.slice(0, 40), 'drop');
    expect(sim.gateOpen).toBe(false);
    const stayed = positions(sim);
    expect(sim.openGate()).toBe(true);
    sim.setAvailable(ALL_NUMBERS, 'drop');
    expect(sim.gateOpen).toBe(false);
    expect(sim.phase).toBe('idle');
    const refilled = positions(sim);
    expect(refilled.size).toBe(75);
    for (const [n, at] of stayed) expect(refilled.get(n)).not.toBe(at);

    // a new game while a ball is still in the tube: it goes back once, after its presentation
    const count = exits.length;
    expect(sim.openGate()).toBe(true);
    for (let i = 0; i < MAX_DRAW_MS / STEP_MS && exits.length === count; i++) step();
    expect(sim.phase).toBe('exiting');
    sim.setAvailable(ALL_NUMBERS, 'drop');
    expect(positions(sim).size).toBe(75);
    while (sim.phase !== 'idle') step();
    let balls = 0;
    sim.forEachBall((_, exiting) => {
      expect(exiting).toBe(false);
      balls++;
    });
    expect(balls).toBe(75);
    sim.destroy();
  });

  it('does not rest while a returned ball is still in the air', () => {
    const floating: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createCageSim(TUNE, mulberry32(seed), { onExit: () => {}, onPresented: () => {} });
      const settle = () => {
        for (let i = 0; i < MAX_SETTLE_SEC / DT && !sim.isAtRest(); i++) sim.step(STEP_MS, 0);
        expect(sim.isAtRest()).toBe(true);
      };
      sim.setAvailable(ALL_NUMBERS.slice(1), 'settled');
      settle();
      sim.setAvailable(ALL_NUMBERS, 'drop');
      settle();
      if (ballsInTheAir(sim, 0).length) floating.push(seed);
      sim.destroy();
    }
    expect(floating).toEqual([]);
  });

  it('does not rest with a ball in the air at the end of a draw', { timeout: 60_000 }, () => {
    const floating: string[] = [];
    for (const seed of [2, 4]) {
      const game = startGame(seed, ALL_NUMBERS);
      for (let d = 1; d <= 30; d++) {
        game.draw();
        game.rest();
        for (const n of ballsInTheAir(game.sim, game.angle())) floating.push(`seed ${seed}, draw ${d}, ball ${n}`);
      }
      game.sim.destroy();
    }
    expect(floating).toEqual([]);
  });

  it('does not read the numbers: reversed numbers give the mirrored draws', () => {
    const run = (numbers: readonly number[]) => {
      const game = startGame(11, numbers);
      return Array.from({ length: 6 }, () => game.draw().n);
    };
    const straight = run(ALL_NUMBERS);
    expect(run([...ALL_NUMBERS].reverse())).toEqual(straight.map((n) => 76 - n));
  });

  it('draws a full game of 75 unique balls, one exit per gate opening', { timeout: 60_000 }, () => {
    const t0 = performance.now();
    const { sim, exits, draw, steps, available } = startGame(20261219, ALL_NUMBERS);
    expect(sim.isAtRest()).toBe(true);

    const drawMs: number[] = [];
    while (available().length > 0) {
      drawMs.push(draw().waited);
      sim.forEachBall((b, exiting) => {
        expect(exiting).toBe(false);
        expect(Math.hypot(b.x - cx, b.y - cy)).toBeLessThanOrEqual(radius + thickness * 0.5);
      });
    }

    const msPerStep = (performance.now() - t0) / steps();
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
