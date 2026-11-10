import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as E from '../../phaseD/env.mjs';
import { parseProcs, freeMB, diskFreeGB, killPid, matchingProcs } from '../../phaseD/sys.mjs';
import { daemonPlan, sameProcess, control } from '../../phaseD/daemonctl.mjs';
import { safeReadPath, readSlice } from '../../phaseD/read_slice.mjs';
import { acquireGpu, leaseEnv } from '../../mac-kit/mac_gpulock.mjs';

const scriptPD = fileURLToPath(new URL('../../phaseD/', import.meta.url));
function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mig1-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test('shell and module paths agree for custom roots with spaces and quotes', { skip: process.platform !== 'darwin' }, t => {
  const root = temporary(t), work = path.join(root, "owner's work"), repo = path.join(root, 'repo space');
  fs.mkdirSync(work); fs.mkdirSync(repo);
  const env = { ...process.env, HPW_WORK: work, HPW_REPO: repo, HPW_PD: path.join(work, 'phaseD') };
  const out = execFileSync(E.HPW_BASH, ['-c', 'source "$1"; node --input-type=module -e \'console.log(JSON.stringify([process.env.HPW_WORK,process.env.HPW_REPO,process.env.HPW_PD]))\'', 'fixture', path.join(scriptPD, 'env.sh')], { env, encoding: 'utf8', timeout: 15000 });
  assert.deepEqual(JSON.parse(out), [work, repo, path.join(work, 'phaseD')]);
});
test('account fallback logs only for distinct missing homes without opening account material', () => {
  const notes = [];
  let missing = 0;
  for (const lane of ['x20', 'cx']) {
    const requested = lane === 'x20' ? E.HPW_CODEX_X20 : E.HPW_CODEX_CX;
    const fallback = requested !== E.HPW_CODEX_HOME;
    if (fallback) missing++;
    assert.deepEqual(E.resolveAccount(lane, { exists: () => false, log: s => notes.push(s) }), { home: E.HPW_CODEX_HOME, lane: 'mac', fallback });
  }
  assert.equal(notes.length, missing);
  assert.ok(notes.every(s => /CODEX_ACCOUNT_FALLBACK/.test(s)));
  assert.equal(E.resolveAccount('x20', { exists: () => true }).home, E.HPW_CODEX_X20);
});
test('vm_stat includes free, inactive, speculative and purgeable pages with the actual page size', () => {
  const text = 'Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free: 100.\nPages inactive: 200.\nPages speculative: 300.\nPages purgeable: 40.\nPages wired down: 9000.\n';
  assert.equal(freeMB({ platform: 'darwin', exec: () => text }), 10);
  assert.throws(() => freeMB({ platform: 'darwin', exec: () => text.replace('Pages purgeable: 40.', '') }), /purgeable/);
});
test('ps parsing preserves command arguments and df uses available blocks', () => {
  const [p] = parseProcs(' PID PPID STARTED COMMAND\n 12 1 Tue Nov 10 12:03:04 2026 /opt/homebrew/bin/node /work/a.mjs --tag A B\n');
  assert.equal(p.pid, 12); assert.equal(p.ppid, 1);
  assert.equal(p.command, '/opt/homebrew/bin/node /work/a.mjs --tag A B');
  assert.ok(Number.isFinite(p.startedMs));
  assert.equal(matchingProcs({ type: 'blender', match: ['background'] }, [{ ...p, command: '/Applications/Blender.app/Contents/MacOS/Blender --background' }]).length, 1);
  const calls = [];
  assert.equal(diskFreeGB('/work with spaces', { exec: (cmd, args) => { calls.push([cmd, args]); return 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk3 4000000 1000000 2097152 32% /System/Volumes/Data\n'; } }), 2);
  assert.deepEqual(calls, [['df', ['-kP', '/work with spaces']]]);
});
test('PID reuse cannot kill another process or satisfy a daemon owner record', () => {
  const expected = { pid: 123456, started: 'old', command: 'node daemon' };
  const replacement = { ...expected, started: 'new' };
  assert.equal(killPid(expected.pid, 'SIGTERM', { expected, snapshot: () => [replacement], kill: () => assert.fail('PID reuse') }), false);
  assert.equal(sameProcess(expected, replacement), false);
  assert.throws(() => killPid(1), /Unsafe PID/);
});
test('the local daemon plan excludes the Mac SSH handoff and Windows-only daemons', () => {
  const names = daemonPlan({ exists: () => false }).map(p => p.name);
  for (const name of ['depsd', 'stallwatch', 'specq', 'overflow', 'hostq', 'advwatch']) assert.ok(names.includes(name));
  for (const name of ['macq', 'blackidle', 'gpuguard', 'stayawake', 'keywatch', 'x20_pace', 'q9watch']) assert.ok(!names.includes(name));
});
test('review reads stay within approved roots after resolving symlinks', { skip: process.platform !== 'darwin' }, t => {
  const root = temporary(t), allowed = path.join(root, 'allowed'), outside = path.join(root, 'outside');
  fs.mkdirSync(allowed); fs.mkdirSync(outside);
  fs.writeFileSync(path.join(allowed, 'good.md'), 'one\nhai ệ\nthree\n');
  fs.writeFileSync(path.join(outside, 'other.md'), 'private fixture');
  fs.symlinkSync(path.join(outside, 'other.md'), path.join(allowed, 'escape'));
  assert.match(readSlice(path.join(allowed, 'good.md'), { roots: [allowed], offset: 2, limit: 1 }).text, /2\thai ệ/);
  assert.throws(() => safeReadPath(path.join(allowed, 'escape'), [allowed]), /REFUSED/);
});
test('start and stop are idempotent and stop only their recorded fixture process group', { skip: process.platform !== 'darwin', timeout: 20000 }, async t => {
  const root = temporary(t), worker = path.join(root, 'fixture.mjs'), pd = path.join(root, 'state');
  fs.writeFileSync(worker, 'setInterval(()=>{},1000);');
  const plan = [{ name: 'fixture', cwd: root, command: process.execPath, args: [worker] }];
  try {
    await control('start', { plan, pd, dry: false });
    const first = fs.readFileSync(path.join(pd, 'run/fixture.pid.json'), 'utf8');
    await control('start', { plan, pd, dry: false });
    assert.equal(fs.readFileSync(path.join(pd, 'run/fixture.pid.json'), 'utf8'), first);
  } finally { await control('stop', { plan: [], pd, dry: false }); }
  await control('stop', { plan: [], pd, dry: false });
  assert.ok(!fs.existsSync(path.join(pd, 'run/fixture.pid.json')));
});
test('three independent Apple leases share one pool and nested children remain in their parent slot', { skip: process.platform !== 'darwin', timeout: 10000 }, async t => {
  const root = temporary(t), priorRoot = process.env.HPW_MAC_LOCK_ROOT, priorSlots = process.env.HPW_MAC_GPU_SLOTS, priorLease = process.env.HPW_MAC_GPU_LEASE;
  process.env.HPW_MAC_LOCK_ROOT = root; process.env.HPW_MAC_GPU_SLOTS = '3'; delete process.env.HPW_MAC_GPU_LEASE;
  const releases = [];
  try {
    for (let i = 0; i < 3; i++) releases.push(await acquireGpu('CPU lease fixture', 2000));
    assert.equal(new Set(releases.map(r => r.lockDir)).size, 3);
    await assert.rejects(acquireGpu('fourth fixture', 50), /GPU lock timeout/);
    process.env.HPW_MAC_GPU_LEASE = leaseEnv(releases[0]).HPW_MAC_GPU_LEASE;
    const nested = await acquireGpu('nested fixture', 2000);
    assert.equal(nested.lockDir, path.join(releases[0].lockDir, 'child'));
    releases[0](); assert.ok(fs.existsSync(releases[0].lockDir));
    nested();
  } finally {
    for (const release of releases.reverse()) release();
    for (const [key, value] of [['HPW_MAC_LOCK_ROOT', priorRoot], ['HPW_MAC_GPU_SLOTS', priorSlots], ['HPW_MAC_GPU_LEASE', priorLease]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
test('hostq --dry reads assignments without evaluating a copied shell job', { skip: process.platform !== 'darwin' }, t => {
  const root = temporary(t), pd = path.join(root, 'phaseD'), q = path.join(pd, 'jobs/queue'), marker = path.join(root, 'should-not-exist');
  fs.mkdirSync(q, { recursive: true }); fs.writeFileSync(path.join(pd, 'final_gate.log'), '');
  fs.writeFileSync(path.join(q, '01-DRY.job'), `ID=DRY\nCODEX=mac\nGPU=0\ntouch '${marker}'\n`);
  const env = { ...process.env, HPW_WORK: root, HPW_PD: pd, HPW_ENV_SH: path.join(scriptPD, 'env.sh') };
  const result = spawnSync(E.HPW_BASH, [path.join(scriptPD, 'jobs/hostq.sh'), '--dry'], { env, encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!fs.existsSync(marker)); assert.ok(fs.existsSync(path.join(q, '01-DRY.job')));
  assert.match(fs.readFileSync(path.join(pd, 'final_gate.log'), 'utf8'), /HOSTQ_DRY DRY CODEX=mac/);
});
test('local hostq runs default, mac, and absent x20/cx accounts in its own lane', { skip: process.platform !== 'darwin', timeout: 45000 }, t => {
  const root = temporary(t), work = path.join(root, 'work'), repo = path.join(root, 'repo');
  const pd = path.join(work, 'phaseD'), q = path.join(pd, 'jobs/queue');
  fs.mkdirSync(q, { recursive: true }); fs.mkdirSync(path.join(repo, 'tools/ai'), { recursive: true });
  fs.writeFileSync(path.join(pd, 'final_gate.log'), '');
  fs.writeFileSync(path.join(repo, 'tools/ai/oa_codex_retry.mjs'), String.raw`import fs from 'node:fs';const args=process.argv.slice(2),tag=args[args.indexOf('--tag')+1];fs.appendFileSync(process.env.HPW_WORK+'/dispatch.jsonl',JSON.stringify({tag,home:process.env.CODEX_HOME,args})+'\n');`);
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'core.hooksPath=/dev/null', '-c', 'user.name=MIG1 Fixture', '-c', 'user.email=mig1@localhost', ...args], { timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-b', 'noibo'); git('add', '.'); git('commit', '-m', 'fixture'); git('branch', 'tonghop');
  const env = { ...process.env, HPW_WORK: work, HPW_REPO: repo, HPW_PD: pd, HPW_LOCAL_MAC: '1', HPW_ENV_SH: path.join(scriptPD, 'env.sh'), HPW_CODEX_HOME: path.join(root, 'account-mac'), HPW_CODEX_X20: path.join(root, 'absent-x20'), HPW_CODEX_CX: path.join(root, 'absent-cx'), GAP_S: '0', MAX_JOBS: '4', HPW_DRY_RUN: '0' };
  for (const [index, lane] of ['', 'mac', 'x20', 'cx'].entries()) {
    const id = `JOB${index}`, stem = path.join(q, `${index}-${id}`);
    fs.writeFileSync(path.join(pd, `jobs/${id}.md`), 'Fixture only; no AI dispatch.');
    fs.writeFileSync(stem + '.job', `ID=${id}\nBASE=noibo\nTIMEOUT=1\nNEED_MB=1\nGPU=0\nCODEX=${lane}\nMODEL='cx/gpt-6.1-sol(max)'\nAFTER=''\n`);
    const first = spawnSync(E.HPW_BASH, [path.join(scriptPD, 'jobs/hostq.sh'), '--once'], { env, encoding: 'utf8', timeout: 15000 });
    assert.equal(first.status, 0, first.stderr);
    assert.ok(fs.existsSync(stem + '.rc'), first.stderr);
    const reap = spawnSync(E.HPW_BASH, [path.join(scriptPD, 'jobs/hostq.sh'), '--once'], { env, encoding: 'utf8', timeout: 15000 });
    assert.equal(reap.status, 0, reap.stderr); assert.ok(fs.existsSync(stem + '.done'));
  }
  const dispatches = fs.readFileSync(path.join(work, 'dispatch.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(dispatches.length, 4);
  assert.ok(dispatches.every(d => d.home === env.HPW_CODEX_HOME));
  assert.ok(dispatches.every(d => d.args[d.args.indexOf('--model') + 1] === 'gpt-6.1-sol'));
  assert.match(fs.readFileSync(path.join(pd, 'final_gate.log'), 'utf8'), /CODEX_ACCOUNT_FALLBACK lane=x20/);
});
