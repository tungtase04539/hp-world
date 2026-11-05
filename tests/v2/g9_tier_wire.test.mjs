import test from 'node:test';
import assert from 'node:assert/strict';
import {withVehicleTier, vehicleTierOf} from '../../js/shared/economy.js';
import {committedVehicleTier, register} from '../../server/src/social/appearance.js';
import {decodeS2C} from '../../js/shared/codec.js';
import {EVENT} from '../../js/shared/protocol.js';

test('G9 tier encoding preserves six paint bits and all other appearance bytes, without mutating its input', () => {
  for (let paint = 0; paint < 256; paint++) for (let tier = 0; tier < 4; tier++) {
    const original = Uint8Array.from([1,2,3,paint,5,6,7,8]), result = withVehicleTier(original, tier);
    assert.equal(result[3] & 63, paint & 63); assert.equal(vehicleTierOf(result), tier);
    assert.deepEqual([...result].filter((_, i) => i !== 3), [1,2,3,5,6,7,8]);
    assert.equal(original[3], paint);
  }
});

test('G9 committed tier broadcasts the exact appearance to peers, flag off is inert and admission strips forged bits', () => {
  const app = {config: {v2: {enabled: true}}}, packets = [], peer = {};
  let admit;
  const social = {onAction() {}, onAdmit(fn) {admit = fn;},
    sessionsNear(x,z,r,fn,ch) {assert.equal(ch, 2); fn(peer);}, send(to, packet) {assert.equal(to, peer); packets.push(decodeS2C(packet));}};
  const s = {state: 'active', channel: 2, entity: {netId: 27, x: 1, z: 2, appearance: Uint8Array.from([1,2,3,197,5,6,7,8])}};
  register(app, social); admit(s); assert.equal(s.entity.appearance[3], 5);
  assert.equal(committedVehicleTier(app, social, s, 2), true);
  assert.equal(packets[0].type, EVENT.LOOK);
  assert.equal((packets[0].args[1] >>> 24) & 255, 133);
  const approved = s.entity.appearance.slice();
  assert.equal(committedVehicleTier({config: {v2: {enabled: false}}}, social, s, 3), false);
  assert.deepEqual(s.entity.appearance, approved); assert.equal(packets.length, 1);
  assert.equal(committedVehicleTier(app, social, {...s, state: 'closed'}, 3), false);
});
