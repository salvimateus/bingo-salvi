export interface FixedLoop {
  wake(): void;
  stop(): void;
  readonly running: boolean;
}

export interface FixedLoopOptions {
  stepMs: number;
  maxSubSteps: number;
  maxFrameMs: number;
  step(dtMs: number): void;
  /** `alpha` in [0, 1) interpolates between the previous and the current physics state. */
  render(alpha: number): void;
  shouldSleep(): boolean;
}

export function createFixedLoop(o: FixedLoopOptions): FixedLoop {
  let raf = 0;
  let last = 0;
  let acc = 0;
  let running = false;

  const frame = (now: number) => {
    if (!running) return;
    acc += Math.min(Math.max(0, now - last), o.maxFrameMs);
    last = now;
    let n = 0;
    while (acc >= o.stepMs && n < o.maxSubSteps) {
      o.step(o.stepMs);
      acc -= o.stepMs;
      n++;
    }
    if (n === o.maxSubSteps && acc >= o.stepMs) acc = 0; // slow motion instead of a death spiral
    o.render(acc / o.stepMs);
    if (o.shouldSleep()) {
      running = false;
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  return {
    wake() {
      if (running) return;
      running = true;
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get running() {
      return running;
    },
  };
}
