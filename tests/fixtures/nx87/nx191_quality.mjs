// Bounded evidence runner for QUALITY-15. Use from the repository root:
// node tests/fixtures/nx87/nx191_quality.mjs load base|final
// node tests/fixtures/nx87/nx191_quality.mjs regress base|final|controls
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const instrument = fileURLToPath(new URL('./nx191_instrument.mjs', import.meta.url));
const out = process.env.NX191_OUT || '/Users/macstudio/hp-world-work/jobs-out/NX191';
const [action, revision] = process.argv.slice(2);
assert.ok(['load', 'regress'].includes(action));
assert.ok(['base', 'final', 'controls'].includes(revision));
fs.mkdirSync(out, {recursive: true});
const running = new Set();
let interrupted = false;
function kill(child, signal = 'SIGTERM') {
  try { process.kill(-child.pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; }
}
const stop = () => { interrupted = true; for (const child of running) kill(child); };
process.on('SIGTERM', stop); process.on('SIGINT', stop); process.on('SIGALRM', stop);

async function run(command, args, {cwd = root, env = {}, timeoutMs = 110_000} = {}) {
  assert.equal(interrupted, false, 'evidence runner interrupted; do not start another child');
  const started = performance.now();
  const child = spawn(command, args, {cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: {...process.env, NX191_OUT: out, NX191_BASE: revision === 'base' ? '1' : '0', ...env}});
  running.add(child);
  let stdout = '', stderr = '', timedOut = false;
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  child.stdout.on('data', data => { stdout += data; });
  child.stderr.on('data', data => { stderr += data; });
  let forced;
  const timer = setTimeout(() => { timedOut = true; kill(child); forced = setTimeout(() => kill(child, 'SIGKILL'), 1500); }, timeoutMs);
  try {
    const status = await new Promise((resolve, reject) => {
      child.once('error', reject); child.once('close', (code, signal) => resolve({code, signal}));
    });
    return {command: [command, ...args], cwd, ...status, timedOut, durationMs: performance.now() - started, stdout, stderr};
  } finally { clearTimeout(timer); clearTimeout(forced); running.delete(child); }
}
const tests = [
  'tests/net/roadprobe.test.mjs', 'server/test/safety_filter.test.js',
  'tests/nx87_overlap_fixture_contract.test.mjs', 'tests/v2/nx33_photo_prepare.test.mjs',
  'tests/v2/nx162_boundary_audit.test.mjs', 'tests/fixtures/nx87/supervise.py',
];
function testCommand(file, pattern) {
  const server = file.startsWith('server/');
  return {args: ['--import', instrument, ...(!server ? ['--import', './tests/net/register.mjs'] : []),
    '--test', '--test-reporter=tap', '--test-concurrency=1', ...(pattern ? ['--test-name-pattern', pattern] : []),
    server ? file.slice(7) : file], cwd: server ? path.join(root, 'server') : root};
}
function save(label, result) {
  const log = path.join(out, label + '.tap');
  fs.writeFileSync(log, result.stdout + '\n' + result.stderr);
  const {stdout, stderr, ...record} = result;
  return {...record, log, diagnostics: stdout.split('\n').filter(line => /^# (\{|NX162)/.test(line)),
    failures: [...stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map(match => match[1]),
    skipped: Number(stdout.match(/^# skipped (\d+)/m)?.[1] ?? 0)};
}

async function load() {
  const siblings = [], siblingExits = [];
  const jsonl = path.join(out, 'load_' + revision + '.jsonl');
  fs.writeFileSync(jsonl, '');
  const started = performance.now();
  try {
    await Promise.all(Array.from({length: os.availableParallelism()}, () => new Promise((resolve, reject) => {
      const sibling = spawn(process.execPath, ['-e', "process.stdout.write('ready\\n');for(;;){}"],
        {cwd: root, detached: true, stdio: ['ignore', 'pipe', 'ignore']});
      running.add(sibling); siblings.push(sibling);
      siblingExits.push(new Promise(done => sibling.once('close', done)));
      const timer = setTimeout(() => reject(Error('busy sibling did not become ready')), 15_000);
      sibling.once('error', reject);
      sibling.stdout.once('data', () => { clearTimeout(timer); sibling.stdout.resume(); resolve(); });
    })));
    for (let iteration = 1; iteration <= 5; iteration++) for (const file of tests) {
      const remainingMs = 690_000 - (performance.now() - started);
      assert.ok(!interrupted && remainingMs > 0, 'load evidence ownership budget exhausted');
      let result;
      if (file.endsWith('.py')) {
        const owned = fs.mkdtempSync(path.join(out, 'supervisor-load-'));
        const metadata = path.join(owned, 'process.json');
        try {
          result = await run('python3', [revision === 'base' ? path.join(out, 'base-source', file) : path.join(root, file),
            '3000', metadata, process.execPath, '-e', 'setTimeout(()=>{},100)'], {timeoutMs: Math.min(8000, remainingMs)});
          if (fs.existsSync(metadata)) result.stdout += '\n' + fs.readFileSync(metadata, 'utf8');
        } finally { fs.rmSync(owned, {recursive: true, force: true}); }
      } else {
        const command = testCommand(file);
        result = await run(process.execPath, command.args, {cwd: command.cwd,
          env: {NX162_EVIDENCE_ROOT: out}, timeoutMs: Math.min(file.includes('nx87') ? 115_000 : 110_000, remainingMs)});
      }
      const row = {revision, iteration, file, siblings: siblings.length, ...save(`load-${revision}-${iteration}-${path.basename(file)}`, result)};
      fs.appendFileSync(jsonl, JSON.stringify(row) + '\n');
      process.stdout.write(JSON.stringify({iteration, file, code: result.code, durationMs: result.durationMs}) + '\n');
    }
  } finally {
    for (const sibling of siblings) kill(sibling);
    await Promise.all(siblingExits);
    for (const sibling of siblings) running.delete(sibling);
    fs.writeFileSync(path.join(out, 'load-' + revision + '-cleanup.json'), JSON.stringify({
      siblings: siblings.map(child => child.pid), allClosed: true, durationMs: performance.now() - started,
    }, null, 2) + '\n');
  }
}

async function regress() {
  const calibrationPath = path.join(out, 'calibration.json');
  if (!fs.existsSync(calibrationPath)) {
    const {createRoadProbe} = await import('../../../js/roadprobe.js');
    const {ROADS_DT} = await import('../../../js/mapdata.js');
    const {compileSteady, measureCpu} = await import('../../net/helpers/steady_performance.mjs');
    for (let warm = 0; warm < 3; warm++) createRoadProbe(ROADS_DT);
    compileSteady(createRoadProbe, () => createRoadProbe(ROADS_DT));
    const cleanCpuMs = Array.from({length: 5}, () => measureCpu(() => createRoadProbe(ROADS_DT)).us / 1000);
    const cleanBuildMs = Math.min(...cleanCpuMs);
    fs.writeFileSync(calibrationPath, JSON.stringify({cleanCpuMs, cleanBuildMs,
      transientCpuMs: 150 - cleanBuildMs + 10, persistentCpuMs: Math.max(60, 150 - cleanBuildMs + 10)}, null, 2) + '\n');
  }
  const calibration = JSON.parse(fs.readFileSync(calibrationPath, 'utf8'));
  const cases = revision === 'controls' ? [
    {name: 'road-every-build', file: tests[0], pattern: 'dựng lưới', schedule: 'road-persistent', cpu: calibration.persistentCpuMs},
    {name: 'safety-every-message', file: tests[1], pattern: '^speed:', schedule: 'safety-cpu'},
  ] : [
    {name: 'road-first-build', file: tests[0], pattern: 'dựng lưới', schedule: 'road-transient', cpu: calibration.transientCpuMs},
    {name: 'safety-scheduler-wait', file: tests[1], pattern: '^speed:', schedule: 'safety-stall'},
    {name: 'nx33-delayed-retry', file: tests[3], pattern: '^NX33 readiness timeout during content load', schedule: 'retry-delay'},
    {name: 'nx87-delayed-start', file: tests[2], pattern: '^deadline and abort reap', schedule: 'probe-delay'},
  ];
  const rows = [];
  const attempts = revision === 'controls' ? 1 : 5;
  for (const item of cases) for (let iteration = 1; iteration <= attempts; iteration++) {
    const command = testCommand(item.file, item.pattern);
    const events = path.join(out, `events-${revision}-${item.name}-${iteration}.jsonl`);
    fs.writeFileSync(events, '');
    const result = await run(process.execPath, command.args, {cwd: command.cwd, timeoutMs: revision === 'controls' ? 120_000 : 30_000,
      env: {NX191_SCHEDULE: item.schedule, NX191_EVENTS: events, NX191_ROAD_CPU_MS: String(item.cpu ?? '')}});
    const row = {name: item.name, iteration, events, ...save(`regress-${revision}-${item.name}-${iteration}`, result)};
    const injected = fs.readFileSync(events, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    if (item.schedule.startsWith('road-')) {
      const cpu = injected.filter(row => row.kind === 'road-cpu');
      assert.equal(cpu.length, item.schedule === 'road-transient' || revision === 'base' ? 1 : 5, events);
      assert.ok(cpu.every(row => row.actualMs >= row.requestedMs), events);
    } else if (item.schedule.startsWith('safety-')) {
      const summary = injected.find(row => row.kind === 'message-summary');
      assert.equal(summary?.messages, 7700, events);
      if (item.schedule === 'safety-stall') assert.equal(summary.stalls, 193, events);
      else assert.ok(summary.messageCpuMs >= summary.messages * 1.1, events);
    } else if (item.schedule === 'retry-delay') {
      assert.ok(injected.some(row => row.kind === 'retry-delay' && row.ms === 75), events);
    } else if (item.schedule === 'probe-delay') {
      assert.ok(result.stdout.includes('}, 650);'), row.log);
    }
    rows.push(row);
    process.stdout.write(JSON.stringify({name: item.name, iteration, code: result.code, durationMs: result.durationMs}) + '\n');
  }
  const aggregate = revision === 'base' ? 'base-red.tap' : revision === 'final' ? 'final.tap' : 'cpu-controls.tap';
  fs.writeFileSync(path.join(out, aggregate), rows.map(row => '# ' + row.name + ' attempt=' + row.iteration + '\n' + fs.readFileSync(row.log, 'utf8')).join('\n'));
  fs.writeFileSync(path.join(out, 'regress-' + revision + '.json'), JSON.stringify(rows, null, 2) + '\n');
  for (const row of rows) {
    assert.equal(row.timedOut, false, row.log); assert.equal(row.skipped, 0, row.log);
    assert.equal(row.code, revision === 'final' ? 0 : 1, row.log);
  }
}

try { if (action === 'load') await load(); else await regress(); }
finally {
  stop();
  for (const name of ['SIGTERM', 'SIGINT', 'SIGALRM']) process.removeListener(name, stop);
}
