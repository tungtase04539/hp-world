import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {ledger} from '../src/game/quest3_store.js';
import {createServices} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {dailyCap, ledgerLimit, shiftPay} from '../../js/shared/v2/econ.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {seedEarnedToday} from './fixtures/nx10/receipts.mjs';

const tables = loadTables(), at = Date.parse('2026-11-05T16:50:00Z');
const limit = ledgerLimit(tables.economy, 'job_wage'), jobId = 'xe_om';

test('NX10 real services engine reaches capped payout, persisted wage/log and replay', {timeout: 165000}, t => {
  const env = {...process.env};
  // A standalone --test child must not inherit the parent's test-runner context.
  delete env.NODE_TEST_CONTEXT;
  const child = spawnSync(process.execPath, [
    '--import', fileURLToPath(new URL('./fixtures/nx10/observe-clock.mjs', import.meta.url)),
    '--test', '--test-concurrency=1', '--test-reporter=tap',
    fileURLToPath(new URL('./services_v2_engine.test.js', import.meta.url)),
  ], {env, encoding: 'utf8', timeout: 150000, killSignal: 'SIGKILL', maxBuffer: 4 * 1024 * 1024});
  const output = (child.stdout || '') + (child.stderr || '');
  t.diagnostic(output);
  assert.ifError(child.error);
  assert.ok(Number(/^# tests (\d+)$/m.exec(output)?.[1]) > 0, 'child must execute real tests');
  assert.match(output, /^# skipped 0$/m);
  assert.match(output, /^# cancelled 0$/m);
  assert.match(output, /# Subtest: G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage/);
  assert.equal(child.status, 0, 'real services engine must pass through payout/persistence/replay; see child TAP');
  for (const name of [
    'G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage',
    'rental lease spans sellers and VN midnight; allows after 24h',
    'G2cFU jobs4 active seconds share service decay by job, seller and Vietnamese completion day',
    'G11FUFU owner bonus: same-quality NPC +20% eat / +10% ride at q=1 and q=1.25',
  ]) assert.ok(output.split('\n').some(line => /^\s*ok \d+ - /.test(line) && line.includes(name)), name);
  assert.match(output, /^# fail 0$/m);
  const verified = [...output.matchAll(/NX10_CAP_ASSERTIONS (\{[^\n]+\})/g)].map(match => JSON.parse(match[1]));
  assert.deepEqual(verified.map(row => row.ageHours), [24, tables.economy.dailyCaps.firstAgeHours]);
  for (const row of verified) {
    assert.equal(row.wage, row.expected); assert.equal(row.serviceLog, row.expected);
    assert.equal(row.replayWage, row.expected);
    assert.equal(row.ledgerRowsBeforeReplay, row.ledgerRowsAfterReplay);
    assert.equal(row.chunks.reduce((sum, chunk) => sum + chunk.amount, 0), row.cap);
  }
});

async function account(db, createdAt = at - 24 * 3600000) {
  return (await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id", [new Date(createdAt)])).id;
}

async function writeReceipt(db, accountId, key, source, amount, stamp = at, job = 'none', flow = 'grant') {
  return db.tx(async q => {
    const receipt = await ledger(q, accountId, key, source, amount, job, flow);
    await q.query('UPDATE wallet_ledger SET created_at=$3 WHERE account_id=$1 AND idempotency_key=$2', [accountId, key, new Date(stamp)]);
    return receipt;
  });
}

async function snapshot(db) {
  return {
    rows: (await db.query('SELECT * FROM wallet_ledger ORDER BY id')).rows,
    daily: (await db.query('SELECT * FROM economy_daily ORDER BY day,job_id,flow,source')).rows,
  };
}

test('NX10 receipts on the migrated PGlite schema', {timeout: 150000}, async t => {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  await db.exec('CREATE TEMP TABLE nx10_effect(order_id uuid PRIMARY KEY);');

  for (const [name, target, chunks, ageHours] of [
    ['zero', 0, [], 24], ['one', 1, [1], 24],
    ['below', limit - 1, [limit - 1], 24], ['equal', limit, [limit], 24],
    ['above', limit + 1, [limit, 1], 24],
    ['old-cap', dailyCap(tables.economy, 72 * 3600000), [limit, limit, tables.economy.dailyCaps.later - 2 * limit], 72],
  ]) await t.test(`positive integer chunks: ${name}`, async t => {
    const createdAt = at - ageHours * 3600000, id = await account(db, createdAt);
    const prefix = `fixture:nx10:boundary:${name}`, clock = () => at;
    await writeReceipt(db, id, `${prefix}:opening`, 'fixture', 47);
    await writeReceipt(db, id, `${prefix}:expense`, 'fixture', -5, at, 'none', 'expense');
    // Opening keys use a separate namespace so they cannot masquerade as chunks.
    const seedPrefix = `${prefix}:wages`;
    const before = await snapshot(db);
    t.diagnostic('NX10_FIXTURE_CLOCK ' + JSON.stringify({name, now: new Date(at), sellerCreatedAt: new Date(createdAt),
      ageMs: at - createdAt, cap: dailyCap(tables.economy, at - createdAt)}));
    const seeded = await seedEarnedToday(db, {accountId: id, earnedToday: target, tables, clock, prefix: seedPrefix, jobId});
    const rows = (await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='job_wage' ORDER BY id", [id])).rows;
    assert.deepEqual(rows.map(row => row.amount), chunks);
    assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), target);
    assert.ok(rows.every(row => Number.isSafeInteger(row.amount) && row.amount > 0 && row.amount <= limit));
    assert.deepEqual(rows.map(row => row.idempotency_key), chunks.map((_, index) => `${seedPrefix}:${jobId}:${vnDay(at)}:${index + 1}`));
    assert.equal(new Set(rows.map(row => row.idempotency_key)).size, rows.length);
    let balance = 42, version = 2;
    for (const row of rows) {
      balance += row.amount; version++;
      assert.equal(row.account_id, id); assert.equal(row.balance, balance);
      assert.equal(row.balance_version, version); assert.equal(new Date(row.created_at).getTime(), at);
      assert.equal(vnDay(new Date(row.created_at).getTime()), vnDay(at));
      assert.ok(row.balance <= tables.economy.walletCap);
    }
    assert.deepEqual(seeded.before, {balance: 42, balance_version: 2});
    assert.deepEqual(seeded.after, {balance, balance_version: version});
    const after = await snapshot(db);
    assert.equal(after.rows.length - before.rows.length, chunks.length);
    const aggregate = rows => rows.find(row => row.day === seeded.aggregateDay && row.job_id === jobId && row.source === 'job_wage' && row.flow === 'income');
    assert.equal((aggregate(after.daily)?.transactions || 0) - (aggregate(before.daily)?.transactions || 0), chunks.length);
    assert.equal((aggregate(after.daily)?.total_amount || 0) - (aggregate(before.daily)?.total_amount || 0), target);
    assert.equal(seeded.aggregateDay, (await db.one("SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day")).day);
    const repeated = await seedEarnedToday(db, {accountId: id, earnedToday: target, tables, clock, prefix: seedPrefix, jobId});
    assert.equal(repeated.replay, target > 0); assert.deepEqual(repeated.rows, seeded.rows);
    assert.deepEqual(await snapshot(db), after, 'repeat seed changes neither ledger nor DB-day aggregates');
    t.diagnostic('NX10_RECEIPTS ' + JSON.stringify({name, target, limit, chunks,
      versions: rows.map(row => row.balance_version), balances: rows.map(row => row.balance),
      timestamp: new Date(at), aggregateDay: seeded.aggregateDay, replayRowsBefore: after.rows.length,
      replayRowsAfter: (await snapshot(db)).rows.length}));
  });

  for (const ageHours of [24, 72]) await t.test(`real ride filters account/source/VN day and replays: seller ${ageHours}h`, async t => {
    let time = at; const now = () => time, createdAt = at - ageHours * 3600000;
    const seller = await account(db, createdAt), buyer = await account(db), other = await account(db);
    for (const id of [buyer, seller]) await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('device',$1,$2)", [`nx10:${id}`, id]);
    await writeReceipt(db, buyer, `fixture:nx10:buyer:${ageHours}`, 'fixture', 1000000);
    const cap = dailyCap(tables.economy, time - createdAt), fixturePrefix = `fixture:nx10:ride:${ageHours}`, prefix = fixturePrefix + ':cap';
    assert.ok(createdAt <= time); assert.ok(cap > 0);
    t.diagnostic('NX10_FIXTURE_CLOCK ' + JSON.stringify({ageHours, now: new Date(time), sellerCreatedAt: new Date(createdAt), ageMs: time - createdAt, cap}));
    const args = {accountId: seller, earnedToday: cap, tables, clock: () => at, prefix, jobId};
    const seeded = await seedEarnedToday(db, args);
    const startOfDay = Date.parse(vnDay(at) + 'T00:00:00+07:00'), endOfDay = startOfDay + 86400000;
    for (const [suffix, accountId, stamp, target] of [
      ['prior', seller, startOfDay - 1, 11], ['next', seller, endOfDay, 13], ['other', other, at, 17],
    ]) await seedEarnedToday(db, {accountId, earnedToday: target, tables, clock: () => stamp, prefix: `${fixturePrefix}:${suffix}`, jobId});
    await writeReceipt(db, seller, `${fixturePrefix}:ignored-source`, 'fixture', 31);
    await writeReceipt(db, seller, `${fixturePrefix}:included-job4`, 'job4_wage', 29, at, jobId, 'income');
    const live = new Map([buyer, seller].map(id => [id, {state: 'active', entity: {x: 0, z: 0}, channel: 1, lastAcceptT: time}]));
    const refresh = () => { for (const session of live.values()) session.lastAcceptT = time; };
    const svc = createServices({db, tables, now, ledger, passive: createPassive({tables, now}),
      sessions: () => ({byAccount: live}), social: () => ({blocked: () => false}),
      friends: () => ({isFriend: () => false}), trust: () => ({level: async () => 1}),
      authority: () => ({context: async () => ({canPlay: true, dailyLimitReached: false})})});
    const ride = tables.economy.services.find(row => row.id === 'ride');
    svc.registerProvider('ride', {jobId: () => jobId,
      quote: async () => ({price: ride.buyerMin, priceFactor: 1, details: {}}),
      verify: async () => ({seconds: 300, quality: 1.25, routeVerified: true, hasVenue: true}),
      deliver: (q, order) => q.query('INSERT INTO nx10_effect(order_id) VALUES($1)', [order.id])});
    const order = await svc.start(buyer, {kind: 'ride', sellerId: seller, target: {}, requestId: randomUUID()});
    time += 300000; refresh();
    const head = await db.one('SELECT balance,balance_version FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [seller]);
    const receipt = await svc.complete(buyer, {orderId: order.id});
    assert.equal(receipt.counted, true); assert.equal(receipt.earnedToday, cap + 29);
    const expected = shiftPay(tables.economy, {rank: 'hoc_viec', seconds: 300, quality: 1.25, earnedToday: cap + 29, dailyCap: cap});
    assert.ok(expected > 0, 'daily cap is still the production soft cap');
    assert.equal(receipt.sellerGets, expected);
    const wage = await db.one('SELECT * FROM wallet_ledger WHERE idempotency_key=$1', [`svc_wage:${order.id}`]);
    assert.equal(wage.amount, expected); assert.equal(wage.balance, head.balance + expected);
    assert.equal(wage.balance_version, head.balance_version + 1); assert.equal(new Date(wage.created_at).getTime(), time);
    const log = await db.one('SELECT * FROM v2_service_log WHERE order_id=$1', [order.id]);
    assert.equal(log.seller_got, expected); assert.deepEqual(log.receipt, receipt); assert.equal(log.vn_day, vnDay(time));
    const afterPay = await snapshot(db);
    assert.deepEqual((await seedEarnedToday(db, args)).rows, seeded.rows, 'fixture also replays after a real payout');
    for (const actor of [buyer, seller]) {
      const replay = await svc.complete(actor, {orderId: order.id});
      assert.equal(replay.replay, true); assert.deepEqual({...replay, replay: false}, receipt);
    }
    time = endOfDay + 300000; refresh();
    const laterReplay = await svc.complete(buyer, {orderId: order.id});
    assert.equal(laterReplay.replay, true); assert.equal(laterReplay.sellerGets, expected);
    assert.deepEqual(await snapshot(db), afterPay, 'seed and service replay never add rows or aggregates');
    assert.equal((await db.one('SELECT count(*)::int n FROM nx10_effect WHERE order_id=$1', [order.id])).n, 1);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1', [order.id])).n, 1);
    const next = await svc.start(buyer, {kind: 'ride', sellerId: seller, target: {}, requestId: randomUUID()});
    time += 300000; refresh();
    const nextReceipt = await svc.complete(buyer, {orderId: next.id});
    assert.equal(nextReceipt.earnedToday, 13, 'next day excludes the previous day and the other account');
    const npc = shiftPay(tables.economy, {rank: 'hoc_viec', seconds: 300, quality: 1.25, earnedToday: 13, dailyCap: dailyCap(tables.economy, time - createdAt)});
    assert.equal(nextReceipt.sellerGets, Math.floor(npc * (1 + ride.realBonus)));
    assert.ok(nextReceipt.sellerGets > npc, 'approved ride bonus remains above the quality 1.25 cap');
    t.diagnostic('NX10_FILTER_REPLAY ' + JSON.stringify({ageHours, cap, total: seeded.total, limit,
      chunks: seeded.rows.map(row => row.amount), earnedToday: receipt.earnedToday, expected,
      nextDayEarned: nextReceipt.earnedToday, nextDayNpc: npc, nextDayPay: nextReceipt.sellerGets,
      replayRowsBefore: afterPay.rows.length, replayRowsAfter: afterPay.rows.length}));
  });

  await t.test('SQL zero CHECK and writer positive over-limit policy are distinct negatives', async t => {
    const id = await account(db), before = await snapshot(db);
    await assert.rejects(db.tx(q => q.query(`INSERT INTO wallet_ledger
      (account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'nx10:sql-zero','job_wage',0,0,1)`, [id])), error => {
      assert.equal(error.code, '23514'); assert.equal(error.constraint, 'wallet_ledger_amount_check');
      t.diagnostic('NX10_NEGATIVE sql amount=0 code=23514 constraint=wallet_ledger_amount_check'); return true;
    });
    for (const amount of [limit + 1, tables.economy.dailyCaps.later]) {
      await assert.rejects(db.tx(q => ledger(q, id, `nx10:writer-over:${amount}`, 'job_wage', amount, jobId, 'income')), {name: 'RangeError', message: 'bad_amount'});
      t.diagnostic(`NX10_NEGATIVE real writer amount=${amount} limit=${limit} error=bad_amount`);
    }
    assert.deepEqual(await snapshot(db), before);
  });

  await t.test('TEMP migrated fixture rejects corrupted chunk, changed total/job/account and conflicting key', async t => {
    const id = await account(db), other = await account(db), prefix = 'fixture:nx10:temp:corrupt';
    const args = {accountId: id, earnedToday: limit + 1, tables, clock: () => at, prefix, jobId};
    const seeded = await seedEarnedToday(db, args), before = await snapshot(db);
    await assert.rejects(seedEarnedToday(db, {...args, earnedToday: limit + 2}), /NX10 chunk amount conflict/);
    await assert.rejects(seedEarnedToday(db, {...args, jobId: 'taxi'}), /NX10 chunk key conflict/);
    await assert.rejects(seedEarnedToday(db, {...args, accountId: other}), /NX10 chunk account conflict/);
    await assert.rejects(seedEarnedToday(db, {...args, clock: () => at + 1}), /NX10 chunk timestamp conflict/);
    await assert.rejects(db.tx(q => ledger(q, id, seeded.rows[0].idempotency_key, 'job_wage', limit - 1, jobId, 'income')), /idempotency_conflict/);
    assert.deepEqual(await snapshot(db), before, 'conflicts are rolled back');
    // Corrupt only data in this disposable migrated DB; every production CHECK stays enabled.
    await db.query('UPDATE wallet_ledger SET amount=amount+1 WHERE idempotency_key=$1', [seeded.rows[1].idempotency_key]);
    const total = (await db.one('SELECT sum(amount)::bigint n FROM wallet_ledger WHERE account_id=$1', [id])).n;
    assert.throws(() => assert.equal(total, args.earnedToday), {code: 'ERR_ASSERTION'});
    await assert.rejects(seedEarnedToday(db, args), /NX10 chunk amount conflict/);
    const conflictingPrefix = 'fixture:nx10:temp:source';
    await writeReceipt(db, id, `${conflictingPrefix}:${jobId}:${vnDay(at)}:1`, 'fixture', limit);
    await assert.rejects(seedEarnedToday(db, {...args, prefix: conflictingPrefix, earnedToday: limit}), /NX10 chunk source conflict/);
    t.diagnostic('NX10_NEGATIVE TEMP chunk sum mismatch, amount/source/account/job/time conflicts and writer idempotency_conflict detected');
  });

  await t.test('invalid total and future seller clock fail without inventing a positive cap', async () => {
    const id = await account(db, at + 1), before = await snapshot(db);
    const args = {accountId: id, earnedToday: 1, tables, clock: () => at, prefix: 'fixture:nx10:future', jobId};
    assert.equal(dailyCap(tables.economy, -1), 0);
    await assert.rejects(seedEarnedToday(db, args), /NX10 seller created after clock/);
    for (const earnedToday of [-1, 0.5, NaN]) await assert.rejects(seedEarnedToday(db, {...args, earnedToday}), /NX10 invalid total/);
    assert.deepEqual(await snapshot(db), before);
  });

  await t.test('TEMP balance/version damage and partial fixture cannot replay successfully', async () => {
    for (const column of ['balance', 'balance_version']) {
      const id = await account(db), args = {accountId: id, earnedToday: limit + 1, tables,
        clock: () => at, prefix: `fixture:nx10:temp:${column}`, jobId};
      const seeded = await seedEarnedToday(db, args);
      // Column names are fixed above; all values remain parameterized.
      await db.query(`UPDATE wallet_ledger SET ${column}=${column}+1 WHERE idempotency_key=$1`, [seeded.rows[1].idempotency_key]);
      await assert.rejects(seedEarnedToday(db, args), column === 'balance' ? /NX10 balance chain/ : /NX10 version chain/);
    }
    const id = await account(db), prefix = 'fixture:nx10:temp:partial';
    await writeReceipt(db, id, `${prefix}:${jobId}:${vnDay(at)}:1`, 'job_wage', limit, at, jobId, 'income');
    await assert.rejects(seedEarnedToday(db, {accountId: id, earnedToday: limit + 1, tables,
      clock: () => at, prefix, jobId}), /NX10 incomplete\/conflicting fixture/);
  });

  await t.test('wallet cap rejection rolls back all earlier chunks in the fixture transaction', async t => {
    const id = await account(db), room = limit + 7, opening = tables.economy.walletCap - room;
    await seedEarnedToday(db, {accountId: id, earnedToday: opening, tables,
      clock: () => at, prefix: 'fixture:nx10:wallet:opening', jobId});
    const before = await snapshot(db);
    await assert.rejects(seedEarnedToday(db, {accountId: id, earnedToday: room + 1, tables,
      clock: () => at, prefix: 'fixture:nx10:wallet:overflow', jobId}), /insufficient_funds/);
    assert.deepEqual(await snapshot(db), before, 'overflow rolls back receipt chunks and DB-day aggregates');
    t.diagnostic(`NX10_NEGATIVE wallet cap=${tables.economy.walletCap} room=${room} attempted=${room + 1} rollback=exact`);
  });
});
