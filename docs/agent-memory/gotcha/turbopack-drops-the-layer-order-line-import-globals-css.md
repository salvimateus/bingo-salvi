---
id: turbopack-drops-the-layer-order-line-import-globals-css
title: Turbopack drops the @layer order line; import globals.css first
type: gotcha
status: active
confidence: observed
anchors:
  - ref: file:app/layout.tsx
    hash: 7d2c553e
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
`app/globals.css` declares `@layer reset, base, components, utilities;` and the CSS modules wrap their rules in `@layer components`.

## Finding
Keep `import './globals.css'` as the first import of `app/layout.tsx`. Turbopack removes the layer order line, so the order comes from the first appearance of each layer in the bundle; a CSS module imported before it ranks `components` below `reset` and `base`.

## How to apply
Add new imports to the root layout after `globals.css`. When a component style loses to the reset, check the import order first.

## Evidence
The first layout put component imports first and the module rules lost to the reset; moving `globals.css` to the top fixed it.
