import { describe, expect, it } from 'vitest';
import { FREE_INDEX } from './bingo';
import { clearMarks, createPlayerState, parsePlayerState, replaceCard, toggleMark } from './player-state';

describe('player state', () => {
  it('never marks the free center and ignores indices out of range', () => {
    const s = createPlayerState('K7P2M');
    expect(toggleMark(s, FREE_INDEX)).toBe(s);
    expect(toggleMark(s, 25)).toBe(s);
    expect(toggleMark(s, -1)).toBe(s);
  });

  it('toggles marks and keeps them sorted', () => {
    let s = createPlayerState('K7P2M');
    s = toggleMark(toggleMark(toggleMark(s, 20), 3), 7);
    expect(s.marks).toEqual([3, 7, 20]);
    expect(toggleMark(s, 7).marks).toEqual([3, 20]);
    expect(clearMarks(s)).toEqual({ code: 'K7P2M', marks: [] });
  });

  it('gives a new card with a different code and no marks', () => {
    const s = toggleMark(createPlayerState('K7P2M'), 3);
    for (let i = 0; i < 50; i++) {
      const next = replaceCard(s);
      expect(next.code).not.toBe(s.code);
      expect(next.marks).toEqual([]);
    }
  });

  it('rejects an invalid code and cleans the marks', () => {
    expect(parsePlayerState({ code: 'AB0O1', marks: [] })).toBeNull();
    expect(parsePlayerState({ marks: [1] })).toBeNull();
    expect(parsePlayerState(null)).toBeNull();
    expect(parsePlayerState({ code: 'k7p2m', marks: [20, 12, 3, 3, 25, -1, 2.5, 'x'] })).toEqual({
      code: 'K7P2M',
      marks: [3, 20],
    });
  });
});
