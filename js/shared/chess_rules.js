// Cờ vua thuần: 0x88 internally; public cells are a1=0 … h8=63.
// Authored for Phố Cảng. No engine, tables or opening book dependencies.
export const apiVersion = 1;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const CAPTURE = 1 << 17, EP = 1 << 18, CASTLE = 1 << 19, DOUBLE = 1 << 20;
export const MAX_PLY = 768, MAX_MOVES = 256;
export const KINDS = ' pnbrqk';
const N = new Int8Array([-33, -31, -18, -14, 14, 18, 31, 33]);
const D = new Int8Array([-17, -16, -15, -1, 1, 15, 16, 17]);
const B = new Int8Array([-17, -15, 15, 17]);
const R = new Int8Array([-16, -1, 1, 16]);
const RIGHTS = new Uint8Array(128).fill(15);
RIGHTS[0] = 13; RIGHTS[4] = 12; RIGHTS[7] = 14;
RIGHTS[112] = 7; RIGHTS[116] = 3; RIGHTS[119] = 11;
const ZPIECE = new Uint32Array(12 * 128 * 2), ZRIGHT = new Uint32Array(32), ZEP = new Uint32Array(16), ZSIDE = new Uint32Array(2);
let zseed = 0x70686f63;
function random32() { zseed ^= zseed << 13; zseed ^= zseed >>> 17; zseed ^= zseed << 5; return zseed >>> 0; }
for (const table of [ZPIECE, ZRIGHT, ZEP, ZSIDE]) for (let i = 0; i < table.length; i++) table[i] = random32();
export function mailbox(cell) { return (cell & 7) + ((cell >> 3) << 4); }
export function cellOf(sq) { return (sq & 7) + ((sq >> 4) << 3); }
export function moveFrom(m) { return cellOf(m & 127); }
export function moveTo(m) { return cellOf((m >>> 7) & 127); }
export function promotion(m) { return (m >>> 14) & 7; }
export function squareName(cell) { return String.fromCharCode(97 + (cell & 7)) + ((cell >> 3) + 1); }
export function parseSquare(s) { return /^[a-h][1-8]$/.test(s) ? s.charCodeAt(0) - 97 + (Number(s[1]) - 1) * 8 : -1; }
export function uci(m) { return squareName(moveFrom(m)) + squareName(moveTo(m)) + (promotion(m) ? KINDS[promotion(m)] : ''); }
function encode(from, to, flags = 0, promo = 0) { return from | (to << 7) | flags | (promo << 14); }
function xorPiece(p, piece, sq) {
  const i = (((piece > 0 ? piece - 1 : 5 - piece) * 128 + sq) * 2);
  p.keyLo = (p.keyLo ^ ZPIECE[i]) >>> 0; p.keyHi = (p.keyHi ^ ZPIECE[i + 1]) >>> 0;
}
function xorRights(p, rights) { p.keyLo = (p.keyLo ^ ZRIGHT[rights * 2]) >>> 0; p.keyHi = (p.keyHi ^ ZRIGHT[rights * 2 + 1]) >>> 0; }
function xorEp(p, ep) { if (ep >= 0) { p.keyLo = (p.keyLo ^ ZEP[(ep & 7) * 2]) >>> 0; p.keyHi = (p.keyHi ^ ZEP[(ep & 7) * 2 + 1]) >>> 0; } }

export function fromFEN(fen = START_FEN) {
  if (typeof fen !== 'string' || fen.length > 200) throw new Error('Invalid FEN');
  const fields = fen.trim().split(/\s+/), rows = fields[0].split('/');
  if (fields.length !== 6 || rows.length !== 8 || !/^[wb]$/.test(fields[1]) || !/^(?:-|K?Q?k?q?)$/.test(fields[2]) || !/^\d+$/.test(fields[4]) || !/^[1-9]\d*$/.test(fields[5])) throw new Error('Invalid FEN');
  const p = {
    apiVersion: 1, board: new Int8Array(128), side: fields[1] === 'w' ? 1 : -1, rights: 0, ep: -1, epHash: -1,
    halfmove: Number(fields[4]), fullmove: Number(fields[5]), kings: new Int16Array([-1, -1]), keyLo: 0, keyHi: 0, ply: 0,
    buffers: Array.from({length: MAX_PLY}, () => new Int32Array(MAX_MOVES)),
    undoMove: new Int32Array(MAX_PLY), undoPiece: new Int8Array(MAX_PLY), undoCaptured: new Int8Array(MAX_PLY),
    undoRights: new Uint8Array(MAX_PLY), undoEp: new Int16Array(MAX_PLY), undoEpHash: new Int16Array(MAX_PLY),
    undoHalf: new Uint32Array(MAX_PLY), undoFull: new Uint32Array(MAX_PLY),
    historyLo: new Uint32Array(MAX_PLY + 1), historyHi: new Uint32Array(MAX_PLY + 1)
  };
  if (!Number.isSafeInteger(p.halfmove) || p.halfmove > 1000000 || !Number.isSafeInteger(p.fullmove) || p.fullmove > 1000000) throw new Error('Invalid FEN clocks');
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const c of rows[7 - r]) {
      if (/[1-8]/.test(c)) { f += Number(c); continue; }
      const kind = KINDS.indexOf(c.toLowerCase());
      if (kind < 1 || f >= 8) throw new Error('Invalid FEN board');
      const side = c === c.toUpperCase() ? 1 : -1, sq = r * 16 + f++;
      p.board[sq] = side * kind;
      if (kind === KING) { const k = side === 1 ? 0 : 1; if (p.kings[k] >= 0) throw new Error('Duplicate king'); p.kings[k] = sq; }
    }
    if (f !== 8) throw new Error('Invalid FEN rank');
  }
  if (p.kings[0] < 0 || p.kings[1] < 0) throw new Error('Missing king');
  for (let i = 0; i < 4; i++) if (fields[2].includes('KQkq'[i])) p.rights |= 1 << i;
  if (fields[3] !== '-') {
    const c = parseSquare(fields[3]);
    if (c < 0 || (c >> 3) !== (p.side === 1 ? 5 : 2) || p.board[mailbox(c)]) throw new Error('Invalid FEN ep');
    p.ep = mailbox(c);
  }
  for (let sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } if (p.board[sq]) xorPiece(p, p.board[sq], sq); }
  xorRights(p, p.rights);
  if (p.side === -1) { p.keyLo = (p.keyLo ^ ZSIDE[0]) >>> 0; p.keyHi = (p.keyHi ^ ZSIDE[1]) >>> 0; }
  p.epHash = legalEpSquare(p); xorEp(p, p.epHash);
  p.historyLo[0] = p.keyLo; p.historyHi[0] = p.keyHi;
  return p;
}
export function toFEN(p) {
  let board = '';
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const v = p.board[r * 16 + f];
      if (!v) { empty++; continue; }
      if (empty) { board += empty; empty = 0; }
      const c = KINDS[Math.abs(v)]; board += v > 0 ? c.toUpperCase() : c;
    }
    if (empty) board += empty;
    if (r) board += '/';
  }
  let rights = ''; for (let i = 0; i < 4; i++) if (p.rights & (1 << i)) rights += 'KQkq'[i];
  return board + ' ' + (p.side === 1 ? 'w' : 'b') + ' ' + (rights || '-') + ' ' + (p.ep < 0 ? '-' : squareName(cellOf(p.ep))) + ' ' + p.halfmove + ' ' + p.fullmove;
}
export function zobrist(p) { return p.keyHi.toString(16).padStart(8, '0') + p.keyLo.toString(16).padStart(8, '0'); }

export function attacked(p, sq, side) {
  const b = p.board, step = side * 16;
  let at = sq - step - 1;
  if (!(at & 0x88) && b[at] === side) return true;
  at = sq - step + 1;
  if (!(at & 0x88) && b[at] === side) return true;
  for (let i = 0; i < 8; i++) { at = sq + N[i]; if (!(at & 0x88) && b[at] === side * KNIGHT) return true; }
  for (let i = 0; i < 8; i++) {
    at = sq + D[i];
    if (!(at & 0x88) && b[at] === side * KING) return true;
    while (!(at & 0x88)) {
      const v = b[at];
      if (v) { if (v * side > 0 && (Math.abs(v) === QUEEN || Math.abs(v) === (Math.abs(D[i]) === 1 || Math.abs(D[i]) === 16 ? ROOK : BISHOP))) return true; break; }
      at += D[i];
    }
  }
  return false;
}
export function inCheck(p, side = p.side) { return attacked(p, p.kings[side === 1 ? 0 : 1], -side); }
// EP is hashed only if at least one EP capture survives the king-attack test.
// In particular removing both pawns can uncover a horizontal rook attack.
function legalEpSquare(p) {
  if (p.ep < 0) return -1;
  const ep = p.ep, cap = ep - p.side * 16, b = p.board;
  if (b[ep] || b[cap] !== -p.side) return -1;
  for (let d = -1; d <= 1; d += 2) {
    const from = cap + d;
    if ((from & 0x88) || b[from] !== p.side) continue;
    b[from] = 0; b[cap] = 0; b[ep] = p.side;
    const valid = !inCheck(p);
    b[from] = p.side; b[cap] = -p.side; b[ep] = 0;
    if (valid) return ep;
  }
  return -1;
}
function pawnMove(out, n, from, to, flags) {
  if ((to >> 4) === 0 || (to >> 4) === 7) {
    out[n++] = encode(from, to, flags, QUEEN); out[n++] = encode(from, to, flags, ROOK);
    out[n++] = encode(from, to, flags, BISHOP); out[n++] = encode(from, to, flags, KNIGHT);
  } else out[n++] = encode(from, to, flags);
  return n;
}
// No allocation: the caller owns the preallocated buffer at the current ply.
export function generate(p, tactical = false) {
  const b = p.board, side = p.side, out = p.buffers[p.ply]; let n = 0;
  for (let from = 0; from < 128; from++) {
    if (from & 0x88) { from += 7; continue; }
    const v = b[from]; if (v * side <= 0) continue;
    const k = Math.abs(v);
    if (k === PAWN) {
      const step = side * 16, to = from + step;
      if (!(to & 0x88) && !b[to]) {
        if (!tactical || (to >> 4) === 0 || (to >> 4) === 7) n = pawnMove(out, n, from, to, 0);
        if (!tactical && (from >> 4) === (side === 1 ? 1 : 6) && !b[to + step]) out[n++] = encode(from, to + step, DOUBLE);
      }
      for (let d = -1; d <= 1; d += 2) {
        const target = to + d; if (target & 0x88) continue;
        if (b[target] * side < 0 && Math.abs(b[target]) !== KING) n = pawnMove(out, n, from, target, CAPTURE);
        else if (target === p.ep && !b[target] && b[target - step] === -side) out[n++] = encode(from, target, CAPTURE | EP);
      }
      continue;
    }
    const dirs = k === KNIGHT ? N : k === BISHOP ? B : k === ROOK ? R : D;
    const slide = k !== KNIGHT && k !== KING;
    for (let i = 0; i < dirs.length; i++) {
      let to = from + dirs[i];
      while (!(to & 0x88)) {
        const target = b[to]; if (target * side > 0 || Math.abs(target) === KING) break;
        if (target || !tactical) out[n++] = encode(from, to, target ? CAPTURE : 0);
        if (target || !slide) break; to += dirs[i];
      }
    }
    if (k === KING && !tactical) {
      const home = side === 1 ? 4 : 116, shift = side === 1 ? 0 : 2;
      if (from === home && !attacked(p, home, -side)) {
        if ((p.rights & (1 << shift)) && b[home + 3] === side * ROOK && !b[home + 1] && !b[home + 2] && !attacked(p, home + 1, -side) && !attacked(p, home + 2, -side)) out[n++] = encode(home, home + 2, CASTLE);
        if ((p.rights & (2 << shift)) && b[home - 4] === side * ROOK && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(p, home - 1, -side) && !attacked(p, home - 2, -side)) out[n++] = encode(home, home - 2, CASTLE);
      }
    }
  }
  return n;
}
export function make(p, m) {
  const ply = p.ply, from = m & 127, to = (m >>> 7) & 127, b = p.board, v = b[from], side = p.side;
  const capSq = m & EP ? to - side * 16 : to, captured = b[capSq], promo = promotion(m);
  p.undoMove[ply] = m; p.undoPiece[ply] = v; p.undoCaptured[ply] = captured;
  p.undoRights[ply] = p.rights; p.undoEp[ply] = p.ep; p.undoEpHash[ply] = p.epHash;
  p.undoHalf[ply] = p.halfmove; p.undoFull[ply] = p.fullmove;
  xorRights(p, p.rights); xorEp(p, p.epHash); xorPiece(p, v, from);
  if (captured) { xorPiece(p, captured, capSq); b[capSq] = 0; }
  b[from] = 0; b[to] = promo ? side * promo : v; xorPiece(p, b[to], to);
  if (Math.abs(v) === KING) p.kings[side === 1 ? 0 : 1] = to;
  if (m & CASTLE) {
    const rookFrom = to > from ? from + 3 : from - 4, rookTo = to > from ? from + 1 : from - 1;
    b[rookFrom] = 0; b[rookTo] = side * ROOK; xorPiece(p, side * ROOK, rookFrom); xorPiece(p, side * ROOK, rookTo);
  }
  p.rights &= RIGHTS[from] & RIGHTS[to];
  p.ep = m & DOUBLE ? from + side * 16 : -1;
  p.halfmove = captured || Math.abs(v) === PAWN ? 0 : p.halfmove + 1;
  if (side === -1) p.fullmove++;
  p.side = -side;
  p.keyLo = (p.keyLo ^ ZSIDE[0]) >>> 0; p.keyHi = (p.keyHi ^ ZSIDE[1]) >>> 0;
  xorRights(p, p.rights); p.epHash = legalEpSquare(p); xorEp(p, p.epHash);
  p.ply = ply + 1; p.historyLo[p.ply] = p.keyLo; p.historyHi[p.ply] = p.keyHi;
}
export function unmake(p) {
  const ply = --p.ply, m = p.undoMove[ply], from = m & 127, to = (m >>> 7) & 127, v = p.undoPiece[ply];
  p.side = -p.side;
  p.board[to] = 0; p.board[from] = v;
  p.board[m & EP ? to - p.side * 16 : to] = p.undoCaptured[ply];
  if (Math.abs(v) === KING) p.kings[p.side === 1 ? 0 : 1] = from;
  if (m & CASTLE) {
    const rookFrom = to > from ? from + 3 : from - 4, rookTo = to > from ? from + 1 : from - 1;
    p.board[rookFrom] = p.side * ROOK; p.board[rookTo] = 0;
  }
  p.rights = p.undoRights[ply]; p.ep = p.undoEp[ply]; p.epHash = p.undoEpHash[ply];
  p.halfmove = p.undoHalf[ply]; p.fullmove = p.undoFull[ply]; p.keyLo = p.historyLo[ply]; p.keyHi = p.historyHi[ply];
  return m;
}
export function generateLegal(p, tactical = false) {
  const n = generate(p, tactical), out = p.buffers[p.ply], side = p.side; let count = 0;
  for (let i = 0; i < n; i++) { const m = out[i]; make(p, m); const valid = !inCheck(p, side); unmake(p); if (valid) out[count++] = m; }
  return count;
}
export function legalMoves(p) { const n = generateLegal(p); return Array.from(p.buffers[p.ply].subarray(0, n)); }
export function repetition(p, required = 3) {
  let count = 1; const end = Math.max(0, p.ply - p.halfmove);
  for (let i = p.ply - 2; i >= end; i -= 2) if (p.historyLo[i] === p.keyLo && p.historyHi[i] === p.keyHi && ++count >= required) return true;
  return false;
}
export function insufficient(p) {
  let minors = 0, knights = 0, bishopColour = -1;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const k = Math.abs(p.board[sq]); if (!k || k === KING) continue;
    if (k === PAWN || k === ROOK || k === QUEEN) return false;
    minors++; if (k === KNIGHT) knights++;
    else { const colour = ((sq & 7) + (sq >> 4)) & 1; if (bishopColour === -1) bishopColour = colour; else if (bishopColour !== colour) bishopColour = 2; }
  }
  return minors <= 1 || (!knights && bishopColour !== 2);
}
// Possibility of mate (cooperation allowed), not ability to FORCE mate.
// A lone minor cannot mate a bare king; an enemy blocking piece may permit it.
export function canMate(p, side) {
  if (insufficient(p)) return false;
  let own = 0, knights = 0, colours = 0, enemySupport = false, enemyPawnKnight = false, enemyBishopColours = 0;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const v = p.board[sq], k = Math.abs(v); if (!v || k === KING) continue;
    if (v * side < 0) {
      if (k !== QUEEN) enemySupport = true;
      if (k === PAWN || k === KNIGHT) enemyPawnKnight = true;
      if (k === BISHOP) enemyBishopColours |= 1 << (((sq & 7) + (sq >> 4)) & 1);
      continue;
    }
    if (k === PAWN || k === ROOK || k === QUEEN) return true;
    own++; if (k === KNIGHT) knights++; else colours |= 1 << (((sq & 7) + (sq >> 4)) & 1);
  }
  if (!own) return false;
  if (knights) return knights >= 2 || !!colours || enemySupport;
  return colours === 3 || enemyPawnKnight || !!(enemyBishopColours & (3 ^ colours));
}
export function status(p) {
  const count = generateLegal(p);
  if (!count) return inCheck(p) ? {apiVersion: 1, over: true, outcome: p.side === 1 ? 'black' : 'white', reason: 'checkmate'} : {apiVersion: 1, over: true, outcome: 'draw', reason: 'stalemate'};
  let reason = null;
  if (insufficient(p)) reason = 'insufficient'; else if (repetition(p)) reason = 'threefold'; else if (p.halfmove >= 100) reason = 'fifty';
  return {apiVersion: 1, over: !!reason, outcome: reason ? 'draw' : null, reason};
}
export function perft(p, depth) {
  if (depth === 0) return 1;
  const n = generateLegal(p), out = p.buffers[p.ply]; if (depth === 1) return n;
  let total = 0;
  for (let i = 0; i < n; i++) { make(p, out[i]); total += perft(p, depth - 1); unmake(p); }
  return total;
}

// Notation is deliberately outside the allocation-free search path.
export function san(p, m, moves = legalMoves(p)) {
  if (!moves.includes(m)) return null;
  const from = m & 127, to = (m >>> 7) & 127, kind = Math.abs(p.board[from]);
  let text;
  if (m & CASTLE) text = to > from ? 'O-O' : 'O-O-O';
  else {
    text = kind === PAWN ? (m & CAPTURE ? squareName(moveFrom(m))[0] : '') : KINDS[kind].toUpperCase();
    if (kind !== PAWN) {
      let other = false, sameFile = false, sameRank = false;
      for (const candidate of moves) {
        const origin = candidate & 127;
        if (candidate !== m && ((candidate >>> 7) & 127) === to && p.board[origin] === p.board[from]) {
          other = true; if ((origin & 7) === (from & 7)) sameFile = true; if ((origin >> 4) === (from >> 4)) sameRank = true;
        }
      }
      if (other) text += !sameFile ? squareName(moveFrom(m))[0] : !sameRank ? squareName(moveFrom(m))[1] : squareName(moveFrom(m));
    }
    if (m & CAPTURE) text += 'x';
    text += squareName(moveTo(m));
    if (promotion(m)) text += '=' + KINDS[promotion(m)].toUpperCase();
  }
  make(p, m);
  if (inCheck(p)) text += generateLegal(p) ? '+' : '#';
  unmake(p);
  return text;
}
export function parseMove(p, input) {
  if (typeof input !== 'string' || input.length > 40) return null;
  let text = input.trim().replace(/0/g, 'O').replace(/\s*e\.?p\.?$/i, '');
  // Uppercase aliases only: lowercase b always denotes the b-file pawn.
  const alias = {V: 'K', H: 'Q', X: 'R', T: 'B', M: 'N'};
  if (alias[text[0]]) text = alias[text[0]] + text.slice(1);
  text = text.replace(/=([VHXTM])/g, (_, c) => '=' + (alias[c] || c));
  const moves = legalMoves(p);
  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(text)) {
    const normal = text.toLowerCase(); return moves.find(m => uci(m) === normal) ?? null;
  }
  if (/^O-O(?:-O)?[+#]?$/.test(text)) {
    const candidates = moves.filter(m => (m & CASTLE) && (((m >>> 7) & 127) > (m & 127)) === !text.startsWith('O-O-O'));
    const m = candidates[0]; if (!m) return null;
    const suffix = text.slice(-1); return suffix === '+' || suffix === '#' ? (san(p, m, moves).endsWith(suffix) ? m : null) : m;
  }
  const match = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=?([QRBN]))?([+#])?$/.exec(text);
  if (!match) return null;
  const kind = match[1] ? KINDS.indexOf(match[1].toLowerCase()) : PAWN, dest = parseSquare(match[5]);
  const candidates = moves.filter(m => Math.abs(p.board[m & 127]) === kind && moveTo(m) === dest &&
    (!match[2] || (m & 7) === match[2].charCodeAt(0) - 97) && (!match[3] || ((m & 127) >> 4) === Number(match[3]) - 1) &&
    !!(m & CAPTURE) === !!match[4] && promotion(m) === (match[6] ? KINDS.indexOf(match[6].toLowerCase()) : 0));
  if (candidates.length !== 1) return null;
  const m = candidates[0];
  if (match[7]) { const actual = san(p, m, moves); if (match[7] === '#' ? !actual.endsWith('#') : !/[+#]$/.test(actual)) return null; }
  return m;
}
const VI_NAMES = ['', 'Tốt', 'Mã', 'Tượng', 'Xe', 'Hậu', 'Vua'];
const EN_NAMES = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
export function spoken(p, m, lang = 'vi') {
  const vi = lang !== 'en', names = vi ? VI_NAMES : EN_NAMES;
  const k = Math.abs(p.board[m & 127]); let text;
  if (m & CASTLE) text = ((m >>> 7) & 127) > (m & 127) ? (vi ? 'Nhập thành cánh Vua' : 'Castle kingside') : (vi ? 'Nhập thành cánh Hậu' : 'Castle queenside');
  else text = names[k] + ' ' + (m & CAPTURE ? squareName(moveFrom(m)) + (vi ? ' ăn ' : ' takes ') : '') + squareName(moveTo(m));
  if (promotion(m)) text += (vi ? ', Phong ' : ', Promote to ') + names[promotion(m)];
  make(p, m); if (inCheck(p)) text += vi ? ', Chiếu' : ', Check'; unmake(p);
  return text;
}
export function attacksFrom(p, from, target) {
  const v = p.board[from], kind = Math.abs(v), side = v > 0 ? 1 : -1, delta = target - from;
  if (kind === PAWN) return delta === side * 16 - 1 || delta === side * 16 + 1;
  if (kind === KNIGHT) return N.includes(delta);
  if (kind === KING) return D.includes(delta);
  const dirs = kind === BISHOP ? B : kind === ROOK ? R : D;
  for (let i = 0; i < dirs.length; i++) {
    let sq = from + dirs[i];
    while (!(sq & 0x88)) { if (sq === target) return true; if (p.board[sq]) break; sq += dirs[i]; }
  }
  return false;
}
export function checkInfo(p, preferredCell = -1) {
  if (!inCheck(p)) return null;
  const king = p.kings[p.side === 1 ? 0 : 1]; let from = -1;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    if (p.board[sq] * p.side < 0 && attacksFrom(p, sq, king)) { if (from < 0) from = sq; if (cellOf(sq) === preferredCell) { from = sq; break; } }
  }
  const path = [cellOf(from)];
  if (Math.abs(p.board[from]) === KNIGHT) {
    const df = (king & 7) - (from & 7), dr = (king >> 4) - (from >> 4);
    path.push(cellOf(from + (Math.abs(df) === 2 ? df : dr * 16)));
  }
  path.push(cellOf(king));
  return {apiVersion: 1, kingCell: cellOf(king), path};
}
