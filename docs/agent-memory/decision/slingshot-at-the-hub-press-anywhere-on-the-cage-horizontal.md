---
id: slingshot-at-the-hub-press-anywhere-on-the-cage-horizontal
title: "Slingshot at the hub: press anywhere on the cage, horizontal side sets the spin"
type: decision
status: active
confidence: verified
anchors:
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
The user replaced the spec crank with a slingshot kick and then rejected three slingshot versions: a knob locked to the horizontal axis, a fork on the right side of the cage, and a small knob that lay users must hit.

## Finding
The slingshot fork sits on the cage hub, and a press anywhere on the cage box starts the aim with a relative drag (`pull = current - start`, clamped to `maxPull` and to the viewport). Force is `|pull| / maxPull` (minimum force above the dead zone). Pulling left spins the cage clockwise and pulling right spins it counterclockwise; an almost vertical pull (`|dx| < 0.25·|pull|`) keeps the last direction. A tap below the dead zone stays silent (phase stays `idle`).

## How to apply
Keep the whole cage as the touch area (`touch-action: none` only there) and the 64px knob button for keyboard and screen readers. Keep the preview arrow, because it tells the direction before the release.

## Rejected alternatives
- Crank drag in a circle (spec): the user preferred a kick.
- Knob locked to the horizontal axis: felt blocked.
- Fork on the right rim with torque direction: the user wants it at the center.
- Pressing only on the knob: lay users miss the small target.

## Revisit when
- `the user asks for direction by the grab point`: that needs the off-center torque rule again.

## Evidence
`DrawMachine` (`aimOf`, `SLING.minSideShare`), tested in Chrome from several start points at 320x568 and 360x740.
