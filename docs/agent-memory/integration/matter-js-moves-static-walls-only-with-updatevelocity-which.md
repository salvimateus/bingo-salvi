---
id: matter-js-moves-static-walls-only-with-updatevelocity-which
title: matter-js moves static walls only with updateVelocity, which the types omit
type: integration
status: active
confidence: verified
anchors:
  - ref: file:lib/physics/matter-ext.ts
    hash: 4ddc0534
  - ref: sym:lib/physics/cage-sim.ts#createCageSim
    hash: 26f57ed4
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The cage ring and fins are static bodies that the code turns each step.

## Finding
Move each static segment and fin every step with `setPositionKinematic` then `setAngleKinematic` (both with `updateVelocity = true`), from `lib/physics/matter-ext.ts`. The matter-js 0.20 resolver reads `position - positionPrev` of static bodies too, so without this the walls do not drag the balls. `@types/matter-js` 0.20.2 declares `setPosition` and `setAngle` with no third parameter, so a direct call fails the typecheck or loses the argument.

## How to apply
Call only the wrappers for kinematic moves. Keep `enableSleeping: false`: sleeping balls do not wake next to a moving static body. The pair friction is the smaller of the two bodies, so the ball friction drives the drag.

## Evidence
matter-js 0.20.0 source (`Resolver.solveVelocity`, `Pair` friction rules) and `@types/matter-js` `index.d.ts:616` and `:623`.
