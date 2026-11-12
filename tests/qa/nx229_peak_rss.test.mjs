import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {TEST_RSS_SCHEMA, summarize, runCli} from '../../tools/qa/test_peak_rss.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const tool = path.join(repo, 'tools/qa/test_peak_rss.mjs');
const fixture = fileURLToPath(new URL('./fixtures/nx229/tree.mjs', import.meta.url));
const MiB = 1024 * 1024;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const temporary = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx229-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
};
const run = (dir, command, options = []) => {
  const out = path.join(dir, 'report.json');
  const result = spawnSync(process.execPath, [tool, '--out', out, '--interval-ms', '30',
    '--deadline-s', '15', ...options, '--', ...command], {
    cwd: repo, encoding: 'utf8', timeout: 40000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  return {...result, report: JSON.parse(fs.readFileSync(out, 'utf8'))};
};
function alive(pid) {
  if (process.platform === 'linux') {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      return !/^Z\b/.test(stat.slice(stat.lastIndexOf(')') + 2));
    } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  }
  const result = spawnSync('ps', ['-p', String(pid), '-o', 'state='], {encoding: 'utf8', timeout: 2000});
  assert.ifError(result.error);
  return result.status === 0 && result.stdout.trim() !== '' && !result.stdout.trim().startsWith('Z');
}
async function assertDead(pids) {
  const until = Date.now() + 3000;
  while (pids.some(alive) && Date.now() < until) await pause(50);
  assert.deepEqual(pids.filter(alive), [], 'independent process check found a surviving descendant');
}
function schema(report) {
  assert.equal(report.schema, TEST_RSS_SCHEMA);
  assert.deepEqual(report.measure, {source: 'process-tree-sample', unit: 'bytes', value: report.treePeakBytes});
  assert.equal(report.platform, process.platform);
  assert.equal(report.node, process.version);
  assert.equal(report.intervalMs, 30);
  assert.ok(report.samples.count >= 2);
  assert.ok(report.samples.medianGapMs >= 0);
  assert.ok(report.samples.maxGapMs >= report.samples.medianGapMs);
  assert.ok(report.samples.firstAtMs <= report.launchAtMs, 'sampling must precede command release');
  assert.ok(report.gaps.every(gap => gap.gapMs > 4 * report.intervalMs));
  assert.equal(report.gaps.length > 0, report.samples.maxGapMs > 4 * report.intervalMs);
  assert.ok(report.treePeakAtMs >= 0 && report.treePeakAtMs <= report.wallMs);
  assert.ok(report.perPidPeaks.length > 0 && report.perPidPeaks.length <= 10);
  assert.ok(report.perPidPeaks.every(p => p.command.length <= 160 && p.peakBytes > 0 && p.start));
  assert.deepEqual(report.survivors, []);
  assert.equal(report.cgroup, process.platform === 'darwin' ? null : report.cgroup);
  for (const [key, value] of Object.entries(report)) {
    if (key !== 'command') assert.ok(!JSON.stringify(value).includes(repo), 'report must omit checkout absolute paths');
  }
}

test('NX229 300 MiB random grandchild drives the tree peak', t => {
  const dir = temporary(t);
  const {status, stderr, report} = run(dir, [process.execPath, fixture, 'memory', dir, '300'], ['--label', 'large']);
  assert.equal(status, 0, stderr);
  schema(report);
  assert.equal(report.label, 'large');
  assert.ok(report.treePeakBytes >= 200 * MiB, JSON.stringify(report));
  assert.equal(report.peakPid.pid, Number(fs.readFileSync(path.join(dir, 'allocation.pid'), 'utf8')));
  t.diagnostic(`large tree peak ${(report.treePeakBytes / MiB).toFixed(2)} MiB, peak PID ${report.peakPid.pid}`);
  assert.equal(report.rusageChildMaxBytes, null);
  assert.deepEqual(report.exit, {code: 0, signal: null});
});

test('NX229 same tree with 20 MiB stays below 150 MiB', t => {
  const dir = temporary(t);
  const {status, report} = run(dir, [process.execPath, fixture, 'memory', dir, '20']);
  assert.equal(status, 0);
  schema(report);
  assert.ok(report.treePeakBytes < 150 * MiB, String(report.treePeakBytes / MiB));
  t.diagnostic(`control tree peak ${(report.treePeakBytes / MiB).toFixed(2)} MiB`);
});

test('NX229 deadline kills the process group and the detached session', async t => {
  const dir = temporary(t);
  const {status, report} = run(dir, [process.execPath, fixture, 'leak', dir], ['--deadline-s', '2']);
  assert.equal(status, 124);
  assert.equal(report.timedOut, true);
  schema(report);
  await assertDead(JSON.parse(fs.readFileSync(path.join(dir, 'children.json'), 'utf8')));
});

test('NX229 normal exit also cleans descendants that ignore TERM', async t => {
  const dir = temporary(t);
  const {status, report} = run(dir, [process.execPath, fixture, 'normal-leak', dir], ['--deadline-s', '25']);
  assert.equal(status, 0);
  assert.deepEqual(report.exit, {code: 0, signal: null});
  assert.deepEqual(report.survivors, []);
  await assertDead(JSON.parse(fs.readFileSync(path.join(dir, 'children.json'), 'utf8')));
});

for (const signal of ['SIGINT', 'SIGTERM']) test(`NX229 ${signal} cleans both kinds of grandchild and writes JSON`, async t => {
  const dir = temporary(t), out = path.join(dir, 'report.json');
  const child = spawn(process.execPath, [tool, '--out', out, '--deadline-s', '15', '--',
    process.execPath, fixture, 'leak', dir], {cwd: repo, stdio: 'ignore'});
  const result = new Promise(resolve => child.once('exit', (code, exitSignal) => resolve({code, signal: exitSignal})));
  const watchdog = setTimeout(() => child.kill('SIGKILL'), 20000);
  t.after(() => clearTimeout(watchdog));
  const until = Date.now() + 8000;
  while (!fs.existsSync(path.join(dir, 'children.json')) && Date.now() < until) await pause(25);
  assert.ok(fs.existsSync(path.join(dir, 'children.json')), 'fixture must be running before interrupt');
  await pause(200); // Allow the detached child's ancestry to be sampled.
  child.kill(signal);
  assert.deepEqual(await result, {code: signal === 'SIGINT' ? 130 : 143, signal: null});
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(report.timedOut, false);
  assert.deepEqual(report.survivors, []);
  await assertDead(JSON.parse(fs.readFileSync(path.join(dir, 'children.json'), 'utf8')));
});

test('NX229 preserves exit codes, runs without a shell, and bounds both captured tails', t => {
  const dir = temporary(t), literal = 'value with spaces; literal';
  const {status, report} = run(dir, [process.execPath, '-e',
    'process.stdout.write("a".repeat(100000)+process.argv[2]+process.argv[1]);process.stderr.write("b".repeat(100000)+process.argv[3]+"tail");process.exitCode=7',
    literal, dir, pathToFileURL(dir).href]);
  assert.equal(status, 7);
  assert.equal(report.exit.code, 7);
  assert.ok(report.stdout.endsWith(literal));
  assert.ok(report.stderr.endsWith('tail'));
  assert.ok(!report.stdout.includes(repo));
  assert.ok(!report.stderr.includes(repo));
  for (const stream of ['stdout', 'stderr']) {
    assert.ok(Buffer.byteLength(report[stream]) <= 65536);
    assert.equal(report[stream + 'Truncated'], true);
  }
  assert.equal(fs.existsSync(path.join(dir, 'report.json.tmp')), false);
});

test('NX229 spawn errors produce exit 2 and an atomic error report', t => {
  const dir = temporary(t);
  const {status, report} = run(dir, ['nx229-command-that-does-not-exist']);
  assert.equal(status, 2);
  assert.match(report.error, /ENOENT/);
  assert.deepEqual(report.survivors, []);
});

// This injects a failure of the native ps sampler; Linux uses the proc sampler.
if (process.platform === 'darwin') test('NX229 sampling errors still TERM, wait, KILL and verify detached descendants', async t => {
  const dir = temporary(t), bin = path.join(dir, 'bin'), out = path.join(dir, 'report.json');
  fs.mkdirSync(bin);
  const proxy = new URL('./fixtures/nx229/ps_proxy.mjs', import.meta.url);
  fs.writeFileSync(path.join(bin, 'ps'), `#!${process.execPath}\nimport ${JSON.stringify(proxy.href)};\n`, {mode: 0o755});
  // Exercise the ps sampler on both CI platforms, then fail only the full census.
  // Targeted identity checks remain available for cleanup after that failure.
  const script = `import {runCli} from ${JSON.stringify(pathToFileURL(tool).href)};process.exitCode=await runCli(process.argv.slice(1),'darwin');`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script, '--',
    '--out', out, '--interval-ms', '30', '--deadline-s', '15', '--', process.execPath, fixture, 'leak', dir], {
    cwd: repo, encoding: 'utf8', timeout: 25000, env: {...process.env,
      PATH: bin + path.delimiter + process.env.PATH, NX229_PS_COUNT: path.join(dir, 'count'), NX229_REAL_PS: '/bin/ps'},
  });
  assert.ifError(result.error);
  assert.equal(result.status, 2, result.stderr);
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.match(report.error, /intentional sampling failure/);
  assert.ok(report.cleanupMs >= 1900, 'sampling failure must retain the TERM grace period');
  assert.ok(report.samplingErrors.length > 0);
  assert.deepEqual(report.survivors, []);
  await assertDead(JSON.parse(fs.readFileSync(path.join(dir, 'children.json'), 'utf8')));
});

test('NX229 rusage explicitly parses platform units', t => {
  const dir = temporary(t);
  const {status, report} = run(dir, [process.execPath, '-e', 'setTimeout(()=>{},100)'], ['--rusage']);
  assert.equal(status, 0);
  if (!fs.existsSync('/usr/bin/time')) {
    assert.equal(report.rusageChildMaxBytes, null);
    assert.equal(report.rusage, null);
    assert.match(report.rusageUnavailable, /absent/);
    return;
  }
  assert.ok(report.rusageChildMaxBytes > MiB);
  assert.equal(report.rusage.source, process.platform === 'darwin' ? 'darwin-time-l' : 'gnu-time-v');
  assert.equal(report.rusage.unit, process.platform === 'darwin' ? 'bytes' : 'KiB');
});

test('NX229 preserves the signal when the command terminates itself', t => {
  const dir = temporary(t);
  const {status, report} = run(dir, [process.execPath, '-e', 'process.kill(process.pid,"SIGTERM")']);
  assert.equal(status, 143);
  assert.deepEqual(report.exit, {code: null, signal: 'SIGTERM'});
  assert.deepEqual(report.survivors, []);
});

test('NX229 Provides and pure summary rank by peak without changing reports', t => {
  const source = fs.readFileSync(tool, 'utf8');
  for (const pattern of [/export const TEST_RSS_SCHEMA\s*=\s*['"]hp-test-rss\/1['"]/, /export function summarize\(/, /process-tree-sample/]) {
    assert.match(source, pattern);
  }
  assert.equal(TEST_RSS_SCHEMA, 'hp-test-rss/1');
  const reports = [20, 90, 40].map((treePeakBytes, i) => ({schema: TEST_RSS_SCHEMA, label: 'file-' + i,
    command: ['node', 'file-' + i], treePeakBytes, peakPid: {pid: i + 1, command: 'node'},
    rusageChildMaxBytes: null, wallMs: 100, exit: {code: 0, signal: null}, timedOut: false,
    stdout: '# tests 3\n# pass 2\n# fail 0\n# skipped 1\nok 3 - optional asset # SKIP missing fixture\n', stderr: ''}));
  reports[1].stdout = '\uFE63 optional asset (0.1ms) # missing fixture\n\u2139 tests 3\n\u2139 pass 2\n\u2139 fail 0\n\u2139 skipped 1\n';
  const before = JSON.stringify(reports), summary = summarize(reports);
  assert.deepEqual(summary.rankings.map(row => row.treePeakBytes), [90, 40, 20]);
  assert.equal(JSON.stringify(reports), before);
  assert.equal(summary.rankings[0].testCounts.skipped, 1);
  assert.ok(summary.rankings[0].skips.some(skip => skip.reason === 'missing fixture'));
  assert.ok(summary.rankings[1].skips.some(skip => skip.reason === 'missing fixture'));
  const dir = temporary(t), input = path.join(dir, 'input');
  fs.mkdirSync(input);
  reports.forEach((report, i) => fs.writeFileSync(path.join(input, i + '.json'), JSON.stringify(report)));
  const out = path.join(dir, 'summary.json');
  const result = spawnSync(process.execPath, [tool, '--summarize', input, '--out', out], {
    cwd: repo, encoding: 'utf8', timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), summary);
  assert.match(result.stdout, /\| Rank \|/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['input', 'summary.json']);
});

test('NX229 win32 is explicitly unsupported (injected guard; suite targets Linux and darwin)', async t => {
  const dir = temporary(t), out = path.join(dir, 'report.json');
  assert.equal(await runCli(['--out', out, '--', 'never-run'], 'win32'), 2);
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.match(report.error, /unsupported platform/);
  assert.equal(report.platform, 'win32');
  assert.deepEqual(report.survivors, []);
  assert.equal(await runCli([], 'win32'), 2, 'the platform guard precedes argument validation');
});
