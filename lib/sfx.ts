/** Soft synthesized sound effects. Every method is a no-op while sound is off, during SSR, or without WebAudio. */
export interface Sfx {
  /** Call inside a user gesture: creates or resumes the AudioContext. */
  unlock(): void;
  setEnabled(on: boolean): void;
  readonly enabled: boolean;
  /** Cage click, about each 1/8 turn while the cage turns. */
  ratchet(): void;
  /** The slingshot band snaps back. */
  snap(): void;
  /** The snowball hits the ring. */
  thud(): void;
  /** Ball collisions, intensity in [0, 1]. Throttled. */
  impact(intensity: number): void;
  /** A ball exits through the gate. */
  pop(): void;
  /** A soft tick for each countdown second. */
  tick(): void;
  /** The gate opens. */
  chime(): void;
  /** The ball reaches the big display. */
  bell(): void;
  /** Game over. */
  fanfare(): void;
}

const MASTER_GAIN = 0.32;
const IMPACT_MIN_GAP_MS = 70;
const IMPACT_MIN_INTENSITY = 0.08;
const RATCHET_MIN_GAP_MS = 35;

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createSfx(): Sfx {
  let enabled = false;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let lastImpact = 0;
  let lastRatchet = 0;

  function ensureContext(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor = audioContextCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  /** The running context and its output, only while sound is on. */
  function output(): { ac: AudioContext; out: GainNode } | null {
    if (!enabled || !ctx || !master || ctx.state !== 'running') return null;
    return { ac: ctx, out: master };
  }

  function noiseBuffer(ac: AudioContext): AudioBuffer {
    if (noise && noise.sampleRate === ac.sampleRate) return noise;
    const length = Math.floor(ac.sampleRate * 0.25);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noise = buffer;
    return buffer;
  }

  function tone(
    ac: AudioContext,
    out: AudioNode,
    opts: { freq: number; endFreq?: number; type?: OscillatorType; gain: number; at?: number; attack?: number; decay: number },
  ): void {
    const t0 = ac.currentTime + (opts.at ?? 0);
    const attack = opts.attack ?? 0.005;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(opts.endFreq, t0 + attack + opts.decay * 0.6);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(opts.gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + opts.decay);
    osc.connect(env).connect(out);
    osc.start(t0);
    osc.stop(t0 + attack + opts.decay + 0.05);
  }

  function noiseBurst(ac: AudioContext, out: AudioNode, opts: { freq: number; q: number; gain: number; decay: number }): void {
    const t0 = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q;
    const env = ac.createGain();
    env.gain.setValueAtTime(opts.gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.decay);
    src.connect(filter).connect(env).connect(out);
    src.start(t0);
    src.stop(t0 + opts.decay + 0.02);
  }

  function play(fn: (ac: AudioContext, out: GainNode) => void): void {
    const o = output();
    if (!o) return;
    try {
      fn(o.ac, o.out);
    } catch {
      // a closed or broken context: stay silent
    }
  }

  return {
    get enabled() {
      return enabled;
    },

    unlock() {
      const ac = ensureContext();
      if (!ac) return;
      try {
        if (ac.state === 'suspended') void ac.resume().catch(() => {});
        // A silent buffer inside the gesture unlocks output on iOS Safari.
        const src = ac.createBufferSource();
        src.buffer = ac.createBuffer(1, 1, ac.sampleRate);
        src.connect(ac.destination);
        src.start();
        if (!enabled) void ac.suspend().catch(() => {});
      } catch {
        // ignore: sound stays off
      }
    },

    setEnabled(on) {
      enabled = on;
      if (!ctx) return;
      try {
        if (on && ctx.state === 'suspended') void ctx.resume().catch(() => {});
        if (!on && ctx.state === 'running') void ctx.suspend().catch(() => {});
      } catch {
        // ignore
      }
    },

    ratchet() {
      const now = typeof performance === 'undefined' ? 0 : performance.now();
      if (now - lastRatchet < RATCHET_MIN_GAP_MS) return;
      play((ac, out) => {
        lastRatchet = now;
        noiseBurst(ac, out, { freq: 2600, q: 6, gain: 0.35, decay: 0.025 });
        tone(ac, out, { freq: 1900, type: 'square', gain: 0.025, decay: 0.012, attack: 0.001 });
      });
    },

    snap() {
      play((ac, out) => {
        tone(ac, out, { freq: 190, endFreq: 70, type: 'sawtooth', gain: 0.09, decay: 0.22, attack: 0.003 });
        tone(ac, out, { freq: 380, endFreq: 150, type: 'triangle', gain: 0.12, decay: 0.16, attack: 0.002 });
        noiseBurst(ac, out, { freq: 900, q: 0.8, gain: 0.18, decay: 0.06 });
      });
    },

    thud() {
      play((ac, out) => {
        tone(ac, out, { freq: 120, endFreq: 55, gain: 0.28, decay: 0.18, attack: 0.003 });
        noiseBurst(ac, out, { freq: 500, q: 0.7, gain: 0.16, decay: 0.08 });
      });
    },

    impact(intensity) {
      if (!(intensity >= IMPACT_MIN_INTENSITY)) return;
      const now = typeof performance === 'undefined' ? 0 : performance.now();
      if (now - lastImpact < IMPACT_MIN_GAP_MS) return;
      play((ac, out) => {
        lastImpact = now;
        const i = Math.min(1, intensity);
        tone(ac, out, { freq: 520 + 520 * i + Math.random() * 120, type: 'triangle', gain: 0.04 + 0.14 * i, decay: 0.05, attack: 0.002 });
      });
    },

    pop() {
      play((ac, out) => {
        tone(ac, out, { freq: 260, endFreq: 980, gain: 0.3, decay: 0.12, attack: 0.004 });
        noiseBurst(ac, out, { freq: 1400, q: 1.5, gain: 0.12, decay: 0.05 });
      });
    },

    tick() {
      play((ac, out) => {
        tone(ac, out, { freq: 1320, type: 'triangle', gain: 0.07, decay: 0.06, attack: 0.002 });
        noiseBurst(ac, out, { freq: 3200, q: 4, gain: 0.08, decay: 0.02 });
      });
    },

    chime() {
      play((ac, out) => {
        tone(ac, out, { freq: 1046.5, gain: 0.16, decay: 0.7 });
        tone(ac, out, { freq: 1568, gain: 0.12, decay: 0.8, at: 0.09 });
      });
    },

    bell() {
      play((ac, out) => {
        for (const [freq, gain, decay] of [
          [880, 0.2, 1.4],
          [1760, 0.08, 1],
          [2376, 0.05, 0.7],
          [3290, 0.03, 0.4],
        ] as const) {
          tone(ac, out, { freq, gain, decay, attack: 0.003 });
        }
      });
    },

    fanfare() {
      play((ac, out) => {
        const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        const times = [0, 0.14, 0.28, 0.42, 0.66, 0.8];
        notes.forEach((freq, i) => {
          const last = i === notes.length - 1;
          tone(ac, out, { freq, type: 'triangle', gain: 0.18, decay: last ? 1 : 0.22, at: times[i] });
          tone(ac, out, { freq: freq * 2, gain: 0.04, decay: last ? 0.8 : 0.16, at: times[i] });
        });
      });
    },
  };
}

export const sfx: Sfx = createSfx();
