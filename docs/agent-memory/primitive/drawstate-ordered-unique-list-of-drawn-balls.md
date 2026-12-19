---
id: drawstate-ordered-unique-list-of-drawn-balls
title: "DrawState: ordered unique list of drawn balls"
type: primitive
status: active
confidence: verified
anchors:
  - ref: file:lib/draw-state.ts
    hash: d10efe2b
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Keeps the drawn balls in draw order with no repeat, because undo needs the order and storage data can hold garbage.

Contract: `DrawState { drawn: readonly number[] }`, `EMPTY_DRAW_STATE`, `addDraw(s, n)` (repeat or out of 1..75 returns the same object), `undoLast(s)`, `resetDraws()`, `remainingNumbers(s)`, `lastDrawn(s, count)` (newest first), `isGameOver(s)`, `parseDrawState(raw)` (cleans and dedupes storage input). Consumers: `drawStore`, `CallerPage`, `DebugHud`.
