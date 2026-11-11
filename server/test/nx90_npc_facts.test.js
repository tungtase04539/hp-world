import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createNpcRel } from '../src/game/npc_rel.js';
import { createNpcCompletions, drainNpcCompletions, factRequestId, NPC_FACTS_VERSION } from '../src/game/v2/npc_completions.js';
import { content } from '../../tests/v2/fixtures/nx74/nx74_content.mjs';

const giver = 'npc.n21_chi_yen';
const epoch = Date.UTC(2026, 10, 11, 3);
const plugin = source => `
export const source = ${JSON.stringify(source)};
export async function list(q, accountId, ctx) { return ctx.list(q, accountId, source, ctx); }
export async function resolve(q, accountId, id, ctx) { return ctx.resolve(q, accountId, id, source, ctx); }
`;
const acknowledge = 'export async function acknowledge(q, accountId, id, ctx, result) { return ctx.acknowledge(q, accountId, id, source, ctx, result); }';

async function fixtures(t, files) {
  const dir = await mkdtemp(path.join(tmpdir(), 'nx90-facts-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'package.json'), '{"type":"module"}\n');
  for (const [name, source] of Object.entries(files)) await writeFile(path.join(dir, name), source);
  return dir;
}

async function realRun(t, files, context = {}) {
  const factsDir = await fixtures(t, files);
  const raw = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  let facade, rel, depth = 0, contentLoads = 0;
  t.after(async () => { await facade?.stop(); rel?.stop(); await raw.close(); });
  await migrate(raw);
  const db = { ...raw, tx: fn => raw.tx(async q => {
    depth++;
    try { return await fn(q); } finally { depth--; }
  }) };
  const loaded = content(), events = [], warnings = [], now = () => epoch;
  facade = createNpcCompletions({ db, factsDir, now, context,
    content: () => { contentLoads++; return loaded; },
    getNpcRel: () => { assert.equal(depth, 0, 'raw completion must run outside the list/ack transaction'); return rel; },
    log: { warn: (...args) => warnings.push(args) } });
  rel = createNpcRel({ db, ...loaded, now, completions: facade,
    bus: { emit(kind, event) { assert.equal(depth, 0, 'gain follows commit'); events.push({ kind, ...event }); } } });
  return { db, facade, rel, events, warnings, loaded, now,
    depth: () => depth, contentLoads: () => contentLoads,
    account: async () => (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id };
}

test('NX90 JS request IDs equal the SQL md5 UUID without bit rewriting, including uppercase account UUIDs', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  assert.equal(NPC_FACTS_VERSION, 'npc-facts/1');
  const account = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
  const ids = new Set();
  for (const source of ['quest3', 'fixture_2']) for (const id of ['v2vp.vp_k3_01:2026-11-11:pay', 'A_1.Z:pay-2', 'x'.repeat(160)]) {
    const expected = (await db.one(`SELECT md5('npc-facts/1:'||account_id::text||':'||source||':'||id)::uuid AS request_id
      FROM (VALUES ($1::uuid,$2::text,$3::text)) AS facts(account_id,source,id)`, [account.toUpperCase(), source, id])).request_id;
    assert.equal(factRequestId(account, source, id), expected);
    assert.equal(factRequestId(account.toUpperCase(), source, id), expected);
    ids.add(expected);
  }
  assert.equal(ids.size, 6);
  assert.notEqual(factRequestId(account, 'quest3', 'one'), factRequestId('bbcdefab-cdef-4abc-8def-abcdefabcdef', 'quest3', 'one'));
});

test('NX90 factsDir discovers two sources in filename order and supplies immutable authoritative context once', async t => {
  const order = [], pending = new Set(['second', 'first']);
  let run;
  const check = (q, accountId, ctx) => {
    assert.notEqual(q, run.db); assert.equal(run.depth(), 1);
    assert.equal(accountId, id); assert.ok(Object.isFrozen(ctx));
    assert.equal(ctx.records, run.loaded.records); assert.equal(ctx.anchors, run.loaded.anchors);
    assert.equal(ctx.paths, run.loaded.paths); assert.equal(ctx.now, run.now);
    assert.equal(ctx.limit, 128); assert.equal(ctx.trustedExtra, 'fixture');
  };
  run = await realRun(t, { 'z_first.js': plugin('first') + acknowledge, 'a_second.js': plugin('second') + acknowledge,
    'ignored.txt': 'this is not a JS module' }, {
    records: [], anchors: null, paths: null, now: () => 0, limit: 9999, trustedExtra: 'fixture',
    async list(q, accountId, source, ctx) { check(q, accountId, ctx); order.push('list:' + source); return pending.has(source) ? ['one'] : []; },
    async resolve(q, accountId, id, source, ctx) { check(q, accountId, ctx); order.push('resolve:' + source); return { kind: 'favour', npcId: giver, completionId: id }; },
    async acknowledge(q, accountId, id, source, ctx, result) {
      check(q, accountId, ctx); assert.deepEqual(result, { ok: true });
      assert.equal(run.events.length, source === 'second' ? 1 : 2, 'acknowledgement follows the committed gain');
      order.push('ack:' + source); pending.delete(source);
    }
  });
  const id = await run.account();
  assert.equal(run.contentLoads(), 0);
  const result = await drainNpcCompletions(run.db, id.toUpperCase());
  assert.deepEqual(result.sources.map(row => row.source), ['second', 'first']);
  assert.equal(result.processed, 2); assert.equal(result.applied, 2); assert.equal(result.failed, 0);
  assert.deepEqual(order, ['list:second', 'resolve:second', 'ack:second', 'list:first', 'resolve:first', 'ack:first']);
  assert.equal((await run.rel.state(id)).state.npcs[giver].points, 20);
  assert.equal((await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts')).n, 2);
  assert.equal((await run.facade.drain(id)).processed, 0);
  assert.equal(run.contentLoads(), 1); assert.deepEqual(run.warnings, []);
});

const exportsOf = overrides => Object.values({ source: "export const source = 'fixture';",
  list: 'export async function list() { return []; }', resolve: 'export async function resolve() { return null; }', ...overrides }).filter(Boolean).join('\n');

test('NX90 missing, invalid, synchronous and duplicate source exports reject before DB work', async t => {
  const invalid = [
    ['missing source', { source: null }], ['non-string source', { source: 'export const source = 12;' }],
    ['invalid source token', { source: "export const source = 'Bad-source';" }],
    ['overlong source', { source: `export const source = '${'a'.repeat(42)}';` }],
    ['missing list', { list: null }], ['non-function list', { list: 'export const list = []; ' }],
    ['synchronous list returning a Promise', { list: 'export function list() { return Promise.resolve([]); }' }],
    ['missing resolve', { resolve: null }], ['synchronous resolve', { resolve: 'export function resolve() { return null; }' }],
    ['non-function acknowledge', { acknowledge: 'export const acknowledge = true;' }],
    ['synchronous acknowledge', { acknowledge: 'export function acknowledge() {}' }]
  ];
  for (const [name, exports] of invalid) await t.test(name, async t => {
    const facade = createNpcCompletions({ db: { tx() { assert.fail('invalid module must not query'); } },
      getNpcRel() { assert.fail('invalid module must not call the raw service'); },
      content: { records: [], anchors: {}, paths: {} }, factsDir: await fixtures(t, { 'bad.js': exportsOf(exports) }) });
    t.after(() => facade.stop());
    const id = randomUUID();
    await assert.rejects(facade.resolve({}, id, { source: 'fixture', completionId: 'one' }), { name: 'TypeError', message: 'npc_facts_invalid_source' });
    await assert.rejects(facade.drain(id), /npc_facts_invalid_source/);
  });
  await t.test('duplicate source', async t => {
    const facade = createNpcCompletions({ db: { tx() { assert.fail('duplicate must not query'); } },
      getNpcRel() { assert.fail('duplicate must not call the raw service'); }, content: { records: [], anchors: {}, paths: {} },
      factsDir: await fixtures(t, { 'a.js': exportsOf({}), 'b.js': exportsOf({}) }) });
    t.after(() => facade.stop());
    await assert.rejects(facade.resolve({}, randomUUID(), { source: 'fixture', completionId: 'one' }), { name: 'TypeError', message: 'npc_facts_duplicate_source' });
    await assert.rejects(facade.drain(randomUUID()), /npc_facts_duplicate_source/);
  });
});

test('NX90 malformed facts reject directly and roll back without poisoning a later valid completion', async t => {
  let fact;
  const run = await realRun(t, { 'fixture.js': plugin('fixture') }, { resolve: async () => fact });
  const id = await run.account(), intent = { source: 'fixture', completionId: 'one' };
  const valid = { kind: 'favour', npcId: giver, completionId: intent.completionId };
  const request = { ...intent, requestId: factRequestId(id, intent.source, intent.completionId) };
  const malformed = [undefined, false, [], {}, { ...valid, delta: 100 }, { ...valid, kind: 'talk' },
    { ...valid, completionId: 'other' }, { ...valid, npcId: 'n21_chi_yen' }, { ...valid, npcId: 'npc.n99_missing' },
    { kind: 'favour', npcId: giver }, { npcId: giver, completionId: 'one' }, { kind: 'favour', completionId: 'one' }];
  for (fact of malformed) {
    await assert.rejects(run.facade.resolve({}, id, intent), { name: 'TypeError', message: 'npc_facts_invalid_fact' });
    await assert.rejects(run.rel.trustedCompletion(id, request), /npc_facts_invalid_fact/);
    assert.equal((await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts')).n, 0);
    assert.equal((await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel')).n, 0);
    assert.equal(run.events.length, 0);
  }
  fact = null;
  assert.equal(await run.facade.resolve({}, id, intent), null, 'null is the permanent-ineligibility sentinel');
  assert.equal(await run.facade.resolve({}, id, { ...intent, source: 'absent' }), null);
  for (const kind of ['favour', 'event', 'buy']) {
    fact = { ...valid, kind };
    const resolved = await run.facade.resolve({}, id, intent);
    assert.deepEqual(resolved, fact); assert.ok(Object.isFrozen(resolved)); assert.notEqual(resolved, fact);
  }
  fact = valid;
  assert.equal((await run.rel.trustedCompletion(id, request)).gained, 10);
  assert.equal((await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts')).n, 1);
  assert.equal(run.events.length, 1);
});

const immutableSource = `
export const source = 'immutable';
export async function list(q, accountId, ctx) {
  const rows = (await q.query(
    "SELECT f.id FROM nx90_facts f WHERE f.account_id=$1 AND NOT EXISTS (" +
    "SELECT 1 FROM v2_npc_rel_receipts r WHERE r.account_id=f.account_id AND (" +
    "r.completion_key='immutable:'||f.id OR " +
    "r.request_id=md5('npc-facts/1:'||f.account_id::text||':immutable:'||f.id)::uuid)) " +
    "ORDER BY f.id LIMIT $2", [accountId,ctx.limit])).rows;
  const ids = rows.map(row => row.id); ctx.pages.push(ids); return ids;
}
export async function resolve(q, accountId, id) {
  const row = await q.one('SELECT eligible FROM nx90_facts WHERE account_id=$1 AND id=$2', [accountId,id]);
  return row?.eligible ? {kind:'favour',npcId:'npc.n21_chi_yen',completionId:id} : null;
}
`;

test('NX90 immutable-source anti-joins advance past 128 refusals and a non-fixed successful receipt across three pages', async t => {
  const pages = [], run = await realRun(t, { 'immutable.js': immutableSource }, { pages });
  const id = await run.account(), other = await run.account();
  await run.db.exec('CREATE TABLE nx90_facts(account_id uuid NOT NULL REFERENCES accounts(id),id text NOT NULL,eligible boolean NOT NULL,PRIMARY KEY(account_id,id))');
  await run.db.query("INSERT INTO nx90_facts SELECT $1::uuid,'f'||lpad(i::text,3,'0'),i>=128 FROM generate_series(0,259) i", [id]);
  await run.db.query("INSERT INTO nx90_facts VALUES($1,'f000',true)", [other]);
  // The owner's first page must not be hidden by another account's receipt.
  assert.equal((await run.rel.trustedCompletion(other, { source: 'immutable', completionId: 'f000', requestId: factRequestId(other, 'immutable', 'f000') })).gained, 10);
  // This successful receipt has no fixed request ID: only the completion-key anti-join excludes it.
  assert.equal((await run.rel.trustedCompletion(id, { source: 'immutable', completionId: 'f128', requestId: randomUUID() })).gained, 10);
  const passes = [];
  for (let i = 0; i < 4; i++) passes.push(await drainNpcCompletions(run.db, id.toUpperCase()));
  assert.deepEqual(pages.map(ids => ids.length), [128, 128, 3, 0]);
  assert.deepEqual(pages[0], Array.from({ length: 128 }, (_, i) => 'f' + String(i).padStart(3, '0')));
  assert.deepEqual(pages[1], Array.from({ length: 128 }, (_, i) => 'f' + String(i + 129).padStart(3, '0')));
  assert.deepEqual(pages[2], ['f257', 'f258', 'f259']);
  assert.deepEqual(passes.map(p => [p.processed, p.applied, p.refused, p.failed, p.backlog]),
    [[128, 0, 128, 0, true], [128, 128, 0, 0, true], [3, 3, 0, 0, false], [0, 0, 0, 0, false]]);
  const receipts = (await run.db.query('SELECT request_id,completion_key,result FROM v2_npc_rel_receipts WHERE account_id=$1', [id])).rows;
  assert.equal(receipts.length, 260); assert.equal(receipts.filter(r => r.completion_key === null && r.result.ok === false).length, 128);
  for (const completionId of pages.flat()) assert.ok(receipts.some(r => r.request_id === factRequestId(id, 'immutable', completionId)));
  assert.equal((await run.rel.state(id)).state.npcs[giver].points, 1320);
  assert.equal(run.events.filter(e => e.accountId === id).length, 132);
  assert.equal((await run.db.one('SELECT count(*)::int AS n FROM nx90_facts WHERE account_id=$1', [id])).n, 260, 'source rows remain immutable');
  assert.deepEqual(run.warnings, []);
});

test('NX90 stop waits for the in-flight committed gain and acknowledgement, drops queued drains and unregisters dispatch', { timeout: 60000 }, async t => {
  const entered = Promise.withResolvers(), release = Promise.withResolvers(), phases = [];
  t.after(() => release.resolve());
  const run = await realRun(t, { 'fixture.js': plugin('fixture') + acknowledge }, {
    async list() { phases.push('list'); return ['one', 'two']; },
    async resolve(_q, _accountId, id) { phases.push('resolve:' + id); entered.resolve(); await release.promise; return { kind: 'favour', npcId: giver, completionId: id }; },
    async acknowledge(_q, _accountId, id, _source, _ctx, result) { assert.equal(run.events.length, 1); assert.deepEqual(result, { ok: true }); phases.push('ack:' + id); }
  });
  const id = await run.account(), running = drainNpcCompletions(run.db, id), queued = run.facade.drain(id.toUpperCase());
  await entered.promise;
  const stopping = run.facade.stop();
  assert.equal(run.facade.stop(), stopping);
  let settled = false; stopping.then(() => { settled = true; });
  await nextTurn();
  assert.equal(settled, false, 'stop must await the outstanding transaction and ack');
  assert.equal((await drainNpcCompletions(run.db, id)).processed, 0);
  assert.equal((await run.facade.drain(id)).processed, 0);
  await assert.rejects(run.facade.resolve({}, id, { source: 'fixture', completionId: 'two' }), /npc_facts_stopped/);
  release.resolve();
  const [finished, discarded] = await Promise.all([running, queued, stopping]);
  assert.equal(settled, true); assert.equal(finished.processed, 1); assert.equal(finished.applied, 1);
  assert.equal(finished.backlog, true); assert.equal(discarded.processed, 0);
  assert.deepEqual(phases, ['list', 'resolve:one', 'ack:one']);
  assert.equal((await run.rel.state(id)).state.npcs[giver].points, 10);
  assert.equal((await run.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts')).n, 1);
  assert.equal(run.events.length, 1); assert.deepEqual(run.warnings, []);
});
