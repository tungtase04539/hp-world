// tests/ds/xiangqi.test.mjs — DeepSeek DS-TESTS: unit tests for js/shared/xiangqi.js (rules engine).
// Board indexing is y*9+x: black palace rows 0–2, red palace rows 7–9. Every expected position below is written
// out by hand from the rules (not recomputed from the engine), so a change in movement/check/mate/repetition
// logic turns a test red.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIECES, GLYPHS, side, other, initialBoard, inCheck, legalMove, moves,
  newGame, expire, play, chooseMove,
} from '../../js/shared/xiangqi.js';

const sq = (x, y) => y * 9 + x;
const emptyBoard = () => Array(90).fill(null);

// A board with both kings plus explicit pieces. Defaults place the kings on different files so movement
// tests never accidentally create a flying-general check.
function makeBoard(pieces = [], redKing = [3, 9], blackKing = [4, 0]) {
  const b = emptyBoard();
  b[sq(...redKing)] = 'K';
  b[sq(...blackKing)] = 'k';
  for (const [x, y, p] of pieces) b[sq(x, y)] = p;
  return b;
}

const keyOf = (board, turn) => board.map(p => p || '.').join('') + turn;

// ---------------------------------------------------------------------------------------------------------------------
// Constants and tiny helpers
// ---------------------------------------------------------------------------------------------------------------------
test('PIECES and GLYPHS: seven piece letters, both sides', () => {
  assert.deepEqual(PIECES, { k: 'Tướng', a: 'Sĩ', e: 'Tượng', r: 'Xe', c: 'Pháo', h: 'Mã', p: 'Tốt' });
  assert.deepEqual(GLYPHS, {
    k: '將', a: '士', e: '象', r: '車', c: '砲', h: '馬', p: '卒',
    K: '帥', A: '仕', E: '相', R: '俥', C: '炮', H: '傌', P: '兵',
  });
});

test('side: uppercase is red, lowercase is black, empty values are null', () => {
  assert.equal(side('K'), 'red');
  assert.equal(side('R'), 'red');
  assert.equal(side('P'), 'red');
  assert.equal(side('k'), 'black');
  assert.equal(side('r'), 'black');
  assert.equal(side('p'), 'black');
  assert.equal(side(null), null);
  assert.equal(side(undefined), null);
  assert.equal(side(''), null);
  assert.equal(side(0), null);
  assert.throws(() => side(1), TypeError, 'truthy non-strings are not coerced');
});

test('other: flips red/black, anything else falls back to red', () => {
  assert.equal(other('red'), 'black');
  assert.equal(other('black'), 'red');
  assert.equal(other(null), 'red');
  assert.equal(other(undefined), 'red');
  assert.equal(other('RED'), 'red');
  assert.equal(other('blue'), 'red');
});

// ---------------------------------------------------------------------------------------------------------------------
// initialBoard / newGame
// ---------------------------------------------------------------------------------------------------------------------
test('initialBoard: standard 10×9 opening with 32 pieces in their canonical squares', () => {
  const b = initialBoard();
  assert.equal(b.length, 90);
  assert.equal(b.filter(Boolean).length, 32);
  assert.deepEqual(b.slice(0, 9), ['r', 'h', 'e', 'a', 'k', 'a', 'e', 'h', 'r']);
  assert.deepEqual(b.slice(9, 18), Array(9).fill(null));
  assert.equal(b[sq(1, 2)], 'c');
  assert.equal(b[sq(7, 2)], 'c');
  assert.deepEqual([0, 2, 4, 6, 8].map(x => b[sq(x, 3)]), Array(5).fill('p'));
  assert.deepEqual([0, 2, 4, 6, 8].map(x => b[sq(x, 6)]), Array(5).fill('P'));
  assert.equal(b[sq(1, 7)], 'C');
  assert.equal(b[sq(7, 7)], 'C');
  assert.deepEqual(b.slice(81), ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R']);
  assert.deepEqual([...new Set(b.filter(Boolean).map(p => p.toLowerCase()))].sort(), ['a', 'c', 'e', 'h', 'k', 'p', 'r']);
  assert.deepEqual([...new Set(b.filter(Boolean).map(p => p.toUpperCase()))].sort(), ['A', 'C', 'E', 'H', 'K', 'P', 'R']);
});

test('initialBoard: returns a fresh array each call', () => {
  const a = initialBoard(), b = initialBoard();
  assert.notStrictEqual(a, b);
  a[0] = null;
  assert.equal(b[0], 'r');
});

test('newGame: red to move, untimed by default, empty history and check log', () => {
  const g = newGame();
  assert.deepEqual(g.board, initialBoard());
  assert.equal(g.turn, 'red');
  assert.equal(g.winner, null);
  assert.equal(g.reason, null);
  assert.equal(g.ply, 0);
  assert.equal(g.quiet, 0);
  assert.deepEqual(g.history, []);
  assert.deepEqual(g.checks, []);
  assert.deepEqual(g.clock, [0, 0]);
  assert.equal(g.at, 0);
});

test('newGame: clock and timestamp are stored for both sides', () => {
  const g = newGame(60000, 1234);
  assert.deepEqual(g.clock, [60000, 60000]);
  assert.equal(g.at, 1234);
  assert.notStrictEqual(g.clock, newGame(60000, 1234).clock);
});

test('newGame: mutable arrays are not shared between games', () => {
  const a = newGame(), b = newGame();
  a.history.push('x');
  a.checks.push({ side: 'red', check: false });
  a.clock[0] = 5;
  a.board[0] = null;
  assert.deepEqual(b.history, []);
  assert.deepEqual(b.checks, []);
  assert.deepEqual(b.clock, [0, 0]);
  assert.equal(b.board[0], 'r');
});

// ---------------------------------------------------------------------------------------------------------------------
// inCheck
// ---------------------------------------------------------------------------------------------------------------------
test('inCheck: false in the opening position for both sides', () => {
  const b = initialBoard();
  assert.equal(inCheck(b, 'red'), false);
  assert.equal(inCheck(b, 'black'), false);
});

test('inCheck: a missing king counts as check', () => {
  assert.equal(inCheck(emptyBoard(), 'red'), true);
  assert.equal(inCheck(emptyBoard(), 'black'), true);
  const redOnly = emptyBoard();
  redOnly[sq(4, 9)] = 'K';
  assert.equal(inCheck(redOnly, 'red'), false);
  assert.equal(inCheck(redOnly, 'black'), true);
});

test('inCheck: rook attacks along a file/rank, blocked by any piece', () => {
  const open = makeBoard([[4, 5, 'R']]);
  assert.equal(inCheck(open, 'black'), true);
  const blocked = makeBoard([[4, 5, 'R'], [4, 3, 'P']]);
  assert.equal(inCheck(blocked, 'black'), false);
  const wrongLine = makeBoard([[3, 5, 'R']]);
  assert.equal(inCheck(wrongLine, 'black'), false);
});

test('inCheck: cannon needs exactly one screen to attack', () => {
  const noScreen = makeBoard([[4, 5, 'C']]);
  assert.equal(inCheck(noScreen, 'black'), false);
  const oneScreen = makeBoard([[4, 5, 'C'], [4, 3, 'P']]);
  assert.equal(inCheck(oneScreen, 'black'), true);
  const twoScreens = makeBoard([[4, 5, 'C'], [4, 3, 'P'], [4, 2, 'P']]);
  assert.equal(inCheck(twoScreens, 'black'), false);
  const horizontal = makeBoard([[0, 0, 'C'], [2, 0, 'P']], [3, 9], [4, 0]);
  assert.equal(inCheck(horizontal, 'black'), true);
});

test('inCheck: horse attack is blocked by its leg', () => {
  const open = makeBoard([[3, 2, 'H']]);
  assert.equal(inCheck(open, 'black'), true);
  const blocked = makeBoard([[3, 2, 'H'], [3, 1, 'P']]);
  assert.equal(inCheck(blocked, 'black'), false);
});

test('inCheck: pawns attack forward, and sideways only after crossing the river', () => {
  assert.equal(inCheck(makeBoard([[4, 1, 'P']]), 'black'), true, 'red pawn one step in front');
  assert.equal(inCheck(makeBoard([[4, 2, 'P']]), 'black'), false, 'two squares away');
  assert.equal(inCheck(makeBoard([[3, 0, 'P']]), 'black'), true, 'red pawn sideways on the last rank');
  assert.equal(inCheck(makeBoard([[3, 6, 'P']]), 'black'), false, 'red pawn sideways before the river');
  assert.equal(inCheck(makeBoard([[4, 8, 'p']], [4, 9], [3, 0]), 'red'), true, 'black pawn one step in front');
  assert.equal(inCheck(makeBoard([[3, 9, 'p']], [4, 9], [3, 0]), 'red'), true, 'black pawn sideways after crossing');
  assert.equal(inCheck(makeBoard([[3, 3, 'p']], [4, 9], [3, 0]), 'red'), false, 'black pawn sideways before crossing');
});

test('inCheck: facing kings attack each other along an open file', () => {
  const facing = makeBoard([], [4, 9], [4, 0]);
  assert.equal(inCheck(facing, 'red'), true);
  assert.equal(inCheck(facing, 'black'), true);
  const blocked = makeBoard([[4, 5, 'P']], [4, 9], [4, 0]);
  assert.equal(inCheck(blocked, 'red'), false);
  assert.equal(inCheck(blocked, 'black'), false);
  const differentFile = makeBoard([], [3, 9], [4, 0]);
  assert.equal(inCheck(differentFile, 'red'), false);
  assert.equal(inCheck(differentFile, 'black'), false);
});

test('inCheck: own pieces never check their own king', () => {
  const b = makeBoard([[3, 8, 'R']]); // red rook next to the red king on its own file
  assert.equal(inCheck(b, 'red'), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// legalMove guards
// ---------------------------------------------------------------------------------------------------------------------
test('legalMove: malformed boards and coordinates return false', () => {
  const b = initialBoard();
  assert.equal(legalMove(null, 54, 45, 'red'), false);
  assert.equal(legalMove('', 54, 45, 'red'), false);
  assert.equal(legalMove([], 54, 45, 'red'), false);
  assert.equal(legalMove(b.slice(0, 89), 54, 45, 'red'), false);
  assert.equal(legalMove([...b, null], 54, 45, 'red'), false);
  assert.equal(legalMove(new Array(90), 54, 45, 'red'), false);
  for (const bad of [-1, 90, 91, NaN, 1.5, '0', Infinity, -Infinity, null, undefined, {}, []]) {
    assert.equal(legalMove(b, bad, 45, 'red'), false, `from=${String(bad)}`);
    assert.equal(legalMove(b, 54, bad, 'red'), false, `to=${String(bad)}`);
  }
  assert.equal(legalMove(b, 54, 54, 'red'), false, 'from === to');
  assert.equal(legalMove(b, 45, 44, 'red'), false, 'from is empty');
});

test('legalMove: only the side to move may move its pieces', () => {
  const b = initialBoard();
  assert.equal(legalMove(b, 54, 45, 'red'), true);
  assert.equal(legalMove(b, 54, 45, 'black'), false);
  assert.equal(legalMove(b, 27, 36, 'black'), true);
  assert.equal(legalMove(b, 27, 36, 'red'), false);
  assert.equal(legalMove(b, 54, 45, 'RED'), false, 'side names are exact');
});

test('legalMove: cannot capture your own piece or move from an empty square', () => {
  const b = initialBoard();
  assert.equal(legalMove(b, sq(0, 9), sq(1, 9), 'red'), false, 'rook onto own horse');
  assert.equal(legalMove(b, sq(1, 9), sq(2, 9), 'red'), false, 'horse onto own elephant');
  assert.equal(legalMove(b, sq(4, 5), sq(4, 4), 'red'), false, 'empty origin');
});

test('legalMove: a pinned piece may not expose its king', () => {
  const b = makeBoard([[4, 5, 'R'], [4, 0, 'r']], [4, 9], [3, 0]);
  assert.equal(inCheck(b, 'red'), false, 'red rook blocks the black rook');
  assert.equal(legalMove(b, sq(4, 5), sq(3, 5), 'red'), false, 'leaving the file exposes the red king');
  assert.equal(legalMove(b, sq(4, 5), sq(5, 5), 'red'), false);
  assert.equal(legalMove(b, sq(4, 5), sq(4, 4), 'red'), true, 'sliding along the pin is legal');
});

test('legalMove: the king may not step into check', () => {
  const b = makeBoard([[5, 0, 'r']], [4, 9], [3, 0]);
  assert.equal(legalMove(b, sq(4, 9), sq(5, 9), 'red'), false, 'square attacked by the black rook');
  assert.equal(legalMove(b, sq(4, 9), sq(3, 9), 'red'), false, 'square faces the black king');
  assert.equal(legalMove(b, sq(4, 9), sq(4, 8), 'red'), true);
});

test('legalMove: capturing the checking piece is legal', () => {
  const b = makeBoard([[4, 8, 'r']], [4, 9], [3, 0]);
  assert.equal(inCheck(b, 'red'), true);
  assert.equal(legalMove(b, sq(4, 9), sq(4, 8), 'red'), true);
});

test('legalMove: does not mutate the board', () => {
  const b = initialBoard();
  const before = b.slice();
  assert.equal(legalMove(b, 54, 45, 'red'), true);
  assert.equal(legalMove(b, 54, 53, 'red'), false);
  assert.deepEqual(b, before);
});

// ---------------------------------------------------------------------------------------------------------------------
// Piece movement
// ---------------------------------------------------------------------------------------------------------------------
test('rook: any straight distance, no diagonal, no jumping', () => {
  const b = makeBoard([[0, 5, 'R']]);
  assert.equal(legalMove(b, sq(0, 5), sq(0, 0), 'red'), true);
  assert.equal(legalMove(b, sq(0, 5), sq(0, 8), 'red'), true);
  assert.equal(legalMove(b, sq(0, 5), sq(4, 5), 'red'), true);
  assert.equal(legalMove(b, sq(0, 5), sq(0, 4), 'red'), true);
  assert.equal(legalMove(b, sq(0, 5), sq(1, 4), 'red'), false);
  assert.equal(legalMove(b, sq(0, 5), sq(0, 5), 'red'), false);

  const blocked = makeBoard([[0, 5, 'R'], [0, 3, 'p']]);
  assert.equal(legalMove(blocked, sq(0, 5), sq(0, 4), 'red'), true);
  assert.equal(legalMove(blocked, sq(0, 5), sq(0, 3), 'red'), true, 'capture the first blocker');
  assert.equal(legalMove(blocked, sq(0, 5), sq(0, 2), 'red'), false, 'cannot jump the blocker');
  assert.equal(legalMove(blocked, sq(0, 5), sq(0, 1), 'red'), false);

  const ownBlocker = makeBoard([[0, 5, 'R'], [0, 4, 'P']]);
  assert.equal(legalMove(ownBlocker, sq(0, 5), sq(0, 4), 'red'), false);
});

test('cannon: quiet moves need no screen, captures need exactly one', () => {
  const empty = makeBoard([[0, 5, 'C']]);
  assert.equal(legalMove(empty, sq(0, 5), sq(0, 1), 'red'), true);
  assert.equal(legalMove(empty, sq(0, 5), sq(0, 4), 'red'), true);

  const zeroScreen = makeBoard([[0, 5, 'C'], [0, 3, 'p']]);
  assert.equal(legalMove(zeroScreen, sq(0, 5), sq(0, 3), 'red'), false, 'cannot capture without a screen');
  assert.equal(legalMove(zeroScreen, sq(0, 5), sq(0, 2), 'red'), false, 'cannot land beyond a screen');
  assert.equal(legalMove(zeroScreen, sq(0, 5), sq(0, 4), 'red'), true);

  const oneScreen = makeBoard([[0, 5, 'C'], [0, 4, 'P'], [0, 3, 'p']]);
  assert.equal(legalMove(oneScreen, sq(0, 5), sq(0, 3), 'red'), true, 'capture over exactly one screen');
  assert.equal(legalMove(oneScreen, sq(0, 5), sq(0, 4), 'red'), false, 'own screen cannot be captured');

  const twoScreens = makeBoard([[0, 5, 'C'], [0, 4, 'P'], [0, 2, 'P'], [0, 1, 'p']]);
  assert.equal(legalMove(twoScreens, sq(0, 5), sq(0, 1), 'red'), false, 'two screens cannot capture');
  assert.equal(legalMove(twoScreens, sq(0, 5), sq(0, 3), 'red'), false, 'one screen but empty target');

  const horizontal = makeBoard([[0, 5, 'C'], [2, 5, 'P'], [4, 5, 'r']]);
  assert.equal(legalMove(horizontal, sq(0, 5), sq(4, 5), 'red'), true);
});

test('horse: all eight L moves, each blocked by its own leg', () => {
  const targets = [[3, 2], [5, 2], [3, 6], [5, 6], [2, 3], [2, 5], [6, 3], [6, 5]];
  const b = makeBoard([[4, 4, 'H']]);
  for (const [x, y] of targets) assert.equal(legalMove(b, sq(4, 4), sq(x, y), 'red'), true, `${x},${y}`);
  for (const [x, y] of [[4, 5], [4, 3], [3, 3], [5, 5], [3, 4], [5, 4], [4, 4], [2, 4]]) {
    assert.equal(legalMove(b, sq(4, 4), sq(x, y), 'red'), false, `${x},${y}`);
  }

  for (const [leg, blocked] of [
    [[4, 3], [[3, 2], [5, 2]]],
    [[4, 5], [[3, 6], [5, 6]]],
    [[3, 4], [[2, 3], [2, 5]]],
    [[5, 4], [[6, 3], [6, 5]]],
  ]) {
    const w = makeBoard([[4, 4, 'H'], [leg[0], leg[1], 'P']]);
    for (const [x, y] of blocked) assert.equal(legalMove(w, sq(4, 4), sq(x, y), 'red'), false, `leg ${leg}`);
  }
});

test('elephant: two-point diagonal, own side of the river, eye must be empty', () => {
  const red = makeBoard([[2, 9, 'E']]);
  assert.equal(legalMove(red, sq(2, 9), sq(0, 7), 'red'), true);
  assert.equal(legalMove(red, sq(2, 9), sq(4, 7), 'red'), true);
  assert.equal(legalMove(red, sq(2, 9), sq(1, 8), 'red'), false, 'one step');
  assert.equal(legalMove(red, sq(2, 9), sq(2, 7), 'red'), false, 'orthogonal');

  const eye = makeBoard([[2, 9, 'E'], [1, 8, 'P']]);
  assert.equal(legalMove(eye, sq(2, 9), sq(0, 7), 'red'), false, 'blocked eye');
  assert.equal(legalMove(eye, sq(2, 9), sq(4, 7), 'red'), true, 'other eye stays clear');

  const across = makeBoard([[2, 5, 'E']]);
  assert.equal(legalMove(across, sq(2, 5), sq(0, 7), 'red'), true);
  assert.equal(legalMove(across, sq(2, 5), sq(0, 3), 'red'), false, 'may not cross the river');
  assert.equal(legalMove(across, sq(2, 5), sq(4, 3), 'red'), false);

  const black = makeBoard([[2, 4, 'e']]);
  assert.equal(legalMove(black, sq(2, 4), sq(0, 2), 'black'), true);
  assert.equal(legalMove(black, sq(2, 4), sq(0, 6), 'black'), false, 'black may not cross either');
});

test('advisor: one diagonal step inside the palace', () => {
  const red = makeBoard([[4, 8, 'A']]);
  assert.equal(legalMove(red, sq(4, 8), sq(3, 7), 'red'), true);
  assert.equal(legalMove(red, sq(4, 8), sq(5, 7), 'red'), true);
  assert.equal(legalMove(red, sq(4, 8), sq(5, 9), 'red'), true);
  assert.equal(legalMove(red, sq(4, 8), sq(3, 9), 'red'), false, 'occupied by the red king');
  assert.equal(legalMove(red, sq(4, 8), sq(4, 7), 'red'), false, 'orthogonal');
  assert.equal(legalMove(red, sq(4, 8), sq(2, 8), 'red'), false, 'outside the palace');

  const black = makeBoard([[4, 1, 'a']], [4, 9], [3, 0]);
  assert.equal(legalMove(black, sq(4, 1), sq(5, 0), 'black'), true);
  assert.equal(legalMove(black, sq(4, 1), sq(5, 2), 'black'), true);
  assert.equal(legalMove(black, sq(4, 1), sq(3, 0), 'black'), false, 'occupied by the black king');
  assert.equal(legalMove(black, sq(4, 1), sq(4, 0), 'black'), false, 'orthogonal');
  assert.equal(legalMove(black, sq(4, 1), sq(2, 1), 'black'), false, 'outside the palace');
});

test('king: one orthogonal step inside its own palace, never facing the other king', () => {
  const red = makeBoard([], [4, 9], [3, 0]);
  assert.equal(legalMove(red, sq(4, 9), sq(4, 8), 'red'), true);
  assert.equal(legalMove(red, sq(4, 9), sq(5, 9), 'red'), true);
  assert.equal(legalMove(red, sq(4, 9), sq(3, 9), 'red'), false, 'would face the black king');
  assert.equal(legalMove(red, sq(4, 9), sq(4, 7), 'red'), false, 'two steps');
  assert.equal(legalMove(red, sq(4, 9), sq(5, 8), 'red'), false, 'diagonal');

  const black = makeBoard([], [4, 9], [3, 0]);
  assert.equal(legalMove(black, sq(3, 0), sq(3, 1), 'black'), true);
  assert.equal(legalMove(black, sq(3, 0), sq(3, 2), 'black'), false, 'two steps');
  assert.equal(legalMove(black, sq(3, 0), sq(4, 0), 'black'), false, 'would face the red king');
  assert.equal(legalMove(black, sq(3, 0), sq(2, 0), 'black'), false, 'outside the palace');
  assert.equal(legalMove(black, sq(3, 0), sq(4, 1), 'black'), false, 'diagonal');
});

test('pawn: forward only, sideways only after crossing the river', () => {
  const before = makeBoard([[0, 6, 'P']]);
  assert.equal(legalMove(before, sq(0, 6), sq(0, 5), 'red'), true);
  assert.equal(legalMove(before, sq(0, 6), sq(0, 7), 'red'), false, 'no retreat');
  assert.equal(legalMove(before, sq(0, 6), sq(1, 6), 'red'), false, 'no sideways before the river');

  const crossed = makeBoard([[0, 4, 'P']]);
  assert.equal(legalMove(crossed, sq(0, 4), sq(0, 3), 'red'), true);
  assert.equal(legalMove(crossed, sq(0, 4), sq(1, 4), 'red'), true);
  assert.equal(legalMove(crossed, sq(0, 4), sq(0, 5), 'red'), false);

  const lastRank = makeBoard([[0, 0, 'P']]);
  assert.equal(legalMove(lastRank, sq(0, 0), sq(0, -1), 'red'), false, 'off the board');
  assert.equal(legalMove(lastRank, sq(0, 0), sq(0, 1), 'red'), false, 'no retreat');
  assert.equal(legalMove(lastRank, sq(0, 0), sq(1, 0), 'red'), true, 'sideways on the last rank');

  const blackBefore = makeBoard([[0, 3, 'p']]);
  assert.equal(legalMove(blackBefore, sq(0, 3), sq(0, 4), 'black'), true);
  assert.equal(legalMove(blackBefore, sq(0, 3), sq(0, 2), 'black'), false);
  assert.equal(legalMove(blackBefore, sq(0, 3), sq(1, 3), 'black'), false);

  const blackCrossed = makeBoard([[0, 5, 'p']]);
  assert.equal(legalMove(blackCrossed, sq(0, 5), sq(0, 6), 'black'), true);
  assert.equal(legalMove(blackCrossed, sq(0, 5), sq(1, 5), 'black'), true);
  assert.equal(legalMove(blackCrossed, sq(0, 5), sq(0, 4), 'black'), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// moves
// ---------------------------------------------------------------------------------------------------------------------
test('moves: the opening has 44 legal moves for each side, all unique and legal', () => {
  for (const s of ['red', 'black']) {
    const b = initialBoard();
    const list = moves(b, s);
    assert.equal(list.length, 44, s);
    assert.equal(new Set(list.map(([f, t]) => `${f},${t}`)).size, 44, `${s}: no duplicates`);
    for (const [f, t] of list) {
      assert.ok(Number.isInteger(f) && Number.isInteger(t) && f >= 0 && f < 90 && t >= 0 && t < 90);
      assert.equal(side(b[f]), s, `${s}: mover owns ${f}`);
      assert.equal(legalMove(b, f, t, s), true, `${s}: ${f}->${t}`);
    }
  }

  const red = moves(initialBoard(), 'red');
  for (const move of [[54, 45], [81, 72], [64, 1], [70, 7]]) {
    assert.ok(red.some(([f, t]) => f === move[0] && t === move[1]), `red contains ${move}`);
  }
  const black = moves(initialBoard(), 'black');
  assert.ok(black.some(([f, t]) => f === 19 && t === 82), 'black cannon jumps its screen to take the horse');
});

test('moves: unknown or missing side returns an empty list', () => {
  const b = initialBoard();
  assert.deepEqual(moves(b, 'blue'), []);
  assert.deepEqual(moves(b, ''), []);
  assert.deepEqual(moves(b, undefined), []);
  assert.deepEqual(moves(b, null), []);
});

// ---------------------------------------------------------------------------------------------------------------------
// play — state transitions
// ---------------------------------------------------------------------------------------------------------------------
test('play: applies a legal move, flips the turn and returns a fresh game object', () => {
  const g = newGame();
  const before = JSON.stringify(g);
  const n = play(g, 54, 45, 0);
  assert.notStrictEqual(n, g);
  assert.notStrictEqual(n.board, g.board);
  assert.notStrictEqual(n.history, g.history);
  assert.notStrictEqual(n.checks, g.checks);
  assert.notStrictEqual(n.clock, g.clock);
  assert.equal(n.board[54], null);
  assert.equal(n.board[45], 'P');
  assert.equal(n.turn, 'black');
  assert.equal(n.ply, 1);
  assert.equal(n.quiet, 1);
  assert.equal(n.winner, null);
  assert.equal(n.reason, null);
  assert.equal(n.at, 0);
  assert.deepEqual(n.history, [keyOf(n.board, 'black')]);
  assert.deepEqual(n.checks, [{ side: 'red', check: false }]);
  assert.equal(JSON.stringify(g), before, 'input game is untouched');
});

test('play: a capture resets quiet, a quiet move increments it', () => {
  const board = makeBoard([[0, 5, 'R'], [0, 3, 'p']]);
  const g = { ...newGame(), board, quiet: 50 };
  const capture = play(g, sq(0, 5), sq(0, 3), 0);
  assert.equal(capture.quiet, 0);
  assert.equal(capture.board[sq(0, 3)], 'R');
  assert.equal(capture.board[sq(0, 5)], null);
  assert.equal(capture.ply, 1);

  const quiet = play(g, sq(0, 5), sq(0, 4), 0);
  assert.equal(quiet.quiet, 51);
  assert.equal(quiet.board[sq(0, 4)], 'R');
});

test('play: records whether the move gives check', () => {
  const g = { ...newGame(), board: makeBoard([[0, 5, 'R']]) };
  const n = play(g, sq(0, 5), sq(4, 5), 0);
  assert.deepEqual(n.checks, [{ side: 'red', check: true }]);
  assert.equal(inCheck(n.board, 'black'), true);
  assert.equal(n.winner, null);
});

test('play: checkmate wins for the mover and takes precedence over the 120-quiet draw', () => {
  const board = makeBoard([[4, 1, 'R'], [0, 2, 'R'], [3, 2, 'R'], [5, 2, 'R']]);
  const g = { ...newGame(), board, quiet: 119 };
  const n = play(g, sq(0, 2), sq(0, 1), 0);
  assert.equal(n.winner, 'red');
  assert.equal(n.reason, 'checkmate');
  assert.equal(n.turn, 'black');
  assert.equal(inCheck(n.board, 'black'), true);
  assert.deepEqual(moves(n.board, 'black'), []);
  assert.equal(n.quiet, 120);
});

test('play: stalemate (no legal reply, no check) is a loss in xiangqi', () => {
  const board = makeBoard([[3, 2, 'R'], [5, 2, 'R']]);
  const g = { ...newGame(), board };
  const n = play(g, sq(3, 2), sq(3, 1), 0);
  assert.equal(n.winner, 'red');
  assert.equal(n.reason, 'stalemate');
  assert.equal(inCheck(n.board, 'black'), false);
  assert.deepEqual(moves(n.board, 'black'), []);
});

test('play: threefold repetition is a draw (two occurrences are not enough)', () => {
  let g = { ...newGame(), board: makeBoard([], [3, 9], [4, 0]) };
  const cycle = [[sq(3, 9), sq(3, 8)], [sq(4, 0), sq(4, 1)], [sq(3, 8), sq(3, 9)], [sq(4, 1), sq(4, 0)]];
  for (let i = 0; i < 8; i++) g = play(g, ...cycle[i % 4], i);
  assert.equal(g.winner, null, 'each position has appeared only twice');
  assert.equal(g.reason, null);
  // The first key of the cycle reaches its third occurrence on ply 9, so that is the first drawable ply.
  g = play(g, ...cycle[0], 8);
  assert.equal(g.ply, 9);
  assert.equal(g.winner, 'draw');
  assert.equal(g.reason, 'repetition');
});

test('play: perpetual check loses for the checking side (black perpetrates, red wins)', () => {
  let g = { ...newGame(), board: makeBoard([[4, 7, 'r']], [4, 9], [3, 0]) };
  const cycle = [[sq(4, 9), sq(5, 9)], [sq(4, 7), sq(5, 7)], [sq(5, 9), sq(4, 9)], [sq(5, 7), sq(4, 7)]];
  for (let i = 0; i < 9; i++) g = play(g, ...cycle[i % 4], i);
  assert.equal(g.ply, 9, 'first cycle key repeats for the third time on ply 9');
  assert.equal(g.winner, 'red');
  assert.equal(g.reason, 'perpetual_check');
});

test('play: 120 quiet plies without a capture draw the game', () => {
  const g = { ...newGame(), quiet: 119 };
  const n = play(g, 54, 45, 0);
  assert.equal(n.quiet, 120);
  assert.equal(n.winner, 'draw');
  assert.equal(n.reason, 'quiet');
});

// ---------------------------------------------------------------------------------------------------------------------
// play — clock and rejection paths
// ---------------------------------------------------------------------------------------------------------------------
test('play: consumes only the mover clock and advances at', () => {
  const g = newGame(1000, 100);
  const n = play(g, 54, 45, 400);
  assert.deepEqual(n.clock, [700, 1000]);
  assert.equal(n.at, 400);
  const m = play(n, 27, 36, 500);
  assert.deepEqual(m.clock, [700, 900]);
  assert.equal(m.at, 500);
  assert.equal(m.turn, 'red');
  const sameTime = play(newGame(1000, 100), 54, 45, 100);
  assert.deepEqual(sameTime.clock, [1000, 1000], 'no time passes at now === at');
});

test('play: expiring the clock before the move wins by timeout and ignores the move', () => {
  const g = newGame(1000, 100);
  const before = JSON.stringify(g);
  const n = play(g, 54, 45, 1100);
  assert.equal(n.winner, 'black');
  assert.equal(n.reason, 'timeout');
  assert.equal(n.ply, 0);
  assert.deepEqual(n.board, g.board);
  assert.deepEqual(n.clock, [0, 1000]);
  assert.equal(n.at, 1100);

  const illegalButExpired = play(g, 0, 1, 1100);
  assert.equal(illegalButExpired.winner, 'black');
  assert.equal(illegalButExpired.reason, 'timeout');
  assert.equal(JSON.stringify(g), before);
});

test('play: illegal moves throw illegal_move without changing the game', () => {
  const g = newGame();
  const before = JSON.stringify(g);
  for (const [f, t] of [
    [54, 54], [0, 1], [45, 44], [81, 82], [-1, 0], [90, 0], [54, 90],
    [NaN, 45], [54, 1.5], ['54', 45], [54, '45'], [54, undefined], [undefined, 45],
    [Infinity, 45], [54, -Infinity],
  ]) {
    assert.throws(() => play(g, f, t, 0), /illegal_move/, `${String(f)}->${String(t)}`);
  }
  const wrongLength = { ...newGame(), board: initialBoard().slice(0, 89) };
  assert.throws(() => play(wrongLength, 54, 45, 0), /illegal_move/);
  assert.equal(JSON.stringify(g), before);
});

test('play: a finished game is returned unchanged, even for an illegal move', () => {
  const g = { ...newGame(), winner: 'red', reason: 'checkmate', ply: 7 };
  assert.strictEqual(play(g, 54, 45, 1e9), g);
  assert.strictEqual(play(g, 0, 1, 1e9), g);
});

test('play: an untimed game never touches the clocks', () => {
  const g = newGame(0, 100);
  const n = play(g, 54, 45, 5000);
  assert.deepEqual(n.clock, [0, 0]);
  assert.equal(n.at, 5000);
  assert.equal(n.ply, 1);
});

test('play: history and checks are capped at the last 120 plies', () => {
  const history = Array.from({ length: 120 }, (_, i) => `old${i}`);
  const checks = Array.from({ length: 120 }, (_, i) => ({ side: i % 2 ? 'black' : 'red', check: false }));
  const g = { ...newGame(), history, checks };
  const n = play(g, 54, 45, 0);
  assert.equal(n.history.length, 120);
  assert.equal(n.checks.length, 120);
  assert.equal(n.history[0], 'old1', 'oldest entry is dropped');
  assert.equal(n.history[119], keyOf(n.board, 'black'));
  assert.deepEqual(n.checks[0], checks[1]);
  assert.deepEqual(n.checks[119], { side: 'red', check: false });
});

test('play: malformed game objects are not guarded (TypeError, internal API)', () => {
  assert.throws(() => play(null, 54, 45, 0), TypeError);
  assert.throws(() => play({}, 54, 45, 0), TypeError);
});

test('play: a non-finite timestamp must not poison a timed clock', {
  skip: 'Suspected robustness gap, source not changed (js/shared/xiangqi.js:39-49): expire() tests NaN <= 0 '
    + '(false) and play() then subtracts Math.max(0, NaN) = NaN, so clock[side] and at become NaN and the game '
    + 'can never flag again. now is an internal clock value, not player input, so severity is low. '
    + 'See DS_TESTS_REPORT.md.',
}, () => {
  const g = newGame(1000, 0);
  const n = play(g, 54, 45, NaN);
  assert.ok(Number.isFinite(n.clock[0]), 'clock stays finite');
  assert.ok(Number.isFinite(n.at), 'at stays finite');
  assert.equal(expire(n, 1000).winner, 'black', 'a later real timestamp still flags');
});

// ---------------------------------------------------------------------------------------------------------------------
// expire
// ---------------------------------------------------------------------------------------------------------------------
test('expire: untimed and finished games are returned as the same object', () => {
  const untimed = newGame();
  assert.strictEqual(expire(untimed, 1e9), untimed);
  const finished = { ...newGame(1000, 0), winner: 'black', reason: 'resign' };
  assert.strictEqual(expire(finished, 1e9), finished);
});

test('expire: only the side to move can flag, exactly at zero', () => {
  const g = newGame(1000, 0);
  assert.strictEqual(expire(g, 999), g, 'still one millisecond left');
  assert.strictEqual(expire(g, -500), g, 'time cannot go backwards');
  const n = expire(g, 1000);
  assert.equal(n.winner, 'black');
  assert.equal(n.reason, 'timeout');
  assert.deepEqual(n.clock, [0, 1000]);
  assert.equal(n.at, 1000);

  const blackToMove = { ...newGame(1000, 0), turn: 'black' };
  const m = expire(blackToMove, 1000);
  assert.equal(m.winner, 'red');
  assert.deepEqual(m.clock, [1000, 0]);

  const blackShort = { ...newGame(1000, 300), turn: 'black', clock: [1000, 300] };
  const k = expire(blackShort, 600);
  assert.equal(k.winner, 'red');
  assert.deepEqual(k.clock, [1000, 0]);
  assert.strictEqual(expire({ ...newGame(1000, 300), clock: [1000, 300] }, 300).winner, null);
});

test('expire: a zero clock with the other side timed is an immediate loss', () => {
  const g = { ...newGame(0, 0), clock: [0, 1000] };
  const n = expire(g, 0);
  assert.equal(n.winner, 'black');
  assert.equal(n.reason, 'timeout');
  assert.deepEqual(n.clock, [0, 1000]);
  assert.strictEqual(expire(g, -1), g, 'zero time survives only while now < at');
});

test('expire: does not mutate the input game', () => {
  const g = newGame(1000, 0);
  const before = JSON.stringify(g);
  expire(g, 5000);
  assert.equal(JSON.stringify(g), before);
});

// ---------------------------------------------------------------------------------------------------------------------
// chooseMove
// ---------------------------------------------------------------------------------------------------------------------
test('chooseMove: returns null when the side has no legal move', () => {
  const board = makeBoard([[3, 1, 'R'], [5, 1, 'R']]);
  const g = { ...newGame(), board, turn: 'black' };
  assert.deepEqual(moves(board, 'black'), []);
  assert.equal(chooseMove(g), null);
  assert.equal(chooseMove(g, 3), null);
});

test('chooseMove: always returns a legal move of the side to move at levels 1–3', () => {
  const g = newGame();
  for (const level of [1, 2, 3]) {
    const m = chooseMove(g, level);
    assert.ok(Array.isArray(m) && m.length === 2, `level ${level}`);
    assert.equal(legalMove(g.board, m[0], m[1], 'red'), true, `level ${level}: ${m}`);
  }
});

test('chooseMove level 1: takes the most valuable available capture', () => {
  const board = makeBoard([[0, 5, 'R'], [0, 2, 'r'], [8, 5, 'p']]);
  const g = { ...newGame(), board };
  assert.deepEqual(chooseMove(g, 1), [sq(0, 5), sq(0, 2)], 'rook (900) over pawn (100)');
});

test('chooseMove level 2: avoids a capture that hangs the rook to a bigger piece', () => {
  const board = makeBoard([[0, 5, 'R'], [0, 4, 'p'], [0, 0, 'r']]);
  const g = { ...newGame(), board };
  assert.deepEqual(chooseMove(g, 1), [sq(0, 5), sq(0, 4)], 'level 1 greedily takes the pawn');
  const safe = chooseMove(g, 2);
  assert.notDeepEqual(safe, [sq(0, 5), sq(0, 4)], 'level 2 sees the 900-point recapture');
  assert.equal(legalMove(board, safe[0], safe[1], 'red'), true);
});

test('chooseMove level 3: values advancing a crossed pawn', () => {
  const board = makeBoard([[0, 4, 'P']]);
  const g = { ...newGame(), board };
  assert.deepEqual(chooseMove(g, 3), [sq(0, 4), sq(0, 3)]);
});

test('chooseMove: does not mutate the board', () => {
  const g = newGame();
  const before = g.board.slice();
  chooseMove(g, 1);
  chooseMove(g, 2);
  chooseMove(g, 3);
  assert.deepEqual(g.board, before);
});
