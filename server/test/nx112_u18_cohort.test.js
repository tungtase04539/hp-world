import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync, execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {Writable} from 'node:stream';
import {runU18Cohort} from '../bots/v2_u18.mjs';
import {createV2BotCapture, parseV2BotLine, V2_BOT_LOG_SCHEMA} from '../bots/v2_scenarios.mjs';
import {jobXp, talentXpMul, u18Boost} from '../../js/shared/v2/econ.js';
import {musicianPlugin} from '../../js/shared/v2/jobs/service/musician.js';
import {CLOSE, KICK_REASON, PLAYTIME_KIND} from '../../js/shared/protocol.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const modulePath = path.join(root, 'server/bots/v2_u18.mjs');
const economy = JSON.parse(fs.readFileSync(path.join(root, 'content/v2/economy.json'), 'utf8'));
const evidenceRoot = process.env.NX112_EVIDENCE_DIR ??
  (fs.existsSync('/work/evidence') ? '/work/evidence/nxzc/regression' : path.join(os.tmpdir(), 'nx112-evidence'));
fs.mkdirSync(evidenceRoot, {recursive: true});
const evidence = () => fs.mkdtempSync(path.join(evidenceRoot, 'case-'));
const sha = value => createHash('sha256').update(value).digest('hex');
const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object' ?
  Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;
let sourceDigest;
function independentlyHashSources() {
  if (sourceDigest) return sourceDigest;
  const deadline = performance.now() + 60000;
  const git = args => execFileSync('git', args, {cwd: root,
    timeout: Math.max(1, Math.floor(Math.min(10000, deadline - performance.now()))), maxBuffer: 64 * 1024 * 1024});
  assert.equal(git(['diff', '--name-only', 'HEAD', '--', 'server/src', 'js/shared', 'content']).length, 0,
    'worktree sources must equal the tracked Git blobs');
  const files = git(['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', 'server/src', 'js/shared', 'content'])
    .toString().split('\0').filter(Boolean).sort();
  const hash = createHash('sha256');
  // Independently read the verified-identical worktree bytes. The controller
  // uses Git's batch-object reader; both must implement the published framing.
  for (const file of files) {
    assert.ok(performance.now() < deadline, 'source digest deadline');
    assert.equal(fs.lstatSync(path.join(root, file)).isFile(), true);
    const bytes = fs.readFileSync(path.join(root, file));
    hash.update(file + '\0' + bytes.length + '\0'); hash.update(bytes);
  }
  return sourceDigest = hash.digest('hex');
}
const rowsAt = out => fs.readFileSync(out, 'utf8').trimEnd().split('\n').filter(Boolean).map(parseV2BotLine);
const cli = args => spawnSync(process.execPath, [modulePath, ...args], {
  cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024,
});

test('NX112: sole export is import-safe and satisfies the public symbol contract', () => {
  const probe = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const before = process._getActiveHandles().length;
    const imported = await import(${JSON.stringify(new URL('../bots/v2_u18.mjs', import.meta.url).href)});
    if (process._getActiveHandles().length !== before) throw Error('import created handles');
    if (Object.keys(imported).join(',') !== 'runU18Cohort') throw Error('unexpected exports');
  `], {cwd: root, encoding: 'utf8', timeout: 15000});
  assert.equal(probe.status, 0, probe.stderr);
  assert.equal(probe.stdout, '');
  const source = fs.readFileSync(modulePath, 'utf8');
  assert.match(source, /export\s+async\s+function\s+runU18Cohort\b/);
  assert.doesNotMatch(source, /import\s*\([^)]*\.test\.|from\s+['"][^'"]*\.test\./);
  assert.equal(typeof runU18Cohort, 'function');
});

test('NX112: reject invalid options, policy overrides, duplicate CLI flags and existing output', async () => {
  const dir = evidence(), out = path.join(dir, 'validation.jsonl');
  for (const bad of [
    {seed: -1}, {seed: 1.5}, {seed: 0x100000000}, {runId: '../unsafe'}, {runId: ''},
    {config: {}}, {features: []}, {economy: {}}, {PLAYTIME_MINOR_DAILY_S: 1}, {resume: true},
  ]) {
    await assert.rejects(runU18Cohort({seed: 112, runId: 'validation', out, ...bad}), /nx112_argument/);
  }
  await assert.rejects(runU18Cohort({seed: 112, runId: 'validation'}), /nx112_argument/);
  const cancelled = new AbortController(); cancelled.abort();
  await assert.rejects(runU18Cohort({seed: 112, runId: 'cancelled', out, signal: cancelled.signal}), /nx112_aborted/);
  assert.equal(fs.existsSync(out), false);
  fs.writeFileSync(out, 'keep-existing-evidence\n', {flag: 'wx'});
  await assert.rejects(runU18Cohort({seed: 112, runId: 'existing', out}), /nx112_output_exists/);
  assert.equal(fs.readFileSync(out, 'utf8'), 'keep-existing-evidence\n');
  for (const args of [[], ['--seed', 'NaN', '--run-id', 'bad', '--out', out],
    ['--seed', '1', '--seed', '2', '--run-id', 'bad', '--out', out],
    ['--run-id', 'bad', '--out', out, '--unknown'],
    ['--seed', '112', '--run-id', 'existing', '--out', out]]) {
    const result = cli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.error, undefined);
    assert.match(result.stderr, /nx112_(argument|output_exists)/);
    assert.doesNotMatch(result.stderr, /Bearer |eyJ|account_id|PRIVATE KEY/);
  }
});

test('NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight',
  {timeout: 780000}, async () => {
    const dir = evidence(), out = path.join(dir, 'cohort.jsonl');
    const result = await runU18Cohort({seed: 112, runId: 'nx112_regression', out});
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'nx112_regression_summary.json'), 'utf8'));
    assert.deepEqual(result, summary);
    assert.equal(summary.status, 'GO');
    assert.equal(summary.aborted, false);
    assert.equal(summary.serverErrors, 0);
    assert.deepEqual(summary.cohorts.map(c => c.ageBand), ['16-17', '18+']);
    assert.deepEqual(summary.policies.u18, {firstMinutes: 30, xpBonus: 0.5, dailyLimitMinutes: 60});
    assert.equal(summary.policies.minorDailyS, 3600);
    assert.equal(summary.policies.kickGraceMs, 3000);
    assert.equal(summary.policies.playtimeEnforce, true);
    assert.equal(summary.features.allProvidesPresent, true);
    assert.ok(summary.features.inventory.length > 5);
    assert.equal(summary.clock.domains.jobs, 'app.nowMs');
    assert.equal(summary.clock.domains.jwt, 'wall');
    assert.equal(summary.clock.domains.kickTimer, 'real_timer');
    assert.deepEqual(summary.clock.deadlines, {jwtAccessS: 900, ticketTtlS: 60, wsHelloS: 10,
      wsReadyMs: 180000, resumeS: 60, kickGraceMs: 3000});
    assert.ok(summary.clock.steps > 1400);
    assert.ok(summary.clock.maxStepMs <= 5000);
    assert.ok(summary.clock.perStepChecks >= summary.clock.steps * 2);
    assert.equal(summary.clock.serverSeedsControlled, false);
    assert.ok(summary.transport.stateSamples > 0);
    assert.ok(summary.transport.minStateSpacingMs >= 45);
    assert.equal(summary.transport.unexpectedCloses, 0);

    const boundary = name => {
      const row = summary.boundaries.find(b => b.name === name);
      assert.ok(row, 'missing played-time boundary: ' + name);
      assert.deepEqual(row.usedTodayS, row.expectedUsedTodayS);
      assert.deepEqual(row.persistedTodayS, row.expectedUsedTodayS);
      return row;
    };
    for (const name of ['start', 'before_boost_end', 'boost_just_before', 'boost_exact', 'boost_just_after',
      'cross_boost_end', 'after_boost_end', 'midnight_before', 'midnight_exact', 'midnight_after',
      'midnight_shift_end', 'limit_just_before', 'limit_exact', 'limit_after', 'grace_after',
      'adult_past_limit', 'join_last_refusal', 'join_midnight', 'reset_rejoined']) boundary(name);
    assert.equal(boundary('boost_just_before').usedTodayS.minor, 1799);
    assert.equal(boundary('boost_exact').usedTodayS.minor, 1800);
    assert.equal(boundary('boost_just_after').usedTodayS.minor, 1801);
    assert.equal(boundary('limit_just_before').usedTodayS.minor, 3599);
    assert.equal(boundary('limit_exact').usedTodayS.minor, 3600);
    assert.equal(boundary('midnight_exact').usedTodayS.minor, 0);
    assert.equal(boundary('join_midnight').usedTodayS.minor, 0);
    assert.equal(u18Boost(economy, {playedMinutesToday: 30}).active, false);

    for (const phase of ['before_boost', 'cross_boost', 'after_boost', 'vn_midnight']) {
      const minor = summary.shifts.find(s => s.phase === phase && s.cohort === 'minor');
      const adult = summary.shifts.find(s => s.phase === phase && s.cohort === 'adult');
      assert.ok(minor && adult, phase);
      assert.equal(minor.rank, adult.rank);
      assert.equal(minor.quality, adult.quality);
      assert.equal(minor.durationS, adult.durationS);
      assert.equal(minor.money, adult.money);
      assert.ok(minor.money > 0, 'equal zero wages do not prove the money rule');
      assert.equal(minor.earnedToday, adult.earnedToday);
      assert.equal(minor.minutesWorkedToday, adult.minutesWorkedToday);
      assert.deepEqual(minor.acceptanceHistory, adult.acceptanceHistory);
      assert.equal(minor.gameHour, adult.gameHour);
      assert.equal(minor.weatherKind, adult.weatherKind);
      assert.deepEqual(minor.modifiers, adult.modifiers);
      assert.equal(minor.groupSize, 1);
      assert.equal(minor.origin, null);
      for (const row of [minor, adult]) {
        assert.equal(row.valid, true);
        assert.deepEqual(row.flags, []);
        assert.equal(row.historyAtMs, row.finishedAtMs);
        assert.equal(row.money, row.expectedMoney);
        assert.equal(row.jobXp, Math.floor(row.intervals.reduce((n, i) => n + jobXp(economy, {
          minutes: i.minutes, quality: row.quality, u18Minute: row.cohort === 'minor' ? i.u18Minute : null,
        }), 0)));
        assert.equal(row.dailyCap, summary.policies.dailyCap);
        assert.ok(row.talentXpMul >= 1 && row.talentXpMul <= 2);
        assert.match(row.taskHash, /^[a-f0-9]{64}$/);
        assert.equal(row.eventsHash, sha(JSON.stringify(row.events)));
        const task = musicianPlugin.makeTask(row.seed, row.rank);
        assert.equal(sha(JSON.stringify(sorted(task))), row.taskHash);
        assert.equal(row.durationS, musicianPlugin.minDurationS(task));
        const score = musicianPlugin.score(row.events, task);
        assert.equal(score.valid, true);
        assert.equal(score.quality, row.quality);
        for (const [i, event] of row.events.entries()) {
          const stimulus = i < task.stimuli.length ? task.stimuli[i] : task.completion;
          assert.equal(event.atMs, stimulus.targetAtMs);
          assert.equal(event.reactionMs, event.atMs - stimulus.scheduledMs);
        }
        const broken = structuredClone(row.events); broken[0].payload.beatId = 'unknown_beat';
        assert.equal(musicianPlugin.score(broken, task).valid, false);
      }
    }
    assert.equal(summary.shifts.find(s => s.phase === 'before_boost' && s.cohort === 'minor').u18Active, true);
    assert.equal(summary.shifts.find(s => s.phase === 'cross_boost' && s.cohort === 'minor').jobXp, 17);
    assert.equal(summary.shifts.find(s => s.phase === 'after_boost' && s.cohort === 'minor').u18Active, false);
    const split = summary.shifts.find(s => s.phase === 'vn_midnight' && s.cohort === 'minor');
    assert.deepEqual(split.intervals, [{minutes: 2, u18Minute: 58},
      {minutes: (split.durationS - 120) / 60, u18Minute: 0}]);
    assert.equal(split.jobXp, 15);
    assert.equal(split.minutesWorkedToday, 0);
    assert.ok(split.acceptanceHistory.minutesWorkedToday > 0);
    assert.deepEqual(summary.talentCap.map(c => c.multiplier), [1.5, 2, 2]);
    for (const c of summary.talentCap) assert.equal(c.multiplier,
      talentXpMul(economy, {groupBonusPct: c.groupBonusPct, u18Active: true}));

    assert.equal(summary.limit.overKind, PLAYTIME_KIND.OVER);
    assert.equal(summary.limit.overUsedMinutes, 60);
    assert.equal(summary.limit.kickReason, KICK_REASON.PLAYTIME);
    assert.equal(summary.limit.closeCode, CLOSE.KICKED);
    assert.ok(summary.limit.graceObservedMs >= 3000);
    assert.equal(summary.limit.adultConnected, true);
    assert.equal(summary.limit.adultEligible, true);
    assert.ok(summary.limit.adultFinishMoney > 0);
    assert.equal(summary.limit.finishStatus, 403);
    assert.equal(summary.limit.finishError, 'not_eligible');
    assert.equal(summary.limit.replayStatus, 403);
    assert.deepEqual(summary.limit.afterRefusal, summary.limit.beforeRefusal);
    assert.equal(summary.limit.blockedTaskStatus, 'accepted');
    assert.deepEqual(summary.limit.refusedReceipt, {rows: 0, money: 0, xp: 0});
    assert.equal(summary.reset.before.status, 403);
    assert.equal(summary.reset.before.error, 'playtime_over');
    assert.equal(summary.reset.lastBefore.status, 403);
    assert.equal(summary.reset.lastBefore.retryAfterS, 1);
    assert.equal(summary.reset.atMidnight.status, 200);
    assert.equal(summary.reset.usedAfterReconnect, 0);
    assert.equal(summary.http.controls.earlyFinish, 403);
    assert.equal(summary.http.controls.scoreClaim, 400);
    assert.equal(summary.http.controls.foreignFinish, 403);
    assert.equal(summary.http.controls.unauthenticated, 401);
    assert.ok(summary.http.successfulReplays >= 8);

    const lines = rowsAt(out);
    assert.equal(lines.length, summary.logs.rows);
    assert.ok(lines.length <= summary.limits.captureRows);
    assert.ok(fs.statSync(out).size <= summary.limits.captureBytes);
    assert.ok(fs.statSync(path.join(dir, 'nx112_regression_summary.json')).size <= summary.limits.summaryBytes);
    assert.equal(summary.logs.schemaVersion, V2_BOT_LOG_SCHEMA.version);
    for (const [i, row] of lines.entries()) {
      assert.equal(row.sequence, i);
      assert.equal(row.runId, 'nx112_regression');
      assert.equal(row.seed, 112);
      assert.match(row.baseHash, /^[a-f0-9]{40}$/);
      for (const key of ['sourceHash', 'configHash', 'harnessHash']) assert.match(row[key], /^[a-f0-9]{64}$/);
      assert.ok(i === 0 || row.monotonicMs >= lines[i - 1].monotonicMs);
    }
    assert.equal(summary.identity.sourceScheme, 'nxz_source_v1');
    assert.equal(summary.identity.configScheme, 'nxz_config_v1');
    assert.equal(summary.identity.sourceHash, independentlyHashSources());
    if (process.env.NX112_BASE_HASH) assert.equal(summary.identity.baseHash, process.env.NX112_BASE_HASH);
    assert.equal(summary.identity.controllerHash, sha(fs.readFileSync(modulePath)));
    const wallets = lines.filter(r => r.kind === 'wallet');
    assert.ok(wallets.some(r => r.cohort === 'minor' && r.u18 === false));
    assert.ok(wallets.some(r => r.cohort === 'minor' && r.u18 === true));
    assert.ok(wallets.filter(r => r.cohort === 'adult').every(r => r.u18 === false));
    const reconciled = lines.filter(r => r.kind === 'reconciliation');
    assert.equal(reconciled.length, 2);
    for (const row of reconciled) {
      const own = wallets.filter(w => w.actor === row.actor);
      assert.ok(own.length >= 4);
      assert.equal(row.detail.ok, true);
      assert.equal(row.detail.walletRows, own.length);
      assert.equal(row.detail.walletNet, own.reduce((n, w) => n + w.net, 0));
      assert.equal(row.detail.walletBalance, row.detail.openingBalance + row.detail.walletNet);
      assert.equal(row.detail.passiveRows, 0);
    }
    assert.equal(lines.at(-1).kind, 'stop');
    assert.equal(lines.at(-1).detail.reconciliationOk, true);
    assert.equal(lines.at(-1).detail.aborted, false);
    assert.equal(summary.cleanup.timersAfterStop, 0);
    assert.equal(summary.cleanup.sessionsAfterStop, 0);
    assert.equal(summary.cleanup.pendingAfterStop, 0);
    assert.equal(summary.cleanup.clientsClosed, 2);
    assert.equal(summary.cleanup.captureClosed, true);
    assert.equal(summary.cleanup.portsClosed, true);
    assert.equal(summary.cleanup.resumeTokensAfterStop, 0);
    assert.equal(summary.cleanup.v2SubscribersAfterStop, 0);
    for (const text of [fs.readFileSync(out, 'utf8'), JSON.stringify(summary)]) {
      assert.doesNotMatch(text, /Bearer |eyJ[A-Za-z0-9_-]+\.|PRIVATE KEY|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i);
    }
  });

test('NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows',
  {timeout: 120000}, async () => {
    const {createDb} = await import('../src/db/db.js');
    const {migrate} = await import('../src/db/migrate.js');
    const {createQuest3Store} = await import('../src/game/quest3_store.js');
    const dir = evidence(), out = path.join(dir, 'reconciliation-failure.jsonl');
    const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
    let capture;
    try {
      await migrate(db);
      const account = (await db.one("INSERT INTO accounts(age_band) VALUES('16-17') RETURNING id")).id;
      await createQuest3Store(db).grantStartMoney(account);
      const baseHash = spawnSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8', timeout: 10000}).stdout.trim();
      const fixtureConfig = {db: {driver: 'pglite', pgliteDir: 'memory'}, capture: {enabled: true, actors: 1},
        negativeControl: 'baseline_balance_corruption'};
      const run = {runId: 'nx112_bad_balance', seed: 112, baseHash,
        sourceHash: independentlyHashSources(), configHash: sha(JSON.stringify(sorted(fixtureConfig)))};
      capture = await createV2BotCapture({enabled: true, db, out, run,
        actors: [{accountId: account, cohort: 'minor', u18: true}]});
      // Deliberate corruption of an excluded baseline row: the real aggregate
      // detects it at close. This never substitutes an authority or wage rule.
      await db.query('UPDATE wallet_ledger SET balance=balance+1 WHERE account_id=$1', [account]);
      await assert.rejects(capture.close({aborted: true}), /i1g_reconciliation/);
      const rows = rowsAt(out), reconciliation = rows.find(r => r.kind === 'reconciliation');
      assert.equal(reconciliation.detail.ok, false);
      assert.equal(reconciliation.detail.walletBalance, reconciliation.detail.openingBalance + 1);
      assert.equal(rows.at(-1).kind, 'stop');
      assert.equal(rows.at(-1).detail.reconciliationOk, false);
      assert.equal(rows.at(-1).detail.aborted, true);
      assert.equal(rows.at(-1).detail.walletRows, 0);
      fs.writeFileSync(path.join(dir, 'nx112_bad_balance_summary.json'), JSON.stringify({version: 1,
        status: 'NO-GO', expectedFailure: true, failure: 'i1g_reconciliation', run, fixtureConfig,
        sourceScheme: 'nxz_source_v1', configScheme: 'sorted_negative_fixture_v1', rows: rows.length,
        bytes: fs.statSync(out).size, limits: {rows: 8, bytes: 32768}}, null, 2) + '\n', {flag: 'wx', mode: 0o600});
      assert.ok(rows.length <= 8);
      assert.ok(fs.statSync(out).size <= 32768);
    } finally {
      await capture?.close().catch(() => {});
      await db.close();
    }
  });

test('NX112: a close-only capture writer failure overrides abort and survives app.stop error isolation',
  {timeout: 120000}, async () => {
    const dir = evidence(), out = path.join(dir, 'sink-failure.jsonl'), controller = new AbortController();
    const original = fs.createWriteStream;
    fs.createWriteStream = function(file, options) {
      const disk = original.call(this, file, options);
      if (path.resolve(file) !== out) return disk;
      // Only the evidence sink is faulted. Auth, authority, rules, DB and routes
      // are the normal server's implementations.
      const wrapper = new Writable({
        write(chunk, encoding, callback) {
          const row = parseV2BotLine(chunk.toString().trimEnd());
          disk.write(chunk, encoding, error => {
            if (row.kind === 'run') controller.abort();
            callback(error ?? (row.kind === 'stop' ? Error('nx112_sink_failure') : undefined));
          });
        },
        destroy(error, callback) { disk.end(() => callback(error)); },
      });
      disk.on('error', error => wrapper.destroy(error));
      return wrapper;
    };
    try {
      await assert.rejects(runU18Cohort({seed: 112, runId: 'nx112_sink_failure', out, signal: controller.signal}), /nx112_sink_failure/);
    } finally { fs.createWriteStream = original; }
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'nx112_sink_failure_summary.json'), 'utf8'));
    assert.equal(summary.status, 'NO-GO');
    assert.equal(summary.aborted, true);
    assert.equal(summary.failure, 'nx112_sink_failure');
    assert.equal(summary.captureFailure, 'nx112_sink_failure');
    assert.equal(summary.cleanup.captureClosed, false);
    assert.equal(summary.cleanup.timersAfterStop, 0);
    assert.equal(summary.cleanup.sessionsAfterStop, 0);
    assert.equal(summary.cleanup.portsClosed, true);
    assert.equal(rowsAt(out).at(-1).kind, 'stop');
    assert.equal(summary.logs.allParsed, true);
  });

test('NX112: an in-flight abort retains parseable evidence and drains capture before the DB',
  {timeout: 120000}, async () => {
    const dir = evidence(), out = path.join(dir, 'aborted.jsonl'), controller = new AbortController();
    const poll = setInterval(() => {
      if (fs.existsSync(out) && fs.statSync(out).size > 0) controller.abort();
    }, 25);
    try {
      await assert.rejects(runU18Cohort({runId: 'nx112_aborted', out, signal: controller.signal}), /nx112_aborted/);
    } finally { clearInterval(poll); }
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'nx112_aborted_summary.json'), 'utf8'));
    assert.equal(summary.status, 'NO-GO');
    assert.equal(summary.aborted, true);
    assert.equal(summary.failure, 'nx112_aborted');
    assert.equal(summary.seed, 112);
    const rows = rowsAt(out);
    assert.equal(rows.at(-1).kind, 'stop');
    assert.equal(rows.at(-1).detail.aborted, true);
    assert.equal(rows.filter(r => r.kind === 'reconciliation' && r.detail.ok).length, 2);
    assert.equal(summary.cleanup.captureClosed, true);
    assert.equal(summary.cleanup.timersAfterStop, 0);
    assert.equal(summary.cleanup.sessionsAfterStop, 0);
    assert.equal(summary.cleanup.pendingAfterStop, 0);
    assert.equal(summary.cleanup.portsClosed, true);
  });
