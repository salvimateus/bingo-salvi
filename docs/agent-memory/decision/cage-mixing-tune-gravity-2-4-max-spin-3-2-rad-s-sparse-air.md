---
id: cage-mixing-tune-gravity-2-4-max-spin-3-2-rad-s-sparse-air
title: "Cage mixing tune: gravity 2.4, max spin 3.2 rad/s, sparse air jets"
type: decision
status: active
confidence: verified
anchors:
  - ref: file:lib/physics/tune.ts
    hash: c0f052f5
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
The user saw the balls stick to the wall while the cage turned, so the spin barely mixed them. Heavier balls do not help: the centrifugal force and gravity both scale with mass.

## Finding
Keep ω²R below g: gravity 2.4 with `sling.maxOmega` 3.2 gives ω²R ≈ 0.72 g at radius 168, so balls fall back off the wall. Low wall grip (`wall.friction` 0.08), 6 fins, and sparse air jets with a wide spread (`turbulence.jetSpread` 2.2, scaled by `fullOmega`) break the order; uniform upward jets only lift the heap and keep its order.

## How to apply
- Do not raise `gravityY` above about 2.4: at 3.2 the 75-ball pile never rests and the loop never sleeps.
- The extra air drag of `setCalm` (`rest.calmFrictionAir`) must run only while the cage is still and the gate is closed; during a spin it hurts the mixing.
- The rest check allows `rest.maxMoving` jumping balls.
- Measure mixing from the circular mean of the pile in the cage frame (the headless test): a plain angle breaks at ±π.

## Rejected alternatives
- Heavier balls: no effect on pinning.
- A wide force range (much higher max spin): pins balls and leaves order at one end.

## Revisit when
- `pinned fraction above 15% in cage-sim.test.ts`: lower `maxOmega` or the wall grip first.

## Evidence
Headless metrics: pinned fraction from about 19% to 3%, mean |ρ| 0.14 to 0.23 (target 0.3), rest under 1.3 s; 75 unique draws.
