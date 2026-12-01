import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { startChild, TEST_COMMAND } from './process.mjs';

const argv = process.argv.slice(2);
const option = key => { const i = argv.indexOf('--' + key); return i < 0 ? undefined : argv[i + 1]; };
const runs = Number(option('runs') || 20);
const output = option('out');
if (!Number.isInteger(runs) || runs < 1 || !output) throw Error('Usage: repeat.mjs --runs 20 --out <json>');
const out = path.resolve(output), detailRoot = path.join(path.dirname(out), 'repeat-details');
const inventory = JSON.parse(fs.readFileSync(new URL('./inventory.json', import.meta.url), 'utf8'));
const expected = inventory.cases.map(c => c.name);
const started = performance.now();
const report = { command: [process.execPath, ...process.argv.slice(1)], node: process.version, runsRequested: runs,
  commandPerRun: [process.execPath, ...TEST_COMMAND], inventory: expected, results: [], runsCompleted: 0, passes: 0, failures: 0,
  limitations: 'Local CPU functional evidence. Child self-report maxRSS plus 25ms /proc HWM sampling; aggregate simultaneous RSS and peaks between samples are not measured. No retries; each result is a fresh process.' };
fs.mkdirSync(detailRoot, { recursive: true });
const persist = () => fs.writeFileSync(out, JSON.stringify({ ...report, durationMs: performance.now() - started }, null, 2) + '\n');
persist();
let active, aborted = false;
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
  aborted = true;
  if (active?.child.pid) {
    try { process.kill(process.platform === 'win32' ? active.child.pid : -active.child.pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  }
});
try {
  for (let i = 1; i <= runs && !aborted; i++) {
    const dir = path.join(detailRoot, String(i).padStart(2, '0'));
    const scratch = path.join(dir, 'scratch');
    const evidence = path.join(dir, 'children');
    fs.mkdirSync(scratch, { recursive: true });
    active = startChild(TEST_COMMAND, { deadlineMs: 120000, env: { NX88_RUN_ROOT: scratch, NX88_EVIDENCE_DIR: evidence } });
    const observed = await active.done;
    active = null;
    fs.writeFileSync(path.join(dir, 'regression.tap'), observed.stdout + observed.stderr);
    const names = [...observed.stdout.matchAll(/^(?:not )?ok \d+ - (NX88-[^\r\n]+)/gm)].map(m => m[1]);
    const count = key => Number(new RegExp('^# ' + key + ' (\\d+)$', 'm').exec(observed.stdout)?.[1] ?? NaN);
    const counts = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(k => [k, count(k)]));
    const caseFiles = fs.existsSync(evidence) ? fs.readdirSync(evidence).filter(p => p.endsWith('.json')).map(p => JSON.parse(fs.readFileSync(path.join(evidence, p), 'utf8'))) : [];
    const cleanupObserved = caseFiles.length === expected.length && caseFiles.every(r => r.state === 'complete' && r.cleanup?.rootRemoved && r.cleanup?.allChildrenReaped);
    const remaining = fs.readdirSync(scratch);
    const scratchCleanBeforeFallback = remaining.length === 0;
    fs.rmSync(scratch, { recursive: true, force: true });
    const inventoryMatches = JSON.stringify(names) === JSON.stringify(expected);
    const ok = observed.exit === 0 && !observed.signal && !observed.timedOut && !observed.spawnError && inventoryMatches && counts.tests === expected.length && counts.pass === expected.length && counts.fail === 0 && counts.cancelled === 0 && counts.skipped === 0 && counts.todo === 0 && cleanupObserved && scratchCleanBeforeFallback;
    report.results.push({ iteration: i, mode: 'actual-consumer-regression', ...observed, counts, names, inventoryMatches,
      childObservationFiles: caseFiles.length, cleanupObserved, scratchCleanBeforeFallback, remainingBeforeFallback: remaining,
      scratchRemoved: !fs.existsSync(scratch), ok });
    report.runsCompleted++;
    report[ok ? 'passes' : 'failures']++;
    persist();
    process.stdout.write(`NX88_REPEAT iteration=${i} exit=${observed.exit} signal=${observed.signal || '-'} pass=${counts.pass} fail=${counts.fail} cases=${counts.tests} cleanup=${Number(cleanupObserved && scratchCleanBeforeFallback)} ok=${Number(ok)} ms=${Math.round(observed.durationMs)}\n`);
  }
} finally {
  if (active) await active.terminate();
  report.aborted = aborted;
  report.resources = process.resourceUsage();
  report.ok = !aborted && report.runsCompleted === runs && report.passes === runs;
  persist();
}
if (!report.ok) process.exitCode = 1;
