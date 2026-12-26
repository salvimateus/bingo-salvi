---
id: card-entity-frozen-code-to-card-generation-shared-by-player
title: "Card entity: frozen code-to-card generation shared by player and caller"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/bingo.ts#generateCard
    hash: 3336f441
  - ref: file:lib/bingo.test.ts
    hash: fa38f9a3
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-26
tags: []
---

Derives a deterministic 5x5 card from a short code, so the player phone and the caller card check always show the same card with no server.

Contract: `generateCode(nextUint32?)`, `normalizeCode(input)`, `validateCode(input): CodeValidation`, `generateCard(code): Card` (`{ code, cells }`, 25 row-major cells, `null` at `FREE_INDEX` 12), `letterFor(n)`, `formatBall(n)` ("B 7"). The algorithm is a frozen contract: salt `bingo-natal/v2/`, `hashSeed` (FNV-1a + murmur3 fmix32), `mulberry32`, partial Fisher-Yates in the fixed order B..O, and the k-th drawn number goes to the k-th row of its column. The columns are never sorted. A change to any part maps every saved code to another card during a live game, so it needs a new salt and a new player storage key. The golden inline snapshot in `lib/bingo.test.ts` guards it. Consumers: `PlayerCard`, `CardChecker`.
