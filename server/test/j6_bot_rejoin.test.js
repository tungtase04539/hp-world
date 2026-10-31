import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bot } from '../bots/lib/bot.mjs';
import * as constants from '../../js/shared/constants.js';

function bot(offset) {
  const b = new Bot({ idx: 1, behavior: 'idle', mode: 'full' }, { W: {}, rand: () => 0.5, graph: null });
  b.x = offset; b.z = 0; b.corrEpoch = 17;
  return b;
}

test('bot and client share the half-metre rejoin tolerance', () => assert.equal(constants.REJOIN_KEEP_M, 0.5));
for (const offset of [0.3, 0.6, 5, 20]) {
  test(`bot takeover drift ${offset} m: snap above 0.5 m and reset corrEpoch`, () => {
    const b = bot(offset);
    b._rejoin(0, 0, 0.25);
    assert.equal(b.corrEpoch, 0, `offset ${offset}`);
    if (offset <= 0.5) assert.equal(b.x, offset, `offset ${offset} should stay`);
    else assert.equal(b.x, 0, `offset ${offset} should snap`);
    assert.equal(b.z, 0);
  });
}
