---
id: random-service-crypto-randomness-and-the-seeded-card-prng
title: "Random service: crypto randomness and the seeded card PRNG"
type: primitive
status: active
confidence: verified
anchors:
  - ref: file:lib/random.ts
    hash: 1f99e542
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Gives crypto-backed randomness for codes and the cage, and the seeded PRNG of the frozen card contract.

Contract: `RandomFn`, `cryptoUint32()` (pooled `crypto.getRandomValues`), `cryptoRandom`, `cryptoInt(max, nextUint32?)` (rejection sampling, no modulo bias), `cryptoShuffle(items, random?)`, `hashSeed(text)` and `mulberry32(seed)` (part of the card contract; never change their output). The cage sim takes an injected `RandomFn`: `cryptoRandom` in the app, `mulberry32` in the headless tests. Consumers: `lib/bingo.ts`, `lib/physics/cage-sim.ts`, `DrawMachine`.
