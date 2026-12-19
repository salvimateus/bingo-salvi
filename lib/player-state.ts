import { CARD_SIZE, FREE_INDEX, generateCode, validateCode } from './bingo';

export interface PlayerState {
  readonly code: string;
  /** Sorted unique cell indices 0..24, never FREE_INDEX. */
  readonly marks: readonly number[];
}

const isMarkableIndex = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < CARD_SIZE && n !== FREE_INDEX;

export function createPlayerState(code: string = generateCode()): PlayerState {
  return { code, marks: [] };
}

export function parsePlayerState(raw: unknown): PlayerState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { code, marks } = raw as { code?: unknown; marks?: unknown };
  if (typeof code !== 'string') return null;
  const validation = validateCode(code);
  if (!validation.ok) return null;
  const list = Array.isArray(marks) ? marks : [];
  const clean = [...new Set(list.filter(isMarkableIndex))].sort((a, b) => a - b);
  return { code: validation.code, marks: clean };
}

export function toggleMark(s: PlayerState, index: number): PlayerState {
  if (!isMarkableIndex(index)) return s;
  const marks = s.marks.includes(index)
    ? s.marks.filter((m) => m !== index)
    : [...s.marks, index].sort((a, b) => a - b);
  return { code: s.code, marks };
}

export function clearMarks(s: PlayerState): PlayerState {
  return s.marks.length === 0 ? s : { code: s.code, marks: [] };
}

export function replaceCard(s: PlayerState): PlayerState {
  let code = generateCode();
  while (code === s.code) code = generateCode();
  return { code, marks: [] };
}

export function markedSet(s: PlayerState): ReadonlySet<number> {
  return new Set(s.marks);
}
