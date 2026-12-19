import { describe, expect, it } from 'vitest';
import {
  BALL_MAX,
  CARD_SIZE,
  FREE_INDEX,
  WIN_LINES,
  checkWins,
  generateCard,
  generateCode,
  markedFromDrawn,
  markedFromSet,
  validateCode,
} from './bingo';
import { mulberry32 } from './random';

const seededUint32 = (seed: number) => {
  const rng = mulberry32(seed);
  return () => Math.floor(rng() * 0x1_0000_0000);
};

const columnOfCells = (cells: readonly (number | null)[], col: number) =>
  [0, 1, 2, 3, 4].map((row) => cells[row * 5 + col]);

describe('generateCard', () => {
  it('gives the same card for the same code, with case and spaces normalized', () => {
    const a = generateCard('K7P2M');
    expect(generateCard('K7P2M')).toEqual(a);
    expect(generateCard(' k7p 2m ')).toEqual(a);
  });

  it('keeps the frozen card algorithm', () => {
    expect(generateCard('K7P2M')).toMatchInlineSnapshot(`
      {
        "cells": [
          2,
          17,
          36,
          46,
          62,
          3,
          20,
          37,
          48,
          63,
          5,
          26,
          null,
          49,
          67,
          8,
          27,
          40,
          54,
          71,
          11,
          29,
          41,
          60,
          73,
        ],
        "code": "K7P2M",
      }
    `);
  });

  it('puts unique numbers in the column range and a free center, for 2000 codes', () => {
    const nextUint32 = seededUint32(2024);
    for (let n = 0; n < 2000; n++) {
      const { cells } = generateCard(generateCode(nextUint32));
      expect(cells).toHaveLength(CARD_SIZE);
      expect(cells[FREE_INDEX]).toBeNull();
      for (let col = 0; col < 5; col++) {
        const numbers = columnOfCells(cells, col).filter((c): c is number => c !== null);
        expect(numbers).toHaveLength(col === 2 ? 4 : 5);
        expect(new Set(numbers).size).toBe(numbers.length);
        for (const value of numbers) {
          expect(value).toBeGreaterThanOrEqual(col * 15 + 1);
          expect(value).toBeLessThanOrEqual(col * 15 + 15);
        }
      }
    }
  });

  it('rejects an invalid code', () => {
    expect(() => generateCard('ABC')).toThrow();
  });
});

describe('validateCode', () => {
  it('reports each invalid character once, in input order', () => {
    expect(validateCode('AB0O1')).toEqual({ ok: false, reason: 'invalid-chars', invalidChars: ['0', 'O', '1'] });
    expect(validateCode('abl1l')).toEqual({ ok: false, reason: 'invalid-chars', invalidChars: ['L', '1'] });
  });

  it('reports a code that is too short or too long', () => {
    expect(validateCode('ABC')).toMatchObject({ ok: false, reason: 'too-short' });
    expect(validateCode('ABCDEF')).toMatchObject({ ok: false, reason: 'too-long' });
    expect(validateCode('  ')).toMatchObject({ ok: false, reason: 'empty' });
  });

  it('accepts a normalized valid code', () => {
    expect(validateCode('k7p-2m')).toEqual({ ok: true, code: 'K7P2M' });
  });
});

describe('checkWins', () => {
  it.each(WIN_LINES.map((line) => [line.id, line] as const))('finds the line %s', (_, line) => {
    const result = checkWins(markedFromSet(new Set(line.cells)));
    expect(result.lines.map((l) => l.id)).toEqual([line.id]);
    expect(result.full).toBe(false);
  });

  it('finds the full card with all 12 lines', () => {
    const all = new Set(Array.from({ length: CARD_SIZE }, (_, i) => i).filter((i) => i !== FREE_INDEX));
    const result = checkWins(markedFromSet(all));
    expect(result.full).toBe(true);
    expect(result.lines).toHaveLength(12);
  });

  it('finds nothing when only the free center is marked', () => {
    const result = checkWins(markedFromSet(new Set()));
    expect(result).toEqual({ lines: [], full: false });
  });

  it('checks a card against the drawn balls, with the center always marked', () => {
    const card = generateCard('K7P2M');
    const firstRow = card.cells.slice(0, 5) as number[];
    expect(checkWins(markedFromDrawn(card, new Set(firstRow))).lines.map((l) => l.id)).toEqual(['row-0']);
    const allBalls = new Set(Array.from({ length: BALL_MAX }, (_, i) => i + 1));
    expect(checkWins(markedFromDrawn(card, allBalls)).full).toBe(true);
  });
});
