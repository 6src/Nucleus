/**
 * The panel on the right: the evaluation chip with its bar, the two moves, the
 * search counters and the status line. It formats numbers and nothing else, so
 * the controller decides what is worth showing.
 */
window.NucleusPanel = (function () {
    'use strict';

    const el = id => document.getElementById(id);
    const field = {
        eval: el('evalChip'),
        best: el('best'),
        alt: el('alt'),
        depth: el('depth'),
        estElo: el('estElo'),
        nodes: el('nodes'),
        speed: el('nps'),
        time: el('time'),
        bar: el('evalWhite'),
        status: el('status'),
    };

    function grade(cp) {
        if (cp == null) return;
        const clamped = Math.max(-1000, Math.min(1000, cp));
        const width = 50 + clamped / 20;
        field.bar.style.width = Math.max(4, Math.min(96, width)) + '%';
    }

    // A rule of thumb from the depth reached, not a measured rating. The base is
    // 1000 Elo at depth 4 and every extra ply adds 95, clamped to 800-2900 so a
    // short search cannot advertise a number the engine never showed.
    function estimate(depth) {
        if (!depth) return '–';
        const elo = Math.round(1000 + 95 * (depth - 4));
        return '≈ ' + Math.max(800, Math.min(2900, elo));
    }

    // One deepening step: only the counters that move during a search.
    function progress(info) {
        field.depth.textContent = 'd' + info.depth;
        field.estElo.textContent = estimate(info.depth);
        field.nodes.textContent = info.nodes.toLocaleString('en-US');
        field.speed.textContent = Math.round(info.nps / 1000) + 'k n/s';
    }

    function result(res) {
        field.eval.textContent = res.eval || '–';
        field.best.textContent = res.uci || '–';
        field.alt.textContent = res.goodUci || '–';
        field.depth.textContent = res.depth ? 'd' + res.depth : '–';
        field.estElo.textContent = estimate(res.depth);
        field.nodes.textContent = res.nodes ? res.nodes.toLocaleString('en-US') : '–';
        field.speed.textContent = res.nps ? Math.round(res.nps / 1000) + 'k n/s' : '–';
        field.time.textContent = res.time != null ? res.time + ' ms' : '–';
        grade(res.whiteCp);
    }

    function clear() {
        field.eval.textContent = '+0.00';
        field.best.textContent = '–';
        field.alt.textContent = '–';
        field.depth.textContent = '–';
        field.estElo.textContent = '–';
        field.nodes.textContent = '–';
        field.speed.textContent = '–';
        field.time.textContent = '–';
        grade(0);
    }

    function status(text) {
        field.status.textContent = text;
    }

    return { grade, progress, result, clear, status };
})();
