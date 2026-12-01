import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { FEATURES } from '../src/main.js';
import { bootTestServer, testConfig } from './helpers/client.mjs';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { streetEventsAt } from '../../js/shared/v2/world/street.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, gameHourFloat, vnDay } from '../../js/shared/v2/clock.js';
import { streetHelpHash } from '../../js/shared/v2/world/street_help.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createRouter } from '../src/http/router.js';

const root = new URL('../../', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, root), 'utf8'));
const tables = Object.fromEntries(['jobs', 'economy', 'ranks', 'events', 'world_v2', 'objects', 'transit_geo'].map(name => [name, read(`content/v2/${name}.json`)]));
const records = read('content/v2/npc_index.json').rows.map(row => fromInterim(read(row.interimFile), row));
const anchors = read('content/v2/npc80/anchors.json'), paths = read('content/v2/npc80/paths.json');
const instant = (day, hour) => Math.ceil(V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24);
const position = (npcId, at, raining = false) => {
  const { x, z } = npcStateAt(records.find(row => row.id === npcId), anchors, paths,
    { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining });
  return { x, z };
};

// Actual mechanic inputs, including a paired torque action, derived from the
// retained task supplied by start. No successful row or scored summary fixture.
function goodLog(task) {
  const events = []; let previous = -1;
  for (const step of task.steps) {
    const cue = Math.max(step.scheduledMs, previous < 0 ? 0 : previous + task.retryDelayMs);
    const atMs = Math.max(step.targetAtMs, cue + task.validation.minReactionMs + 80);
    const payload = { stepId: step.id, partId: step.partId };
    events.push({ atMs, reactionMs: atMs - cue, kind: step.action === 'torque' ? 'press' : step.action, payload });
    previous = atMs;
    if (step.action === 'torque') {
      const releaseAt = atMs + (step.arcCenterDeg - task.torque.startDeg) * task.torque.rotationMs / task.torque.rotationDeg;
      events.push({ atMs: releaseAt, reactionMs: releaseAt - cue, kind: 'release', payload });
      previous = releaseAt;
    }
  }
  return events;
}

test('NX149 A1 normal FEATURES and V2_ENABLED expose authenticated committed street help', { timeout: 120000 }, async t => {
  const dataDir = fs.mkdtempSync(path.join(path.resolve('.'), '.nx149-boot-'));
  const previousV2 = process.env.V2_ENABLED;
  process.env.V2_ENABLED = 'true';
  let run, at = instant(2, 8) + 1000, accountId;
  t.after(async () => {
    if (accountId) run?.app.get('sessions').byAccount.delete(accountId);
    await run?.app.stop('nx149-test');
    fs.rmSync(dataDir, { recursive: true, force: true });
    if (previousV2 === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = previousV2;
  });
  run = await bootTestServer({}, { features: FEATURES,
    config: testConfig({ TRANSPORT: 'ws', V2_ENABLED: 'true', DATA_DIR: dataDir }) });
  const app = run.app;
  assert.ok(app.http.routes.includes('POST /v1/street-help/start'), 'normal feature discovery must register start');
  assert.ok(app.http.routes.includes('POST /v1/street-help/submit'), 'normal feature discovery must register submit');
  const post = async (operation, intent, authenticated = true) => {
    const response = await fetch(run.game + '/v1/street-help/' + operation, { method: 'POST',
      headers: { 'content-type': 'application/json', ...(authenticated ? { authorization: 'Bearer ' + accountId } : {}) },
      body: JSON.stringify(intent), signal: AbortSignal.timeout(15000) });
    return { status: response.status, body: await response.json() };
  };
  assert.equal((await post('start', {}, false)).status, 401);
  assert.equal((await post('submit', {}, false)).status, 401);
  accountId = (await app.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  app.nowMs = () => at + .75;
  app.replace('auth', { verifyAccess: async subject => subject === accountId ? { sub: accountId } : null });
  app.replace('worldclock', { ...app.get('worldclock'), weather: () => ({ intensity: 0 }) });
  const session = app.get('sessions').create(accountId);
  Object.assign(session, { state: 'active', ageBand: '18+', conn: { send() { return true; } },
    entity: { ...position('npc.n18_chu_tam', at), mode: 0 }, lastAcceptT: at, connectedAt: at });
  const occurrence = streetEventsAt(tables, 'K2', at).find(row => row.type === 'xe_chet_may');
  assert.equal(occurrence.id, 'k2.2.0');
  const { readStreetHelpSuccess, listStreetHelpSuccesses } = await import('../src/game/v2/street_help.js');
  app.get('v2bus').emit('v2.street.start', { area: 'K2', eventId: occurrence.id, typeId: occurrence.type,
    gameDay: occurrence.gameDay, startHour: occurrence.startHour, endHour: occurrence.endHour });
  assert.deepEqual(await listStreetHelpSuccesses(app.db, accountId), [], 'a real occurrence bus notice grants no success');
  const started = await post('start', { occurrenceId: occurrence.id, requestId: randomUUID() });
  assert.equal(started.status, 200, JSON.stringify(started));
  assert.equal(started.body.leadNpcId, 'npc.n18_chu_tam');
  assert.equal(started.body.taskHash, streetHelpHash(started.body.task));
  const events = goodLog(started.body.task);
  at += Math.ceil(events.at(-1).atMs);
  Object.assign(session.entity, position(started.body.leadNpcId, at)); session.lastAcceptT = at;
  const submitted = await post('submit', { helpId: started.body.helpId, requestId: randomUUID(), events });
  assert.equal(submitted.status, 200, JSON.stringify(submitted));
  const row = await readStreetHelpSuccess(app.db, accountId, started.body.helpId);
  assert.deepEqual(submitted.body.receipt, row);
  assert.equal(row.status, 'succeeded');
  assert.deepEqual(await listStreetHelpSuccesses(app.db, accountId), [row]);
  t.diagnostic('NX149_HTTP canonical=k2.2.0 lead=npc.n18_chu_tam start=200 submit=200 committed-reader=1');
});

async function producer() {
  assert.ok(fs.existsSync(new URL('../src/game/v2/street_help.js', import.meta.url)), 'NX149 producer contract missing');
  return import('../src/game/v2/street_help.js');
}
async function feature() {
  assert.ok(fs.existsSync(new URL('../src/game/v2/features/street_help.js', import.meta.url)), 'NX149 feature contract missing');
  return import('../src/game/v2/features/street_help.js');
}
const policy = read('content/v2/street_help.json');
const canonicalData = () => ({ policy: structuredClone(policy), tables: structuredClone(tables), records: structuredClone(records),
  anchors: structuredClone(anchors), paths: structuredClone(paths) });
const startIntent = (occurrenceId = 'k2.2.0', requestId = randomUUID()) => ({ occurrenceId, requestId });
const submitIntent = (started, events = goodLog(started.task), requestId = randomUUID()) => ({ helpId: started.helpId, requestId, events });
const expectError = (reply, status, error) => {
  assert.equal(reply.status, status, JSON.stringify(reply));
  if (error) assert.equal(reply.body.error, error);
};

async function setup(t, { persistent = false, schema = 'public' } = {}) {
  const api = await producer(), adapter = await feature();
  const dir = persistent ? fs.mkdtempSync(path.join(path.resolve('.'), '.nx149-state-')) : null;
  let raw = await createDb({ driver: 'pglite', pgliteDir: dir ?? 'memory' });
  if (schema === 'game') {
    await raw.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp');
    raw.schema = 'game';
  }
  let fault, at = instant(2, 8) + 1000, rain = 0, app, contextHook, depth = 0;
  const sessions = new Map(), authenticated = new Set(), stops = [], trace = [];
  const db = { get driver() { return raw.driver; }, get schema() { return raw.schema; },
    query: (...args) => raw.query(...args), one: (...args) => raw.one(...args), exec: (...args) => raw.exec(...args),
    tx: fn => raw.tx(async q => {
      depth++;
      const checked = async (method, sql, args) => {
        trace.push(sql);
        const hook = fault?.pattern.test(sql) ? fault : null;
        if (hook) { fault = undefined; await hook.work({ q, sql, args, method }); }
        return q[method](sql, args);
      };
      try { return await fn({ ...q, one: (s, p) => checked('one', s, p), query: (s, p) => checked('query', s, p) }); }
      finally { depth--; }
    }) };
  await migrate(db);
  const context = id => {
    const s = sessions.get(id);
    const value = !s || !s.conn || s.state !== 'active' ? null : { sessionId: s.id, canPlay: true, dailyLimitReached: false,
      age: s.ageBand, position: { ...s.entity } };
    return contextHook ? contextHook(id, value) : value;
  };
  async function mount() {
    for (const stop of stops.splice(0).reverse()) await stop();
    app = { ...createServices(), db, http: createRouter(), config: { v2: { enabled: true } }, nowMs: () => at,
      onStop: stop => stops.push(stop), log: { warn() {} }, timers: new Proxy({}, { get() { assert.fail('street help must not create timers'); } }) };
    app.provide('sessions', { byAccount: sessions });
    app.provide('auth', { verifyAccess: async subject => authenticated.has(subject) ? { sub: subject } : null });
    app.provide('quest3Authority', { context: async id => context(id) });
    app.provide('worldclock', { weather: () => ({ intensity: rain }) });
    await adapter.register(app, { enabled: true });
  }
  await mount();
  t.after(async () => {
    for (const stop of stops.splice(0).reverse()) await stop();
    await raw.close();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  });
  function put(id, npcId = 'npc.n18_chu_tam', point = position(npcId, at, rain > .15)) {
    const s = sessions.get(id);
    s.entity = { ...point }; s.lastAcceptT = at;
    return s;
  }
  async function account(age = '18+') {
    const { id } = await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [age]);
    sessions.set(id, { id: randomUUID(), accountId: id, state: 'active', conn: {}, ageBand: age,
      v: { pending: false }, connectedAt: at, lastAcceptT: at });
    authenticated.add(id); put(id);
    return id;
  }
  async function request(id, op, json) {
    let reply;
    await app.http.handle({ method: 'POST', path: '/v1/street-help/' + op,
      headers: id ? { authorization: 'Bearer ' + id } : {}, body: async () => Buffer.from(JSON.stringify(json)) },
    { sent: false, send(status, _headers, body) { this.sent = true; reply = { status, body: JSON.parse(body) }; } });
    return reply;
  }
  async function start(id, intent = startIntent()) {
    const reply = await request(id, 'start', intent);
    assert.equal(reply.status, 200, JSON.stringify(reply));
    return reply.body;
  }
  function finishAt(id, started, events = goodLog(started.task)) {
    at = started.startedAt + Math.ceil(events.at(-1).atMs);
    put(id, started.leadNpcId);
    return events;
  }
  async function succeed(id, started = null) {
    started ??= await start(id);
    const events = finishAt(id, started), intent = submitIntent(started, events);
    const reply = await request(id, 'submit', intent);
    assert.equal(reply.status, 200, JSON.stringify(reply));
    return { started, intent, result: reply.body };
  }
  return { api, db, sessions, authenticated, trace, account, put, request, start, finishAt, succeed, mount,
    app: () => app, time: () => at, setTime: ms => { at = ms; }, rain: intensity => { rain = intensity; },
    context: fn => { contextHook = fn; }, fault: (pattern, work) => { fault = { pattern, work }; }, depth: () => depth,
    async restart() {
      assert.ok(dir, 'restart fixture must be durable');
      for (const stop of stops.splice(0).reverse()) await stop();
      await raw.close(); raw = await createDb({ driver: 'pglite', pgliteDir: dir });
      if (schema === 'game') { await raw.exec('SET search_path=game,pg_catalog,pg_temp'); raw.schema = 'game'; }
      assert.deepEqual((await migrate(db)).applied, []);
      await mount();
    } };
}

test('NX149 flag off has zero host/content/DB/route/timer effects and anonymous actions stay lazy', { timeout: 60000 }, async t => {
  const adapter = await feature();
  const untouched = new Proxy({}, { get(_target, key) { assert.fail('flag off accessed ' + String(key)); } });
  await adapter.register(untouched, { enabled: false });
  const app = { ...createServices(), config: { v2: { enabled: true } }, http: createRouter(), onStop() {},
    get db() { assert.fail('anonymous action accessed DB'); }, nowMs() { assert.fail('anonymous action sampled time'); },
    get timers() { assert.fail('anonymous action accessed timer'); } };
  app.provide('auth', { verifyAccess: async () => null });
  const originalRead = fs.readFileSync;
  fs.readFileSync = function(file, ...args) {
    assert.ok(!String(file).includes('/content/'), 'register/anonymous action loaded content');
    return originalRead.call(this, file, ...args);
  };
  try {
    await adapter.register(app, { enabled: true });
    assert.deepEqual(app.http.routes, ['POST /v1/street-help/start', 'POST /v1/street-help/submit']);
    for (const op of ['start', 'submit']) {
      let status;
      await app.http.handle({ method: 'POST', path: '/v1/street-help/' + op, headers: {}, body: async () => Buffer.from('{}') },
        { sent: false, send(code) { this.sent = true; status = code; } });
      assert.equal(status, 401);
    }
    await app.get('streetHelp').stop();
  } finally { fs.readFileSync = originalRead; }
  const dataDir = fs.mkdtempSync(path.join(path.resolve('.'), '.nx149-off-'));
  let run;
  try {
    run = await bootTestServer({}, { features: FEATURES, config: { ...testConfig({ TRANSPORT: 'ws', DATA_DIR: dataDir }), v2: { enabled: false } } });
    assert.equal(run.app.has('streetHelp'), false);
    assert.ok(!run.app.http.routes.some(route => route.includes('/v1/street-help/')));
  } finally { await run?.app.stop(); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('NX149 authenticates active ownership before mutable session and eligibility checks', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account();
  for (const op of ['start', 'submit']) expectError(await f.request(null, op, {}), 401);
  for (const status of ['banned', 'deleted']) {
    await f.db.query('UPDATE accounts SET status=$2 WHERE id=$1', [id, status]);
    expectError(await f.request(id, 'start', startIntent()), 401);
  }
  await f.db.query("UPDATE accounts SET status='active' WHERE id=$1", [id]);
  const cases = [null, { sessionId: null }, { canPlay: false }, { dailyLimitReached: true }, { age: '13-15' },
    { age: null }, { position: { x: Infinity, z: 0 } }, { position: { x: 0, z: NaN } }];
  for (const patch of cases) {
    f.context((_id, value) => patch === null ? null : { ...value, ...patch });
    expectError(await f.request(id, 'start', startIntent()), 403, 'NO_SESSION');
  }
  f.context(null);
  const original = f.sessions.get(id);
  for (const change of [s => { s.lastAcceptT -= 2001; }, s => { s.lastAcceptT += 1; },
    s => { s.v = { pending: true }; }, s => { s.conn = null; }, s => { s.entity.x = Infinity; }]) {
    const copy = { ...original, entity: { ...original.entity }, v: { pending: false } }; f.sessions.set(id, copy); change(copy);
    expectError(await f.request(id, 'start', startIntent()), 403, 'NO_SESSION');
  }
  f.sessions.delete(id);
  expectError(await f.request(id, 'start', startIntent()), 403, 'NO_SESSION');
  f.sessions.set(id, original);
  const denied = await f.account('14-15');
  expectError(await f.request(denied, 'start', startIntent()), 403, 'NO_SESSION');
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help')).n, 0);
  const started = await f.start(id), submission = submitIntent(started, f.finishAt(id, started));
  for (const patch of cases) {
    f.context((_id, value) => patch === null ? null : { ...value, ...patch });
    expectError(await f.request(id, 'submit', submission), 403, 'NO_SESSION');
  }
  f.context(null); f.put(id, 'npc.n45_anh_dat');
  expectError(await f.request(id, 'submit', submission), 409, 'INACTIVE_OCCURRENCE');
  assert.equal(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), null);
});

test('NX149 exact intents reject malformed and spoofed fields without accepting a client summary', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account();
  for (const value of [null, [], 'start', 7, {}, { occurrenceId: 'k2.2.0' }, { requestId: randomUUID() },
    startIntent('unknown'), startIntent('k2.2.0', 'not-a-uuid')]) expectError(await f.request(id, 'start', value), 400, 'BAD_REQUEST');
  const forbidden = ['accountId', 'leadNpcId', 'status', 'timestamps', 'startedAt', 'completedAt', 'seed', 'task', 'rank', 'points', 'quality', 'money', 'xp'];
  for (const key of forbidden) expectError(await f.request(id, 'start', { ...startIntent(), [key]: 8 }), 400, 'BAD_REQUEST');
  const started = await f.start(id), valid = submitIntent(started);
  for (const key of forbidden) expectError(await f.request(id, 'submit', { ...valid, [key]: 8 }), 400, 'BAD_REQUEST');
  for (const value of [null, [], {}, { ...valid, requestId: 'bad' }, { ...valid, helpId: 'bad' }, { ...valid, events: {} }])
    expectError(await f.request(id, 'submit', value), 400, 'BAD_REQUEST');
  const foreign = await f.account();
  expectError(await f.request(foreign, 'submit', valid), 409, 'HELP_UNAVAILABLE');
  expectError(await f.request(id, 'submit', { ...valid, helpId: randomUUID() }), 409, 'HELP_UNAVAILABLE');
  assert.equal((await f.db.one("SELECT count(*)::int AS n FROM v2_street_help WHERE status='succeeded'")).n, 0);
  const injected = f.api.createStreetHelp({ app: f.app(), data: canonicalData, now: f.time });
  let getters = 0;
  const accessor = { ...startIntent(), get seed() { getters++; return 0; } };
  assert.equal((await injected.start(id, accessor)).code, 'BAD_REQUEST');
  assert.equal(getters, 0);
  await injected.stop();
});

test('NX149 real canonical K2/K5 dry and wet routes commit exact hashes without awards', { timeout: 60000 }, async t => {
  const f = await setup(t);
  for (const zone of ['K2', 'K5']) for (const intensity of [.15, .8]) {
    const day = zone === 'K2' ? 2 : 0, hour = zone === 'K2' ? 8 : 20;
    f.setTime(instant(day, hour) + 1000); f.rain(intensity);
    const id = await f.account(), npcId = zone === 'K2' ? 'npc.n18_chu_tam' : 'npc.n45_anh_dat'; f.put(id, npcId);
    await f.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp) VALUES($1,'sua_xe',73)", [id]);
    await f.db.query("INSERT INTO job_levels(account_id,job_id,xp) VALUES($1,'photographer',42)", [id]);
    await f.db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,17)', [id, npcId]);
    const occurrence = streetEventsAt(tables, zone, f.time()).find(row => row.type === 'xe_chet_may');
    const before = await f.db.one(`SELECT
      (SELECT count(*)::int FROM wallet_ledger) AS money,
      (SELECT count(*)::int FROM v2_job_xp) AS xp,
      (SELECT count(*)::int FROM job_levels) AS legacy_xp,
      (SELECT sum(xp)::int FROM v2_job_xp) AS total_xp,
      (SELECT sum(xp)::int FROM job_levels) AS total_legacy_xp,
      (SELECT sum(points)::int FROM v2_npc_rel) AS total_relationship,
      (SELECT count(*)::int FROM v2_npc_rel) AS relationships,
      (SELECT count(*)::int FROM v2_npc_rel_receipts) AS relationship_receipts`);
    const started = await f.start(id, startIntent(occurrence.id));
    assert.equal(started.leadNpcId, npcId); assert.equal(started.replayed, false);
    assert.equal(started.task.rank, 'hoc_viec'); assert.equal(started.task.jobId, 'sua_xe');
    assert.equal(started.taskHash, streetHelpHash(started.task));
    const { result, intent } = await f.succeed(id, started);
    const row = await f.api.readStreetHelpSuccess(f.db, id, started.helpId);
    assert.deepEqual(result, { ok: true, receipt: row, replayed: false });
    assert.deepEqual(Object.keys(row).sort(), ['schema', 'helpId', 'accountId', 'occurrenceId', 'eventType', 'zone', 'leadNpcId', 'status', 'startedAt', 'completedAt', 'taskHash', 'proofHash'].sort());
    assert.equal(row.proofHash, streetHelpHash({ helpId: row.helpId, accountId: id, occurrenceId: occurrence.id,
      leadNpcId: npcId, startedAt: started.startedAt, events: intent.events }));
    assert.deepEqual(await f.db.one(`SELECT
      (SELECT count(*)::int FROM wallet_ledger) AS money,
      (SELECT count(*)::int FROM v2_job_xp) AS xp,
      (SELECT count(*)::int FROM job_levels) AS legacy_xp,
      (SELECT sum(xp)::int FROM v2_job_xp) AS total_xp,
      (SELECT sum(xp)::int FROM job_levels) AS total_legacy_xp,
      (SELECT sum(points)::int FROM v2_npc_rel) AS total_relationship,
      (SELECT count(*)::int FROM v2_npc_rel) AS relationships,
      (SELECT count(*)::int FROM v2_npc_rel_receipts) AS relationship_receipts`), before);
  }
});

test('NX149 same/new request replay is durable before mutable eligibility and conflicts stay account scoped', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), start = startIntent();
  const started = await f.start(id, start);
  const pendingReplay = await f.start(id, startIntent());
  assert.deepEqual(pendingReplay, { ...started, replayed: true });
  const { result, intent } = await f.succeed(id, started);
  f.context(() => { throw Error('replay must not resolve authority'); }); f.setTime(instant(50, 0));
  assert.deepEqual((await f.request(id, 'start', start)).body, { ...started, replayed: true });
  assert.deepEqual((await f.request(id, 'start', startIntent())).body, { ...started, replayed: true });
  for (const requestId of [intent.requestId, randomUUID(), randomUUID().toUpperCase()]) {
    const replayed = await f.request(id, 'submit', { ...intent, requestId });
    assert.equal(replayed.status, 200); assert.deepEqual(replayed.body, { ...result, replayed: true });
  }
  expectError(await f.request(id, 'start', { ...start, occurrenceId: 'k2.4.0' }), 409, 'INTENT_CONFLICT');
  expectError(await f.request(id, 'submit', { ...intent, requestId: start.requestId }), 409, 'INTENT_CONFLICT');
  for (const requestId of [intent.requestId, randomUUID()]) {
    const events = structuredClone(intent.events); events[0].reactionMs += 1;
    expectError(await f.request(id, 'submit', { ...intent, requestId, events }), 409, 'INTENT_CONFLICT');
  }
  await f.db.query("UPDATE accounts SET status='banned' WHERE id=$1", [id]);
  expectError(await f.request(id, 'submit', intent), 401);
  f.context(null); f.setTime(instant(2, 8) + 1000);
  const other = await f.account();
  const otherStart = await f.start(other, start);
  assert.notEqual(otherStart.helpId, started.helpId);
  expectError(await f.request(other, 'submit', intent), 409, 'HELP_UNAVAILABLE');
});

test('NX149 racing real starts/submits serialize one committed success and SQL enforces both unique keys', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), shared = startIntent();
  const starts = await Promise.all(Array.from({ length: 8 }, (_, i) => f.request(id, 'start', i < 4 ? shared : startIntent())));
  assert.ok(starts.every(r => r.status === 200), JSON.stringify(starts));
  const started = starts[0].body;
  assert.equal(new Set(starts.map(r => r.body.helpId)).size, 1);
  assert.equal(starts.filter(r => r.body.replayed === false).length, 1);
  await assert.rejects(f.db.query(`INSERT INTO v2_street_help(help_id,account_id,occurrence_key,event_type,area,lead_npc_id,status,started_at,task_hash,occurrence,seed,task,start_result)
    SELECT $2,account_id,occurrence_key,event_type,area,lead_npc_id,status,started_at,task_hash,occurrence,seed,task,start_result
    FROM v2_street_help WHERE account_id=$1`, [id, randomUUID()]), /unique/);
  const intent = submitIntent(started, f.finishAt(id, started));
  const submits = await Promise.all(Array.from({ length: 10 }, (_, i) => f.request(id, 'submit', { ...intent, requestId: i < 5 ? intent.requestId : randomUUID() })));
  assert.ok(submits.every(r => r.status === 200), JSON.stringify(submits));
  assert.equal(submits.filter(r => r.body.replayed === false).length, 1);
  for (const reply of submits) assert.deepEqual(reply.body.receipt, submits[0].body.receipt);
  assert.equal((await f.api.listStreetHelpSuccesses(f.db, id)).length, 1);
  await assert.rejects(f.db.query(`INSERT INTO v2_street_help_requests SELECT * FROM v2_street_help_requests WHERE account_id=$1 LIMIT 1`, [id]), /unique/);
  const other = await f.account();
  await assert.rejects(f.db.query(`INSERT INTO v2_street_help_requests(account_id,request_id,operation,fingerprint,help_id,result)
    SELECT $2,$3,operation,fingerprint,help_id,result FROM v2_street_help_requests WHERE account_id=$1 LIMIT 1`, [id, other, randomUUID()]), /foreign key/);
  assert.ok(f.trace.some(sql => /FROM accounts.*FOR UPDATE/.test(sql)));
  t.diagnostic('NX149_CONCURRENCY real PGlite: concurrent actions=18 one account/occurrence success; SQL unique/FK constraints verified; no multi-connection claim');
});

test('NX149 incomplete/reordered/oversized/future work and trusted duration bounds refuse success', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), started = await f.start(id);
  const good = goodLog(started.task), submit = events => f.request(id, 'submit', submitIntent(started, events));
  const mutations = [events => events.pop(), events => events.splice(2, 1), events => events.reverse(),
    events => { [events[1], events[2]] = [events[2], events[1]]; },
    events => { events[0].reactionMs = 0; }, events => { events[0].payload.partId = 'unknown'; },
    events => { events[0].payload.padding = 'x'.repeat(300); },
    events => { events.push(...Array.from({ length: started.task.logLimits.maxEvents }, () => structuredClone(events[0]))); },
    events => { events[0].quality = 1.25; }, events => { events[0].payload.completed = true; },
    events => { events.find(event => event.kind === 'release').atMs = 0; }];
  f.finishAt(id, started);
  for (const mutate of mutations) {
    const events = structuredClone(good); mutate(events);
    expectError(await submit(events), 409);
    assert.equal(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), null);
  }
  // The complete log's final action is still in the future at this trusted time.
  f.setTime(started.startedAt + Math.ceil(good.at(-1).atMs) - 1); f.put(id);
  expectError(await submit(good), 409);
  f.setTime(started.startedAt + 1000); f.put(id);
  expectError(await submit(good), 409, 'INVALID_DURATION');
  f.setTime(started.startedAt + started.task.maxDurationMs + 1); f.put(id);
  expectError(await submit(good), 409, 'INVALID_DURATION');
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help_requests WHERE account_id=$1', [id])).n, 1);
  f.finishAt(id, started);
  assert.equal((await submit(good)).status, 200, 'refused work cannot poison a later real completion');
});

function scheduled(zone, predicate) {
  const npcId = zone === 'K2' ? 'npc.n18_chu_tam' : 'npc.n45_anh_dat';
  for (let day = 0; day < 100; day++) for (const occurrence of streetScheduleForDay(tables, zone, day)) {
    if (occurrence.type !== 'xe_chet_may') continue;
    for (let hour = occurrence.startHour + .05; hour < occurrence.endHour; hour += .1) {
      const at = instant(day, hour), point = position(npcId, at);
      const state = npcStateAt(records.find(row => row.id === npcId), anchors, paths,
        { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining: false });
      if (predicate({ at, state, occurrence })) return { at, point, npcId, occurrence };
    }
  }
  assert.fail('missing canonical schedule fixture');
}

test('NX149 current zone/NPC/sleep/expiry gates and bus notices cannot become committed work', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account();
  f.put(id, 'npc.n45_anh_dat');
  expectError(await f.request(id, 'start', startIntent()), 409, 'INACTIVE_OCCURRENCE');
  f.put(id, 'npc.n18_chu_tam', { x: 100, z: -780 });
  expectError(await f.request(id, 'start', startIntent()), 409, 'NPC_TOO_FAR');
  f.put(id);
  expectError(await f.request(id, 'submit', { helpId: randomUUID(), requestId: randomUUID(), events: [{ kind: 'v2.street.start', status: 'succeeded' }] }), 409, 'HELP_UNAVAILABLE');
  const nonRepair = streetEventsAt(tables, 'K1', f.time()).find(row => row.type !== 'xe_chet_may');
  if (nonRepair) expectError(await f.request(id, 'start', startIntent(nonRepair.id)), 409);
  const started = await f.start(id);
  const event = streetEventsAt(tables, 'K2', f.time()).find(row => row.id === started.occurrenceId);
  f.setTime(instant(event.gameDay, event.endHour) - started.task.durationMs + 1);
  const late = await f.account();
  expectError(await f.request(late, 'start', startIntent()), 409, 'INSUFFICIENT_TIME');
  f.setTime(instant(event.gameDay, event.endHour)); f.put(id);
  expectError(await f.request(id, 'submit', submitIntent(started)), 409, 'INACTIVE_OCCURRENCE');
  const another = await f.account(); f.put(another);
  expectError(await f.request(another, 'start', startIntent()), 409, 'INACTIVE_OCCURRENCE');
  const sleeping = scheduled('K5', ({ state }) => state.activity === 'sleep');
  f.setTime(sleeping.at); f.put(another, sleeping.npcId);
  expectError(await f.request(another, 'start', startIntent(sleeping.occurrence.id)), 409, 'NPC_ASLEEP');
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id), []);
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, another), []);
});

test('NX149 locks before sampling and rolls back on replaced/stale sessions, moved actors or elapsed occurrences after awaits', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), original = f.sessions.get(id);
  for (const mutate of [
    () => f.sessions.delete(id),
    () => f.sessions.set(id, { ...original, id: randomUUID() }),
    () => { original.conn = {}; },
    () => { original.lastAcceptT = f.time() - 2001; },
    () => { original.v.pending = true; },
    () => { f.setTime(f.time() + 2001); },
    () => { original.entity = { x: 100, z: -780 }; },
  ]) {
    f.setTime(instant(2, 8) + 1000);
    Object.assign(original, { conn: {}, v: { pending: false }, lastAcceptT: f.time(), entity: position('npc.n18_chu_tam', f.time()) });
    f.sessions.set(id, original);
    f.fault(/INSERT INTO v2_street_help\(/, async () => mutate());
    const reply = await f.request(id, 'start', startIntent());
    assert.ok([403, 409].includes(reply.status), JSON.stringify(reply));
    assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help WHERE account_id=$1', [id])).n, 0);
  }
  f.setTime(instant(2, 8) + 1000);
  Object.assign(original, { conn: {}, v: { pending: false }, lastAcceptT: f.time() }); f.sessions.set(id, original); f.put(id);
  const started = await f.start(id), intent = submitIntent(started, f.finishAt(id, started));
  f.fault(/UPDATE v2_street_help SET/, async () => { f.sessions.set(id, { ...original, id: randomUUID() }); });
  expectError(await f.request(id, 'submit', intent), 403, 'NO_SESSION');
  assert.equal(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), null);
  f.sessions.set(id, original); f.put(id);
  f.fault(/INSERT INTO v2_street_help_requests/, async () => {
    f.setTime(instant(2, 10)); f.put(id);
  });
  expectError(await f.request(id, 'submit', intent), 403, 'NO_SESSION');
  assert.equal(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), null);
});

test('NX149 rechecks the trusted envelope and same session after authority and storage awaits', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), s = f.sessions.get(id);
  let envelope;
  f.context((_id, value) => { envelope = value; return envelope; });
  f.fault(/INSERT INTO v2_street_help\(/, async () => { envelope.canPlay = false; });
  expectError(await f.request(id, 'start', startIntent()), 403, 'NO_SESSION');
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help')).n, 0);
  f.context(async (_id, value) => { await Promise.resolve(); f.sessions.set(id, { ...s, id: randomUUID() }); return value; });
  expectError(await f.request(id, 'start', startIntent()), 403, 'NO_SESSION');
  f.context(null); f.sessions.set(id, s); f.put(id);
  const started = await f.start(id);
  f.context((_id, value) => ({ ...value, dailyLimitReached: true }));
  f.finishAt(id, started);
  expectError(await f.request(id, 'submit', submitIntent(started)), 403, 'NO_SESSION');
});

test('NX149 task/lead/occurrence binding rejects retained identity corruption while display variants remain irrelevant', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), started = await f.start(id);
  const pending = await f.db.one('SELECT * FROM v2_street_help WHERE account_id=$1', [id]);
  const intent = submitIntent(started, f.finishAt(id, started));
  await f.db.query('UPDATE v2_street_help SET lead_npc_id=$2 WHERE account_id=$1', [id, 'npc.n45_anh_dat']);
  expectError(await f.request(id, 'submit', intent), 409, 'INTENT_CONFLICT');
  await f.db.query('UPDATE v2_street_help SET lead_npc_id=$2 WHERE account_id=$1', [id, pending.lead_npc_id]);
  for (const key of ['gameDay', 'startHour', 'endHour']) {
    await f.db.query('UPDATE v2_street_help SET occurrence=$2 WHERE account_id=$1', [id, { ...pending.occurrence, [key]: pending.occurrence[key] + 1 }]);
    expectError(await f.request(id, 'submit', intent), 409, 'INTENT_CONFLICT');
  }
  await f.db.query('UPDATE v2_street_help SET occurrence=$2,task=$3 WHERE account_id=$1', [id, pending.occurrence, { ...pending.task, rank: 'tho' }]);
  expectError(await f.request(id, 'submit', intent), 409, 'INTENT_CONFLICT');
  await f.db.query('UPDATE v2_street_help SET task=$2,occurrence=$3 WHERE account_id=$1', [id, pending.task,
    { ...pending.occurrence, variant: 'changed-copy', copy: { lead: 'npc.unknown' } }]);
  assert.equal((await f.request(id, 'submit', intent)).status, 200);
  const before = await f.api.readStreetHelpSuccess(f.db, id, started.helpId);
  const changed = canonicalData(); changed.policy.rows[0].leadNpcId = 'npc.n45_anh_dat'; changed.records = [];
  const later = f.api.createStreetHelp({ app: f.app(), data: changed });
  f.context(() => { throw Error('old work has no mutable authority dependency'); });
  assert.deepEqual((await later.submit(id, { ...intent, requestId: randomUUID() })).receipt, before);
  assert.deepEqual(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), before);
  assert.equal(before.leadNpcId, 'npc.n18_chu_tam');
  await later.stop();
});

test('NX149 transaction faults roll back task/result/request together and restart replays the retained mechanic', { timeout: 60000 }, async t => {
  const f = await setup(t, { persistent: true }), id = await f.account(), start = startIntent();
  f.fault(/INSERT INTO v2_street_help_requests/, async () => { throw Error('nx149_transient'); });
  expectError(await f.request(id, 'start', start), 503, 'service_unavailable');
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help')).n, 0);
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help_requests')).n, 0);
  const started = await f.start(id, start);
  await f.restart();
  assert.deepEqual((await f.request(id, 'start', start)).body, { ...started, replayed: true });
  const intent = submitIntent(started, f.finishAt(id, started));
  f.fault(/INSERT INTO v2_street_help_requests/, async () => { throw Error('nx149_rollback_after_success_update'); });
  expectError(await f.request(id, 'submit', intent), 503, 'service_unavailable');
  assert.equal(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), null);
  assert.equal((await f.db.one('SELECT status FROM v2_street_help WHERE account_id=$1', [id])).status, 'pending');
  await f.restart();
  const committed = await f.request(id, 'submit', intent); assert.equal(committed.status, 200);
  await f.restart();
  f.context(() => { throw Error('restart replay must precede authority'); }); f.setTime(instant(100, 12));
  assert.deepEqual((await f.request(id, 'submit', intent)).body, { ...committed.body, replayed: true });
  assert.deepEqual((await f.request(id, 'submit', { ...intent, requestId: randomUUID() })).body, { ...committed.body, replayed: true });
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id), [committed.body.receipt]);
});

test('NX149 stop is idempotent, awaits in-flight work and rolls back stale start/submit callbacks', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account();
  for (const op of ['start', 'submit']) {
    if (op === 'submit') await f.mount();
    const started = op === 'submit' ? await f.start(id) : null;
    const intent = started ? submitIntent(started, f.finishAt(id, started)) : startIntent();
    const entered = Promise.withResolvers(), release = Promise.withResolvers();
    t.after(() => release.resolve());
    f.fault(op === 'start' ? /INSERT INTO v2_street_help\(/ : /UPDATE v2_street_help SET/, async () => { entered.resolve(); await release.promise; });
    const action = f.request(id, op, intent); await entered.promise;
    const service = f.app().get('streetHelp'), stopping = service.stop();
    assert.equal(service.stop(), stopping);
    release.resolve();
    expectError(await action, 503, 'SERVICE_STOPPED'); await stopping;
    assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id), []);
    expectError(await f.request(id, op, intent), 503, 'SERVICE_STOPPED');
  }
});

test('NX149 real public/game migrations preserve rows, enforce completeness/hash/time/domain/FKs and receive runner security', { timeout: 120000 }, async t => {
  const migration = new URL('../src/db/migrations/243_street_help.sql', import.meta.url);
  assert.ok(fs.existsSync(migration), 'NX149 migration243 missing');
  for (const schema of ['public', 'game']) await t.test(schema, async t => {
    const f = await setup(t, { schema }), id = await f.account();
    assert.equal((await f.db.one('SELECT name FROM schema_migrations WHERE version=243')).name, '243_street_help.sql');
    const started = await f.start(id), original = await f.db.one('SELECT * FROM v2_street_help WHERE account_id=$1', [id]);
    assert.deepEqual((await migrate(f.db)).applied, []);
    await f.db.exec(fs.readFileSync(migration, 'utf8'));
    assert.deepEqual(await f.db.one('SELECT * FROM v2_street_help WHERE account_id=$1', [id]), original);
    for (const [sql, args] of [
      ["UPDATE v2_street_help SET status='succeeded' WHERE account_id=$1", [id]],
      ["UPDATE v2_street_help SET status='other' WHERE account_id=$1", [id]],
      ['UPDATE v2_street_help SET completed_at=$2 WHERE account_id=$1', [id, started.startedAt - 1]],
      ['UPDATE v2_street_help SET task_hash=$2 WHERE account_id=$1', [id, 'A'.repeat(64)]],
      ['UPDATE v2_street_help SET proof_hash=$2 WHERE account_id=$1', [id, '0'.repeat(64)]],
      ['UPDATE v2_street_help SET lead_npc_id=NULL WHERE account_id=$1', [id]],
      ["UPDATE v2_street_help SET occurrence='{}' WHERE account_id=$1", [id]],
      ["UPDATE v2_street_help SET start_result='{}' WHERE account_id=$1", [id]],
      ['UPDATE v2_street_help SET account_id=$2 WHERE account_id=$1', [id, randomUUID()]],
    ]) await assert.rejects(f.db.query(sql, args), /check constraint|not-null|foreign key/);
    const success = await f.succeed(id, started);
    for (const [sql, args] of [
      ['UPDATE v2_street_help SET completed_at=NULL WHERE account_id=$1', [id]],
      ['UPDATE v2_street_help SET proof_hash=NULL WHERE account_id=$1', [id]],
      ['UPDATE v2_street_help SET task_hash=NULL WHERE account_id=$1', [id]],
      ['UPDATE v2_street_help SET proof_events=NULL WHERE account_id=$1', [id]],
      ['UPDATE v2_street_help SET submit_result=NULL WHERE account_id=$1', [id]],
      ["UPDATE v2_street_help SET status='pending' WHERE account_id=$1", [id]],
      ["UPDATE v2_street_help SET submit_result='{}' WHERE account_id=$1", [id]],
    ]) await assert.rejects(f.db.query(sql, args), /check constraint|not-null/);
    assert.deepEqual(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), success.result.receipt);
    const actualSchema = (await f.db.one("SELECT schemaname FROM pg_tables WHERE tablename='v2_street_help'")).schemaname;
    assert.equal(actualSchema, schema);
    const security = (await f.db.query(`SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class
      WHERE oid IN ('v2_street_help'::regclass,'v2_street_help_requests'::regclass) ORDER BY relname`)).rows;
    assert.equal(security.length, 2);
    for (const row of security) { assert.equal(row.relrowsecurity, true); assert.equal(row.relforcerowsecurity, schema === 'game'); }
    const indexes = (await f.db.query("SELECT indexdef FROM pg_indexes WHERE schemaname=$1 AND tablename='v2_street_help'", [schema])).rows;
    assert.ok(indexes.some(row => /\(account_id, status, help_id\)/.test(row.indexdef)));
    if (schema === 'game') {
      assert.equal((await f.db.one("SELECT to_regclass('public.v2_street_help') AS name")).name, null);
      const policies = (await f.db.query("SELECT policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename LIKE 'v2_street_help%' ORDER BY tablename")).rows;
      assert.equal(policies.length, 2);
      for (const row of policies) { assert.equal(row.policyname, 'server_only'); assert.deepEqual(row.roles, ['hp_game']); }
    }
    await f.db.query('DELETE FROM accounts WHERE id=$1', [id]);
    assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help')).n, 0);
    assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help_requests')).n, 0);
    t.diagnostic('NX149_SCHEMA ' + schema + ' real runner migration243/reapply/completeness/constraints/security/cascade PASS');
  });
});

test('NX149 readers reject missing/foreign/pending/incomplete rows, preserve recorded attribution and throw transient faults', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), foreign = await f.account();
  const started = await f.start(id);
  for (const accountId of [id, foreign]) assert.equal(await f.api.readStreetHelpSuccess(f.db, accountId, started.helpId), null);
  assert.equal(await f.api.readStreetHelpSuccess(f.db, id, randomUUID()), null);
  const { result } = await f.succeed(id, started);
  const row = await f.db.one('SELECT * FROM v2_street_help WHERE account_id=$1', [id]);
  assert.equal(await f.api.readStreetHelpSuccess(f.db, foreign, started.helpId), null);
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, foreign), []);
  for (const patch of [{ account_id: foreign }, { status: 'pending' }, { completed_at: null }, { completed_at: row.started_at - 1 },
    { started_at: 1.5 }, { event_type: null }, { event_type: undefined }, { event_type: true },
    { lead_npc_id: null }, { lead_npc_id: '' }, { task_hash: null }, { proof_hash: null }, { proof_hash: 'f'.repeat(63) }, { proof_hash: 'A'.repeat(64) }]) {
    const q = { one: async () => ({ ...row, ...patch }), query: async () => ({ rows: [{ ...row, ...patch }] }) };
    assert.equal(await f.api.readStreetHelpSuccess(q, id, started.helpId), null);
    assert.deepEqual(await f.api.listStreetHelpSuccesses(q, id), []);
  }
  const error = Error('nx149_transient_query');
  await assert.rejects(f.api.readStreetHelpSuccess({ one: async () => { throw error; } }, id, started.helpId), e => e === error);
  await assert.rejects(f.api.listStreetHelpSuccesses({ query: async () => { throw error; } }, id), e => e === error);
  const before = await f.db.query('SELECT * FROM v2_street_help WHERE account_id=$1', [id]);
  assert.deepEqual(await f.api.readStreetHelpSuccess(f.db, id.toUpperCase(), started.helpId.toUpperCase()), result.receipt);
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id.toUpperCase()), [result.receipt]);
  assert.deepEqual(await f.db.query('SELECT * FROM v2_street_help WHERE account_id=$1', [id]), before);
  for (const limit of [0, -1, .5, NaN, Infinity, '1', null]) await assert.rejects(f.api.listStreetHelpSuccesses(f.db, id, { limit }), /street_help_limit/);
});

test('NX149 archive list sorts helpId and caps/defaults at 128 over 129 real route-produced successes', { timeout: 120000 }, async t => {
  const f = await setup(t), id = await f.account(), rows = [];
  for (let day = 2; day < 1000 && rows.length < 129; day++) {
    const occurrence = streetScheduleForDay(tables, 'K2', day).find(row => row.type === 'xe_chet_may' && row.startHour >= 5 && row.endHour <= 22);
    if (!occurrence) continue;
    f.setTime(instant(day, occurrence.startHour) + 1000); f.put(id);
    const started = await f.start(id, startIntent(occurrence.id));
    rows.push((await f.succeed(id, started)).result.receipt);
  }
  assert.equal(rows.length, 129, 'all archive rows must come from real retained mechanic work');
  rows.sort((a, b) => a.helpId < b.helpId ? -1 : a.helpId > b.helpId ? 1 : 0);
  for (const options of [undefined, { limit: 128 }, { limit: 999 }]) assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id, options), rows.slice(0, 128));
  assert.deepEqual(await f.api.listStreetHelpSuccesses(f.db, id, { limit: 2 }), rows.slice(0, 2));
  assert.deepEqual(await f.api.readStreetHelpSuccess(f.db, id, rows[128].helpId), rows[128], 'the archive reader is not a consumption cursor');
  t.diagnostic('NX149_ARCHIVE produced=129 default=128 cap=128 ORDER BY help_id ASC; no inserted success fixture');
});

test('NX149 normal FEATURES honor the real under-18 daily budget and live authority', { timeout: 120000 }, async t => {
  const dataDir = fs.mkdtempSync(path.join(path.resolve('.'), '.nx149-minor-'));
  const accounts = new Set(); let run, at = instant(2, 8) + 1000;
  t.after(async () => {
    for (const id of accounts) run?.app.get('sessions').byAccount.delete(id);
    await run?.app.stop(); fs.rmSync(dataDir, { recursive: true, force: true });
  });
  run = await bootTestServer({}, { features: [['nx149_clock', { register(app) { app.nowMs = () => at; } }], ...FEATURES],
    config: { ...testConfig({ TRANSPORT: 'ws', DATA_DIR: dataDir }), v2: { enabled: true } } });
  const app = run.app; app.nowMs = () => at;
  app.replace('auth', { verifyAccess: async subject => accounts.has(subject) ? { sub: subject } : null });
  app.replace('worldclock', { ...app.get('worldclock'), weather: () => ({ intensity: 0 }) });
  for (const seconds of [0, 3600]) {
    const { id } = await app.db.one("INSERT INTO accounts(age_band) VALUES('16-17') RETURNING id"); accounts.add(id);
    await app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)', [id, vnDay(at), seconds]);
    const s = app.get('sessions').create(id);
    Object.assign(s, { state: 'active', ageBand: '16-17', conn: { send() { return true; } },
      entity: { ...position('npc.n18_chu_tam', at), mode: 0 }, lastAcceptT: at, connectedAt: at });
    const response = await fetch(run.game + '/v1/street-help/start', { method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + id },
      body: JSON.stringify(startIntent()), signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, seconds === 0 ? 200 : 403, JSON.stringify(await response.json()));
  }
  t.diagnostic('NX149_REAL_POLICY age=16-17 used=0 allowed; used=3600 denied by existing quest3Authority/playtime');
});

test('NX149 queryable authority stays outside PGlite transaction while the locked live lease remains current', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account();
  let reads = 0;
  f.context(async (_id, value) => {
    assert.equal(f.depth(), 0, 'authority can query and must not nest a pool read inside db.tx');
    await f.db.one('SELECT 1'); reads++;
    return value;
  });
  await f.succeed(id);
  assert.equal(reads, 2, 'one authoritative envelope for each new action; replay does not resolve it');
});

test('NX149 default app.nowMs accepts native fractional clocks and persists integer epoch milliseconds', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), s = f.sessions.get(id);
  f.app().nowMs = () => f.time() + .75;
  s.connectedAt = f.time() + .25; s.lastAcceptT = f.time() + .5;
  const started = await f.start(id);
  assert.equal(started.startedAt, f.time()); assert.ok(Number.isSafeInteger(started.startedAt));
  const intent = submitIntent(started, f.finishAt(id, started)); s.lastAcceptT += .5;
  const submitted = await f.request(id, 'submit', intent);
  assert.equal(submitted.status, 200, JSON.stringify(submitted));
  assert.equal(submitted.body.receipt.completedAt, f.time());
  assert.ok(Number.isSafeInteger(submitted.body.receipt.completedAt));
  assert.deepEqual(await f.api.readStreetHelpSuccess(f.db, id, started.helpId), submitted.body.receipt);
});
