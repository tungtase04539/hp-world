import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {envSkip, gitHas} from '../../../helpers/env_gate.mjs';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const originals = JSON.parse(fs.readFileSync(new URL('./nx83_inventory.json', import.meta.url), 'utf8'));
// Follow the original, existing gate. On a trusted storage checkout this case
// is required to execute; the BOX's skip is never claimed as passing coverage.
const audioSha = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8')).storageSha;
originals['tests/pages/rel1_headers.test.mjs'][1].skip = envSkip('REL1 audio storage', {
  missing: [audioSha].filter(sha => !gitHas(sha + '^{commit}')).map(sha => `Git audio storage commit ${sha}`),
  owner: 'REL1', hint: 'restore the audio manifest storageSha object; keep the catalog-count assertions for E11',
}) || null;
export const regression = 'tests/pages/nx83_release_fixture_lifetime.test.mjs';
export const regressionNames = [
  'NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings',
  'NX83 independent real build outputs clean success, refusal and error siblings',
  'NX83 child assertion, early exit, absent result and late nonzero all fail the parent',
  'NX83 interruption fails the owned child and reaps descendants before scratch deletion',
].map(name => ({name, skip: null}));
export const probe = 'tests/pages/fixtures/nx83/nx83_build_probe.mjs';
export const probeNames = [{name: 'NX83 tiny real build success, refusal and owned output cleanup', skip: null}];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function nodeEnv(extra = {}) {
  return Object.fromEntries(Object.entries({...process.env, ...extra}).filter(([k]) =>
    !/^NODE_TEST_/i.test(k) && !/^(NODE_OPTIONS|NODE_V8_COVERAGE)$/i.test(k)));
}
function cleanGit(env) {
  return {...Object.fromEntries(Object.entries(env).filter(([k]) => !/^GIT_/i.test(k))),
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_SYSTEM: os.devNull};
}
function processes() {
  const result = [];
  try {
    for (const name of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(name)) continue;
      try {
        const stat = fs.readFileSync(`/proc/${name}/stat`, 'utf8'), a = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
        result.push({pid: +name, ppid: +a[1], group: +a[2], state: a[0], start: a[19], rss: +a[21] * 4096,
          command: fs.readFileSync(`/proc/${name}/cmdline`, 'utf8').replaceAll('\0', ' ').slice(0, 280)});
      } catch (error) { if (!['ENOENT', 'ESRCH', 'EACCES'].includes(error.code)) throw error; }
    }
    return result;
  } catch (error) { if (process.platform === 'linux') throw error; return null; }
}
function cgroup() {
  const row = {};
  for (const name of ['memory.current', 'memory.peak', 'memory.events', 'memory.max', 'cpu.max']) {
    try { row[name] = fs.readFileSync('/sys/fs/cgroup/' + name, 'utf8').trim(); }
    catch { row[name] = null; }
  }
  return row;
}
export function tapInventory(text) {
  const names = [...text.matchAll(/^(ok|not ok) \d+ - (.*?)(?: # SKIP(?: (.*))?)?$/gm)].map(([, status, name, skip], index) =>
    ({name, skip: skip ?? null, status, index}));
  const counts = Object.fromEntries([...text.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(([, k, v]) => [k, +v]));
  return {names, counts, plan: [...text.matchAll(/^1\.\.(\d+)$/gm)].map(m => +m[1])};
}
function readEvents(file, final = false) {
  if (!fs.existsSync(file)) return [];
  const source = fs.readFileSync(file, 'utf8'), end = source.lastIndexOf('\n') + 1;
  // A live writer may still own the final, unfinished record. Validate it once
  // every writer has closed; completed malformed records always fail now.
  if (final && end !== source.length) throw new Error('NX83 incomplete event record after child close');
  return source.slice(0, end).split('\n').filter(Boolean).map((line, index) => {
    try { return JSON.parse(line); }
    catch (error) { throw new Error(`NX83 invalid event record ${index + 1}: ${error.message}`, {cause: error}); }
  });
}
function sendGroup(pid, signal) {
  try { process.kill(process.platform === 'win32' ? pid : -pid, signal); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
}
function treeFor(tree, roots, seen) {
  if (!tree) return [];
  const ids = new Set(roots.filter(Boolean));
  for (const p of tree) if (seen.get(p.pid)?.start === p.start || roots.includes(p.group)) ids.add(p.pid);
  for (let size = -1; size !== ids.size;) {
    size = ids.size;
    for (const p of tree) if (ids.has(p.ppid)) ids.add(p.pid);
  }
  const owned = tree.filter(p => ids.has(p.pid));
  for (const p of owned) seen.set(p.pid, p);
  return owned;
}
async function reapKnown(seen) {
  const alive = () => (processes() || []).filter(p => seen.get(p.pid)?.start === p.start);
  const signal = value => {
    for (const p of alive()) {
      try { process.kill(p.pid, value); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  };
  signal('SIGTERM');
  const deadline = Date.now() + 4000; let killed = false;
  while (alive().length && Date.now() < deadline) {
    if (!killed && Date.now() >= deadline - 2000) { signal('SIGKILL'); killed = true; }
    await pause(20);
  }
  return {killed, remaining: alive()};
}
async function reapGroup(pid, close) {
  const active = () => (processes() || []).filter(p => p.group === pid);
  sendGroup(pid, 'SIGTERM');
  let killed = false;
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline && active().length) {
    if (!killed && Date.now() >= deadline - 2000) { sendGroup(pid, 'SIGKILL'); killed = true; }
    await pause(20);
  }
  await Promise.race([close, pause(1000).then(() => { throw new Error('NX83 child close/reaping deadline'); })]);
  return {killed, remaining: active()};
}

// Each invocation owns its process group and its entire TMPDIR, including outputs.
// TAP is evidence only after close: a result followed by nonzero exit is a failure.
export async function runTest(file, expected, {evidence, mode = 'isolated', hostile = false, gate = false,
  interrupt = false, control = '', observe = true, deadlineMs = 900_000, env: extra = {}} = {}) {
  if (!(deadlineMs > 0 && deadlineMs <= 900_000)) throw new Error('NX83 invalid child deadline');
  fs.mkdirSync(evidence, {recursive: true});
  const owned = fs.mkdtempSync(path.join(os.tmpdir(), 'nx83-run-'));
  const scratch = path.join(owned, 'scratch'); fs.mkdirSync(scratch);
  const eventsFile = path.join(evidence, 'events.jsonl'), tapFile = path.join(evidence, 'child.tap');
  fs.writeFileSync(eventsFile, '');
  const released = path.join(owned, 'complete');
  const splitReady = path.join(owned, 'event-ready'), splitRelease = path.join(owned, 'event-release');
  const env = nodeEnv({...extra, TMPDIR: scratch, TMP: scratch, TEMP: scratch,
    NX83_EVENTS: observe ? eventsFile : '', NX83_RELEASE: gate ? released : '', NX83_CONTROL: control,
    NX83_SPLIT_READY: observe ? splitReady : '', NX83_SPLIT_RELEASE: observe ? splitRelease : ''});
  if (hostile) {
    const config = path.join(owned, 'inherited.gitconfig');
    fs.writeFileSync(config, '[commit]\n\tgpgsign = true\n[gpg]\n\tprogram = /bin/false\n[core]\n\thooksPath = /nx83/absent-hooks\n');
    Object.assign(env, {GIT_CONFIG_GLOBAL: config, GIT_CONFIG_SYSTEM: config, GIT_CONFIG_NOSYSTEM: '0', GIT_INDEX_FILE: path.join(owned, 'foreign-index')});
  }
  const args = [...(observe ? ['--import', fileURLToPath(new URL('./nx83_observe.mjs', import.meta.url))] : []),
    '--test', '--test-concurrency=1', '--test-reporter=tap', file];
  const start = Date.now(), before = cgroup(), snapshots = [], samples = [], seen = new Map();
  let hold, held, holdClose, holdResult, holdError, child, closed, childError, result, abortReason, forced = false, gateSeen = false, splitSeen = false;
  const issues = [], output = [];
  try {
    if (mode === 'contended' && file !== regression) {
      const ready = path.join(owned, 'hold-ready'), release = path.join(owned, 'hold-release');
      hold = spawn(process.execPath, [fileURLToPath(new URL('./nx83_contention.mjs', import.meta.url)), ready, release],
        {cwd: ROOT, env: {...cleanGit(env), NX83_EVENTS: '', NX83_RELEASE: ''}, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
      let holdStderr = '';
      hold.stdout.on('data', d => { holdStderr += d; }); hold.stderr.on('data', d => { holdStderr += d; });
      holdClose = new Promise(resolve => { hold.once('error', e => { holdError = e.message; }); hold.once('close', (code, signal) => { holdResult = {code, signal, stderr: holdStderr}; resolve(); }); });
      const until = Date.now() + 30_000;
      while (!fs.existsSync(ready) && !holdResult && Date.now() < until) await pause(10);
      if (!fs.existsSync(ready)) throw new Error('NX83 small contention fixture did not reach its barrier: ' + JSON.stringify(holdResult || holdError));
      held = {...JSON.parse(fs.readFileSync(ready, 'utf8')), ready, release, heldAt: Date.now()};
    }
    child = spawn(process.execPath, args, {cwd: ROOT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
    child.stdout.on('data', b => output.push(b)); child.stderr.on('data', b => output.push(b));
    closed = new Promise(resolve => {
      child.once('error', e => { childError = e.message; });
      child.once('exit', (code, signal) => snapshots.push({event: 'runner-exit', pid: child.pid, code, signal, at: Date.now()}));
      child.once('close', (code, signal) => { result = {code, signal}; snapshots.push({event: 'runner-close', pid: child.pid, code, signal, at: Date.now()}); resolve(); });
    });
    let previousPids = '', lastSample = 0;
    while (!result) {
      const tree = processes();
      const ownedProcesses = treeFor(tree, [child.pid, hold?.pid], seen);
      const pids = ownedProcesses.map(p => p.pid).sort((a, b) => a - b).join(',');
      const resource = cgroup(), now = Date.now();
      if (pids !== previousPids) { snapshots.push({event: 'process-tree', at: now, processes: ownedProcesses}); previousPids = pids; }
      if (now - lastSample >= 250) {
        samples.push({at: now, rss: ownedProcesses.reduce((n, p) => n + p.rss, 0), ...resource}); lastSample = now;
      }
      if (resource['memory.current'] !== null && +resource['memory.current'] > 6656 * 1024 * 1024) abortReason = '6656 MiB exceeded';
      const events = readEvents(eventsFile), ready = events.find(e => e.type === 'gate-ready');
      if (!splitSeen && fs.existsSync(splitReady)) {
        const writer = JSON.parse(fs.readFileSync(splitReady, 'utf8'));
        const incomplete = !fs.readFileSync(eventsFile, 'utf8').endsWith('\n');
        const writerAlive = treeFor(processes(), [child.pid, hold?.pid], seen).some(p => p.pid === writer.pid);
        snapshots.push({event: 'split-observed', at: now, ...writer, incomplete, writerAlive, prefixRecords: events.length});
        if (!incomplete || !writerAlive) issues.push('event append barrier did not hold a live incomplete record');
        splitSeen = true; fs.writeFileSync(splitRelease, 'release\n');
      }
      if (ready && !gateSeen) {
        gateSeen = true;
        const barrierProcesses = treeFor(processes(), [child.pid, hold?.pid], seen);
        snapshots.push({event: 'barrier-observed', at: now, ...ready, inputExists: fs.existsSync(ready.repo),
          helperAlive: barrierProcesses.some(p => p.pid === ready.pid), processes: barrierProcesses});
        if (!fs.existsSync(ready.repo) || !barrierProcesses.some(p => p.pid === ready.pid)) issues.push('input/helper missing before child completion');
        if (interrupt) abortReason = 'controlled interruption';
        else fs.writeFileSync(released, 'release\n');
      }
      if (held && !held.overlapAt && events.some(e => e.type === 'git-start' && e.args.includes('ls-tree'))) {
        if (!fs.existsSync(held.repo)) issues.push('contention fixture deleted before overlap');
        held.overlapPid = child.pid; held.overlapAt = now;
      }
      if (now - start >= deadlineMs) abortReason = 'child deadline';
      if (abortReason) { const reaped = await reapGroup(child.pid, closed); forced ||= reaped.killed; issues.push(...reaped.remaining.map(p => 'unreaped pid ' + p.pid)); break; }
      await pause(20);
    }
    await closed;
    if (held && !held.releasedAt) { fs.writeFileSync(held.release, 'release\n'); held.releasedAt = Date.now(); }
    if (holdClose) {
      await Promise.race([holdClose, pause(5000).then(() => { if (!holdResult) throw new Error('NX83 contention child close deadline'); })]);
      if (holdResult?.code !== 0 || holdResult?.signal || holdError) issues.push('contention child failed: ' + JSON.stringify(holdResult || holdError));
      if (fs.existsSync(held.root)) issues.push('contention scratch leaked');
      if (!interrupt && !control && !held.overlapAt) issues.push('real release plan did not overlap the contention barrier');
    }
    const remaining = processes()?.filter(p => p.group === child.pid) || [];
    if (remaining.length) {
      issues.push('descendants survived runner close');
      const reaped = await reapGroup(child.pid, closed); forced ||= reaped.killed;
      issues.push(...reaped.remaining.map(p => 'unreaped pid ' + p.pid));
    }
  } catch (error) {
    issues.push(error.stack);
  } finally {
    if (child && !result) { const r = await reapGroup(child.pid, closed); forced ||= r.killed; }
    if (hold && (!holdResult || (processes() || []).some(p => p.group === hold.pid))) {
      const r = await reapGroup(hold.pid, holdClose); forced ||= r.killed;
      issues.push(...r.remaining.map(p => 'unreaped hold pid ' + p.pid));
    }
    const remaining = treeFor(processes(), [child?.pid, hold?.pid], seen);
    if (remaining.length) {
      issues.push('owned descendants survived close');
      const reaped = await reapKnown(seen); forced ||= reaped.killed;
      issues.push(...reaped.remaining.map(p => 'unreaped owned pid ' + p.pid));
    }
  }
  const text = Buffer.concat(output).toString('utf8'), inventory = tapInventory(text);
  let events = [];
  try { events = readEvents(eventsFile, true); }
  catch (error) { issues.push(error.stack); }
  fs.writeFileSync(tapFile, text);
  if (childError) issues.push(childError);
  if (result?.code !== 0 || result?.signal) issues.push('nonzero exit/signal');
  if (abortReason) issues.push(abortReason);
  if (forced) issues.push('forced kill');
  if (gate && !gateSeen) issues.push('completion barrier not visited');
  if (gate && !splitSeen) issues.push('event append barrier not visited');
  if (JSON.stringify(inventory.names.map(({name, skip}) => ({name, skip}))) !== JSON.stringify(expected)) issues.push('named-test/skip inventory mismatch');
  const skipped = expected.filter(n => n.skip !== null).length;
  if (inventory.counts.tests !== expected.length || inventory.counts.pass !== expected.length - skipped || inventory.counts.fail !== 0 ||
      inventory.counts.cancelled !== 0 || inventory.counts.todo !== 0 || inventory.counts.skipped !== skipped || inventory.plan.length !== 1 || inventory.plan[0] !== expected.length ||
      inventory.names.some(n => n.status !== 'ok')) issues.push('incomplete or failed TAP');
  const outputs = [...new Set(events.filter(e => e.type === 'output-check').map(e => e.target))];
  for (const target of outputs) if (!path.resolve(target).startsWith(scratch + path.sep)) issues.push('output outside absolute owned scratch: ' + target);
  const roots = events.filter(e => e.type === 'scratch-created').map(e => e.root);
  for (const root of roots) {
    const pending = new Set();
    for (const e of events) {
      if (!e.repo || !(e.repo === root || e.repo.startsWith(root + path.sep))) continue;
      const key = JSON.stringify([e.pid, e.args]);
      if (e.type === 'git-start') pending.add(key);
      if (e.type === 'git-close') pending.delete(key);
    }
    if (pending.size && !interrupt) issues.push('Git completion missing before fixture teardown: ' + root);
    const removed = events.findIndex(e => e.type === 'remove-start' && e.target === root);
    if (removed >= 0 && events.slice(removed + 1).some(e => e.type === 'git-close' && e.repo?.startsWith(root + path.sep))) issues.push('fixture removed before Git completion');
  }
  const leftovers = roots.filter(root => fs.existsSync(root));
  if (!interrupt && leftovers.length) issues.push('consumer scratch leaked: ' + leftovers.join(', '));
  snapshots.push({event: 'cleanup-start', at: Date.now(), runnerClosed: Boolean(result), leftovers});
  // Removal happens after close/reaping, including deliberately interrupted/error runs.
  fs.rmSync(owned, {recursive: true, force: true}); fs.rmSync(owned, {recursive: true, force: true});
  const leaks = treeFor(processes(), [child?.pid, hold?.pid], seen);
  if (leaks.length || fs.existsSync(owned)) issues.push('owned cleanup failed');
  const row = {file, mode, iteration: process.env.NX83_ITERATION || null, digest: process.env.NX83_DIGEST || null,
    ok: issues.length === 0, issues, command: [process.execPath, ...args], pid: child?.pid, ...result, durationMs: Date.now() - start,
    abortReason, forced, owned, scratch, roots, outputs, leftovers, leaks, held, gateSeen, splitSeen, inventory, tapFile,
    ownedPids: [...seen.values()],
    resources: {available: processes() !== null, before, after: cgroup(), maxTreeRss: samples.length ? Math.max(...samples.map(s => s.rss)) : null,
      maxMemoryCurrent: samples.length ? Math.max(...samples.map(s => +(s['memory.current'] || 0))) : null},
    tapSha256: createHash('sha256').update(text).digest('hex')};
  fs.writeFileSync(path.join(evidence, 'row.json'), JSON.stringify(row, null, 2) + '\n');
  fs.writeFileSync(path.join(evidence, 'lifetime.json'), JSON.stringify({snapshots, samples}, null, 2) + '\n');
  return row;
}
