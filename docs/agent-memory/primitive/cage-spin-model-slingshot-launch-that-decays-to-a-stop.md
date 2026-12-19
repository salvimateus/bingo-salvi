---
id: cage-spin-model-slingshot-launch-that-decays-to-a-stop
title: "Cage spin model: slingshot launch that decays to a stop"
type: primitive
status: active
confidence: verified
anchors:
  - ref: file:lib/physics/crank.ts
    hash: c6e1e078
  - ref: file:lib/physics/crank.test.ts
    hash: bd215731
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Turns a slingshot kick into the cage angle over time, testable with no matter.js.

Contract: `createCrank()`, `launch(s, strength 0..1, dir 1 | -1, TUNE.sling, durationSec?)` (strength maps to omega0 between `sling.minOmega` and `sling.maxOmega`; a second launch restarts from the current angle), `stepCrank(s, dt, TUNE.sling)` (omega0·(1−p)^decayPower, exact stop at the end, angle from the exact integral), `spinProgress(s)`, `isCrankIdle(s)`. The angle is never wrapped, because a 2π jump becomes a huge wall velocity in the sim. Positive angles turn clockwise on screen. The file keeps the old name `crank.ts`, but the crank drag is gone. Consumer: `DrawMachine`.
