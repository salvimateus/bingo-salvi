---
id: cagesim-matter-js-cage-world-where-physics-decides-the-drawn
title: "CageSim: matter.js cage world where physics decides the drawn ball"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/physics/cage-sim.ts#createCageSim
    hash: eabb583a
  - ref: file:lib/physics/cage-sim.test.ts
    hash: 9ac5d72d
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-26
tags: []
---

Simulates the bingo cage so that the physics, not a pre-chosen number, decides which ball exits.

Contract: `createCageSim(tune, random, { onExit, onPresented, onImpact?, onKick? })` returns `{ phase, gateOpen, segmentPresent, finPresent, leaks, setAvailable(numbers, 'settled' | 'drop'), openGate(), step(dtMs, cageAngle), isAtRest(), forEachBall(fn), destroy() }`. The ring is 24 kinematic segments plus 6 fins; the gate is a world-fixed window that removes exactly 1 segment; the exiting ball switches to the tube-only collision category and the gate closes in the same step, so one `openGate` gives at most one `onExit`. `setAvailable` with one new number moves no other ball; with more than one it is a refill: the cage empties, an open gate closes with no exit, and every ball is placed again. A wanted number that is still in the tube goes back after its presentation. The creation order is shuffled, so the physics never depends on the numbers. Turbulence and anti-pin jets run while the cage turns and while the gate is open; an escaped ball returns to the wall at the same angle; the sim rests only when each ball has a contact; `destroy` is idempotent. Consumer: `DrawMachine`. The headless tests play 75 draws, measure mixing and mirror the numbers.
