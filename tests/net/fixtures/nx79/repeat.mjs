// Repeat complete originals through NX79's real consumer schedule, without retries.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createGzip} from 'node:zlib';
import {finished} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const option = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const isolated = Number(option('--isolated') ?? 10), contended = Number(option('--contended') ?? 10);
const output = path.resolve(option('--out') ?? path.join(os.tmpdir(), 'nx79-repeats.json'));
assert.ok(Number.isInteger(isolated) && isolated >= 0 && Number.isInteger(contended) && contended >= 0);
const outDir = path.dirname(output);
fs.mkdirSync(outDir, {recursive: true});
const inventory = JSON.parse(fs.readFileSync(new URL('./inventory.json', import.meta.url)));
const fixtureDir = fileURLToPath(new URL('./', import.meta.url));
const files = ['tests/net/nx37_road_scope.test.mjs', 'tests/helpers/nx37_road_scope.mjs',
  'tests/net/nx79_road_scope_lifetime.test.mjs', ...fs.readdirSync(fixtureDir).sort().map(p => 'tests/net/fixtures/nx79/' + p)];
const hash = b => createHash('sha256').update(b).digest('hex');
const freeze = () => files.map(file => ({file, sha256: hash(fs.readFileSync(path.join(root, file)))}));
const hashes = freeze(), digest = hash(JSON.stringify(hashes));
fs.writeFileSync(path.join(outDir, 'freeze.json'), JSON.stringify({digest, files: hashes}, null, 2) + '\n');
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS'));
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const cgroup = () => Object.fromEntries(['memory.current', 'memory.peak', 'memory.max', 'memory.events'].map(name =>
  [name, read('/sys/fs/cgroup/' + name)?.trim() ?? null]));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { if (error.code === 'ESRCH') return false; throw error; } };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const save = value => fs.writeFileSync(output, JSON.stringify(value, null, 2) + '\n');
const results = {startedAt: new Date().toISOString(), node: process.version, root, digest, hashes,
  modes: {isolated, contended}, telemetry: {intervalMs: 100, rss: 'sum of owned process-tree RSS (shared pages may be counted twice)',
    cgroup: 'container memory.current includes tmpfs; memory.peak is cumulative since container creation; events are before/after',
    unavailable: fs.existsSync('/proc/self/stat') ? [] : ['process-tree RSS']}, rows: []};
save(results);
function inventoryOf(file, expected) {
  const text = fs.readFileSync(file, 'utf8');
  const names = [...text.matchAll(/^ok \d+ - (.+)$/gm)].map(m => m[1]);
  assert.deepEqual(names, expected, `${file}: full names in original order`);
  const counts = {};
  for (const key of ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']) {
    const found = [...text.matchAll(new RegExp(`^# ${key} (\\d+)\\s*$`, 'gm'))];
    assert.equal(found.length, 1, `${file}: one complete ${key} summary`);
    counts[key] = Number(found[0][1]);
  }
  assert.deepEqual(counts, {tests: expected.length, pass: expected.length, fail: 0, cancelled: 0, skipped: 0, todo: 0});
  assert.doesNotMatch(text, /^not ok |^ok .*# (?:SKIP|TODO)\b/gm);
  assert.match(text, new RegExp(`^1\\.\\.${expected.length}$`, 'm'));
  return {tap: file, names, counts};
}

for (const [mode, count] of [['isolated', isolated], ['contended', contended]]) for (let iteration = 1; iteration <= count; iteration++) {
  assert.deepEqual(freeze(), hashes, 'frozen sources changed; no mixed revisions');
  const rowDir = path.join(outDir, 'matrix', mode + '-' + String(iteration).padStart(2, '0'));
  fs.mkdirSync(rowDir, {recursive: true});
  const row = {mode, iteration, digest, startedAt: new Date().toISOString(), command: [process.execPath,
    '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap',
    'tests/net/nx79_road_scope_lifetime.test.mjs'], cgroupBefore: cgroup(), processEvents: []};
  const known = new Map();
  let companion, companionClosed, heavy, heavyClosed, timeout, timer, killTimer, forced = false, maxRss = 0, maxCurrent = 0;
  const stream = fs.createWriteStream(path.join(rowDir, 'resources.jsonl.gz'));
  const gzip = createGzip(); gzip.pipe(stream);
  const journal = new Map();
  function sample() {
    if (!fs.existsSync('/proc/self/stat')) return;
    const all = [];
    for (const dir of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(dir)) continue;
      const stat = read('/proc/' + dir + '/stat'); if (!stat) continue;
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      all.push({pid: Number(dir), ppid: Number(fields[1]), state: fields[0], startTicks: fields[19],
        rss: Number(fields[21]) * 4096, argv: read('/proc/' + dir + '/cmdline')?.split('\0').filter(Boolean)});
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const proc of all) if (known.has(proc.ppid) && !known.has(proc.pid)) {
        known.set(proc.pid, proc.startTicks); changed = true;
      }
    }
    const owned = all.filter(p => known.has(p.pid) && (!known.get(p.pid) || known.get(p.pid) === p.startTicks));
    const present = new Set(owned.map(p => p.pid));
    for (const proc of owned) if (!journal.has(proc.pid)) {
      journal.set(proc.pid, proc); row.processEvents.push({type: 'observed-start', at: Date.now(), ...proc});
    }
    for (const [pid, proc] of journal) if (!present.has(pid) && !proc.exited) {
      proc.exited = true; row.processEvents.push({type: 'observed-exit', pid, at: Date.now()});
    }
    const rss = owned.reduce((n, p) => n + p.rss, 0), cg = cgroup();
    maxRss = Math.max(maxRss, rss); maxCurrent = Math.max(maxCurrent, Number(cg['memory.current'] || 0));
    gzip.write(JSON.stringify({at: Date.now(), rss, owned, cgroup: cg}) + '\n');
  }
  const startChild = (args, options) => {
    const child = spawn(args[0], args.slice(1), {cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], ...options});
    known.set(child.pid, null);
    const closed = new Promise((resolve, reject) => {
      child.once('error', reject); child.once('close', (code, signal) => resolve({code, signal}));
    });
    return {child, closed};
  };
  const start = Date.now();
  try {
    if (mode === 'contended') {
      const dir = path.join(rowDir, 'contention'); fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, 'input.json'), JSON.stringify({owner: process.pid}));
      const command = [process.execPath, fileURLToPath(new URL('./contention.mjs', import.meta.url)), dir];
      ({child: companion, closed: companionClosed} = startChild(command));
      companion.stdout.resume(); companion.stderr.resume();
      const until = Date.now() + 5000;
      while (!fs.existsSync(path.join(dir, 'ready.json')) && Date.now() < until) await wait(10);
      assert.ok(fs.existsSync(path.join(dir, 'ready.json')), 'small fixture reaches explicit barrier');
      row.contention = {command, directory: dir, ...JSON.parse(fs.readFileSync(path.join(dir, 'ready.json')))};
      assert.equal(row.contention.pid, companion.pid);
      assert.equal(alive(companion.pid), true);
    }
    const log = fs.openSync(path.join(rowDir, 'regression.tap'), 'w');
    ({child: heavy, closed: heavyClosed} = startChild(row.command, {env: {...env, NX79_OUT: rowDir}, stdio: ['ignore', log, log]}));
    fs.closeSync(log); row.pid = heavy.pid;
    timeout = setTimeout(() => {
      forced = true; heavy.kill('SIGTERM');
      killTimer = setTimeout(() => { heavy.kill('SIGKILL'); }, 2000);
    }, 235_000);
    sample(); timer = setInterval(sample, 100);
    row.exit = await heavyClosed;
    clearTimeout(timeout); clearTimeout(killTimer);
    assert.equal(forced, false, 'deadline is a failing row, never a pass');
    assert.deepEqual(row.exit, {code: 0, signal: null});
    row.files = [{file: 'tests/net/nx79_road_scope_lifetime.test.mjs',
      ...inventoryOf(path.join(rowDir, 'regression.tap'), inventory['tests/net/nx79_road_scope_lifetime.test.mjs'])}];
    const sessions = fs.readdirSync(rowDir).filter(p => p.startsWith('nx79-success-'));
    assert.equal(sessions.length, 1, 'one full original per row');
    const session = path.join(rowDir, sessions[0]);
    for (const [file, tap] of [['tests/net/nx37_road_scope.test.mjs', 'original.tap'],
      ['tests/net/traffic_cd12c_mapdata_scope.test.mjs', 'consumer.tap']]) {
      row.files.push({file, ...inventoryOf(path.join(session, tap), inventory[file])});
    }
    row.workerEvents = [];
    row.scratchOwnership = [];
    row.negativeControls = [];
    for (const name of fs.readdirSync(rowDir).filter(p => /^nx79-(?:success|abort)-/.test(p))) {
      const directory = path.join(rowDir, name);
      const resultFile = path.join(directory, 'result.json');
      if (!fs.existsSync(resultFile)) {
        const failure = JSON.parse(fs.readFileSync(path.join(directory, 'failure.json')));
        const leaks = failure.events.filter(e => e.type === 'start' && e.role === 'leak-worker');
        assert.equal(leaks.length, 1, 'only the deliberately live control may omit a result');
        assert.match(failure.message, /owned workers still awaiting exit/);
        assert.deepEqual(failure.live, [leaks[0].pid], 'control failed while its owned worker was alive');
        assert.equal(alive(leaks[0].pid), false, 'negative-control cleanup reaped the worker');
        row.negativeControls.push({directory, pid: leaks[0].pid, reaped: true});
        row.workerEvents.push(...failure.events);
        continue;
      }
      const data = JSON.parse(fs.readFileSync(resultFile));
      assert.deepEqual(data.live, []); assert.deepEqual(data.scratch, []);
      row.workerEvents.push(...data.events, ...data.childResults.flatMap(c => c.workers));
      row.scratchOwnership.push(...data.events.filter(e => e.type === 'scratch-created' || e.type === 'nested-command'));
    }
    assert.equal(row.negativeControls.length, 1, 'one live-worker negative control per regression');
    if (companion) {
      assert.equal(alive(companion.pid), true, 'small fixture remains at barrier throughout the heavy original');
      fs.writeFileSync(path.join(row.contention.directory, 'release'), 'owner released\n');
      assert.deepEqual(await companionClosed, {code: 0, signal: null});
      assert.equal(fs.existsSync(path.join(row.contention.directory, 'input.json')), false);
      assert.equal(fs.existsSync(path.join(row.contention.directory, 'ready.json')), false);
      fs.rmSync(row.contention.directory, {recursive: true});
      row.contention.reaped = true;
    }
    sample();
    const live = [...journal.values()].filter(p => !p.exited && alive(p.pid));
    assert.deepEqual(live, [], 'every owned process is reaped');
    assert.deepEqual(freeze(), hashes, 'no code edits during the matrix');
    row.status = 'pass';
  } catch (error) {
    row.status = 'fail'; row.error = error.stack;
    process.exitCode = 1;
  } finally {
    clearInterval(timer); clearTimeout(timeout); clearTimeout(killTimer);
    // Cleanup only descendants tracked for this row; forced cleanup fails it.
    for (const proc of [...journal.values()].reverse()) if (!proc.exited && alive(proc.pid)) {
      forced = true; try { process.kill(proc.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
    if (heavy && heavy.exitCode === null && heavy.signalCode === null) { forced = true; heavy.kill('SIGTERM'); }
    if (companion && companion.exitCode === null && companion.signalCode === null) { forced = true; companion.kill('SIGTERM'); }
    if (heavyClosed) await heavyClosed;
    if (companionClosed) await companionClosed;
    if (forced) { row.status = 'fail'; row.forced = true; process.exitCode = 1; }
    sample(); gzip.end(); await finished(stream);
    row.durationMs = Date.now() - start; row.maxProcessTreeRSS = maxRss;
    row.maxCgroupCurrent = maxCurrent; row.cgroupAfter = cgroup();
    const limit = Number(row.cgroupAfter['memory.max']);
    if (limit && maxCurrent > limit) { row.status = 'fail'; row.memoryLimitExceeded = true; process.exitCode = 1; }
    results.rows.push(row); save(results);
    console.log(JSON.stringify({mode, iteration, digest, status: row.status, durationMs: row.durationMs, maxProcessTreeRSS: maxRss, maxCgroupCurrent: maxCurrent}));
  }
}
results.completedAt = new Date().toISOString();
results.summary = Object.fromEntries(Object.keys(inventory).map(file => [file,
  Object.fromEntries(['isolated', 'contended'].map(mode => [mode, results.rows.filter(r => r.mode === mode && r.status === 'pass' && r.files?.some(f => f.file === file)).length]))]));
save(results);
assert.equal(results.rows.filter(r => r.status !== 'pass').length, 0, 'all prescribed rows must pass; no retries');
