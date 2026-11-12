import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { queryObjects } from 'node:v8';
import { setTimeout as delay } from 'node:timers/promises';
import { bootTestServer } from './helpers/client.mjs';
import { FEATURES } from '../src/main.js';
import { LIMITS } from '../src/game/ratelimit.js';
import { vnDayKey } from '../../js/shared/safety.js';
import { makeShipShift } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { BUS_EVENTS } from '../../js/shared/v2/bus_events.js';
import { createRouter } from '../src/http/router.js';
import { createPortShips } from '../src/game/jobs4/port.js';
import { V2_CLOCK_EPOCH_MS, realMsUntilGameHour, vnDay } from '../../js/shared/v2/clock.js';

const root = new URL('../../', import.meta.url);
const read = async file => fs.readFile(new URL(file, root), 'utf8');
const policies = {
  'server/src/api/jobs3.js': { jobs3ReadLimiter: 'platformRead', jobs3WriteLimiter: 'platformWrite' },
  'server/src/api/jobs4.js': { jobs4ReadLimiter: 'platformRead', jobs4WriteLimiter: 'platformRead', jobs4GroupWriteLimiter: 'platformWrite' },
  'server/src/api/quest3.js': { quest3ReadLimiter: 'platformRead', quest3RideLimiter: 'platformWrite' },
  'server/src/game/jobs4/port.js': { portReadLimiter: 'platformRead', portWriteLimiter: 'platformWrite' },
  'server/src/game/jobs4/service.js': { serviceReadLimiter: 'platformRead' },
  'server/src/game/jobs4/service_tour.js': { tourReadLimiter: 'platformRead', tourWriteLimiter: 'platformWrite' },
};
const owned = Object.keys(policies);
const adapters = JSON.parse(await read('server/test/fixtures/nx102/adapters.json')).adapters
  .filter(row => owned.some(file => row.source.startsWith(file + ':')) && row.template !== '/v1/quest3/intent');
const gaps = JSON.parse(await read('server/test/fixtures/nx102/gaps.json')).gaps;
const key = row => `${row.mode} ${row.method} ${row.template}`;
const rows = adapters.flatMap(row => row.modes.map(mode => ({ ...row, mode })));
const minorKeys = ['GET /v1/jobs4/port/state', ...['action', 'cancel', 'create', 'leave', 'start'].map(op => 'POST /v1/jobs4/port/' + op)];
const minorRows = rows.filter(row => row.mode === 'on' && minorKeys.includes(`${row.method} ${row.template}`));
assert.equal(rows.length, 37, 'exercise every owned census burst row');
// NX211 can mark the adapters inline and remove resolved gaps without retiring
// any of these 37 regression cases or the six original minor protections.
for (const gap of gaps.filter(row => row.probe === 'burst' && row.reason === 'missing_limiter' &&
  owned.some(file => row.source.startsWith(file + ':')))) assert.ok(rows.some(row => key(row) === key(gap)), 'no owned gap omitted');
assert.deepEqual(minorRows.map(key).sort(), minorKeys.map(value => 'on ' + value).sort(), 'exercise every original port u18 gap');
const tables = Object.fromEntries(await Promise.all(['economy', 'ranks', 'jobs'].map(async name =>
  [name, JSON.parse(await read(`content/v2/${name}.json`))])));
const evidence = { routes: [], minors: [] };
const evidencePath = process.env.OUT && process.env.NX176_PHASE
  ? path.join(process.env.OUT, process.env.NX176_PHASE + '.json') : null;
// OUT is shared by every job's test harness; only an explicit NX176 final
// capture may consume this job's baseline artifact.
const baseEvidence = process.env.OUT && process.env.NX176_PHASE === 'final'
  ? await fs.readFile(path.join(process.env.OUT, 'base-red.json'), 'utf8').then(JSON.parse).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }) : null;

for (const [file, bindings] of Object.entries(policies)) test(`inline LIMITS policy and Provides: ${file}`, async () => {
  const source = await read(file);
  assert.ok(/\b\w+Limiter\s*=\s*createKeyedLimiter\(\{\s*rate\s*:/.test(source), 'Provides: inline limiter is present');
  for (const [binding, name] of Object.entries(bindings)) {
    // Same binding/rate/burst grammar as route_census.mjs::limiterPolicy.
    const match = new RegExp(`\\b${binding}\\s*=\\s*createKeyedLimiter\\(\\{\\s*rate\\s*:\\s*([^,}]+),\\s*burst\\s*:\\s*([^,}]+)`).exec(source);
    assert.ok(match, `${binding}: census inline binding is present`);
    assert.deepEqual([Number(match[1]), Number(match[2])], LIMITS[name], `${binding} reuses LIMITS.${name}`);
    assert.ok(Object.values(LIMITS).some(pair => pair[0] === Number(match[1]) && pair[1] === Number(match[2])));
    assert.match(source.slice(match.index).split('\n')[0], new RegExp(`//.*LIMITS\\.${name}\\b`));
    assert.ok(match.index > source.indexOf('export async function register('), 'limiter belongs to this app registration');
  }
  if (file.endsWith('/port.js')) assert.match(source, /rate_limited/);
});

function bindingFor(row) {
  const file = owned.find(file => row.source.startsWith(file + ':'));
  if (row.template.startsWith('/v1/jobs4/group/')) return 'jobs4GroupWriteLimiter';
  return Object.keys(policies[file]).find(binding => row.method === 'GET' ? binding.includes('Read') : !binding.includes('Read'));
}
function policyFor(row) {
  const file = owned.find(file => row.source.startsWith(file + ':'));
  return LIMITS[policies[file][bindingFor(row)]];
}
const replace = (value, fixture) => typeof value === 'string' && value.startsWith('$') ? fixture[value.slice(1)] :
  Array.isArray(value) ? value.map(item => replace(item, fixture)) : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).map(([name, item]) => [name, replace(item, fixture)])) : value;
const signature = result => ({ status: result.status, code: result.body?.error ?? (result.body?.ok === false ? result.body.code : null) ?? null });
const canonical = value => JSON.stringify(value, (_name, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);

// Include rows, not just counts: updates to money, XP, receipts or mixed state
// must be detected as well as inserts. Only this test owns these in-memory DBs.
async function snapshot(app, fixture) {
  const result = await app.db.one(`SELECT jsonb_object_agg(name, rows) AS snapshot FROM (
    SELECT 'accounts' AS name, coalesce(jsonb_agg(to_jsonb(t) ORDER BY id), '[]') AS rows FROM accounts t WHERE id=ANY($1::uuid[])
    UNION ALL SELECT 'characters', coalesce(jsonb_agg(to_jsonb(t) ORDER BY account_id), '[]') FROM characters t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'wallet_ledger', coalesce(jsonb_agg(to_jsonb(t) ORDER BY id), '[]') FROM wallet_ledger t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'job_contracts', coalesce(jsonb_agg(to_jsonb(t) ORDER BY offer_id), '[]') FROM job_contracts t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'job_levels', coalesce(jsonb_agg(to_jsonb(t) ORDER BY account_id,job_id), '[]') FROM job_levels t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'v2_job_xp', coalesce(jsonb_agg(to_jsonb(t) ORDER BY account_id,job_id), '[]') FROM v2_job_xp t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'v2_jobs4_task', coalesce(jsonb_agg(to_jsonb(t) ORDER BY task_id), '[]') FROM v2_jobs4_task t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'v2_jobs4_group', coalesce(jsonb_agg(to_jsonb(t) ORDER BY id), '[]') FROM v2_jobs4_group t WHERE leader_id=ANY($1::uuid[])
    UNION ALL SELECT 'v2_jobs4_group_member', coalesce(jsonb_agg(to_jsonb(t) ORDER BY group_id,account_id), '[]') FROM v2_jobs4_group_member t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'v2_jobs4_mixed_shift', coalesce(jsonb_agg(to_jsonb(t) ORDER BY id), '[]') FROM v2_jobs4_mixed_shift t WHERE leader=ANY($1::uuid[]) OR id=$2
    UNION ALL SELECT 'v2_jobs4_mixed_member', coalesce(jsonb_agg(to_jsonb(t) ORDER BY shift_id,account_id), '[]') FROM v2_jobs4_mixed_member t WHERE account_id=ANY($1::uuid[]) OR shift_id=$2
    UNION ALL SELECT 'v2_fish_catch', coalesce(jsonb_agg(to_jsonb(t) ORDER BY account_id,task_id,idx), '[]') FROM v2_fish_catch t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'quest_progress', coalesce(jsonb_agg(to_jsonb(t) ORDER BY account_id,quest_id,cycle), '[]') FROM quest_progress t WHERE account_id=ANY($1::uuid[])
    UNION ALL SELECT 'economy_daily', coalesce(jsonb_agg(to_jsonb(t) ORDER BY day,job_id,flow,source), '[]') FROM economy_daily t
  ) owned`, [[fixture.id, fixture.peer], fixture.shift ?? null]);
  return canonical(result.snapshot);
}

function observe(app, context, traces) {
  const wrap = db => {
    const out = { ...db };
    for (const name of ['query', 'one', 'exec']) if (db[name]) {
      out[name] = async (...args) => {
        if (/^\s*(?:INSERT|UPDATE|DELETE|WITH)\b/i.test(String(args[0]))) context.getStore()?.writes.push(name);
        return db[name](...args);
      };
    }
    if (db.tx) out.tx = (fn, ...args) => db.tx(q => fn(wrap(q)), ...args);
    return out;
  };
  Object.assign(app.db, wrap({ ...app.db }));
  // Scope handler continuations without leaking the clock/trace into the
  // transport callback or replacing the production response observer.
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    const register = app.http[method];
    app.http[method] = (template, handler, options) => register(template, (req, res) =>
      context.run(traces.get(req.headers['x-nx176']), () => handler(req, res)), options);
  }
}
function barrier(size) {
  let left = size, release;
  const ready = new Promise(resolve => { release = resolve; });
  return { release, ready, arrive(trace) {
    if (trace.arrived) return false;
    trace.arrived = true;
    if (--left === 0) release();
    return true;
  } };
}

let serial = 0;
async function accountFixture(app, adapter, minor = false) {
  const make = async () => {
    const label = 'Limit' + ++serial;
    const row = await app.db.one(`WITH account AS (
      INSERT INTO accounts(age_band,created_at,play_seconds) VALUES($1,$2,7200) RETURNING id
    ), character AS (
      INSERT INTO characters(account_id,nickname,discriminator,display_name) SELECT id,$3,1760,$3 FROM account
    ) INSERT INTO identities(provider,subject,account_id) SELECT 'google','nx176:' || id,id FROM account RETURNING account_id AS id`,
    [minor ? '16-17' : '18+', new Date(Date.now() - 8 * 86400000), label]);
    return row.id;
  };
  const id = await make(), peer = await make();
  if (minor) await app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)',
    [id, vnDayKey(Date.now()), Math.max(app.config.safety.minorDailyS, tables.economy.u18.dailyLimitMinutes * 60)]);
  await app.get('playtime').usedTodayS(id);
  await app.get('playtime').usedTodayS(peer);
  const fixture = { id, peer, token: await app.get('auth').issueAccess({ id, kind: 'guest' }) };
  const live = app.get('sessions').create(id);
  Object.assign(live, { ageBand: minor ? '16-17' : '18+', state: 'active', conn: { send: () => 1, close() {} },
    displayName: 'Limit', playSeconds: 7200, accountCreatedMs: Date.now() - 8 * 86400000,
    lastActiveMs: app.nowMs(), lastAcceptT: Math.floor(app.nowMs()), blocked: new Set(), channel: 1 });
  fixture.live = live;
  if (adapter.setup === 'port') {
    const at = Math.floor(app.nowMs()), shift = randomUUID();
    fixture.shift = shift;
    const party = await app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [peer]);
    await app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$3),($2,$3)', [id, peer, party.id]);
    const state = structuredClone(makeShipShift('nx102', { tables, shiftId: shift, leaderId: peer, nowMs: at,
      members: [{ accountId: peer, role: 'ra_hieu', rank: 'tho' }, { accountId: id, role: 'chang_buoc', rank: 'tho' }] }));
    assert.notEqual(state.ok, false, 'real census ship fixture');
    state.port = { version: 1, create: { reqId: 'nx102', hash: 'fixture' }, requests: [], rounds: [], membershipRevision: 0,
      openUntilMs: at + 600000, lastNowMs: at, scenario: { version: 1, gameHour: 12, weather: { kind: 'clear' } }, taskJson: JSON.stringify(state.task) };
    if (adapter.template.endsWith('/join')) state.status = 'cancelled';
    if (adapter.template.endsWith('/action')) {
      const body = replace(adapter.body, fixture);
      state.port.requests.push({ version: 1, accountId: id, op: 'action', round: body.round, reqId: body.reqId,
        hash: createHash('sha256').update(canonical({ kind: 'ca_tau', accountId: id, op: 'action', body })).digest('hex') });
    }
    await app.db.query(`INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,state,scenario,status,expires_at)
      VALUES($1,'ca_tau',$2,$3,'nx102',$4,$5,$6,$7)`, [shift, peer, party.id, state, state.port.scenario, state.status, new Date(at + 600000)]);
    await app.db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'ra_hieu'),($1,$3,'chang_buoc')", [shift, peer, id]);
  }
  return fixture;
}

for (const mode of ['off', 'on']) test(`real HTTP account limits, v2 ${mode}`, { timeout: 240000 }, async t => {
  // Convert file URLs to native paths so Windows drive letters work without OUT.
  const tmpRoot = process.env.OUT ? path.join(process.env.OUT, 'tmp-') : fileURLToPath(new URL('tmp-nx176-', root));
  const dir = await fs.mkdtemp(tmpRoot), previous = process.env.V2_ENABLED, vapid = process.env.HP_PLATFORM_VAPID_FILE;
  const context = new AsyncLocalStorage(), traces = new Map();
  const originalNow = Date.now, realNow = originalNow.bind(Date);
  // A burst must not gain tokens while HTTP/PGlite work or full snapshots run.
  // Only traced requests opt into Date.now(); engine app.nowMs(), real Date
  // construction, timers and the legacy ride session window keep real time.
  // A node:test mock records every call and Error stack, retaining PGlite
  // buffers across both modes. This clock needs no call history.
  Date.now = () => context.getStore()?.bucketClock?.now ?? realNow();
  let server, requestSerial = 0;
  try {
    process.env.V2_ENABLED = mode === 'on' ? 'true' : 'false';
    process.env.HP_PLATFORM_VAPID_FILE = path.join(dir, 'test-vapid.json');
    server = await bootTestServer({ DATA_DIR: dir, QUEST3_ENABLED: 'true', HP_VOICE_ENABLED: 'false' },
      { features: [['nx176-observer', { register: app => observe(app, context, traces) }], ...FEATURES] });
    const { app, game } = server, auth = app.get('auth'), original = auth.verifyAccess;
    const checkedRegistrations = new Set();
    const independentApp = async (file, options = {}) => {
      const services = new Map(), stops = [];
      const shadow = { db: app.db, config: app.config, log: app.log, nowMs: () => app.nowMs(), http: createRouter(),
        has: name => services.has(name) || app.has(name), get: name => services.has(name) ? services.get(name) : app.get(name),
        provide: (name, value) => services.set(name, value), onStop: fn => stops.push(fn) };
      const module = await import(new URL(file, root));
      const engine = await module.register(shadow, { enabled: true, ...options });
      return { shadow, engine, close: async () => { for (const stop of stops.reverse()) await stop(); } };
    };
    const localRequest = async (shadow, row, fixture) => {
      let result;
      const query = new URLSearchParams(Object.fromEntries(Object.entries(row.query || {}).map(([name, value]) => [name, replace(value, fixture)]))).toString();
      await shadow.http.handle({ method: row.method, path: row.template, query, headers: { authorization: 'Bearer ' + fixture.token },
        body: async () => Buffer.from(JSON.stringify(replace(row.body, fixture))) },
      { sent: false, send(status, _headers, text) { this.sent = true; result = { status, body: JSON.parse(text) }; } });
      return result;
    };
    auth.verifyAccess = async (...args) => {
      const claims = await original(...args), trace = context.getStore();
      if (trace?.barrier?.arrive(trace)) await trace.barrier.ready;
      return claims;
    };
    const offEvents = app.has('v2bus') ? Object.keys(BUS_EVENTS).map(kind =>
      app.get('v2bus').on(kind, () => context.getStore()?.events.push(kind))) : [];
    t.after(() => { auth.verifyAccess = original; for (const off of offEvents) off(); });
    const request = async (adapter, fixture, gate = null, token = fixture.token, bucketClock = null) => {
      fixture.live.lastAcceptT = Math.floor(app.nowMs());
      const trace = { writes: [], events: [], barrier: gate, bucketClock }, id = String(++requestSerial);
      traces.set(id, trace);
      try {
        const url = new URL(adapter.template, game);
        for (const [name, value] of Object.entries(adapter.query || {})) url.searchParams.set(name, replace(value, fixture));
        const response = await fetch(url, { method: adapter.method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}),
          'content-type': 'application/json', 'x-nx176': id }, body: adapter.method === 'GET' ? undefined : JSON.stringify(replace(adapter.body, fixture)),
          signal: AbortSignal.timeout(10000) });
        return { status: response.status, body: await response.json(), trace };
      } finally { gate?.arrive(trace); traces.delete(id); }
    };
    for (const row of rows.filter(row => row.mode === mode)) await t.test(`${key(row)} burst+2; peer and effects`, async () => {
      const [rate, burst] = policyFor(row), fixture = await accountFixture(app, row), peer = await accountFixture(app, row);
      const beforeUnauth = await snapshot(app, fixture);
      for (let n = 0; n < burst + 2; n++) assert.deepEqual(signature(await request(row, fixture, null, null)), { status: 401, code: 'unauthorized' });
      assert.equal(await snapshot(app, fixture), beforeUnauth, 'unauthenticated traffic writes nothing and cannot spend account tokens');
      const ride = row.template === '/v1/quest3/ride';
      if (ride) {
        // The existing ride engine has a separate 10/s SESSION window. Phase
        // the real session clock across its boundary: neither base
        // nor final may mistake that older limit for the new account bucket.
        assert.deepEqual(signature(await request(row, fixture)), { status: 400, code: 'bad_request' });
        await delay(600);
      }
      const bucketClock = { now: realNow() };
      const burstRequest = gate => request(row, fixture, gate, fixture.token, bucketClock);
      const responses = [], start = performance.now();
      if (row.method === 'GET') {
        const gate = barrier(burst + 2);
        let settled;
        try { settled = await Promise.allSettled(Array.from({ length: burst + 2 }, () => burstRequest(gate))); }
        finally { gate.release(); }
        for (const result of settled) { assert.equal(result.status, 'fulfilled', String(result.reason)); responses.push(result.value); }
      } else for (let n = 0; n < burst + 2; n++) {
        if (ride && n === 7) { await delay(500); bucketClock.now += 500; }
        const before = await snapshot(app, fixture), result = await burstRequest();
        if (result.status === 429) assert.equal(await snapshot(app, fixture), before, 'refused POST preserves every owned row, including XP/money');
        responses.push(result);
      }
      const elapsedMs = performance.now() - start, signatures = responses.map(signature);
      const limited = responses.filter(result => result.status === 429), allowed = responses.filter(result => result.status !== 429);
      const peerResult = signature(await request(row, peer));
      const record = { key: key(row), binding: bindingFor(row), rate: policyFor(row)[0], burst, elapsedMs,
        delivery: row.method === 'GET' ? 'auth-barrier concurrent' : 'sequential', responses: signatures, peer: peerResult,
        refusedWrites: limited.flatMap(result => result.trace.writes), refusedEvents: limited.flatMap(result => result.trace.events) };
      evidence.routes.push(record);
      console.log('NX176_ROUTE ' + JSON.stringify(record));
      assert.equal(responses.length, burst + 2);
      assert.ok(allowed.length > 0, 'a fresh account has a positive business control');
      assert.ok(allowed.every(result => result.status < 500 && result.status !== 401), 'real fixture reaches business handling');
      assert.notEqual(peerResult.status, 429, 'a second account has an independent bucket');
      assert.deepEqual(peerResult, signature(allowed[0]), 'the peer retains the fresh base business response');
      const base = baseEvidence?.routes.find(item => item.key === key(row));
      if (base) {
        assert.ok(base.responses.every(result => result.status !== 429), 'pinned base has no route limiter');
        for (let n = 0; n < responses.length; n++) if (responses[n].status !== 429)
          assert.deepEqual(signatures[n], base.responses[n], 'earlier accepted requests retain pinned-base status and code');
        assert.deepEqual(peerResult, base.peer);
      }
      for (const result of limited) {
        assert.deepEqual(signature(result), { status: 429, code: 'rate_limited' });
        assert.deepEqual(result.trace.writes, [], 'refusal runs no SQL mutation');
        assert.deepEqual(result.trace.events, [], 'refusal emits no bus event');
      }
      if (row.method === 'GET' && limited.length) {
        // Once the concurrent accepted reads (some are lazy writers) settle,
        // check an isolated refusal against complete durable row snapshots.
        // Keep the original burst+2 verdict above; this only audits effects.
        let audited = false;
        for (let n = 0; n < burst + 2 && !audited; n++) {
          const before = await snapshot(app, fixture), result = await burstRequest();
          if (result.status !== 429) continue;
          assert.deepEqual(signature(result), { status: 429, code: 'rate_limited' });
          assert.equal(await snapshot(app, fixture), before, 'refused GET preserves every owned row, including lazy repair/state');
          assert.deepEqual(result.trace.writes, []);
          assert.deepEqual(result.trace.events, []);
          audited = true;
        }
        assert.equal(audited, true, 'isolated GET refusal has a durable snapshot witness');
        record.refusalSnapshot = true;
      }
      if (!checkedRegistrations.has(bindingFor(row))) {
        const file = owned.find(file => row.source.startsWith(file + ':')), fresh = await independentApp(file);
        try {
          assert.deepEqual(signature(await localRequest(fresh.shadow, row, fixture)), peerResult,
            'a second registration admits the same account after the first app exhausts its bucket');
          record.independentRegistration = true;
          checkedRegistrations.add(bindingFor(row));
        } finally { await fresh.close(); }
      }
      // Keep the census burst+2 budget. Only explicit test time, including the
      // ride's deliberate pause, refills the real production token buckets.
      assert.ok(limited.length > 0, `missing named account limiter in ${burst + 2} requests`);
      assert.equal(limited.length, ride ? 1 : 2, 'only the deliberate ride pause adds a token to burst+2');
      const beforeRefill = await snapshot(app, fixture);
      bucketClock.now += 1000 / rate - 1;
      const tooSoon = await burstRequest();
      assert.deepEqual(signature(tooSoon), { status: 429, code: 'rate_limited' }, 'one token has not refilled yet');
      assert.equal(await snapshot(app, fixture), beforeRefill);
      assert.deepEqual(tooSoon.trace.writes, []);
      assert.deepEqual(tooSoon.trace.events, []);
      bucketClock.now += 1;
      const refilled = await burstRequest();
      assert.deepEqual(signature(refilled), peerResult, 'one token refills at exactly 1000/rate ms');
      const afterRefill = await snapshot(app, fixture), exhausted = await burstRequest();
      assert.deepEqual(signature(exhausted), { status: 429, code: 'rate_limited' }, 'the refilled token is spent exactly once');
      assert.equal(await snapshot(app, fixture), afterRefill);
      assert.deepEqual(exhausted.trace.writes, []);
      assert.deepEqual(exhausted.trace.events, []);
      record.refill = { intervalMs: 1000 / rate, before: signature(tooSoon), at: signature(refilled), after: signature(exhausted) };
      console.log('NX176_REFILL ' + JSON.stringify({ key: key(row), ...record.refill }));
    });
    for (const gap of minorRows.filter(row => row.mode === mode)) await t.test(`${key(gap)} over-cap minor`, async () => {
      const row = adapters.find(row => row.method === gap.method && row.template === gap.template);
      const fixture = await accountFixture(app, row, true), before = await snapshot(app, fixture);
      const response = await request(row, fixture);
      evidence.minors.push({ key: key(gap), ...signature(response), writes: response.trace.writes, events: response.trace.events });
      assert.deepEqual(signature(response), { status: 403, code: 'not_eligible' }, 'over-cap minor is refused before the port engine');
      assert.equal(await snapshot(app, fixture), before, 'ineligible minor preserves every owned row');
      assert.deepEqual(response.trace.writes, []);
      assert.deepEqual(response.trace.events, []);
    });
    if (mode === 'on') await t.test('port identity checks authority and exact u18 cap before engine side effects', async () => {
      const row = adapters.find(row => row.template === '/v1/jobs4/port/state');
      const fixture = await accountFixture(app, row);
      let facts = { canPlay: true, dailyLimitReached: false }, seconds = 0;
      const fresh = await independentApp('server/src/game/jobs4/port.js', {
        authority: { context: () => facts }, playtime: { usedTodayS: () => seconds },
      });
      try {
        for (const denied of [{ canPlay: false }, { dailyLimitReached: true }, { banned: true }]) {
          facts = { canPlay: true, dailyLimitReached: false, ...denied };
          const before = await snapshot(app, fixture);
          assert.deepEqual(signature(await localRequest(fresh.shadow, row, fixture)), { status: 403, code: 'not_eligible' });
          assert.equal(await snapshot(app, fixture), before);
        }
        facts = { canPlay: true, dailyLimitReached: false };
        await app.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [fixture.id]);
        for (const value of [tables.economy.u18.dailyLimitMinutes * 60, tables.economy.u18.dailyLimitMinutes * 60 + 1, -1, NaN, undefined]) {
          seconds = value;
          const before = await snapshot(app, fixture);
          assert.deepEqual(signature(await localRequest(fresh.shadow, row, fixture)), { status: 403, code: 'not_eligible' });
          assert.equal(await snapshot(app, fixture), before);
        }
        // A real owned lobby remains readable for both an under-cap minor and
        // an adult. Exercise the unchanged reducer and public GET payload.
        seconds = tables.economy.u18.dailyLimitMinutes * 60 - 1;
        const minor = await localRequest(fresh.shadow, row, fixture);
        assert.equal(minor.status, 200);
        await app.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1", [fixture.id]);
        seconds = 0;
        const adult = await localRequest(fresh.shadow, row, fixture);
        assert.equal(adult.status, 200);
        assert.equal(adult.body.state.shiftId, fixture.shift);
        assert.deepEqual(Object.keys(adult.body).sort(), Object.keys(minor.body).sort());
        assert.equal('port' in adult.body.state, false);
        assert.equal('seed' in adult.body.state, false);
      } finally { await fresh.close(); }
    });
    if (mode === 'on') await t.test('port engine rechecks bans and durable playtime; eligible adult creates and starts', async () => {
      const row = adapters.find(row => row.template === '/v1/jobs4/port/create'), fixture = await accountFixture(app, row);
      const at = Math.ceil(V2_CLOCK_EPOCH_MS + realMsUntilGameHour(V2_CLOCK_EPOCH_MS, 8));
      const party = await app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [fixture.id]);
      await app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$3),($2,$3)', [fixture.id, fixture.peer, party.id]);
      let facts = { canPlay: true, dailyLimitReached: false, weather: 'clear' }, seconds = 0, serial = 0;
      const events = [], engine = createPortShips({ db: app.db, tables, now: () => at,
        authority: { context: () => facts, sessionOf: () => ({ channel: 1, entity: { x: 0, z: 0 } }) },
        playtime: { usedTodayS: () => seconds }, bus: { emit: (...args) => events.push(args) } });
      const refused = async () => {
        const before = await snapshot(app, fixture);
        await assert.rejects(engine.create(fixture.id, { role: 'ra_hieu', reqId: 'denied:' + ++serial }),
          error => error.status === 403 && error.message === 'not_eligible');
        assert.equal(await snapshot(app, fixture), before);
        assert.deepEqual(events, []);
      };
      for (const denied of [{ banned: true }, { canPlay: false }, { dailyLimitReached: true }]) {
        facts = { canPlay: true, dailyLimitReached: false, weather: 'clear', ...denied };
        await refused();
      }
      facts = { canPlay: true, dailyLimitReached: false, weather: 'clear' };
      await app.db.query("UPDATE accounts SET status='banned' WHERE id=$1", [fixture.id]);
      await refused();
      await app.db.query("UPDATE accounts SET status='active',age_band='16-17' WHERE id=$1", [fixture.id]);
      for (const value of [tables.economy.u18.dailyLimitMinutes * 60, -1, NaN, undefined]) { seconds = value; await refused(); }
      seconds = 0;
      await app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)',
        [fixture.id, vnDay(at), tables.economy.u18.dailyLimitMinutes * 60]);
      await refused();
      await app.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1", [fixture.id]);
      const created = await engine.create(fixture.id, { role: 'ra_hieu', reqId: 'adult:create' });
      assert.equal(created.state.status, 'open');
      const joined = await engine.join(fixture.peer, { shiftId: created.state.shiftId, revision: created.state.revision, reqId: 'adult:join', role: 'chang_buoc' });
      const started = await engine.start(fixture.id, { shiftId: joined.state.shiftId, revision: joined.state.revision, reqId: 'adult:start' });
      assert.equal(started.state.status, 'running');
      assert.equal((await app.db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1', [fixture.id])).n, 0);
    });
    if (mode === 'on') await t.test('bucket clock releases unrelated Date.now call receivers', async () => {
      // Date.now ignores its receiver. A completed call must not retain it via
      // call-history stacks; queryObjects collects after the calling turn.
      class ClockReceiver {}
      Date.now.call(new ClockReceiver());
      await delay(0);
      assert.equal(queryObjects(ClockReceiver), 0, 'clock calls retain no unrelated receiver after their turn');
    });
    if (mode === 'on') await t.test('request clock and SQL trace leave router observers in real time', async () => {
      const probe = { http: createRouter(), db: { query: async () => null } };
      const trace = { bucketClock: { now: 0 }, writes: [], events: [] };
      let observedStore, observedNow;
      observe(probe, context, traces);
      probe.http.get('/nx176-clock-scope', async () => {
        assert.equal(Date.now(), 0, 'the handler uses its traced bucket clock');
        await probe.db.query('UPDATE scope_probe SET value=1');
        await delay(0);
        assert.equal(Date.now(), 0, 'handler continuations keep the same bucket clock');
        return {};
      });
      probe.http.observe(() => { observedStore = context.getStore(); observedNow = Date.now(); });
      traces.set('scope-probe', trace);
      try {
        await probe.http.handle({ method: 'GET', path: '/nx176-clock-scope', headers: { 'x-nx176': 'scope-probe' } },
          { sent: false, send() { this.sent = true; } });
        assert.deepEqual(trace.writes, ['query'], 'SQL observation covers the complete handler');
        assert.equal(observedStore, undefined, 'the router observer inherits no request store');
        assert.equal(typeof observedNow, 'number', 'the response observer still runs');
        assert.notEqual(observedNow, 0, 'background observation uses real time');
        assert.equal(context.getStore(), undefined, 'the request store does not escape to its caller');
      } finally { traces.delete('scope-probe'); context.enterWith(undefined); }
    });
  } finally {
    try { await server?.app.stop(); }
    finally {
      Date.now = originalNow;
      context.disable();
      if (previous === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previous;
      if (vapid === undefined) delete process.env.HP_PLATFORM_VAPID_FILE; else process.env.HP_PLATFORM_VAPID_FILE = vapid;
      await fs.rm(dir, { recursive: true, force: true });
      if (evidencePath) await fs.writeFile(evidencePath, JSON.stringify(evidence, null, 2) + '\n');
    }
  }
});
