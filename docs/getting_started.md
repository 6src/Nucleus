# Getting started

## Requirements

- A browser. Chrome, Edge, Firefox or Safari, recent enough for CSS grid and
  `-webkit-text-stroke`, which is what draws the outlines on the pieces.
- Nothing else. No Node, no package manager, no build step, no engine binary.

## Running it

Open [`index.html`](../index.html) in the browser, by double-clicking the file or
by serving the folder:

```sh
python -m http.server
```

then open `http://localhost:8000`. Both work: the page loads `css/style.css` and
the four scripts in `js/` with plain tags and makes no other request.

## First run

The board starts from the initial position with white to move. The engine
searches for three seconds and draws its answer: the best move in green, the
second best in amber. The panel on the right shows the evaluation, both moves,
the depth, the nodes and the speed.

Defaults are think time 3 s, engine plays black, arrows on.

## Playing

Click a piece of the side to move: every legal destination gets a dot, and a
capture gets a ring around the piece. Click one of them to play the move. If the
move promotes a pawn, four buttons appear over the board and you pick the piece.

The engine answers after its own search. Set `Engine plays` to `Both sides` to
watch it play itself, or to `Off` to only get the arrows.

`Undo` takes back the last move and the engine reply, `Flip` turns the board,
`New game` returns to the start.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Blank board | The page opened without `js/` and `css/` next to it. Keep the folders together. |
| No arrows | `Show move arrows` is off, or the position is over. |
| Pieces look like boxes | The font family falls back to a face without the chess glyphs. Windows and macOS both ship one; on Linux install DejaVu Sans. |
| Slow clicks | Long think times block the page for a few milliseconds per depth. Lower the think time. |
| The engine never moves | `Engine plays` is `Off` or set to the other colour. |
