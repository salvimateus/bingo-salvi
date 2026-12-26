import { describe, expect, it } from 'vitest';
import { FREE_INDEX } from './bingo';
import {
  CARD_TTL_MS,
  EMPTY_PLAYER_STATE,
  clearMarks,
  parsePlayerState,
  replaceCard,
  toggleMark,
  type PlayerState,
} from './player-state';

const NOW = 1_800_000_000_000;

const dealt = (code = 'K7P2M'): PlayerState => ({ code, marks: [], touchedAt: NOW });

describe('player state', () => {
  it('starts with no card, and there is nothing to mark', () => {
    expect(EMPTY_PLAYER_STATE).toEqual({ code: null, marks: [], touchedAt: 0 });
    expect(toggleMark(EMPTY_PLAYER_STATE, 3)).toBe(EMPTY_PLAYER_STATE);
    expect(parsePlayerState({ code: null, marks: [3], touchedAt: NOW }, NOW)).toBe(EMPTY_PLAYER_STATE);
  });

  it('deals the first card from the empty state', () => {
    const s = replaceCard(EMPTY_PLAYER_STATE, NOW);
    expect(s).toEqual({ code: expect.any(String), marks: [], touchedAt: NOW });
    expect(parsePlayerState(s, NOW)).toEqual(s);
  });

  it('expires a card with no change for longer than the TTL', () => {
    expect(parsePlayerState(dealt(), NOW + CARD_TTL_MS)).toEqual(dealt());
    expect(parsePlayerState(dealt(), NOW + CARD_TTL_MS + 1)).toBeNull();
    expect(parsePlayerState({ code: 'K7P2M', marks: [] }, NOW)).toBeNull();
    expect(parsePlayerState({ code: 'K7P2M', marks: [], touchedAt: Number.NaN }, NOW)).toBeNull();
  });

  it('keeps a running game alive: each change refreshes the time', () => {
    const marked = toggleMark(dealt(), 3, NOW + 1000);
    expect(marked.touchedAt).toBe(NOW + 1000);
    expect(clearMarks(marked, NOW + 2000).touchedAt).toBe(NOW + 2000);
  });

  it('never marks the free center and ignores indices out of range', () => {
    const s = dealt();
    expect(toggleMark(s, FREE_INDEX)).toBe(s);
    expect(toggleMark(s, 25)).toBe(s);
    expect(toggleMark(s, -1)).toBe(s);
  });

  it('toggles marks and keeps them sorted', () => {
    const s = toggleMark(toggleMark(toggleMark(dealt(), 20, NOW), 3, NOW), 7, NOW);
    expect(s.marks).toEqual([3, 7, 20]);
    expect(toggleMark(s, 7, NOW).marks).toEqual([3, 20]);
    expect(clearMarks(s, NOW)).toEqual(dealt());
  });

  it('gives a new card with a different code and no marks', () => {
    const s = toggleMark(dealt(), 3);
    for (let i = 0; i < 50; i++) {
      const next = replaceCard(s);
      expect(next.code).not.toBe(s.code);
      expect(next.marks).toEqual([]);
    }
  });

  it('rejects an invalid code and cleans the marks', () => {
    expect(parsePlayerState({ code: 'AB0O1', marks: [], touchedAt: NOW }, NOW)).toBeNull();
    expect(parsePlayerState({ marks: [1] })).toBeNull();
    expect(parsePlayerState(null)).toBeNull();
    const raw = { code: 'k7p2m', marks: [20, 12, 3, 3, 25, -1, 2.5, 'x'], touchedAt: NOW };
    expect(parsePlayerState(raw, NOW)).toEqual({ code: 'K7P2M', marks: [3, 20], touchedAt: NOW });
  });
});
