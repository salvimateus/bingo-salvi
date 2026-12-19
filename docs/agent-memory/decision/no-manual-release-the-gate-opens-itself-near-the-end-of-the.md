---
id: no-manual-release-the-gate-opens-itself-near-the-end-of-the
title: "No manual release: the gate opens itself near the end of the spin"
type: decision
status: active
confidence: verified
anchors:
  - ref: sym:components/caller/DrawMachine.tsx#DrawMachine
    hash: 01bb401d
  - ref: file:lib/physics/tune.ts
    hash: c0f052f5
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The first version had a "Soltar bola" button after 2 crank turns. The user showed that a caller in bad faith could turn until a chosen ball sat at the gate mouth and then press the button.

## Finding
The caller never chooses the release moment. After a launch, the cage spins for `TUNE.sling.spinSec` (3 s; about 1 s with reduced motion) and the gate opens by itself at `TUNE.draw.releaseAt` of the spin plus a hidden random delay (`cryptoRandom() * releaseJitterSec`), while the cage still turns and the turbulence stays on.

## How to apply
Do not add a manual release, a visible exact release time, or a way to pause the spin. Keep the turbulence active while the gate is open.

## Rejected alternatives
- Manual "Soltar bola" after 2 turns: lets the caller aim a ball at the gate.
- A visible countdown that opens the gate exactly at zero: the caller can time the release.

## Revisit when
- `the user asks for a manual release again`: keep the hidden delay and the turbulence, or the cheat returns.

## Evidence
`DrawMachine` step logic with `TUNE.draw = { releaseAt: 0.75, releaseJitterSec: 0.4, reducedReleaseJitterSec: 0.1 }`; tested in Chrome and in production.
