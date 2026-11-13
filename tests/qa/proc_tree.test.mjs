import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const mod = await import('../../tools/qa/proc_tree.mjs').catch(() => ({}));
const options = {timeout: 30000};
const stat = (pid, {ppid = 1, pgid = pid, state = 'S', start = '12345', pages = 25, comm = 'node'} = {}) => {
  const fields = Array(22).fill('0');
  Object.assign(fields, {0: state, 1: String(ppid), 2: String(pgid), 19: start, 21: String(pages)});
  return `${pid} (${comm}) ${fields.join(' ')}\n`;
};
const row = (pid, ppid, pgid, start = '12345', state = 'S', rssKiB = 100, command = '') =>
  ({pid, ppid, pgid, state, start, rssKiB, command});

test('DARWINPROC parsers keep process identities and command boundaries', options, () => {
  assert.equal(typeof mod.listProcesses, 'function', 'DARWINPROC proc_tree missing');
  assert.deepEqual(mod.parseProcStat(31, stat(31, {comm: 'a spaced ) command)', ppid: 7, pgid: 29})), row(31, 7, 29));
  for (const text of ['', 'garbage', '31 (x) S 1', stat(31).replace(' S ', ' bad '), stat(31).replace('12345', 'NaN')]) {
    assert.equal(mod.parseProcStat(31, text), null);
  }
  const ps = '\n garbage\n   31 7 29 100 S Thu Nov  6 08:09:10 2025 /usr/bin/node a spaced command\n' +
    ' 32 31 29 0 Z+ Fri Nov 7 08:09:11 2025 [node worker]\n31 broken\n';
  assert.deepEqual([...mod.parsePs(ps)], [
    [31, row(31, 7, 29, 'Thu Nov 6 08:09:10 2025', 'S', 100, '/usr/bin/node a spaced command')],
    [32, row(32, 31, 29, 'Fri Nov 7 08:09:11 2025', 'Z', 0, '[node worker]')],
  ]);
  assert.equal(mod.parsePs(null).size, 0);
});

test('DARWINPROC injectable Linux and Darwin listings preserve rows and failures', options, () => {
  const gone = () => { throw Object.assign(Error('gone'), {code: 'ENOENT'}); };
  const reads = [];
  const io = {
    readdir(path) { assert.equal(path, '/proc'); return ['11', '22', '33', 'self', 'not-a-pid']; },
    readFile(path, encoding) {
      reads.push(path); assert.equal(encoding, 'utf8');
      if (path === '/proc/33/stat') return gone();
      if (path === '/proc/11/stat') return stat(11, {pgid: 11, ppid: 1});
      if (path === '/proc/22/stat') return stat(22, {pgid: 11, ppid: 11, state: 'Z', pages: 0});
      if (path.endsWith('/cmdline')) return 'node\0two words\0';
      assert.fail(`unexpected read ${path}`);
    },
  };
  assert.deepEqual([...mod.listProcesses({platform: 'linux', io})], [[11, row(11, 1, 11)], [22, row(22, 11, 11, '12345', 'Z', 0)]]);
  assert.ok(!reads.some(path => path.endsWith('/cmdline')));
  assert.equal(mod.listProcesses({platform: 'linux', command: true, io}).get(11).command, 'node two words ');
  assert.deepEqual(mod.processInfo(11, {platform: 'linux', io}), row(11, 1, 11));
  assert.equal(mod.processInfo(33, {platform: 'linux', io}), null);
  for (const code of ['ESRCH', 'EACCES']) {
    const restricted = {...io, readFile(path, encoding) {
      if (path === '/proc/33/stat') throw Object.assign(Error(code), {code});
      return io.readFile(path, encoding);
    }};
    assert.deepEqual([...mod.listProcesses({platform: 'linux', io: restricted}).keys()], [11, 22]);
    if (code === 'EACCES') assert.throws(() => mod.processInfo(33, {platform: 'linux', io: restricted}), {code});
  }
  const exec = (file, args, opts) => {
    assert.equal(file, '/bin/ps');
    assert.deepEqual(args, ['-axo', 'pid=,ppid=,pgid=,rss=,stat=,lstart=,command=']);
    assert.equal(opts.env.LC_ALL, 'C'); assert.equal(opts.timeout, 10000); assert.equal(opts.maxBuffer, 64 << 20);
    return ' 11 1 11 100 S Thu Nov  6 08:09:10 2025 node two words\n';
  };
  assert.deepEqual([...mod.listProcesses({platform: 'darwin', command: true, io: {exec}})],
    [[11, row(11, 1, 11, 'Thu Nov 6 08:09:10 2025', 'S', 100, 'node two words')]]);
  for (const platform of ['linux', 'darwin', 'win32']) {
    const failure = () => { throw Error('listing denied'); };
    assert.throws(() => mod.listProcesses({platform, io: {readdir: failure, exec: failure}}), /listing denied/);
  }
  assert.throws(() => mod.listProcesses({platform: 'linux', io: {readdir: () => []}}), /no valid proc rows/);
  assert.throws(() => mod.listProcesses({platform: 'darwin', io: {exec: () => 'garbage'}}), /no valid ps rows/);
  assert.throws(() => mod.listProcesses({platform: 'win32', io: {exec: () => '[]'}}), /no CIM rows/);
  assert.throws(() => mod.listProcesses({platform: 'linux', io: {readdir: () => ['11'], readFile: () => { throw Object.assign(Error('io error'), {code: 'EIO'}); }}}), /io error/);
});

test('DARWINPROC single-pid Darwin and Windows adapters respect disappearance', options, () => {
  assert.deepEqual(mod.processInfo(11, {platform: 'darwin', io: {exec(file, args) {
    assert.equal(file, '/bin/ps');
    assert.deepEqual(args, ['-o', 'pid=,ppid=,pgid=,rss=,stat=,lstart=,command=', '-p', '11']);
    return '11 1 11 100 S Thu Nov 6 08:09:10 2025 node\n';
  }}}), row(11, 1, 11, 'Thu Nov 6 08:09:10 2025'));
  assert.equal(mod.processInfo(99, {platform: 'darwin', io: {exec() { throw Object.assign(Error('gone'), {status: 1, stdout: ''}); }}}), null);
  assert.throws(() => mod.processInfo(99, {platform: 'darwin', io: {exec() { throw Object.assign(Error('ps failed'), {status: 2, stdout: ''}); }}}), /ps failed/);
  const io = {exec(file, args, opts) {
    assert.equal(file, 'powershell.exe'); assert.equal(opts.timeout, 10000);
    assert.match(args[2], /Get-CimInstance Win32_Process/);
    assert.match(args[2], /WorkingSetSize/); assert.match(args[2], /CommandLine/);
    return JSON.stringify({ProcessId: 11, ParentProcessId: 1, start: '2025-11-06T08:09:10Z', WorkingSetSize: 102400, CommandLine: 'node a b'});
  }};
  assert.deepEqual(mod.listProcesses({platform: 'win32', command: true, io}).get(11), row(11, 1, null, '2025-11-06T08:09:10Z', 'R', 100, 'node a b'));
  assert.equal(mod.processInfo(99, {platform: 'win32', io}), null);
});

test('DARWINPROC descendants close over parents and optional detached groups', options, () => {
  const rows = new Map([
    [1, row(1, 0, 1)], [50, row(50, 1, 50)], [52, row(52, 51, 52)],
    [51, row(51, 50, 50)], [53, row(53, 1, 50)], [54, row(54, 53, 54)], [60, row(60, 1, 60)],
  ]);
  assert.deepEqual([...mod.descendants(50, rows).keys()].sort((a, b) => a - b), [50, 51, 52, 53, 54]);
  assert.deepEqual([...mod.descendants(50, rows, {group: false}).keys()].sort((a, b) => a - b), [50, 51, 52]);
  assert.deepEqual([...mod.descendants(50, rows).values()], [...mod.descendants(50, rows).keys()].map(pid => rows.get(pid)));
});

test('DARWINPROC live self identity agrees with WDMAC and reaped children disappear', options, async () => {
  const {listProcesses: watchdogProcesses} = await import('../../tools/qa/gfx/xb10_watchdog.mjs');
  const first = mod.listProcesses().get(process.pid);
  assert.ok(first); assert.equal(first.ppid, process.ppid); assert.equal(first.state.length, 1);
  assert.equal(mod.listProcesses().get(process.pid).start, first.start);
  assert.equal(mod.processInfo(process.pid).start, first.start);
  assert.equal(watchdogProcesses().get(process.pid).start, first.start);
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {cwd: process.cwd(), stdio: 'ignore'});
  const closed = once(child, 'close');
  try {
    await once(child, 'spawn');
    assert.equal(mod.processInfo(child.pid).ppid, process.pid);
  } finally {
    child.kill('SIGTERM'); await closed;
  }
  assert.equal(mod.processInfo(child.pid), null);
});

test('DARWINPROC finally bounds owned detached group teardown', options, async () => {
  assert.equal(typeof mod.terminateProcessGroup, 'function', 'DARWINPROC proc_tree missing');
  if (process.platform === 'win32') {
    await assert.doesNotReject(() => mod.terminateProcessGroup(process.pid));
    return; // POSIX group signals leave the existing Windows teardown unchanged.
  }
  const child = spawn(process.execPath, ['-e', "process.on('SIGTERM',()=>{});setInterval(()=>{},1000);process.send('ready');"],
    {cwd: process.cwd(), detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc']});
  const closed = once(child, 'close');
  const forceCleanup = () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    for (const signal of ['SIGTERM', 'SIGKILL']) {
      try { process.kill(-child.pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  };
  // The test's own safety net is independent of the helper under test.
  let fallbackUsed = false;
  const fallback = setTimeout(() => { fallbackUsed = true; forceCleanup(); }, 5000);
  try {
    await once(child, 'message');
    const started = performance.now();
    await assert.rejects(async () => {
      try { throw Error('injected listing failure'); }
      finally { await mod.terminateProcessGroup(child.pid); }
    }, /injected listing failure/);
    await closed;
    assert.equal(fallbackUsed, false, 'the helper must reap before the independent safety net');
    assert.equal(child.signalCode, 'SIGKILL');
    assert.ok(performance.now() - started < 4000, 'two-second TERM grace stays bounded');
    assert.equal(mod.processInfo(child.pid), null);
  } finally {
    clearTimeout(fallback); forceCleanup(); await closed;
  }
});
