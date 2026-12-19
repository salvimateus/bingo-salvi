const UINT32_RANGE = 0x1_0000_0000;
const pool = new Uint32Array(64);
let poolIndex = pool.length;

export type RandomFn = () => number;

export function cryptoUint32(): number {
  if (poolIndex >= pool.length) {
    crypto.getRandomValues(pool);
    poolIndex = 0;
  }
  return pool[poolIndex++];
}

export const cryptoRandom: RandomFn = () => cryptoUint32() / UINT32_RANGE;

/** Unbiased integer in [0, maxExclusive) by rejection sampling. */
export function cryptoInt(maxExclusive: number, nextUint32: () => number = cryptoUint32): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`cryptoInt: invalid range ${maxExclusive}`);
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  let x = nextUint32();
  while (x >= limit) x = nextUint32();
  return x % maxExclusive;
}

export function cryptoShuffle<T>(items: readonly T[], random: RandomFn = cryptoRandom): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** FNV-1a 32-bit with a murmur3 fmix32 finalizer. Part of the frozen card contract. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** mulberry32. Part of the frozen card contract. */
export function mulberry32(seed: number): RandomFn {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
