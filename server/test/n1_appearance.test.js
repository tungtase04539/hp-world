import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genderOf, withN1Gender, n1Phone, validatedN1Flags } from '../../js/shared/n1.js';
import { MODE, SFLAG } from '../../js/shared/constants.js';
import { ACTION_RESULT, EVENT } from '../../js/shared/protocol.js';
import { decodeS2C } from '../../js/shared/codec.js';
import { createAppearance } from '../src/social/appearance.js';
import { loadPlayer } from '../src/game/persist.js';

test('N1 appearance preserves wardrobe and treats legacy records as male', async () => {
  const old = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(genderOf(old), 'male');
  const female = withN1Gender(old, 'female');
  assert.equal(genderOf(female), 'female');
  assert.deepEqual([...female].filter((_, i) => i !== 6), [...old].filter((_, i) => i !== 6));
  assert.equal(old[6], 7);
  assert.equal(female[6] & 3, old[6] & 3, 'gender must preserve shorts and sleeves');
  // Existing random appearances must not select a gender after the migration.
  const db = { one: async () => ({ id: 'a', char_id: 'c', appearance: female, n1_gender: 0 }) };
  assert.equal(genderOf((await loadPlayer(db, 'a')).character.appearance), 'male');
  db.one = async () => ({ id: 'a', char_id: 'c', appearance: old, n1_gender: 1 });
  assert.equal(genderOf((await loadPlayer(db, 'a')).character.appearance), 'female');
});

test('N1 gender action rejects spoofed values, persists before LOOK, limits changes and scopes channel', async () => {
  let now = 10000, wrote = null, packet = null, channel = 0;
  const s = { accountId: 'account', state: 'active', channel: 3, entity: { netId: 9, x: 1, z: 2, appearance: new Uint8Array(8) } };
  const app = { nowMs: () => now, db: { query: async (sql, args) => { wrote = args; assert.equal(packet, null); } } };
  const social = { sessionsNear: (x, z, radius, fn, ch) => { channel = ch; fn(s); }, send: (r, bytes) => { packet = decodeS2C(bytes); } };
  const handle = createAppearance({ app, social });
  for (const arg of [-1, 2, 1.5, '1', null]) assert.equal(await handle(s, { arg, target: 0 }), ACTION_RESULT.INVALID);
  assert.equal(await handle(s, { arg: 1, target: 99 }), ACTION_RESULT.INVALID);
  assert.equal(wrote, null);
  assert.equal(await handle(s, { arg: 1, target: 0 }), ACTION_RESULT.OK);
  assert.deepEqual(wrote, ['account', 1]);
  assert.equal(channel, 3);
  assert.equal(packet.type, EVENT.LOOK);
  assert.equal(packet.args[0], 9);
  assert.equal(genderOf(s.entity.appearance), 'female');
  assert.equal(await handle(s, { arg: 0, target: 0 }), ACTION_RESULT.RATE);
  now += 2001; packet = null;
  assert.equal(await handle(s, { arg: 0, target: 0 }), ACTION_RESULT.OK);
  assert.equal(genderOf(s.entity.appearance), 'male');
});

test('N1 phone marker requires on-foot BUSY; clients cannot forge server AWAY/emote state', () => {
  const phone = SFLAG.HORN | SFLAG.BUSY;
  assert.equal(n1Phone(MODE.WALK, phone), true);
  assert.equal(n1Phone(MODE.SIT, phone), true);
  assert.equal(n1Phone(MODE.MOTO, phone), false);
  assert.equal(n1Phone(MODE.WALK, SFLAG.BUSY), false);
  assert.equal(validatedN1Flags(MODE.WALK, SFLAG.HORN | SFLAG.EMOTE | SFLAG.AWAY), 0);
  assert.equal(validatedN1Flags(MODE.MOTO, SFLAG.HORN), SFLAG.HORN);
});

// FBSALUTE: the web client marks "standing at attention at the flag ceremony" as WALK + CARGO in the
// existing state byte (js/shared/nq_attention.js). The server only has to keep relaying that bit for
// a walker. Tightening validatedN1Flags for on-foot CARGO would silently hide the salute from others.
test('FBSALUTE server contract: a walker keeps CARGO, it is replicated as an entity change, and vehicle/seat meanings are untouched', async () => {
  const { Entity } = await import('../src/game/world.js');
  const { vmodeOf, VMODE, seatFlags } = await import('../../js/shared/constants.js');
  assert.equal(validatedN1Flags(MODE.WALK, SFLAG.CARGO), SFLAG.CARGO);
  assert.equal(validatedN1Flags(MODE.WALK, SFLAG.CARGO | SFLAG.EMOTE | SFLAG.AWAY | SFLAG.HORN), SFLAG.CARGO, 'still no forged emote/away/horn');
  assert.equal(validatedN1Flags(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY), SFLAG.CARGO | SFLAG.BUSY);
  const e = new Entity(7, 'a');
  e.setPose(10, 20, 2, 1, 0, MODE.WALK, 0);
  const still = e.moved, plain = e.state;
  e.setPose(10, 20, 2, 1, 0, MODE.WALK, validatedN1Flags(MODE.WALK, SFLAG.CARGO));
  assert.equal(e.moved, still + 1, 'a flags-only change of a standing player reaches the snapshot delta');
  assert.equal(e.state, plain | SFLAG.CARGO << 3); assert.equal(vmodeOf(e.state), MODE.WALK, 'validation and the speed cap still see a walker');
  e.setPose(10, 20, 2, 1, 0, MODE.WALK, validatedN1Flags(MODE.WALK, SFLAG.CARGO));
  assert.equal(e.moved, still + 1, 'holding the salute changes nothing: no snapshot traffic');
  e.setPose(10, 20, 2, 1, 0, MODE.WALK, 0);
  assert.equal(e.moved, still + 2); assert.equal(e.state, plain);
  assert.equal(vmodeOf(MODE.MOTO | SFLAG.CARGO << 3), VMODE.CAR); assert.equal(vmodeOf(MODE.CYCLO | SFLAG.CARGO << 3), VMODE.BIKE);
  assert.equal(typeof seatFlags, 'function');
});
