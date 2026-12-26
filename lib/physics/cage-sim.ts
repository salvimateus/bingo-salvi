import Matter from 'matter-js';
import { cryptoShuffle, type RandomFn } from '../random';
import { TAU, isInGateWindow, wrapPi } from './gate';
import { setAngleKinematic, setPositionKinematic } from './matter-ext';
import type { Tune } from './tune';

const { Engine, Bodies, Body, Composite, Events } = Matter;

const CAT_RING = 0x0001;
const CAT_BALL = 0x0002;
const CAT_TUBE = 0x0004;
const CAT_EXITING = 0x0008;
// matter-js scales `getVelocity` and `setVelocity` to this delta
const BASE_DELTA_MS = 1000 / 60;

export type SimPhase = 'idle' | 'releasing' | 'exiting';

export interface BallView {
  number: number;
  x: number;
  y: number;
  angle: number;
  px: number;
  py: number;
  pAngle: number;
}

export interface CageSimEvents {
  /** The result is final here: persist it. */
  onExit(n: number): void;
  /** The ball settled in the tube: start the flight. World units. */
  onPresented(n: number, at: { x: number; y: number }): void;
  /** Collision intensity in [0, 1], at most once per step. */
  onImpact?(intensity: number): void;
  onKick?(): void;
}

export interface CageSim {
  readonly phase: SimPhase;
  readonly gateOpen: boolean;
  readonly segmentPresent: readonly boolean[];
  /** Fins next to the open gate leave the world with it; see `finGeometry`. */
  readonly finPresent: readonly boolean[];
  /** Balls that left the ring and were put back inside. */
  readonly leaks: number;
  /**
   * Idempotent diff: removes missing numbers and adds new ones. One new number moves no other ball. More than one is a
   * refill: the cage empties, an open gate closes, and every ball is placed again. A wanted number that is still in the
   * exit tube goes back after its presentation.
   */
  setAvailable(numbers: readonly number[], placement: 'settled' | 'drop'): void;
  /** False if the gate is already open, a ball is exiting, or the cage is empty. */
  openGate(): boolean;
  step(dtMs: number, cageAngle: number): void;
  isAtRest(): boolean;
  forEachBall(fn: (b: BallView, exiting: boolean) => void): void;
  /** Idempotent. */
  destroy(): void;
}

interface BallRecord {
  body: Matter.Body;
  view: BallView;
}

export interface Point {
  x: number;
  y: number;
}

export interface TubeGeometry {
  /** Half width of the straight channel (inner faces). */
  innerHalf: number;
  /** Half width of the funnel mouth; it covers every position of the gate gap. */
  mouthHalf: number;
  wall: number;
  /** Distances from the cage center along the gate axis. */
  mouth: number;
  neck: number;
  bottom: number;
  /** Inner faces in world units, from the mouth to the floor. */
  left: readonly Point[];
  right: readonly Point[];
}

export function tubeGeometry(t: Tune): TubeGeometry {
  const { cx, cy, radius: R, thickness: T, segments: count, gateAngle, gateSegments } = t.cage;
  const pitch = TAU / count;
  const gx = Math.cos(gateAngle);
  const gy = Math.sin(gateAngle);
  const at = (a: number, c: number): Point => ({ x: cx + gx * a - gy * c, y: cy + gy * a + gx * c });
  const gapChord = gateSegments * 2 * R * Math.tan(Math.PI / count);
  const innerHalf = Math.min(gapChord / 2 - t.tube.clearance, t.ball.radius + t.tube.maxHalfExtra);
  // The removed segment sits anywhere within half a pitch of the gate axis.
  const mouthHalf = gapChord / 2 + (R + T) * Math.sin(pitch / 2);
  const mouth = R + T;
  const neck = mouth + t.tube.funnelLength;
  const bottom = R + T + t.tube.length;
  return {
    innerHalf,
    mouthHalf,
    wall: t.tube.wallThickness,
    mouth,
    neck,
    bottom,
    left: [at(mouth, -mouthHalf), at(neck, -innerHalf), at(bottom, -innerHalf)],
    right: [at(mouth, mouthHalf), at(neck, innerHalf), at(bottom, innerHalf)],
  };
}

/** Fin centers: `radius` from the cage center, at `cageAngle + offsets[k]`. */
export function finGeometry(t: Tune): { radius: number; offsets: readonly number[] } {
  const offsets: number[] = [];
  for (let k = 0; k < t.cage.finCount; k++) offsets.push(((k + 0.25) / t.cage.finCount) * TAU);
  return { radius: t.cage.radius - t.cage.finLength / 2 + 2, offsets };
}

export function createCageSim(t: Tune, random: RandomFn, ev: CageSimEvents): CageSim {
  const { cx, cy, radius: R, thickness: T, segments: count, gateAngle, gateSegments } = t.cage;
  const r = t.ball.radius;
  const pitch = TAU / count;
  // Gate axis (g) points from the center to the gate; n is its normal.
  const gx = Math.cos(gateAngle);
  const gy = Math.sin(gateAngle);
  const nx = -gy;
  const ny = gx;
  const along = (p: Point) => (p.x - cx) * gx + (p.y - cy) * gy;
  const across = (p: Point) => (p.x - cx) * nx + (p.y - cy) * ny;
  const fromAxes = (a: number, c: number): Point => ({ x: cx + gx * a + nx * c, y: cy + gy * a + ny * c });

  const engine = Engine.create({
    enableSleeping: false,
    positionIterations: t.physics.positionIterations,
    velocityIterations: t.physics.velocityIterations,
  });
  engine.gravity.y = t.physics.gravityY;
  const world = engine.world;

  // Ring
  const segLength = 2 * R * Math.tan(Math.PI / count) * t.cage.segmentOverlap;
  const ringRadius = R + T / 2;
  const segs: Matter.Body[] = [];
  const present: boolean[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) * pitch;
    segs.push(
      Bodies.rectangle(cx + ringRadius * Math.cos(a), cy + ringRadius * Math.sin(a), segLength, T, {
        isStatic: true,
        angle: a + Math.PI / 2,
        friction: t.wall.friction,
        frictionStatic: t.wall.frictionStatic,
        restitution: t.wall.restitution,
        collisionFilter: { category: CAT_RING, mask: CAT_BALL },
      }),
    );
    present.push(true);
  }
  Composite.add(world, segs);

  // Fins: short inward bars fixed to the ring
  const { radius: finRadius, offsets: finOffsets } = finGeometry(t);
  const fins: Matter.Body[] = [];
  for (const off of finOffsets) {
    fins.push(
      Bodies.rectangle(cx + finRadius * Math.cos(off), cy + finRadius * Math.sin(off), t.cage.finLength, t.cage.finThickness, {
        isStatic: true,
        angle: off,
        friction: t.wall.friction,
        frictionStatic: t.wall.frictionStatic,
        restitution: t.wall.restitution,
        chamfer: { radius: t.cage.finThickness / 2 - 0.5 },
        collisionFilter: { category: CAT_RING, mask: CAT_BALL },
      }),
    );
  }
  if (fins.length) Composite.add(world, fins);
  const finPresent = fins.map(() => true);
  const finGateMargin = (pitch * gateSegments) / 2 + pitch;

  // Exit funnel and tube, below the ring band so only the ring gap filters the balls
  const tg = tubeGeometry(t);
  const wallT = tg.wall;
  const tubeOpts = {
    isStatic: true,
    friction: 0,
    restitution: 0.1,
    collisionFilter: { category: CAT_TUBE, mask: CAT_BALL | CAT_EXITING },
  };
  const tube: Matter.Body[] = [];
  const addWall = (p1: Point, p2: Point, outX: number, outY: number) => {
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) + wallT * 0.5;
    const mx = (p1.x + p2.x) / 2 + (outX * wallT) / 2;
    const my = (p1.y + p2.y) / 2 + (outY * wallT) / 2;
    tube.push(Bodies.rectangle(mx, my, len, wallT, { ...tubeOpts, angle: Math.atan2(p2.y - p1.y, p2.x - p1.x) }));
  };
  for (const [side, line] of [
    [-1, tg.left],
    [1, tg.right],
  ] as const) {
    for (let i = 0; i + 1 < line.length; i++) {
      const p1 = line[i];
      const p2 = line[i + 1];
      // outward normal: perpendicular to the wall, away from the tube axis
      let ox = -(p2.y - p1.y);
      let oy = p2.x - p1.x;
      const l = Math.hypot(ox, oy) || 1;
      ox /= l;
      oy /= l;
      if ((ox * nx + oy * ny) * side < 0) {
        ox = -ox;
        oy = -oy;
      }
      addWall(p1, p2, ox, oy);
    }
  }
  const floor = fromAxes(tg.bottom + wallT / 2, 0);
  tube.push(Bodies.rectangle(floor.x, floor.y, 2 * (tg.innerHalf + wallT), wallT, { ...tubeOpts, angle: gateAngle + Math.PI / 2 }));
  Composite.add(world, tube);

  const exitAlong = R + T * 0.6;
  const tubeAcross = tg.mouthHalf;
  const leakDist = R + T * 0.5;
  const gatePoint = fromAxes(R, 0);

  // Spawn lattice (relative to the center)
  const lattice: Point[] = [];
  {
    const spacing = r * 2 * t.ball.spawnSpacing;
    const limit = R - r * 1.4;
    const n = Math.ceil(R / spacing) + 1;
    for (let row = -n; row <= n; row++) {
      for (let col = -n; col <= n; col++) {
        const x = col * spacing + (row % 2 ? spacing / 2 : 0);
        const y = row * spacing * 0.866;
        if (Math.hypot(x, y) < limit) lattice.push({ x: cx + x, y: cy + y });
      }
    }
  }

  const balls = new Map<number, BallRecord>();
  let exiting: (BallRecord & { elapsed: number }) | null = null;
  // set when the exiting number is wanted again (a new game from another tab)
  let returning: 'settled' | 'drop' | null = null;
  let phase: SimPhase = 'idle';
  let gateOpen = false;
  let gateElapsed = 0;
  let kicks = 0;
  let restCount = 0;
  let leaks = 0;
  let lastAngle = 0;
  let destroyed = false;
  let impactMax = 0;
  let calm = true;

  const onCollisionStart = (e: Matter.IEventCollision<Matter.Engine>) => {
    for (const pair of e.pairs) {
      const v = Math.hypot(pair.bodyA.velocity.x - pair.bodyB.velocity.x, pair.bodyA.velocity.y - pair.bodyB.velocity.y);
      if (v > impactMax) impactMax = v;
    }
  };
  if (ev.onImpact) Events.on(engine, 'collisionStart', onCollisionStart);

  function placeRing(cageAngle: number): void {
    for (let i = 0; i < count; i++) {
      const a = cageAngle + (i + 0.5) * pitch;
      const seg = segs[i];
      setPositionKinematic(seg, { x: cx + ringRadius * Math.cos(a), y: cy + ringRadius * Math.sin(a) }, true);
      setAngleKinematic(seg, a + Math.PI / 2, true);
    }
    for (let k = 0; k < fins.length; k++) {
      const a = cageAngle + finOffsets[k];
      setPositionKinematic(fins[k], { x: cx + finRadius * Math.cos(a), y: cy + finRadius * Math.sin(a) }, true);
      setAngleKinematic(fins[k], a, true);
    }
  }

  function syncGate(cageAngle: number): void {
    for (let i = 0; i < count; i++) {
      const want = !(gateOpen && isInGateWindow(i, cageAngle, count, gateSegments, gateAngle));
      if (want === present[i]) continue;
      present[i] = want;
      if (want) Composite.add(world, segs[i]);
      else Composite.remove(world, segs[i]);
    }
    // A fin next to the open gap would cradle balls over it.
    for (let k = 0; k < fins.length; k++) {
      const want = !(gateOpen && Math.abs(wrapPi(cageAngle + finOffsets[k] - gateAngle)) < finGateMargin);
      if (want === finPresent[k]) continue;
      finPresent[k] = want;
      if (want) Composite.add(world, fins[k]);
      else Composite.remove(world, fins[k]);
    }
  }

  /** Whether a ball at `p` comes closer to a fin than `gap`. */
  function nearFin(p: Point, cageAngle: number, gap: number): boolean {
    const clear = r + t.cage.finThickness / 2 + gap;
    const inner = R - t.cage.finLength;
    for (const off of finOffsets) {
      const a = cageAngle + off;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const proj = Math.min(R, Math.max(inner, dx * ux + dy * uy));
      if (Math.hypot(dx - ux * proj, dy - uy * proj) < clear) return true;
    }
    return false;
  }

  function freePoints(): Point[] {
    const minDist = r * 2.02;
    return lattice.filter((p) => {
      if (nearFin(p, lastAngle, 1)) return false;
      for (const b of balls.values()) {
        if (Math.hypot(b.body.position.x - p.x, b.body.position.y - p.y) < minDist) return false;
      }
      return true;
    });
  }

  function addBall(n: number, p: Point): void {
    const body = Bodies.circle(
      p.x,
      p.y,
      r,
      {
        restitution: t.ball.restitution,
        friction: t.ball.friction,
        frictionStatic: t.ball.frictionStatic,
        frictionAir: calm ? t.rest.calmFrictionAir : t.ball.frictionAir,
        density: t.ball.density,
        slop: t.ball.slop,
        collisionFilter: { category: CAT_BALL, mask: CAT_RING | CAT_BALL | CAT_TUBE },
      },
      t.ball.sides,
    );
    const angle = random() * TAU;
    Body.setAngle(body, angle);
    const view: BallView = { number: n, x: p.x, y: p.y, angle, px: p.x, py: p.y, pAngle: angle };
    balls.set(n, { body, view });
    Composite.add(world, body);
  }

  function removeBall(n: number): void {
    const rec = balls.get(n);
    if (!rec) return;
    Composite.remove(world, rec.body);
    balls.delete(n);
  }

  /** Whether each ball touches the ring, a fin or another ball, within `rest.contactGap`. */
  function allSupported(): boolean {
    const gap = t.rest.contactGap;
    for (const { body } of balls.values()) {
      const { x, y } = body.position;
      if (Math.hypot(x - cx, y - cy) >= R - r - gap || nearFin(body.position, lastAngle, gap)) continue;
      let touching = false;
      for (const other of balls.values()) {
        if (other.body === body || Math.hypot(other.body.position.x - x, other.body.position.y - y) > 2 * r + gap) continue;
        touching = true;
        break;
      }
      if (!touching) return false;
    }
    return true;
  }

  function placeBalls(numbers: readonly number[], placement: 'settled' | 'drop'): void {
    let pts = cryptoShuffle(freePoints(), random);
    if (placement === 'settled') pts = pts.sort((a, b) => along(b) - along(a)).slice(0, numbers.length);
    pts = cryptoShuffle(pts, random);
    const jitter = placement === 'settled' ? 1 : t.ball.spawnJitter;
    // shuffled, so the creation order (matter-js resolves pairs by body id) never follows the numbers
    cryptoShuffle(numbers, random).forEach((n, i) => {
      const base = pts[i] ?? fromAxes(-R * 0.3, (random() - 0.5) * R);
      addBall(n, { x: base.x + (random() - 0.5) * jitter, y: base.y + (random() - 0.5) * jitter });
    });
  }

  /** Puts an escaped ball back at the inner wall at the same angle, without its outward speed. */
  function rescue(body: Matter.Body): void {
    leaks++;
    const dx = body.position.x - cx;
    const dy = body.position.y - cy;
    const d = Math.hypot(dx, dy);
    const ux = dx / d;
    const uy = dy / d;
    const v = Body.getVelocity(body);
    const outward = Math.max(0, v.x * ux + v.y * uy);
    Body.setPosition(body, { x: cx + ux * (R - r), y: cy + uy * (R - r) });
    Body.setVelocity(body, { x: v.x - outward * ux, y: v.y - outward * uy });
  }

  function kick(level: number): void {
    const list: { rec: BallRecord; d: number }[] = [];
    for (const rec of balls.values()) {
      list.push({ rec, d: Math.hypot(rec.body.position.x - gatePoint.x, rec.body.position.y - gatePoint.y) });
    }
    list.sort((a, b) => a.d - b.d);
    for (let i = 0; i < list.length; i++) {
      if (list[i].d >= t.gate.kickRadius && i >= t.gate.kickMinBalls) break;
      const b = list[i].rec.body;
      const mag = Math.min(t.gate.kickMaxSpeed, level * (1 + random()));
      const v = Body.getVelocity(b);
      if (list[i].d < t.gate.kickPushRadius) {
        // over the gap: push into it, with a random sideways part
        const a = mag * (0.3 + random() * 0.7);
        const c = (random() - 0.5) * 2 * mag;
        Body.setVelocity(b, { x: v.x + gx * a + nx * c, y: v.y + gy * a + ny * c });
      } else {
        // elsewhere (a ball held by a fin or a heap): hop toward a point above the gate
        const target = fromAxes(R * t.gate.kickAimFactor, (random() - 0.5) * 2 * r);
        const dx = target.x - b.position.x;
        const dy = target.y - b.position.y;
        const l = Math.hypot(dx, dy) || 1;
        Body.setVelocity(b, { x: v.x + (dx / l) * mag, y: v.y + (dy / l) * mag });
      }
    }
    ev.onKick?.();
  }

  /**
   * Artificial air jets while the cage turns: each ball gets about `jetRate` random pushes for each second (biased
   * upward), and a ball that rides the wall gets an inward hop. The jet rate and the hop strength are full from
   * `fullOmega` up and fade only below it, so the mixing lasts until the cage almost stops.
   */
  function stir(omega: number, dtMs: number): void {
    const tb = t.turbulence;
    const w = Math.abs(omega);
    if (w < tb.minOmega) return;
    const level = Math.min(1, w / tb.fullOmega);
    const dt = dtMs / 1000;
    const pJet = tb.jetRate * dt * level;
    const pPin = tb.antiPinRate * dt;
    const band = R - r - tb.pinBand;
    const baseSec = BASE_DELTA_MS / 1000; // getVelocity units: px per base delta
    for (const rec of balls.values()) {
      const b = rec.body;
      let ix = 0;
      let iy = 0;
      if (random() < pJet) {
        // mostly against gravity, like the air jets of a lottery machine, so balls fly over the heap
        const a = -Math.PI / 2 + (random() - 0.5) * 2 * tb.jetSpread;
        const m = tb.jetSpeed * (0.6 + random() * 0.4);
        ix += Math.cos(a) * m;
        iy += Math.sin(a) * m;
      }
      const dx = b.position.x - cx;
      const dy = b.position.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > band && random() < pPin) {
        const v = Body.getVelocity(b);
        const wx = -omega * dy * baseSec;
        const wy = omega * dx * baseSec;
        if (Math.hypot(v.x - wx, v.y - wy) < tb.pinTolerance * Math.hypot(wx, wy)) {
          const a = Math.atan2(-dy, -dx) + (random() - 0.5) * 2 * tb.antiPinSpread;
          const m = tb.antiPinSpeed * level * (0.6 + random() * 0.4);
          ix += Math.cos(a) * m;
          iy += Math.sin(a) * m;
        }
      }
      // a jet never pushes a ball into the ring: near the wall its outward part turns inward
      if (dist > R - r - tb.wallGuard) {
        const out = (ix * dx + iy * dy) / dist;
        if (out > 0) {
          ix -= (2 * out * dx) / dist;
          iy -= (2 * out * dy) / dist;
        }
      }
      if (ix === 0 && iy === 0) continue;
      const mag = Math.hypot(ix, iy);
      if (mag > tb.maxImpulse) {
        ix *= tb.maxImpulse / mag;
        iy *= tb.maxImpulse / mag;
      }
      const v = Body.getVelocity(b);
      Body.setVelocity(b, { x: v.x + ix, y: v.y + iy });
    }
  }

  /** Extra air drag while the cage stands still: low-grip balls would rock on the curved floor for long. */
  function setCalm(next: boolean): void {
    if (next === calm) return;
    calm = next;
    const air = calm ? t.rest.calmFrictionAir : t.ball.frictionAir;
    for (const rec of balls.values()) rec.body.frictionAir = air;
  }

  function snapshotPrev(rec: BallRecord): void {
    rec.view.px = rec.view.x;
    rec.view.py = rec.view.y;
    rec.view.pAngle = rec.view.angle;
  }

  function snapshotCur(rec: BallRecord): void {
    rec.view.x = rec.body.position.x;
    rec.view.y = rec.body.position.y;
    rec.view.angle = rec.body.angle;
  }

  return {
    get phase() {
      return phase;
    },
    get gateOpen() {
      return gateOpen;
    },
    get segmentPresent() {
      return present;
    },
    get finPresent() {
      return finPresent;
    },
    get leaks() {
      return leaks;
    },

    setAvailable(numbers, placement) {
      if (destroyed) return;
      const wanted = new Set(numbers);
      for (const n of [...balls.keys()]) if (!wanted.has(n)) removeBall(n);
      const out = exiting?.view.number;
      returning = out !== undefined && wanted.has(out) ? placement : null;
      let toAdd = [...wanted].filter((n) => !balls.has(n) && n !== out);
      // A refill (new game) empties the cage, so the balls that had stayed get no head start.
      if (toAdd.length > 1) {
        for (const n of [...balls.keys()]) removeBall(n);
        toAdd = [...wanted].filter((n) => n !== out);
      }
      // the gate closes with no exit when the cage empties, also for a refill
      if (balls.size === 0 && gateOpen) {
        gateOpen = false;
        phase = exiting ? 'exiting' : 'idle';
        syncGate(lastAngle);
      }
      if (toAdd.length) placeBalls(toAdd, placement);
      restCount = 0;
    },

    openGate() {
      if (destroyed || gateOpen || exiting || balls.size === 0) return false;
      gateOpen = true;
      gateElapsed = 0;
      kicks = 0;
      phase = 'releasing';
      restCount = 0;
      const j = t.gate.openJitter;
      for (const rec of balls.values()) {
        const v = Body.getVelocity(rec.body);
        Body.setVelocity(rec.body, { x: v.x + (random() - 0.5) * 2 * j, y: v.y + (random() - 0.5) * 2 * j });
      }
      return true;
    },

    step(dtMs, cageAngle) {
      if (destroyed) return;
      const moved = cageAngle !== lastAngle;
      const omega = dtMs > 0 ? (cageAngle - lastAngle) / (dtMs / 1000) : 0;
      lastAngle = cageAngle;

      // 1. kinematic ring and fins, gate window
      placeRing(cageAngle);
      syncGate(cageAngle);
      for (const rec of balls.values()) snapshotPrev(rec);
      if (exiting) snapshotPrev(exiting);

      // 2. kicks while the gate stays open
      if (gateOpen) {
        gateElapsed += dtMs;
        if (gateElapsed >= t.gate.kickAfterMs + kicks * t.gate.kickEveryMs) {
          kick(Math.min(t.gate.kickSpeed * Math.pow(t.gate.kickGrowth, kicks), t.gate.kickMaxSpeed));
          kicks++;
        }
      }

      // turbulence, also while the gate is open: nobody can park a chosen ball at the gate
      stir(omega, dtMs);
      setCalm(Math.abs(omega) < t.turbulence.minOmega && !gateOpen);

      // 3. physics
      impactMax = 0;
      Engine.update(engine, dtMs);

      // 4. speed limit, 5. exit, 6. rescue
      let moving = 0;
      let winner: BallRecord | null = null;
      let winnerAlong = -Infinity;
      for (const rec of balls.values()) {
        const b = rec.body;
        if (b.speed > t.ball.maxSpeed) Body.setSpeed(b, t.ball.maxSpeed);
        if (b.speed > t.rest.speed) moving++;
        const a = along(b.position);
        const c = Math.abs(across(b.position));
        if (gateOpen && a > exitAlong && c < tubeAcross) {
          if (a > winnerAlong) {
            winner = rec;
            winnerAlong = a;
          }
          continue;
        }
        const passing = gateOpen && a > 0 && c < tubeAcross;
        if (!passing && Math.hypot(b.position.x - cx, b.position.y - cy) > leakDist) rescue(b);
      }

      let exitedNumber = 0;
      if (winner) {
        const n = winner.view.number;
        balls.delete(n);
        winner.body.collisionFilter = { ...winner.body.collisionFilter, category: CAT_EXITING, mask: CAT_TUBE };
        exiting = { ...winner, elapsed: 0 };
        gateOpen = false;
        phase = 'exiting';
        syncGate(cageAngle); // the gate closes in the same step
        exitedNumber = n;
      }

      // 7. exiting ball settles in the tube
      let presented: { n: number; at: Point } | null = null;
      if (exiting && exitedNumber === 0) {
        const b = exiting.body;
        if (b.speed > t.ball.maxSpeed) Body.setSpeed(b, t.ball.maxSpeed);
        exiting.elapsed += dtMs;
        const settled = exiting.elapsed >= t.present.minMs && b.speed < t.present.settleSpeed;
        if (settled || exiting.elapsed >= t.present.maxMs) {
          presented = { n: exiting.view.number, at: { x: b.position.x, y: b.position.y } };
          Composite.remove(world, b);
          exiting = null;
          phase = 'idle';
          if (returning) placeBalls([presented.n], returning);
          returning = null;
        }
      }

      // 8. rest counter
      // a few solver pops in the heap do not keep the loop awake
      const still = !moved && !gateOpen && !exiting && moving <= t.rest.maxMoving;
      restCount = still ? restCount + 1 : 0;
      // checked once, when the count completes: a moving ball is tolerated, a ball in the air is not
      if (restCount === t.rest.steps && !allSupported()) restCount = 0;

      for (const rec of balls.values()) snapshotCur(rec);
      if (exiting) snapshotCur(exiting);

      if (exitedNumber) ev.onExit(exitedNumber);
      if (presented) ev.onPresented(presented.n, presented.at);
      if (ev.onImpact && impactMax > t.impact.minSpeed) {
        ev.onImpact(Math.min(1, (impactMax - t.impact.minSpeed) / (t.impact.maxSpeed - t.impact.minSpeed)));
      }
    },

    isAtRest() {
      return phase === 'idle' && !gateOpen && restCount >= t.rest.steps;
    },

    forEachBall(fn) {
      for (const rec of balls.values()) fn(rec.view, false);
      if (exiting) fn(exiting.view, true);
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (ev.onImpact) Events.off(engine, 'collisionStart', onCollisionStart);
      Composite.clear(world, false, true);
      Engine.clear(engine);
      balls.clear();
      exiting = null;
    },
  };
}
