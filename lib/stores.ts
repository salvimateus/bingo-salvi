import { EMPTY_DRAW_STATE, parseDrawState, type DrawState } from './draw-state';
import { createPersistedStore, type PersistedStore } from './persisted-store';
import { createPlayerState, parsePlayerState, type PlayerState } from './player-state';

// The schema version lives in the key: a breaking change uses a new key.
export const PLAYER_KEY = 'bingo-natal:player:v1';
export const DRAW_KEY = 'bingo-natal:caller:v1';
export const PREFS_KEY = 'bingo-natal:prefs:v1';

export interface Prefs {
  readonly sound: boolean;
}

function parsePrefs(raw: unknown): Prefs | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { sound } = raw as { sound?: unknown };
  return typeof sound === 'boolean' ? { sound } : null;
}

export const playerStore: PersistedStore<PlayerState> = createPersistedStore({
  key: PLAYER_KEY,
  parse: parsePlayerState,
  create: () => createPlayerState(),
});

export const drawStore: PersistedStore<DrawState> = createPersistedStore({
  key: DRAW_KEY,
  parse: parseDrawState,
  create: () => EMPTY_DRAW_STATE,
});

export const prefsStore: PersistedStore<Prefs> = createPersistedStore({
  key: PREFS_KEY,
  parse: parsePrefs,
  create: () => ({ sound: false }),
});
