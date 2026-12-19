import { COLUMN_LETTERS, columnOf } from '../bingo';
import { mulberry32 } from '../random';
import { DEFAULT_THEME_COLORS, columnColors, type ThemeColors } from './theme-colors';
import { finGeometry, tubeGeometry, type CageSim } from './cage-sim';
import { crankHandlePosition } from './crank';
import { TAU } from './gate';
import type { Tune } from './tune';

export interface CageFrame {
  /** Already interpolated by the caller. */
  cageAngle: number;
  /** Interpolates the ball positions between the previous and the current step. */
  alpha: number;
  gateOpen: boolean;
  sim: CageSim;
}

export interface CageRenderer {
  resize(cssW: number, cssH: number, dpr: number): void;
  draw(frame: CageFrame): void;
  /** Stage-relative CSS px. */
  worldToCss(x: number, y: number): { x: number; y: number };
  readonly cssScale: number;
  /** Rebuilds the sprites and the static layer. */
  setColors(colors: ThemeColors): void;
  destroy(): void;
}

const BALL_COUNT = 75;
const ATLAS_COLS = 10;
const STAR_SEED = 0x5eed;

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return ctx;
}

/** Replaces each color the canvas cannot parse (for example oklch on an old engine) with its fallback. */
function sanitizeColors(colors: ThemeColors): ThemeColors {
  const probe = context(createCanvas(1, 1));
  const parse = (value: string, fallback: string): string => {
    probe.fillStyle = '#010203';
    probe.fillStyle = value;
    const parsed = probe.fillStyle;
    return parsed === '#010203' && value.trim().toLowerCase() !== '#010203' ? fallback : value;
  };
  const out = { ...colors };
  for (const key of Object.keys(out) as (keyof ThemeColors)[]) {
    if (key !== 'fontUi') out[key] = parse(out[key], DEFAULT_THEME_COLORS[key]);
  }
  return out;
}

/** A radial glow: a white alpha mask tinted with `color`. */
function glowSprite(radiusPx: number, color: string): HTMLCanvasElement {
  const c = createCanvas(radiusPx * 2, radiusPx * 2);
  const g = context(c);
  const grad = g.createRadialGradient(radiusPx, radiusPx, 0, radiusPx, radiusPx, radiusPx);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** A shaded disc with an optional inner dot, for the crank knob and the hub. */
function knobSprite(radiusPx: number, color: string, dot: string | null): HTMLCanvasElement {
  const size = radiusPx * 2 + 4;
  const c = createCanvas(size, size);
  const g = context(c);
  const m = size / 2;
  g.beginPath();
  g.arc(m, m, radiusPx, 0, TAU);
  g.fillStyle = color;
  g.fill();
  const shade = g.createRadialGradient(m - radiusPx * 0.35, m - radiusPx * 0.4, radiusPx * 0.1, m, m, radiusPx);
  shade.addColorStop(0, 'rgba(255,255,255,0.55)');
  shade.addColorStop(0.5, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = shade;
  g.fill();
  g.lineWidth = Math.max(1, radiusPx * 0.1);
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.stroke();
  if (dot) {
    g.beginPath();
    g.arc(m, m, radiusPx * 0.35, 0, TAU);
    g.fillStyle = dot;
    g.fill();
  }
  return c;
}

interface Atlas {
  canvas: HTMLCanvasElement;
  cell: number;
  /** Pixels per world unit used to paint the atlas. */
  scale: number;
}

function buildAtlas(t: Tune, colors: ThemeColors, scale: number, font: string): Atlas {
  const r = t.ball.radius * scale;
  const cell = Math.ceil(r * 2 + 4);
  const rows = Math.ceil(BALL_COUNT / ATLAS_COLS);
  const canvas = createCanvas(cell * ATLAS_COLS, cell * rows);
  const g = context(canvas);
  const fills = columnColors(colors);
  const labelR = r * t.render.labelRadiusFactor;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= BALL_COUNT; n++) {
    const i = n - 1;
    const m = cell / 2;
    const ox = (i % ATLAS_COLS) * cell + m;
    const oy = Math.floor(i / ATLAS_COLS) * cell + m;
    g.beginPath();
    g.arc(ox, oy, r, 0, TAU);
    g.fillStyle = fills[columnOf(n)];
    g.fill();
    const shade = g.createRadialGradient(ox - r * 0.4, oy - r * 0.45, r * 0.1, ox, oy, r);
    shade.addColorStop(0, 'rgba(255,255,255,0.5)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = shade;
    g.fill();
    g.beginPath();
    g.arc(ox, oy, labelR, 0, TAU);
    g.fillStyle = colors.ballLabel;
    g.fill();
    g.fillStyle = colors.ballText;
    g.font = `700 ${(labelR * 0.62).toFixed(2)}px ${font}`;
    g.fillText(COLUMN_LETTERS[columnOf(n)], ox, oy - labelR * 0.5);
    g.font = `700 ${(labelR * (n < 10 ? 1.05 : 0.92)).toFixed(2)}px ${font}`;
    g.fillText(String(n), ox, oy + labelR * 0.2);
  }
  return { canvas, cell, scale };
}

export function createCageRenderer(
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  tune: Tune,
  initialColors: ThemeColors,
): CageRenderer {
  const W = tune.world.width;
  const H = tune.world.height;
  const { cx, cy, radius: R, thickness: T, segments: count } = tune.cage;
  const pitch = TAU / count;
  const tube = tubeGeometry(tune);
  const fin = finGeometry(tune);
  const bctx = context(back);
  const fctx = context(front);

  let colors = sanitizeColors(initialColors);
  let fontFamily = DEFAULT_THEME_COLORS.fontUi;
  let cssW = 0;
  let cssH = 0;
  let pixelRatio = 1;
  let scale = 0; // CSS px per world unit
  let offX = 0;
  let offY = 0;
  let k = 0; // device px per world unit
  let atlas: Atlas | null = null;
  let glow: HTMLCanvasElement | null = null;
  let knob: HTMLCanvasElement | null = null;
  let hub: HTMLCanvasElement | null = null;
  let spriteScale = 0;
  let buildToken = 0;
  let destroyed = false;

  const bucketOf = (v: number) => Math.max(tune.render.scaleBucket, Math.ceil(v / tune.render.scaleBucket) * tune.render.scaleBucket);

  function rebuildSprites(): void {
    spriteScale = bucketOf(k);
    atlas = buildAtlas(tune, colors, spriteScale, fontFamily);
    glow = glowSprite(Math.ceil(tune.render.glowRadius * spriteScale), colors.gold);
    knob = knobSprite(tune.render.knobRadius * spriteScale, colors.gold, colors.ring);
    hub = knobSprite(tune.render.hubRadius * spriteScale, colors.gold, colors.ringAlt);
  }

  /** Builds with the font that is ready now, then again once the UI font loads. */
  function scheduleSprites(): void {
    const token = ++buildToken;
    const wanted = colors.fontUi;
    const spec = `700 20px ${wanted}`;
    const fonts = typeof document !== 'undefined' && 'fonts' in document ? document.fonts : null;
    let ready = false;
    try {
      ready = fonts !== null && fonts.check(spec);
    } catch {
      ready = false;
    }
    fontFamily = ready ? wanted : DEFAULT_THEME_COLORS.fontUi;
    rebuildSprites();
    if (!fonts || ready) return;
    Promise.resolve()
      .then(() => fonts.load(spec))
      .then((faces) => {
        if (destroyed || token !== buildToken || faces.length === 0) return;
        fontFamily = wanted;
        if (k > 0) rebuildSprites();
      })
      .catch(() => {
        // keep the fallback font
      });
  }

  function worldTransform(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(k, 0, 0, k, offX * pixelRatio, offY * pixelRatio);
  }

  function drawStatic(): void {
    const g = bctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = colors.stageBg;
    g.fillRect(0, 0, back.width, back.height);

    // stars over the whole stage
    const rand = mulberry32(STAR_SEED);
    g.fillStyle = colors.ringAlt;
    for (let i = 0; i < tune.render.stars; i++) {
      const s = (0.8 + rand() * 1.6) * pixelRatio;
      g.globalAlpha = 0.25 + rand() * 0.5;
      g.fillRect(rand() * back.width, rand() * back.height * 0.8, s, s);
    }
    g.globalAlpha = 1;

    worldTransform(g);
    // stand: two legs and a base under the cage
    g.fillStyle = colors.gold;
    g.globalAlpha = 0.55;
    const legTop = cy + R * 0.6;
    const baseY = H - 8;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + side * R * 0.72, legTop);
      g.lineTo(cx + side * (R * 0.72 + 10), legTop);
      g.lineTo(cx + side * (R * 0.92 + 10), baseY);
      g.lineTo(cx + side * R * 0.92, baseY);
      g.closePath();
      g.fill();
    }
    g.fillRect(cx - R - 14, baseY, 2 * R + 28, 8);
    g.globalAlpha = 1;

    // cage glass
    const glassR = R + T;
    const glass = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, glassR);
    glass.addColorStop(0, 'rgba(255,255,255,0.12)');
    glass.addColorStop(1, 'rgba(255,255,255,0.03)');
    g.beginPath();
    g.arc(cx, cy, glassR, 0, TAU);
    g.fillStyle = glass;
    g.fill();
    g.beginPath();
    g.arc(cx, cy, R * 0.86, Math.PI * 1.08, Math.PI * 1.42);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.stroke();

    // exit tube: glass channel and walls
    g.beginPath();
    tube.left.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    for (let i = tube.right.length - 1; i >= 0; i--) g.lineTo(tube.right[i].x, tube.right[i].y);
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fill();
    g.strokeStyle = colors.ringAlt;
    g.globalAlpha = 0.75;
    g.lineWidth = tube.wall * 0.5;
    g.lineJoin = 'round';
    for (const line of [tube.left, tube.right]) {
      g.beginPath();
      line.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
    const bl = tube.left[tube.left.length - 1];
    const br = tube.right[tube.right.length - 1];
    g.beginPath();
    g.moveTo(bl.x, bl.y);
    g.lineTo(br.x, br.y);
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawRing(cageAngle: number, present: readonly boolean[]): void {
    const g = fctx;
    const inner = R;
    const outer = R + T;
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (let i = pass; i < count; i += 2) {
        if (!present[i]) continue;
        const a0 = cageAngle + i * pitch;
        const a1 = a0 + pitch;
        g.moveTo(cx + outer * Math.cos(a0), cy + outer * Math.sin(a0));
        g.arc(cx, cy, outer, a0, a1);
        g.arc(cx, cy, inner, a1, a0, true);
        g.closePath();
      }
      g.fillStyle = pass === 0 ? colors.ring : colors.ringAlt;
      g.fill();
    }
  }

  function drawFins(cageAngle: number, present: readonly boolean[]): void {
    if (!fin.offsets.length) return;
    const g = fctx;
    const half = tune.cage.finLength / 2;
    const th = tune.cage.finThickness / 2;
    g.beginPath();
    fin.offsets.forEach((off, i) => {
      if (!present[i]) return;
      const a = cageAngle + off;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const mx = cx + fin.radius * ux;
      const my = cy + fin.radius * uy;
      g.moveTo(mx - ux * half - uy * th, my - uy * half + ux * th);
      g.lineTo(mx + ux * half - uy * th, my + uy * half + ux * th);
      g.lineTo(mx + ux * half + uy * th, my + uy * half - ux * th);
      g.lineTo(mx - ux * half + uy * th, my - uy * half - ux * th);
      g.closePath();
    });
    g.fillStyle = colors.ringAlt;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = colors.ring;
    g.stroke();
  }

  function drawSprite(sprite: HTMLCanvasElement, x: number, y: number): void {
    const f = k / spriteScale;
    const w = sprite.width * f;
    const h = sprite.height * f;
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.drawImage(sprite, offX * pixelRatio + x * k - w / 2, offY * pixelRatio + y * k - h / 2, w, h);
  }

  return {
    get cssScale() {
      return scale;
    },

    resize(w, h, dpr) {
      if (destroyed) return;
      cssW = Math.max(0, w);
      cssH = Math.max(0, h);
      pixelRatio = Math.min(Math.max(dpr || 1, 1), tune.render.maxDpr);
      scale = cssW > 0 && cssH > 0 ? Math.min(cssW / W, cssH / H) : 0;
      offX = (cssW - W * scale) / 2;
      offY = (cssH - H * scale) / 2;
      k = scale * pixelRatio;
      for (const c of [back, front]) {
        c.width = Math.max(1, Math.round(cssW * pixelRatio));
        c.height = Math.max(1, Math.round(cssH * pixelRatio));
        c.style.width = `${cssW}px`;
        c.style.height = `${cssH}px`;
      }
      if (k <= 0) return;
      if (!atlas || bucketOf(k) !== spriteScale) scheduleSprites();
      drawStatic();
    },

    draw({ cageAngle, alpha, gateOpen, sim }) {
      if (destroyed || k <= 0 || !atlas || !glow || !knob || !hub) return;
      const g = fctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, front.width, front.height);

      if (gateOpen) {
        g.globalAlpha = tune.render.glowAlpha;
        drawSprite(glow, cx + Math.cos(tune.cage.gateAngle) * tube.mouth, cy + Math.sin(tune.cage.gateAngle) * tube.mouth);
        g.globalAlpha = 1;
      }

      worldTransform(g);
      drawRing(cageAngle, sim.segmentPresent);
      drawFins(cageAngle, sim.finPresent);

      // balls from the atlas: one transform and one drawImage each
      const a = atlas;
      const f = k / a.scale;
      const size = a.cell * f;
      const ox = offX * pixelRatio;
      const oy = offY * pixelRatio;
      sim.forEachBall((b) => {
        const x = ox + lerp(b.px, b.x, alpha) * k;
        const y = oy + lerp(b.py, b.y, alpha) * k;
        const ang = lerp(b.pAngle, b.angle, alpha);
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        g.setTransform(cos, sin, -sin, cos, x, y);
        const i = b.number - 1;
        g.drawImage(a.canvas, (i % ATLAS_COLS) * a.cell, Math.floor(i / ATLAS_COLS) * a.cell, a.cell, a.cell, -size / 2, -size / 2, size, size);
      });

      // crank arm in front of the balls, translucent so the numbers stay legible
      const handle = crankHandlePosition(cageAngle, tune);
      worldTransform(g);
      g.globalAlpha = tune.render.armAlpha;
      g.strokeStyle = colors.gold;
      g.lineWidth = tune.render.armWidth;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(handle.x, handle.y);
      g.stroke();
      g.globalAlpha = 1;
      drawSprite(hub, cx, cy);
      drawSprite(knob, handle.x, handle.y);
    },

    worldToCss(x, y) {
      return { x: offX + x * scale, y: offY + y * scale };
    },

    setColors(next) {
      if (destroyed) return;
      colors = sanitizeColors(next);
      if (k <= 0) return;
      scheduleSprites();
      drawStatic();
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      buildToken++;
      atlas = null;
      glow = null;
      knob = null;
      hub = null;
    },
  };
}
