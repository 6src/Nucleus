# Board

The board is the only interface, and it is deliberately small: 64 divs, one SVG
for the arrows and a FEN string that is the whole state.

## Drawing

`index.html` holds the markup, `css/style.css` the styles. `js/view.js` builds
the 64 squares and fills them; `js/board.js` is the only file that knows the
rules and the position. Each square is a `div` with a `data-sq` attribute (`a1`
to `h8`) that changes when the board is flipped, so the click handler always
reads the square it is standing on.

Pieces are Unicode glyphs coloured per side: the solid `U+265A` to `U+265F`
range is drawn white with a dark outline or black with a light one, which keeps
them readable on both square colours without shipping a piece set.

The moves from the last ply and the square you selected share a yellow
highlight. Legal destinations get a dot, and a destination holding a piece gets
a ring instead so the piece stays visible.

## Arrows

`js/arrows.js` builds two elements: a line, shortened so the head does not sit
on top of the piece, and a triangle rotated to the direction of the move. Green
is the best move, amber the alternative. Both are in board coordinates
(`0 0 8 8`), so they follow the pieces when the board is flipped.

## The search loop

`js/board.js` keeps one engine for legality and one for the search. On every move it
calls `beginSearch(fen, budget, true)` and then `iterate()` one depth at a time,
yielding to the browser between depths with a zero-delay timeout. That is what
keeps the board clickable during a three second search: no worker, no shared
memory, one deepening step per macrotask.

`collect()` returns everything the page needs at once: the best move, the
alternative, the score in centipawns and as a string (`+0.16`, `M3`), the depth,
the nodes, the speed and the elapsed time.

The estimated Elo next to the depth is a rule of thumb, `1000 + 95` per ply
above four, clamped to 800–2900. It moves while the search deepens, so it is a
reading of the depth the engine actually reached and not a rating of the
program.

A running search is cancelled by increasing a token: the loop checks it after
every depth, so a new game or a second click never draws a stale answer.

## Strength limit

`Engine Elo` is a depth cap plus a choice width. Every level in `LEVELS` names
the depth the search stops at and how many moves the engine may pick from:
2400+ searches the whole budget and plays the best move, 1800 stops at depth 5
and draws between the two best, 1000 stops at depth 1 and picks any legal move.
The draw is weighted towards the front of the list, so the best move at that
depth is still the most likely one.

Because an early stop leaves the multi-PV pass unfinished, `collect()` may
return a single line; in that case the pool falls back to every legal move. The
arrows keep showing what the search found, which at a low level is rarely what
the engine decides to play.

## Auto play

`Engine plays` set to a colour makes the page play that side: once a search
finishes, the best move is applied 320 ms later, then the loop starts again.
`Both sides` is the same thing with no human in between, and it ends when the
game does.
