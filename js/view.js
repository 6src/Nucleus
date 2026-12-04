/**
 * The board on screen: 64 squares, the pieces, the last move and the dots on
 * the legal destinations. It draws a position and knows nothing about the
 * rules; the controller hands it the FEN string and the squares to mark.
 */
window.NucleusView = (function () {
    'use strict';

    const FILES = 'abcdefgh';
    const GLYPH = { p: '\u265F', n: '\u265E', b: '\u265D', r: '\u265C', q: '\u265B', k: '\u265A' };

    const cells = [];
    let boardEl = null;

    function parseFen(f) {
        const map = {};
        const rows = String(f).split(' ')[0].split('/');
        for (let r = 0; r < 8; r++) {
            let file = 0;
            for (const ch of rows[r]) {
                if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
                map[FILES[file] + (8 - r)] = ch;
                file++;
            }
        }
        return map;
    }

    // Display order: the square drawn at cell i, top-left first.
    function squareAt(index, flipped) {
        const col = index % 8, row = (index - col) / 8;
        const f = flipped ? 7 - col : col;
        const r = flipped ? row + 1 : 8 - row;
        return FILES[f] + r;
    }

    function build(el, onSquare) {
        boardEl = el;
        for (let i = 0; i < 64; i++) {
            const cell = document.createElement('div');
            cell.className = 'sq';
            cell.addEventListener('click', () => onSquare(cell.dataset.sq));
            boardEl.appendChild(cell);
            cells.push(cell);
        }
    }

    function render(state) {
        const position = parseFen(state.fen);
        const targets = state.targets || [];

        for (let i = 0; i < 64; i++) {
            const sq = squareAt(i, state.flipped);
            const cell = cells[i];
            const dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 0;

            cell.dataset.sq = sq;
            cell.className = 'sq ' + (dark ? 'dark' : 'light');
            cell.textContent = '';

            const piece = position[sq];
            if (piece) {
                const el = document.createElement('span');
                const white = piece === piece.toUpperCase();
                el.className = 'piece ' + (white ? 'w' : 'b');
                el.textContent = GLYPH[piece.toLowerCase()];
                cell.appendChild(el);
                if (white ? state.turn === 'w' : state.turn === 'b') cell.classList.add('pick');
            }

            if (state.lastMove &&
                (state.lastMove.slice(0, 2) === sq || state.lastMove.slice(2, 4) === sq)) {
                cell.classList.add('last');
            }
            if (state.selected === sq) cell.classList.add('sel');

            if (targets.indexOf(sq) >= 0) {
                const dot = document.createElement('span');
                dot.className = 'dot';
                cell.appendChild(dot);
                if (piece) cell.classList.add('take');
                cell.classList.add('pick');
            }
        }
    }

    return { build, render, parseFen };
})();
