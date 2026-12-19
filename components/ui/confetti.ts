import { FX } from './fx-tune';

const C = FX.confetti;
const COLORS = [
  'oklch(0.647 0.197 24.5)', // berry red
  'oklch(0.55 0.13 150)', // pine green
  'oklch(0.833 0.153 132.6)', // leaf green
  'oklch(0.809 0.138 85.2)', // gold
  'oklch(0.946 0.049 97.1)', // cream
];
const EDGE = 'oklch(0.41 0.09 75 / 0.55)';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  sprite: number;
  age: number;
}

export interface ConfettiOptions {
  /** Origin in viewport px. Default: horizontal center. */
  x?: number;
  /** Origin in viewport px. Default: top of the viewport. */
  y?: number;
  /** Particle count. Default: `FX.confetti.win`. */
  count?: number;
  /** Cone width in degrees. Default: `FX.confetti.spreadDeg`. */
  spread?: number;
}

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let sprites: HTMLCanvasElement[] = [];
let particles: Particle[] = [];
let raf = 0;
let last = 0;
let width = 0;
let height = 0;
let dpr = 1;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function buildSprites() {
  const [w, h] = C.size;
  sprites = COLORS.map((color) => {
    const sprite = document.createElement('canvas');
    sprite.width = Math.ceil(w * dpr);
    sprite.height = Math.ceil(h * dpr);
    const sctx = sprite.getContext('2d');
    if (sctx) {
      sctx.scale(dpr, dpr);
      sctx.fillStyle = color;
      sctx.fillRect(0, 0, w, h);
      sctx.strokeStyle = EDGE;
      sctx.lineWidth = 1;
      sctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    }
    return sprite;
  });
}

function resize() {
  if (!canvas || !ctx) return;
  width = window.innerWidth;
  height = window.innerHeight;
  const nextDpr = Math.min(window.devicePixelRatio || 1, C.maxDpr);
  canvas.width = Math.round(width * nextDpr);
  canvas.height = Math.round(height * nextDpr);
  if (nextDpr !== dpr || sprites.length === 0) {
    dpr = nextDpr;
    buildSprites();
  }
}

function ensureCanvas(): boolean {
  if (canvas && ctx) return true;
  const el = document.createElement('canvas');
  const context = el.getContext('2d');
  if (!context) return false;
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '2147483000',
  });
  document.body.appendChild(el);
  canvas = el;
  ctx = context;
  resize();
  window.addEventListener('resize', resize);
  return true;
}

function teardown() {
  cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  particles = [];
  window.removeEventListener('resize', resize);
  canvas?.remove();
  canvas = null;
  ctx = null;
}

function frame(now: number) {
  if (!ctx) return;
  const dt = last === 0 ? 1 / 60 : Math.min(now - last, 50) / 1000;
  last = now;
  const [w, h] = C.size;
  const dragFactor = Math.exp(-C.drag * dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  let alive = 0;
  for (const p of particles) {
    p.age += dt * 1000;
    p.vx *= dragFactor;
    p.vy = p.vy * dragFactor + C.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    p.flip += p.flipSpeed * dt;
    if (p.age > C.lifeMs || p.y > height + 40) continue;
    particles[alive++] = p;

    const fadeStart = C.lifeMs - C.fadeMs;
    ctx.globalAlpha = p.age > fadeStart ? Math.max(0, 1 - (p.age - fadeStart) / C.fadeMs) : 1;
    const cos = Math.cos(p.rot);
    const sin = Math.sin(p.rot);
    // The flip squashes one axis to fake a 3D tumble.
    const sy = Math.cos(p.flip);
    ctx.setTransform(cos * dpr, sin * dpr, -sin * sy * dpr, cos * sy * dpr, p.x * dpr, p.y * dpr);
    ctx.drawImage(sprites[p.sprite], -w / 2, -h / 2, w, h);
  }
  particles.length = alive;
  ctx.globalAlpha = 1;

  if (alive === 0) {
    teardown();
    return;
  }
  raf = requestAnimationFrame(frame);
}

export function burstConfetti(opts: ConfettiOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!ensureCanvas()) return;

  const x = opts.x ?? width / 2;
  const y = opts.y ?? 0;
  const room = C.maxParticles - particles.length;
  const count = Math.max(0, Math.min(Math.round(opts.count ?? C.win), room));
  const spread = ((opts.spread ?? C.spreadDeg) * Math.PI) / 180;
  // From the top part of the screen the burst falls down and out; elsewhere it shoots up.
  const baseAngle = y < height * 0.3 ? Math.PI / 2 : -Math.PI / 2;

  for (let i = 0; i < count; i++) {
    const angle = baseAngle + rand(-spread / 2, spread / 2);
    const speed = rand(C.speedMin, C.speedMax) * (baseAngle > 0 ? 0.6 : 1);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: rand(0, Math.PI * 2),
      spin: rand(-8, 8),
      flip: rand(0, Math.PI * 2),
      flipSpeed: rand(6, 14),
      sprite: Math.floor(Math.random() * sprites.length),
      age: 0,
    });
  }

  if (!raf && particles.length > 0) raf = requestAnimationFrame(frame);
  else if (particles.length === 0) teardown();
}
