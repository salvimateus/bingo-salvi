---
id: renderer-rebuilds-ball-sprites-after-font-load-but-does-not
title: Renderer rebuilds ball sprites after font load but does not redraw
type: gotcha
status: active
confidence: observed
anchors:
  - ref: sym:lib/physics/renderer.ts#createCageRenderer
    hash: "85821618"
  - ref: sym:components/caller/DrawMachine.tsx#DrawMachine
    hash: 01bb401d
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The ball atlas uses the `next/font` UI font, which loads after the first paint.

## Finding
`createCageRenderer` builds the atlas with the fallback font, rebuilds it after `document.fonts.load` resolves, and does not draw again. A consumer whose loop sleeps must wake the loop after the font loads, or the balls keep the fallback font.

## How to apply
Keep the `document.fonts` `loadingdone` listener in `DrawMachine` that wakes the loop; any new consumer of the renderer needs the same.

## Evidence
`DrawMachine.tsx` adds and removes the `loadingdone` listener in its single effect.
