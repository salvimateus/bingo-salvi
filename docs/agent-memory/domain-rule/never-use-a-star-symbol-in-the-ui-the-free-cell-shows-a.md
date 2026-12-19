---
id: never-use-a-star-symbol-in-the-ui-the-free-cell-shows-a
title: Never use a star symbol in the UI; the free cell shows a Christmas bell
type: domain-rule
status: active
confidence: verified
anchors:
  - ref: file:components/ui/BellIcon.tsx
    hash: b4311ca8
  - ref: sym:components/bingo/BingoGrid.tsx#BingoGrid
    hash: cd864275
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The app is for a family Christmas party. The free center cell first showed a gold five-point star on a red cell.

## Finding
Never use a star symbol (five-point star, ★ or ☆) anywhere in the UI. The user rejected it because a gold star on a red cell reads as a political party symbol. The free center cell and the win banner use `BellIcon`, a Christmas bell with a red bow.

## How to apply
Pick unmistakable Christmas symbols (bell, holly, gift, snowflake drawn as a crystal) for any new decoration. Keep the round sky dots of the cage renderer: they are not stars.

## Evidence
`components/ui/BellIcon.tsx`, used in `BingoGrid` (free cell) and `WinBanner`. A search of `app/`, `components/` and `lib/` finds no star glyph or star path.
