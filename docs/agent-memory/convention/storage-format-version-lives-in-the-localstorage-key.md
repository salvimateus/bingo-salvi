---
id: storage-format-version-lives-in-the-localstorage-key
title: Storage format version lives in the localStorage key
type: convention
status: active
confidence: observed
anchors:
  - ref: file:lib/stores.ts
    hash: 90dbc14e
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
Player and caller state live only in localStorage (`bingo-natal:player:v1`, `bingo-natal:caller:v1`, `bingo-natal:prefs:v1`).

## Finding
A breaking change of a stored format gets a new key (`:v2`); the data has no version field. The parsers clean bad data and do not migrate it.

## How to apply
When a stored shape changes in a way the parser cannot clean, add a new key and a new parser; leave the old key unread.

## Evidence
`lib/stores.ts` keys and the parsers `parsePlayerState`, `parseDrawState`.
