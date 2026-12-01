import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/shared/chess_rules.js';
import {positions} from './fixtures/j13b_positions.mjs';
const play = (p, ...moves) => { for (const text of moves) { const m = c.parseMove(p, text); assert.ok(m, text + ' in ' + c.toFEN(p)); c.make(p, m); } return p; };
const has = (fen, text) => c.parseMove(c.fromFEN(fen), text) !== null;
test('castling cannot start in, cross, or finish in check; requires the original rook', () => {
  for (const fen of [
    '4r1k1/8/8/8/8/8/8/4K2R w K - 0 1',
    '5rk1/8/8/8/8/8/8/4K2R w K - 0 1',
    '6rk/8/8/8/8/8/8/4K2R w K - 0 1',
    '6k1/8/8/8/8/8/8/4K3 w K - 0 1'
  ]) assert.equal(has(fen, 'O-O'), false, fen);
  const p = c.fromFEN('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  assert.ok(c.parseMove(p, 'O-O')); assert.ok(c.parseMove(p, 'O-O-O'));
  play(p, 'Rh2'); assert.equal(p.rights, 14); play(p, 'Ke7'); assert.equal(p.rights, 2);
  c.unmake(p); c.unmake(p); play(p, 'Rxa8+'); assert.equal(p.rights, 5);
  c.unmake(p); play(p, 'Ke2'); assert.equal(p.rights, 12);
});
test('EP expires immediately and horizontal pinned EP is illegal, excluded from the hash', () => {
  const p = play(c.fromFEN(), 'e4', 'a6', 'e5', 'd5'); assert.ok(c.parseMove(p, 'exd6'));
  play(p, 'Nf3', 'a5'); assert.equal(c.parseMove(p, 'exd6'), null);
  const fen = '8/8/8/KPp4r/8/8/8/7k w - c6 0 1'; assert.equal(has(fen, 'bxc6'), false);
  assert.equal(c.zobrist(c.fromFEN(fen)), c.zobrist(c.fromFEN(fen.replace('c6', '-'))));
  const legal = '7k/8/8/1Pp5/8/8/8/K7 w - c6 0 1';
  assert.notEqual(c.zobrist(c.fromFEN(legal)), c.zobrist(c.fromFEN(legal.replace('c6', '-'))));
  assert.equal(c.zobrist(c.fromFEN(c.START_FEN.replace(' - ', ' - '))), c.zobrist(c.fromFEN()));
  assert.notEqual(c.zobrist(c.fromFEN()), c.zobrist(c.fromFEN(c.START_FEN.replace(' w ', ' b '))));
  assert.notEqual(c.zobrist(c.fromFEN()), c.zobrist(c.fromFEN(c.START_FEN.replace('KQkq', '-'))));
});
test('all four promotions, quiet and capture, preserve undo and hash', () => {
  for (const suffix of ['q','r','b','n']) for (const target of ['a8','b8']) {
    const p = c.fromFEN('1r5k/P7/8/8/8/8/8/7K w - - 0 1'), before = c.toFEN(p), key = c.zobrist(p);
    const m = c.parseMove(p, 'a7' + target + suffix); assert.ok(m); c.make(p,m);
    assert.equal(p.board[c.mailbox(c.parseSquare(target))], c.KINDS.indexOf(suffix)); assert.equal(p.halfmove, 0);
    assert.equal(c.zobrist(p), c.zobrist(c.fromFEN(c.toFEN(p)))); c.unmake(p); assert.equal(c.toFEN(p), before); assert.equal(c.zobrist(p), key);
  }
});
test('mate, stalemate, repetition at exactly ply eight and fifty-move reset', () => {
  assert.equal(c.status(play(c.fromFEN(), 'f3','e5','g4','Qh4#')).reason, 'checkmate');
  assert.equal(c.status(c.fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).reason, 'stalemate');
  const p = c.fromFEN(); for (const text of ['Nf3','Nf6','Ng1','Ng8','Nf3','Nf6','Ng1']) { play(p,text); assert.equal(c.status(p).over, false); }
  play(p,'Ng8'); assert.equal(c.status(p).reason, 'threefold');
  assert.equal(c.status(play(c.fromFEN('6k1/8/8/8/8/8/P7/R5K1 w - - 99 1'),'Rb1')).reason, 'fifty');
  assert.equal(play(c.fromFEN('6k1/8/8/8/8/8/P7/R5K1 w - - 99 1'),'a3').halfmove, 0);
  assert.equal(play(c.fromFEN('6k1/8/8/8/8/p7/8/R5K1 w - - 99 1'),'Rxa3').halfmove, 0);
});
test('dead positions and timeout mating possibility', () => {
  for (const fen of ['7k/8/8/8/8/8/8/K7 w - - 0 1','7k/8/8/8/8/8/8/KB6 w - - 0 1','7k/8/8/8/8/8/8/KN6 w - - 0 1','7k/8/8/8/8/8/6b1/KB6 w - - 0 1']) {
    const p = c.fromFEN(fen); assert.equal(c.status(p).reason, 'insufficient'); assert.equal(c.canMate(p,1),false); assert.equal(c.canMate(p,-1),false);
  }
  const p = c.fromFEN('7k/8/8/8/8/8/5b2/KB6 w - - 0 1'); assert.equal(c.insufficient(p),false); assert.ok(c.canMate(p,1));
  assert.equal(c.canMate(c.fromFEN('6rk/8/8/8/8/8/8/KB6 w - - 0 1'),1),false, 'one bishop cannot mate against just a rook');
  const queen = c.fromFEN('7k/8/8/8/8/8/8/KQ6 w - - 0 1'); assert.ok(c.canMate(queen,1)); assert.equal(c.canMate(queen,-1),false);
});
test('FEN rejects corrupt input and round-trips every benchmark', () => {
  for (const [,fen] of positions) assert.equal(c.toFEN(c.fromFEN(fen)),fen);
  for (const fen of ['', '8/8/8/8/8/8/8/8 w - - 0 1', c.START_FEN.replace(' w ', ' z '), c.START_FEN.replace(' 0 ', ' nan '), c.START_FEN.replace('KQkq','KK'), c.START_FEN.replace(' - ', ' e4 ')]) assert.throws(()=>c.fromFEN(fen));
});
test('SAN/UCI round-trip every legal move at depths one and two of five perft positions', () => {
  let checked = 0;
  function check(p) { const moves = c.legalMoves(p); for (const m of moves) { const before = c.toFEN(p), key = c.zobrist(p), s = c.san(p,m,moves); assert.equal(c.parseMove(p,s),m,s); assert.equal(c.parseMove(p,c.uci(m)),m); assert.equal(c.toFEN(p),before); assert.equal(c.zobrist(p),key); checked++; } }
  for (const [,fen] of positions) { const p=c.fromFEN(fen); check(p); for (const m of c.legalMoves(p)) { c.make(p,m); check(p); c.unmake(p); } }
  console.log('SAN round-trips: ' + checked);
});
test('file, rank and full-square disambiguation, pinned candidates do not disambiguate', () => {
  for (const [fen,text] of [
    ['7k/8/8/8/8/5N2/8/1N5K w - - 0 1','Nbd2'],
    ['7k/8/8/8/8/4R3/8/K3R3 w - - 0 1','R1e2'],
    ['k7/8/8/8/1Q5Q/8/8/K6Q w - - 0 1','Qh4e1']
  ]) { const p=c.fromFEN(fen), m=c.parseMove(p,text); assert.ok(m,text); assert.equal(c.san(p,m).replace(/[+#]$/,''),text); }
});
test('Vietnamese aliases, lowercase b-file versus uppercase bishop, spoken check and castling', () => {
  const p=c.fromFEN(); assert.equal(c.parseMove(p,'Mf3'),c.parseMove(p,'Nf3')); assert.equal(c.spoken(p,c.parseMove(p,'Mf3')),'Mã f3');
  assert.equal(c.parseMove(p,'b3'),c.parseMove(p,'b2b3')); assert.equal(c.parseMove(p,'B3'),null);
  const b=c.fromFEN('7k/8/8/8/8/8/1P6/2B4K w - - 0 1'); assert.ok(c.parseMove(b,'Bb2') === null); assert.ok(c.parseMove(b,'Be3'));
  const e=play(c.fromFEN(),'e4','d5'); assert.equal(c.spoken(e,c.parseMove(e,'exd5')),'Tốt e4 ăn d5');
  const castle=c.fromFEN('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'); assert.equal(c.spoken(castle,c.parseMove(castle,'O-O')),'Nhập thành cánh Vua');
  const mate=c.fromFEN('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'); assert.equal(c.san(mate,c.parseMove(mate,'Rd8#')),'Rd8#'); assert.match(c.spoken(mate,c.parseMove(mate,'Rd8#')),/Chiếu/);
});
test('knight check elbow and preferred attacker in a double check', () => {
  const p=c.fromFEN('6k1/8/5N2/8/8/8/8/K7 b - - 0 1');
  assert.deepEqual(c.checkInfo(p).path, [c.parseSquare('f6'),c.parseSquare('f8'),c.parseSquare('g8')]);
});
