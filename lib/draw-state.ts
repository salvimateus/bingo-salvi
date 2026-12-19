import { BALL_MAX, BALL_MIN } from './bingo';

export const TOTAL_BALLS = BALL_MAX - BALL_MIN + 1;
export interface DrawState {
  readonly drawn: readonly number[];
}
export const EMPTY_DRAW_STATE: DrawState = { drawn: [] };

export const isBallNumber = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= BALL_MIN && n <= BALL_MAX;

export function addDraw(s: DrawState, n: number): DrawState {
  if (!isBallNumber(n) || s.drawn.includes(n)) return s;
  return { drawn: [...s.drawn, n] };
}

export const undoLast = (s: DrawState): DrawState => (s.drawn.length === 0 ? s : { drawn: s.drawn.slice(0, -1) });

export const resetDraws = (): DrawState => EMPTY_DRAW_STATE;

export function remainingNumbers(s: DrawState): number[] {
  const taken = new Set(s.drawn);
  return Array.from({ length: TOTAL_BALLS }, (_, i) => BALL_MIN + i).filter((n) => !taken.has(n));
}

export const isGameOver = (s: DrawState): boolean => s.drawn.length >= TOTAL_BALLS;

/** The most recent draws, newest first. */
export const lastDrawn = (s: DrawState, count: number): number[] =>
  count <= 0 ? [] : s.drawn.slice(-count).reverse();

export function parseDrawState(raw: unknown): DrawState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const list = (raw as { drawn?: unknown }).drawn;
  if (!Array.isArray(list)) return null;
  const seen = new Set<number>();
  const drawn: number[] = [];
  for (const n of list) {
    if (isBallNumber(n) && !seen.has(n)) {
      seen.add(n);
      drawn.push(n);
    }
  }
  return { drawn };
}
