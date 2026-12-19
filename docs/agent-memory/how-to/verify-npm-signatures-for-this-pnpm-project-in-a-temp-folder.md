---
id: verify-npm-signatures-for-this-pnpm-project-in-a-temp-folder
title: Verify npm signatures for this pnpm project in a temp folder
type: how-to
status: active
confidence: verified
anchors:
  - ref: file:package.json
    hash: 6deab145
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

## Context
The owner asks for a signature check after each install. pnpm 10 has no `audit signatures`.

## Finding
`npm audit signatures` needs installed packages: with only a lockfile it says "found no dependencies to audit".

## How to apply
1. Copy `package.json` to a new temp folder.
2. Run `npm install --package-lock-only --ignore-scripts` there.
3. Run `npm ci --ignore-scripts` there.
4. Run `npm audit signatures` there.
The npm tree ignores the pnpm age rule, so it is close to the pnpm tree but not identical.

## Evidence
The scaffold check: 375 packages with verified registry signatures and 101 with attestations.
