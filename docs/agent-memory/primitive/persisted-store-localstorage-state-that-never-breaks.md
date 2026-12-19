---
id: persisted-store-localstorage-state-that-never-breaks
title: "Persisted store: localStorage state that never breaks hydration"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:lib/persisted-store.ts#createPersistedStore
    hash: 0c40adab
  - ref: sym:hooks/use-persisted-store.ts#usePersistedStore
    hash: b48f2e56
  - ref: file:lib/stores.ts
    hash: 90dbc14e
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Holds a localStorage-backed value that prerendered pages read with no hydration mismatch and that keeps working when storage fails.

Contract: `createPersistedStore({ key, parse, create })` returns `{ subscribe, getSnapshot, getServerSnapshot (null), hydrate (idempotent, writes the parsed or new value back), update, lastWriteFailed }`; `usePersistedStore(store)` uses `useSyncExternalStore` and calls `hydrate` in an effect. Importing a store never touches `window`. A failed write keeps the value in memory and sets `lastWriteFailed`, which is not part of the snapshot and is fresh in render only because each write also changes the value. Other tabs sync through the `storage` event. Singletons in `lib/stores.ts`: `playerStore`, `drawStore`, `prefsStore`.
