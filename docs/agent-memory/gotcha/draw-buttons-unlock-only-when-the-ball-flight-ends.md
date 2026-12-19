---
id: draw-buttons-unlock-only-when-the-ball-flight-ends
title: Draw buttons unlock only when the ball flight ends
type: gotcha
status: active
confidence: observed
anchors:
  - ref: file:components/caller/CallerPage.tsx
    hash: 28b81ec5
  - ref: file:components/caller/BallDisplay.tsx
    hash: b248019f
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The draw is saved at the ball exit, but the display, history, board and count show it only when the flight ends, so nothing spoils the result.

## Finding
`CallerPage` clears `pending` only in `BallDisplay`'s `onArrive`, so `BallDisplay.present(n, from, final)` must always end in `onArrive`, also when the flight cannot run. `DrawMachine` calls `onPhaseChange('idle')` synchronously just before `onPresented`, so `CallerPage` checks one tick later before it clears a pending ball that got no flight.

## How to apply
Any new path in `BallDisplay` (error, missing element, reduced motion) must call `onArrive`. Do not clear `pending` on `idle` at once, or the ball shows before the flight. A missed `onArrive` keeps Sortear, Desfazer último and Novo jogo disabled until a reload.

## Evidence
`handlePhaseChange` with `window.setTimeout` in `CallerPage.tsx` and the finish paths of `BallDisplay.tsx`.
