import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {ledger} from '../src/game/quest3_store.js';
import {register} from '../src/api/jobs4.js';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {gameTime, V2_CLOCK_EPOCH_MS, GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {dummyPlugin, goodEvents} from '../../tests/v2/fixtures/dummy_plugin.mjs';

const tables = loadTables(), start = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const required = definePlugin({...dummyPlugin, acceptPolicy: 'required'});
const error = (message, status = 409) => Object.assign(new Error(message), {status});
let db;
before(async () => { db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); await migrate(db); });
after(async () => db?.close());
const debit = async (q, input) => {
  try { await ledger(q, input.account, 'g2dtest:' + input.taskId, 'job4_rental', -30000, 'none', 'expense'); }
  catch (e) { if (e.message === 'insufficient_funds') throw error('insufficient_funds'); throw e; }
};
const balanceOf = async id => (await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id]))?.balance ?? 0;
const rentals = async id => (await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'", [id])).rows;
const taskRow = id => db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1', [id]);
async function fixture({balances = [100000], plugin = required, policy} = {}) {
  let at = start;
  const ids = [], contexts = new Map(), sessions = new Map(), inputs = [];
  for (let i = 0; i < balances.length; i++) ids.push((await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id);
  ids.sort(); // Match the engine lock/member order: the short wallet is checked last.
  for (const [index, id] of ids.entries()) {
    const balance = balances[index];
    await db.tx(q => ledger(q, id, 'seed:' + id, 'fixture', balance));
    contexts.set(id, {canPlay: true, dailyLimitReached: false, age: '18+', accountCreatedAt: start - 96 * 3600000, jobIdleMs: 0,
      position: {x: 10, z: 20, y: 8}, vehicle: {kind: 'car'}, weather: {rain: false, extra: 1}, perform() {}});
    sessions.set(id, {channel: 2, entity: {x: 10, z: 20}});
  }
  const accept = async (q, input) => { inputs.push(input); await debit(q, input); };
  const options = {db, tables, plugins: [plugin], policies: {[plugin.id]: policy ?? {accept}}, now: () => at,
    authority: {context: id => contexts.get(id), sessionOf: id => sessions.get(id), deviceIdOf: id => id}, playtime: {usedTodayS: () => 0}};
  const jobs = createJobs4(options), account = ids[0], ctx = contexts.get(account);
  const offer = async (id = account) => (await jobs.offers(id, contexts.get(id))).find(o => o.jobId === plugin.id);
  const party = async () => {
    const id = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [account])).id;
    for (const member of ids) await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [member, id]);
    const group = await jobs.group.create(account, {jobId: plugin.id, role: plugin.roles[0], reqId: 1}, ctx);
    for (let i = 1; i < ids.length; i++) await jobs.group.join(ids[i], {groupId: group.groupId, role: plugin.roles[i], reqId: 2}, contexts.get(ids[i]));
    return group;
  };
  return {ids, account, contexts, ctx, sessions, inputs, jobs, options, offer, party, advance: ms => at += ms, now: () => at};
}
function recordingApp(f) {
  const routes = new Map(), services = new Map([
    ['auth', {verifyAccess: async () => ({sub: f.account})}], ['quest3Authority', {context: id => f.contexts.get(id)}],
    ['social', {sessionOf: id => f.sessions.get(id)}], ['playtime', {usedTodayS: () => 0}],
  ]);
  const app = {db, nowMs: f.now, has: name => services.has(name), get: name => services.get(name), provide: (name, value) => services.set(name, value),
    http: {get: (path, handler) => routes.set(path, handler), post: (path, handler) => routes.set(path, handler)}};
  const post = (path, json) => routes.get(path)({headers: {authorization: 'Bearer fixture'}, json});
  return {app, routes, post};
}

test('G2d construction fails closed for required, unknown and nonfunction policies', () => {
  const options = {db, tables, plugins: [required]};
  assert.throws(() => createJobs4(options), {name: 'TypeError', message: 'jobs4_policy_missing'});
  for (const policies of [null, [], new Date(), {unknown: {}}, {[required.id]: null}, {[required.id]: []}, {[required.id]: {finish() {}}}]) assert.throws(() => createJobs4({...options, policies}), /jobs4_policy_unknown/);
  for (const entry of [{accept: 1}, {accept: undefined}, {offerContext: null, accept() {}}, Object.defineProperty({}, 'accept', {value: 1})]) assert.throws(() => createJobs4({...options, policies: {[required.id]: entry}}), /jobs4_policy_invalid/);
});

test('G2d server snapshots the policy map and honors present nonenumerable hooks', async () => {
  const entry = Object.defineProperty({}, 'accept', {value: debit, configurable: true});
  const f = await fixture({policy: entry}), offer = await f.offer();
  Object.defineProperty(entry, 'accept', {value: () => { throw Error('changed'); }});
  delete f.options.policies[required.id];
  await f.jobs.accept(f.account, {taskId: offer.taskId, reqId: 1}, f.ctx);
  assert.equal(await balanceOf(f.account), 70000); assert.equal((await rentals(f.account)).length, 1);
});

test('G2d accept debits once; same-body replay and eight concurrent accepts stay idempotent', async () => {
  const f = await fixture(), offer = await f.offer(), body = {taskId: offer.taskId, reqId: 1};
  const replies = await Promise.all(Array.from({length: 8}, () => f.jobs.accept(f.account, body, f.ctx)));
  const first = replies[0];
  for (const reply of replies) assert.deepEqual(reply, first);
  assert.equal((await rentals(f.account)).length, 1); assert.equal(await balanceOf(f.account), 70000);
  assert.deepEqual(await f.jobs.accept(f.account, body, f.ctx), first);
  assert.equal(f.inputs.length, 1); assert.equal((await rentals(f.account)).length, 1);
  const input = f.inputs[0], row = await taskRow(offer.taskId);
  assert.deepEqual(Object.keys(input).sort(), ['account','taskId','jobId','rank','role','groupId','reqId','acceptedAt','expiresAt','task','ctx'].sort());
  assert.deepEqual(input, {account: f.account, taskId: offer.taskId, jobId: offer.jobId, rank: offer.rank, role: 'cook', groupId: null, reqId: 1,
    acceptedAt: start, expiresAt: start + 20 * 60000, task: offer.task,
    ctx: {position: {x: 10, z: 20}, vehicle: {kind: 'car'}, weather: {rain: false}}});
  assert.ok(Object.isFrozen(input)); assert.ok(Object.isFrozen(input.task)); assert.ok(Object.isFrozen(input.ctx.vehicle));
  assert.equal(row.status, 'accepted'); assert.equal(new Date(row.expires_at).getTime(), input.expiresAt);
});

test('G2d short wallet returns 409 and debit-then-throw rolls back ledger and accepted state', async () => {
  for (const [balance, policy, message] of [[10000, undefined, 'insufficient_funds'], [100000, {accept: async (q, input) => { await debit(q, input); throw error('abort'); }}, 'abort']]) {
    const f = await fixture({balances: [balance], policy}), offer = await f.offer();
    await assert.rejects(f.jobs.accept(f.account, {taskId: offer.taskId, reqId: 1}, f.ctx), {message, status: 409});
    assert.equal(await balanceOf(f.account), balance); assert.equal((await rentals(f.account)).length, 0);
    assert.equal((await taskRow(offer.taskId)).status, 'offered');
  }
});

test('G2d group start charges both members atomically; one short member leaves the group open', async () => {
  const plugin = definePlugin({...required, roles: ['cook', 'prep']});
  for (const balances of [[100000, 100000], [100000, 10000]]) {
    const f = await fixture({balances, plugin}), group = await f.party();
    const startGroup = () => f.jobs.group.start(f.account, {groupId: group.groupId, reqId: 3}, f.ctx);
    if (balances[1] < 30000) {
      await assert.rejects(startGroup(), {message: 'insufficient_funds', status: 409});
      assert.deepEqual(f.inputs.map(input => input.account), f.ids, 'the first debit precedes the short second member');
      assert.equal((await db.one('SELECT status FROM v2_jobs4_group WHERE id=$1', [group.groupId])).status, 'open');
      assert.equal((await db.one("SELECT count(*)::int n FROM v2_jobs4_task WHERE group_id=$1 AND status='accepted'", [group.groupId])).n, 0);
      for (let i = 0; i < f.ids.length; i++) { assert.equal(await balanceOf(f.ids[i]), balances[i]); assert.equal((await rentals(f.ids[i])).length, 0); }
    } else {
      const result = await startGroup(); assert.equal(result.tasks.length, 2);
      await startGroup(); assert.equal(f.inputs.length, 2);
      for (const [i, id] of f.ids.entries()) {
        assert.equal(await balanceOf(id), 70000); assert.equal((await rentals(id)).length, 1);
        const input = f.inputs.find(item => item.account === id);
        assert.equal(input.groupId, group.groupId); assert.equal(input.role, plugin.roles[i]); assert.equal(input.reqId, 3);
        assert.equal(input.expiresAt, start + 20 * 60000); assert.equal((await taskRow(input.taskId)).status, 'accepted');
      }
    }
  }
});

test('G2d offerContext reads q, merges vehicle facts, protects reserved fields and maps refusals', async () => {
  const seen = [], hookInputs = [];
  const plugin = definePlugin({...required, roles: ['cook', 'prep'], makeTask(seed, rank, ctx) { seen.push(ctx); return dummyPlugin.makeTask(seed, rank, ctx); }});
  const f = await fixture({plugin, policy: {accept: debit, offerContext: async (q, input) => {
    assert.ok(await q.one('SELECT id FROM accounts WHERE id=$1', [input.account])); hookInputs.push(input);
    return {vehicle: {kind: 'car', owned: true}, gameHour: 99, role: 'fake', groupId: 'fake'};
  }}});
  assert.equal((await f.offer()).available, true);
  const time = gameTime(start);
  assert.deepEqual(seen[0].vehicle, {kind: 'car', owned: true}); assert.equal(seen[0].gameHour, time.hour + time.minute / 60);
  assert.equal(seen[0].role, undefined); assert.equal(seen[0].groupId, undefined);
  assert.deepEqual(Object.keys(hookInputs[0]).sort(), ['account','jobId','rank','role','groupId','at','ctx'].sort());
  assert.equal(hookInputs[0].role, null); assert.equal(hookInputs[0].groupId, null); assert.equal(hookInputs[0].at, start);
  assert.ok(Object.isFrozen(hookInputs[0].ctx.vehicle));
  const group = await f.party(); await f.jobs.group.start(f.account, {groupId: group.groupId, reqId: 3}, f.ctx);
  assert.equal(seen[1].role, 'cook'); assert.equal(seen[1].groupId, group.groupId); assert.equal(seen[1].gameHour, seen[0].gameHour);
  for (const [hook, reason] of [
    [async () => { throw error('vehicle_required'); }, 'vehicle_required'],
    [async () => { throw error('BAD'); }, 'offer_context_unavailable'],
    [async () => [], 'offer_context_invalid'], [async () => null, 'offer_context_invalid'],
    [async () => new Date(), 'offer_context_invalid'], [async () => ({v: 'ế'.repeat(3000)}), 'offer_context_invalid'],
    [async () => ({fn() {}}), 'offer_context_invalid'],
  ]) {
    const g = await fixture({policy: {accept: debit, offerContext: hook}}), offer = await g.offer();
    assert.equal(offer.available, false); assert.equal(offer.reason, reason);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1', [g.account])).n, 0);
  }
  const broken = await fixture({policy: {accept: debit, offerContext: async () => { throw Error('fault'); }}});
  await assert.rejects(broken.offer(), /fault/);
});

test('G2d real HTTP registration captures the policy service even after app.provide replaces jobs4', async () => {
  const f = await fixture(), {app, post} = recordingApp(f);
  await register(app, {enabled: true, tables, plugins: [required], policies: f.options.policies});
  const offer = await f.offer(), body = {taskId: offer.taskId, reqId: 1};
  await post('/v1/jobs4/accept', body); await post('/v1/jobs4/accept', body);
  assert.equal(await balanceOf(f.account), 70000); assert.equal((await rentals(f.account)).length, 1);
  let facadeCalls = 0;
  app.provide('jobs4', {accept() { facadeCalls++; throw Error('facade'); }});
  f.advance(20 * 60000); const other = await f.offer();
  await post('/v1/jobs4/accept', {taskId: other.taskId, reqId: 2});
  assert.equal(await balanceOf(f.account), 40000); assert.equal((await rentals(f.account)).length, 2); assert.equal(facadeCalls, 0);
  await assert.rejects(register(recordingApp(f).app, {enabled: true, tables, plugins: [required]}), /jobs4_policy_missing/);
});

test('G2d real HTTP finish validates trusted position for ordinary and one-member group tasks', async () => {
  const plugin = definePlugin({...required, validate(events, task, ctx) {
    const point = events.at(-1).payload;
    return ctx.position && Math.hypot(ctx.position.x - point.x, ctx.position.z - point.z) <= 30 ? {ok: true} : {ok: false, code: 'too_far'};
  }});
  for (const grouped of [false, true]) for (const [mode, position] of [['near', {x: 40, z: 20}], ['far', {x: 41, z: 20}], ['missing', undefined]]) {
    const f = await fixture({plugin}), {app, post} = recordingApp(f);
    await register(app, {enabled: true, tables, plugins: [plugin], policies: f.options.policies});
    let offer;
    if (grouped) {
      const group = await f.party();
      offer = (await post('/v1/jobs4/group/start', {groupId: group.groupId, reqId: 3})).tasks[0];
    } else { offer = await f.offer(); await post('/v1/jobs4/accept', {taskId: offer.taskId, reqId: 1}); }
    f.advance(240000); f.ctx.position = position;
    const events = goodEvents(offer.task).map(event => ({...event, payload: {x: 10, z: 20}}));
    const result = await post('/v1/jobs4/finish', {taskId: offer.taskId, reqId: 4, events});
    assert.equal(result.valid, mode === 'near'); assert.equal((await taskRow(offer.taskId)).status, 'done');
    assert.equal(result.money, mode === 'near' ? 16250 : 0); assert.equal(result.jobXp, mode === 'near' ? 12 : 0);
    const wages = (await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'", [f.account])).rows;
    assert.equal(wages.length, mode === 'near' ? 1 : 0); assert.equal(await balanceOf(f.account), 70000 + result.money);
    if (mode !== 'near') assert.ok(result.flags.includes('too_far'));
  }
});
