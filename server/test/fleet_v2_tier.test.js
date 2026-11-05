import test from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer, getJson, testConfig } from './helpers/client.mjs';
import { guest, connectPlayer, post } from './core_util.mjs';
import { ACTION, ACTION_RESULT, CAPS, EVENT, S2C } from '../../js/shared/protocol.js';
import * as economy from '../../js/shared/economy.js';
import * as appearance from '../src/social/appearance.js';
import { v2bus } from '../src/game/v2/bus.js';
import { register as registerV2 } from '../src/game/v2/registry.js';

const event = (type, id) => m => m.op === S2C.EVENT && m.type === type && (id === undefined || m.args[0] === id);
const bytesOf = m => {
  const bytes = new Uint8Array(8), view = new DataView(bytes.buffer);
  view.setInt32(0, m.args[1], true); view.setInt32(4, m.args[2], true); return bytes;
};
async function pair(enabled) {
  const overrides = { INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true', TRANSPORT: 'ws' };
  const config = { ...testConfig(overrides), ...(enabled === undefined ? {} : { v2: { enabled } }) };
  const s = await bootTestServer(overrides, { config });
  try {
    const auth = await guest(s, 'NguoiLai', { appearance: '010203ff00000000' });
    const A = await connectPlayer(s, 'NguoiLai', { auth }); await A.c.op(S2C.SNAPSHOT);
    const viewer = await guest(s, 'NguoiXem');
    await s.app.db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1', [viewer.account.id, A.welcome.spawn.x + 2, A.welcome.spawn.z]);
    const B = await connectPlayer(s, 'NguoiXem', { auth: viewer }); await B.c.op(S2C.SNAPSHOT);
    const headers = { authorization: 'Bearer ' + auth.accessToken };
    await s.app.get('quest3').state(auth.account.id, await s.app.get('quest3Authority').context(auth.account.id));
    await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',9000000,9000000,100)", [auth.account.id, crypto.randomUUID()]);
    const buy = (action, item) => post(s, '/v1/economy', { action, item, requestId: crypto.randomUUID() }, headers);
    for (const [action, item] of [['buy', 'port_bike'], ['upgrade', 'port_bike'], ['upgrade', 'port_bike'], ['rent', 'port_car']]) assert.equal((await buy(action, item)).status, 200);
    return { s, auth, A, B, headers, approve: item => post(s, '/v1/economy/vehicle', { item }, headers) };
  } catch (error) { await s.app.stop(); throw error; }
}

test('G9 real HTTP + two WS clients: committed VIP tier reaches nearby peer; rentals reset it; gender action cannot set tier', async () => {
  assert.equal(typeof economy.vehicleTierOf, 'function');
  const { s, auth, A, B, approve } = await pair(true);
  try {
    const session = s.app.get('social').sessionOf(auth.account.id);
    assert.equal(economy.vehicleTierOf(session.entity.appearance), 0, 'guest appearance cannot forge a tier at admission');
    A.c.action(100, ACTION.CAPS, 0, CAPS.SOCIAL1 | CAPS.V2);
    assert.equal((await A.c.wait(event(EVENT.ACTION_RESULT, 100))).args[1], ACTION_RESULT.OK);
    assert.equal((await approve('port_bike')).body.tier, 2);
    const look = bytesOf(await B.c.wait(event(EVENT.LOOK, A.welcome.netId)));
    assert.equal(economy.vehicleTierOf(look), 2);
    assert.deepEqual(look, session.entity.appearance);
    for (const arg of [2, 3, 128]) {
      A.c.action(101 + arg, ACTION.APPEARANCE, 0, arg);
      assert.equal((await A.c.wait(event(EVENT.ACTION_RESULT, 101 + arg))).args[1], ACTION_RESULT.INVALID);
      assert.equal(economy.vehicleTierOf(session.entity.appearance), 2);
    }
    A.c.action(250, ACTION.APPEARANCE, 0, 1);
    assert.equal((await A.c.wait(event(EVENT.ACTION_RESULT, 250))).args[1], ACTION_RESULT.OK);
    assert.equal(economy.vehicleTierOf(bytesOf(await B.c.wait(event(EVENT.LOOK, A.welcome.netId)))), 2);
    assert.equal((await approve('port_car')).body.tier, 0);
    assert.equal(economy.vehicleTierOf(bytesOf(await B.c.wait(event(EVENT.LOOK, A.welcome.netId)))), 0);
    const before = [...session.entity.appearance], count = B.c.all.filter(event(EVENT.LOOK, A.welcome.netId)).length;
    assert.equal((await approve('missing')).status, 400);
    assert.deepEqual([...session.entity.appearance], before);
    assert.equal(B.c.all.filter(event(EVENT.LOOK, A.welcome.netId)).length, count);
  } finally { await s.app.stop(); }
});

test('G9 with env unset: no fleet route, no tier LOOK, raw appearance and legacy approval results unchanged', async () => {
  const old = process.env.V2_ENABLED; delete process.env.V2_ENABLED;
  const { s, auth, A, B, approve } = await pair();
  try {
    assert.equal(v2bus.size(), 0);
    assert.equal((await getJson(s.game + '/v1/fleet')).status, 404);
    const session = s.app.get('social').sessionOf(auth.account.id), before = [...session.entity.appearance];
    assert.equal(before[3], 255, 'disabled admission preserves arbitrary legacy paint bytes');
    const count = B.c.all.filter(event(EVENT.LOOK, A.welcome.netId)).length;
    const result = await approve('port_bike');
    assert.equal(result.status, 200); assert.equal(result.body.tier, 2); assert.equal(result.body.owned, true);
    B.c.ping(123); await B.c.op(S2C.PONG);
    assert.deepEqual([...session.entity.appearance], before);
    assert.equal(B.c.all.filter(event(EVENT.LOOK, A.welcome.netId)).length, count);
    const rows = (await s.app.db.query('SELECT vehicle_id,owned,tier FROM economy_vehicles WHERE account_id=$1 ORDER BY vehicle_id', [auth.account.id])).rows;
    assert.deepEqual(rows, [{ vehicle_id: 'port_bike', owned: true, tier: 2 }, { vehicle_id: 'port_car', owned: false, tier: 0 }]);
  } finally { await s.app.stop(); if (old === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = old; }
});

test('G9 tier publication follows the bound registry lifetime and does not register an admission listener while off', async () => {
  assert.equal(typeof appearance.committedVehicleTier, 'function');
  const callbacks = [], app = { config: { v2: { enabled: false } } };
  appearance.register(app, { onAction() {}, onAdmit: fn => callbacks.push(fn) });
  assert.equal(callbacks.length, 0);
  const input = Uint8Array.of(1, 2, 3, 255, 5, 6, 7, 8), session = { entity: { appearance: input } };
  assert.equal(appearance.committedVehicleTier({ app, social: {} }, session, 2), false);
  assert.deepEqual([...session.entity.appearance], [...input]);
  const stops = [];
  await registerV2({ config: { v2: { enabled: true } }, provide() {}, onStop: fn => stops.push(fn) });
  try {
    assert.ok(v2bus.size() > 0, 'another enabled app has bound the process bus');
    const admits = [];
    appearance.register({ config: { v2: { enabled: true } } }, { onAction() {}, onAdmit: fn => admits.push(fn) });
    const trusted = { entity: { appearance: economy.withVehicleTier(input, 2) } };
    for (const info of [{ resumed: true }, { takeover: true }]) {
      admits[0](trusted, info);
      assert.equal(economy.vehicleTierOf(trusted.entity.appearance), 2, 'reconnect preserves the server-authored tier');
    }
    admits[0](trusted, {});
    assert.equal(economy.vehicleTierOf(trusted.entity.appearance), 0, 'fresh admission clears untrusted tier bits');
    session.state = 'active';
    const social = { sessionsNear() { assert.fail('disabled app must not publish LOOK'); } };
    assert.equal(appearance.committedVehicleTier({ app: { has: () => false }, social }, session, 2), false);
    assert.deepEqual([...session.entity.appearance], [...input]);
  } finally { for (const stop of stops.reverse()) stop(); }
});
