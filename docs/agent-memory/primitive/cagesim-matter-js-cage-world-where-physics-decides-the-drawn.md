---
id: cagesim-matter-js-cage-world-where-physics-decides-the-drawn
title: "CageSim: matter.js cage world where physics decides the drawn ball"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/physics/cage-sim.ts#createCageSim
    hash: 26f57ed4
  - ref: file:lib/physics/cage-sim.test.ts
    hash: c1c30748
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Simulates the bingo cage so that the physics, not a pre-chosen number, decides which ball exits.

Contract: `createCageSim(tune, random, { onExit, onPresented, onImpact?, onKick? })` returns `{ phase, gateOpen, segmentPresent, finPresent, leaks, setAvailable(numbers, 'settled' | 'drop'), openGate(), step(dtMs, cageAngle), isAtRest(), forEachBall(fn), destroy() }`. The ring is 24 kinematic segments plus 6 fins; the gate is a world-fixed window that removes exactly 1 segment; the exiting ball switches to the tube-only collision category and the gate closes in the same step, so one `openGate` gives at most one `onExit`; `setAvailable` ignores the exiting number; turbulence and anti-pin jets run while the cage turns and while the gate is open; escaped balls are rescued; `destroy` is idempotent. Consumer: `DrawMachine`. The headless test plays 75 draws and measures mixing.
