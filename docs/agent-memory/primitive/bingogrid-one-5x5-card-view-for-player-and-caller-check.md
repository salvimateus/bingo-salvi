---
id: bingogrid-one-5x5-card-view-for-player-and-caller-check
title: "BingoGrid: one 5x5 card view for player and caller check"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:components/bingo/BingoGrid.tsx#BingoGrid
    hash: 0147de45
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-26
tags: []
---

Renders the card the same way on the player phone and in the caller card check, so both show an identical card.

Contract: props `{ card: Card, isMarked(index), onToggle?(index), winningCells?: ReadonlySet<number>, label, variant?: 'player' | 'check', dealing?: boolean }`; `onToggle` present means interactive `<button aria-pressed>` cells, absent means read-only cells. The free center shows the bell icon and "LIVRE" and never toggles. The stamp plays only on the cell the user just toggled, never after a reload. `dealing` flips the cells from the card back: the parent sets it only for a card that the user just dealt and clears it when the flip ends (`DEAL_MS`). `components/player/GridSkeleton.module.css` copies its sizes, and `GridSkeleton` imports `COLUMN_CLASS` for the head colors. Consumers: `PlayerCard`, `CardChecker`.
