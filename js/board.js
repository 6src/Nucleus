/**
 * The controller. It owns the position as a FEN string, turns clicks into
 * moves, runs the search one depth at a time and tells the view, the arrows and
 * the panel what to show.
 *
 * The rules are never reimplemented here: legality and the move application
 * come from the engine, so the board cannot show a position the engine would
 * not search.
 */
(function () {
    'use strict';

    const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const GLYPH = { q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E' };

    const rules = NucleusEngine();    // legality, move application, results
    const search = NucleusEngine();   // the timed search

    const boardEl = document.getElementById('board');
    const arrowsEl = document.getElementById('arrows');
    const wrapEl = document.querySelector('.board-wrap');
    const thinkSel = document.getElementById('think');
    const sideSel = document.getElementById('side');
    const showArrows = document.getElementById('showArrows');

    let fen = START;
    let flipped = false;
    let selected = null;
    let lastMove = null;
    let history = [];
    let token = 0;

    const sideToMove = () => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

    function legalMoves() {
        rules.setFen(fen);
        return rules.uciList();
    }

    function draw() {
        const moves = selected ? legalMoves().filter(u => u.slice(0, 2) === selected) : [];
        NucleusView.render({
            fen,
            flipped,
            selected,
            lastMove,
            turn: sideToMove(),
            targets: moves.map(u => u.slice(2, 4)),
        });
    }

    // --- result -----------------------------------------------------------

    function result() {
        rules.setFen(fen);
        const r = rules.gameResult();
        if (!r) return null;
        if (r === '1-0') return 'Checkmate, white wins';
        if (r === '0-1') return 'Checkmate, black wins';
        return 'Draw';
    }

    // --- play -------------------------------------------------------------

    function play(uci) {
        history.push(fen);
        rules.setFen(fen);
        if (!rules.applyUci(uci)) return false;
        fen = rules.fen();
        lastMove = uci;
        selected = null;
        draw();
        NucleusArrows.clear(arrowsEl);
        analyse();
        return true;
    }

    function askPromotion(base) {
        const box = document.createElement('div');
        box.className = 'promo';
        box.style.cssText = 'position:absolute;inset:0;z-index:9;display:flex;align-items:center;' +
            'justify-content:center;gap:8px;background:rgba(11,14,21,.72)';
        Object.keys(GLYPH).forEach(p => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = GLYPH[p];
            button.style.cssText = 'flex:0 0 auto;width:54px;height:54px;font-size:34px;line-height:1;' +
                'font-family:"Segoe UI Symbol","DejaVu Sans",serif';
            button.addEventListener('click', () => { box.remove(); play(base + p); });
            box.appendChild(button);
        });
        wrapEl.appendChild(box);
    }

    function onSquare(sq) {
        if (!sq) return;
        if (selected) {
            const base = selected + sq;
            const moves = legalMoves();
            if (moves.includes(base)) { play(base); return; }
            if (['q', 'r', 'b', 'n'].some(p => moves.includes(base + p))) { askPromotion(base); return; }
        }
        const piece = NucleusView.parseFen(fen)[sq];
        if (piece && (piece === piece.toUpperCase() ? 'w' : 'b') === sideToMove()) {
            selected = selected === sq ? null : sq;
        } else {
            selected = null;
        }
        draw();
    }

    // --- search -----------------------------------------------------------

    function tick() {
        return new Promise(resolve => setTimeout(resolve, 0));
    }

    async function analyse() {
        const my = ++token;
        const over = result();
        if (over) { NucleusPanel.status(over); return; }

        search.beginSearch(fen, Number(thinkSel.value) || 3000, true);
        NucleusPanel.status('Searching…');

        let step;
        let guard = 0;
        do {
            step = search.iterate(true);
            if (step.info) NucleusPanel.progress(step.info);
            if (step.done || ++guard > 400) break;
            await tick();
        } while (my === token);

        if (my !== token) return;
        const res = search.collect();
        if (!res || !res.uci) return;

        NucleusPanel.result(res);
        if (showArrows.checked) NucleusArrows.draw(arrowsEl, res.uci, res.goodUci, flipped);

        const line = res.goodUci ? `${sideToMove() === 'w' ? 'White' : 'Black'} to move · alternative in amber`
            : `${sideToMove() === 'w' ? 'White' : 'Black'} to move`;
        NucleusPanel.status(line);

        const plays = sideSel.value;
        const mine = sideToMove() === 'w' ? 'white' : 'black';
        if (plays !== 'off' && (plays === 'both' || plays === mine)) {
            const before = token;
            setTimeout(() => { if (token === before) play(res.uci); }, 320);
        }
    }

    // --- controls ---------------------------------------------------------

    function reset() {
        token++;
        fen = START;
        selected = null;
        lastMove = null;
        history = [];
        draw();
        NucleusArrows.clear(arrowsEl);
        NucleusPanel.clear();
        NucleusPanel.status('White to move');
        analyse();
    }

    function undo() {
        token++;
        if (!history.length) return;
        fen = history.pop();
        const plays = sideSel.value;
        const mine = sideToMove() === 'w' ? 'white' : 'black';
        if (plays !== 'off' && (plays === 'both' || plays === mine) && history.length) fen = history.pop();
        lastMove = null;
        selected = null;
        draw();
        NucleusArrows.clear(arrowsEl);
        analyse();
    }

    thinkSel.addEventListener('change', () => { token++; analyse(); });
    sideSel.addEventListener('change', () => { token++; analyse(); });
    showArrows.addEventListener('change', () => { if (showArrows.checked) analyse(); else NucleusArrows.clear(arrowsEl); });
    document.getElementById('flip').addEventListener('click', () => { flipped = !flipped; draw(); });
    document.getElementById('newGame').addEventListener('click', reset);
    document.getElementById('undo').addEventListener('click', undo);

    NucleusView.build(boardEl, onSquare);
    draw();
    analyse();
})();
