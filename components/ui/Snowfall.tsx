'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { FX } from './fx-tune';
import styles from './Snowfall.module.css';

const S = FX.snow;
const TAU = Math.PI * 2;
const LAYER_WEIGHTS = [0.45, 0.35, 0.2];
const FALLBACK_COLOR = 'rgb(255 255 255 / 0.8)';

interface Flake {
  x: number;
  y: number;
  layer: number;
  phase: number;
  swaySpeed: number;
}

function pickLayer(): number {
  let r = Math.random();
  for (let i = 0; i < S.layers - 1; i++) {
    r -= LAYER_WEIGHTS[i] ?? 0;
    if (r < 0) return i;
  }
  return S.layers - 1;
}

function readFlakeColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--snowflake').trim() || FALLBACK_COLOR;
}

/** Pre-renders one flake; the largest layer gets a 6-arm crystal. */
function makeSprite(radius: number, alpha: number, color: string, dpr: number, crystal: boolean): HTMLCanvasElement {
  const pad = 1;
  const half = radius + pad;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(half * 2 * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(dpr, dpr);
  ctx.translate(half, half);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (crystal) {
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.8, radius * 0.2);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.moveTo(0, 0);
      ctx.lineTo(cos * radius, sin * radius);
      const bx = cos * radius * 0.55;
      const by = sin * radius * 0.55;
      const branch = radius * 0.32;
      for (const side of [-1, 1]) {
        const b = a + side * (Math.PI / 4);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(b) * branch, by + Math.sin(b) * branch);
      }
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.2, 0, TAU);
    ctx.fill();
    return canvas;
  }

  ctx.globalAlpha = alpha * 0.35;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.65, 0, TAU);
  ctx.fill();
  return canvas;
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCaller = usePathname().startsWith('/sortear');

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const baseCount = isCaller ? S.countCaller : S.countPlayer;
    const frameMs = 1000 / S.fps;
    const smoothing = 2 / (S.degradeSampleFrames + 1);

    let width = 0;
    let height = 0;
    let dpr = 0;
    let sprites: HTMLCanvasElement[] = [];
    let spriteSize: number[] = [];
    const flakes: Flake[] = [];
    let densityFactor = 1;
    let raf = 0;
    let lastDraw = 0;
    let time = 0;
    let avgInterval = 0;
    let samples = 0;

    const buildSprites = () => {
      const color = readFlakeColor();
      sprites = S.radius.map((r, i) => makeSprite(r, S.alpha[i] ?? 1, color, dpr, i === S.layers - 1));
      spriteSize = sprites.map((s) => s.width / dpr);
    };

    const spawn = (anywhere: boolean): Flake => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : -Math.random() * 24 - 8,
      layer: pickLayer(),
      phase: Math.random() * TAU,
      swaySpeed: 0.5 + Math.random() * 0.9,
    });

    const syncFlakes = () => {
      const areaScale = Math.min(S.maxAreaScale, (width * height) / S.refArea);
      const target = Math.round(baseCount * areaScale * densityFactor);
      // Remove at random indices: the array is sorted by layer, so a plain truncate drops the near layer first.
      while (flakes.length > target) {
        const i = Math.floor(Math.random() * flakes.length);
        flakes[i] = flakes[flakes.length - 1];
        flakes.pop();
      }
      while (flakes.length < target) flakes.push(spawn(true));
      flakes.sort((a, b) => a.layer - b.layer);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const size = spriteSize[f.layer] ?? 0;
        const x = f.x + Math.sin(time * f.swaySpeed + f.phase) * (S.sway[f.layer] ?? 0);
        ctx.drawImage(sprites[f.layer], x - size / 2, f.y - size / 2, size, size);
      }
    };

    const step = (dt: number) => {
      time += dt;
      let wind = 0;
      for (const [amp, speed, phase] of S.wind) wind += amp * Math.sin(speed * time + phase);
      const margin = 24;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += (S.fallSpeed[f.layer] ?? 20) * dt;
        f.x += wind * (0.4 + 0.3 * f.layer) * dt;
        if (f.y > height + margin) {
          const layer = f.layer;
          flakes[i] = { ...spawn(false), layer };
        } else if (f.x > width + margin) {
          f.x -= width + margin * 2;
        } else if (f.x < -margin) {
          f.x += width + margin * 2;
        }
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (lastDraw === 0) {
        lastDraw = now;
        return;
      }
      const elapsed = now - lastDraw;
      if (elapsed < frameMs - 2) return;
      lastDraw = now;

      if (densityFactor === 1) {
        samples++;
        avgInterval = samples === 1 ? elapsed : avgInterval + (elapsed - avgInterval) * smoothing;
        if (samples >= S.degradeSampleFrames && avgInterval > S.degradeFrameMs) {
          densityFactor = 1 - S.degradeCut;
          syncFlakes();
        }
      }

      step(Math.min(elapsed, 100) / 1000);
      draw();
    };

    const start = () => {
      if (reducedMotion || raf || document.hidden) return;
      lastDraw = 0;
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, S.maxDpr);
      if (w === width && h === height && nextDpr === dpr) return;
      const dprChanged = nextDpr !== dpr;
      width = w;
      height = h;
      dpr = nextDpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (dprChanged) buildSprites();
      for (const f of flakes) {
        if (f.x > width) f.x = Math.random() * width;
        if (f.y > height) f.y = Math.random() * height;
      }
      syncFlakes();
      draw();
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      buildSprites();
      draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    schemeQuery.addEventListener('change', onScheme);

    resize();
    start();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      schemeQuery.removeEventListener('change', onScheme);
    };
  }, [isCaller, reducedMotion]);

  return <canvas ref={canvasRef} className={styles.snow} aria-hidden="true" />;
}
