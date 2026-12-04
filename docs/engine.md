# Engine

Everything runs in the page. There is no engine binary, no WASM module and no
network call: the search, the evaluation and the move generator are plain
JavaScript in `js/engine.js`, which the page only touches through the object it
exposes.

<p align="center">
  <img src="assets/engine-flow.svg" width="760" alt="Board position, search, best move, arrows, then back to the board">
</p>

## Board

The position is stored on a 0x88 board with an incremental Zobrist hash, an
incremental material/PST/phase score and pawn bitboards used by the evaluation.
Move generation is legal-only at the root; inside the search a move is made and
undone on the same arrays, so no allocation happens per node.

The same object is what the page uses to talk to the engine. `setFen` loads a
position, `uciList` returns the legal moves for the side to move, `applyUci`
plays one of them and `fen` reads the position back. That is why the board can
never show a move the engine would not accept.

## Search

- Iterative deepening with aspiration windows.
- Principal variation search, null window for every move after the first.
- Transposition table of 2^19 entries (524,288), depth-preferred with a
  generation counter.
- Late move reductions with a logarithmic table, re-searched when the reduced
  score beats alpha.
- Null move pruning, reverse futility pruning, razoring and futility pruning in
  the shallow plies.
- Move ordering: hash move, winning captures by SEE, killers, counter moves,
  history, then the rest.

## Quiescence

Captures and checks only, ordered by SEE, with delta pruning. The chain is
capped at 24 plies and a check adds one ply of depth only within the first 16
plies of the local tree. Without those two limits a sparse endgame could search
a checking sequence forever: K+Q vs K used to reach ply 120 at nominal depth 2
and never finish a move.

## Evaluation

PeSTO piece-square tables, then mobility, king safety, passed and doubled pawns,
bishop pair, rook on an open or half-open file and rook on the seventh. Pawn
structure masks are cached per position instead of recomputed per leaf.

## Time

A move gets a budget derived from the think time, and the search spends it: the
main loop stops at the deadline instead of stopping early when the move "looks
stable", which used to throw away up to a third of every move. The clock is
checked every 1024 nodes, so a position cannot overrun the budget.

A second, shallower pass produces exact scores for the top four moves, capped at
`max(3, min(bestDepth - 3, 5))` and at the same deadline. The alternative arrow
comes from those exact scores; the bounds from the main search are not
comparable and used to pick a wrong second move.

## Strength

| Think time | Typical depth |
| --- | --- |
| 0.7 s | d9–d10 |
| 1.5 s | d10–d11 |
| 3 s | d12–d13 |
| 6 s | d14–d15 |
| 12 s | d15+ |

Measured over 14 test positions at 2.5 s the average was around d12. Depth drops
in a background tab: browsers throttle the timers and the search stops early.

There is no endgame tablebase and no opening book. Endgames are searched, and
the transposition table is small enough that long games do not slow down.
