import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { runRouteCensus, compareRouteGaps } from '../scripts/route_census.mjs';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { vnDayKey } from '../../js/shared/safety.js';

async function censusInTemp(options = {}) {
  const parent = process.env.OUT || os.tmpdir();
  const actualParent = await fs.realpath(parent);
  const fixturePath = await fs.realpath(new URL('./fixtures/nx102/', import.meta.url));
  assert.ok(actualParent !== fixturePath && !actualParent.startsWith(fixturePath + path.sep), 'census scratch must stay outside reviewed fixtures');
  const tmpRoot = await fs.mkdtemp(path.join(parent, 'nx102-nx196-'));
  try { return await runRouteCensus({ ...options, tmpRoot }); }
  finally { await fs.rm(tmpRoot, { recursive: true, force: true }); }
}

const fixtures = new URL('./fixtures/nx102/', import.meta.url);
const owned = row => /^server\/src\/api\/(platform|platform_profile|platform_party_chat|platform_push)\.js:\d+$/.test(row.source || '');
const key = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
// These ownership-only boundaries create neither rewards nor player contact.
// Keep NX170's privacy/safety self-service independent of gameplay eligibility.
const selfService = new Map([
  ['GET /v1/platform/mail', 'intentional_own_data'],
  ['GET /v1/platform/party', 'intentional_own_data'],
  ['GET /v1/platform/party/invites', 'intentional_own_data'],
  ['POST /v1/platform/party/leave', 'intentional_leave'],
  ['GET /v1/platform/settings', 'intentional_settings'],
  ['POST /v1/platform/settings', 'intentional_settings'],
  ['GET /v1/platform/referral', 'intentional_own_data'],
  ['GET /v1/platform/profile/me', 'intentional_own_data'],
  ['GET /v1/platform/photos', 'intentional_own_data'],
  ['POST /v1/platform/profile/:id/report', 'intentional_safety'],
  ['POST /v1/platform/push/unsubscribe', 'intentional_privacy'],
]);
const intentional = row => row.probe === 'u18' && selfService.has(`${row.method} ${row.template}`);
const readJson = async name => JSON.parse(await fs.readFile(new URL(name, fixtures), 'utf8'));
const evidence = async (name, data) => {
  if (process.env.OUT) await fs.writeFile(path.join(process.env.OUT,
    `nx196-${process.env.NX196_PHASE || 'final'}-${name}.json`), JSON.stringify(data, null, 2) + '\n');
};

test('NX196 census resolves every non-intentional platform gap without new gaps or rejected writes', { timeout: 300000 }, async () => {
  // Preserve all historical gates independently of the pruned allowance file.
  const baseline = (await readJson('actor_gate_history.json')).gaps.filter(owned);
  const result = await censusInTemp();
  const currentGaps = result.currentGaps.filter(owned);
  const comparison = compareRouteGaps(currentGaps, { schemaVersion: 1, gaps: baseline });
  const resolvedGaps = comparison.resolvedGaps;
  await evidence('census', result);
  await evidence('owned-rows', baseline.map(row => ({ key: key(row), source: row.source,
    outcome: resolvedGaps.some(after => key(after) === key(row)) ? 'resolved' : 'open',
    intentional: intentional(row) ? selfService.get(`${row.method} ${row.template}`) : null })));
  console.log('NX196_CENSUS ' + JSON.stringify({ baseline: baseline.length, resolved: resolvedGaps.length,
    intentional: currentGaps.filter(intentional).length, open: currentGaps.length, newGaps: result.newGaps.length,
    coverageErrors: result.coverageErrors.length }));
  assert.equal(baseline.length, 50, 'the pinned base has 50 owned u18 gaps');
  assert.ok(baseline.every(row => row.probe === 'u18' && row.reason === 'accepted_past_auth'));
  assert.deepEqual(result.coverageErrors, []);
  assert.deepEqual(result.newGaps, [], 'retain the complete census ratchet');
  assert.equal(result.ok, true);
  assert.equal(comparison.ok, true);
  const resolved = new Set(resolvedGaps.map(key));
  for (const row of baseline.filter(row => !intentional(row))) assert.ok(resolved.has(key(row)), `unresolved platform gap: ${key(row)}`);
  assert.deepEqual(currentGaps.map(key).sort(), baseline.filter(intentional).map(key).sort());
  assert.equal(resolvedGaps.length, 28);
  assert.equal(currentGaps.length, 22);
  const routeOwned = row => result.inventory.some(route => route.mode === row.mode && route.method === row.method && route.template === row.template && owned(route));
  for (const row of result.probes.filter(row => routeOwned(row) && row.outcome === 'protected' && row.probe !== 'burst')) {
    assert.deepEqual(row.observed.effects.changed, [], key(row));
    assert.equal(row.observed.effects.imageWrites, 0, key(row));
    assert.deepEqual(row.observed.committedWrites, [], key(row));
  }
});

async function isolatedServer(t) {
  const root = process.env.OUT || path.dirname(new URL(import.meta.url).pathname);
  const dir = await fs.mkdtemp(path.join(root, 'nx196-tmp-'));
  let server;
  t.after(async () => {
    try { await server?.app.stop(); }
    finally { await fs.rm(dir, { recursive: true, force: true }); }
  });
  server = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: dir, HP_VOICE_ENABLED: 'false' });
  return server;
}

let serial = 0;
async function actor(s, { age = '18+', used = 0, status = 'active', live = false } = {}) {
  const id = randomUUID(), name = `Gate${++serial}`;
  await s.app.db.query(`WITH account AS (
    INSERT INTO accounts(id,age_band,created_at,play_seconds) VALUES($1,$2,now()-interval '8 days',7200) RETURNING id
  ), character AS (
    INSERT INTO characters(account_id,nickname,discriminator,display_name) SELECT id,$3,1001,$3 FROM account
  ) INSERT INTO identities(provider,subject,account_id) SELECT 'google','nx196:' || id,id FROM account`, [id, age, name]);
  if (used) await s.app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)', [id, vnDayKey(Date.now()), used]);
  const token = await s.app.get('auth').issueAccess({ id, kind: 'guest' });
  if (status !== 'active') await s.app.db.query('UPDATE accounts SET status=$2 WHERE id=$1', [id, status]);
  let session;
  if (live) {
    session = s.app.get('sessions').create(id);
    Object.assign(session, { ageBand: age, state: 'active', conn: { send: () => 1, close() {} },
      displayName: name, channel: 1, playSeconds: 7200, accountCreatedMs: Date.now() - 8 * 86400000,
      lastActiveMs: s.app.nowMs(), lastAcceptT: Math.floor(s.app.nowMs()), blocked: new Set() });
  }
  return { id, token, session };
}

async function request(s, who, method, route, body = {}) {
  return getJson(s.game + route, { method, headers: {
    ...(who ? { authorization: 'Bearer ' + who.token } : {}),
    ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
  }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000) });
}
const denied = (reply, code, status = 403) => {
  assert.equal(reply.status, status);
  assert.equal(reply.body.error, code);
};

async function mail(s, ids) {
  const p = s.app.get('platform');
  const draft = await p.draftMail({ subjectVi: 'Quà kiểm thử', subjectEn: 'Test gift', bodyVi: 'Quà thử nghiệm.', bodyEn: 'A test gift.',
    expiresAt: new Date(Date.now() + 86400000).toISOString(), attachments: [{ kind: 'money', amount: 123 }, { kind: 'title', itemId: 'nx196.title' }],
    audience: { kind: 'accounts', ids } }, 'nx196-prepare');
  await p.approveMail(draft.id, 'nx196-approve');
  return draft.id;
}
async function balances(s, ids) {
  const tables = ['game.mail_receipt', 'game.platform_grant', 'wallet_ledger'];
  return Object.fromEntries(await Promise.all(tables.map(async table => [table,
    (await s.app.db.query(`SELECT * FROM ${table} WHERE account_id=ANY($1::uuid[]) ORDER BY account_id${table === 'wallet_ledger' ? ',id' : ''}`, [ids])).rows])));
}
async function friend(s, a, b) {
  await s.app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')", [a.id, b.id]);
  await Promise.all([s.app.get('chat').loadAccount(a.id), s.app.get('chat').loadAccount(b.id)]);
}

test('NX196 active timed ban rejects mail before receipts, grants or wallet change; status ban retains 401', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t), timed = await actor(s), statusBan = await actor(s, { status: 'banned' });
  const campaign = await mail(s, [timed.id]);
  // Give the inactive control the same claimable receipt without changing its status.
  await s.app.db.query('INSERT INTO game.mail_receipt(campaign_id,account_id) VALUES($1,$2)', [campaign, statusBan.id]);
  const chat = s.app.get('chat');
  const sanction = await chat.sanction({ accountId: timed.id, kind: 'ban', ms: 60000, reason: 'nx196-test' });
  assert.ok(Date.parse(sanction.until) > Date.now());
  assert.equal(chat.isBanned(timed.id), true);
  assert.equal((await s.app.db.one('SELECT status FROM accounts WHERE id=$1', [timed.id])).status, 'active');
  const before = await balances(s, [timed.id, statusBan.id]);
  const timedReply = await request(s, timed, 'POST', `/v1/platform/mail/${campaign}/claim`);
  const statusReply = await request(s, statusBan, 'POST', `/v1/platform/mail/${campaign}/claim`);
  const after = await balances(s, [timed.id, statusBan.id]);
  assert.deepEqual(after, before, 'both rejected claims must preserve full receipts, grant rows and wallet ledger');
  denied(statusReply, 'unauthorized', 401);
  denied(timedReply, 'banned');
});

test('NX196 durable exhausted minor rejects party invite and chat before any party or message row', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t);
  const minor = await actor(s, { age: '16-17', used: s.config.safety.minorDailyS, live: true }), peer = await actor(s);
  const speaker = await actor(s, { age: '16-17', used: s.config.safety.minorDailyS, live: true });
  await friend(s, minor, peer);
  const inviteReply = await request(s, minor, 'POST', '/v1/platform/party/invite', { to: peer.id });
  const inviteRows = await s.app.db.one('SELECT count(*)::int AS n FROM game.party_invite WHERE from_id=$1', [minor.id]);
  const memberRows = await s.app.db.one('SELECT count(*)::int AS n FROM game.party_member WHERE account_id=$1', [minor.id]);
  // Seed a real party for chat, so a missing-membership business error cannot mask the gate.
  const party = await s.app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [peer.id]);
  await s.app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$3),($2,$3)', [speaker.id, peer.id, party.id]);
  const chatReply = await request(s, speaker, 'POST', '/v1/platform/party/chat', { text: 'Chào cả nhóm' });
  assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM game.party_chat WHERE account_id=$1', [speaker.id])).n, 0);
  assert.equal(inviteRows.n, 0, 'no invitation before playtime admission');
  assert.equal(memberRows.n, 0, 'no implicit party creation before playtime admission');
  for (const reply of [inviteReply, chatReply]) {
    denied(reply, 'playtime_over');
    assert.ok(Number.isInteger(reply.body.retryAfterS) && reply.body.retryAfterS > 0);
    assert.ok(Number.isFinite(Date.parse(reply.body.resetAt)));
  }
});

test('NX196 deleted and missing accounts retain 401 on every owned authenticated route', { timeout: 60000 }, async t => {
  const s = await isolatedServer(t), routes = (await readJson('routes.json')).routes.filter(row => owned(row) && row.classification === 'player-authenticated');
  assert.equal(routes.length, 25);
  const target = randomUUID(), checks = [];
  for (const status of ['deleted', 'missing']) {
    for (const row of routes) {
      const who = await actor(s, { age: 'u12', status: status === 'deleted' ? 'deleted' : 'active' });
      if (status === 'missing') await s.app.db.query('DELETE FROM accounts WHERE id=$1', [who.id]);
      const reply = await request(s, who, row.method, row.template.replace(':id', target));
      denied(reply, 'unauthorized', 401);
      checks.push({ state: status, method: row.method, template: row.template, status: reply.status, code: reply.body.error });
    }
  }
  await evidence('deleted-routes', checks);
});

test('NX196 active adult succeeds once per source and mail retry keeps grant idempotency', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t), adult = await actor(s, { live: true }), peer = await actor(s);
  const campaign = await mail(s, [adult.id]);
  const claim = await request(s, adult, 'POST', `/v1/platform/mail/${campaign}/claim`);
  assert.equal(claim.status, 200); assert.deepEqual(claim.body, { claimed: true, already: false });
  const before = await balances(s, [adult.id]);
  const retry = await request(s, adult, 'POST', `/v1/platform/mail/${campaign}/claim`);
  assert.equal(retry.status, 200); assert.equal(retry.body.already, true);
  assert.deepEqual(await balances(s, [adult.id]), before);
  const profile = await request(s, adult, 'POST', '/v1/platform/profile');
  assert.equal(profile.status, 200); assert.deepEqual(profile.body, { saved: true });
  await friend(s, adult, peer);
  const invite = await request(s, adult, 'POST', '/v1/platform/party/invite', { to: peer.id });
  assert.equal(invite.status, 200, invite.body?.error);
  const sent = await request(s, adult, 'POST', '/v1/platform/party/chat', { text: 'Chào cả nhóm' });
  assert.equal(sent.status, 200); assert.ok(sent.body.id);
  const sub = await request(s, adult, 'POST', '/v1/platform/push/subscribe', {
    endpoint: 'https://updates.push.services.mozilla.com/nx196-adult', keys: { p256dh: 'A'.repeat(48), auth: 'B'.repeat(24) },
  });
  assert.equal(sub.status, 200); assert.deepEqual(sub.body, { enabled: true });
  assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM game.push_subscription WHERE account_id=$1', [adult.id])).n, 1);
});

test('NX196 privacy, own-data, leaving and safety routes stay reachable during timed ban, age and budget restrictions', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t), who = await actor(s, { age: '16-17', used: s.config.safety.minorDailyS, live: true }), peer = await actor(s, { live: true });
  const chat = s.app.get('chat'), isBanned = chat.isBanned.bind(chat);
  chat.isBanned = id => id === who.id || isBanned(id);
  // The 16-17 budget is durable before any playtime service read.
  assert.equal((await s.app.get('playtime').blocked(who.id, '16-17')).blocked, true);
  await s.app.db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [who.id]);
  const calls = [];
  for (const [route, kind] of selfService) {
    const space = route.indexOf(' '), method = route.slice(0, space), template = route.slice(space + 1);
    const reply = await request(s, who, method, template.replace(':id', peer.id));
    assert.equal(reply.status, 200, `${kind}: ${route} -> ${reply.body?.error}`);
    calls.push({ method, template, kind, status: reply.status });
  }
  await evidence('self-service', calls);
});

test('NX196 default gate runs once before data access, keeps age order and fails closed without services', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t), who = await actor(s, { age: '16-17' }), peer = await actor(s);
  const chat = s.app.get('chat'), playtime = s.app.get('playtime');
  let bans = 0, budgets = 0;
  const isBanned = chat.isBanned.bind(chat), blocked = playtime.blocked.bind(playtime);
  chat.isBanned = id => { bans++; return isBanned(id); };
  playtime.blocked = (...args) => { budgets++; return blocked(...args); };
  // Profile enrichment previously authenticated twice when talents was present.
  assert.equal((await request(s, who, 'GET', `/v1/platform/profile/${peer.id}`)).status, 200);
  assert.equal(bans, 1); assert.equal(budgets, 1);
  await s.app.db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [who.id]);
  const ageReply = await request(s, who, 'POST', '/v1/platform/profile');
  denied(ageReply, 'age_blocked'); assert.equal(bans, 2); assert.equal(budgets, 1);
  await s.app.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [who.id]);
  chat.isBanned = undefined;
  denied(await request(s, who, 'POST', '/v1/platform/profile'), 'service_unavailable', 503);
  chat.isBanned = isBanned;
  playtime.blocked = undefined;
  denied(await request(s, who, 'POST', '/v1/platform/profile'), 'service_unavailable', 503);
  assert.equal(await s.app.db.one('SELECT 1 FROM game.profile WHERE account_id=$1', [who.id]), null);
  assert.equal((await request(s, null, 'GET', '/v1/platform/config')).status, 200);
  denied(await request(s, null, 'POST', '/v1/platform/profile'), 'unauthorized', 401);
});

test('NX196 every Provides expression is present', async () => {
  for (const [file, regex] of [
    ['server/src/api/platform.js', /gateActor/],
    ['server/src/api/platform_profile.js', /gateActor|account\(req,\s*\{/],
    ['server/test/nx196_platform_gate.test.js', /resolvedGaps/],
  ]) assert.ok(regex.test(await fs.readFile(new URL('../../' + file, import.meta.url), 'utf8')), `${file}: ${regex}`);
});
