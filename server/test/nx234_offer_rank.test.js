import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime} from '../../js/shared/v2/clock.js';
import {shiftWindowOpen} from '../../js/shared/v2/jobs/rank.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {dummyPlugin} from '../../tests/v2/fixtures/dummy_plugin.mjs';

const tables = loadTables(), jobId = dummyPlugin.id;
const atHour = hour => Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 * hour / 24);
let db;
before(async () => {
  db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  await migrate(db);
});
after(async () => db?.close());

async function fixture({database = db, rules = tables, plugins = [dummyPlugin], flags = {}, policy = {}} = {}) {
  const account = (await database.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  let at = atHour(10);
  const ctx = {canPlay: true, dailyLimitReached: false, age: '18+', accountCreatedAt: at - 96 * 3600000, jobIdleMs: 0};
  const statements = [], offerInputs = [], acceptInputs = [];
  const tracedDb = {...database, tx: work => database.tx(q => {
    const traced = {...q};
    for (const method of ['query', 'one', 'exec']) if (typeof q[method] === 'function') {
      traced[method] = (sql, args) => { statements.push({sql, args}); return q[method](sql, args); };
    }
    return work(traced);
  })};
  const policies = Object.fromEntries(plugins.map(plugin => [plugin.id, {
    offerContext: async (q, input) => {
      assert.ok(await q.one('SELECT id FROM accounts WHERE id=$1', [input.account]));
      assert.ok(Object.isFrozen(input));
      offerInputs.push(input);
      return policy.offerContext ? policy.offerContext(q, input) : {};
    },
    accept: async (q, input) => {
      acceptInputs.push(input);
      if (policy.accept) await policy.accept(q, input);
    },
  }]));
  const options = {db: tracedDb, tables: rules, plugins, flags, policies, now: () => at,
    authority: {context: () => ctx, sessionOf: () => ({channel: 1, entity: {x: 0, z: 0}})}};
  const jobs = createJobs4(options);
  const offer = async (id = jobId, engine = jobs) => (await engine.offers(account, ctx)).find(o => o.jobId === id);
  return {account, ctx, jobs, offer, options, database, statements, offerInputs, acceptInputs,
    now: () => at, setAt: value => { at = value; }};
}
const taskRow = (f, taskId) => f.database.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2', [f.account, taskId]);
const taskRows = f => f.database.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1 ORDER BY task_id', [f.account]).then(r => r.rows);
const liveRows = f => f.database.query("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status IN ('offered','accepted') ORDER BY task_id", [f.account]).then(r => r.rows);
async function setXp(f, xp, id = jobId) {
  assert.ok(await f.database.one('UPDATE v2_job_xp SET xp=$3 WHERE account_id=$1 AND job_id=$2 RETURNING xp', [f.account, id, xp]));
}
async function seedXp(f, xp, id = jobId) {
  await f.database.query('INSERT INTO v2_job_xp(account_id,job_id,xp) VALUES($1,$2,$3)', [f.account, id, xp]);
}
async function economy(f) {
  return {
    xp: (await f.database.query('SELECT * FROM v2_job_xp WHERE account_id=$1 ORDER BY job_id', [f.account])).rows,
    legacy: (await f.database.query('SELECT * FROM job_levels WHERE account_id=$1 ORDER BY job_id', [f.account])).rows,
    ledger: (await f.database.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id', [f.account])).rows,
  };
}
async function assertNoEconomyWrites(f, expected, start) {
  assert.deepEqual(await economy(f), expected, 'listing cannot alter ledger, persisted XP or legacy XP');
  const writes = f.statements.slice(start).map(s => s.sql).filter(sql => /^\s*(?:INSERT|UPDATE|DELETE)/i.test(sql));
  for (const sql of writes) {
    assert.doesNotMatch(sql, /wallet_ledger|job_levels/);
    if (/\bv2_job_xp\b/.test(sql)) {
      assert.match(sql, /^\s*INSERT INTO v2_job_xp/);
      assert.match(sql, /ON CONFLICT\(account_id,job_id\) DO NOTHING/);
    }
  }
}
async function assertDto(f, offer, rank) {
  assert.equal(offer.available, true);
  assert.equal(offer.rank, rank);
  assert.equal(offer.task.rank, rank);
  const stored = await taskRow(f, offer.taskId);
  assert.equal(stored.rank, rank);
  assert.deepEqual(stored.task, offer.task);
  assert.equal(Number(stored.seed), offer.seed);
  return stored;
}
async function assertRetired(f, prior) {
  assert.deepEqual(await taskRow(f, prior.task_id), {...prior, status: 'expired', revision: Number(prior.revision) + 1});
}

test('NX234 persisted XP promotion refreshes the real engine offer, then polls and acceptance stay idempotent', async () => {
  const f = await fixture(), first = await f.offer(), prior = await assertDto(f, first, 'hoc_viec');
  assert.equal(gameTime(f.now()).hour, 10);
  for (const rank of ['hoc_viec', 'tho']) assert.equal(shiftWindowOpen(tables, {jobId, rank, gameHour: 10}), true);
  await setXp(f, 800); // Only this job's persisted v2 XP changes; the clock and context stay fixed.
  const expected = await economy(f), start = f.statements.length;
  const next = await f.offer();
  assert.notEqual(next.taskId, first.taskId, 'promotion must replace the apprentice task ID');
  await assertDto(f, next, 'tho');
  assert.equal(next.level, 4);
  assert.equal(next.xp, 800);
  assert.deepEqual(Object.keys(next).sort(), Object.keys(first).sort(), 'offer DTO keys stay compatible');
  await assertRetired(f, prior);
  for (let i = 0; i < 3; i++) assert.deepEqual(await f.offer(), next);
  assert.equal((await taskRows(f)).length, 2);
  assert.deepEqual(f.offerInputs.map(input => input.rank), ['hoc_viec', 'tho']);
  assert.deepEqual(f.acceptInputs, []);
  await assertNoEconomyWrites(f, expected, start);
  await assert.rejects(f.jobs.accept(f.account, {taskId: first.taskId, reqId: 1}, f.ctx), {message: 'not_eligible', status: 403});
  assert.deepEqual(f.acceptInputs, []);
  const body = {taskId: next.taskId, reqId: 2}, accepted = await f.jobs.accept(f.account, body, f.ctx);
  assert.deepEqual(await f.jobs.accept(f.account, body, f.ctx), accepted);
  assert.equal(f.acceptInputs.length, 1);
  assert.equal(f.acceptInputs[0].rank, 'tho');
  assert.deepEqual(f.acceptInputs[0].task, next.task);
});

test('NX234 venue gain and loss at level 10 each replace only the unaccepted rank', async () => {
  const f = await fixture();
  await seedXp(f, 10500);
  const first = await f.offer();
  await assertDto(f, first, 'tho_ca');
  const expected = await economy(f), start = f.statements.length;
  f.ctx.venues = [jobId];
  const owned = await f.offer();
  assert.notEqual(owned.taskId, first.taskId);
  await assertDto(f, owned, 'chu');
  assert.equal(owned.level, 10);
  f.ctx.venues = [];
  const lost = await f.offer();
  assert.notEqual(lost.taskId, owned.taskId);
  await assertDto(f, lost, 'tho_ca');
  assert.equal(lost.level, 10);
  assert.deepEqual((await taskRows(f)).map(r => [r.task_id, r.status]).sort(),
    [[first.taskId, 'expired'], [owned.taskId, 'expired'], [lost.taskId, 'offered']].sort());
  assert.deepEqual(f.offerInputs.map(input => input.rank), ['tho_ca', 'chu', 'tho_ca']);
  assert.deepEqual(await f.offer(), lost);
  await assertNoEconomyWrites(f, expected, start);
});

test('NX234 venue loss retires a stale offer even when the current rank window is closed', async () => {
  // An injected schedule exercises the same allowedNow rule with an owner-only window.
  const rules = structuredClone(tables);
  rules.jobs.rows.find(row => row.id === jobId).shiftWindows = [
    {start: 6, end: 9, minRank: 'hoc_viec'}, {start: 9, end: 18, minRank: 'chu'},
  ];
  const f = await fixture({rules});
  await seedXp(f, 10500);
  f.ctx.venues = [jobId];
  const first = await f.offer(), prior = await assertDto(f, first, 'chu');
  const expected = await economy(f), start = f.statements.length;
  f.ctx.venues = [];
  const closed = await f.offer();
  assert.equal(closed.available, false);
  assert.equal(closed.reason, 'shift_closed');
  assert.equal(closed.rank, 'tho_ca');
  assert.equal(closed.taskId, undefined);
  await assertRetired(f, prior);
  assert.deepEqual(await f.offer(), closed);
  assert.equal((await taskRows(f)).length, 1);
  assert.equal(f.offerInputs.length, 1);
  await assert.rejects(f.jobs.accept(f.account, {taskId: first.taskId, reqId: 1}, f.ctx), /not_eligible/);
  f.setAt(atHour(8) + GAME_DAY_S * 1000);
  const open = await f.offer();
  assert.notEqual(open.taskId, first.taskId);
  await assertDto(f, open, 'tho_ca');
  assert.equal(f.offerInputs.length, 2);
  await assertNoEconomyWrites(f, expected, start);
});

test('NX234 accepted tasks retain their booked rank, seed, revision and accept replay after promotion', async () => {
  const f = await fixture(), first = await f.offer(), body = {taskId: first.taskId, reqId: 1};
  const accepted = await f.jobs.accept(f.account, body, f.ctx), prior = await taskRow(f, first.taskId);
  await setXp(f, 10500);
  f.ctx.venues = [jobId];
  const expected = await economy(f), start = f.statements.length;
  const booked = await f.offer();
  assert.equal(booked.taskId, first.taskId);
  assert.equal(booked.status, 'accepted');
  await assertDto(f, booked, 'hoc_viec');
  assert.equal(booked.level, 10);
  assert.deepEqual(await taskRow(f, first.taskId), prior);
  assert.deepEqual(await f.jobs.accept(f.account, body, f.ctx), accepted);
  const withoutPlugin = createJobs4({...f.options, plugins: [], policies: {}});
  assert.equal((await f.offer(jobId, withoutPlugin)).taskId, first.taskId);
  assert.equal(f.offerInputs.length, 1);
  assert.equal(f.acceptInputs.length, 1);
  await assertNoEconomyWrites(f, expected, start);
});

test('NX234 accepted owner terms survive venue loss into a closed current window', async () => {
  const rules = structuredClone(tables);
  rules.jobs.rows.find(row => row.id === jobId).shiftWindows = [{start: 0, end: 24, minRank: 'chu'}];
  const f = await fixture({rules});
  await seedXp(f, 10500);
  f.ctx.venues = [jobId];
  const first = await f.offer();
  await f.jobs.accept(f.account, {taskId: first.taskId, reqId: 1}, f.ctx);
  const prior = await taskRow(f, first.taskId);
  f.ctx.venues = [];
  const booked = await f.offer();
  assert.equal(booked.taskId, first.taskId);
  assert.equal(booked.status, 'accepted');
  await assertDto(f, booked, 'chu');
  assert.deepEqual(await taskRow(f, first.taskId), prior);
});

test('NX234 real group reservations, offered or accepted, keep their rows and group membership after rank changes', async () => {
  for (const status of ['offered', 'accepted']) {
    const f = await fixture();
    const party = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [f.account])).id;
    await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [f.account, party]);
    const group = await f.jobs.group.create(f.account, {jobId, role: 'cook', reqId: 1}, f.ctx);
    const started = await f.jobs.group.start(f.account, {groupId: group.groupId, reqId: 2}, f.ctx);
    const taskId = started.tasks[0].taskId;
    if (status === 'offered') await db.query("UPDATE v2_jobs4_task SET status='offered' WHERE task_id=$1", [taskId]);
    const prior = await taskRow(f, taskId);
    const groupBefore = await db.one('SELECT * FROM v2_jobs4_group WHERE id=$1', [group.groupId]);
    const membersBefore = (await db.query('SELECT * FROM v2_jobs4_group_member WHERE group_id=$1', [group.groupId])).rows;
    await setXp(f, 800);
    const current = await f.offer();
    assert.equal(current.taskId, taskId);
    assert.equal(current.status, status);
    assert.equal(current.groupId, group.groupId);
    await assertDto(f, current, 'hoc_viec');
    assert.deepEqual(await taskRow(f, taskId), prior);
    assert.deepEqual(await db.one('SELECT * FROM v2_jobs4_group WHERE id=$1', [group.groupId]), groupBefore);
    assert.deepEqual((await db.query('SELECT * FROM v2_jobs4_group_member WHERE group_id=$1', [group.groupId])).rows, membersBefore);
    assert.equal((await taskRows(f)).length, 1);
    assert.equal(f.offerInputs.length, 1);
    assert.equal(f.acceptInputs.length, 1);
  }
});

test('NX234 replacing one job leaves another job and another account byte-for-byte unchanged', async () => {
  const extra = {...dummyPlugin, id: 'tra_da'}, f = await fixture({plugins: [dummyPlugin, extra]}), other = await fixture();
  const first = await f.offer();
  await other.offer();
  const otherJob = (await taskRows(f)).find(r => r.job_id === extra.id), otherRows = await taskRows(other), otherEconomy = await economy(other);
  await setXp(f, 800);
  const expected = await economy(f), start = f.statements.length;
  assert.notEqual((await f.offer()).taskId, first.taskId);
  assert.deepEqual(await taskRow(f, otherJob.task_id), otherJob);
  assert.deepEqual(await taskRows(other), otherRows);
  assert.deepEqual(await economy(other), otherEconomy);
  assert.deepEqual(f.offerInputs.map(input => input.jobId).sort(), [jobId, jobId, extra.id].sort());
  await assertNoEconomyWrites(f, expected, start);
});

test('NX234 two concurrent list callers issue one replacement and reuse its seed under the account lock', async () => {
  const f = await fixture(), first = await f.offer(), prior = await taskRow(f, first.taskId);
  await setXp(f, 800);
  const expected = await economy(f), start = f.statements.length, otherEngine = createJobs4(f.options);
  const [a, b] = await Promise.all([f.offer(), f.offer(jobId, otherEngine)]);
  assert.notEqual(a.taskId, first.taskId);
  assert.deepEqual(a, b);
  await assertDto(f, a, 'tho');
  await assertRetired(f, prior);
  const live = await liveRows(f);
  assert.equal(live.length, 1);
  assert.equal(live[0].task_id, a.taskId);
  assert.equal(live[0].status, 'offered');
  assert.equal((await taskRows(f)).length, 2);
  assert.deepEqual(await f.offer(), a);
  assert.equal(f.offerInputs.length, 2);
  await assertNoEconomyWrites(f, expected, start);
});

test('NX234 stale offers retire before plugin and sea eligibility refusals, then recover through normal issuance', async () => {
  for (const mode of ['plugin', 'sea']) {
    const id = mode === 'sea' ? 'ngu_dan_bien' : jobId;
    const f = await fixture({plugins: [{...dummyPlugin, id}], flags: {seaOpen: true}}), first = await f.offer(id), prior = await taskRow(f, first.taskId);
    await setXp(f, 800, id);
    const blocked = createJobs4({...f.options, ...(mode === 'plugin' ? {plugins: [], policies: {}} : {flags: {seaOpen: false}})});
    const locked = await f.offer(id, blocked);
    assert.equal(locked.available, false);
    assert.equal(locked.reason, mode === 'plugin' ? 'plugin_unavailable' : 'sea_closed');
    await assertRetired(f, prior);
    assert.deepEqual(await f.offer(id, blocked), locked);
    assert.equal((await taskRows(f)).length, 1);
    assert.equal(f.offerInputs.length, 1);
    const recovered = await f.offer(id);
    assert.notEqual(recovered.taskId, first.taskId);
    await assertDto(f, recovered, 'tho');
    assert.equal(f.offerInputs.length, 2);
  }
});

test('NX234 replacement still honors offerContext and plugin refusals without persisting a rejected task', async () => {
  for (const mode of ['policy', 'plugin']) {
    let blocked = false;
    const plugin = {...dummyPlugin, makeTask: (seed, rank, ctx) => blocked && mode === 'plugin'
      ? {ok: false, code: 'vehicle_required'} : dummyPlugin.makeTask(seed, rank, ctx)};
    const f = await fixture({plugins: [plugin], policy: {offerContext: () => {
      if (blocked && mode === 'policy') throw Object.assign(new Error('vehicle_required'), {status: 409});
      return {};
    }}});
    const first = await f.offer(), prior = await taskRow(f, first.taskId);
    await setXp(f, 800);
    const expected = await economy(f), start = f.statements.length;
    blocked = true;
    const locked = await f.offer();
    assert.equal(locked.available, false);
    assert.equal(locked.reason, 'vehicle_required');
    await assertRetired(f, prior);
    assert.equal((await taskRows(f)).length, 1);
    assert.equal(f.offerInputs.length, 2);
    assert.deepEqual(f.acceptInputs, []);
    blocked = false;
    const recovered = await f.offer();
    await assertDto(f, recovered, 'tho');
    assert.notEqual(recovered.taskId, first.taskId);
    assert.deepEqual(await f.offer(), recovered);
    assert.equal(f.offerInputs.length, 3);
    await assertNoEconomyWrites(f, expected, start);
  }
});

async function withHistoricalRows(work) {
  const database = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  try {
    await migrate(database);
    // Current migrations prevent duplicates. A private DB models pre-existing historical rows.
    await database.exec('DROP INDEX v2_jobs4_task_live');
    await work(database);
  } finally { await database.close(); }
}
const historicalId = n => 'j4:00000000-0000-4000-8000-' + String(n).padStart(12, '0');
async function historicalTask(f, {n, rank, status = 'offered', revision = 0, groupId = null}) {
  const seed = 17, task = dummyPlugin.makeTask(seed, rank);
  return f.database.one(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,revision,group_id,role,accepted_at,expires_at,min_duration_s)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,240) RETURNING *`,
  [f.account, historicalId(n), jobId, rank, String(seed), JSON.stringify(task), status, revision, groupId,
    groupId ? 'cook' : null, status === 'accepted' ? new Date(f.now()) : null, new Date(f.now() + 600000)]);
}

test('NX234 historical offers choose the same current-rank task regardless of insertion order and retire all redundant solo rows', async () => {
  await withHistoricalRows(async database => {
    for (const order of [[1, 3, 2], [2, 3, 1]]) {
      const f = await fixture({database});
      await seedXp(f, 800);
      const prior = new Map();
      for (const n of order) prior.set(n, await historicalTask(f, {n, rank: n === 1 ? 'hoc_viec' : 'tho', revision: n}));
      const current = await f.offer();
      assert.equal(current.taskId, historicalId(2));
      await assertDto(f, current, 'tho');
      assert.deepEqual(await taskRow(f, current.taskId), prior.get(2));
      await assertRetired(f, prior.get(1));
      await assertRetired(f, prior.get(3));
      const rows = await taskRows(f);
      assert.deepEqual(await f.offer(), current);
      assert.deepEqual(await taskRows(f), rows);
      assert.equal((await liveRows(f)).length, 1);
      assert.equal(f.offerInputs.length, 0, 'a matching stored task needs no issuance hook');
    }
  });
});

test('NX234 historical accepted row takes precedence over matching and stale offered rows in either insertion order', async () => {
  await withHistoricalRows(async database => {
    for (const order of [[1, 2, 3], [3, 2, 1]]) {
      const f = await fixture({database});
      await seedXp(f, 800);
      const prior = new Map();
      for (const n of order) prior.set(n, await historicalTask(f, {n, rank: n === 2 ? 'tho' : 'hoc_viec', status: n === 3 ? 'accepted' : 'offered', revision: n}));
      const booked = await f.offer();
      assert.equal(booked.taskId, historicalId(3));
      assert.equal(booked.status, 'accepted');
      await assertDto(f, booked, 'hoc_viec');
      assert.deepEqual(await taskRow(f, booked.taskId), prior.get(3));
      await assertRetired(f, prior.get(1));
      await assertRetired(f, prior.get(2));
      assert.deepEqual(await f.offer(), booked);
      assert.equal((await liveRows(f)).length, 1);
      assert.equal(f.offerInputs.length, 0);
    }
  });
});

test('NX234 a historical offered group reservation is preserved ahead of redundant solo offers', async () => {
  await withHistoricalRows(async database => {
    const f = await fixture({database});
    await seedXp(f, 800);
    const solo = await historicalTask(f, {n: 1, rank: 'tho'});
    const group = await database.one(`INSERT INTO v2_jobs4_group(leader_id,job_id,party_id,roles,seed,expires_at)
      VALUES($1,$2,gen_random_uuid(),'[]','17',$3) RETURNING *`, [f.account, jobId, new Date(f.now() + 600000)]);
    const reservation = await historicalTask(f, {n: 2, rank: 'hoc_viec', groupId: group.id});
    const current = await f.offer();
    assert.equal(current.taskId, reservation.task_id);
    assert.equal(current.groupId, group.id);
    assert.deepEqual(await taskRow(f, reservation.task_id), reservation);
    await assertRetired(f, solo);
    assert.deepEqual(await database.one('SELECT * FROM v2_jobs4_group WHERE id=$1', [group.id]), group);
    assert.equal(f.offerInputs.length, 0);
  });
});
