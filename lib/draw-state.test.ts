import { describe, expect, it } from 'vitest';
import {
  EMPTY_DRAW_STATE,
  TOTAL_BALLS,
  addDraw,
  isGameOver,
  parseDrawState,
  remainingNumbers,
  resetDraws,
  undoLast,
  type DrawState,
} from './draw-state';
import { mulberry32 } from './random';

const expectConsistent = (s: DrawState) => {
  expect(new Set(s.drawn).size).toBe(s.drawn.length);
  const covered = [...s.drawn, ...remainingNumbers(s)].sort((a, b) => a - b);
  expect(covered).toEqual(Array.from({ length: TOTAL_BALLS }, (_, i) => i + 1));
};

describe('draw state', () => {
  it('never repeats a number in 500 random operations', () => {
    const rng = mulberry32(75);
    let s: DrawState = EMPTY_DRAW_STATE;
    for (let step = 0; step < 500; step++) {
      const op = rng();
      if (op < 0.6) {
        const remaining = remainingNumbers(s);
        if (remaining.length > 0) s = addDraw(s, remaining[Math.floor(rng() * remaining.length)]);
      } else if (op < 0.8 && s.drawn.length > 0) {
        const repeated = s.drawn[Math.floor(rng() * s.drawn.length)];
        expect(addDraw(s, repeated)).toBe(s);
      } else if (op < 0.97) {
        s = undoLast(s);
      } else {
        s = resetDraws();
      }
      expectConsistent(s);
    }
  });

  it('ends the game after 75 draws', () => {
    let s: DrawState = EMPTY_DRAW_STATE;
    for (let n = 1; n <= TOTAL_BALLS; n++) {
      expect(isGameOver(s)).toBe(false);
      s = addDraw(s, n);
    }
    expect(isGameOver(s)).toBe(true);
    expect(remainingNumbers(s)).toEqual([]);
  });

  it('returns the same state for an invalid number', () => {
    const s = addDraw(EMPTY_DRAW_STATE, 7);
    for (const bad of [0, 76, 7.5, Number.NaN]) expect(addDraw(s, bad)).toBe(s);
  });

  it('undoes in draw order', () => {
    const s = addDraw(addDraw(addDraw(EMPTY_DRAW_STATE, 10), 3), 42);
    expect(undoLast(s).drawn).toEqual([10, 3]);
    expect(undoLast(EMPTY_DRAW_STATE)).toBe(EMPTY_DRAW_STATE);
  });
});

describe('parseDrawState', () => {
  it('removes garbage and repeats and keeps the order', () => {
    const parsed = parseDrawState({ drawn: [5, '6', 5, 0, 76, 1.5, null, 70, 5, 12] });
    expect(parsed).toEqual({ drawn: [5, 70, 12] });
    expectConsistent(parsed!);
  });

  it('rejects data with no draw list', () => {
    expect(parseDrawState(null)).toBeNull();
    expect(parseDrawState('x')).toBeNull();
    expect(parseDrawState({ drawn: 'x' })).toBeNull();
  });
});
