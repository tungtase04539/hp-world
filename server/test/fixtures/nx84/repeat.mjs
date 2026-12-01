// This consumer's serial fresh-process acceptance driver. Never retries a run.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { CLOCKS, CONSUMER, REGRESSION, PAYOUT, ORIGINAL_NAMES, REGRESSION_NAMES,
  runFile, problems, nestedChildren, incomeObservation } from './child.mjs';

if (process.platform !== 'linux') throw Error('NX84 repeat.mjs is Linux-only (/proc, process groups)');
const args = process.argv.slice(2);
let runs, out;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--runs') runs = Number(args[++i]);
  else if (args[i] === '--out') out = args[++i];
  else throw Error('NX84 unknown argument: ' + args[i]);
}
if (!Number.isSafeInteger(runs) || runs < 20 || !out) throw Error('Usage: repeat.mjs --runs 20 --out <json>');
out = path.resolve(out);
const logs = out + '.logs';
fs.mkdirSync(path.dirname(out), { recursive: true });
// Refuse to overwrite any prior run, including failed/incomplete evidence.
if (fs.existsSync(out) || fs.existsSync(logs)) throw Error('NX84 output already exists');
fs.mkdirSync(logs);
const controller = new AbortController();
const abort = signal => controller.abort(signal);
const onInt = () => abort('SIGINT'), onTerm = () => abort('SIGTERM');
process.on('SIGINT', onInt); process.on('SIGTERM', onTerm);
const report = { version: 1, node: process.version, requestedRunsPerMode: runs, startedAt: new Date().toISOString(),
  clocks: CLOCKS, oneDatabaseHeavyChildAtATime: true, records: [], failures: [], complete: false,
  measurements: 'Real performance.now deadlines and durations. Tree RSS samples at 100ms can miss short peaks; VmHWM per PID is also recorded. PGlite is not a concurrent production database or a GPU measurement.' };
const start = performance.now();
const save = () => fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
let reference;
save();
try {
  for (let iteration = 1; iteration <= runs && !controller.signal.aborted; iteration++) {
    for (const [mode, file, names] of [['original', CONSUMER, ORIGINAL_NAMES], ['regression', REGRESSION, REGRESSION_NAMES]]) {
      if (controller.signal.aborted) break;
      const ambient = CLOCKS[(iteration - 1) % CLOCKS.length];
      const result = await runFile({ file, ambient, signal: controller.signal });
      const prefix = `${mode}-${String(iteration).padStart(2,'0')}`;
      const stdoutFile = path.join(logs, prefix + '.tap'), stderrFile = path.join(logs, prefix + '.stderr');
      fs.writeFileSync(stdoutFile, result.stdout); fs.writeFileSync(stderrFile, result.stderr);
      const issues = problems(result, names), childRuns = mode === 'regression' ? nestedChildren(result.stdout) : [result];
      if (mode === 'regression' && childRuns.length !== 2) issues.push('expected two real payout consumer children');
      const children = [];
      for (const [i, child] of childRuns.entries()) {
        if (mode === 'regression') issues.push(...problems(child, [PAYOUT]).map(s => `payout child ${i}: ${s}`));
        let income;
        try {
          income = incomeObservation(child);
          const c = income.canonical;
          assert.equal(c.startDay, '2026-11-02'); assert.equal(c.settlementDay, c.startDay);
          assert.equal(c.earnedToday, 3500000); assert.equal(c.minutesWorkedToday, 150);
          assert.deepEqual(c.sources, [['job_wage',1750000],['job4_wage',1750000]]); assert.equal(c.completedSeconds, 9000);
          assert.equal(c.valid, true); assert.ok(c.money > 0); assert.ok(c.jobXp > 0);
          reference ??= c;
          assert.deepEqual(c, reference, 'canonical income differs between fresh processes');
        } catch (error) { issues.push(`income child ${i}: ${error.message}`); }
        children.push({ command: child.command, ambient: child.ambient, exit: child.exit, signal: child.signal, durationMs: child.durationMs,
          deadlineMs: child.deadlineMs, counts: child.counts, cases: child.cases, resources: child.resources, cleanup: child.cleanup,
          databaseLifecycle: child.trace.filter(t => ['db-open','db-close','exit'].includes(t.kind)), income });
        if (mode === 'regression') {
          fs.writeFileSync(path.join(logs, prefix + `-payout-${i}.tap`), child.stdout);
          fs.writeFileSync(path.join(logs, prefix + `-payout-${i}.stderr`), child.stderr);
        }
      }
      const { stdout, stderr, ...metadata } = result;
      report.records.push({ mode, iteration, ...metadata, stdoutFile, stderrFile, children, issues, ok: issues.length === 0 });
      if (issues.length) report.failures.push({ mode, iteration, issues });
      report.durationMs = performance.now() - start;
      save();
      console.log(`NX84_REPEAT ${mode} ${iteration}/${runs} exit=${result.exit} signal=${result.signal} tests=${result.counts.tests} ok=${issues.length === 0} ms=${Math.round(result.durationMs)}`);
    }
  }
} catch (error) {
  report.failures.push({ driverError: error.stack });
} finally {
  process.removeListener('SIGINT', onInt); process.removeListener('SIGTERM', onTerm);
  report.aborted = controller.signal.aborted;
  report.endedAt = new Date().toISOString(); report.durationMs = performance.now() - start;
  report.counts = Object.fromEntries(['original','regression'].map(mode => [mode, {
    attempted: report.records.filter(r => r.mode === mode).length,
    passed: report.records.filter(r => r.mode === mode && r.ok).length,
    failed: report.records.filter(r => r.mode === mode && !r.ok).length
  }]));
  report.complete = !report.aborted && report.records.length === runs * 2;
  report.ok = report.complete && report.failures.length === 0;
  report.canonical = reference;
  save();
  if (!report.ok) process.exitCode = 1;
}
