---
id: a-dialog-trigger-that-can-become-unusable-must-use-aria
title: A dialog trigger that can become unusable must use aria-disabled
type: gotcha
status: active
confidence: verified
anchors:
  - ref: sym:components/ui/ConfirmDialog.tsx#ConfirmDialog
    hash: aefde175
  - ref: file:components/player/PlayerCard.tsx
    hash: d6eeb3b4
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
`ConfirmDialog` returns the focus to the button that opened it when it closes.

## Finding
If the confirm action disables its own trigger (for example "Limpar marcações" with no marks left), a `disabled` button cannot take the focus back and the focus falls on `body`. Such a trigger uses `aria-disabled` and checks the state in its click handler.

## How to apply
Use `aria-disabled` plus a guard in `onClick` for any trigger that the confirm can make unusable; the global `.btn` already styles `[aria-disabled="true"]`.

## Evidence
The exorcism reproduced the focus loss in a browser; `PlayerCard.tsx` now uses `aria-disabled={!hasMarks}`.
