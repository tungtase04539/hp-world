import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createRouter } from '../src/http/router.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { loadQuest3Content, questCycle } from '../src/game/quest3_engine.js';
import { loadV2StoryContent } from '../src/game/quest3_world.js';
import { register as registerQuests } from '../src/api/quest3.js';
import { register as registerNpcs } from '../src/api/npc.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { drainNpcCompletions, factRequestId } from '../src/game/v2/npc_completions.js';

const converted = await loadV2StoryContent(await loadQuest3Content());
// The authored vp_K3_01 becomes lowercase through the real G18 converter.
const favour = converted.daily.quests.find(q => q.id === 'v2vp.vp_k3_01');
const giver = 'npc.n21_chi_yen';
const epoch = Date.UTC(2026, 10, 11, 3);
const context = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 0 } };

async function setup(t, { npcs = true } = {}) {
  const raw = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const stops = [];
  t.after(async () => { for (const stop of stops.reverse()) await stop(); await raw.close(); });
  await migrate(raw);
  let at = epoch, depth = 0, fault;
  const db = { ...raw, async tx(fn) {
    let entered = false;
    try { return await raw.tx(async q => {
      entered = true; depth++;
      let rejected = false;
      const inspect = sql => {
        if (!fault?.match.test(sql)) return;
        const mode = fault.mode; fault = undefined;
        if (mode === 'before') throw Error('nx90_transient_query');
        rejected = true;
      };
      const scoped = { ...q, query(sql, params) { inspect(sql); return q.query(sql, params); }, one(sql, params) { inspect(sql); return q.one(sql, params); } };
      const value = await fn(scoped);
      if (rejected) throw Error('nx90_forced_rollback');
      return value;
    }); } finally { if (entered) depth--; }
  } };
  const http = createRouter(), bus = createV2Bus(), events = [];
  bus.on('v2.relationship.gain', event => { assert.equal(depth, 0, 'gain must follow COMMIT'); events.push(event); });
  const warnings = [];
  const app = { ...createServices(), db, http, nowMs: () => at, config: { v2: { enabled: true }, quest3: { enabled: true, intentRate: 1000 } }, onStop: fn => stops.push(fn), log: { warn: (...args) => warnings.push(args) } };
  app.provide('auth', { verifyAccess: async value => ({ sub: value }) });
  app.provide('chat', { isBanned: async () => false });
  app.provide('playtime', { blocked: async () => ({ blocked: false }) });
  app.provide('quest3Content', converted);
  app.provide('quest3Authority', { context: async () => context, resolveTarget: () => ({ x: 0, z: 0, reachable: true }) });
  app.provide('v2bus', bus);
  let npcApp;
  function mountNpcs() {
    const mounted = npcApp || !npcs ? { ...app, ...createServices(), http: createRouter() } : app;
    if (mounted !== app) for (const name of ['auth', 'chat', 'playtime', 'quest3Authority', 'v2bus']) mounted.provide(name, app.get(name));
    registerNpcs(mounted, { bus }); npcApp = mounted;
    return mounted.get('npcRel');
  }
  if (npcs) mountNpcs();
  await registerQuests(app);
  const store = createQuest3Store(db);
  async function account() {
    const id = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query("INSERT INTO v2_account(account_id,origin) VALUES($1,'sinh_vien')", [id]);
    return id;
  }
  async function done(id, cycle = questCycle(favour, at), choices = {}) {
    await store.saveProgress(id, { questId: favour.id, version: favour.version, status: 'done', stepId: null, counters: {}, eventIds: [], choices: { definition: favour, ...choices } }, { cycle });
    return cycle;
  }
  async function request(id, method, route, json) {
    let reply;
    await (route.startsWith('/v1/npc') ? npcApp?.http ?? http : http).handle({ method, path: route, headers: id ? { authorization: `Bearer ${id}` } : {}, body: async () => Buffer.from(JSON.stringify(json ?? {})) },
      { sent: false, send(status, _headers, body) { this.sent = true; reply = { status, body: JSON.parse(body) }; } });
    return reply;
  }
  async function claimIntent(id, reqId = 1) {
    const state = await app.get('quest3').state(id, context);
    return Object.freeze({ reqId, kind: 'claim', targetId: favour.id, sessionRevision: state.revision });
  }
  async function claim(id, reqId = 1) {
    return request(id, 'POST', '/v1/quest3/intent', await claimIntent(id, reqId));
  }
  return { db, app, store, bus, events, warnings, account, done, request, claim, claimIntent, mountNpcs, npc: () => npcApp.get('npcRel'),
    fault: (match, mode = 'commit') => { fault = { match, mode }; }, setTime: value => { at = value; } };
}

test('NX90 real converted street favour claim and authenticated GET award the giver +10', async t => {
  const run = await setup(t), id = await run.account();
  assert.equal(favour.v2.pay.giver, 'n21_chi_yen');
  assert.equal(favour.v2.pay.rel, 10);
  await run.done(id);
  // Nothing has opened NPC state before the real registered quest claim.
  const claimed = await run.claim(id);
  assert.equal(claimed.status, 200, JSON.stringify(claimed.body));
  assert.equal(claimed.body.progress.find(p => p.questId === favour.id).status, 'claimed');
  assert.equal((await run.db.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, giver]))?.points ?? 0, 10, 'dispatcher must run before the first NPC GET');
  const reply = await run.request(id, 'GET', '/v1/npc');
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  assert.equal(reply.body.state.npcs[giver]?.points ?? 0, 10, 'claimed street favour must durably grant its giver +10');
  assert.equal(run.events.length, 1);
  assert.equal(run.events[0].gained, 10);
  assert.equal((await run.request(null, 'GET', '/v1/npc')).status, 401);
});

const completionId = cycle => `${favour.id}:${cycle}:pay`;
const progress = (run, id, cycle) => run.db.one('SELECT status,choices,revision FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3', [id, favour.id, cycle]);
const receiptCount = async (run, id) => (await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts WHERE account_id=$1', [id])).n;
const points = async (run, id) => (await run.db.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, giver]))?.points ?? 0;

test('NX90 same claim, same/new request receipts, concurrent drains and a new cycle never duplicate a gain', async t => {
  const run = await setup(t), id = await run.account(), cycle = await run.done(id);
  const original = await run.claimIntent(id);
  const first = await run.request(id, 'POST', '/v1/quest3/intent', original);
  assert.equal(first.status, 200);
  // A fresh state revision is a different intent, even with the same reqId.
  assert.deepEqual(await run.request(id, 'POST', '/v1/quest3/intent', original), first);
  const intent = { source: 'quest3', completionId: completionId(cycle), requestId: factRequestId(id, 'quest3', completionId(cycle)) };
  assert.equal((await run.npc().trustedCompletion(id, intent)).gained, 10);
  assert.equal((await run.npc().trustedCompletion(id, { ...intent, requestId: randomUUID() })).gained, 10);
  await Promise.all(Array.from({ length: 8 }, () => drainNpcCompletions(run.db, id)));
  assert.equal(await points(run, id), 10); assert.equal(run.events.length, 1);
  assert.equal((await run.claim(id, 2)).status, 403);
  run.setTime(epoch + 86400000);
  const next = await run.done(id);
  assert.notEqual(next, cycle);
  assert.equal((await run.claim(id, 3)).status, 200);
  assert.equal(await points(run, id), 20); assert.equal(run.events.length, 2);
  assert.equal((await progress(run, id, next)).choices.v2Effects[0].status, 'applied');
  assert.equal(await receiptCount(run, id), 3);
});

test('NX90 foreign, unclaimed and HTTP-spoofed facts cannot grant relationship points', async t => {
  const run = await setup(t), id = await run.account(), other = await run.account(), cycle = await run.done(id);
  const intent = { source: 'quest3', completionId: completionId(cycle), requestId: randomUUID() };
  assert.equal((await run.npc().trustedCompletion(id, intent)).code, 'COMPLETION_UNAVAILABLE');
  assert.equal(await points(run, id), 0);
  assert.equal((await run.claim(id)).status, 200);
  assert.equal((await run.npc().trustedCompletion(other, { ...intent, requestId: randomUUID() })).code, 'COMPLETION_UNAVAILABLE');
  assert.equal(await points(run, other), 0);
  const before = await receiptCount(run, other);
  assert.equal((await run.npc().trustedCompletion(other, { ...intent, npcId: giver, delta: 100 })).code, 'BAD_REQUEST');
  assert.equal(await receiptCount(run, other), before);
  assert.equal((await run.request(id, 'POST', '/v1/npc/talk', { requestId: randomUUID(), npcId: giver, source: 'quest3', completionId: intent.completionId, points: 999 })).status, 400);
  assert.equal((await run.request(id, 'POST', '/v1/npc/completion', intent)).status, 404);
  assert.equal(run.events.length, 1);
});

test('NX90 relationship rollback leaves no receipt/event and a committed quest retries on state', async t => {
  const run = await setup(t), id = await run.account(), cycle = await run.done(id);
  run.fault(/INSERT INTO v2_npc_rel\(/);
  assert.equal((await run.claim(id)).status, 200, 'relationship failure cannot undo the quest claim');
  assert.equal((await progress(run, id, cycle)).status, 'claimed');
  assert.equal((await progress(run, id, cycle)).choices.v2Effects[0].status, 'pending');
  assert.equal(await receiptCount(run, id), 0); assert.equal(await points(run, id), 0); assert.equal(run.events.length, 0);
  assert.equal((await run.request(id, 'GET', '/v1/npc')).status, 200);
  assert.equal(await points(run, id), 10); assert.equal(run.events.length, 1);
  assert.equal((await progress(run, id, cycle)).choices.v2Effects[0].status, 'applied');
});

test('NX90 a rolled-back quest claim cannot manufacture a completion', async t => {
  const run = await setup(t), id = await run.account(), cycle = await run.done(id);
  run.fault(/INSERT INTO wallet_ledger/);
  assert.equal((await run.claim(id)).status, 503);
  assert.equal((await progress(run, id, cycle)).status, 'done');
  await run.request(id, 'GET', '/v1/npc');
  assert.equal(await receiptCount(run, id), 0); assert.equal(await points(run, id), 0); assert.equal(run.events.length, 0);
});

test('NX90 transient source query faults create no refusal receipt and succeed on retry', async t => {
  const run = await setup(t, { npcs: false }), id = await run.account(), cycle = await run.done(id);
  assert.equal((await run.claim(id)).status, 200);
  run.mountNpcs();
  run.fault(/SELECT status,quest_version,choices FROM quest_progress/, 'before');
  assert.equal((await run.request(id, 'GET', '/v1/npc')).status, 200);
  assert.equal(await receiptCount(run, id), 0); assert.equal(run.events.length, 0);
  assert.equal((await progress(run, id, cycle)).choices.v2Effects[0].status, 'pending');
  await run.request(id, 'GET', '/v1/npc');
  assert.equal(await points(run, id), 10); assert.equal(await receiptCount(run, id), 1); assert.equal(run.events.length, 1);
});

test('NX90 crash after committed gain before acknowledgement repairs pending status across restart without a second gain', async t => {
  const run = await setup(t), id = await run.account(), cycle = await run.done(id);
  run.fault(/UPDATE quest_progress SET choices=\$4,revision=revision\+1,updated_at=now\(\)/);
  assert.equal((await run.claim(id)).status, 200);
  assert.equal(await points(run, id), 10); assert.equal(await receiptCount(run, id), 1); assert.equal(run.events.length, 1);
  const pending = await progress(run, id, cycle);
  assert.equal(pending.choices.v2Effects[0].status, 'pending');
  const generation = (await run.db.one('SELECT quest_cache_version FROM accounts WHERE id=$1', [id])).quest_cache_version;
  await run.npc().stop(); run.mountNpcs();
  const passes = await Promise.all(Array.from({ length: 8 }, () => drainNpcCompletions(run.db, id)));
  assert.equal(passes.reduce((n, pass) => n + pass.processed, 0), 1);
  const applied = await progress(run, id, cycle);
  assert.equal(applied.choices.v2Effects[0].status, 'applied');
  assert.equal(applied.revision, pending.revision + 1);
  assert.equal((await run.db.one('SELECT quest_cache_version FROM accounts WHERE id=$1', [id])).quest_cache_version, generation + 1);
  assert.equal((await run.app.get('quest3').state(id, context)).progress.find(p => p.questId === favour.id).choices.v2Effects[0].status, 'applied');
  assert.equal(await points(run, id), 10); assert.equal(await receiptCount(run, id), 1); assert.equal(run.events.length, 1);
});

test('NX90 terminal refusal is acknowledged, later facts drain, and unrelated story choices survive', async t => {
  const run = await setup(t, { npcs: false }), id = await run.account();
  const option = { optionId: 'nx90.option', effects: [{ kind: 'flag', id: 'nx90.flag' }, { kind: 'rel', npc: 'n08_minh', delta: 10 }], status: 'pending' };
  const cycle = await run.done(id, undefined, { flags: { nx90: true }, v2Effects: [option] });
  assert.equal((await run.claim(id)).status, 200);
  const row = await progress(run, id, cycle);
  row.choices.v2Effects[1].effects[0].delta = 999;
  await run.db.query('UPDATE quest_progress SET choices=$4 WHERE account_id=$1 AND quest_id=$2 AND cycle=$3', [id, favour.id, cycle, JSON.stringify(row.choices)]);
  run.setTime(epoch + 86400000);
  const next = await run.done(id);
  assert.equal((await run.claim(id, 2)).status, 200);
  run.mountNpcs();
  const result = await drainNpcCompletions(run.db, id);
  assert.equal(result.refused, 1); assert.equal(result.applied, 1);
  const refused = await progress(run, id, cycle);
  assert.equal(refused.status, 'claimed');
  assert.deepEqual(refused.choices.flags, { nx90: true });
  assert.deepEqual(refused.choices.v2Effects[0], option);
  assert.equal(refused.choices.v2Effects[1].status, 'refused');
  assert.equal((await progress(run, id, next)).choices.v2Effects[0].status, 'applied');
  const receipt = await run.db.one('SELECT completion_key,result FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2', [id, factRequestId(id, 'quest3', completionId(cycle))]);
  assert.equal(receipt.completion_key, null); assert.equal(receipt.result.ok, false);
  assert.equal(await points(run, id), 10); assert.equal(run.events.length, 1);
  assert.equal((await drainNpcCompletions(run.db, id)).processed, 0);
});
