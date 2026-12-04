/**
 * The two arrows on the board. In board coordinates (0 0 8 8), so they follow
 * the pieces when the board is flipped: green for the best move, amber for the
 * alternative, drawn under nothing and over everything.
 */
window.NucleusArrows = (function () {
    'use strict';

    const FILES = 'abcdefgh';
    const MINT = '#3ff0a8';
    const AMBER = '#ffb020';
    const NS = 'http://www.w3.org/2000/svg';

    function centre(sq, flipped) {
        const f = FILES.indexOf(sq[0]);
        const r = Number(sq[1]);
        const col = flipped ? 7 - f : f;
        const row = flipped ? r - 1 : 8 - r;
        return [col + 0.5, row + 0.5];
    }

    function clear(svg) {
        while (svg.firstChild) svg.removeChild(svg.firstChild);
    }

    // One arrow: a line stopped short of the head, and a triangle on the end.
    function arrow(svg, from, to, colour, width, flipped) {
        const [x1, y1] = centre(from, flipped);
        const [x2, y2] = centre(to, flipped);
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const head = width * 2.2;
        const bx = x2 - Math.cos(angle) * head * 0.82;
        const by = y2 - Math.sin(angle) * head * 0.82;
        const nx = -Math.sin(angle) * head;
        const ny = Math.cos(angle) * head;

        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', x1);
        line.setAttribute('y1', y1);
        line.setAttribute('x2', bx);
        line.setAttribute('y2', by);
        line.setAttribute('stroke', colour);
        line.setAttribute('stroke-width', width);
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('opacity', '0.9');

        const tip = document.createElementNS(NS, 'polygon');
        tip.setAttribute('points', [
            `${x2 + Math.cos(angle) * head * 0.45},${y2 + Math.sin(angle) * head * 0.45}`,
            `${bx + nx},${by + ny}`,
            `${bx - nx},${by - ny}`,
        ].join(' '));
        tip.setAttribute('fill', colour);
        tip.setAttribute('opacity', '0.9');

        svg.appendChild(line);
        svg.appendChild(tip);
    }

    function draw(svg, best, alt, flipped) {
        clear(svg);
        if (!best) return;
        if (alt) arrow(svg, alt.slice(0, 2), alt.slice(2, 4), AMBER, 0.17, flipped);
        arrow(svg, best.slice(0, 2), best.slice(2, 4), MINT, 0.22, flipped);
    }

    return { draw, clear };
})();
