---
id: most-simultaneous-bingos-are-inherent-do-not-add-a-server-to
title: "Most simultaneous bingos are inherent: do not add a server to reduce ties"
type: decision
status: active
confidence: verified
anchors:
  - ref: sym:lib/bingo.ts#generateCard
    hash: 3336f441
supersedes: []
author: agent
reviewed: false
created: 2026-12-26
updated: 2026-12-26
tags: [fairness]
---

## Context
At the Christmas party of 2026 the user saw many players wait for the same number. Three independent simulations measured the cards and the cage.

## Finding
Unsorted columns bring the cards to the level of perfect randomness, and the ties that stay are inherent to 75-ball bingo. With 30 players the first line bingo is a tie in 11.5% of the games (13.5% with sorted columns, 11.3% with perfect cards). A full card ties in about 19% with every card algorithm, because the place of a number does not matter there.

## How to apply
Do not change the hash, the PRNG or the code length to reduce ties: they already equal perfect randomness. To reduce ties more, change the rules of the game, not the randomness.

## Rejected alternatives
- A server that coordinates the cards: the simulated tie rate stayed equal within the error.
- Numbers with no column ranges: fewer ties, but the game is no longer B I N G O.
- A stronger PRNG: no measured difference.

## Revisit when
- `a request to reduce the ties again`: propose a rule for ties or prizes first.

## Evidence
20,000 to 100,000 simulated games for each configuration, with the real `generateCard` and a uniform draw.
