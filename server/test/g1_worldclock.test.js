import test from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer, testConfig } from './helpers/client.mjs';
import { guest, connectPlayer, post } from './core_util.mjs';
import { S2C } from '../../js/shared/protocol.js';
import { LIFE_POINTS } from '../../js/shared/life.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { vnHour } from '../../js/game_time.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameHourFloat } from '../../js/shared/v2/clock.js';

const at = h => Math.ceil(V2_CLOCK_EPOCH_MS + h / 24 * GAME_DAY_S * 1000);
const equalHour = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
async function player(s, name, clients) {
  const auth = await guest(s, name), connected = await connectPlayer(s, name, { auth });
  clients.push(connected.c); await connected.c.op(S2C.SNAPSHOT);
  const id = auth.account.id;
  return { id, headers: { authorization: 'Bearer ' + auth.accessToken }, put(p) {
    const sess = s.app.get('sessions').byAccount.get(id);
    Object.assign(sess.entity, { x: p.x, z: p.z, mode: 0 }); sess.lastAcceptT = s.app.nowMs();
  } };
}
function restoreEnv(previous) { if (previous === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previous; }

test('G1 default server preserves VN activities and quest context', async () => {
  const previous = process.env.V2_ENABLED, clients = []; let s;
  try {
    delete process.env.V2_ENABLED;
    s = await bootTestServer({ INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true' });
    const wc = s.app.get('worldclock');
    assert.equal(wc.phoActive(), false);
    for (const t of [at(0) - 1, at(5.5), at(10), at(20)]) equalHour(wc.activityHour(t), vnHour(t));
    const p = await player(s, 'GioCu', clients);
    s.app.nowMs = () => at(10);
    equalHour((await s.app.get('quest3Authority').context(p.id)).gameHour, vnHour(s.app.nowMs()));
  } finally {
    try { for (const c of clients) await c.terminate(); await s?.app.stop(); } finally { restoreEnv(previous); }
  }
});

test('G1 enabled server uses city hours for night stamps and morning exercise', async () => {
  const previous = process.env.V2_ENABLED, clients = []; let s;
  try {
    // Same resolved-config override as G0b's boot(true); no production env parser is duplicated.
    process.env.V2_ENABLED = 'true';
    const config = { ...testConfig({ INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true' }), v2: { enabled: true } };
    s = await bootTestServer({}, { config });
    const wc = s.app.get('worldclock'); assert.equal(wc.phoActive(), true);
    for (const t of [at(0) - 1, at(5.5), at(10), at(20)]) {
      equalHour(wc.gameHour(t), gameHourFloat(t)); equalHour(wc.activityHour(t), gameHourFloat(t));
    }
    const p = await player(s, 'GioPho', clients);
    const call = (path, body) => post(s, path, { ...body, requestId: crypto.randomUUID() }, p.headers);
    const night = CHECKINS.find(p => p.id === 'tam_bac_night'); assert.ok(night);
    let t = at(20); s.app.nowMs = () => t;
    equalHour((await s.app.get('quest3Authority').context(p.id)).gameHour, gameHourFloat(t));
    wc.dayT = () => 20 / 24;
    p.put(night);
    const accepted = await call('/v1/life2', { action: 'stamp', item: night.id });
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    t = at(10); p.put(night);
    equalHour((await s.app.get('quest3Authority').context(p.id)).gameHour, gameHourFloat(t));
    const refused = await call('/v1/life2', { action: 'stamp', item: night.id });
    assert.equal(refused.status, 409); assert.equal(refused.body.error, 'night_required');
    const exercise = LIFE_POINTS.find(p => p.id === 'exercise-lake');
    t = at(5.5); p.put(exercise);
    const morning = await call('/v1/life', { action: 'exercise', point: exercise.id });
    assert.equal(morning.status, 200, JSON.stringify(morning.body));
    t = at(8); p.put(exercise);
    const late = await call('/v1/life', { action: 'exercise', point: exercise.id });
    assert.equal(late.status, 409); assert.equal(late.body.error, 'morning_only');
  } finally {
    try { for (const c of clients) await c.terminate(); await s?.app.stop(); } finally { restoreEnv(previous); }
  }
});
