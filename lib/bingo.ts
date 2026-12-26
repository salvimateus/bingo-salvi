import { cryptoInt, cryptoUint32, hashSeed, mulberry32 } from './random';

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
export const COLUMN_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export type ColumnLetter = (typeof COLUMN_LETTERS)[number];
export const BALL_MIN = 1;
export const BALL_MAX = 75;
export const FREE_INDEX = 12;
export const CARD_SIZE = 25;
const CARD_SALT = 'bingo-natal/v2/'; // frozen: changing it changes every card

export type Cell = number | null; // null = free center
export interface Card {
  readonly code: string;
  readonly cells: readonly Cell[]; // 25, row-major: index = row * 5 + col
}

export function generateCode(nextUint32: () => number = cryptoUint32): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[cryptoInt(CODE_ALPHABET.length, nextUint32)];
  return code;
}

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export type CodeValidation =
  | { ok: true; code: string }
  | { ok: false; reason: 'empty' | 'invalid-chars' | 'too-short' | 'too-long'; invalidChars: string[] };

export function validateCode(input: string): CodeValidation {
  const code = normalizeCode(input);
  if (code.length === 0) return { ok: false, reason: 'empty', invalidChars: [] };
  const invalidChars = [...new Set([...code].filter((ch) => !CODE_ALPHABET.includes(ch)))];
  if (invalidChars.length > 0) return { ok: false, reason: 'invalid-chars', invalidChars };
  if (code.length < CODE_LENGTH) return { ok: false, reason: 'too-short', invalidChars: [] };
  if (code.length > CODE_LENGTH) return { ok: false, reason: 'too-long', invalidChars: [] };
  return { ok: true, code };
}

export function generateCard(input: string): Card {
  const v = validateCode(input);
  if (!v.ok) throw new Error(`Invalid card code: ${input}`);
  const rng = mulberry32(hashSeed(CARD_SALT + v.code));
  const cells: Cell[] = new Array<Cell>(CARD_SIZE).fill(null);
  for (let col = 0; col < 5; col++) {
    const start = col * 15 + 1;
    const numbers = Array.from({ length: 15 }, (_, i) => start + i);
    const count = col === 2 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      // Partial Fisher-Yates with a fixed consumption order B..O: part of the frozen card contract.
      const j = i + Math.floor(rng() * (15 - i));
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }
    // Never sort a column: sorted columns give different cards almost equal rows, so many players win together.
    const rows = col === 2 ? [0, 1, 3, 4] : [0, 1, 2, 3, 4];
    rows.forEach((row, k) => {
      cells[row * 5 + col] = numbers[k];
    });
  }
  return { code: v.code, cells };
}

export const columnOf = (n: number): number => Math.floor((n - 1) / 15);
export const letterFor = (n: number): ColumnLetter => COLUMN_LETTERS[columnOf(n)];
export const formatBall = (n: number): string => `${letterFor(n)} ${n}`;

export type LineKind = 'row' | 'column' | 'diagonal';
export interface WinLine {
  readonly id: string;
  readonly kind: LineKind;
  readonly index: number;
  readonly cells: readonly number[];
}

const range5 = [0, 1, 2, 3, 4];
export const WIN_LINES: readonly WinLine[] = [
  ...range5.map((r) => ({ id: `row-${r}`, kind: 'row' as const, index: r, cells: range5.map((c) => r * 5 + c) })),
  ...range5.map((c) => ({ id: `col-${c}`, kind: 'column' as const, index: c, cells: range5.map((r) => r * 5 + c) })),
  { id: 'diag-main', kind: 'diagonal', index: 0, cells: [0, 6, 12, 18, 24] },
  { id: 'diag-anti', kind: 'diagonal', index: 1, cells: [4, 8, 12, 16, 20] },
];

export interface WinResult {
  readonly lines: readonly WinLine[];
  readonly full: boolean;
}

export function checkWins(isMarked: (cellIndex: number) => boolean): WinResult {
  const lines = WIN_LINES.filter((line) => line.cells.every(isMarked));
  let full = true;
  for (let i = 0; i < CARD_SIZE && full; i++) full = isMarked(i);
  return { lines, full };
}

export const markedFromSet =
  (marks: ReadonlySet<number>) =>
  (i: number): boolean =>
    i === FREE_INDEX || marks.has(i);

export const markedFromDrawn =
  (card: Card, drawn: ReadonlySet<number>) =>
  (i: number): boolean => {
    const cell = card.cells[i];
    return cell === null || drawn.has(cell);
  };
