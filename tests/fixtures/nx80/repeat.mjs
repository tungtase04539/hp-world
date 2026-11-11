import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { runFile, root, childEnv, assertPassed, deadline, until, processTree, cgroup } from './runner.mjs';
const originals = ['tests/ld_queue_server.test.mjs', 'tests/ld_queue_frontage.test.mjs'];
const regression = 'tests/nx80_queue_fixture_isolation.test.mjs';
function hashes() {
  const files = [...originals, regression, 'server/test/core_util.mjs', 'server/test/helpers/client.mjs', 'tests/net/register.mjs', 'tests/net/loader.mjs', ...fs.readdirSync(new URL('./', import.meta.url)).filter(n => /\.(?:mjs|json)$/.test(n)).map(n => 'tests/fixtures/nx80/' + n)];
  const byFile = Object.fromEntries(files.sort().map(file => [file, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')]));
  return { byFile, digest: crypto.createHash('sha256').update(JSON.stringify(byFile)).digest('hex') };
}
async function smallFixture(out, label) {
  const log = fs.openSync(path.join(out, label + '-contention.log'), 'w');
  const child = spawn(process.execPath, ['tests/fixtures/nx80/contention.mjs'], { cwd: root, env: childEnv(), stdio: ['ignore', log, log, 'ipc'] });
  fs.closeSync(log);
  const messages = [], lifecycle = [{ event: 'spawn', pid: child.pid }];
  let exited = false;
  const close = new Promise(resolve => child.once('close', (exit, signal) => { exited = true; lifecycle.push({ event: 'close', exit, signal }); resolve({ exit, signal }); }));
  child.once('exit', (exit, signal) => lifecycle.push({ event: 'exit', exit, signal }));
  child.on('message', message => messages.push(message));
  const resources = [];
  const timer = setInterval(() => {
    try {
      const status = fs.readFileSync(`/proc/${child.pid}/status`, 'utf8');
      resources.push({ at: Date.now(), pid: child.pid, rss: +(status.match(/^VmRSS:\s+(\d+)/m)?.[1] || 0) * 1024, cgroupCurrent: Number(fs.readFileSync('/sys/fs/cgroup/memory.current', 'utf8')) });
    } catch (error) { if (error.code !== 'ENOENT') resources.push({ unavailable: error.code }); }
  }, 100);
  let forced = false, ready;
  const release = async () => {
    if (child.connected) child.send({ event: 'release' });
    let status;
    try { status = await deadline(close, 'small fixture close', 10000); }
    catch {
      forced = true; child.kill('SIGTERM');
      try { status = await deadline(close, 'small fixture TERM reap', 3000); }
      catch { child.kill('SIGKILL'); status = await deadline(close, 'small fixture KILL reap', 3000); }
    } finally { clearInterval(timer); }
    const result = { pid: child.pid, messages, lifecycle, resources, forced, ...status };
    fs.writeFileSync(path.join(out, label + '-contention.json'), JSON.stringify(result, null, 2) + '\n');
    assert.equal(forced, false, 'small fixture forced termination fails');
    assert.equal(status.exit, 0, 'small fixture exit');
    assert.equal(status.signal, null);
    assert.ok(messages.some(m => m.event === 'stopped' && m.sockets === 0), 'small fixture completed stop');
    if (ready) await deadline(new Promise((resolve, reject) => {
      const socket = net.connect({ host: '127.0.0.1', port: ready.actualPort });
      socket.once('connect', () => { socket.destroy(); reject(new Error('small fixture port remains listening')); });
      socket.once('error', error => error.code === 'ECONNREFUSED' ? resolve() : reject(error));
    }), 'small fixture closed port', 2000);
    return result;
  };
  try {
    await until(() => { if (exited) throw new Error('small fixture exited before barrier'); return messages.some(m => m.event === 'ready'); }, 'small fixture explicit ready barrier', 30000);
    ready = messages.find(m => m.event === 'ready');
    assert.ok(ready.actualPort > 0 && ready.db.driver === 'pglite' && ready.db.directory === 'memory' && ready.db.id, 'actual small fixture identity');
  } catch (error) { try { await release(); } catch (cleanup) { throw new AggregateError([error, cleanup]); } throw error; }
  return { release, ready };
}
function childResults(directory) {
  const result = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...childResults(file));
    else if (entry.name === 'result.json') result.push(JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return result;
}
export async function repeat({ isolated, contended, out }) {
  assert.equal(isolated, 10, 'ten isolated iterations required');
  assert.equal(contended, 10, 'ten controlled-contention iterations required');
  const frozen = hashes(), startedAt = new Date().toISOString();
  const directory = path.resolve(out + '.d');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'frozen-hashes.json'), JSON.stringify(frozen, null, 2) + '\n');
  const rows = [], invocations = [], failures = [];
  let completed = false;
  const treeSamples = path.join(directory, 'matrix-resources.jsonl');
  const resources = { treeRssPeak: 0, cgroupCurrentPeak: 0, before: cgroup(), telemetryErrors: [] };
  const sample = () => {
    try {
      const members = processTree(process.pid), group = cgroup();
      if (!Array.isArray(members)) throw new Error('process-tree telemetry unavailable');
      resources.treeRssPeak = Math.max(resources.treeRssPeak, members.reduce((n, p) => n + p.rss, 0));
      resources.cgroupCurrentPeak = Math.max(resources.cgroupCurrentPeak, Number(group['memory.current']) || 0);
      fs.appendFileSync(treeSamples, JSON.stringify({ at: Date.now(), members, cgroup: group }) + '\n');
    } catch (error) { resources.telemetryErrors.push(error.message); }
  };
  const monitor = setInterval(sample, 100);
  sample();
  const write = () => fs.writeFileSync(out, JSON.stringify({ startedAt, updatedAt: new Date().toISOString(), hashes: frozen, resources: { ...resources, after: cgroup(), samples: treeSamples }, rows, invocations, failures, complete: completed }, null, 2) + '\n');
  write();
  try {
    for (const mode of ['isolated', 'contended']) {
      for (let iteration = 1; iteration <= 10; iteration++) {
        assert.deepEqual(hashes(), frozen, 'frozen test/helper/fixture bytes unchanged');
        const label = `${mode}-${String(iteration).padStart(2, '0')}`;
        const runOut = path.join(directory, label); fs.mkdirSync(runOut);
        let holder, small, result, failure;
        try {
          if (mode === 'contended') holder = await smallFixture(runOut, label);
          result = await runFile(regression, { out: runOut, label, extraEnv: { NX80_EVIDENCE: path.join(runOut, 'consumers') } });
          assertPassed(result);
        } catch (error) { failure = error; failures.push({ mode, iteration, message: error.message }); }
        finally {
          if (holder) { try { small = await holder.release(); } catch (error) { failure ||= error; failures.push({ mode, iteration, message: error.message }); } }
        }
        if (result) {
          const common = { mode, iteration, hashDigest: frozen.digest, barrier: holder?.ready || null, small: small ? path.join(runOut, label + '-contention.json') : null };
          invocations.push({ ...common, result: path.join(result.scratch, 'result.json'), ok: result.ok, exit: result.exit, signal: result.signal, durationMs: result.durationMs });
          rows.push({ ...common, file: regression, result: path.join(result.scratch, 'result.json'), ok: result.ok && !failure, command: result.command, exit: result.exit, signal: result.signal, names: result.names, counts: result.counts, durationMs: result.durationMs, pid: result.pid, rssPeak: result.rssPeak, memoryCurrentPeak: result.memoryCurrentPeak });
          const children = childResults(path.join(runOut, 'consumers'));
          for (const file of originals) {
            const fresh = children.filter(r => r.file === file && r.label === 'fresh');
            assert.equal(fresh.length, 1, 'one complete original in each regression iteration');
            const r = fresh[0];
            rows.push({ ...common, file, result: path.join(r.scratch, 'result.json'), ok: r.ok && !failure, command: r.command, exit: r.exit, signal: r.signal, names: r.names, counts: r.counts, durationMs: r.durationMs, pid: r.pid, rssPeak: r.rssPeak, memoryCurrentPeak: r.memoryCurrentPeak });
          }
        }
        write();
        console.log(JSON.stringify({ mode, iteration, seconds: result?.durationMs / 1000, ok: !failure, rows: rows.length, digest: frozen.digest }));
        if (failure) throw failure; // No retry-until-green or shortened matrix.
      }
    }
    for (const file of [...originals, regression]) for (const mode of ['isolated', 'contended']) {
      assert.equal(rows.filter(r => r.file === file && r.mode === mode && r.ok).length, 10);
    }
    assert.deepEqual(hashes(), frozen);
    assert.deepEqual(resources.telemetryErrors, []);
    assert.ok(resources.cgroupCurrentPeak <= 6656 * 1024 * 1024, 'cgroup memory includes tmpfs and all owned processes');
    completed = true;
  } finally { clearInterval(monitor); sample(); write(); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const value = flag => process.argv[process.argv.indexOf(flag) + 1];
  await repeat({ isolated: Number(value('--isolated')), contended: Number(value('--contended')), out: path.resolve(value('--out')) });
}
