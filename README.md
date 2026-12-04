<div align="center">

  <img src="docs/assets/logo.png" width="132" alt="Nucleus logo">

  <h3>Nucleus</h3>

  A chess engine in plain JavaScript, with its own board.
  <br>
  <strong><a href="docs/getting_started.md">Explore the docs »</a></strong>
  <br>
  <br>
  <a href="https://6src.github.io/Nucleus/">Live demo</a>
  ·
  <a href="docs/getting_started.md">Running it</a>
  ·
  <a href="docs/engine.md">Engine</a>
  ·
  <a href="docs/board.md">Board</a>
  ·
  <a href="#terms-of-use">Terms of use</a>
  <br>
  <br>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache_2.0-success?style=for-the-badge" alt="License"></a>
  <img src="https://img.shields.io/badge/version-0.1-4d9dff?style=for-the-badge" alt="Version 0.1">
  <img src="https://img.shields.io/badge/javascript-vanilla-f7df1e?style=for-the-badge" alt="Vanilla JavaScript">
  <img src="https://img.shields.io/badge/engine-native_alpha--beta-3ff0a8?style=for-the-badge" alt="Native engine">

</div>

## Overview

Nucleus is a **chess engine written from scratch in plain JavaScript**, with a
**board of its own** to play it on. Everything is in this folder: the move
generator, the search, the evaluation, the board drawing and the small
interface around it. There is no binary to compile, no WASM module, no external
engine and no network call.

The board page is a plain 8x8 grid you click on. You play one side, the engine
answers, and its analysis is drawn on the board: the best move in green, the
running alternative in amber, next to the evaluation, the depth and the node
count. Everything on screen is computed by the engine in the page.

The search is a normal alpha-beta with a hand-written evaluation, so the think
time is what decides the strength. There is no opening book and no endgame
tablebase.

<p align="center">
  <img src="docs/assets/demo.gif" width="900" alt="Eighteen positions from the board, each with the best move in green and the alternative in amber">
</p>

## Engine

* **Search.** Iterative deepening with principal variation search and aspiration
  windows, a transposition table of 524,288 entries, late move reductions, null
  move pruning, reverse futility pruning and razoring.

* **Quiescence.** Captures and checks ordered by static exchange evaluation,
  delta pruning and a capped chain. The cap is what keeps K+Q vs K from
  searching to ply 120 at depth 2.

* **Evaluation.** PeSTO piece-square tables plus mobility, king safety, passed
  and doubled pawns, the bishop pair, rook on an open or half-open file and rook
  on the seventh rank. Pawn structure masks are cached per position.

* **Time management.** Every move gets a budget and the search spends it, with
  the deadline checked every 1024 nodes. A second, shallower pass produces exact
  scores for the top four moves.

* **Board.** The position lives on a 0x88 board with an incremental Zobrist
  hash, and the page drives that same object: it asks it for the legal moves,
  applies the move you clicked and reads the position back as a FEN string.

<p align="center">
  <img src="docs/assets/engine-flow.svg" width="860" alt="Board position, search, best move, arrows, then back to the board">
</p>

## Files

```
index.html          the page: markup, panel and the script tags
css/style.css       the whole stylesheet
js/engine.js        move generation, alpha-beta search, evaluation
js/board.js         controller: position, clicks, search loop, controls
js/view.js          the 64 squares, the pieces, the highlights
js/arrows.js        the two SVG arrows
js/panel.js         evaluation bar, counters, status line
docs/               getting started, engine, board
docs/assets/        logo, positions montage, pipeline diagram
LICENSE             Apache License 2.0
NOTICE              copyright and independence statement
```

Every script is a plain `<script>` tag and each one exposes a single object
(`NucleusEngine`, `NucleusView`, `NucleusArrows`, `NucleusPanel`), so there is no
bundler and no module loader in the way: the engine does not know the page
exists, and the page only sees the four calls the engine exposes.

## Running it

The board is hosted by GitHub Pages: [**6src.github.io/Nucleus**](https://6src.github.io/Nucleus/).
Nothing to install there, the page is the project.

To run it from the folder there is nothing to install and nothing to build either.

1. Download or clone the repository.

2. Open [`index.html`](index.html) in a browser. Double-clicking the file works:
   every script is loaded from the folder, so `file://` is enough.

3. Click a piece and then a highlighted square. The engine answers with black.

If you prefer a local server, `python -m http.server` in the folder and open
`http://localhost:8000` does the same thing.

## Using the board

| Control | What it does |
| --- | --- |
| Click a piece | Shows a dot on every legal destination |
| Show move arrows | Green for the best move, amber for the alternative |
| Think time | 0.7 s, 1.5 s, 3 s, 6 s or 12 s of search |
| Engine Elo | 1000 to 2400+: caps the depth and the moves it may choose from |
| Engine plays | Black, white, both sides or off |
| Undo | Takes back your move and the engine's reply |
| Flip | Turns the board around |
| New game | Back to the starting position |

A pawn reaching the last rank opens four buttons over the board for the
promotion piece. There is no move list: the page keeps the position, not the
game.

## Strength

| Think time | Typical depth |
| --- | --- |
| 0.7 s | d9–d10 |
| 1.5 s | d10–d11 |
| 3 s | d12–d13 |
| 6 s | d14–d15 |
| 12 s | d15+ |

Over 14 test positions at 2.5 s the average was around d12. In a background tab
the browser throttles the timers and the search stops early, which is a lot
weaker.

The panel shows an **estimated Elo** next to the depth: 1000 at depth 4 plus 95
for every extra ply, clamped to 800–2900. It is a rule of thumb read off the
depth reached, not a measured rating: the engine has never been through a
rating list.

**Engine Elo** is the other direction: a way to make the engine play weaker.
`2400+` is the full search and always the best move; below that the search
stops at a fixed depth and the move is drawn from the top few lines (or from
every legal move at 1000). The numbers are rungs on a ladder, not calibrated
ratings.

## Documentation

| Guide | Contents |
| --- | --- |
| [Getting started](docs/getting_started.md) | Requirements, running the page, controls, troubleshooting |
| [Engine](docs/engine.md) | Board, search, quiescence, evaluation, time budget, depth |
| [Board](docs/board.md) | How the page draws the board, the arrows and the search loop |

## Terms of use

Nucleus is free and distributed under the [**Apache License 2.0**](LICENSE).
Essentially, this means you are free to do almost exactly what you want with the
project: use it, modify it, redistribute it, or use it as the starting point for
something of your own.

The only real limitation is that whenever you distribute Nucleus in some way,
you must include the license and the [NOTICE](NOTICE) file, and state the
changes if you modified the source.

Nucleus is an independent project built for its own board. It is not a tool for
any online chess service, and it ships no code, images or data from one.

## Acknowledgements

The evaluation uses the PeSTO piece-square tables by Ronald Friederich. The
search techniques are the standard ones described in the
[chess programming wiki](https://www.chessprogramming.org).

---

## ⛔ NOT FOR ONLINE OR RATED PLAY

> [!CAUTION]
> **Nucleus must never be used in a real game against a person.** Not in rated
> games, not in tournaments, not on any account, for any reason.
>
> - It is a **research project**: it plays on the board in this repository,
>   offline, against itself or against you.
> - Using an engine to play rated games for you is **cheating**. It ruins the
>   game for the people playing fair, and it breaks the rules of every online
>   chess service.
> - **I do not support it, I condemn it, and I take no responsibility** for
>   anyone who tries.
>
> This repository contains no hook into any website, no tooling to read someone
> else's game and no way to play an account. It is a page with a board, and it
> will stay that way.
>
> **If I find out that Nucleus is being used to cheat, the project goes private
> for good.**

### Do not contact me for:

- **paying me** for accounts, boosting, ratings or anything else;
- **connecting it to a site** or an account, or making it read a game it is not
  playing;
- **tools that play on someone's behalf** in a real match.

**Messages like these will be blocked and reported.**
