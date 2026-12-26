export const FX = {
  snow: {
    countPlayer: 110,
    countCaller: 60,
    fps: 30,
    maxDpr: 1.5,
    layers: 3,
    degradeFrameMs: 45,
    degradeCut: 0.4,
    /** Viewport area (CSS px²) that gets the base count; the count scales with the area. */
    refArea: 360 * 740,
    /** Cap of the area scale, so a desktop window does not get thousands of flakes. */
    maxAreaScale: 1.8,
    /** Drawn frames in the moving average before the degrade check runs. */
    degradeSampleFrames: 40,
    /** Sprite radius (CSS px) of each layer, far to near. */
    radius: [1.4, 2.4, 4.2],
    /** Fall speed (CSS px/s) of each layer. */
    fallSpeed: [16, 30, 52],
    /** Sway amplitude (CSS px) of each layer. */
    sway: [6, 12, 20],
    /** Opacity of each layer, baked in the sprite. */
    alpha: [0.55, 0.8, 1],
    /** Wind as a sum of slow sines: [amplitude px/s, angular speed rad/s, phase]. */
    wind: [
      [14, 0.11, 0],
      [8, 0.047, 1.3],
      [5, 0.29, 4.1],
    ],
  },
  confetti: {
    reveal: 70,
    win: 120,
    full: 220,
    maxParticles: 260,
    gravity: 980,
    drag: 1.4,
    speedMin: 420,
    speedMax: 900,
    spreadDeg: 110,
    lifeMs: 3800,
    fadeMs: 700,
    size: [7, 12],
    maxDpr: 1.5,
  },
  deal: { columnMs: 80, rowMs: 50, flipMs: 460 },
  flight: { ms: 900 },
  shake: { px: 3, ms: 180 },
} as const;

/** Total time of the deal: the last cell starts after 4 columns and 4 rows. */
export const DEAL_MS = 4 * FX.deal.columnMs + 4 * FX.deal.rowMs + FX.deal.flipMs;
/** With reduced motion there is no flip: this only absorbs a double tap on the generate button. */
export const REDUCED_DEAL_MS = 300;
