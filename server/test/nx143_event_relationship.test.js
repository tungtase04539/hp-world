import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { FEATURES } from '../src/main.js';
import { bootTestServer, testConfig } from './helpers/client.mjs';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, gameHourFloat } from '../../js/shared/v2/clock.js';
import { readStreetHelpSuccess } from '../src/game/v2/street_help.js';
import { listStreetHelpSuccesses } from '../src/game/v2/street_help.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createRouter } from '../src/http/router.js';
import { createChat } from '../src/chat/index.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { register as registerNpc } from '../src/api/npc.js';
import { register as registerHelp } from '../src/game/v2/features/street_help.js';
import { drainNpcCompletions, factRequestId } from '../src/game/v2/npc_completions.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';

// Shared NX143/NX146 factual cases, inlined from relationship-cases.v1:
// online retains its NXVaFU/NYEc gates; solo retains separate NYEb/NYEd gates.
const EVENT_CASES = Object.freeze({ gain: 8, replayGain: 0, foreignAccountGain: 0 });
const LEAD = 'npc.n18_chu_tam';
const root = new URL('../../', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, root), 'utf8'));
const records = read('content/v2/npc_index.json').rows.map(row => fromInterim(read(row.interimFile), row));
const anchors = read('content/v2/npc80/anchors.json'), paths = read('content/v2/npc80/paths.json');
const instant = (day, hour) => Math.ceil(V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24);
const position = (npcId, at) => {
  const { x, z } = npcStateAt(records.find(row => row.id === npcId), anchors, paths,
    { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining: false });
  return { x, z };
};
const points = (body, npcId = LEAD) => body.state.npcs[npcId]?.points ?? 0;

// Replay raw mechanic actions against the retained task, including paired torque.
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

test('NX143 A1 normal production discovery awards eight only for committed authenticated help', { timeout: 120000 }, async t => {
  const dir = fs.mkdtempSync(path.join(path.resolve('.'), '.nx143-http-'));
  const previousV2 = process.env.V2_ENABLED;
  process.env.V2_ENABLED = 'true';
  let run, at = instant(2, 8) + 1000;
  const identities = new Set(), gains = [];
  t.after(async () => {
    for (const id of identities) run?.app.get('sessions').byAccount.delete(id);
    await run?.app.stop('nx143-test');
    fs.rmSync(dir, { recursive: true, force: true });
    if (previousV2 === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = previousV2;
  });
  run = await bootTestServer({}, { features: FEATURES,
    config: testConfig({ TRANSPORT: 'ws', DATA_DIR: dir }) });
  const app = run.app;
  for (const route of ['GET /v1/npc', 'POST /v1/street-help/start', 'POST /v1/street-help/submit'])
    assert.ok(app.http.routes.includes(route), 'normal discovery must register ' + route);
  app.nowMs = () => at;
  app.replace('auth', { verifyAccess: async subject => identities.has(subject) ? { sub: subject } : null });
  app.replace('worldclock', { ...app.get('worldclock'), weather: () => ({ intensity: 0 }) });
  app.get('v2bus').on('v2.relationship.gain', event => gains.push(event));
  const account = async () => {
    const { id } = await app.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");
    identities.add(id); return id;
  };
  const id = await account(), foreign = await account();
  const session = app.get('sessions').create(id);
  const put = () => Object.assign(session, { state: 'active', ageBand: '18+', conn: { send() { return true; } },
    entity: { ...position(LEAD, at), mode: 0 }, lastAcceptT: at, connectedAt: Math.min(at, session.connectedAt ?? at) });
  put();
  const request = async (actor, route, json) => {
    const response = await fetch(run.game + route, { method: json ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + actor },
      ...(json ? { body: JSON.stringify(json) } : {}), signal: AbortSignal.timeout(15000) });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    return body;
  };
  assert.equal(points(await request(id, '/v1/npc')), 0);
  const started = await request(id, '/v1/street-help/start', { occurrenceId: 'k2.2.0', requestId: randomUUID() });
  assert.equal(started.leadNpcId, LEAD);
  assert.equal(await readStreetHelpSuccess(app.db, id, started.helpId), null);
  assert.equal(points(await request(id, '/v1/npc')), 0, 'pending work is not a fact');
  const events = goodLog(started.task);
  at += Math.ceil(events.at(-1).atMs); put();
  const intent = { helpId: started.helpId, requestId: randomUUID(), events };
  const submitted = await request(id, '/v1/street-help/submit', intent);
  assert.deepEqual(submitted.receipt, await readStreetHelpSuccess(app.db, id, started.helpId));
  assert.equal((await app.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts WHERE account_id=$1', [id])).n, 0,
    'the real producer commits help without granting relationship points');
  assert.equal(points(await request(foreign, '/v1/npc')), EVENT_CASES.foreignAccountGain);
  const gained = points(await request(id, '/v1/npc'));
  assert.equal(gained, EVENT_CASES.gain, 'committed canonical street help must award +8 through GET /v1/npc');
  for (const requestId of [intent.requestId, randomUUID()]) {
    assert.equal((await request(id, '/v1/street-help/submit', { ...intent, requestId })).replayed, true);
    assert.equal(points(await request(id, '/v1/npc')) - gained, EVENT_CASES.replayGain);
  }
  assert.equal(gains.length, 1);
  assert.deepEqual([gains[0].accountId, gains[0].npcId, gains[0].gained], [id, LEAD, EVENT_CASES.gain]);
  t.diagnostic('NX143_HTTP producer=start/submit committed=1 canonical-lead=1 npc-gain=8 replay=0 foreign=0 gain-events=1');
});

// Real migrated database, real producer routes and the registered production NPC
// API. Only authentication/session prerequisites and storage faults are fixtures.
async function setup(t, { persistent = false } = {}) {
  const dir = persistent ? fs.mkdtempSync(path.join(path.resolve('.'), '.nx143-state-')) : null;
  let raw = await createDb({ driver: 'pglite', pgliteDir: dir ?? 'memory' });
  let at = instant(2, 8) + 1000, depth = 0, hook, app;
  const stops = [], sessions = new Map(), authenticated = new Set(), gains = [], warnings = [], pages = [];
  const db = {
    get driver() { return raw.driver; },
    query: (...args) => raw.query(...args), one: (...args) => raw.one(...args), exec: (...args) => raw.exec(...args),
    async tx(work) {
      depth++;
      try {
        return await raw.tx(async q => {
          const checked = async (method, sql, args) => {
            const active = hook?.pattern.test(sql) ? hook : null;
            if (active) hook = undefined;
            if (active && !active.after) await active.work(q, args);
            const value = await q[method](sql, args);
            if (/SELECT h\.help_id::text/.test(sql)) pages.push(value.rows.map(row => row.completionId));
            if (active?.after) await active.work(q, args);
            return value;
          };
          return work({ ...q, query: (sql, args) => checked('query', sql, args), one: (sql, args) => checked('one', sql, args) });
        });
      } finally { depth--; }
    },
  };
  await migrate(db);
  const bus = createV2Bus();
  bus.on('v2.relationship.gain', event => gains.push({ ...event, transactionDepth: depth }));
  const unmount = async () => { for (const stop of stops.splice(0).reverse()) await stop(); };
  async function mount() {
    await unmount();
    app = { ...createServices(), db, http: createRouter(), config: { v2: { enabled: true } }, nowMs: () => at,
      onStop: stop => stops.push(stop), log: { warn: (...args) => warnings.push(args) } };
    // NX170 requires the production ban service before any NPC business work.
    const chat = createChat({ db, now: () => at });
    await chat.init();
    app.provide('chat', chat);
    app.onStop(() => chat.flush());
    app.provide('auth', { verifyAccess: async subject => authenticated.has(subject) ? { sub: subject } : null });
    app.provide('sessions', { byAccount: sessions });
    app.provide('v2bus', bus);
    app.provide('worldclock', { weather: () => ({ intensity: 0 }) });
    app.provide('quest3Authority', { context: async id => {
      const s = sessions.get(id);
      return s ? { sessionId: s.id, canPlay: true, dailyLimitReached: false, age: s.ageBand, position: { ...s.entity } } : null;
    } });
    await registerHelp(app, { enabled: true });
    registerNpc(app, { enabled: true });
  }
  await mount();
  t.after(async () => { await unmount(); await raw.close(); if (dir) fs.rmSync(dir, { recursive: true, force: true }); });
  function put(id, npcId = LEAD) {
    const s = sessions.get(id);
    Object.assign(s, { entity: position(npcId, at), lastAcceptT: at, connectedAt: at });
  }
  async function account() {
    const { id } = await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");
    authenticated.add(id);
    sessions.set(id, { id: randomUUID(), accountId: id, state: 'active', conn: {}, ageBand: '18+', v: { pending: false } });
    put(id); return id;
  }
  async function request(id, route, json, query = '') {
    let reply;
    await app.http.handle({ method: json === undefined ? 'GET' : 'POST', path: route, query,
      headers: id ? { authorization: 'Bearer ' + id } : {}, body: async () => Buffer.from(JSON.stringify(json)) },
    { sent: false, send(status, _headers, body) { this.sent = true; reply = { status, body: JSON.parse(body) }; } });
    return reply;
  }
  async function get(id) {
    const reply = await request(id, '/v1/npc');
    assert.equal(reply.status, 200, JSON.stringify(reply)); return reply.body;
  }
  async function start(id, occurrenceId = 'k2.2.0') {
    const reply = await request(id, '/v1/street-help/start', { occurrenceId, requestId: randomUUID() });
    assert.equal(reply.status, 200, JSON.stringify(reply)); return reply.body;
  }
  function finish(id, started) {
    const events = goodLog(started.task);
    at = started.startedAt + Math.ceil(events.at(-1).atMs); put(id, started.leadNpcId);
    return { helpId: started.helpId, requestId: randomUUID(), events };
  }
  async function succeed(id, occurrenceId) {
    const started = await start(id, occurrenceId), intent = finish(id, started);
    const reply = await request(id, '/v1/street-help/submit', intent);
    assert.equal(reply.status, 200, JSON.stringify(reply));
    return { started, intent, row: reply.body.receipt };
  }
  return { db, account, get, request, start, finish, succeed, gains, warnings, pages, bus,
    app: () => app, put, setTime: value => { at = value; }, time: () => at,
    fault: (pattern, work = () => { throw Error('nx143-storage-fault'); }, after = false) => { hook = { pattern, work, after }; },
    async restart() {
      assert.ok(dir, 'durable fixture required');
      await unmount(); await raw.close(); raw = await createDb({ driver: 'pglite', pgliteDir: dir });
      assert.deepEqual((await migrate(db)).applied, []); await mount();
    } };
}

const receiptCount = async (f, id) => (await f.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts WHERE account_id=$1', [id])).n;
const trusted = (f, id, completionId, requestId = factRequestId(id, 'street_events', completionId)) =>
  f.app().get('npcRel').trustedCompletion(id, { source: 'street_events', completionId, requestId });
const assertGains = (f, id, count = 1) => {
  const events = f.gains.filter(event => event.accountId === id);
  assert.equal(events.length, count);
  assert.ok(events.every(event => event.gained === EVENT_CASES.gain && event.transactionDepth === 0), 'positive gain events follow COMMIT');
};

test('NX143 simultaneous drains, new request replay and durable restart keep one completion and gain', { timeout: 120000 }, async t => {
  const f = await setup(t, { persistent: true }), id = await f.account();
  const { started, intent, row } = await f.succeed(id);
  const passes = await Promise.all([drainNpcCompletions(f.db, id), drainNpcCompletions(f.db, id.toUpperCase())]);
  assert.deepEqual(passes.map(pass => [pass.processed, pass.applied, pass.failed]), [[1, 1, 0], [0, 0, 0]]);
  assert.equal(points(await f.get(id)), EVENT_CASES.gain);
  assert.equal(await receiptCount(f, id), 1); assertGains(f, id);
  const before = points(await f.get(id));
  assert.equal((await trusted(f, id, started.helpId, randomUUID())).ok, true);
  assert.equal(points(await f.get(id)) - before, EVENT_CASES.replayGain);
  assertGains(f, id);
  await f.restart();
  assert.deepEqual(await readStreetHelpSuccess(f.db, id, started.helpId), row);
  const replay = await f.request(id, '/v1/street-help/submit', { ...intent, requestId: randomUUID() });
  assert.equal(replay.status, 200); assert.equal(replay.body.replayed, true);
  assert.equal(points(await f.get(id)), EVENT_CASES.gain);
  assert.equal((await drainNpcCompletions(f.db, id)).processed, 0);
  assert.equal(await receiptCount(f, id), 2); assertGains(f, id);
});

test('NX143 incomplete and uncommitted producer work rolls back without a relationship receipt', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), started = await f.start(id);
  const intent = f.finish(id, started);
  const incomplete = await f.request(id, '/v1/street-help/submit', { ...intent, events: intent.events.slice(0, -1) });
  assert.equal(incomplete.status, 409);
  assert.equal(points(await f.get(id)), 0); assert.equal(await receiptCount(f, id), 0);
  await assert.rejects(f.db.query("UPDATE v2_street_help SET status='succeeded' WHERE help_id=$1", [started.helpId]), /check constraint/);
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  t.after(() => release.resolve());
  f.fault(/UPDATE v2_street_help SET/, async q => {
    assert.equal((await readStreetHelpSuccess(q, id, started.helpId)).status, 'succeeded', 'success exists only inside the open producer transaction');
    entered.resolve(); await release.promise; throw Error('nx143-producer-rollback');
  }, true);
  const submitting = f.request(id, '/v1/street-help/submit', intent);
  await entered.promise;
  const reading = f.get(id);
  assert.equal(f.gains.length, 0); release.resolve();
  assert.equal((await submitting).status, 503);
  assert.equal(points(await reading), 0);
  assert.equal(await readStreetHelpSuccess(f.db, id, started.helpId), null);
  assert.equal(await receiptCount(f, id), 0); assertGains(f, id, 0);
  assert.equal((await f.request(id, '/v1/street-help/submit', intent)).status, 200);
  assert.equal(points(await f.get(id)), EVENT_CASES.gain); assertGains(f, id);
});

test('NX143 list, reader, relationship write and receipt faults remain retryable and atomic', { timeout: 120000 }, async t => {
  const f = await setup(t);
  for (const pattern of [/SELECT h\.help_id::text/, /SELECT help_id,account_id,occurrence_key/,
    /INSERT INTO v2_npc_rel\(/, /INSERT INTO v2_npc_rel_receipts/]) {
    f.setTime(instant(2, 8) + 1000);
    const id = await f.account(), { row } = await f.succeed(id);
    f.fault(pattern, undefined, pattern.source.includes('receipts'));
    const failed = await drainNpcCompletions(f.db, id);
    assert.deepEqual([failed.failed, failed.processed, failed.refused, failed.backlog], [1, 0, 0, true]);
    assert.equal(await receiptCount(f, id), 0);
    assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_npc_rel WHERE account_id=$1', [id])).n, 0);
    assertGains(f, id, 0);
    assert.deepEqual(await readStreetHelpSuccess(f.db, id, row.helpId), row);
    assert.equal(points(await f.get(id)), EVENT_CASES.gain); assertGains(f, id);
  }
  assert.equal(f.warnings.length, 4);
});

test('NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), foreign = await f.account();
  const { row } = await f.succeed(id);
  assert.equal(await readStreetHelpSuccess(f.db, foreign, row.helpId), null);
  assert.equal((await trusted(f, foreign, row.helpId)).code, 'COMPLETION_UNAVAILABLE');
  assert.equal(points(await f.get(foreign)), EVENT_CASES.foreignAccountGain);
  // A historical event type need not exist in today's mapping. Keep the
  // recorded, canonical lead; never derive a new lead from type/area/display.
  await f.db.query(`UPDATE v2_street_help SET event_type='archived_repair',
    occurrence=jsonb_set(occurrence,'{type}','"archived_repair"'::jsonb) WHERE help_id=$1`, [row.helpId]);
  assert.equal(points(await f.get(id)), EVENT_CASES.gain); assertGains(f, id);
  f.setTime(instant(2, 8) + 1000);
  const unknown = await f.account(), success = await f.succeed(unknown);
  await f.db.query('UPDATE v2_street_help SET lead_npc_id=$2 WHERE help_id=$1', [success.row.helpId, 'npc.n99_missing']);
  assert.equal(points(await f.get(unknown)), 0);
  const refusal = await f.db.one('SELECT request_id,completion_key,result FROM v2_npc_rel_receipts WHERE account_id=$1', [unknown]);
  assert.deepEqual(refusal, { request_id: factRequestId(unknown, 'street_events', success.row.helpId),
    completion_key: null, result: { ok: false, code: 'COMPLETION_UNAVAILABLE' } });
  assert.equal(points(await f.get(unknown)), 0);
  assert.equal(await receiptCount(f, unknown), 1); assertGains(f, unknown, 0);
});

test('NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), completionId = randomUUID();
  assert.equal(f.bus.emit('v2.street.start', { area: 'K2', eventId: 'k2.2.0', typeId: 'xe_chet_may', gameDay: 2, startHour: 8, endHour: 10 }), true);
  assert.equal(f.bus.emit('v2.street.end', { area: 'K2', eventId: 'k2.2.0' }), true);
  f.setTime(instant(2, 11));
  const spoof = { source: 'street_events', completionId, requestId: randomUUID(), npcId: LEAD, kind: 'event', delta: 8, at: f.time() };
  assert.equal((await f.request(id, '/v1/npc/completion', spoof)).status, 404);
  assert.equal((await f.request(id, '/v1/npc/talk', spoof)).status, 400);
  assert.equal((await f.request(id, '/v1/street-help/submit', { helpId: completionId, requestId: randomUUID(), events: [] })).status, 409);
  const queried = await f.request(id, '/v1/npc', undefined, new URLSearchParams(spoof).toString());
  assert.equal(queried.status, 200); assert.equal(points(queried.body), 0);
  assert.equal(await receiptCount(f, id), 0);
  assert.equal((await f.app().get('npcRel').trustedCompletion(id, spoof)).code, 'BAD_REQUEST');
  assert.equal((await trusted(f, id, completionId)).code, 'COMPLETION_UNAVAILABLE');
  assert.equal((await trusted(f, id, 'not-a-help-id')).code, 'COMPLETION_UNAVAILABLE');
  assert.equal(points(await f.get(id)), 0); assertGains(f, id, 0);
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help WHERE account_id=$1', [id])).n, 0);
});

test('NX143 flag off does not touch host services or expose NPC/help routes', async () => {
  const untouched = new Proxy({}, { get(_target, key) { assert.fail('disabled feature accessed ' + String(key)); } });
  assert.equal(registerNpc(untouched, { enabled: false }), undefined);
  assert.equal(await registerHelp(untouched, { enabled: false }), undefined);
  const app = { config: { v2: { enabled: false } }, http: createRouter() };
  registerNpc(app); await registerHelp(app);
  assert.deepEqual(app.http.routes, []);
});

test('NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), foreign = await f.account();
  const { row } = await f.succeed(id), requestId = randomUUID();
  assert.equal((await trusted(f, foreign, row.helpId)).ok, false);
  assert.equal((await trusted(f, id, row.helpId, requestId)).gained, EVENT_CASES.gain);
  assert.equal(await f.db.one('SELECT 1 FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2',
    [id, factRequestId(id, 'street_events', row.helpId)]), null, 'success has only the non-fixed request ID');
  assert.equal(points(await f.get(id)), EVENT_CASES.gain);
  assert.deepEqual(f.pages.at(-1), [], 'completion-key anti-join excludes the success without creating another receipt');
  assert.equal(await receiptCount(f, id), 1); assertGains(f, id);
});

test('NX143 two bounded passes survive 200 permanent refusals and restart before real valid help', { timeout: 180000 }, async t => {
  const f = await setup(t, { persistent: true }), id = await f.account(), rows = [];
  const tables = { events: read('content/v2/events.json'), world_v2: read('content/v2/world_v2.json') };
  for (let day = 2; day < 2000 && rows.length < 201; day++) {
    const occurrence = streetScheduleForDay(tables, 'K2', day).find(row => row.type === 'xe_chet_may' && row.startHour >= 5 && row.endHour <= 22);
    if (!occurrence) continue;
    f.setTime(instant(day, occurrence.startHour) + 1000); f.put(id);
    rows.push((await f.succeed(id, occurrence.id)).row);
  }
  assert.equal(rows.length, 201, 'every success must be produced by real retained mechanic work');
  rows.sort((a, b) => a.helpId < b.helpId ? -1 : a.helpId > b.helpId ? 1 : 0);
  const valid = rows.at(-1);
  // Corrupt only attribution on real committed rows to model removed/unknown
  // historical NPCs. No fabricated success rows, receipts or direct points.
  await f.db.query('UPDATE v2_street_help SET lead_npc_id=$2 WHERE account_id=$1 AND help_id<>$3', [id, 'npc.n99_missing', valid.helpId]);
  assert.equal((await listStreetHelpSuccesses(f.db, id)).length, 128, 'the archive remains bounded and is not the actionable cursor');
  assert.equal(points(await f.get(id)), 0);
  assert.equal(await receiptCount(f, id), 128);
  assert.deepEqual(f.pages, [rows.slice(0, 128).map(row => row.helpId)]);
  assertGains(f, id, 0);
  await f.restart();
  assert.equal(points(await f.get(id)), EVENT_CASES.gain);
  assert.equal(await receiptCount(f, id), 201);
  assert.deepEqual(f.pages.map(page => page.length), [128, 73]);
  assert.deepEqual(f.pages[1], rows.slice(128).map(row => row.helpId));
  const receipts = (await f.db.query('SELECT request_id,completion_key,result FROM v2_npc_rel_receipts WHERE account_id=$1', [id])).rows;
  assert.equal(receipts.filter(row => row.result.ok === false && row.completion_key === null).length, 200);
  for (const row of rows) assert.ok(receipts.some(receipt => receipt.request_id === factRequestId(id, 'street_events', row.helpId)));
  assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_street_help WHERE account_id=$1', [id])).n, 201);
  assert.equal((await drainNpcCompletions(f.db, id)).processed, 0);
  assertGains(f, id);
  t.diagnostic('NX143_STARVATION real-help=201 refusals=200 pages=128,73,0 restart=1 eventual-gain=8 gain-events=1');
});

test('CIFIX46 missing chat and real timed bans reject NPC work before draining committed help', { timeout: 60000 }, async t => {
  const f = await setup(t), id = await f.account(), { row } = await f.succeed(id);
  const app = f.app(), chat = app.get('chat');
  const intents = [
    ['/v1/npc', undefined],
    ...['talk', 'gift'].map(kind => ['/v1/npc/' + kind, { npcId: LEAD, requestId: randomUUID() }]),
  ];
  const untouched = async () => {
    assert.deepEqual(await readStreetHelpSuccess(f.db, id, row.helpId), row);
    assert.equal(await receiptCount(f, id), 0);
    assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_npc_rel WHERE account_id=$1', [id])).n, 0);
    assert.deepEqual(f.pages, [], 'rejected actors must not start a completion drain');
    assertGains(f, id, 0);
  };
  app.replace('chat', null);
  for (const [route, json] of intents) {
    assert.deepEqual(await f.request(id, route, json), { status: 503, body: { error: 'service_unavailable' } });
  }
  await untouched();
  app.replace('chat', chat);
  const sanction = await chat.sanction({ accountId: id, kind: 'ban', ms: 60000 });
  assert.equal((await f.db.one('SELECT status FROM accounts WHERE id=$1', [id])).status, 'active', 'timed bans use the real sanctions service');
  for (const [route, json] of intents) {
    assert.deepEqual(await f.request(id, route, json), { status: 403, body: { error: 'banned' } });
  }
  await untouched();
  await chat.revokeSanction(sanction.id);
  assert.equal(points(await f.get(id)), EVENT_CASES.gain);
  assert.equal(await receiptCount(f, id), 1);
  assertGains(f, id);
});
