---
id: run-lib-code-headless-in-node-24-with-a-resolve-hook-for-ts
title: Run lib code headless in Node 24 with a resolve hook for .ts imports
type: how-to
status: active
confidence: verified
anchors:
  - ref: sym:lib/physics/cage-sim.ts#createCageSim
    hash: eabb583a
  - ref: sym:lib/bingo.ts#generateCard
    hash: 3336f441
supersedes: []
author: agent
reviewed: false
created: 2026-12-26
updated: 2026-12-26
tags: []
---

## Context
Fairness measurements of the cards and the cage need thousands of games, too many for vitest.

## Finding
Node 24 runs the `lib/` TypeScript directly, but it fails on the relative imports with no extension (`ERR_MODULE_NOT_FOUND`).

## How to apply
1. Write a preload file that calls `registerHooks` of `node:module` and adds `.ts` to each relative specifier with no extension.
2. Run `node --no-warnings --import <hooks.mjs> <script.mjs>`, with an absolute import of the `lib` file in the script.
3. For the cage, copy the draw flow of `startGame` in `lib/physics/cage-sim.test.ts` and use a seeded `RandomFn`.
4. Split the games over a few processes: one full game takes about 3 s.

## Evidence
The card and cage simulations ran in this way with the real `generateCard` and `createCageSim`.
