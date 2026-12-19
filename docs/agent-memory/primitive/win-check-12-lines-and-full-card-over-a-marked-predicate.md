---
id: win-check-12-lines-and-full-card-over-a-marked-predicate
title: "Win check: 12 lines and full card over a marked predicate"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/bingo.ts#checkWins
    hash: 4496e3af
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Evaluates the complete lines and the full card over a predicate, so the player (own marks) and the caller (drawn numbers) share one rule.

Contract: `WIN_LINES` (5 rows, 5 columns, 2 diagonals, each with `id`, `kind`, `index`, `cells`), `checkWins(isMarked: (cellIndex) => boolean): { lines, full }`, `markedFromSet(marks)` (center always marked), `markedFromDrawn(card, drawnSet)` (free cell counts as drawn). Consumers: `PlayerCard` (banners and celebration), `CardChecker` (verdicts).
