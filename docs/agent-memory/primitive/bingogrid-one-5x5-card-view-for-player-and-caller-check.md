---
id: bingogrid-one-5x5-card-view-for-player-and-caller-check
title: "BingoGrid: one 5x5 card view for player and caller check"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:components/bingo/BingoGrid.tsx#BingoGrid
    hash: cd864275
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Renders the card the same way on the player phone and in the caller card check, so both show an identical card.

Contract: props `{ card: Card, isMarked(index), onToggle?(index), winningCells?: ReadonlySet<number>, label, variant?: 'player' | 'check' }`; `onToggle` present means interactive `<button aria-pressed>` cells, absent means read-only cells. The free center shows the bell icon and "LIVRE" and never toggles. The stamp plays only on the cell the user just toggled, never after a reload. `components/player/GridSkeleton.module.css` copies its sizes. Consumers: `PlayerCard`, `CardChecker`.
