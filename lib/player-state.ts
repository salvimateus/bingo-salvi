import { CARD_SIZE, FREE_INDEX, generateCode, validateCode } from './bingo';

export interface PlayerState {
  /** `null`: the player did not ask for a card. */
  readonly code: string | null;
  /** Sorted unique cell indices 0..24, never FREE_INDEX. */
  readonly marks: readonly number[];
  /** Epoch ms of the last change by the player. */
  readonly touchedAt: number;
}

/** A card with no change for longer expires, so it does not open by itself at the next party. */
export const CARD_TTL_MS = 24 * 60 * 60 * 1000;

export const EMPTY_PLAYER_STATE: PlayerState = { code: null, marks: [], touchedAt: 0 };

const isMarkableIndex = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < CARD_SIZE && n !== FREE_INDEX;

export function parsePlayerState(raw: unknown, now: number = Date.now()): PlayerState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { code, marks, touchedAt } = raw as { code?: unknown; marks?: unknown; touchedAt?: unknown };
  if (code === null) return EMPTY_PLAYER_STATE;
  if (typeof code !== 'string') return null;
  const validation = validateCode(code);
  if (!validation.ok) return null;
  if (typeof touchedAt !== 'number' || !Number.isFinite(touchedAt) || now - touchedAt > CARD_TTL_MS) return null;
  const list = Array.isArray(marks) ? marks : [];
  const clean = [...new Set(list.filter(isMarkableIndex))].sort((a, b) => a - b);
  return { code: validation.code, marks: clean, touchedAt };
}

export function toggleMark(s: PlayerState, index: number, now: number = Date.now()): PlayerState {
  if (s.code === null || !isMarkableIndex(index)) return s;
  const marks = s.marks.includes(index)
    ? s.marks.filter((m) => m !== index)
    : [...s.marks, index].sort((a, b) => a - b);
  return { code: s.code, marks, touchedAt: now };
}

export function clearMarks(s: PlayerState, now: number = Date.now()): PlayerState {
  return s.marks.length === 0 ? s : { code: s.code, marks: [], touchedAt: now };
}

/** Deals a card with a new code: the first one or a swap. */
export function replaceCard(s: PlayerState, now: number = Date.now()): PlayerState {
  let code = generateCode();
  while (code === s.code) code = generateCode();
  return { code, marks: [], touchedAt: now };
}

export function markedSet(s: PlayerState): ReadonlySet<number> {
  return new Set(s.marks);
}
