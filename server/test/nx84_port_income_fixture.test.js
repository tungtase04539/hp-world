import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { history } from '../src/game/jobs4/pay.js';
import { V2_CLOCK_EPOCH_MS, realMsUntilGameHour, vnDay, gameTime } from '../../js/shared/v2/clock.js';
import { settle } from '../../js/shared/v2/jobs/host.js';
import { loadTables } from '../../tests/v2/harness.mjs';
import { CLOCKS, CONSUMER, PAYOUT, REGRESSION_NAMES, runFile, problems } from './fixtures/nx84/child.mjs';

// child.mjs reads /proc and kills process groups: Linux only (box + VPS2 CI)
const LINUX_ONLY = process.platform === 'linux' ? false : 'NX84 child-process regression needs Linux (/proc, process groups)';
const tables = loadTables(), DAY = 86400000, OFFSET = 7 * 3600000;
const iso = at => new Date(at).toISOString();

test(REGRESSION_NAMES[0], t => {
  const ambient = Date.parse(CLOCKS[0]), aligned = Math.ceil(ambient + realMsUntilGameHour(ambient, 8));
  const midnight = Date.parse('2026-11-09T17:00:00.000Z');
  assert.equal(iso(aligned), '2026-11-09T16:59:51.667Z');
  assert.equal(midnight - aligned, 8333);
  assert.equal(gameTime(aligned).hour, 8);
  assert.equal(vnDay(aligned), '2026-11-09');
  assert.equal(vnDay(midnight), '2026-11-10');
  const fixed = Math.ceil(V2_CLOCK_EPOCH_MS + realMsUntilGameHour(V2_CLOCK_EPOCH_MS, 8));
  assert.equal(iso(fixed), '2026-11-01T17:39:51.667Z');
  assert.equal(gameTime(fixed).hour, 8);
  t.diagnostic(JSON.stringify({ ambient: iso(ambient), aligned: iso(aligned), millisecondsToMidnight: midnight - aligned,
    fixed: iso(fixed), fixedVnDay: vnDay(fixed) }));
});

test(REGRESSION_NAMES[1], { skip: LINUX_ONLY }, async t => {
  const clocks = process.env.NX84_REVERSE_CLOCKS === '1' ? [...CLOCKS].reverse() : CLOCKS;
  const runs = [];
  for (const ambient of clocks) {
    const result = await runFile({ file: CONSUMER, ambient, onlyPayout: true });
    runs.push(result);
    // Keep complete child TAP/stderr, exit/signal, lifetime and resource samples.
    t.diagnostic('NX84_CHILD_B64 ' + Buffer.from(JSON.stringify(result)).toString('base64'));
  }
  const canonical = [];
  for (const run of runs) {
    assert.equal(run.cases.filter(c => c.name === PAYOUT && !c.markedSkip && !c.markedTodo).length, 1, 'the original named payout assertion must execute');
    assert.deepEqual(problems(run, [PAYOUT]), [], 'original payout consumer must pass: ' + run.ambient + '\n' + run.stdout + run.stderr);
    const seeded = run.trace.filter(e => e.kind === 'seed-wage');
    assert.deepEqual(seeded.map(e => [e.source, e.amount]), [['job_wage',1750000],['job4_wage',1750000]]);
    const completed = run.trace.filter(e => e.kind === 'seed-completed');
    assert.equal(completed.length, 1);
    assert.equal(completed[0].account, seeded[0].account);
    assert.equal(completed[0].jobId, 'boc_xep'); assert.equal(completed[0].seconds, 9000); assert.equal(completed[0].status, 'done');
    assert.equal(seeded[1].account, seeded[0].account);
    const paid = run.trace.filter(e => e.kind === 'settled' && e.result.accountId === seeded[0].account);
    assert.equal(paid.length, 1);
    const receipt = paid[0], result = receipt.result;
    assert.equal(seeded[0].at, '2026-11-01T17:39:51.667Z');
    for (const row of [...seeded, ...completed, receipt]) assert.equal(row.vnDay, '2026-11-02', 'ordinary income rows and settlement share the VN day');
    assert.ok(Date.parse(receipt.at) > Date.parse(seeded[0].at), 'the full real round advanced the injected clock');
    const earned = run.trace.filter(e => e.kind === 'earned' && e.account === seeded[0].account);
    const worked = run.trace.filter(e => e.kind === 'worked' && e.account === seeded[0].account);
    assert.equal(earned.length, 1); assert.equal(worked.length, 1);
    assert.equal(earned[0].earnedToday, 3500000); assert.equal(worked[0].minutesWorkedToday, 150);
    assert.equal(result.valid, true); assert.ok(result.money > 0); assert.ok(result.jobXp > 0);
    canonical.push({ seededAt: seeded[0].at, settledAt: receipt.at, startDay: seeded[0].vnDay, settlementDay: receipt.vnDay,
      earnedToday: earned[0].earnedToday, minutesWorkedToday: worked[0].minutesWorkedToday,
      jobId: result.jobId, valid: result.valid, quality: result.quality, verifiedMinutes: result.verifiedMinutes,
      money: result.money, jobXp: result.jobXp, flags: result.flags, afkMs: result.afkMs, groupRealPlayers: result.groupRealPlayers });
  }
  assert.deepEqual(canonical[1], canonical[0], 'identical fixture receipts/minutes have identical canonical payouts under both ambient clocks');
  t.diagnostic('NX84_CANONICAL ' + JSON.stringify(canonical));
});

test(REGRESSION_NAMES[2], async t => {
  // This is a separate real database; the consumer children have already closed.
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const other = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const midnight = Date.parse('2026-11-09T17:00:00.000Z'), next = midnight + DAY;
    const hour8 = Math.ceil(midnight + realMsUntilGameHour(midnight, 8));
    assert.equal(gameTime(hour8 - 1).hour, 7); assert.equal(gameTime(hour8).hour, 8); assert.equal(gameTime(hour8 + 1).hour, 8);
    const wages = [
      { owner: account, at: midnight - 1, source: 'job_wage', amount: 3500000, job: 'boc_xep' },
      { owner: account, at: midnight, source: 'job_wage', amount: 1750000, job: 'boc_xep' },
      { owner: account, at: midnight + 1, source: 'job4_wage', amount: 1750000, job: 'xe_tai' },
      { owner: account, at: hour8 - 1, source: 'shop4_counter', amount: 20000, job: 'phu_bep' },
      { owner: account, at: hour8, source: 'svc_wage', amount: 30000, job: 'nghe_si' },
      { owner: account, at: hour8 + 1, source: 'talent_role_wage', amount: 40000, job: 'none' },
      { owner: account, at: midnight, source: 'quest', amount: 50000, job: 'none', quest: 'v2vp.known' },
      { owner: other, at: midnight, source: 'job_wage', amount: 111111, job: 'boc_xep' },
      { owner: account, at: midnight, source: 'job4_wage', amount: -99999, job: 'boc_xep' },
      { owner: account, at: midnight, source: 'front_refund', amount: 222222, job: 'none' },
      { owner: account, at: midnight, source: 'quest', amount: 333333, job: 'none', quest: 'ordinary' },
      { owner: account, at: next, source: 'job_wage', amount: 2000000, job: 'boc_xep' },
      { owner: account, at: next + 1, source: 'job4_wage', amount: 1400000, job: 'xe_tai' }
    ];
    const tasks = [
      { owner: account, at: midnight - 1, job: 'boc_xep', status: 'done', seconds: 9000 },
      { owner: account, at: midnight, job: 'boc_xep', status: 'done', seconds: 9000 },
      { owner: account, at: hour8, job: 'boc_xep', status: 'done', seconds: 60 },
      { owner: account, at: midnight, job: 'xe_tai', status: 'done', seconds: 60000 },
      { owner: other, at: midnight, job: 'boc_xep', status: 'done', seconds: 60000 },
      { owner: account, at: midnight, job: 'boc_xep', status: 'cancelled', seconds: 60000 },
      { owner: account, at: next, job: 'boc_xep', status: 'done', seconds: 300 }
    ];
    for (const [i, row] of wages.entries()) {
      row.key = row.source === 'quest' ? `quest:${row.owner}:${row.quest}` : `nx84:${i}`;
      await db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,0,1,$5)',
        [row.owner, row.key, row.source, row.amount, new Date(row.at)]);
    }
    for (const row of tasks) await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s,finished_at,active_seconds)
      VALUES($1,$2,$3,'hoc_viec','nx84','{}',$4,$5,0,$5,$6)`, [row.owner, 'j4:' + randomUUID(), row.job, row.status, new Date(row.at), row.seconds]);
    // A completed legacy contract has a duration but never supplies G2 minutes.
    await db.query(`INSERT INTO job_contracts(account_id,offer_id,job_id,status,route,accepted_at,finished_at,expires_at)
      VALUES($1,'nx84-legacy','shipper','done','[]',$2,$3,$3)`, [account, new Date(midnight - 60000000), new Date(midnight)]);
    t.diagnostic('NX84_ROWS ' + JSON.stringify({ wages, tasks, legacySeconds: 60000 }));
    const allowedSources = new Set(['job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage']);
    const cases = [
      ['before-midnight', midnight - 1, 3500000, 150, 5687],
      ['midnight-exact', midnight, 3640000, 151, 5687],
      ['after-midnight', midnight + 1, 3640000, 151, 5687],
      ['ordinary-same-day', midnight + 6 * 3600000, 3640000, 151, 5687],
      ['game-hour-before', hour8 - 1, 3640000, 151, 5687],
      ['game-hour-exact', hour8, 3640000, 151, 5687],
      ['game-hour-after', hour8 + 1, 3640000, 151, 5687],
      ['before-next-midnight', next - 1, 3640000, 151, 5687],
      ['next-midnight-exact', next, 3400000, 5, 16250],
      ['after-next-midnight', next + 1, 3400000, 5, 16250]
    ];
    for (const [name, at, earnedToday, minutesWorkedToday, money] of cases) {
      // Independent integer timestamp arithmetic; no vnDay/history oracle here.
      const start = Math.floor((at + OFFSET) / DAY) * DAY - OFFSET, end = start + DAY;
      const inDay = row => row.owner === account && row.at >= start && row.at < end;
      const arithmetic = {
        earnedToday: wages.filter(row => inDay(row) && row.amount > 0 && (allowedSources.has(row.source) ||
          row.source === 'quest' && row.key.startsWith(`quest:${account}:v2vp.`))).reduce((sum, row) => sum + row.amount, 0),
        minutesWorkedToday: tasks.filter(row => inDay(row) && row.job === 'boc_xep' && row.status === 'done').reduce((sum, row) => sum + row.seconds, 0) / 60
      };
      assert.deepEqual(arithmetic, { earnedToday, minutesWorkedToday }, name + ': independently known rows');
      const actual = await history(db, account, 'boc_xep', at);
      assert.deepEqual(actual, arithmetic, name + ': real SQL history');
      const paid = settle(tables, { evaluation: { valid: true, quality: 1.25, verifiedMinutes: 4 }, rank: 'hoc_viec', jobId: 'boc_xep',
        accountAgeMs: 7 * DAY, afkMs: 0, groupRealPlayers: 1, modifiers: [], ...actual, fromMs: at - 240000, toMs: at });
      // 195000 * (4/60) * 1.25 = 16250; 150+ min decay .7 and cap .5 => floor(5687.5).
      assert.equal(paid.money, money, name + ': canonical integer payout');
      assert.equal(paid.jobXp, 12, name + ': XP remains independent of daily money history');
      assert.equal(paid.u18Active, false);
      t.diagnostic('NX84_BOUNDARY ' + JSON.stringify({ name, at: iso(at), vnDay: vnDay(at), start: iso(start), end: iso(end), history: actual, paid }));
    }
  } finally {
    await db.close();
    t.diagnostic('NX84_BOUNDARY_DB closed');
  }
});
