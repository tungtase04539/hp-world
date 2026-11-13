import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const temporary = () => fs.mkdtemp(path.join(os.tmpdir(), 'ephports-'));
const running = child => child.exitCode === null && child.signalCode === null;
function start(args, options = {}) {
  const child = spawn(process.execPath, args, { cwd: root, ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const output = { stdout: '', stderr: '' };
  child.stdout.on('data', data => { output.stdout += data; });
  child.stderr.on('data', data => { output.stderr += data; });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  return { child, output, done };
}
async function until(predicate, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (!await predicate()) {
    assert.ok(Date.now() < deadline, 'EPHPORTS test readiness deadline');
    await sleep(25);
  }
}
async function stop(worker) {
  if (!worker) return;
  // Only the direct child returned by this test's spawn, in its chosen cwd.
  if (running(worker.child)) worker.child.kill('SIGTERM');
  let timer;
  try {
    await Promise.race([worker.done, new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (running(worker.child)) worker.child.kill('SIGKILL');
        reject(Error('EPHPORTS child did not stop'));
      }, 5000);
    })]);
  } finally { clearTimeout(timer); }
}
const close = server => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
const gone = pid => { try { process.kill(pid, 0); return false; } catch (error) { if (error.code === 'ESRCH') return true; throw error; } };

test('EPHPORTS helper parsing, discovery, listeners and bounded process group', { timeout: 60000 }, async t => {
  const m = await import('./fixtures/eph_ports.mjs').catch(() => null); assert.ok(m, 'EPHPORTS helper missing');
  const dir = await temporary(), servers = [];
  let bounded, parentPid, grandchildPid;
  try {
    for (const [text, expected] of [
      ['12345\n/devtools/browser/abc\n', { port: 12345, path: '/devtools/browser/abc' }],
      ['65535\r\n/devtools/browser/edge\r\n', { port: 65535, path: '/devtools/browser/edge' }],
      ['0\n/devtools/browser/abc\n', null], ['70000\n/devtools/browser/abc\n', null],
      ['12345', null], ['12345\n/devtools/page/abc\n', null], ['12x\n/devtools/browser/abc\n', null], [null, null],
    ]) assert.deepEqual(m.parseDevToolsActivePort(text), expected);
    const profile = path.join(dir, 'p'); await fs.mkdir(profile);
    const file = path.join(profile, 'DevToolsActivePort');
    await fs.writeFile(file, '12345\n');
    const waiting = m.waitDevToolsPort(dir, { timeoutMs: 2000, intervalMs: 20 });
    await sleep(80); await fs.writeFile(file, '12345\n/devtools/browser/abc\n');
    assert.deepEqual(await waiting, { port: 12345, path: '/devtools/browser/abc', file });
    await fs.rm(profile, { recursive: true });
    await assert.rejects(m.waitDevToolsPort(dir, { timeoutMs: 500, intervalMs: 20 }), /EPHPORTS DevToolsActivePort timeout .*:/);
    await assert.rejects(m.waitDevToolsPort(dir, { alive: () => false }), /EPHPORTS owner exited before DevToolsActivePort/);
    await fs.mkdir(profile); await fs.writeFile(file, '12345\n/devtools/browser/abc\n');
    await fs.writeFile(path.join(dir, 'DevToolsActivePort'), '12346\n/devtools/browser/def\n');
    await assert.rejects(m.waitDevToolsPort(dir), /EPHPORTS ambiguous DevToolsActivePort/);
    const ports = await Promise.all([0, 1].map(async () => {
      const server = http.createServer((_req, res) => res.end('ok')); servers.push(server);
      return m.listenEphemeral(server);
    }));
    assert.ok(ports.every(port => port > 0)); assert.notEqual(...ports);
    // The grandchild keeps the inherited pipes open and ignores TERM: this
    // exercises the +5s group escalation even after its parent has exited.
    const grandchild = process.platform === 'win32' ? '' : "process.on('SIGTERM',()=>{});";
    const source = `const {spawn}=require('node:child_process');const fs=require('node:fs');
      const child=spawn(process.execPath,['-e',${JSON.stringify(grandchild + 'setInterval(()=>{},1000)')}],{stdio:${JSON.stringify(process.platform === 'win32' ? 'ignore' : 'inherit')}});
      fs.writeFileSync(process.argv[1],JSON.stringify({parent:process.pid,grandchild:child.pid}));setInterval(()=>{},1000);`;
    const pids = path.join(dir, 'pids.json');
    bounded = m.spawnBounded(process.execPath, ['-e', source, pids], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }, 500);
    bounded.child.stdout.resume(); bounded.child.stderr.resume();
    await until(async () => { try { ({ parent: parentPid, grandchild: grandchildPid } = JSON.parse(await fs.readFile(pids, 'utf8'))); return true; } catch { return false; } }, 2000);
    const started = Date.now(), result = await bounded.done;
    assert.equal(result.timedOut, true);
    if (process.platform !== 'win32') {
      assert.equal(result.signal, 'SIGTERM');
      await until(() => gone(parentPid) && gone(grandchildPid), Math.max(1, 7000 - (Date.now() - started)));
    } else { t.diagnostic('win32: grandchild and SIGTERM checks omitted'); }
    t.diagnostic(JSON.stringify({ ports, deadline: result, parentPid, grandchildPid }));
  } finally {
    // These identities come only from our own direct child and its recorded
    // grandchild; cwd is the private directory supplied at spawn.
    if (bounded && running(bounded.child)) {
      if (process.platform === 'win32') bounded.child.kill('SIGKILL');
      else process.kill(-bounded.child.pid, 'SIGKILL');
    }
    if (process.platform === 'win32' && grandchildPid && !gone(grandchildPid)) process.kill(grandchildPid, 'SIGKILL');
    if (bounded) await bounded.done;
    await Promise.all(servers.map(close)); await fs.rm(dir, { recursive: true, force: true });
  }
});

test('EPHPORTS nx150 concurrent static servers and explicit pin conflict', { timeout: 60000 }, async t => {
  if (process.platform === 'win32') return t.skip('fixtures hard-code POSIX roots (Mac/Linux only)');
  assert.ok(await import('./fixtures/eph_ports.mjs').catch(() => null), 'EPHPORTS helper missing');
  const dir = await temporary(), workers = [];
  const held = http.createServer();
  try {
    const evidence = await Promise.all(['a', 'b', 'pin'].map(async name => { const dest = path.join(dir, name); await fs.mkdir(dest); return dest; }));
    for (const out of evidence.slice(0, 2)) workers.push(start(['tests/v2/fixtures/nx150/serve.mjs'], { env: { ...process.env, NX150_PORT: '0', NX150_EVIDENCE: out } }));
    await Promise.all(workers.map(worker => until(() => {
      assert.ok(running(worker.child), worker.output.stderr); return /NX150 static server 127\.0\.0\.1:(\d+)/.test(worker.output.stdout);
    })));
    const ports = workers.map(worker => Number(worker.output.stdout.match(/127\.0\.0\.1:(\d+)/)[1]));
    assert.ok(ports.every(port => port > 0)); assert.notEqual(...ports);
    for (let i = 0; i < ports.length; i++) {
      const response = await fetch(`http://127.0.0.1:${ports[i]}/index.html`, { signal: AbortSignal.timeout(5000) });
      assert.equal(response.status, 200); await response.body.cancel();
      assert.equal(await fs.readFile(path.join(evidence[i], 'static-server.port'), 'utf8'), ports[i] + '\n');
    }
    for (const worker of workers) { await stop(worker); assert.equal((await worker.done).code, 0); }
    await new Promise(resolve => held.listen(0, '127.0.0.1', resolve));
    const pinned = start(['tests/v2/fixtures/nx150/serve.mjs'], { env: { ...process.env, NX150_EVIDENCE: evidence[2], NX150_PORT: String(held.address().port) } }); workers.push(pinned);
    assert.notEqual((await pinned.done).code, 0); assert.match(pinned.output.stderr, /EADDRINUSE/);
    t.diagnostic(JSON.stringify({ ports, pinConflict: true }));
  } finally { await Promise.all(workers.map(stop)); await close(held); await fs.rm(dir, { recursive: true, force: true }); }
});

test('EPHPORTS nx03 concurrent diagnostics use their own HTTP ports', { timeout: 60000 }, async t => {
  if (process.platform === 'win32') return t.skip('fixtures hard-code POSIX roots (Mac/Linux only)');
  assert.ok(await import('./fixtures/eph_ports.mjs').catch(() => null), 'EPHPORTS helper missing');
  const dir = await temporary(), workers = [];
  try {
    const stub = path.join(dir, 'root'); await fs.mkdir(path.join(stub, 'tools'), { recursive: true });
    await fs.writeFile(path.join(stub, 'index.html'), '<!doctype html><title>fixture</title>');
    await fs.writeFile(path.join(stub, 'tools/diag.mjs'), `const i=process.argv.indexOf('--port');const port=Number(process.argv[i+1]);
      const response=await fetch('http://127.0.0.1:'+port+'/index.html');await response.body.cancel();console.log(JSON.stringify({port}));process.exitCode=response.status===200?0:1;`);
    for (const name of ['a', 'b']) workers.push(start(['tests/v2/fixtures/nx03/diag_run.mjs', '--root', stub, '--out', path.join(dir, name)]));
    for (const worker of workers) assert.equal((await worker.done).code, 0, worker.output.stderr);
    const ports = [];
    for (const name of ['a', 'b']) {
      const out = path.join(dir, name), command = JSON.parse(await fs.readFile(path.join(out, 'command.json'), 'utf8'));
      assert.equal(JSON.parse(await fs.readFile(path.join(out, 'exit.json'), 'utf8')).code, 0);
      assert.ok(command.port > 0); ports.push(command.port);
      assert.equal(command.command[command.command.indexOf('--port') + 1], String(command.port));
    }
    assert.notEqual(...ports); t.diagnostic(JSON.stringify({ ports }));
  } finally { await Promise.all(workers.map(stop)); await fs.rm(dir, { recursive: true, force: true }); }
});

test('EPHPORTS nx34b concurrent Python diagnostics discover stdout ports', { timeout: 60000 }, async t => {
  if (process.platform === 'win32') return t.skip('fixtures hard-code POSIX roots (Mac/Linux only)');
  assert.ok(await import('./fixtures/eph_ports.mjs').catch(() => null), 'EPHPORTS helper missing');
  const python = spawnSync('python3', ['--version'], { timeout: 5000, encoding: 'utf8' });
  if (python.error || python.status !== 0) return t.skip('python3 absent or unusable');
  const dir = await temporary(), workers = [];
  try {
    const stub = path.join(dir, 'root'); await fs.mkdir(path.join(stub, 'tools'), { recursive: true });
    await fs.mkdir(path.join(stub, 'tests/v2/fixtures/nx34b'), { recursive: true });
    await fs.writeFile(path.join(stub, 'tests/v2/fixtures/nx34b/diag_register.mjs'), '');
    await fs.writeFile(path.join(stub, 'index.html'), '<!doctype html><title>fixture</title>');
    await fs.writeFile(path.join(stub, 'tools/diag.mjs'), `const i=process.argv.indexOf('--port');const port=Number(process.argv[i+1]);
      const response=await fetch('http://127.0.0.1:'+port+'/index.html');await response.body.cancel();console.log(JSON.stringify({port}));process.exitCode=response.status===200?0:1;`);
    for (const name of ['a', 'b']) {
      const out = path.join(dir, name); await fs.mkdir(out);
      workers.push(start(['tests/v2/fixtures/nx34b/diag_run.mjs'], { env: { ...process.env, NX34B_ROOT: stub, NX34B_OUT: out } }));
    }
    for (const worker of workers) assert.equal((await worker.done).code, 0, worker.output.stderr);
    const ports = [];
    for (const name of ['a', 'b']) {
      const out = path.join(dir, name), status = JSON.parse(await fs.readFile(path.join(out, 'diag-result.json'), 'utf8'));
      assert.equal(status.code, 0); assert.equal(status.serverClosed, true);
      const log = await fs.readFile(path.join(out, 'diag-server.log'), 'utf8');
      const port = Number(log.match(/ port (\d+) /)?.[1]); assert.ok(port > 0); ports.push(port);
      assert.equal(status.command[status.command.indexOf('--port') + 1], String(port));
    }
    assert.notEqual(...ports); t.diagnostic(JSON.stringify({ ports }));
  } finally { await Promise.all(workers.map(stop)); await fs.rm(dir, { recursive: true, force: true }); }
});

test('EPHPORTS two fake shooters publish private DevToolsActivePort files', { timeout: 60000 }, async t => {
  const m = await import('./fixtures/eph_ports.mjs');
  const dir = await temporary(), workers = [];
  try {
    const source = `const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
      const server=http.createServer((req,res)=>{if(req.url==='/json/version'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({Browser:'fixture'}));}else res.writeHead(404).end();});
      server.listen(0,'127.0.0.1',()=>{const p=path.join(process.env.TMPDIR,'p');fs.mkdirSync(p);fs.writeFileSync(path.join(p,'DevToolsActivePort'),server.address().port+'\\n/devtools/browser/fake\\n');});
      process.once('SIGTERM',()=>server.close(()=>process.exit(0)));`;
    const profiles = [];
    for (const name of ['a', 'b']) {
      const profile = path.join(dir, name); await fs.mkdir(profile); profiles.push(profile);
      workers.push(start(['-e', source], { cwd: dir, env: { ...process.env, TMPDIR: profile } }));
    }
    const active = await Promise.all(profiles.map((profile, i) => m.waitDevToolsPort(profile, { timeoutMs: 5000, intervalMs: 20, alive: () => workers[i].child.exitCode === null })));
    assert.notEqual(active[0].port, active[1].port);
    for (const entry of active) {
      const response = await fetch(`http://127.0.0.1:${entry.port}/json/version`, { signal: AbortSignal.timeout(5000) });
      assert.equal(response.status, 200); assert.deepEqual(await response.json(), { Browser: 'fixture' });
    }
    t.diagnostic(JSON.stringify({ ports: active.map(entry => entry.port) }));
  } finally { await Promise.all(workers.map(stop)); await fs.rm(dir, { recursive: true, force: true }); }
});

test('EPHPORTS deadline settles after hard kill while the group is still being reaped', { timeout: 60000 }, async t => {
  assert.ok(await import('./fixtures/eph_ports.mjs').catch(() => null), 'EPHPORTS helper missing');
  const dir = await temporary(); let worker;
  try {
    // Model a kernel retaining the dead group until its last zombie is reaped.
    // The child and the signals are real; only this child's zero-signal probe
    // reports that delayed reap. Keep the fault inside an isolated Node child.
    const source = `
      const {spawnBounded}=await import(${JSON.stringify(new URL('./fixtures/eph_ports.mjs', import.meta.url).href)});
      const original=process.kill;let target,timer;
      process.kill=function(pid,signal){if(pid===target&&signal===0)return true;return original.call(process,pid,signal);};
      const {child,done}=spawnBounded(process.execPath,['-e',"process.on('SIGTERM',()=>{});setInterval(()=>{},1000)"],{cwd:process.cwd(),stdio:'ignore'},500);
      target=process.platform==='win32'?child.pid:-child.pid;
      try {
        const result=await Promise.race([done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('EPHPORTS deadline promise did not settle after SIGKILL')),7500);})]);
        console.log(JSON.stringify(result));
      } finally {
        clearTimeout(timer);process.kill=original;
        if(child.exitCode===null&&child.signalCode===null)original.call(process,target,'SIGKILL');
      }`;
    worker = start(['--input-type=module', '-e', source], { cwd: dir });
    assert.equal((await worker.done).code, 0, worker.output.stderr);
    const result = JSON.parse(worker.output.stdout.trim());
    assert.equal(result.timedOut, true);
    if (process.platform !== 'win32') assert.equal(result.signal, 'SIGKILL');
    t.diagnostic(JSON.stringify(result));
  } finally { await stop(worker); await fs.rm(dir, { recursive: true, force: true }); }
});

test('EPHPORTS migrated runners have no fixed port or GNU deadline fallback', { timeout: 60000 }, async () => {
  const files = ['nx03/diag_run', 'nx150/serve', 'nx34b/diag_run', 'nx25/browser_check', 'nx25/browser_resume', 'nx25/diag_session', 'nx25/base_check', 'nx116/browser', 'nx117/browser', 'nx45/browser'];
  for (const name of files) {
    const text = await fs.readFile(new URL(`./fixtures/${name}.mjs`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /\b(8177|8116|8145|8217|9216|9225|9245|9317)\b|remote-debugging-port=[1-9]/, name);
    if (['nx25/browser_check', 'nx116/browser', 'nx117/browser', 'nx45/browser'].includes(name)) {
      assert.match(text, /--remote-debugging-port=0/, name); assert.match(text, /waitDevToolsPort\(/, name);
    }
    if (name === 'nx25/base_check') assert.doesNotMatch(text, /spawnSync\('timeout'/);
    if (name === 'nx03/diag_run') assert.doesNotMatch(text, /'timeout', '600s'/);
  }
});
