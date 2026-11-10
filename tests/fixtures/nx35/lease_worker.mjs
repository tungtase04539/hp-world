import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import childProcess, { spawn } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.env.NX35_ROOT);
const helper = process.env.NX35_HELPER;
const cwd = fileURLToPath(new URL('../../../', import.meta.url));
const script = fileURLToPath(import.meta.url);
const scenario = process.argv[2];
assert.equal(path.resolve(os.tmpdir()), root);
for (const key of ['TMP', 'TEMP', 'TMPDIR', 'LOCALAPPDATA']) assert.equal(path.resolve(process.env[key]), root);
const inside = target => {
  const rel = path.relative(root, path.resolve(String(target)));
  assert.ok(rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel), `outside private root: ${target}`);
};
const originals = Object.fromEntries(['mkdirSync', 'writeFileSync', 'rmSync', 'renameSync', 'utimesSync'].map(k => [k, fs[k].bind(fs)]));
let mutations = 0;
for (const key of Object.keys(originals)) fs[key] = (...args) => {
  inside(args[0]);
  if (key === 'renameSync') inside(args[1]);
  mutations++;
  return originals[key](...args);
};
// Trap every production lock/override/server-marker read as well as all writes.
for (const key of ['readFileSync', 'statSync', 'lstatSync', 'existsSync', 'readdirSync']) {
  const original = fs[key].bind(fs);
  fs[key] = (...args) => {
    if (typeof args[0] === 'string' && /hpworld[_/\\]/.test(args[0])) inside(args[0]);
    return original(...args);
  };
}
const beats = new Set();
const realInterval = globalThis.setInterval;
const realClear = globalThis.clearInterval;
const realTimeout = globalThis.setTimeout;
let fastServer = false;
globalThis.setInterval = (fn, ms, ...args) => {
  if (ms !== 60000) return realInterval(fn, ms, ...args);
  const timer = { fn, unref() {} }; beats.add(timer); return timer;
};
globalThis.clearInterval = timer => { if (!beats.delete(timer)) realClear(timer); };
globalThis.setTimeout = (fn, ms, ...args) => realTimeout(fn, fastServer && ms === 15000 ? 5 : ms, ...args);
if (scenario === 'cli-entry') {
  // Execute the real CLI entry point with bounded subprocesses. No production
  // test API is needed; this adapter only supplies local process/time limits.
  const nativeSpawn = childProcess.spawn;
  childProcess.spawn = (cmd, args, options) => nativeSpawn(cmd, args, { ...options, cwd, timeout: 8000, windowsHide: true });
  syncBuiltinESMExports();
  process.argv = [process.execPath, fileURLToPath(helper), ...process.argv.slice(3)];
}
const api = await import(helper);
for (const p of [api.GPU_SLOTS_OVERRIDE, api.SERVER_LIVE]) inside(p);
const lock = (gpu = 'igpu', n = 1) => path.join(root, gpu === 'dgpu' ? 'hpworld_gpu_dgpu.lock' : 'hpworld_gpu.lock') + (n === 1 ? '' : `.${n}`);
for (const gpu of ['igpu', 'dgpu']) for (const n of [1, 2]) inside(lock(gpu, n));
const ownerPath = dir => path.join(dir, 'owner.txt');
const owner = dir => fs.readFileSync(ownerPath(dir), 'utf8');
const token = dir => /(?:^|\s)token=([^\s]+)/.exec(owner(dir))?.[1];
const record = (pid = process.pid, generation = randomUUID()) => `fixture pid=${pid} token=${generation} at=${new Date().toISOString()}`;
const makeOwner = (dir, text = record(), age = 0) => {
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(ownerPath(dir), text);
  if (age) { const t = new Date(Date.now() - age); fs.utimesSync(dir, t, t); }
};
const remove = dir => { inside(dir); fs.rmSync(dir, { recursive: true, force: true }); };
const park = dir => { const dest = `${dir}.parked.${randomUUID()}`; fs.renameSync(dir, dest); return dest; };
const replace = (dir, text = record()) => { park(dir); makeOwner(dir, text); return text; };
const sleep = ms => new Promise(r => realTimeout(r, ms));
const envKey = gpu => gpu === 'dgpu' ? 'HPWORLD_GPU_LOCK_DGPU' : 'HPWORLD_GPU_LOCK';
function inherit(dir, pid = process.pid, generation = token(dir), withDir = false, gpu = 'igpu') {
  const key = envKey(gpu);
  process.env[key] = String(pid);
  if (generation === undefined) delete process.env[key + '_TOKEN']; else process.env[key + '_TOKEN'] = generation;
  if (withDir) process.env[key + '_DIR'] = dir; else delete process.env[key + '_DIR'];
}
const clearInheritance = () => {
  for (const key of Object.keys(process.env)) if (/^HPWORLD_GPU_LOCK/i.test(key)) delete process.env[key];
};
const children = new Set();
function launch(mode = 'holder', extra = {}, args = []) {
  const child = spawn(process.execPath, [script, mode, ...args], {
    cwd, env: { ...process.env, ...extra }, timeout: 12000, windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  children.add(child);
  child.messages = []; child.out = ''; child.err = '';
  child.on('message', m => child.messages.push(m));
  child.stdout.on('data', x => { child.out += x; });
  child.stderr.on('data', x => { child.err += x; });
  child.done = new Promise((resolve, reject) => { child.on('error', reject); child.on('close', (code, signal) => resolve({ code, signal })); });
  return child;
}
async function message(child, type) {
  const end = Date.now() + 7000;
  for (;;) {
    const at = child.messages.findIndex(m => m.type === type);
    if (at >= 0) return child.messages.splice(at, 1)[0];
    assert.equal(child.exitCode, null, `child exited: ${child.err}`);
    if (Date.now() > end) throw Error(`IPC timeout: ${type}; ${child.err}`);
    await sleep(10);
  }
}
async function stop(child) {
  if (child.exitCode === null && child.signalCode === null) child.kill();
  await child.done; children.delete(child);
}
async function finish(child) {
  child.send({ action: 'release' });
  assert.equal((await child.done).code, 0, child.err); children.delete(child);
}
async function held(extra = {}) {
  const child = launch('holder', extra); const info = await message(child, 'ready'); return { child, ...info };
}
async function timedOut(promise) { await assert.rejects(promise, /gpulock:/); }

async function run() {
  if (scenario === 'holder') {
    const start = process.env.NX35_BARRIER === '1' ? new Promise(resolve => process.once('message', m => {
      assert.equal(m.action, 'go'); resolve();
    })) : Promise.resolve();
    process.send({ type: 'started' });
    await start;
    const rel = await api.acquireGpu('isolated holder', 5000);
    process.send({ type: 'ready', dir: rel.lockDir, token: token(rel.lockDir), pid: process.pid });
    process.on('message', m => {
      if (m.action === 'release') { rel(); rel(); process.exit(0); }
      if (m.action === 'exit') process.exit(m.code || 17);
      if (m.action === 'signal') process.emit(m.signal);
    });
    return false;
  }
  if (scenario === 'cli-leaf') {
    const key = envKey(api.GPU_SLOT());
    assert.match(process.env[key + '_TOKEN'], /^[\da-f-]{32,}$/);
    inside(process.env[key + '_DIR']);
    const rel = await api.acquireGpu('nested CLI leaf', 2000);
    assert.ok(rel.lockDir.endsWith(path.join('child', 'child')));
    rel(); process.exit(23);
  }
  if (scenario === 'release' || scenario === 'heartbeat') {
    const rel = await api.acquireGpu('A', 1000);
    inside(rel.lockDir);
    const b = replace(rel.lockDir);
    makeOwner(path.join(rel.lockDir, 'child'));
    const childText = owner(path.join(rel.lockDir, 'child'));
    if (scenario === 'heartbeat') {
      const t = new Date(Date.now() - 300000); fs.utimesSync(rel.lockDir, t, t);
      const before = fs.statSync(rel.lockDir).mtimeMs;
      for (const beat of [...beats]) beat.fn();
      assert.equal(fs.statSync(rel.lockDir).mtimeMs, before, 'A heartbeat must not touch B');
    }
    rel(); rel();
    assert.ok(fs.existsSync(rel.lockDir), 'B must still exist after A.release()');
    assert.equal(owner(rel.lockDir), b);
    assert.equal(owner(path.join(rel.lockDir, 'child')), childText);
    assert.equal(beats.size, 0);
  } else if (scenario === 'contracts') {
    const source = fs.readFileSync(fileURLToPath(helper), 'utf8');
    for (const re of [/^export async function acquireGpu\(/m, /^export const GPU_SLOT\b/m, /^export function gpuSlots\(/m, /^export function gpuChromeArgs\(/m, /^export function gpuWaitPollMs\(/m, /^export const GPU_SLOTS_OVERRIDE\b/m, /^export const SERVER_LIVE\b/m]) assert.ok(re.test(source), re.source);
    for (const name of ['acquireGpu', 'GPU_SLOT', 'gpuSlots', 'gpuChromeArgs', 'gpuWaitPollMs']) assert.equal(typeof api[name], 'function');
    assert.equal(api.GPU_SLOT(), 'igpu'); assert.equal(api.gpuSlots(), 1);
    assert.equal(api.gpuWaitPollMs('350'), 350);
    assert.deepEqual(api.gpuChromeArgs('dgpu'), ['--force_high_performance_gpu', '--hpw-slot=dgpu']);
    assert.deepEqual(api.gpuChromeArgs(), ['--force_low_power_gpu', '--hpw-slot=igpu']);
    const rel = await api.acquireGpu(); assert.equal(typeof rel, 'function'); assert.equal(rel.lockDir, lock());
    assert.match(token(rel.lockDir), /^[\da-f-]{32,}$/); const a = token(rel.lockDir); rel();
    const next = await api.acquireGpu(); assert.notEqual(token(next.lockDir), a);
    const old = new Date(Date.now() - 60000); fs.utimesSync(next.lockDir, old, old);
    for (const beat of [...beats]) beat.fn();
    assert.ok(fs.statSync(next.lockDir).mtimeMs > old.getTime(), 'owned generation still receives its heartbeat');
    next();
    assert.ok(!fs.existsSync(lock()));
  } else if (scenario === 'listeners') {
    const events = ['exit', 'SIGINT', 'SIGTERM'];
    const outsider = () => {};
    for (const e of events) process.on(e, outsider);
    const baseline = events.map(e => process.listenerCount(e));
    for (let i = 0; i < 48; i++) {
      const rel = await api.acquireGpu(`cycle ${i}`, 1000, i % 2 ? 'dgpu' : 'igpu');
      assert.deepEqual(events.map(e => process.listenerCount(e)), baseline.map(n => n + 1));
      if (i % 3 === 0) replace(rel.lockDir);
      rel(); rel();
      assert.deepEqual(events.map(e => process.listenerCount(e)), baseline, `cycle ${i}`);
      for (const e of events) assert.ok(process.listeners(e).includes(outsider));
      remove(rel.lockDir);
    }
    assert.equal(beats.size, 0);
    const a = await api.acquireGpu('independent A', 1000, 'igpu');
    const b = await api.acquireGpu('independent B', 1000, 'dgpu');
    const bListeners = events.map(e => process.listeners(e).at(-1));
    a(); assert.deepEqual(events.map(e => process.listenerCount(e)), baseline.map(n => n + 1));
    events.forEach((e, i) => assert.ok(process.listeners(e).includes(bListeners[i])));
    b(); assert.deepEqual(events.map(e => process.listenerCount(e)), baseline);
    console.log(`LISTENERS cycles=48 baseline=${baseline} final=${events.map(e => process.listenerCount(e))} timers=${beats.size}`);
    for (const e of events) process.removeListener(e, outsider);
  } else if (scenario === 'reap-race' || scenario === 'reap-refresh') {
    const dir = lock(); makeOwner(dir, record(process.pid), 4 * 3600000);
    const originalRename = fs.renameSync;
    let injected = false, b;
    fs.renameSync = (from, to, ...args) => {
      if (path.resolve(from) === dir && !injected) {
        injected = true;
        if (scenario === 'reap-race') b = replace(dir);
        else { b = owner(dir); const now = new Date(); fs.utimesSync(dir, now, now); }
      }
      return originalRename(from, to, ...args);
    };
    try { await timedOut(api.acquireGpu('delayed reaper', 0)); }
    finally { fs.renameSync = originalRename; }
    assert.ok(injected, 'production retirement must be exercised');
    assert.equal(owner(dir), b, 'replacement/fresh generation survives delayed reap');
  } else if (scenario === 'reap-policy') {
    const dead = launch('pid-only'); await dead.done; children.delete(dead);
    for (const [text, age] of [[record(dead.pid), 0], [`legacy pid=${dead.pid}`, 0], ['unparseable legacy record', 21 * 60000], [record(process.pid), 4 * 3600000]]) {
      makeOwner(lock(), text, age);
      const rel = await api.acquireGpu('reaper', 1000); assert.notEqual(owner(lock()), text); rel();
    }
    makeOwner(lock(), 'missing identity'); fs.unlinkSync(ownerPath(lock()));
    const expired = new Date(Date.now() - 21 * 60000); fs.utimesSync(lock(), expired, expired);
    const absent = await api.acquireGpu('expired unreadable identity', 1000); assert.ok(token(absent.lockDir)); absent();
    makeOwner(lock(), record()); await timedOut(api.acquireGpu('fresh live', 0));
    remove(lock()); makeOwner(lock(), 'fresh malformed'); await timedOut(api.acquireGpu('fresh malformed', 0));
  } else if (scenario === 'tokens') {
    makeOwner(lock()); const a = token(lock());
    inherit(lock(), process.pid, a + '-stale');
    await timedOut(api.acquireGpu('bad token', 0));
    inherit(lock(), process.pid, ''); await timedOut(api.acquireGpu('empty supplied token', 0));
    inherit(lock(), process.pid, a); replace(lock());
    await timedOut(api.acquireGpu('same pid, different token', 0));
    inherit(lock(), process.pid, token(lock()));
    const child = await api.acquireGpu('matching generation', 1000); assert.equal(child.lockDir, path.join(lock(), 'child')); child();
    inherit(lock(), process.pid, undefined);
    const legacy = await api.acquireGpu('legacy PID only', 1000); assert.equal(legacy.lockDir, path.join(lock(), 'child')); legacy();
    process.env.HPW_GPU_SLOTS = '2'; inherit(lock(), process.pid, 'stale');
    const fallback = await api.acquireGpu('ordinary slot fallback', 1000); assert.equal(fallback.lockDir, lock('igpu', 2)); fallback();
  } else if (scenario === 'contenders') {
    for (const gpu of ['igpu', 'dgpu']) for (const capacity of [1, 2]) {
      if (capacity === 1) makeOwner(lock(gpu), 'expired malformed contested owner', 21 * 60000);
      const contenders = Array.from({ length: capacity + 1 }, () => launch('holder', {
        HPW_GPU: gpu, HPW_GPU_SLOTS: String(capacity), NX35_BARRIER: '1',
      }));
      for (const child of contenders) await message(child, 'started');
      for (const child of contenders) child.send({ action: 'go' });
      const end = Date.now() + 4000;
      while (contenders.filter(p => p.messages.some(m => m.type === 'ready')).length < capacity) { assert.ok(Date.now() < end); await sleep(10); }
      await sleep(350);
      const admitted = contenders.filter(p => p.messages.some(m => m.type === 'ready'));
      assert.equal(admitted.length, capacity, 'never exceed capacity or admit two contenders into one slot');
      assert.equal(new Set(admitted.map(p => p.messages.find(m => m.type === 'ready').dir)).size, capacity);
      const waiter = contenders.find(p => !admitted.includes(p));
      await finish(admitted[0]); await message(waiter, 'ready'); await finish(waiter);
      for (const child of admitted.slice(1)) await finish(child);
    }
  } else if (scenario === 'slots') {
    process.env.HPW_GPU_SLOTS = '2';
    const a = await held(), b = await held(), d = await held({ HPW_GPU: 'dgpu' }), e = await held({ HPW_GPU: 'dgpu' });
    assert.equal(a.dir, lock()); assert.equal(b.dir, lock('igpu', 2));
    assert.equal(d.dir, lock('dgpu')); assert.equal(e.dir, lock('dgpu', 2));
    fs.mkdirSync(path.dirname(api.GPU_SLOTS_OVERRIDE), { recursive: true }); fs.writeFileSync(api.GPU_SLOTS_OVERRIDE, '1');
    assert.equal(api.gpuSlots(), 1);
    inherit(b.dir, b.pid, b.token);
    await timedOut(api.acquireGpu('downgraded inherited slot 2', 0));
    await finish(a.child);
    const inherited = await api.acquireGpu('slot 2 drains', 1000); assert.equal(inherited.lockDir, path.join(b.dir, 'child')); inherited();
    clearInheritance(); await timedOut(api.acquireGpu('slot 1 waits for slot 2', 0));
    await finish(b.child); const next = await api.acquireGpu('drained', 1000); assert.equal(next.lockDir, lock()); next();
    await finish(d.child); await finish(e.child);
  } else if (scenario === 'children') {
    const parent = await api.acquireGpu('parent', 1000);
    inherit(parent.lockDir);
    for (let i = 0; i < 3; i++) {
      const child = await api.acquireGpu('sequential', 1000); assert.equal(child.lockDir, path.join(parent.lockDir, 'child'));
      inherit(child.lockDir, process.pid, token(child.lockDir), true);
      const nested = await api.acquireGpu('nested sequential', 1000); assert.equal(nested.lockDir, path.join(child.lockDir, 'child')); nested(); child();
      inherit(parent.lockDir);
    }
    const a = await held(), b = launch('holder'); await message(b, 'started'); await sleep(350);
    assert.ok(!b.messages.some(m => m.type === 'ready'));
    await finish(a.child); await message(b, 'ready'); await finish(b); parent();
  } else if (scenario === 'parent-race') {
    for (const stage of ['before-mkdir', 'after-mkdir', 'before-owner-write']) {
      clearInheritance();
      const parent = await api.acquireGpu('parent', 1000); inherit(parent.lockDir);
      const mkdir = fs.mkdirSync, write = fs.writeFileSync; let injected = false;
      const disappear = () => { injected = true; parent(); };
      fs.mkdirSync = (dir, ...args) => {
        const child = path.resolve(dir) === path.join(lock(), 'child');
        if (child && !injected && stage === 'before-mkdir') disappear();
        const result = mkdir(dir, ...args);
        if (child && !injected && stage === 'after-mkdir') disappear();
        return result;
      };
      fs.writeFileSync = (file, ...args) => {
        if (path.resolve(file) === ownerPath(path.join(lock(), 'child')) && !injected && stage === 'before-owner-write') disappear();
        return write(file, ...args);
      };
      let rel;
      try { rel = await api.acquireGpu('parent vanished', 2000); }
      finally { fs.mkdirSync = mkdir; fs.writeFileSync = write; }
      assert.ok(injected, stage); assert.equal(rel.lockDir, lock(), stage); rel();
    }
  } else if (scenario === 'parent-wait') {
    process.env.HPW_GPU_SLOTS = '2';
    const parent = await api.acquireGpu('parent', 1000); inherit(parent.lockDir);
    const blocker = await api.acquireGpu('first child', 1000);
    const queued = launch('holder'); await message(queued, 'started'); await sleep(350);
    assert.ok(!queued.messages.some(m => m.type === 'ready'), 'inherited siblings cannot escape to free slot 2');
    const b = replace(parent.lockDir); makeOwner(path.join(lock(), 'child'));
    const c = owner(path.join(lock(), 'child'));
    const next = await message(queued, 'ready'); assert.equal(next.dir, lock('igpu', 2));
    blocker(); parent(); await finish(queued);
    assert.equal(owner(lock()), b); assert.equal(owner(path.join(lock(), 'child')), c);
  } else if (scenario === 'child-release') {
    const parent = await api.acquireGpu('parent', 1000); inherit(parent.lockDir);
    const child = await api.acquireGpu('child', 1000); const b = replace(parent.lockDir);
    makeOwner(path.join(lock(), 'child')); const c = owner(path.join(lock(), 'child'));
    const old = new Date(Date.now() - 60000); fs.utimesSync(lock(), old, old); fs.utimesSync(path.join(lock(), 'child'), old, old);
    const times = [fs.statSync(lock()).mtimeMs, fs.statSync(path.join(lock(), 'child')).mtimeMs];
    for (const beat of [...beats]) beat.fn();
    assert.deepEqual([fs.statSync(lock()).mtimeMs, fs.statSync(path.join(lock(), 'child')).mtimeMs], times);
    child(); parent(); assert.equal(owner(lock()), b); assert.equal(owner(path.join(lock(), 'child')), c);
  } else if (scenario === 'server') {
    fastServer = true;
    fs.writeFileSync(api.SERVER_LIVE, 'isolated test marker');
    await timedOut(api.acquireGpu('server timeout', 0)); assert.ok(!fs.existsSync(lock()));
    realTimeout(() => fs.unlinkSync(api.SERVER_LIVE), 25);
    const rel = await api.acquireGpu('wait for idle', 1000); rel();
    fs.writeFileSync(api.SERVER_LIVE, 'old marker'); const old = new Date(Date.now() - 11 * 60000); fs.utimesSync(api.SERVER_LIVE, old, old);
    const stale = await api.acquireGpu('stale marker', 1000); stale();
    fs.writeFileSync(api.SERVER_LIVE, 'live'); process.env.HPWORLD_ALLOW_GPU_WHILE_LIVE = '1';
    const allowed = await api.acquireGpu('explicit bypass', 1000); allowed();
  } else if (scenario === 'stale-gate') {
    const gate = lock() + '.transitions', old = new Date(Date.now() - 120000);
    for (const [name, ticket] of [[process.pid + '-' + 'a'.repeat(48), 'ticket-1'], ['junk-entry', 'x']]) {
      fs.mkdirSync(path.join(gate, name), { recursive: true }); fs.mkdirSync(path.join(gate, name, ticket), { recursive: true });
      fs.utimesSync(path.join(gate, name), old, old);
    }
    const rel = await api.acquireGpu('stale gate', 3000); const dir = rel.lockDir;
    fs.mkdirSync(path.join(gate, process.pid + '-' + 'b'.repeat(48), 'ticket-1'), { recursive: true });
    const old2 = new Date(Date.now() - 120000); fs.utimesSync(path.join(gate, process.pid + '-' + 'b'.repeat(48)), old2, old2);
    rel(); assert.ok(!fs.existsSync(dir), 'release must not leak the lock behind a stale gate entry');
  } else if (scenario === 'exits') {
    for (const action of ['exit', 'SIGINT', 'SIGTERM']) for (const lost of [false, true]) {
      const h = await held(); let b;
      if (lost) { b = replace(h.dir); makeOwner(path.join(h.dir, 'child')); }
      h.child.send(action === 'exit' ? { action: 'exit', code: 17 } : { action: 'signal', signal: action });
      assert.equal((await h.child.done).code, action === 'exit' ? 17 : 130, h.child.err); children.delete(h.child);
      if (lost) { assert.equal(owner(h.dir), b); remove(h.dir); }
      else assert.ok(!fs.existsSync(h.dir));
    }
  } else if (scenario === 'cli') {
    const cli = spawn(process.execPath, [script, 'cli-entry', 'run', '--gpu', 'dgpu', '--', process.execPath, script, 'cli-entry', 'run', '--', process.execPath, script, 'cli-leaf'], {
      cwd, env: { ...process.env }, timeout: 10000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.add(cli); let err = ''; cli.stderr.on('data', x => { err += x; }); cli.stdout.resume();
    cli.done = new Promise((resolve, reject) => { cli.on('error', reject); cli.on('close', (code, signal) => resolve({ code, signal })); });
    assert.equal((await cli.done).code, 23, err); children.delete(cli);
    assert.ok(!fs.existsSync(lock('dgpu')));
  } else if (scenario !== 'pid-only') throw Error(`unknown scenario ${scenario}`);
  return true;
}

try {
  if (await run()) console.log(`ISOLATION PASS scenario=${scenario} root=${root} mutations=${mutations}`);
} finally {
  for (const child of children) await stop(child);
}
