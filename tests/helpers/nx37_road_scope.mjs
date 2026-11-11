import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {nearBuffer} from '../../tools/qa/cd12c/scope.mjs';

const roadIndices = [104, 406, 407, 590, 591, 592, 593];
const localizedExports = ['BRIDGE_WAYS', 'STREETS', 'INTERSECTIONS', 'MEDIANS'];
const sha256 = text => createHash('sha256').update(text).digest('hex');

// All inputs are explicit capture results or historical proof. No capture,
// filesystem access, mutation, or baseline refresh occurs in this checker.
export function assertRoadScope({historical, baseline, current, data, primitives, allowed, outsideBufferPin, outerPin}) {
  assert.deepEqual([...allowed], roadIndices, 'exact approved road indices');
  assert.equal(historical.captureCommit, outsideBufferPin.historicalRef, 'historical capture identity');
  assert.equal(baseline.buildingsFileSHA256, historical.buildingsFileSHA256, 'historical building-source provenance');
  assert.equal(outsideBufferPin.schema, 1, 'outside-buffer proof schema');
  assert.equal(outsideBufferPin.radiusM, 80, 'outside-buffer proof radius');

  assert.equal(data.ROADS_DT.length, baseline.entries.ROADS_DT.length, 'ROADS_DT length');
  assert.equal(current.entries.ROADS_DT.length, baseline.entries.ROADS_DT.length, 'ROADS_DT hash slots');
  assert.deepEqual(current.si, baseline.si, 'roadnet si must be retained even for retired entries');
  for (const [name, hash] of Object.entries(baseline.exports)) {
    if (name === 'ROADS_DT' || localizedExports.includes(name)) continue;
    assert.equal(current.exports[name], hash, `non-road export ${name}`);
  }
  for (let i = 0; i < data.ROADS_DT.length; i++) {
    if (!allowed.has(i)) assert.equal(current.entries.ROADS_DT[i], baseline.entries.ROADS_DT[i], `unapproved ROADS_DT[${i}]`);
  }
  for (const name of localizedExports) {
    assert.equal(current.entries[name].length, baseline.entries[name].length, `${name} length`);
    current.entries[name].forEach((hash, i) => {
      if (hash === baseline.entries[name][i]) return;
      const entry = data[name][i];
      const points = entry.pts || entry.p ||
        (Number.isFinite(entry.x) && Number.isFinite(entry.z) ? [[entry.x, entry.z]] : null) ||
        ((Array.isArray(entry) && typeof entry[0] === 'number') ? [entry] : entry);
      assert.ok(Array.isArray(points) && points.some(p => Array.isArray(p) && nearBuffer(p[0], p[1], 80)),
        `${name}[${i}] outside repaired ways`);
    });
  }

  for (const key of new Set([...Object.keys(current.tiles), ...Object.keys(baseline.tiles)])) {
    if (current.tiles[key] === baseline.tiles[key]) continue;
    const [x, z] = key.split(',').map(Number);
    let hit = false;
    for (let dx = 0; dx <= 450; dx += 15) for (let dz = 0; dz <= 450; dz += 15) {
      hit ||= nearBuffer(x * 450 + dx, z * 450 + dz, 95);
    }
    assert.ok(hit, `unexpected changed tile ${key}`);
  }

  const outer = {}, outside = {};
  for (const [key, rows] of Object.entries(primitives)) {
    outer[key] = rows.filter(row => row.points.some(([x, z]) => Math.hypot(x, z) > 1550))
      .map(row => row.hash).sort();
    // ANY outside vertex protects triangles crossing the 80 m boundary too.
    // Sorting a new hash array retains duplicates and leaves capture rows intact.
    const hashes = rows.filter(row => row.points.some(([x, z]) => !nearBuffer(x, z, 80)))
      .map(row => row.hash).sort();
    if (hashes.length) outside[key] = {count: hashes.length, sha256: sha256(JSON.stringify(hashes))};
  }
  assert.deepEqual(outer, outerPin, 'outer primitive pin beyond 1550 m');
  for (const key of new Set([...Object.keys(outside), ...Object.keys(outsideBufferPin.rows)])) {
    assert.deepEqual(outside[key], outsideBufferPin.rows[key], `outside 80 m primitive multiset ${key}`);
  }
  return {
    captureCommit: historical.captureCommit,
    historicalBuildingsFileSHA256: historical.buildingsFileSHA256,
    inputBuildingsFileSHA256: current.buildingsFileSHA256,
    outsideBuckets: Object.keys(outside).length,
    outsidePrimitives: Object.values(outside).reduce((n, row) => n + row.count, 0),
  };
}

// NX79: lifecycle of the existing capture's nested runner. The checker above
// remains synchronous and takes exactly the same explicit proof inputs.
const e3Names = [
  'E3 scope: export and road-index contracts remain local',
  'E3 scope: changed mesh tiles intersect only the permitted buffers',
  'E3 scope: no changed primitive vertex crosses radius 1550 m',
];
export async function runRoadScopeChild({
  args = ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap',
    'tests/net/traffic_cd12c_mapdata_scope.test.mjs'],
  expectedNames = e3Names, signal, onResult, env: overrides = {},
} = {}) {
  assert.equal(args.some(arg => /^--test-(?:name-pattern|skip-pattern|only)(?:=|$)/.test(arg)), false, 'child argv cannot filter tests');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx37-child-'));
  const env = Object.fromEntries(Object.entries({...process.env, ...overrides}).filter(([key]) =>
    !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS' && key !== 'NX37_CHILD_DIR'));
  env.NX37_CHILD_DIR = directory;
  const command = [process.execPath, '--import', pathToFileURL(fileURLToPath(new URL('../net/fixtures/nx79/child-owner.mjs', import.meta.url))).href, ...args];
  fs.writeFileSync(path.join(directory, 'input.json'), JSON.stringify({directory, owner: process.pid, command}));
  let stdout = '', stderr = '', child, code, exitSignal, spawnError, reason, forced = false;
  let closeResolve, stopFailedResolve, terminationCode;
  const stopFailed = new Promise(resolve => { stopFailedResolve = resolve; });
  const closed = new Promise(resolve => { closeResolve = resolve; });
  const started = Date.now();
  let childExited = false;
  const workers = () => {
    const file = path.join(directory, 'workers.jsonl');
    if (!fs.existsSync(file)) return [];
    return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  };
  const alive = pid => {
    try { process.kill(pid, 0); return true; } catch (error) { if (error.code === 'ESRCH') return false; throw error; }
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const liveWorkers = () => workers().filter(e => e.type === 'start' && e.pid !== child?.pid && alive(e.pid));
  const send = (pid, sig) => { try { process.kill(pid, sig); } catch (error) { if (error.code !== 'ESRCH') throw error; } };
  let stopping;
  const stop = why => {
    reason ||= why;
    if (stopping) return stopping;
    stopping = (async () => {
      // Terminate the workers first so their controller can reap them and
      // drain the real TAP streams. No process outside this invocation is used.
      for (const worker of liveWorkers()) send(worker.pid, 'SIGTERM');
      const grace = Date.now() + 750;
      while (child && !childExited && Date.now() < grace) await wait(10);
      if (child && !childExited) child.kill('SIGTERM');
      const deadline = Date.now() + 1000;
      while ((child && !childExited || liveWorkers().length) && Date.now() < deadline) {
        for (const worker of liveWorkers()) send(worker.pid, 'SIGTERM');
        await wait(10);
      }
      if (child && !childExited || liveWorkers().length) {
        forced = true;
        for (const worker of liveWorkers()) send(worker.pid, 'SIGKILL');
        if (child && !childExited) child.kill('SIGKILL');
      }
      await Promise.race([closed, wait(1000).then(() => { throw Error('NX37 child close exceeded teardown bound'); })]);
      const reapUntil = Date.now() + 1000;
      while (liveWorkers().length && Date.now() < reapUntil) await wait(10);
      assert.equal(liveWorkers().length, 0, 'NX37 child workers must be reaped');
    })();
    stopping.catch(stopFailedResolve);
    return stopping;
  };
  const aborted = () => { void stop(new Error('NX37 child aborted', {cause: signal?.reason})); };
  const terminated = () => { terminationCode = 143; void stop(new Error('NX37 owner terminated')); };
  const interrupted = () => { terminationCode = 130; void stop(new Error('NX37 owner interrupted')); };
  let timer;
  let result;
  try {
    child = spawn(command[0], command.slice(1), {cwd: fileURLToPath(new URL('../../', import.meta.url)), env,
      stdio: ['ignore', 'pipe', 'pipe']});
    child.once('error', error => { spawnError = error; });
    child.once('exit', () => { childExited = true; });
    child.once('close', (status, sig) => { code = status; exitSignal = sig; closeResolve(); });
    const append = key => chunk => {
      if (key === 'stdout') stdout += chunk; else stderr += chunk;
      if (stdout.length + stderr.length > 4 * 1024 * 1024) void stop(new Error('NX37 child output limit exceeded'));
    };
    child.stdout.on('data', append('stdout')); child.stderr.on('data', append('stderr'));
    process.once('SIGTERM', terminated); process.once('SIGINT', interrupted);
    signal?.addEventListener('abort', aborted, {once: true});
    timer = setTimeout(() => { void stop(new Error('NX37 child deadline exceeded')); }, 100_000);
    if (signal?.aborted) aborted();
    const teardownError = await Promise.race([closed.then(() => null), stopFailed]);
    if (teardownError) throw teardownError;
    if (stopping) await stopping;
    // close belongs to the controller; independently require every recorded
    // worker to have exited before releasing its per-invocation input tree.
    if (liveWorkers().length) await stop(new Error('NX37 child left unfinished workers'));
    const journal = workers();
    const names = [...stdout.matchAll(/^ok \d+ - (.+)$/gm)].map(match => match[1]);
    result = {status: code, error: spawnError, pid: child.pid, command, directory, code, signal: exitSignal, durationMs: Date.now() - started,
      forced, reason: reason?.message ?? null, workers: journal, names, stdout, stderr};
    assert.ifError(spawnError);
    assert.ifError(reason);
    assert.equal(forced, false, 'NX37 child forced teardown');
    assert.equal(code, 0, `existing production-capture scope test failed; exit ${code}, signal ${exitSignal}:\n${stdout}\n${stderr}`);
    assert.equal(exitSignal, null, `existing capture child signal ${exitSignal}`);
    assert.match(stdout, new RegExp(`# tests ${expectedNames.length}\\b`), 'complete child TAP named-test inventory');
    assert.match(stdout, /# skipped 0\b/);
    assert.match(stdout, new RegExp(`# pass ${expectedNames.length}\\b`));
    assert.match(stdout, /# fail 0\b/);
    assert.match(stdout, /# cancelled 0\b/);
    assert.match(stdout, /# todo 0\b/);
    assert.match(stdout, new RegExp(`^1\\.\\.${expectedNames.length}$`, 'm'));
    assert.doesNotMatch(stdout, /^not ok |^ok .*# (?:SKIP|TODO)\b/gm);
    assert.deepEqual(names, expectedNames, 'complete child named-test inventory');
    assert.equal(journal.filter(e => e.type === 'start').length, journal.filter(e => e.type === 'exit').length,
      'every child worker must record exit');
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', aborted);
    process.removeListener('SIGTERM', terminated); process.removeListener('SIGINT', interrupted);
    fs.rmSync(directory, {recursive: true, force: true});
    if (result) onResult?.(result);
    if (terminationCode) process.exit(terminationCode);
  }
}
