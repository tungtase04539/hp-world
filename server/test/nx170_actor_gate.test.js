import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { runRouteCensus, compareRouteGaps } from '../scripts/route_census.mjs';
import { API_ERR } from '../../js/shared/protocol.js';
import { msUntilVnMidnight, vnDayKey } from '../../js/shared/safety.js';
import { AUTH_ERR } from '../src/api/auth.js';
import { LIMITS } from '../src/game/ratelimit.js';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { guest, post } from './core_util.mjs';

async function censusInTemp(options = {}) {
  const parent = process.env.NX170_EVIDENCE_DIR || os.tmpdir();
  const actualParent = await fs.realpath(parent);
  const fixturePath = await fs.realpath(new URL('./fixtures/nx102/', import.meta.url));
  assert.ok(actualParent !== fixturePath && !actualParent.startsWith(fixturePath + path.sep), 'census scratch must stay outside reviewed fixtures');
  const tmpRoot = await fs.mkdtemp(path.join(parent, 'nx102-nx170-'));
  try { return await runRouteCensus({ ...options, tmpRoot }); }
  finally { await fs.rm(tmpRoot, { recursive: true, force: true }); }
}

const gateUrl = new URL('../src/http/actor_gate.js', import.meta.url);
const fixtures = new URL('./fixtures/nx102/', import.meta.url);
const owned = row => /^server\/src\/api\/(badges|google|resident|tour_stamps|npc)\.js:\d+$/.test(row.source || '');
const key = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
const intentional = row => row.template === '/v1/auth/google/unlink' && row.probe === 'banned';
const namedPolicies = new Map([
  ['GET /v1/account/badges', 'platformRead'],
  ['POST /v1/account/badges/import', 'platformWrite'],
  ['POST /v1/auth/google/unlink', 'googleLinkAccount'],
]);
const json = async name => JSON.parse(await fs.readFile(new URL(name, fixtures), 'utf8'));
const evidence = async (name, value) => {
  if (process.env.NX170_EVIDENCE_DIR) await fs.writeFile(path.join(process.env.NX170_EVIDENCE_DIR,
    `${process.env.NX170_PHASE || 'final'}-${name}.json`), JSON.stringify(value, null, 2) + '\n');
};
async function loadGate() {
  assert.ok(existsSync(gateUrl), 'shared actor eligibility must be implemented before routes perform work');
  const module = await import(gateUrl);
  assert.equal(typeof module.gateActor, 'function');
  assert.equal(module.ACTOR_GATE_VERSION, 'actor-gate/1');
  return module.gateActor;
}

let production;
async function census() {
  if (!production) production = (async () => {
    const { adapters } = await json('adapters.json');
    const limitsSource = await fs.readFile(new URL('../src/game/ratelimit.js', import.meta.url), 'utf8');
    // Reviewed fixtures remain read-only. The documented adapters hook supplies
    // the three new policies; the harness still observes real named bucket use.
    const policies = adapters.map(adapter => {
      const name = namedPolicies.get(`${adapter.method} ${adapter.template}`);
      if (!name) return adapter;
      const line = limitsSource.split('\n').findIndex(row => row.startsWith(`  ${name}:`)) + 1;
      assert.ok(line > 0, `the named bucket must already exist: ${name}`);
      return { ...adapter, limiter: { kind: 'named', name, bucket: 'account', source: `server/src/game/ratelimit.js:${line}` } };
    });
    const result = await censusInTemp({ adapters: policies });
    // Historical cases survive pruning; the live census still uses gaps.json.
    const baseline = (await json('actor_gate_history.json')).gaps.filter(owned);
    const current = result.currentGaps.filter(owned);
    const comparison = compareRouteGaps(current, { schemaVersion: 1, gaps: baseline });
    const resolved = comparison.resolvedGaps;
    await evidence('census', result);
    await evidence('owned-rows', baseline.map(row => ({ key: key(row), source: row.source, before: row.reason,
      after: resolved.some(after => key(after) === key(row)) ? 'resolved' : current.find(after => key(after) === key(row))?.reason || 'absent',
      intentional: intentional(row) ? 'intentional_privacy_unlink' : null })));
    console.log('NX170_CENSUS ' + JSON.stringify({ ownedBaseline: baseline.length, ownedOpen: current.length,
      ownedResolved: resolved.length, ownedRejectedWithSideEffect: current.filter(row => row.reason === 'rejected_with_side_effect').length,
      newGaps: result.newGaps.length, coverageErrors: result.coverageErrors.length }));
    return result;
  })();
  return production;
}

test('NX170 census resolves every non-intentional owned row with no new gaps or rejected writes', { timeout: 300000 }, async () => {
  const result = await census(), baseline = (await json('actor_gate_history.json')).gaps.filter(owned);
  const comparison = compareRouteGaps(result.currentGaps.filter(owned), { schemaVersion: 1, gaps: baseline });
  assert.equal(baseline.length, 25);
  assert.equal(baseline.filter(row => row.reason === 'rejected_with_side_effect').length, 1);
  assert.deepEqual(result.coverageErrors, []);
  assert.deepEqual(result.newGaps, [], 'the full census must introduce no new gap keys');
  // Only the six static limiter allowances resolve under this adapter hook.
  assert.deepEqual(result.staleResolvedGaps.map(key).sort(), baseline.filter(row => row.probe === 'burst').map(key).sort());
  assert.equal(comparison.ok, true);
  const resolved = new Set(comparison.resolvedGaps.map(key));
  for (const row of baseline.filter(row => !intentional(row))) assert.ok(resolved.has(key(row)), `unresolved owned gap: ${key(row)}`);
  assert.deepEqual(result.currentGaps.filter(owned).map(key).sort(), baseline.filter(intentional).map(key).sort());
  assert.equal(comparison.resolvedGaps.length, 23);
  for (const probe of result.probes.filter(row => owned({ source: result.inventory.find(route =>
    route.mode === row.mode && route.method === row.method && route.template === row.template)?.source }) && row.outcome === 'protected' && row.probe !== 'burst')) {
    assert.deepEqual(probe.observed.effects.changed, [], key(probe));
    assert.equal(probe.observed.effects.imageWrites, 0, key(probe));
  }
  for (const [route, name] of namedPolicies) {
    const bursts = result.probes.filter(row => `${row.method} ${row.template}` === route && row.probe === 'burst');
    assert.equal(bursts.length, 2, route);
    for (const probe of bursts) {
      assert.equal(probe.outcome, 'protected', key(probe));
      assert.ok(probe.observed.limiterChecks.some(check => check.name === name && check.bucket === 'account' && check.rejected), key(probe));
    }
  }
});

function stub({ row = { status: 'active', age_band: '18+' }, banned = false, blocked = false } = {}) {
  const calls = [], services = new Map([
    ['chat', { isBanned(id) { calls.push(['ban', id]); return banned; } }],
    ['playtime', { async blocked(id, band) { calls.push(['playtime', id, band]); return { blocked, retryAfterS: 321 }; } }],
  ]);
  const app = { config: {}, has: name => services.has(name), get: name => services.get(name),
    db: { async one(_sql, params) { calls.push(['account', ...params]); return row; } } };
  return { app, services, calls };
}
const accountId = '12345678-1234-4234-8234-123456789abc';
const rejects = (gate, app, status, code, options) => assert.rejects(gate(app, accountId, options), { status, code });

test('NX170 actor gate follows join ordering, codes and the Vietnam reset boundary', async t => {
  const gate = await loadGate(), now = Date.UTC(2026, 10, 12, 8, 30);
  t.mock.timers.enable({ apis: ['Date'], now });
  t.after(() => t.mock.timers.reset());
  for (const row of [null, { status: 'deleted', age_band: 'u12' }]) {
    const s = stub({ row, banned: true, blocked: true });
    s.services.clear();
    await rejects(gate, s.app, 401, API_ERR.UNAUTHORIZED);
    assert.deepEqual(s.calls, [['account', accountId]], 'missing/deleted wins before services or age');
  }
  for (const status of ['banned', 'suspended']) {
    const s = stub({ row: { status, age_band: 'u12' }, blocked: true });
    s.services.clear();
    await rejects(gate, s.app, 403, AUTH_ERR.BANNED);
    assert.deepEqual(s.calls, [['account', accountId]]);
  }
  const timed = stub({ row: { status: 'active', age_band: 'u12' }, banned: true, blocked: true });
  await rejects(gate, timed.app, 403, AUTH_ERR.BANNED);
  assert.deepEqual(timed.calls.map(call => call[0]), ['account', 'ban']);
  const young = stub({ row: { status: 'active', age_band: 'u12' }, blocked: true });
  young.services.delete('playtime');
  await rejects(gate, young.app, 403, API_ERR.AGE_BLOCKED);
  assert.deepEqual(young.calls.map(call => call[0]), ['account', 'ban']);
  for (const age_band of ['12-13', '14-15', '16-17', null]) {
    const s = stub({ row: { status: 'active', age_band }, blocked: true });
    await assert.rejects(gate(s.app, accountId), error => {
      assert.equal(error.status, 403); assert.equal(error.code, API_ERR.PLAYTIME_OVER);
      assert.deepEqual(error.extra, { retryAfterS: 321, resetAt: new Date(now + msUntilVnMidnight(now)).toISOString() });
      assert.equal(error.extra.resetAt, '2026-11-12T17:00:00.000Z'); return true;
    });
    assert.deepEqual(s.calls, [['account', accountId], ['ban', accountId], ['playtime', accountId, age_band]]);
  }
  const adult = stub(); adult.services.delete('playtime');
  assert.deepEqual(await gate(adult.app, accountId), { accountId, ageBand: '18+', status: 'active' });
  assert.deepEqual(adult.calls.map(call => call[0]), ['account', 'ban']);
  const minor = stub({ row: { status: 'active', age_band: '16-17' } });
  assert.deepEqual(await gate(minor.app, accountId), { accountId, ageBand: '16-17', status: 'active' });
  assert.deepEqual(minor.calls.at(-1), ['playtime', accountId, '16-17']);
});

test('NX170 missing or failed required services fail closed; gate options and public-demo age are explicit', async () => {
  const gate = await loadGate();
  for (const service of ['chat', 'playtime']) {
    const s = stub({ row: { status: 'active', age_band: '16-17' } });
    s.services.delete(service);
    await rejects(gate, s.app, 503, 'service_unavailable');
  }
  const noDb = stub(); delete noDb.app.db;
  await rejects(gate, noDb.app, 503, 'service_unavailable');
  const broken = stub(); broken.app.db.one = async () => { throw Error('offline'); };
  await rejects(gate, broken.app, 503, 'service_unavailable');
  for (const value of [{}, { blocked: async () => null }, { blocked: async () => { throw Error('offline'); } }]) {
    const s = stub({ row: { status: 'active', age_band: '16-17' } });
    s.services.set('playtime', value);
    await rejects(gate, s.app, 503, 'service_unavailable');
  }
  const optional = stub({ row: { status: 'active', age_band: '16-17' } }); optional.services.delete('playtime');
  assert.deepEqual(await gate(optional.app, accountId, { playtime: false }), { accountId, ageBand: '16-17', status: 'active' });
  await rejects(gate, optional.app, 403, API_ERR.AGE_BLOCKED, { minAgeOk: band => band === '18+' });
  for (const age_band of [null, '12-13', '14-15']) {
    const s = stub({ row: { status: 'active', age_band } }); s.app.config.demo = { public: true };
    await rejects(gate, s.app, 403, API_ERR.AGE_BLOCKED);
  }
});

test('NX170 public demo rejects every age band except 16-17 and 18+', async () => {
  const gate = await loadGate();
  for (const age_band of ['u12', '12-13', '14-15', null, undefined, 'unknown']) {
    const s = stub({ row: { status: 'active', age_band } });
    s.app.config.demo = { public: true };
    s.services.delete('playtime');
    await rejects(gate, s.app, 403, API_ERR.AGE_BLOCKED);
    assert.deepEqual(s.calls, [['account', accountId], ['ban', accountId]], 'demo age is checked before playtime');
  }
  for (const age_band of ['16-17', '18+']) {
    const s = stub({ row: { status: 'active', age_band } });
    s.app.config.demo = { public: true };
    assert.deepEqual(await gate(s.app, accountId), { accountId, ageBand: age_band, status: 'active' });
  }
});

test('NX170 exhausted minor budget rejects NPC talk before committed writes and leaves the DB unchanged', { timeout: 300000 }, async () => {
  const result = await census();
  const probe = result.probes.find(row => row.mode === 'on' && row.template === '/v1/npc/talk' && row.probe === 'u18');
  assert.ok(probe); assert.equal(probe.observed.status, 403); assert.equal(probe.observed.code, API_ERR.PLAYTIME_OVER);
  assert.deepEqual(probe.observed.effects.changed, []);
  assert.deepEqual(probe.observed.committedWrites, []);
});

async function isolatedServer(t, over = {}, opts = {}) {
  const dir = await fs.mkdtemp(path.join(process.env.NX170_EVIDENCE_DIR || path.dirname(new URL(import.meta.url).pathname), 'nx170-tmp-'));
  let server;
  t.after(async () => { try { await server?.app.stop(); } finally { await fs.rm(dir, { recursive: true, force: true }); } });
  server = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: dir, HP_VOICE_ENABLED: 'false', ...over }, opts);
  return server;
}

test('NX170 badge import bursts return the existing named account bucket 429 shape', { timeout: 30000 }, async t => {
  const s = await isolatedServer(t, { BADGES_IMPORT: 'true' }), a = await guest(s, 'GateBadge');
  const checks = [], rl = s.app.get('ratelimit'), check = rl.checkHttp;
  rl.checkHttp = (name, id, options) => { const result = check(name, id, options); checks.push({ name, id, result }); return result; };
  const replies = await Promise.all(Array.from({ length: LIMITS.platformWrite[1] + 2 }, () =>
    post(s, '/v1/account/badges/import', { progress: {} }, { authorization: 'Bearer ' + a.accessToken })));
  assert.ok(replies.some(reply => reply.status === 200), 'the adult control must import');
  const limited = replies.filter(reply => reply.status === 429);
  assert.ok(limited.length > 0, 'a badge import burst must exhaust platformWrite');
  for (const reply of limited) {
    assert.equal(reply.body.error, API_ERR.RATE_LIMITED);
    assert.ok(Number.isInteger(reply.body.retryAfterS) && reply.body.retryAfterS >= 1);
  }
  assert.ok(checks.some(row => row.name === 'platformWrite' && row.id === a.account.id && row.result), '429 must come from the named account bucket');
});

test('NX170 gameplay gates precede provider work while unlink and safety self-service remain open', { timeout: 30000 }, async t => {
  let verifies = 0;
  const s = await isolatedServer(t, { GOOGLE_CLIENT_ID: 'nx170-local' }, { googleVerify: async () => { verifies++; return null; } });
  const a = await guest(s, 'GateIdentity', { ageBand: '16-17' }), id = a.account.id;
  await s.app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,$3)', [id, vnDayKey(Date.now()), s.config.safety.minorDailyS]);
  let reply = await post(s, '/v1/auth/google/link', { accessToken: a.accessToken, idToken: 'synthetic' });
  assert.equal(reply.status, 403); assert.equal(reply.body.error, API_ERR.PLAYTIME_OVER); assert.equal(verifies, 0);
  for (const [status, age] of [['active', '16-17'], ['active', 'u12'], ['banned', '18+']]) {
    await s.app.db.query('UPDATE accounts SET status=$2,age_band=$3,google_linked_at=now() WHERE id=$1', [id, status, age]);
    await s.app.db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)", ['nx170-privacy', id]);
    reply = await post(s, '/v1/auth/google/unlink', { accessToken: a.accessToken });
    assert.equal(reply.status, 200); assert.deepEqual(reply.body, { linked: false });
    assert.equal((await s.app.db.one("SELECT count(*)::int AS n FROM identities WHERE account_id=$1 AND provider='google'", [id])).n, 0);
    assert.equal((await s.app.db.one('SELECT google_linked_at FROM accounts WHERE id=$1', [id])).google_linked_at, null);
  }
  assert.equal((await getJson(s.game + '/v1/auth/options')).status, 200);
  reply = await post(s, '/v1/account/delete-request', { accessToken: a.accessToken });
  assert.equal(reply.status, 200, 'banned accounts retain deletion self-service');
  await s.app.db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
  assert.equal((await post(s, '/v1/auth/google/unlink', { accessToken: a.accessToken })).status, 401);
});

test('NX170 every Provides expression is present and the shared export is callable', async () => {
  const rules = [
    ['server/src/http/actor_gate.js', /export async function gateActor\(/],
    ['server/src/http/actor_gate.js', /export const ACTOR_GATE_VERSION\s*=\s*'actor-gate\/1'/],
    ...['npc', 'badges', 'resident', 'tour_stamps', 'google'].map(name => [`server/src/api/${name}.js`, /gateActor/]),
  ];
  for (const [file, regex] of rules) {
    const url = new URL('../../' + file, import.meta.url);
    assert.ok(existsSync(url), `missing Provides file: ${file}`);
    assert.match(await fs.readFile(url, 'utf8'), regex, file);
  }
  assert.equal(typeof await loadGate(), 'function');
});
