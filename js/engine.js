/**
 * The engine. Move generation, the alpha-beta search and the evaluation all live
 * in one factory, so a page can create as many independent boards as it needs.
 * The board page uses one instance for legality and for applying a move, and a
 * second one for the search itself.
 *
 *   const engine = NucleusEngine();
 *   engine.beginSearch(fen, 3000, true);
 *   let step;
 *   do { step = engine.iterate(true); } while (!step.done);
 *   const best = engine.collect();
 *
 * Returns an object with:
 *   setFen(fen)                       load a position
 *   fen()                             the same position back as a FEN string
 *   legalMoves()                      encoded moves for the side to move
 *   moveToUci(move)                   'e2e4', with a promotion letter when there is one
 *   uciList()                         every legal move as a string
 *   applyUci(uci)                     play a move on the internal board
 *   beginSearch(fen, ms, wantSecond)  start a timed search
 *   iterate(wantSecond)               one deepening step, yields info
 *   collect()                         best move, alternative, score, depth, counters
 *   evaluate()                        static evaluation in centipawns
 *   gameResult()                      '1-0', '0-1', '1/2-1/2' or null
 */
(function (root) {
    'use strict';

function ENGINE_FACTORY() {
    'use strict';

    const WHITE = 8, BLACK = 16, COLOR_MASK = 24;
    const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;

    const F_NONE = 0, F_EP = 1, F_CASTLE = 2, F_DOUBLE = 4, F_PROMO = 8;

    const INF = 32000, MATE = 30000, MATE_BOUND = 29000;
    const MAX_PLY = 128, STACK = 160;

    const KN_OFF = [-33, -31, -18, -14, 14, 18, 31, 33];
    const BI_OFF = [-17, -15, 15, 17];
    const RO_OFF = [-16, -1, 1, 16];
    const KI_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];

    // Material (PeSTO)
    const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
    const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
    const SEE_VAL = [0, 100, 320, 330, 500, 900, 20000];
    const PHASE_INC = [0, 0, 1, 1, 2, 4, 0];

    const MG_PST = [null,
    [ // pawn
      0,   0,   0,   0,   0,   0,   0,   0,
     98, 134,  61,  95,  68, 126,  34, -11,
     -6,   7,  26,  31,  65,  56,  25, -20,
    -14,  13,   6,  21,  23,  12,  17, -23,
    -27,  -2,  -5,  12,  17,   6,  10, -25,
    -26,  -4,  -4, -10,   3,   3,  33, -12,
    -35,  -1, -20, -23, -15,  24,  38, -22,
      0,   0,   0,   0,   0,   0,   0,   0],
    [ // knight
    -167, -89, -34, -49,  61, -97, -15,-107,
     -73, -41,  72,  36,  23,  62,   7, -17,
     -47,  60,  37,  65,  84, 129,  73,  44,
      -9,  17,  19,  53,  37,  69,  18,  22,
     -13,   4,  16,  13,  28,  19,  21,  -8,
     -23,  -9,  12,  10,  19,  17,  25, -16,
     -29, -53, -12,  -3,  -1,  18, -14, -19,
    -105, -21, -58, -33, -17, -28, -19, -23],
    [ // bishop
     -29,   4, -82, -37, -25, -42,   7,  -8,
     -26,  16, -18, -13,  30,  59,  18, -47,
     -16,  37,  43,  40,  35,  50,  37,  -2,
      -4,   5,  19,  50,  37,  37,   7,  -2,
      -6,  13,  13,  26,  34,  12,  10,   4,
       0,  15,  15,  15,  14,  27,  18,  10,
       4,  15,  16,   0,   7,  21,  33,   1,
     -33,  -3, -14, -21, -13, -12, -39, -21],
    [ // rook
      32,  42,  32,  51,  63,   9,  31,  43,
      27,  32,  58,  62,  80,  67,  26,  44,
      -5,  19,  26,  36,  17,  45,  61,  16,
     -24, -11,   7,  26,  24,  35,  -8, -20,
     -36, -26, -12,  -1,   9,  -7,   6, -23,
     -45, -25, -16, -17,   3,   0,  -5, -33,
     -44, -16, -20,  -9,  -1,  11,  -6, -71,
     -19, -13,   1,  17,  16,   7, -37, -26],
    [ // queen
     -28,   0,  29,  12,  59,  44,  43,  45,
     -24, -39,  -5,   1, -16,  57,  28,  54,
     -13, -17,   7,   8,  29,  56,  47,  57,
     -27, -27, -16, -16,  -1,  17,  -2,   1,
      -9, -26,  -9, -10,  -2,  -4,   3,  -3,
     -14,   2, -11,  -2,  -5,   2,  14,   5,
     -35,  -8,  11,   2,   8,  15,  -3,   1,
      -1, -18,  -9,  10, -15, -25, -31, -50],
    [ // king
     -65,  23,  16, -15, -56, -34,   2,  13,
      29,  -1, -20,  -7,  -8,  -4, -38, -29,
      -9,  24,   2, -16, -20,   6,  22, -22,
     -17, -20, -12, -27, -30, -25, -14, -36,
     -49,  -1, -27, -39, -46, -44, -33, -51,
     -14, -14, -22, -46, -44, -30, -15, -27,
       1,   7,  -8, -64, -43, -16,   9,   8,
     -15,  36,  12, -54,   8, -28,  24,  14]];

    const EG_PST = [null,
    [ // pawn
      0,   0,   0,   0,   0,   0,   0,   0,
    178, 173, 158, 134, 147, 132, 165, 187,
     94, 100,  85,  67,  56,  53,  82,  84,
     32,  24,  13,   5,  -2,   4,  17,  17,
     13,   9,  -3,  -7,  -7,  -8,   3,  -1,
      4,   7,  -6,   1,   0,  -5,  -1,  -8,
     13,   8,   8,  10,  13,   0,   2,  -7,
      0,   0,   0,   0,   0,   0,   0,   0],
    [ // knight
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25,  -8, -25,  -2,  -9, -25, -24, -52,
    -24, -20,  10,   9,  -1,  -9, -19, -41,
    -17,   3,  22,  22,  22,  11,   8, -18,
    -18,  -6,  16,  25,  16,  17,   4, -18,
    -23,  -3,  -1,  15,  10,  -3, -20, -22,
    -42, -20, -10,  -5,  -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64],
    [ // bishop
    -14, -21, -11,  -8,  -7,  -9, -17, -24,
     -8,  -4,   7, -12,  -3, -13,  -4, -14,
      2,  -8,   0,  -1,  -2,   6,   0,   4,
     -3,   9,  12,   9,  14,  10,   3,   2,
     -6,   3,  13,  19,   7,  10,  -3,  -9,
    -12,  -3,   8,  10,  13,   3,  -7, -15,
    -14, -18,  -7,  -1,   4,  -9, -15, -27,
    -23,  -9, -23,  -5,  -9, -16,  -5, -17],
    [ // rook
     13,  10,  18,  15,  12,  12,   8,   5,
     11,  13,  13,  11,  -3,   3,   8,   3,
      7,   7,   7,   5,   4,  -3,  -5,  -3,
      4,   3,  13,   1,   2,   1,  -1,   2,
      3,   5,   8,   4,  -5,  -6,  -8, -11,
     -4,   0,  -5,  -1,  -7, -12,  -8, -16,
     -6,  -6,   0,   2,  -9,  -9, -11,  -3,
     -9,   2,   3,  -1,  -5, -13,   4, -20],
    [ // queen
     -9,  22,  22,  27,  27,  19,  10,  20,
    -17,  20,  32,  41,  58,  25,  30,   0,
    -20,   6,   9,  49,  47,  35,  19,   9,
      3,  22,  24,  45,  57,  40,  57,  36,
    -18,  28,  19,  47,  31,  34,  39,  23,
    -16, -27,  15,   6,   9,  17,  10,   5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43,  -5, -32, -20, -41],
    [ // king
    -74, -35, -18, -18, -11,  15,   4, -17,
    -12,  17,  14,  17,  17,  38,  23,  11,
     10,  17,  23,  15,  20,  45,  44,  13,
     -8,  22,  24,  27,  26,  33,  26,   3,
    -18,  -4,  21,  24,  27,  23,   9, -11,
    -19,  -3,  11,  21,  23,  16,   7,  -9,
    -27, -11,   4,  13,  14,   4,  -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43]];

    const PASSED_MG = [0, 4, 12, 25, 45, 75, 120, 0];
    const PASSED_EG = [0, 8, 20, 42, 75, 125, 190, 0];
    const SHELTER = [0, 22, 16, 6, -6, -14, -20, 0];

    // King-safety: attacker weight per piece type, and a ramped danger table
    const KS_W = [0, 1, 2, 2, 3, 5, 0]; // -,P,N,B,R,Q,K
    const KS_SAFETY = new Int32Array(64);
    for (let i = 0; i < 64; i++) KS_SAFETY[i] = Math.min(110, (i * i) >> 3);
    // Scratch maps reused every eval
    const kzW = new Int8Array(128), kzB = new Int8Array(128);
    const pawnAtkW = new Int8Array(128), pawnAtkB = new Int8Array(128);

    // Board state
    const board = new Int32Array(128);
    let side = WHITE, castling = 0, epSq = -1, halfmove = 0, fullmove = 1;
    let mg = 0, eg = 0, phase = 0, rookCount = 0, bishopCount = [0, 0];
    let kingSq = [4, 116];
    let hLo = 0, hHi = 0, pawnLo = 0, pawnHi = 0;
    let ply = 0, histIdx = 0, nodes = 0, seldepth = 0;

    // Zobrist
    let seed = 0x9e3779b9;
    function rnd32() {
        seed ^= seed << 13; seed >>>= 0;
        seed ^= seed >>> 17;
        seed ^= seed << 5;  seed >>>= 0;
        return seed >>> 0;
    }
    const zLo = new Uint32Array(24 * 128), zHi = new Uint32Array(24 * 128);
    for (let p = 8; p < 24; p++) {
        if ((p & 7) === 0 || (p & 7) > 6) continue;
        for (let s = 0; s < 128; s++) {
            if (s & 0x88) continue;
            zLo[p * 128 + s] = rnd32(); zHi[p * 128 + s] = rnd32();
        }
    }
    const zSideLo = rnd32(), zSideHi = rnd32();
    const zCastLo = new Uint32Array(16), zCastHi = new Uint32Array(16);
    for (let i = 0; i < 16; i++) { zCastLo[i] = rnd32(); zCastHi[i] = rnd32(); }
    const zEpLo = new Uint32Array(128), zEpHi = new Uint32Array(128);
    for (let i = 0; i < 128; i++) { if (!(i & 0x88)) { zEpLo[i] = rnd32(); zEpHi[i] = rnd32(); } }

    const CAST_MASK = new Int32Array(128).fill(15);
    CAST_MASK[4] = 12; CAST_MASK[116] = 3;
    CAST_MASK[0] = 13; CAST_MASK[7] = 14; CAST_MASK[112] = 7; CAST_MASK[119] = 11;

    // Transposition table
    const TT_BITS = 19, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
    const ttKey = new Uint32Array(TT_SIZE);
    const ttMov = new Int32Array(TT_SIZE);
    const ttVal = new Int16Array(TT_SIZE);
    const ttDep = new Int8Array(TT_SIZE);
    const ttFlg = new Uint8Array(TT_SIZE);
    const ttAge = new Uint8Array(TT_SIZE);
    let generation = 0;
    const TT_EXACT = 1, TT_LOWER = 2, TT_UPPER = 3;

    // Pawn structure cache
    const PC_BITS = 14, PC_SIZE = 1 << PC_BITS, PC_MASK = PC_SIZE - 1;
    const pcKLo = new Uint32Array(PC_SIZE), pcKHi = new Uint32Array(PC_SIZE);
    const pcMg = new Int16Array(PC_SIZE), pcEg = new Int16Array(PC_SIZE);
    const pcPassW = new Uint32Array(PC_SIZE), pcPassB = new Uint32Array(PC_SIZE);
    const pcWF = new Uint8Array(PC_SIZE), pcBF = new Uint8Array(PC_SIZE);   // files with pawns

    // Undo stack
    const sCast = new Int32Array(STACK), sEp = new Int32Array(STACK), sHalf = new Int32Array(STACK);
    const sLo = new Uint32Array(STACK), sHi = new Uint32Array(STACK);
    const sPLo = new Uint32Array(STACK), sPHi = new Uint32Array(STACK);
    const sMg = new Int32Array(STACK), sEg = new Int32Array(STACK), sPh = new Int32Array(STACK);
    const sCap = new Int32Array(STACK), sRk = new Int32Array(STACK);
    const sBw = new Int32Array(STACK), sBb = new Int32Array(STACK);
    const sKw = new Int32Array(STACK), sKb = new Int32Array(STACK);
    const sMov = new Int32Array(STACK);
    const histLo = new Uint32Array(4096), histHi = new Uint32Array(4096);

    const killers = new Int32Array(STACK * 2);
    const history = new Int32Array(24 * 128);
    const counters = new Int32Array(24 * 128);   // counter-move: [prevPiece*128+prevTo] -> refutation
    const sStatic = new Int32Array(STACK);        // static eval per ply (for "improving")
    // Lmr table, precomputed
    const LMR = [];
    for (let d = 0; d < 64; d++) {
        const row = new Int32Array(64);
        for (let mc = 0; mc < 64; mc++) row[mc] = (d < 2 || mc < 2) ? 0 : Math.floor(0.80 + Math.log(d) * Math.log(mc) / 2.30);
        LMR.push(row);
    }
    const moveBuf = []; for (let i = 0; i < STACK; i++) moveBuf.push(new Int32Array(256));
    const scoreBuf = []; for (let i = 0; i < STACK; i++) scoreBuf.push(new Int32Array(256));
    const seeGain = new Int32Array(40);
    const seeRmSq = new Int32Array(40), seeRmPc = new Int32Array(40);

    // Incremental put / take
    function idx64(sq, white) {
        const r = sq >> 4, f = sq & 7;
        return white ? (7 - r) * 8 + f : r * 8 + f;
    }
    function put(sq, p) {
        board[sq] = p;
        const t = p & 7, white = (p & COLOR_MASK) === WHITE;
        const i = idx64(sq, white), sgn = white ? 1 : -1;
        mg += sgn * (MG_VAL[t] + MG_PST[t][i]);
        eg += sgn * (EG_VAL[t] + EG_PST[t][i]);
        phase += PHASE_INC[t];
        if (t === ROOK) rookCount++;
        if (t === BISHOP) bishopCount[white ? 0 : 1]++;
        if (t === KING) kingSq[white ? 0 : 1] = sq;
        const zi = p * 128 + sq;
        hLo ^= zLo[zi]; hHi ^= zHi[zi];
        if (t === PAWN) { pawnLo ^= zLo[zi]; pawnHi ^= zHi[zi]; }
    }
    function take(sq) {
        const p = board[sq];
        if (!p) return 0;
        const t = p & 7, white = (p & COLOR_MASK) === WHITE;
        const i = idx64(sq, white), sgn = white ? 1 : -1;
        mg -= sgn * (MG_VAL[t] + MG_PST[t][i]);
        eg -= sgn * (EG_VAL[t] + EG_PST[t][i]);
        phase -= PHASE_INC[t];
        if (t === ROOK) rookCount--;
        if (t === BISHOP) bishopCount[white ? 0 : 1]--;
        const zi = p * 128 + sq;
        hLo ^= zLo[zi]; hHi ^= zHi[zi];
        if (t === PAWN) { pawnLo ^= zLo[zi]; pawnHi ^= zHi[zi]; }
        board[sq] = 0;
        return p;
    }

    // Fen
    const CHAR_TO_PIECE = { p: BLACK|PAWN, n: BLACK|KNIGHT, b: BLACK|BISHOP, r: BLACK|ROOK, q: BLACK|QUEEN, k: BLACK|KING,
                            P: WHITE|PAWN, N: WHITE|KNIGHT, B: WHITE|BISHOP, R: WHITE|ROOK, Q: WHITE|QUEEN, K: WHITE|KING };

    function clearBoard() {
        for (let s = 0; s < 128; s++) if (!(s & 0x88)) board[s] = 0;
        mg = eg = phase = rookCount = 0; bishopCount[0] = bishopCount[1] = 0;
        kingSq[0] = 4; kingSq[1] = 116;
        hLo = hHi = pawnLo = pawnHi = 0;
        castling = 0; epSq = -1; halfmove = 0; fullmove = 1; ply = 0; histIdx = 0;
    }

    function setFen(fen) {
        clearBoard();
        const parts = String(fen).trim().split(/\s+/);
        const rows = parts[0].split('/');
        for (let r = 0; r < 8 && r < rows.length; r++) {
            let f = 0;
            const row = rows[7 - r];
            for (let k = 0; k < row.length; k++) {
                const ch = row[k];
                if (ch >= '1' && ch <= '8') { f += ch.charCodeAt(0) - 48; continue; }
                const p = CHAR_TO_PIECE[ch];
                if (p && f < 8) { put(r * 16 + f, p); f++; }
            }
        }
        side = (parts[1] === 'b') ? BLACK : WHITE;
        const cr = parts[2] || '-';
        if (cr.indexOf('K') >= 0) castling |= 1;
        if (cr.indexOf('Q') >= 0) castling |= 2;
        if (cr.indexOf('k') >= 0) castling |= 4;
        if (cr.indexOf('q') >= 0) castling |= 8;
        const ep = parts[3] || '-';
        if (ep !== '-' && ep.length === 2) {
            const f = ep.charCodeAt(0) - 97, r = ep.charCodeAt(1) - 49;
            if (f >= 0 && f < 8 && r >= 0 && r < 8) epSq = r * 16 + f;
        }
        halfmove = parseInt(parts[4] || '0', 10) || 0;
        fullmove = parseInt(parts[5] || '1', 10) || 1;
        hLo ^= zCastLo[castling]; hHi ^= zCastHi[castling];
        if (epSq >= 0) { hLo ^= zEpLo[epSq]; hHi ^= zEpHi[epSq]; }
        if (side === BLACK) { hLo ^= zSideLo; hHi ^= zSideHi; }
        histLo[histIdx] = hLo; histHi[histIdx] = hHi; histIdx++;
        pcKLo.fill(0); pcKHi.fill(0);
        return true;
    }

    function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 4) + 1); }
    function moveToUci(m) {
        if (!m) return null;
        const pr = (m >> 14) & 7;
        return sqName(m & 127) + sqName((m >> 7) & 127) + (pr ? 'nbrq'[pr - 2] : '');
    }

    // Attack detection
    function attacked(sq, by) {
        const pawn = by | PAWN;
        let s;
        if (by === WHITE) {
            s = sq - 15; if (s >= 0 && !(s & 0x88) && board[s] === pawn) return true;
            s = sq - 17; if (s >= 0 && !(s & 0x88) && board[s] === pawn) return true;
        } else {
            s = sq + 15; if (!(s & 0x88) && board[s] === pawn) return true;
            s = sq + 17; if (!(s & 0x88) && board[s] === pawn) return true;
        }
        const kn = by | KNIGHT;
        for (let i = 0; i < 8; i++) { s = sq + KN_OFF[i]; if (!(s & 0x88) && s >= 0 && board[s] === kn) return true; }
        const kg = by | KING;
        for (let i = 0; i < 8; i++) { s = sq + KI_OFF[i]; if (!(s & 0x88) && s >= 0 && board[s] === kg) return true; }
        const bi = by | BISHOP, qu = by | QUEEN;
        for (let i = 0; i < 4; i++) {
            const d = BI_OFF[i]; s = sq + d;
            while (!(s & 0x88) && s >= 0) {
                const p = board[s];
                if (p) { if (p === bi || p === qu) return true; break; }
                s += d;
            }
        }
        const ro = by | ROOK;
        for (let i = 0; i < 4; i++) {
            const d = RO_OFF[i]; s = sq + d;
            while (!(s & 0x88) && s >= 0) {
                const p = board[s];
                if (p) { if (p === ro || p === qu) return true; break; }
                s += d;
            }
        }
        return false;
    }
    function inCheck(us) { return attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK); }

    // Cheapest attacker of sq, or -1
    function lva(sq, by) {
        let s;
        const pawn = by | PAWN;
        if (by === WHITE) {
            s = sq - 15; if (s >= 0 && !(s & 0x88) && board[s] === pawn) return s;
            s = sq - 17; if (s >= 0 && !(s & 0x88) && board[s] === pawn) return s;
        } else {
            s = sq + 15; if (!(s & 0x88) && board[s] === pawn) return s;
            s = sq + 17; if (!(s & 0x88) && board[s] === pawn) return s;
        }
        const kn = by | KNIGHT;
        for (let i = 0; i < 8; i++) { s = sq + KN_OFF[i]; if (!(s & 0x88) && s >= 0 && board[s] === kn) return s; }
        const bi = by | BISHOP, ro = by | ROOK, qu = by | QUEEN, kg = by | KING;
        let qSq = -1;
        for (let i = 0; i < 4; i++) {
            const d = BI_OFF[i]; s = sq + d;
            while (!(s & 0x88) && s >= 0) {
                const p = board[s];
                if (p) { if (p === bi) return s; if (p === qu && qSq < 0) qSq = s; break; }
                s += d;
            }
        }
        for (let i = 0; i < 4; i++) {
            const d = RO_OFF[i]; s = sq + d;
            while (!(s & 0x88) && s >= 0) {
                const p = board[s];
                if (p) { if (p === ro) return s; if (p === qu && qSq < 0) qSq = s; break; }
                s += d;
            }
        }
        if (qSq >= 0) return qSq;
        for (let i = 0; i < 8; i++) { s = sq + KI_OFF[i]; if (!(s & 0x88) && s >= 0 && board[s] === kg) return s; }
        return -1;
    }

    // See: true if the capture sequence doesn't lose material
    function see(m) {
        const from = m & 127, to = (m >> 7) & 127, flags = (m >> 17) & 15;
        const promo = (m >> 14) & 7;
        const attacker = board[from];
        let victim = board[to];
        let epPawnSq = -1;
        if (flags & F_EP) { epPawnSq = to + (side === WHITE ? -16 : 16); victim = board[epPawnSq]; }
        if (!victim && !promo) return 0;

        let nRm = 0;
        let d = 0;
        seeGain[0] = SEE_VAL[victim & 7] + (promo ? SEE_VAL[promo] - SEE_VAL[PAWN] : 0);
        let cur = attacker;
        let stm = side ^ COLOR_MASK;

        board[from] = 0;
        if (epPawnSq >= 0) { seeRmSq[nRm] = epPawnSq; seeRmPc[nRm] = board[epPawnSq]; nRm++; board[epPawnSq] = 0; }
        const origTo = board[to];
        board[to] = promo ? (side | promo) : attacker;

        while (d < 32) {
            d++;
            seeGain[d] = SEE_VAL[cur & 7] - seeGain[d - 1];
            if (Math.max(-seeGain[d - 1], seeGain[d]) < 0) break;
            const s = lva(to, stm);
            if (s < 0) break;
            cur = board[s];
            seeRmSq[nRm] = s; seeRmPc[nRm] = cur; nRm++;
            board[s] = 0;
            board[to] = cur;
            stm ^= COLOR_MASK;
        }
        board[from] = attacker;
        board[to] = origTo;
        for (let i = 0; i < nRm; i++) board[seeRmSq[i]] = seeRmPc[i];

        while (--d > 0) seeGain[d - 1] = -Math.max(-seeGain[d - 1], seeGain[d]);
        return seeGain[0];
    }

    // Move generation
    function encode(from, to, promo, flags) { return from | (to << 7) | (promo << 14) | (flags << 17); }

    function genMoves(out, capturesOnly) {
        let n = 0;
        const us = side, them = us ^ COLOR_MASK;
        const white = us === WHITE;
        const up = white ? 16 : -16;
        const startRank = white ? 1 : 6;
        const promoRank = white ? 7 : 0;

        for (let sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            const p = board[sq];
            if (!p || (p & COLOR_MASK) !== us) continue;
            const t = p & 7;

            if (t === PAWN) {
                const one = sq + up;
                if (!(one & 0x88) && one >= 0 && !board[one]) {
                    if ((one >> 4) === promoRank) {
                        out[n++] = encode(sq, one, QUEEN, F_PROMO);
                        if (!capturesOnly) {
                            out[n++] = encode(sq, one, KNIGHT, F_PROMO);
                            out[n++] = encode(sq, one, ROOK, F_PROMO);
                            out[n++] = encode(sq, one, BISHOP, F_PROMO);
                        }
                    } else if (!capturesOnly) {
                        out[n++] = encode(sq, one, 0, F_NONE);
                        if ((sq >> 4) === startRank) {
                            const two = one + up;
                            if (!board[two]) out[n++] = encode(sq, two, 0, F_DOUBLE);
                        }
                    }
                }
                for (let k = 0; k < 2; k++) {
                    const d = up + (k ? 1 : -1);
                    const to = sq + d;
                    if ((to & 0x88) || to < 0) continue;
                    const v = board[to];
                    if (v && (v & COLOR_MASK) === them) {
                        if ((to >> 4) === promoRank) {
                            out[n++] = encode(sq, to, QUEEN, F_PROMO);
                            if (!capturesOnly) {
                                out[n++] = encode(sq, to, KNIGHT, F_PROMO);
                                out[n++] = encode(sq, to, ROOK, F_PROMO);
                                out[n++] = encode(sq, to, BISHOP, F_PROMO);
                            }
                        } else out[n++] = encode(sq, to, 0, F_NONE);
                    } else if (!v && to === epSq && epSq >= 0) {
                        out[n++] = encode(sq, to, 0, F_EP);
                    }
                }
            } else if (t === KNIGHT || t === KING) {
                const offs = t === KNIGHT ? KN_OFF : KI_OFF;
                for (let i = 0; i < 8; i++) {
                    const to = sq + offs[i];
                    if ((to & 0x88) || to < 0) continue;
                    const v = board[to];
                    if (v && (v & COLOR_MASK) === us) continue;
                    if (capturesOnly && !v) continue;
                    out[n++] = encode(sq, to, 0, F_NONE);
                }
            } else {
                const offs = t === BISHOP ? BI_OFF : t === ROOK ? RO_OFF : KI_OFF;
                const cnt = t === QUEEN ? 8 : 4;
                for (let i = 0; i < cnt; i++) {
                    const d = offs[i];
                    let to = sq + d;
                    while (!(to & 0x88) && to >= 0) {
                        const v = board[to];
                        if (v) {
                            if ((v & COLOR_MASK) === them) out[n++] = encode(sq, to, 0, F_NONE);
                            break;
                        }
                        if (!capturesOnly) out[n++] = encode(sq, to, 0, F_NONE);
                        to += d;
                    }
                }
            }
        }

        if (!capturesOnly) {
            const ks = kingSq[white ? 0 : 1];
            const them2 = them;
            if (white && ks === 4) {
                if ((castling & 1) && !board[5] && !board[6] && board[7] === (WHITE|ROOK)
                    && !attacked(4, them2) && !attacked(5, them2) && !attacked(6, them2))
                    out[n++] = encode(4, 6, 0, F_CASTLE);
                if ((castling & 2) && !board[3] && !board[2] && !board[1] && board[0] === (WHITE|ROOK)
                    && !attacked(4, them2) && !attacked(3, them2) && !attacked(2, them2))
                    out[n++] = encode(4, 2, 0, F_CASTLE);
            } else if (!white && ks === 116) {
                if ((castling & 4) && !board[117] && !board[118] && board[119] === (BLACK|ROOK)
                    && !attacked(116, them2) && !attacked(117, them2) && !attacked(118, them2))
                    out[n++] = encode(116, 118, 0, F_CASTLE);
                if ((castling & 8) && !board[115] && !board[114] && !board[113] && board[112] === (BLACK|ROOK)
                    && !attacked(116, them2) && !attacked(115, them2) && !attacked(114, them2))
                    out[n++] = encode(116, 114, 0, F_CASTLE);
            }
        }
        return n;
    }

    function legalMoves() {
        const buf = new Int32Array(256);
        const n = genMoves(buf, false);
        const out = [];
        const us = side;
        for (let i = 0; i < n; i++) {
            make(buf[i]);
            if (!attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) out.push(buf[i]);
            unmake();
        }
        return out;
    }

    // Hooks for the test harness, not used in the page
    function perft(d) {
        if (d === 0) return 1;
        const buf = new Int32Array(256);
        const n = genMoves(buf, false);
        let c = 0; const us = side;
        for (let i = 0; i < n; i++) {
            make(buf[i]);
            if (!attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) c += perft(d - 1);
            unmake();
        }
        return c;
    }
    function toFen() {
        let s = '';
        for (let r = 7; r >= 0; r--) {
            let e = 0;
            for (let f = 0; f < 8; f++) {
                const p = board[r * 16 + f];
                if (!p) { e++; continue; }
                if (e) { s += e; e = 0; }
                const ch = '.pnbrqk'[p & 7];
                s += (p & COLOR_MASK) === WHITE ? ch.toUpperCase() : ch;
            }
            if (e) s += e;
            if (r) s += '/';
        }
        s += ' ' + (side === WHITE ? 'w' : 'b') + ' ';
        let cr = '';
        if (castling & 1) cr += 'K'; if (castling & 2) cr += 'Q';
        if (castling & 4) cr += 'k'; if (castling & 8) cr += 'q';
        s += cr || '-';
        s += ' ' + (epSq >= 0 ? sqName(epSq) : '-') + ' ' + halfmove + ' ' + fullmove;
        return s;
    }
    function uciList() { return legalMoves().map(moveToUci); }
    function applyUci(u) {
        const ms = legalMoves();
        for (let i = 0; i < ms.length; i++) if (moveToUci(ms[i]) === u) { make(ms[i]); return true; }
        return false;
    }
    function gameResult() {
        const ms = legalMoves();
        if (ms.length === 0) return inCheck(side) ? (side === WHITE ? '0-1' : '1-0') : '1/2-1/2';
        if (halfmove >= 100) return '1/2-1/2';
        let reps = 1;
        for (let i = histIdx - 3; i >= 0; i--) if (histLo[i] === hLo && histHi[i] === hHi) { reps++; if (reps >= 3) return '1/2-1/2'; }
        return null;
    }

    // Make / unmake
    function saveState(m) {
        sCast[ply] = castling; sEp[ply] = epSq; sHalf[ply] = halfmove;
        sLo[ply] = hLo; sHi[ply] = hHi; sPLo[ply] = pawnLo; sPHi[ply] = pawnHi;
        sMg[ply] = mg; sEg[ply] = eg; sPh[ply] = phase; sRk[ply] = rookCount;
        sBw[ply] = bishopCount[0]; sBb[ply] = bishopCount[1];
        sKw[ply] = kingSq[0]; sKb[ply] = kingSq[1];
        sMov[ply] = m;
        histLo[histIdx] = hLo; histHi[histIdx] = hHi; histIdx++;
    }
    function restoreState() {
        castling = sCast[ply]; epSq = sEp[ply]; halfmove = sHalf[ply];
        hLo = sLo[ply]; hHi = sHi[ply]; pawnLo = sPLo[ply]; pawnHi = sPHi[ply];
        mg = sMg[ply]; eg = sEg[ply]; phase = sPh[ply]; rookCount = sRk[ply];
        bishopCount[0] = sBw[ply]; bishopCount[1] = sBb[ply];
        kingSq[0] = sKw[ply]; kingSq[1] = sKb[ply];
    }
    function hashMeta() {
        hLo ^= zCastLo[castling]; hHi ^= zCastHi[castling];
        if (epSq >= 0) { hLo ^= zEpLo[epSq]; hHi ^= zEpHi[epSq]; }
        hLo ^= zSideLo; hHi ^= zSideHi;
    }

    function make(m) {
        const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flags = (m >> 17) & 15;
        const us = side, white = us === WHITE;
        const piece = board[from], t = piece & 7;

        saveState(m);
        sCap[ply] = board[to];
        ply++;

        hLo ^= zCastLo[castling]; hHi ^= zCastHi[castling];
        if (epSq >= 0) { hLo ^= zEpLo[epSq]; hHi ^= zEpHi[epSq]; }

        const captured = take(to);
        take(from);

        if (flags & F_EP) {
            const capSq = to + (white ? -16 : 16);
            take(capSq);
        }
        put(to, promo ? (us | promo) : piece);

        if (flags & F_CASTLE) {
            if (to === 6)   { take(7);   put(5, WHITE|ROOK); }
            else if (to === 2)   { take(0);   put(3, WHITE|ROOK); }
            else if (to === 118) { take(119); put(117, BLACK|ROOK); }
            else if (to === 114) { take(112); put(115, BLACK|ROOK); }
        }

        castling &= CAST_MASK[from] & CAST_MASK[to];
        epSq = (flags & F_DOUBLE) ? (from + (white ? 16 : -16)) : -1;
        halfmove = (t === PAWN || captured || (flags & F_EP)) ? 0 : halfmove + 1;
        if (!white) fullmove++;
        side = us ^ COLOR_MASK;
        hashMeta();
        return true;
    }

    function unmake() {
        ply--; histIdx--;
        const m = sMov[ply];
        const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flags = (m >> 17) & 15;
        const us = side ^ COLOR_MASK, white = us === WHITE;
        const moved = board[to];

        board[to] = 0;
        board[from] = promo ? (us | PAWN) : moved;
        if (sCap[ply]) board[to] = sCap[ply];
        if (flags & F_EP) board[to + (white ? -16 : 16)] = (us ^ COLOR_MASK) | PAWN;
        if (flags & F_CASTLE) {
            if (to === 6)   { board[5] = 0;   board[7] = WHITE|ROOK; }
            else if (to === 2)   { board[3] = 0;   board[0] = WHITE|ROOK; }
            else if (to === 118) { board[117] = 0; board[119] = BLACK|ROOK; }
            else if (to === 114) { board[115] = 0; board[112] = BLACK|ROOK; }
        }
        side = us;
        if (!white) fullmove--;
        restoreState();
    }

    function makeNull() {
        saveState(0);
        sCap[ply] = 0;
        ply++;
        hLo ^= zCastLo[castling]; hHi ^= zCastHi[castling];
        if (epSq >= 0) { hLo ^= zEpLo[epSq]; hHi ^= zEpHi[epSq]; }
        epSq = -1; halfmove++;
        side ^= COLOR_MASK;
        hashMeta();
    }
    function unmakeNull() { ply--; histIdx--; side ^= COLOR_MASK; restoreState(); }

    function isRepetition() {
        const end = Math.max(0, histIdx - halfmove - 1);
        for (let i = histIdx - 3; i >= end; i -= 2) {
            if (histLo[i] === hLo && histHi[i] === hHi) return true;
        }
        return false;
    }

    function hasNonPawn(us) {
        for (let sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            const p = board[sq];
            if (p && (p & COLOR_MASK) === us) {
                const t = p & 7;
                if (t !== PAWN && t !== KING) return true;
            }
        }
        return false;
    }

    // Evaluation
    function pawnStructure() {
        const pi = pawnLo & PC_MASK;
        let pmg = 0, peg = 0, passW = 0, passB = 0;
        if (pcKLo[pi] === pawnLo && pcKHi[pi] === pawnHi && (pawnLo | pawnHi)) {
            return pi;
        }
        const wf = new Int32Array(8), bf = new Int32Array(8);
        const wMin = new Int32Array(8).fill(9), bMax = new Int32Array(8).fill(-1);
        const wp = [], bp = [];
        for (let sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            const p = board[sq];
            if (p === (WHITE|PAWN)) { const f = sq & 7, r = sq >> 4; wf[f]++; if (r < wMin[f]) wMin[f] = r; wp.push(sq); }
            else if (p === (BLACK|PAWN)) { const f = sq & 7, r = sq >> 4; bf[f]++; if (r > bMax[f]) bMax[f] = r; bp.push(sq); }
        }
        for (let f = 0; f < 8; f++) {
            if (wf[f] > 1) { pmg -= 11 * (wf[f] - 1); peg -= 18 * (wf[f] - 1); }
            if (bf[f] > 1) { pmg += 11 * (bf[f] - 1); peg += 18 * (bf[f] - 1); }
            if (wf[f] && (f === 0 || !wf[f-1]) && (f === 7 || !wf[f+1])) { pmg -= 14; peg -= 11; }
            if (bf[f] && (f === 0 || !bf[f-1]) && (f === 7 || !bf[f+1])) { pmg += 14; peg += 11; }
        }
        for (let i = 0; i < wp.length; i++) {
            const sq = wp[i], f = sq & 7, r = sq >> 4;
            let blocked = false;
            for (let ff = Math.max(0, f-1); ff <= Math.min(7, f+1); ff++) if (bMax[ff] > r) { blocked = true; break; }
            if (!blocked) { pmg += PASSED_MG[r]; peg += PASSED_EG[r]; passW |= (1 << sq); }
        }
        for (let i = 0; i < bp.length; i++) {
            const sq = bp[i], f = sq & 7, r = sq >> 4;
            let blocked = false;
            for (let ff = Math.max(0, f-1); ff <= Math.min(7, f+1); ff++) if (wMin[ff] < r) { blocked = true; break; }
            if (!blocked) { pmg -= PASSED_MG[7-r]; peg -= PASSED_EG[7-r]; passB |= (1 << sq); }
        }
        let wFiles = 0, bFiles = 0;
        for (let f = 0; f < 8; f++) { if (wf[f]) wFiles |= 1 << f; if (bf[f]) bFiles |= 1 << f; }
        pcKLo[pi] = pawnLo; pcKHi[pi] = pawnHi;
        pcMg[pi] = pmg; pcEg[pi] = peg; pcPassW[pi] = passW; pcPassB[pi] = passB;
        pcWF[pi] = wFiles; pcBF[pi] = bFiles;
        return pi;
    }

    function evaluate() {
        const pi = pawnStructure();
        const wFiles = pcWF[pi], bFiles = pcBF[pi], anyFiles = wFiles | bFiles;
        let m = mg + pcMg[pi], e = eg + pcEg[pi];

        if (bishopCount[0] >= 2) { m += 28; e += 46; }
        if (bishopCount[1] >= 2) { m -= 28; e -= 46; }

        // Pawn attack maps + king zones, for mobility and king safety
        const kw = kingSq[0], kb = kingSq[1];
        kzW.fill(0); kzB.fill(0); pawnAtkW.fill(0); pawnAtkB.fill(0);
        kzW[kw] = 1; kzB[kb] = 1;
        for (let i = 0; i < 8; i++) {
            let s = kw + KI_OFF[i]; if (!(s & 0x88) && s >= 0) kzW[s] = 1;
            s = kb + KI_OFF[i];     if (!(s & 0x88) && s >= 0) kzB[s] = 1;
        }
        for (let sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            const p = board[sq]; if (!p || (p & 7) !== PAWN) continue;
            if ((p & COLOR_MASK) === WHITE) {
                let s = sq + 15; if (!(s & 0x88) && s >= 0) pawnAtkW[s] = 1;
                s = sq + 17;     if (!(s & 0x88) && s >= 0) pawnAtkW[s] = 1;
            } else {
                let s = sq - 15; if (s >= 0 && !(s & 0x88)) pawnAtkB[s] = 1;
                s = sq - 17;     if (s >= 0 && !(s & 0x88)) pawnAtkB[s] = 1;
            }
        }

        // One scan for mobility and king zone pressure
        let kdW = 0, kaW = 0, kdB = 0, kaB = 0; // danger to white/black king, attacker counts
        for (let sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            const p = board[sq]; if (!p) continue;
            const t = p & 7; if (t === PAWN || t === KING) continue;
            const white = (p & COLOR_MASK) === WHITE;
            const ownCol = white ? WHITE : BLACK;
            const enemyPawn = white ? pawnAtkB : pawnAtkW;
            const enemyZone = white ? kzB : kzW;
            let mob = 0, zoneHits = 0;
            if (t === ROOK) {
                // Rook on an open or half-open file, and on the seventh rank. These are the
                // two standard rook terms PeSTO does not carry.
                const f = sq & 7, r = sq >> 4;
                let rb = 0;
                if (!((white ? wFiles : bFiles) & (1 << f))) rb += (anyFiles & (1 << f)) ? 10 : 20;
                if (white ? r === 6 : r === 1) rb += 20;
                if (rb) { m += white ? rb : -rb; e += white ? (rb >> 1) : -(rb >> 1); }
            }
            if (t === KNIGHT) {
                for (let i = 0; i < 8; i++) {
                    const to = sq + KN_OFF[i];
                    if ((to & 0x88) || to < 0) continue;
                    const v = board[to];
                    if (v && (v & COLOR_MASK) === ownCol) continue;
                    if (!enemyPawn[to]) mob++;
                    if (enemyZone[to]) zoneHits++;
                }
                const mv = mob - 4;
                m += white ? mv * 4 : -mv * 4;
                e += white ? mv * 4 : -mv * 4;
            } else {
                const offs = t === BISHOP ? BI_OFF : t === ROOK ? RO_OFF : KI_OFF;
                const cnt = t === QUEEN ? 8 : 4;
                for (let i = 0; i < cnt; i++) {
                    const d = offs[i]; let to = sq + d;
                    while (!(to & 0x88) && to >= 0) {
                        const v = board[to];
                        if (enemyZone[to]) zoneHits++;
                        if (v) { if ((v & COLOR_MASK) !== ownCol && !enemyPawn[to]) mob++; break; }
                        if (!enemyPawn[to]) mob++;
                        to += d;
                    }
                }
                if (t === BISHOP)      { const mv = mob - 6;  m += white ? mv*3 : -mv*3; e += white ? mv*3 : -mv*3; }
                else if (t === ROOK)   { const mv = mob - 7;  m += white ? mv*2 : -mv*2; e += white ? mv*4 : -mv*4; }
                else                   { const mv = mob - 13; m += white ? mv   : -mv;   e += white ? mv*2 : -mv*2; }
            }
            if (zoneHits) {
                if (white) { kdB += KS_W[t] * zoneHits; kaB++; }
                else       { kdW += KS_W[t] * zoneHits; kaW++; }
            }
        }

        // Rook files + 7th rank
        if (rookCount) {
            for (let sq = 0; sq < 128; sq++) {
                if (sq & 0x88) { sq += 7; continue; }
                const p = board[sq];
                if (!p || (p & 7) !== ROOK) continue;
                const white = (p & COLOR_MASK) === WHITE, f = sq & 7;
                let own = false, opp = false;
                for (let r = 0; r < 8; r++) {
                    const q = board[r * 16 + f];
                    if (q === (WHITE|PAWN)) { if (white) own = true; else opp = true; }
                    else if (q === (BLACK|PAWN)) { if (white) opp = true; else own = true; }
                }
                let bm = 0, be = 0;
                if (!own && !opp) { bm = 26; be = 12; }
                else if (!own) { bm = 12; be = 6; }
                const r7 = white ? (sq >> 4) === 6 : (sq >> 4) === 1;
                if (r7) { bm += 14; be += 18; }
                if (white) { m += bm; e += be; } else { m -= bm; e -= be; }
            }
        }

        // King shelter (pawns in front)
        for (let c = 0; c < 2; c++) {
            const ks = kingSq[c], kf = ks & 7, white = c === 0;
            const own = white ? (WHITE|PAWN) : (BLACK|PAWN);
            let sh = 0;
            for (let f = Math.max(0, kf-1); f <= Math.min(7, kf+1); f++) {
                let best = 8;
                for (let r = 1; r <= 3; r++) {
                    const rr = white ? (ks >> 4) + r : (ks >> 4) - r;
                    if (rr < 0 || rr > 7) break;
                    if (board[rr * 16 + f] === own) { best = r; break; }
                }
                sh += SHELTER[best === 8 ? 6 : best];
            }
            if (white) m += sh; else m -= sh;
        }

        // King danger from piece pressure, weighted by mg
        if (kaB >= 2) m += KS_SAFETY[kdB > 63 ? 63 : kdB];  // black king unsafe → good for white
        if (kaW >= 2) m -= KS_SAFETY[kdW > 63 ? 63 : kdW];  // white king unsafe → good for black

        const ph = phase > 24 ? 24 : phase;
        let score = ((m * ph) + (e * (24 - ph))) / 24 | 0;

        // Small tempo bonus
        score += (side === WHITE ? 10 : -10);
        return side === WHITE ? score : -score;
    }

    // Search
    let stopAt = 0, hardAt = 0, stopped = false, startMs = 0;
    const now = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

    function timeUp() {
        if (stopped) return true;
        if (now() >= hardAt) { stopped = true; return true; }
        return false;
    }

    function ttProbe(depth, alpha, beta, plyLocal, out) {
        const i = hLo & TT_MASK;
        if (ttKey[i] !== hHi || !ttFlg[i]) { out.move = 0; return false; }
        out.move = ttMov[i];
        if (ttDep[i] < depth) return false;
        let v = ttVal[i];
        if (v > MATE_BOUND) v -= plyLocal;
        else if (v < -MATE_BOUND) v += plyLocal;
        const f = ttFlg[i];
        if (f === TT_EXACT) { out.value = v; return true; }
        if (f === TT_LOWER && v >= beta) { out.value = v; return true; }
        if (f === TT_UPPER && v <= alpha) { out.value = v; return true; }
        return false;
    }
    function ttStore(depth, value, flag, move, plyLocal) {
        const i = hLo & TT_MASK;
        if (ttFlg[i] && ttKey[i] === hHi && ttDep[i] > depth + 2 && ttAge[i] === generation) return;
        let v = value;
        if (v > MATE_BOUND) v += plyLocal;
        else if (v < -MATE_BOUND) v -= plyLocal;
        ttKey[i] = hHi; ttMov[i] = move; ttVal[i] = v;
        ttDep[i] = depth; ttFlg[i] = flag; ttAge[i] = generation;
    }

    const probeOut = { move: 0, value: 0 };

    function scoreMoves(buf, sc, n, ttMove, plyLocal, counterMove) {
        const k0 = killers[plyLocal * 2], k1 = killers[plyLocal * 2 + 1];
        for (let i = 0; i < n; i++) {
            const m = buf[i];
            if (m === ttMove) { sc[i] = 20000000; continue; }
            const to = (m >> 7) & 127, from = m & 127, promo = (m >> 14) & 7, flags = (m >> 17) & 15;
            const victim = board[to];
            if (victim || (flags & F_EP)) {
                const vv = SEE_VAL[(flags & F_EP) ? PAWN : (victim & 7)];
                const av = SEE_VAL[board[from] & 7];
                sc[i] = 10000000 + vv * 16 - av + (promo ? 900000 : 0);
            } else if (promo) {
                sc[i] = 9000000 + SEE_VAL[promo];
            } else if (m === k0) sc[i] = 8000000;
            else if (m === k1) sc[i] = 7900000;
            else if (m === counterMove) sc[i] = 7800000;
            else sc[i] = history[(board[from] & 31) * 128 + to];
        }
    }
    function pickNext(buf, sc, n, i) {
        let bi = i, bv = sc[i];
        for (let j = i + 1; j < n; j++) if (sc[j] > bv) { bv = sc[j]; bi = j; }
        if (bi !== i) {
            const tm = buf[i]; buf[i] = buf[bi]; buf[bi] = tm;
            const ts = sc[i]; sc[i] = sc[bi]; sc[bi] = ts;
        }
        return buf[i];
    }

    // Cap on the check and capture chain. In some endgames it never ends and a
    // single leaf can turn into millions of nodes.
    const QMAX = 24;
    function quiesce(alpha, beta, plyLocal, qply) {
        nodes++;
        if ((nodes & 1023) === 0 && timeUp()) return 0;
        if (plyLocal > seldepth) seldepth = plyLocal;
        if (plyLocal >= MAX_PLY - 2 || qply >= QMAX) return evaluate();

        const checked = inCheck(side);
        if (plyLocal > 0 && isRepetition()) return 0;
        let stand = -INF;
        if (!checked) {
            stand = evaluate();
            if (stand >= beta) return stand;
            if (stand > alpha) alpha = stand;
        }

        const buf = moveBuf[plyLocal], sc = scoreBuf[plyLocal];
        const n = genMoves(buf, !checked);
        scoreMoves(buf, sc, n, 0, plyLocal);

        const us = side;
        let best = stand, bestMove = 0, count = 0;
        for (let i = 0; i < n; i++) {
            const m = pickNext(buf, sc, n, i);
            const flags = (m >> 17) & 15, promo = (m >> 14) & 7;
            const to = (m >> 7) & 127;
            const victim = board[to];

            if (!checked) {
                if (!victim && !(flags & F_EP) && !promo) continue;
                // Delta pruning
                const gain = SEE_VAL[(flags & F_EP) ? PAWN : (victim & 7)] + (promo ? 800 : 0);
                if (stand + gain + 180 < alpha) continue;
                if (see(m) < 0) continue;
            }

            make(m);
            if (attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) { unmake(); continue; }
            count++;
            const v = -quiesce(-beta, -alpha, plyLocal + 1, qply + 1);
            unmake();
            if (stopped) return 0;
            if (v > best) { best = v; bestMove = m; }
            if (v > alpha) alpha = v;
            if (alpha >= beta) break;
        }
        if (checked && count === 0) return -MATE + plyLocal;
        return best;
    }

    function search(depth, alpha, beta, plyLocal, isPV, canNull) {
        if (depth <= 0) return quiesce(alpha, beta, plyLocal, 0);
        nodes++;
        if ((nodes & 1023) === 0 && timeUp()) return 0;
        if (plyLocal >= MAX_PLY - 2) return evaluate();
        if (plyLocal > 0 && isRepetition()) return 0;

        const root = plyLocal === 0;
        const checked = inCheck(side);
        // A check adds one ply, but only near the root. Otherwise a checking sequence
        // keeps giving the depth back: K+Q vs K reached ply 120 at depth 2 and never
        // finished a move.
        if (checked && plyLocal < 16) depth++;

        // Mate distance pruning
        const mateAlpha = Math.max(alpha, -MATE + plyLocal);
        const mateBeta = Math.min(beta, MATE - plyLocal - 1);
        if (mateAlpha >= mateBeta) return mateAlpha;
        alpha = mateAlpha; beta = mateBeta;

        let ttMove = 0;
        if (ttProbe(depth, alpha, beta, plyLocal, probeOut)) {
            ttMove = probeOut.move;
            if (!isPV && plyLocal > 0) return probeOut.value;
        } else ttMove = probeOut.move;

        const staticEval = checked ? -INF : evaluate();
        sStatic[plyLocal] = staticEval;
        const improving = (!checked && plyLocal >= 2) ? staticEval > sStatic[plyLocal - 2] : false;

        // Reverse futility / static null pruning
        if (!isPV && !checked && depth <= 7 && Math.abs(beta) < MATE_BOUND) {
            const margin = 82 * depth - (improving ? 60 : 0);
            if (staticEval - margin >= beta) return staticEval - margin;
        }

        // Razoring: at shallow depth, if eval is far below alpha, verify with qsearch
        if (!isPV && !checked && depth <= 3 && Math.abs(alpha) < MATE_BOUND
            && staticEval + 160 * depth < alpha) {
            const v = quiesce(alpha, beta, plyLocal, 0);
            if (v < alpha) return v;
        }

        // Null move pruning
        if (canNull && !isPV && !checked && depth >= 3 && plyLocal > 0
            && staticEval >= beta && Math.abs(beta) < MATE_BOUND && hasNonPawn(side)) {
            makeNull();
            const R = 2 + (depth > 6 ? 1 : 0) + (staticEval - beta > 180 ? 1 : 0);
            const v = -search(depth - 1 - R, -beta, -beta + 1, plyLocal + 1, false, false);
            unmakeNull();
            if (stopped) return 0;
            if (v >= beta) return v > MATE_BOUND ? beta : v;
        }

        // Internal iterative reduction when no TT move
        if (!ttMove && depth >= 4) depth--;

        let counterMove = 0;
        if (ply > 0) { const pm = sMov[ply - 1]; if (pm) { const pTo = (pm >> 7) & 127; counterMove = counters[(board[pTo] & 31) * 128 + pTo]; } }

        const buf = moveBuf[plyLocal], sc = scoreBuf[plyLocal];
        const n = genMoves(buf, false);
        scoreMoves(buf, sc, n, ttMove, plyLocal, counterMove);

        const us = side;
        let best = -INF, bestMove = 0, flag = TT_UPPER, count = 0, quiets = 0;
        const quietTried = [];

        for (let i = 0; i < n; i++) {
            const m = pickNext(buf, sc, n, i);
            const to = (m >> 7) & 127, flags = (m >> 17) & 15, promo = (m >> 14) & 7;
            const isQuiet = !board[to] && !(flags & (F_EP | F_PROMO));

            make(m);
            if (attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) { unmake(); continue; }
            count++;
            const givesCheck = inCheck(side);

            // Futility pruning of late quiets
            if (!isPV && !checked && !givesCheck && isQuiet && depth <= 5 && count > 1
                && Math.abs(alpha) < MATE_BOUND) {
                if (staticEval + 110 + 90 * depth <= alpha) { unmake(); continue; }
            }

            let v;
            const newDepth = depth - 1 + (givesCheck && plyLocal < MAX_PLY - 10 ? 1 : 0);
            if (count === 1) {
                v = -search(newDepth, -beta, -alpha, plyLocal + 1, isPV, true);
            } else {
                let R = 0;
                if (depth >= 3 && isQuiet && !givesCheck && !checked && count > 2) {
                    R = LMR[depth < 64 ? depth : 63][count < 64 ? count : 63];
                    if (!improving) R++;
                    if (isPV) R--;
                    if (m === killers[plyLocal*2] || m === killers[plyLocal*2+1] || m === counterMove) R--;
                    R = Math.max(0, Math.min(R, newDepth - 1));
                }
                v = -search(newDepth - R, -alpha - 1, -alpha, plyLocal + 1, false, true);
                if (v > alpha && R > 0) v = -search(newDepth, -alpha - 1, -alpha, plyLocal + 1, false, true);
                if (v > alpha && v < beta) v = -search(newDepth, -beta, -alpha, plyLocal + 1, isPV, true);
            }
            unmake();
            if (stopped) return 0;

            if (isQuiet && quiets < 32) quietTried[quiets++] = m;

            if (v > best) {
                best = v; bestMove = m;
                if (v > alpha) {
                    alpha = v; flag = TT_EXACT;
                    if (v >= beta) {
                        flag = TT_LOWER;
                        if (isQuiet) {
                            if (killers[plyLocal*2] !== m) { killers[plyLocal*2+1] = killers[plyLocal*2]; killers[plyLocal*2] = m; }
                            if (ply > 0) { const pm = sMov[ply-1]; if (pm) { const pTo = (pm>>7)&127; counters[(board[pTo]&31)*128 + pTo] = m; } }
                            const hi = (us & 31) * 128 + to;
                            history[hi] += depth * depth;
                            if (history[hi] > 1 << 20) for (let k = 0; k < history.length; k++) history[k] >>= 1;
                            for (let k = 0; k < quiets - 1; k++) {
                                const qm = quietTried[k];
                                const qh = (us & 31) * 128 + ((qm >> 7) & 127);
                                history[qh] -= depth * depth;
                                if (history[qh] < -1 << 20) for (let z = 0; z < history.length; z++) history[z] >>= 1;
                            }
                        }
                        break;
                    }
                }
            }
        }

        if (count === 0) return checked ? -MATE + plyLocal : 0;
        if (halfmove >= 100) return 0;
        ttStore(depth, best, flag, bestMove, plyLocal);
        return best;
    }

    // Root / iterative deepening
    let rootList = [];
    let iterDepth = 1, bestDepth = 0, bestScore = 0, bestMove = 0;
    let secondMove = 0, secondScore = 0;
    let prevBest = 0, stableCount = 0, settleDepth = 1;
    let phaseName = 'main', budget = 0, secondBudget = 0;
    let lastInfo = null;
    let pvLines = [];   // exact scores for the top moves (multi-PV), filled at the end

    function rootSearch(depth, alpha, beta, exclude) {
        const buf = moveBuf[0], sc = scoreBuf[0];
        let n = 0;
        for (let i = 0; i < rootList.length; i++) {
            if (rootList[i].m !== exclude) buf[n++] = rootList[i].m;
        }
        // Order by previous iteration scores
        const order = new Map();
        for (let i = 0; i < rootList.length; i++) order.set(rootList[i].m, rootList[i].score);
        for (let i = 0; i < n; i++) sc[i] = order.has(buf[i]) ? order.get(buf[i]) : -INF;
        if (bestMove && !exclude) {
            for (let i = 0; i < n; i++) if (buf[i] === bestMove) sc[i] = 20000000;
        }

        const us = side;
        let best = -INF, bm = 0, count = 0;
        const results = [];
        for (let i = 0; i < n; i++) {
            const m = pickNext(buf, sc, n, i);
            make(m);
            if (attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) { unmake(); continue; }
            count++;
            let v;
            if (count === 1) v = -search(depth - 1, -beta, -alpha, 1, true, true);
            else {
                v = -search(depth - 1, -alpha - 1, -alpha, 1, false, true);
                if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, 1, true, true);
            }
            unmake();
            if (stopped) break;
            results.push({ m, v });
            sc[i] = v;
            if (v > best) { best = v; bm = m; }
            if (v > alpha) alpha = v;
            if (now() >= stopAt && bestDepth >= 1) { stopped = true; break; }
        }
        if (count === 0) return null;
        for (let i = 0; i < rootList.length; i++) {
            const e = rootList[i];
            for (let j = 0; j < results.length; j++) if (results[j].m === e.m) e.score = results[j].v;
        }
        rootList.sort((a, b) => b.score - a.score);
        return { best: bm, score: best, complete: !stopped, results };
    }

    function beginSearch(fen, movetime, wantSecond) {
        setFen(fen);
        generation = (generation + 1) & 255;
        killers.fill(0); counters.fill(0);
        for (let i = 0; i < history.length; i++) history[i] = history[i] >> 1;
        nodes = 0; seldepth = 0; stopped = false;
        startMs = now();
        // Keep a slice of the clock for the multi-PV pass. Without it the alternatives
        // are null-window bounds and cannot be ranked.
        budget = movetime * (wantSecond ? 0.85 : 0.95);
        secondBudget = movetime * 0.97;
        stopAt = startMs + budget;
        hardAt = startMs + budget * 1.08;      // hard stop, so the multi-PV pass gets its slice
        iterDepth = 1; bestDepth = 0; bestScore = 0; bestMove = 0;
        secondMove = 0; secondScore = 0; prevBest = 0; stableCount = 0; settleDepth = 1;
        lastInfo = null; pvLines = [];
        const legal = legalMoves();
        rootList = legal.map(m => ({ m, score: -INF }));
        phaseName = rootList.length === 0 ? 'done' : 'main';
        if (rootList.length === 1) {
            bestMove = rootList[0].m; bestDepth = 1; settleDepth = 1;
            bestScore = 0; phaseName = 'done';
        }
        return rootList.length;
    }

    // Exact score for the top few moves. The main search scores the non-PV moves
    // with a null window, so those numbers are bounds and not comparable.
    function multiPv(depth, count, limit, rootBest) {
        const res = [];
        const us = side;
        // The best move already has an exact score, so it goes in first. The list then
        // cannot disagree with the move that is actually played.
        if (rootBest) res.push({ m: rootBest, v: bestScore });
        for (let i = 0; i < rootList.length && res.length < count; i++) {
            const m = rootList[i].m;
            if (m === rootBest) continue;
            if (now() >= limit) break;   // clock first: never overrun the budget
            make(m);
            if (attacked(kingSq[us === WHITE ? 0 : 1], us ^ COLOR_MASK)) { unmake(); continue; }
            const v = -search(depth - 1, -INF, INF, 1, false, true);
            unmake();
            if (stopped) break;          // an interrupted search is not a score
            res.push({ m, v });
        }
        const head = (res.length && rootBest && res[0].m === rootBest) ? res.shift() : null;
        res.sort((a, b) => b.v - a.v);
        if (head) res.unshift(head);
        pvLines = res;
        return res;
    }

    function iterate(wantSecond) {
        if (phaseName === 'done') return { done: true };
        if (phaseName === 'second') {
            // Scores for the alternatives, a little shallower than the main search and
            // hard-stopped at the deadline.
            const d = Math.max(3, Math.min(bestDepth - 3, 5));
            const limit = startMs + secondBudget;
            stopAt = hardAt = limit;
            stopped = false;
            multiPv(d, 4, limit, bestMove);
            if (pvLines.length > 1) { secondMove = pvLines[1].m; secondScore = pvLines[1].v; }
            phaseName = 'done';
            return { done: true };
        }

        const prevNodes = nodes;
        let alpha = -INF, beta = INF, delta = 24;
        if (iterDepth >= 4 && Math.abs(bestScore) < MATE_BOUND) {
            alpha = bestScore - delta; beta = bestScore + delta;
        }
        let r = null, attempts = 0;
        while (attempts < 4) {
            stopped = false;
            r = rootSearch(iterDepth, alpha, beta, 0);
            if (!r) { phaseName = 'done'; return { done: true }; }
            if (stopped && bestDepth >= 1) break;
            if (r.score <= alpha) { alpha = Math.max(-INF, alpha - delta * 2); delta *= 2; attempts++; continue; }
            if (r.score >= beta) { beta = Math.min(INF, beta + delta * 2); delta *= 2; attempts++; continue; }
            break;
        }
        if (r && (!stopped || bestDepth === 0) && r.best) {
            if (r.best !== prevBest) { settleDepth = iterDepth; stableCount = 0; }
            else stableCount++;
            prevBest = r.best;
            bestMove = r.best; bestScore = r.score; bestDepth = iterDepth;
            const elapsed = now() - startMs;
            lastInfo = {
                depth: bestDepth, seldepth, score: bestScore,
                nodes, nps: elapsed > 0 ? Math.round(nodes / elapsed * 1000) : 0,
                time: Math.round(elapsed), pv: moveToUci(bestMove)
            };
        }
        iterDepth++;

        const elapsed = now() - startMs;
        const frac = elapsed / budget;
        // Spend the budget. Stopping early because the move looked stable threw away
        // up to a third of every move.
        const outOfTime = stopped || frac > (wantSecond ? 0.94 : 0.99)
            || iterDepth > 64 || Math.abs(bestScore) > MATE_BOUND;

        if (outOfTime) {
            // Take the second pass anyway, worst case it just lists the best move
            if (wantSecond && rootList.length > 1) phaseName = 'second';
            else phaseName = 'done';
        }
        return { done: phaseName === 'done', info: lastInfo, grew: nodes - prevNodes };
    }

    function collect() {
        const whiteToMove = side === WHITE;
        const toWhite = v => whiteToMove ? v : -v;
        function fmt(v) {
            if (v == null) return null;
            if (Math.abs(v) > MATE_BOUND) {
                const plies = MATE - Math.abs(v);
                const n = Math.max(1, Math.ceil(plies / 2));
                return 'M' + (v > 0 ? '' : '-') + n;
            }
            const w = toWhite(v) / 100;
            return (w >= 0 ? '+' : '') + w.toFixed(2);
        }
        if (!bestMove && rootList.length) bestMove = rootList[0].m;
        // Every root move with its score, best first: auto play picks among them
        // instead of always taking the top line. The multi-PV list is exact (same
        // depth), while the root scores of the main search are null-window bounds
        // and only a fallback.
        const arr = [];
        const seen = new Set();
        const pushLine = (m, v) => {
            if (!m || !isFinite(v)) return;
            const uci = moveToUci(m);
            if (seen.has(uci)) return;
            seen.add(uci);
            arr.push({
                uci, cp: v,
                mate: (Math.abs(v) > MATE_BOUND)
                    ? (v > 0 ? 1 : -1) * Math.max(1, Math.ceil((MATE - Math.abs(v)) / 2))
                    : null
            });
        };
        // The move we play goes first, with the score from the deep search
        pushLine(bestMove, bestScore);
        // Only exact multi-PV scores can compete with the best move. The others are
        // upper bounds that tie with it, which turns the pick into a coin flip.
        const alts = pvLines
            .filter(e => e && e.m && e.m !== bestMove && isFinite(e.v))
            .slice()
            .sort((a, b) => b.v - a.v);
        for (const e of alts) pushLine(e.m, e.v);
        const lines = arr;
        const cp = bestMove ? toWhite(bestScore) : 0;
        const goodCp = secondMove ? toWhite(secondScore) : null;
        let gap = null;
        if (secondMove) gap = Math.max(0, bestScore - secondScore);
        else if (rootList.length > 1) gap = Math.max(0, bestScore - rootList[1].score);
        return {
            uci: moveToUci(bestMove),
            eval: fmt(bestScore),
            whiteCp: cp,
            cp: bestScore,
            depth: bestDepth || 1,
            seldepth,
            settleDepth: Math.max(1, settleDepth),
            maxDepth: bestDepth || 1,
            gap,
            goodUci: secondMove ? moveToUci(secondMove) : (rootList.length > 1 ? moveToUci(rootList[1].m) : null),
            goodEval: secondMove ? fmt(secondScore) : null,
            lines,
            nodes,
            nps: lastInfo ? lastInfo.nps : 0,
            time: Math.round(now() - startMs)
        };
    }

    return { setFen, beginSearch, iterate, collect, legalMoves, moveToUci, evaluate,
             perft, fen: toFen, uciList, applyUci, gameResult };
}
    root.NucleusEngine = ENGINE_FACTORY;
    if (typeof module === 'object' && module.exports) module.exports = ENGINE_FACTORY;
})(typeof globalThis !== 'undefined' ? globalThis : this);
