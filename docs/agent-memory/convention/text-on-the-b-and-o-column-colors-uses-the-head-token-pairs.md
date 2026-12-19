---
id: text-on-the-b-and-o-column-colors-uses-the-head-token-pairs
title: Text on the B and O column colors uses the --head-* token pairs
type: convention
status: active
confidence: verified
anchors:
  - ref: file:app/globals.css
    hash: ebaf3fc7
  - ref: file:lib/physics/theme-colors.ts
    hash: 9ff0532c
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The owner requires AAA contrast. The column colors `--col-b` (#EE4E4E) and `--col-o` give only about 5:1 with any text.

## Finding
Text on a B or O column color uses `--head-b`/`--on-head-b` and `--head-o`/`--on-head-o` (cream on deep red 7.74:1, cream on dark green 7.59:1). `--col-*` stays for the balls and decoration, because the cage renderer reads `--col-b`..`--col-o`, `--stage-bg`, `--ring`, `--ring-alt`, `--gold`, `--ball-label`, `--ball-text` and `--font-ui` from `document.documentElement`; a renamed token silently falls back to the hex values of `lib/physics/ball-colors.ts`.

## How to apply
Do not rename the tokens that `readThemeColors` reads. Use the `--head-*` pairs for any new text on a B or O fill.

## Evidence
Header chips in `BingoGrid` and the drawn B and O cells of `DrawBoard`; `readThemeColors` in `lib/physics/theme-colors.ts`.
