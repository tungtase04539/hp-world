import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runRouteCensus, compareRouteGaps } from '../scripts/route_census.mjs';
import { vnDayKey } from '../../js/shared/safety.js';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { guest, post } from './core_util.mjs';

async function censusInTemp(options = {}) {
  const parent = process.env.NX197_EVIDENCE_DIR || os.tmpdir();
  const actualParent = await fs.realpath(parent);
  const fixturePath = await fs.realpath(new URL('./fixtures/nx102/', import.meta.url));
  assert.ok(actualParent !== fixturePath && !actualParent.startsWith(fixturePath + path.sep), 'census scratch must stay outside reviewed fixtures');
  const tmpRoot = await fs.mkdtemp(path.join(parent, 'nx102-nx197-'));
  try { return await runRouteCensus({ ...options, tmpRoot }); }
  finally { await fs.rm(tmpRoot, { recursive: true, force: true }); }
}

const owned = row => /^server\/src\/social\/(friends|map_pins|meet)\.js:\d+$/.test(row.source || '');
const key = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
const safetyRoutes = ['/v1/friends/remove', '/v1/friends/block', '/v1/meet/revoke'];
const intentional = row => safetyRoutes.includes(row.template) && ['banned', 'u18'].includes(row.probe);
const bearer = actor => ({ authorization: 'Bearer ' + actor.accessToken });
const pin = { x: 12.4, z: 30.2, color: '#507090' };
const sendPin = (s, actor, fno) => post(s, '/v1/map/pins', { fno, pin }, bearer(actor));
const read = (s, actor, route) => getJson(s.game + route, { headers: bearer(actor) });
const denied = (reply, code) => {
  assert.equal(reply.status, 403, JSON.stringify(reply.body));
  assert.equal(reply.body.error, code);
};

async function isolated(t) {
  const root = process.env.NX197_EVIDENCE_DIR || fileURLToPath(new URL('./', import.meta.url));
  const dir = await fs.mkdtemp(path.join(root, 'nx197-tmp-'));
  let server;
  t.after(async () => {
    try { await server?.app.stop(); }
    finally { await fs.rm(dir, { recursive: true, force: true }); }
  });
  server = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: dir, HP_VOICE_ENABLED: 'false' });
  return server;
}

test('NX197 census resolves owned eligibility gaps and retains only safety and static limiter rows', { timeout: 300000 }, async () => {
  // The reviewed policy is historical; runRouteCensus retains the live ratchet.
  const baseline = JSON.parse(await fs.readFile(new URL('./fixtures/nx102/actor_gate_history.json', import.meta.url), 'utf8')).gaps.filter(owned);
  assert.equal(baseline.length, 44, 'reviewed baseline, distinct from currently open gaps');
  assert.equal(baseline.filter(intentional).length, 12);
  assert.equal(baseline.filter(row => row.reason === 'missing_limiter').length, 2);
  // Keep the immutable adapters unchanged: their GET policy still declares no limiter.
  const result = await censusInTemp();
  const comparison = compareRouteGaps(result.currentGaps.filter(owned), { schemaVersion: 1, gaps: baseline });
  if (process.env.NX197_EVIDENCE_DIR) await fs.writeFile(path.join(process.env.NX197_EVIDENCE_DIR,
    `${process.env.NX197_PHASE || 'final'}-census.json`), JSON.stringify(result, null, 2) + '\n');
  console.log('NX197_CENSUS ' + JSON.stringify({ baseline: baseline.length,
    open: result.currentGaps.filter(owned).length, resolved: comparison.resolvedGaps.length,
    newGaps: result.newGaps.length, coverageErrors: result.coverageErrors.length }));
  assert.deepEqual(result.coverageErrors, []);
  assert.deepEqual(result.newGaps, [], 'the full census must introduce no new keys');
  assert.equal(result.ok, true);
  assert.equal(comparison.ok, true);
  const resolved = new Set(comparison.resolvedGaps.map(key));
  for (const row of baseline.filter(row => !intentional(row) && row.reason === 'accepted_past_auth')) {
    assert.ok(resolved.has(key(row)), `unresolved owned eligibility gap: ${key(row)}`);
  }
  assert.equal(comparison.resolvedGaps.length, 30);
  const remaining = baseline.filter(row => intentional(row) || row.reason === 'missing_limiter');
  assert.deepEqual(result.currentGaps.filter(owned).map(key).sort(), remaining.map(key).sort());
  for (const row of result.currentGaps.filter(owned)) {
    assert.equal(row.reason, intentional(row) ? 'accepted_past_auth' : 'missing_limiter', key(row));
  }
  const routes = new Set(result.inventory.filter(owned).map(row => `${row.mode} ${row.method} ${row.template}`));
  for (const probe of result.probes.filter(row => routes.has(`${row.mode} ${row.method} ${row.template}`) && row.outcome === 'protected' && row.probe !== 'burst')) {
    assert.deepEqual(probe.observed.effects.changed, [], key(probe));
    assert.deepEqual(probe.observed.committedWrites, [], key(probe));
  }
});

test('NX197 pin reads limit the eleventh request per account independently of another account', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'PinReadA'), b = await guest(s, 'PinReadB');
  const start = performance.now(), replies = [];
  for (let i = 0; i < 11; i++) replies.push(await read(s, a, '/v1/map/pins'));
  assert.ok(performance.now() - start < 6000, 'the burst must finish before one token can refill');
  assert.deepEqual(replies.slice(0, 10).map(reply => reply.status), Array(10).fill(200));
  assert.equal(replies[10].status, 429);
  assert.equal(replies[10].body.error, 'rate_limited');
  assert.equal((await read(s, b, '/v1/map/pins')).status, 200);
  const friendship = await s.app.get('friends').add(a.account.id, b.account.id, 'code');
  assert.equal(friendship.ok, true);
  assert.equal((await sendPin(s, a, friendship.fnoA)).status, 200, 'read exhaustion must not spend the POST bucket');
});

test('NX197 banned actor cannot access contact data or send pins, but can remove, block and revoke', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'GateBanA'), b = await guest(s, 'GateBanB'), c = await guest(s, 'GateBanC');
  const friends = s.app.get('friends');
  const ab = await friends.add(a.account.id, b.account.id, 'code');
  const ac = await friends.add(a.account.id, c.account.id, 'code');
  assert.equal(ab.ok, true); assert.equal(ac.ok, true);
  assert.equal((await sendPin(s, b, ab.fnoB)).status, 200);
  const made = await post(s, '/v1/friends/code', {}, bearer(c));
  assert.equal(made.status, 200);
  const link = await post(s, '/v1/meet', { place: 'opera' }, bearer(a));
  assert.equal(link.status, 200);
  const mine = await read(s, a, '/v1/meet/mine');
  assert.equal(mine.status, 200);
  const sanction = await s.app.get('chat').sanction({ accountId: a.account.id, kind: 'ban', ms: 600000, reason: 'nx197 fixture' });
  assert.equal((await s.app.db.one('SELECT status FROM accounts WHERE id=$1', [a.account.id])).status, 'active', 'exercise the timed chat ban too');

  await t.test('banned sender is rejected before any pin reaches the recipient', async () => {
    const sent = await sendPin(s, a, ab.fnoA);
    const inbox = await read(s, b, '/v1/map/pins');
    assert.deepEqual(inbox.body, { pins: [] }, 'a rejected sender must not store a pin');
    denied(sent, 'banned');
  });
  await t.test('banned reads reject before exposing or draining the inbox', async () => {
    denied(await read(s, a, '/v1/map/pins'), 'banned');
    await s.app.get('chat').revokeSanction(sanction.id);
    try {
      assert.deepEqual((await read(s, a, '/v1/map/pins')).body, { pins: [{ x: 12, z: 30, color: pin.color }] });
    } finally {
      await s.app.get('chat').sanction({ accountId: a.account.id, kind: 'ban', ms: 600000, reason: 'nx197 fixture' });
    }
  });
  await t.test('friends list and meet mine are gated', async () => {
    denied(await read(s, a, '/v1/friends'), 'banned');
    denied(await read(s, a, '/v1/meet/mine'), 'banned');
  });
  await t.test('friend-code redeem remains rejected without consuming the code', async () => {
    const reply = await post(s, '/v1/friends/redeem', { code: made.body.code }, bearer(a));
    assert.equal(reply.status, 403);
    assert.ok(['banned', 'friend_denied'].includes(reply.body.error), 'the base already rejects banned redeemers');
    assert.equal((await s.app.db.one('SELECT used_at FROM friend_codes WHERE account_id=$1', [c.account.id])).used_at, null);
  });
  // Persistent bans must also retain the safety boundary, independently of chat cache state.
  await s.app.db.query("UPDATE accounts SET status='banned' WHERE id=$1", [a.account.id]);
  await t.test('the same banned account can remove a friend', async () => {
    const reply = await post(s, '/v1/friends/remove', { fno: ab.fnoA }, bearer(a));
    assert.equal(reply.status, 200); assert.deepEqual(reply.body, { ok: true });
    assert.equal(await friends.isFriend(a.account.id, b.account.id), false);
    assert.equal(await friends.isFriend(b.account.id, a.account.id), false);
  });
  await t.test('the same banned account can block a friend', async () => {
    const reply = await post(s, '/v1/friends/block', { fno: ac.fnoA }, bearer(a));
    assert.equal(reply.status, 200); assert.deepEqual(reply.body, { ok: true });
    assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM social_blocks WHERE account_id=$1 AND target_id=$2', [a.account.id, c.account.id])).n, 1);
  });
  await t.test('the same banned account can revoke its meet link', async () => {
    const reply = await post(s, '/v1/meet/revoke', { id: mine.body.links[0].id }, bearer(a));
    assert.equal(reply.status, 200); assert.deepEqual(reply.body, { ok: true });
    assert.ok((await s.app.db.one('SELECT revoked_at FROM meet_links WHERE account_id=$1', [a.account.id])).revoked_at);
  });
});

test('NX197 durable exhausted minor budget prevents code and meet writes while safety self-service remains open', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'GateMinor', { ageBand: '16-17' });
  const b = await guest(s, 'MinorPeerB'), c = await guest(s, 'MinorPeerC'), friends = s.app.get('friends');
  const ab = await friends.add(a.account.id, b.account.id, 'code'), ac = await friends.add(a.account.id, c.account.id, 'code');
  assert.equal(ab.ok, true); assert.equal(ac.ok, true);
  await s.app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,$3)', [a.account.id, vnDayKey(Date.now()), s.config.safety.minorDailyS]);
  assert.equal(await s.app.get('playtime').usedTodayS(a.account.id), s.config.safety.minorDailyS);
  for (const [route, body, table] of [['/v1/friends/code', {}, 'friend_codes'], ['/v1/meet', { place: 'opera' }, 'meet_links']]) {
    await t.test(route + ' rejects before writing', async () => {
      const reply = await post(s, route, body, bearer(a));
      assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM ${table} WHERE account_id=$1`, [a.account.id])).n, 0);
      denied(reply, 'playtime_over');
      assert.ok(reply.body.retryAfterS > 0); assert.ok(Number.isFinite(Date.parse(reply.body.resetAt)));
    });
  }
  await t.test('exhausted minor can remove and block friends', async () => {
    assert.equal((await post(s, '/v1/friends/remove', { fno: ab.fnoA }, bearer(a))).status, 200);
    assert.equal((await post(s, '/v1/friends/block', { fno: ac.fnoA }, bearer(a))).status, 200);
    assert.equal(await friends.isFriend(a.account.id, b.account.id), false);
    assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM social_blocks WHERE account_id=$1 AND target_id=$2', [a.account.id, c.account.id])).n, 1);
  });
  await t.test('exhausted minor can revoke an existing meet link', async () => {
    const hash = createHash('sha256').update('nx197-minor-owned-link').digest();
    await s.app.db.query("INSERT INTO meet_links(code_hash,account_id,kind,place,expires_at) VALUES($1,$2,'area','opera',now()+interval '1 hour')", [hash, a.account.id]);
    assert.equal((await post(s, '/v1/meet/revoke', { id: hash.toString('hex').slice(0, 12) }, bearer(a))).status, 200);
    assert.ok((await s.app.db.one('SELECT revoked_at FROM meet_links WHERE code_hash=$1', [hash])).revoked_at);
  });
});

test('NX197 adult controls succeed through friends, pins and meet with public meet privacy intact', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'GateAdultA'), b = await guest(s, 'GateAdultB');
  const code = await post(s, '/v1/friends/code', {}, bearer(a));
  assert.equal(code.status, 200);
  assert.equal((await post(s, '/v1/friends/redeem', { code: code.body.code }, bearer(b))).status, 200);
  const list = await read(s, a, '/v1/friends');
  assert.equal(list.status, 200); assert.equal(list.body.friends.length, 1);
  assert.equal((await post(s, '/v1/friends/prefs', { showArea: true }, bearer(a))).status, 200);
  assert.equal((await sendPin(s, a, list.body.friends[0].fno)).status, 200);
  assert.deepEqual((await read(s, b, '/v1/map/pins')).body, { pins: [{ x: 12, z: 30, color: pin.color }] });
  const meet = await post(s, '/v1/meet', { place: 'opera' }, bearer(a));
  assert.equal(meet.status, 200); assert.equal(meet.body.kind, 'area');
  assert.equal((await read(s, a, '/v1/meet/mine')).body.links.length, 1);
  const publicLink = await getJson(s.game + '/v1/meet/' + meet.body.code);
  assert.equal(publicLink.status, 200);
  assert.deepEqual(Object.keys(publicLink.body).sort(), ['expiresAt', 'kind', 'place']);
});

test('NX197 soft-deleted tombstones and invalid tokens keep unauthorized on every owned authenticated route', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'GateDeleted');
  await s.app.db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [a.account.id]);
  const routes = [
    ['GET', '/v1/friends'], ['POST', '/v1/friends/code'], ['POST', '/v1/friends/redeem'],
    ['POST', '/v1/friends/prefs'], ['POST', '/v1/friends/remove'], ['POST', '/v1/friends/block'],
    ['GET', '/v1/map/pins'], ['POST', '/v1/map/pins'], ['POST', '/v1/meet'],
    ['GET', '/v1/meet/mine'], ['POST', '/v1/meet/revoke'],
  ];
  for (const actor of [a, { accessToken: 'invalid-nx197-token' }, { accessToken: '' }]) {
    for (const [method, route] of routes) {
      const reply = method === 'GET' ? await read(s, actor, route) : await post(s, route, {}, bearer(actor));
      assert.equal(reply.status, 401, `${method} ${route}: ${JSON.stringify(reply.body)}`);
      assert.equal(reply.body.error, 'unauthorized', `${method} ${route}`);
    }
  }
});

test('NX197 pin friendship, two-way blocks, age matrix and age-event purge stay enforced', { timeout: 30000 }, async t => {
  const s = await isolated(t), a = await guest(s, 'PinPolicyA'), b = await guest(s, 'PinPolicyB', { ageBand: '16-17' });
  const friends = s.app.get('friends'), ab = await friends.add(a.account.id, b.account.id, 'code');
  assert.equal(ab.ok, true);
  const send = () => sendPin(s, a, ab.fnoA);
  assert.equal((await send()).status, 200);
  s.app.bus.emit('account:age_band', { accountId: b.account.id, band: '16-17' });
  assert.deepEqual((await read(s, b, '/v1/map/pins')).body, { pins: [] }, 'age-band events purge the inbox');
  await s.app.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [b.account.id]);
  denied(await send(), 'pin_denied');
  await s.app.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [b.account.id]);
  assert.equal((await send()).status, 200);
  await s.app.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [b.account.id]);
  assert.deepEqual((await read(s, b, '/v1/map/pins')).body, { pins: [] }, 'age is checked again on delivery');
  await s.app.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [b.account.id]);
  await s.app.db.query('DELETE FROM friends WHERE account_id=$1 AND friend_id=$2', [b.account.id, a.account.id]);
  denied(await send(), 'pin_denied');
  await s.app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,$3,'code')", [b.account.id, a.account.id, ab.fnoB]);
  // Load real persistent block sets while retaining friendship rows to isolate the two directions.
  for (const [from, to] of [[a.account.id, b.account.id], [b.account.id, a.account.id]]) {
    await s.app.db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')", [from, to]);
    s.app.get('chat').forget(a.account.id); s.app.get('chat').forget(b.account.id);
    denied(await send(), 'pin_denied');
    await s.app.db.query('DELETE FROM social_blocks WHERE account_id=$1 AND target_id=$2', [from, to]);
  }
});
