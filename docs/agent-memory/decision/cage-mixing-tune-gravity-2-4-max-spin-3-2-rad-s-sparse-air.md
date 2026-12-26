---
id: cage-mixing-tune-gravity-2-4-max-spin-3-2-rad-s-sparse-air
title: "Cage mixing tune: gravity 2.4, max spin 3.2 rad/s, dense guarded air jets"
type: decision
status: active
confidence: verified
anchors:
  - ref: file:lib/physics/tune.ts
    hash: 776ab02d
  - ref: sym:lib/physics/cage-sim.ts#createCageSim
    hash: eabb583a
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-26
tags: []
---

## Context
The user saw the balls stick to the wall while the cage turned. Later the user saw many simultaneous bingos and asked for a fairer cage. Sparse jets passed the mixing test, but the place of a ball before the launch still predicted the draw.

## Finding
Keep ω²R below g: gravity 2.4 with `sling.maxOmega` 3.2 gives ω²R ≈ 0.72 g at radius 168, so balls fall back off the wall. Low wall grip (`wall.friction` 0.08), 6 fins and dense air jets (`turbulence` `jetRate` 24, `jetSpeed` 16, `fullOmega` 0.5, `jetSpread` 2.2) remove the memory of the start position. Dense jets push balls through the ring, so `wallGuard` 45 turns a jet inward near the wall and `ball.maxSpeed` is 24.

## How to apply
- Judge a mixing change by the win rate for each start position (height, left or right third), not only by |ρ|: the |ρ| test passed while the bias existed.
- Change the jets, `wallGuard` and `ball.maxSpeed` together, and count `leaks` for each 100 draws.
- Do not raise `gravityY` above about 2.4: at 3.2 the 75-ball pile never rests and the loop never sleeps.
- The extra air drag of `setCalm` must run only while the cage is still and the gate is closed; during a spin it hurts the mixing.
- Keep `rest.maxMoving` above 0: with 0 a full cage took up to 14.8 s to rest. The contact check at the end of the rest count prevents a ball that freezes in the air.
- Measure |ρ| from the circular mean of the pile in the cage frame: a plain angle breaks at ±π.

## Rejected alternatives
- Heavier balls: the centrifugal force and gravity both scale with mass, so pinning does not change.
- A wide force range (much higher max spin): pins balls and leaves order at one end.
- Sparse jets (`jetRate` 12, `fullOmega` 2): the lowest third of the pile won 0.72 times the fair rate, and one side up to 2.09 with reduced motion.
- A random spin of 3 to 4 s with sparse jets: weak and strong launches kept a bias.
- `wallGuard` 30 with `maxSpeed` 30: 17 escaped balls for each 100 draws, against 4.2 now.

## Revisit when
- `pinned fraction above 15% in cage-sim.test.ts`: lower `maxOmega` or the wall grip first.

## Evidence
Headless games, 7500 draws for each launch strength: the win rate for each start third is 0.93 to 1.08 of the fair rate; |ρ| 0.11 to 0.12 (limit 0.2); pinned below 1%; uniform by number and by column.
