---
id: snow-sits-at-z-index-1-so-the-page-background-must-stay-on
title: Snow sits at z-index -1, so the page background must stay on html
type: gotcha
status: active
confidence: observed
anchors:
  - ref: file:components/ui/Snowfall.tsx
    hash: 6f74c1e8
  - ref: file:app/globals.css
    hash: ebaf3fc7
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The snow canvas and the snow drift are fixed decoration behind all content.

## Finding
The snow canvas and the drift use `z-index: -1`, and the page background is on `html`. An opaque background on `body` or on a full-page wrapper hides the snow.

## How to apply
Put page or section backgrounds on `html` or on bounded panels, never as an opaque full-page `body` background.

## Evidence
`components/ui/Snowfall.module.css`, `components/ui/SnowBank.module.css` and the `html` background in `app/globals.css`.
