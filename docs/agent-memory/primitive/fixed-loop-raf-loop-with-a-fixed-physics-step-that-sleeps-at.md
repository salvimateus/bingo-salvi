---
id: fixed-loop-raf-loop-with-a-fixed-physics-step-that-sleeps-at
title: "Fixed loop: rAF loop with a fixed physics step that sleeps at rest"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/physics/loop.ts#createFixedLoop
    hash: c146a774
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Runs the physics at a fixed step with render interpolation and stops when nothing moves, so an idle caller page costs no CPU.

Contract: `createFixedLoop({ stepMs, maxSubSteps, maxFrameMs, step(dtMs), render(alpha), shouldSleep() })` returns `{ wake(), stop(), running }`. A sub-step cap drops the backlog (slow motion, no death spiral); `wake()` resets the accumulator, so a hidden tab never gives a giant step. Consumer: `DrawMachine`.
