---
id: sfx-unlock-must-open-audio-even-while-the-sound-is-off
title: sfx.unlock must open audio even while the sound is off
type: gotcha
status: active
confidence: observed
anchors:
  - ref: file:lib/sfx.ts
    hash: df94c039
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
Sound is off by default. iOS Safari starts audio only inside a user gesture.

## Finding
`sfx.unlock()` creates and unlocks the AudioContext (a silent buffer) even when the sound is off, then suspends it. The caller page calls `unlock()` in the click of the sound toggle before React applies the new `soundEnabled`; if `unlock()` depended on `enabled`, the first switch to "on" stays silent on iOS.

## How to apply
Keep `unlock()` independent of `enabled`, and call it in the click handler of each control that can lead to a sound.

## Evidence
`lib/sfx.ts` `unlock()` with the silent buffer, called from `CallerPage`, `DrawMachine` and `startDraw`.
