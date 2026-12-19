---
id: slingshot-overlay-must-match-the-renderer-fit-and-stay
title: Slingshot overlay must match the renderer fit and stay outside the clip
type: gotcha
status: active
confidence: observed
anchors:
  - ref: sym:components/caller/DrawMachine.tsx#DrawMachine
    hash: 01bb401d
  - ref: sym:lib/physics/renderer.ts#createCageRenderer
    hash: "85821618"
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The slingshot is an SVG overlay over the cage canvases, and the pulled knob can go past the stage edge.

## Finding
The overlay uses the world box as `viewBox` with `preserveAspectRatio="xMidYMid meet"`; it lines up with the canvas only because `createCageRenderer` uses the same centered min-scale fit. The slingshot SVG must stay outside the clipped `.stage` (which keeps `overflow: hidden` and `contain: paint` for the canvas and the shake), and the knob button stays in an `overflow: clip` layer, because a translated DOM box adds horizontal page scroll while SVG ink overflow does not.

## How to apply
Change the renderer fit and the overlay `viewBox` together. Keep the layer structure of `DrawMachine` (root, clipped stage, sibling SVG, knob layer).

## Evidence
`DrawMachine.tsx` overlay and `DrawMachine.module.css` layers; `scrollWidth` equals the viewport width at 320px and 360px during full pulls.
