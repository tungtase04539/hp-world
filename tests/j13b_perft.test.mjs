import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fromFEN, toFEN, perft, legalMoves, make, unmake, zobrist} from '../js/shared/chess_rules.js';
import {positions} from './fixtures/j13b_positions.mjs';
const begin = performance.now();
for (const [name, fen, counts] of positions) test('perft: ' + name, () => {
  const p = fromFEN(fen), key = zobrist(p), timing = [];
  for (let d = 1; d <= counts.length; d++) {
    const at = performance.now(); assert.equal(perft(p, d), counts[d - 1]);
    timing.push({depth: d, nodes: counts[d - 1], ms: +(performance.now() - at).toFixed(2)});
    assert.equal(toFEN(p), fen); assert.equal(zobrist(p), key); assert.equal(p.ply, 0);
  }
  for (const m of legalMoves(p)) {
    make(p, m); const childFen = toFEN(p), childKey = zobrist(p);
    assert.equal(childKey, zobrist(fromFEN(childFen)), 'incremental hash = rebuilt hash');
    perft(p, 2); assert.equal(toFEN(p), childFen); assert.equal(zobrist(p), childKey);
    unmake(p); assert.equal(toFEN(p), fen); assert.equal(zobrist(p), key);
  }
  console.log(JSON.stringify({name, timing}));
});
test('perft batch is below 30 s', () => assert.ok(performance.now() - begin < 30000));
