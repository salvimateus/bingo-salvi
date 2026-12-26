---
id: player-state-nullable-card-code-marks-and-last-change-time
title: "Player state: nullable card code, marks and last-change time"
type: primitive
status: active
confidence: verified
anchors:
  - ref: file:lib/player-state.ts
    hash: 192c4c27
  - ref: sym:lib/stores.ts#playerStore
    hash: 244b3feb
supersedes: []
author: agent
reviewed: false
created: 2026-12-26
updated: 2026-12-26
tags: []
---

Holds the card and the marks of one player, and separates "no card yet" from "not hydrated".

Contract: `PlayerState { code: string | null, marks: readonly number[], touchedAt: number }`, `EMPTY_PLAYER_STATE`, `parsePlayerState(raw, now?)`, `toggleMark(s, index, now?)`, `clearMarks(s, now?)`, `replaceCard(s, now?)` (the first card and a swap), `markedSet(s)`. `code: null` means that the player did not ask for a card; a `null` store snapshot means not hydrated. A card with no change for more than `CARD_TTL_MS` (24 h) parses to null, so it expires only at load, never in an open tab. Only a deal, a mark or a clear refreshes `touchedAt`; hydration does not. Consumers: `playerStore`, `PlayerCard`.
