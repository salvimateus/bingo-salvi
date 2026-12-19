<p align="center">
  <img src="docs/logo.svg" width="112" height="112" alt="Bingo de Natal logo: a red Christmas ornament with a bell and the word BINGO">
</p>

<h1 align="center">Bingo de Natal</h1>

<p align="center"><strong>A Christmas bingo for the family party: a card on each phone, and a physics bingo cage that you launch with a slingshot.</strong></p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19.3-149eca?logo=react&logoColor=white">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6.0-3178c6?logo=typescript&logoColor=white">
  <img alt="matter.js" src="https://img.shields.io/badge/physics-matter.js%200.20-4b5562">
  <img alt="Static export" src="https://img.shields.io/badge/output-static%20export-8E1B22">
  <img alt="Vercel" src="https://img.shields.io/badge/hosted%20on-Vercel-000000?logo=vercel&logoColor=white">
</p>

<p align="center">
  <a href="https://bingo-salvi.vercel.app"><strong>Player card</strong></a>
  &nbsp;·&nbsp;
  <a href="https://bingo-salvi.vercel.app/sortear/"><strong>Caller (cage)</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/player-card-light.png" width="250" alt="The player card in light mode: the card code 78D9J, the B I N G O columns and a bell on the free center cell">
  &nbsp;
  <img src="docs/screenshots/caller-aim.png" width="250" alt="The caller page while the slingshot is pulled: the bands, the dotted path, the spin arrow and the label Força 97%">
  &nbsp;
  <img src="docs/screenshots/player-line-dark.png" width="250" alt="The player card in dark mode with the middle row complete and the banner Linha completa! Grite BINGO!">
</p>

> The interface is in Brazilian Portuguese. There is no server, no database, no account and no realtime link. Each phone keeps its own state in the browser.

## Contents

- [Features](#features)
- [How to play at a party](#how-to-play-at-a-party)
- [Gallery](#gallery)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Run locally](#run-locally)
- [Deploy](#deploy)
- [Project structure](#project-structure)

## Features

### Player card (`/`)

- Each phone gets a card from a 5-character code, for example `78D9J`. The code alphabet has no `I`, `L`, `O`, `0` or `1`, so nobody confuses two characters.
- The same code always gives the same card, on every device. The caller uses the code to check a claim.
- Tap a number to mark it. The marks stay in the browser after a reload.
- A banner tells you when a row, a column or a diagonal is complete ("Linha completa! Grite BINGO!") and when the full card is complete.
- A complete line glows gold, with confetti and a short vibration.
- "Nova cartela" gives a new card, and "Limpar marcações" keeps the card and clears the marks for a new round. Both ask for a confirmation first.

### Caller (`/sortear/`)

- A 2D bingo cage made with matter.js holds the 75 balls. The physics decides which ball comes out; there is no pre-chosen number.
- Launch the cage with a slingshot: press anywhere on the cage, pull and release. The pull length sets the force, and the side of the pull sets the direction of the spin. A preview arrow shows the direction and the force before you release.
- The "Sortear" button launches the cage with a random force, for a fast game.
- Fins and air jets mix the balls while the cage turns.
- The ball comes out by itself. The gate opens near the end of the spin, after a hidden random delay, and the cage keeps turning. Thus the caller cannot aim a chosen ball at the gate.
- The drawn ball flies to a big display ("G 55"), then goes into the list of the last 5 balls and the 75-number board.
- "Desfazer último" returns the last ball to the cage, and "Novo jogo" starts again. Both ask for a confirmation.
- "Conferir cartela" shows the card of any code against the drawn balls, with the verdict: the complete lines, or how many numbers are missing.
- The screen stays on during the game (Screen Wake Lock, where the browser supports it).

### Christmas mood

- Procedural snowfall, a string of blinking lights and a snow bank at the bottom of the page.
- Confetti for a line and a bigger burst for a full card.
- Sounds made in the browser with the Web Audio API: the slingshot snap, the ticks, the ball impacts and the draw. The sound is off by default and has a toggle on the caller page.
- Light and dark themes that follow the system setting. The dark theme is good for a room with the lights off.
- The free center cell shows a Christmas bell.

### Accessibility

- Text and background pairs aim at WCAG AAA contrast.
- The slingshot has a keyboard mode: focus the knob, use the arrow keys to set the direction and the force, push Enter to launch and Esc to cancel.
- With "reduce motion", the spin is shorter, and the snow, the confetti and the stamp animations stop or calm down.
- Live regions announce the drawn ball, the countdown and the state of the game to screen readers.

## How to play at a party

**Players**

1. Open [bingo-salvi.vercel.app](https://bingo-salvi.vercel.app) on your phone. You get a card with a code at the top.
2. Tap each number that the caller announces.
3. When the banner shows "Grite BINGO!", shout BINGO and tell the caller your code.

**Caller**

1. Open [bingo-salvi.vercel.app/sortear/](https://bingo-salvi.vercel.app/sortear/) on a phone, a laptop or a TV.
2. Turn the sound on if you want it.
3. Press the cage, pull the slingshot and release, or tap "Sortear".
4. Wait for the ball to come out. Announce it ("B 7"), and launch again.
5. When somebody shouts BINGO, tap "Conferir cartela" and type the code of that player. The dialog shows the card with the drawn numbers and says if the line is real.
6. Tap "Novo jogo" for the next round. The players tap "Limpar marcações" to keep their card, or "Nova cartela" to get a new one.

## Gallery

| | |
|---|---|
| <img src="docs/screenshots/caller-spin.png" width="320" alt="The cage during the spin: the balls spread over the cage and the countdown pill shows 3"> | <img src="docs/screenshots/caller-drawn.png" width="320" alt="The ball G 55 in the big display and the last five balls G 55, N 33, I 26, I 29 and I 24"> |
| **The launch.** The balls fly over the cage while the countdown runs. | **The draw.** The ball lands in the big display and in the list of the last balls. |
| <img src="docs/screenshots/card-check-bingo.png" width="320" alt="The Conferir cartela dialog for the code TPFRY with the verdict BINGO! Linha completa: Diagonal principal"> | <img src="docs/screenshots/card-check.png" width="320" alt="The Conferir cartela dialog for the code 78D9J with the verdict Faltam 3 números para completar uma linha"> |
| **A real BINGO.** Type the code of the player, and the caller sees the complete diagonal. | **A false alarm.** The same check says how many numbers are missing. |
| <img src="docs/screenshots/caller-board.png" width="320" alt="The full caller page after 17 draws, with the 75-number board, the undo, new game and card check buttons"> | <img src="docs/screenshots/player-line-dark.png" width="320" alt="The player card in dark mode with a complete row"> |
| **The board.** All 75 numbers by column, with the drawn ones in color. | **Dark room mode.** The dark theme follows the system setting. |

<p align="center">
  <img src="docs/screenshots/desktop-caller.png" width="800" alt="The caller page on a 1280 by 800 laptop screen in dark mode, with the cage, the last ball O 62 and the last five balls">
</p>
<p align="center"><strong>The caller on a laptop or a TV.</strong> Open the caller page on a large screen so that the whole room sees the cage.</p>

## How it works

### The card is a function of its code

The player phone and the caller never talk to each other. They agree on the card because both run the same pure function on the code:

1. Normalize the code (upper case, no spaces or dashes) and validate it against the 31-character alphabet.
2. Hash the salt `bingo-natal/v1/` plus the code with 32-bit FNV-1a and a murmur3 `fmix32` finalizer.
3. Seed a `mulberry32` generator with the hash.
4. For each column B, I, N, G, O in that order, run a partial Fisher-Yates shuffle over its 15 numbers (1 to 15, 16 to 30, and so on) and keep the first 5, or 4 for the N column. Sort each column in ascending order.
5. The center cell is the free cell.

This algorithm is a frozen contract: a change to the salt, the hash, the generator or the shuffle order maps every saved code to a different card in the middle of a game. A golden snapshot test in `lib/bingo.test.ts` guards it. New codes and the cage use `crypto.getRandomValues`, with rejection sampling and no modulo bias.

### The cage is a physics simulation

- matter.js runs at a fixed step of 120 Hz, with interpolation for the render and at most 4 steps for each frame.
- The ring is 24 kinematic static segments plus 6 fins that the code turns each step. The gate is one segment at the bottom of the world: the ring segment that passes over it leaves the world while the gate is open.
- The slingshot gives the cage an initial angular speed between 2.6 and 3.2 rad/s that decays to a stop in 3 seconds (1 second with reduced motion).
- Gravity was raised from 1.6 to 2.4, and the maximum spin is capped at 3.2 rad/s, so that ω²R stays below g (about 0.72 g). Thus the balls fall back off the wall during the spin instead of sticking to it. Sparse air jets with a wide spread break the order of the pile.
- The ball that goes past the gate mouth is the drawn ball, and the gate closes in the same step. If no ball exits after 4 seconds, kicks push the balls near the gate, and they grow every 2 seconds until one ball exits.
- The page saves the draw at the moment that the ball exits, so a reload cannot change it. The display shows the ball only when its flight ends.
- The animation loop sleeps when the cage and the balls are at rest, so an idle caller page uses no CPU.

### The anti-cheat release

An early version had a "release the ball" button. A caller could turn the cage until a chosen ball sat at the gate, and then push the button. Now the caller never chooses the release moment:

- The gate opens at 75% of the spin plus a hidden random delay of up to 0.4 seconds, from `crypto.getRandomValues`.
- The cage still turns and the air jets stay on while the gate is open.
- There is no pause and no visible exact release time.

```mermaid
flowchart LR
    A[Pull the slingshot<br/>or tap Sortear] --> B[Cage spins<br/>3 s, decays to a stop]
    B --> C{75% of the spin<br/>+ hidden random delay}
    C --> D[Gate opens<br/>cage still turns, air jets on]
    D --> E[A ball goes past<br/>the gate mouth]
    E --> F[Draw saved<br/>in localStorage]
    F --> G[Ball flies to the display,<br/>last 5 and the board]
```

### State lives in the browser

| Key | Page | Content |
|---|---|---|
| `bingo-natal:player:v1` | Player | The card code and the marked cells |
| `bingo-natal:caller:v1` | Caller | The ordered list of drawn balls |
| `bingo-natal:prefs:v1` | Caller | The sound toggle |

The schema version is part of the key, so a breaking change uses a new key. The pages are prerendered and read the stores after hydration, so there is no hydration mismatch. If the browser refuses to save, the page shows a warning and keeps the game in memory.

## Tech stack

| Package | Version |
|---|---|
| Next.js (App Router, static export) | 16.5.2 |
| React and React DOM | 19.3.1 |
| matter-js | 0.20.0 |
| TypeScript | 6.0.3 |
| Vitest | 5.1.2 |
| ESLint and eslint-config-next | 9.39.5 and 16.5.0 |
| Node.js | 24.x |
| pnpm | 10.32.1 |

The UI uses CSS Modules and global CSS layers, with no CSS framework. The fonts are Fredoka and Mountains of Christmas, self-hosted by `next/font`.

**Supply chain.** `pnpm-workspace.yaml` sets `minimumReleaseAge: 20160` (14 days), so pnpm installs no version that is newer than two weeks. The one exception is Next.js 16.5.2, which fixes two security advisories (GHSA-ccxq-p9j9-rxm5 and GHSA-v7pf-f7p7-pj9g) of the versions 16.0.0 to 16.5.1.

## Run locally

```bash
pnpm install
pnpm dev        # http://localhost:3000 (player) and http://localhost:3000/sortear/ (caller)
pnpm test       # Vitest: card contract, win check, draw state, headless cage physics
pnpm lint
pnpm typecheck
pnpm build      # static export in out/
```

To test a full game fast, open `/sortear/?debug=1`. A small overlay shows the frame rate and the phase of the machine, and the browser console gets a helper:

```js
await __bingo.drawMany(75) // draws 75 balls with short spins and returns the drawn numbers
```

## Deploy

The app is a static site. `next.config.ts` sets `output: 'export'`, `trailingSlash: true` and unoptimized images, so `pnpm build` writes plain HTML, CSS and JS to `out/`. The live version runs on Vercel, with the headers `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer` from `vercel.json`. Any static host can serve the `out/` folder.

## Project structure

```text
app/
  page.tsx            player card route (/)
  sortear/page.tsx    caller route (/sortear/)
  layout.tsx          fonts, theme, snow and the snow bank
  globals.css         design tokens and global layers
components/
  bingo/              BingoGrid: one 5x5 card view for the player and the card check
  player/             PlayerCard, CardCode, WinBanner
  caller/             CallerPage, DrawMachine (cage and slingshot), BallDisplay,
                      RecentBalls, DrawBoard, CardChecker, DebugHud
  ui/                 ConfirmDialog, Snowfall, ChristmasLights, SnowBank, BellIcon, confetti
lib/
  bingo.ts            codes, card generation, win check
  random.ts           crypto randomness, hashSeed and mulberry32
  draw-state.ts       ordered list of drawn balls
  player-state.ts     card code and marks
  persisted-store.ts  localStorage store that is safe for hydration
  stores.ts           the three stores and their keys
  sfx.ts              Web Audio sound effects
  physics/
    cage-sim.ts       matter.js cage world, gate and exit
    crank.ts          slingshot launch and spin decay
    loop.ts           fixed-step loop that sleeps at rest
    renderer.ts       canvas renderer of the ring and the balls
    tune.ts           all physics constants
hooks/
  use-persisted-store.ts, use-prefers-reduced-motion.ts, use-wake-lock.ts
```
