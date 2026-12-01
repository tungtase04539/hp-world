import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bot } from '../bots/lib/bot.mjs';
import * as constants from '../../js/shared/constants.js';
import { Validator } from '../src/game/validate.js';
import { MCF } from '../../js/shared/move.js';
import { decodeC2S } from '../../js/shared/codec.js';
import { S2C, C2S, PROTO_VERSION } from '../../js/shared/protocol.js';

function bot(offset) {
  const b = new Bot({ idx: 1, behavior: 'idle', mode: 'full' }, { W: { c: { connectOk: 0 } }, rand: () => 0.5, graph: null });
  b.x = offset; b.z = 0; b.yaw = 0.9; b.corrEpoch = 17;
  return b;
}

test('bot and client share the half-metre rejoin tolerance', () => assert.equal(constants.REJOIN_KEEP_M, 0.5));
for (const offset of [0.3, 0.5, 0.6, 5, 20]) {
  test(`bot takeover drift ${offset} m: snap above 0.5 m and reset corrEpoch`, () => {
    const b = bot(offset);
    b._rejoin(0, 0, 0.25);
    assert.equal(b.corrEpoch, 0, `offset ${offset}`);
    if (offset <= 0.5) assert.equal(b.x, offset, `offset ${offset} should stay`);
    else assert.equal(b.x, 0, `offset ${offset} should snap`);
    assert.equal(b.z, 0);
    assert.equal(b.yaw, offset <= 0.5 ? 0.9 : 0.25);
  });
}

test('rejoin tolerance is radial, so 0.4 m drift on both axes snaps', () => {
  const b = bot(0.4);
  b.z = 0.4;
  b._rejoin(0, 0, 0);
  assert.deepEqual([b.x, b.z, b.corrEpoch], [0, 0, 0]);
});

for (const offset of [0.3, 0.6, 5, 20]) {
  test(`fresh WELCOME after ${offset} m drift sends valid STATEs without takeover bonus or corrections`, () => {
    const b = bot(offset), states = [], t0 = 10000;
    b.placed = true;
    b.t0 = t0;
    b.sendRaw = bytes => { const m = decodeC2S(bytes); if (m.op === C2S.STATE) states.push(m); return true; };
    b._onLive({ op: S2C.WELCOME, proto: PROTO_VERSION, netId: 1, resumeToken: null, spawn: { x: 0, z: 0, yaw: 0 } });
    const v = new Validator();
    v.extraFlags = MCF.SKIP_SURFACE;
    v.reset(0, 0, constants.MODE.WALK, t0, false);
    for (let i = 1; i <= 10; i++) {
      const now = t0 + i * 67;
      b.posT = now;
      b.x += constants.SPEED.walk * 0.067;
      b._sendState(now);
      const m = states.at(-1);
      assert.ok(!m.err);
      assert.equal(m.corrEpoch, 0);
      const r = v.onState(m.clientMs, m.x, m.z, m.mode, now, true);
      assert.equal(r.accepted, true, `STATE ${i}, violation ${r.violation}`);
      assert.equal(r.correct, 0);
    }
    assert.equal(states.length, 10);
    assert.equal(v.points, 0);
  });
}
