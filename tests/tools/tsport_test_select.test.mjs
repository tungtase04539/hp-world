// TSPORT: Mac F1–F3 and unchanged Linux/Windows defaults, using disposable fixtures.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const moduleURL = new URL('../../tools/ci/test_select.mjs', import.meta.url);
const TS = fileURLToPath(moduleURL);
const M = await import(moduleURL.href).catch((error) => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleURL.href) return {};
  throw error;
});
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tsport-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('TSPORT tools/ci/test_select.mjs exports the Mac F1-F3 API', () => {
  for (const key of ['runArgs', 'macTestConc', 'testSlotConf', 'acquireSlot', 'loadDarwinTests', 'applyDarwinQuarantine', 'jobIdOf', 'planRuns']) {
    assert.equal(typeof M[key], 'function', 'TSPORT tools/ci/test_select.mjs missing F1-F3 exports');
  }
});

const run0 = { group: 'pages', pre: [], concurrency: 0, files: ['tests/pages/a.test.mjs'] };
const concArg = (args) => args.find((a) => a.startsWith('--test-concurrency='));
const cleanEnv = (extra = {}) => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  for (const key of Object.keys(env)) if (key.startsWith('HPW_')) delete env[key];
  return { ...env, ...extra };
};
const platformArgs = (platform) => ['--import', `data:text/javascript,Object.defineProperty(process,'platform',{value:'${platform}'})`];

// A timeout kills the child; finally also cleans up on assertion/spawn failures.
async function child(args, { cwd, env = {}, platform = 'linux' }) {
  const p = spawn(process.execPath, [...platformArgs(platform), ...args], {
    cwd, env: cleanEnv(env), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  let stdout = '', stderr = '', timedOut = false;
  p.stdout.on('data', (data) => { stdout += data; });
  p.stderr.on('data', (data) => { stderr += data; });
  const done = new Promise((resolve, reject) => {
    p.once('error', reject);
    p.once('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
  const timer = setTimeout(() => { timedOut = true; p.kill('SIGKILL'); }, 60000);
  try {
    const result = await done;
    assert.equal(timedOut, false, `child exceeded 60s: ${stdout}${stderr}`);
    return result;
  } finally {
    clearTimeout(timer);
    p.kill('SIGKILL');
    if (p.exitCode === null && p.signalCode === null) await done;
  }
}

test('F1: darwin + HPW_TEST_CONC=3 ⇒ nhóm concurrency 0 nhận --test-concurrency=3; darwin không env ⇒ 4', () => {
  assert.equal(concArg(M.runArgs(run0, { platform: 'darwin', env: { HPW_TEST_CONC: '3' } }).args), '--test-concurrency=3');
  assert.equal(M.runArgs(run0, { platform: 'darwin', env: { HPW_TEST_CONC: '3' } }).conc, '3(env)');
  assert.equal(concArg(M.runArgs(run0, { platform: 'darwin', env: {} }).args), '--test-concurrency=4');
  assert.equal(concArg(M.runArgs({ ...run0, concurrency: 1 }, { platform: 'darwin', env: { HPW_TEST_CONC: '3' } }).args), '--test-concurrency=1');
});

test('F1: linux không env ⇒ args y như trước (không cờ concurrency)', () => {
  const { args, conc } = M.runArgs(run0, { platform: 'linux', env: {} }, 'd.json');
  assert.equal(concArg(args), undefined);
  assert.equal(conc, 'mặc định');
  assert.deepEqual(args.slice(0, 1), ['--test']);
  assert.equal(args.at(-1), 'tests/pages/a.test.mjs');
});

test('F3: planRuns tách exclusive ra lượt riêng concurrency 1', () => {
  const runs = M.planRuns(tmp, ['tests/pages/a.test.mjs', 'tests/pages/port.test.mjs'], { exclusiveRes: [M.globToRe('tests/pages/port*.test.mjs')] });
  assert.deepEqual(runs.map((r) => [r.files, r.concurrency, !!r.exclusive]), [[['tests/pages/a.test.mjs'], 0, false], [['tests/pages/port.test.mjs'], 1, true]]);
  const plain = M.planRuns(tmp, ['tests/pages/a.test.mjs', 'tests/pages/port.test.mjs'], {});
  assert.equal(plain.length, 1);
});

test('F3: quarantine bỏ test trừ khi chính nó nằm trong diff; linux không đọc danh sách', () => {
  const f = path.join(tmp, 'darwin_tests.json');
  fs.writeFileSync(f, JSON.stringify({ quarantine: [{ file: 'tests/fix2fu_watchdog.test.mjs', reason: 'leak', fixJob: 'WDMAC' }], exclusive: [] }));
  const dl = M.loadDarwinTests({ HPW_DARWIN_TESTS: f }, 'darwin');
  const a = M.applyDarwinQuarantine(['tests/a.test.mjs', 'tests/fix2fu_watchdog.test.mjs'], ['js/x.js'], dl);
  assert.deepEqual(a.keep, ['tests/a.test.mjs']);
  assert.deepEqual(a.skipped, [{ file: 'tests/fix2fu_watchdog.test.mjs', reason: 'leak', fixJob: 'WDMAC' }]);
  const b = M.applyDarwinQuarantine(['tests/fix2fu_watchdog.test.mjs'], ['tests/fix2fu_watchdog.test.mjs'], dl);
  assert.deepEqual(b.keep, ['tests/fix2fu_watchdog.test.mjs']);
  assert.equal(M.loadDarwinTests({ HPW_MAC_WORK: tmp }, 'linux'), null);
});

test('F2: linux không HPW_TEST_SLOTS ⇒ không semaphore; lồng (HELD) ⇒ không xin lại', () => {
  assert.equal(M.testSlotConf('testrun', {}, 'linux', tmp), null);
  assert.equal(M.testSlotConf('testrun', { HPW_TEST_SEM_HELD: '1' }, 'darwin', tmp), null);
  assert.ok(M.testSlotConf('testrun', { HPW_TEST_LOCK_ROOT: tmp }, 'darwin', tmp));
  assert.equal(M.jobIdOf('/Users/m/hp-world-work/macq/wt/SC06R/server'), 'SC06R');
  assert.equal(M.jobIdOf('/Users/m/hp-world-work/macq/jobs/NQ01'), 'NQ01');
  assert.equal(M.jobIdOf('/Users/m/hp-world-work/jobs-out/WDMAC/base-wt'), 'WDMAC');
  assert.equal(M.jobIdOf('/Users/m/elsewhere'), null);
});

const semEnv = (root, extra = {}) => ({ HPW_TEST_LOCK_ROOT: root, HPW_TEST_SLOTS: '1', HPW_TEST_SEM_LOG: path.join(root, 'testsem.log'), HPW_TEST_POLL_MS: '100', HPW_MAC_WORK: root, ...extra });
async function holder(env) {
  const code = `const m=await import(${JSON.stringify(moduleURL.href)});const l=m.acquireSlot(m.testSlotConf('testrun',process.env,'linux',process.cwd()));console.log(l?'GOT':'NONE');setInterval(()=>{},1e6);`;
  const p = spawn(process.execPath, [...platformArgs('linux'), '--input-type=module', '-e', code], {
    cwd: tmp, env: cleanEnv(env), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  p.guard = setTimeout(() => p.kill('SIGKILL'), 60000);
  let stdout = '', stderr = '';
  p.stderr.on('data', (data) => { stderr += data; });
  try {
    await new Promise((resolve, reject) => {
      p.stdout.on('data', (data) => {
        stdout += data;
        if (stdout.includes('GOT')) resolve();
        else if (stdout.includes('NONE')) reject(new Error(stdout + stderr));
      });
      p.once('error', reject);
      p.once('exit', () => reject(new Error(`holder exited: ${stdout}${stderr}`)));
    });
    return p;
  } catch (error) {
    await stopHolder(p);
    throw error;
  }
}
async function stopHolder(p) {
  clearTimeout(p.guard);
  const done = p.exitCode === null && p.signalCode === null
    ? new Promise((resolve) => p.once('exit', resolve)) : Promise.resolve();
  p.kill('SIGKILL');
  await done;
}

test('F2: HPW_TEST_SLOTS=1 ⇒ waiter overflow sau wait max; holder SIGKILL ⇒ waiter lấy được trong < 5 s', async () => {
  const root = fs.mkdtempSync(path.join(tmp, 'sem-'));
  const h = await holder(semEnv(root));
  try {
    const t0 = Date.now();
    const over = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_WAIT_MAX_MS: '600' }), 'linux', root));
    assert.equal(over, null);
    assert.ok(Date.now() - t0 >= 600);
    assert.match(fs.readFileSync(path.join(root, 'testsem.log'), 'utf8'), /OVERFLOW/);
  } finally { await stopHolder(h); }
  const t1 = Date.now();
  const l = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_WAIT_MAX_MS: '5000' }), 'linux', root));
  try {
    assert.ok(l, 'stale slot reclaimed');
    assert.ok(Date.now() - t1 < 5000);
    assert.equal(l.slot, 1);
  } finally { l?.release(); }
  assert.equal(fs.existsSync(path.join(root, 'testrun-1')), false);
  assert.match(fs.readFileSync(path.join(root, 'testsem.log'), 'utf8'), /testrun job=- pid=\d+ slot=1\/1 wait_ms=\d+ held_ms=\d+/);
});

test('F2: hai lượt giữ cùng lúc tuần tự hoá; override chỉnh nóng N; 1 suất dành cho găng', () => {
  const root = fs.mkdtempSync(path.join(tmp, 'sem-'));
  const leases = [];
  try {
    const a = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_SLOTS: '2' }), 'linux', root));
    leases.push(a);
    assert.equal(a.slot, 1);
    const b = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_SLOTS: '2', HPW_TEST_WAIT_MAX_MS: '300' }), 'linux', root));
    leases.push(b);
    assert.equal(b, null);
    fs.mkdirSync(path.join(root, 'macq'), { recursive: true });
    fs.writeFileSync(path.join(root, 'macq', 'crit_ids'), 'CRIT1\n');
    const c = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_SLOTS: '2', HPW_TEST_WAIT_MAX_MS: '300' }), 'linux', path.join(root, 'macq', 'wt', 'CRIT1')));
    leases.push(c);
    assert.equal(c.slot, 2);
    c.release();
    fs.writeFileSync(path.join(root, 'test_slots_override'), '3\n');
    const d = M.acquireSlot(M.testSlotConf('testrun', semEnv(root, { HPW_TEST_SLOTS: '2', HPW_TEST_WAIT_MAX_MS: '300' }), 'linux', root));
    leases.push(d);
    assert.equal(d.slot, 2);
    a.release(); d.release();
  } finally { for (const lease of leases) lease?.release(); }
});

test('F1+F2 tích hợp: test_select --run trên repo nhỏ in TEST_SELECT_WAIT + concurrency env và ghi testsem.log', async () => {
  const repo = fs.mkdtempSync(path.join(tmp, 'repo-'));
  fs.mkdirSync(path.join(repo, 'tests', 'pages'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'tests', 'pages', 'a.test.mjs'), "import test from 'node:test';test('ok',()=>{});\n");
  const r = await child([TS, '--files', 'tests/pages/a.test.mjs', '--run', '--no-cache'], {
    cwd: repo, env: { ...semEnv(repo), HPW_TEST_CONC: '2' },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stderr, /TEST_SELECT_WAIT \d+ slot=1\/1/);
  assert.match(r.stderr, /concurrency=2\(env\)/);
  assert.match(r.stdout, /TEST_SELECT pass=1 fail=0/);
  assert.equal(fs.existsSync(path.join(repo, 'testrun-1')), false);
  assert.match(fs.readFileSync(path.join(repo, 'testsem.log'), 'utf8'), /slot=1\/1/);
});

// Copied verbatim from pre-testconc runTests: reporter and four-line arg builder.
const REPORTER = 'export default async function*(s){const c={pass:0,fail:0,skip:0,files:new Set()};for await(const e of s){if(e.type!=="test:pass"&&e.type!=="test:fail")continue;const d=e.data;if(d.details&&d.details.type==="suite")continue;if(d.skip||d.todo){c.skip++;continue}if(e.type==="test:pass")c.pass++;else{c.fail++;if(d.file)c.files.add(d.file)}}yield JSON.stringify({pass:c.pass,fail:c.fail,skip:c.skip,failedFiles:[...c.files]})+"\\n"}';
const REPORTER_URL = 'data:text/javascript;base64,' + Buffer.from(REPORTER).toString('base64');
function legacyRunArgs(r, opts, dest) {
  const args = [...r.pre, '--test'];
  if (r.concurrency > 0) args.push(`--test-concurrency=${r.concurrency}`);
  if (opts.testTimeout) args.push(`--test-timeout=${opts.testTimeout}`);
  args.push('--test-reporter=spec', '--test-reporter-destination=stdout', `--test-reporter=${REPORTER_URL}`, `--test-reporter-destination=${dest}`, ...r.files);
  return args;
}
function identityFixture() {
  const repo = fs.mkdtempSync(path.join(tmp, 'identity-'));
  fs.mkdirSync(path.join(repo, 'tests', 'net'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'tests', 'net', 'register.mjs'), '');
  return { repo, files: ['tests/root.test.mjs', 'tests/net/net.test.mjs', 'tests/v2/v2.test.mjs', 'tests/pages/page.test.mjs', 'tests/j12b_spots.test.mjs', 'tests/other/other.test.mjs', 'server/test/server.test.js'] };
}
for (const [platform, name] of [
  ['linux', 'TSPORT Linux default is byte-identical to the legacy runner'],
  ['win32', 'TSPORT Windows default is byte-identical to the legacy runner'],
]) {
  test(name, () => {
    const { repo, files } = identityFixture();
    const runs = M.planRuns(repo, files);
    assert.equal(runs.length, 6);
    assert.ok(runs.some((r) => r.files.includes('tests/j12b_spots.test.mjs') && r.concurrency === 1));
    for (const r of runs) {
      assert.equal(Object.hasOwn(r, 'exclusive'), false);
      for (const testTimeout of [undefined, 12345]) {
        const opts = { platform, env: {}, testTimeout };
        assert.deepEqual(M.runArgs(r, opts, 'd.json').args, legacyRunArgs(r, opts, 'd.json'));
      }
    }
    assert.equal(M.macTestConc(platform, {}), 0);
    assert.equal(M.testSlotConf('testrun', {}, platform, tmp), null);
    assert.equal(M.loadDarwinTests({}, platform), null);
  });
}

function miniRepo() {
  const repo = fs.mkdtempSync(path.join(tmp, 'cli-'));
  const files = {
    'js/flag.js': 'export const flag = true;\n',
    'tests/net/register.mjs': '',
    'tests/root.test.mjs': "import test from 'node:test';test('TSPORT root fixture ran',()=>{});\n",
    'tests/pages/a.test.mjs': "import '../../js/flag.js';import test from 'node:test';test('TSPORT pages fixture ran',()=>{});\n",
  };
  // Keep the selected pair below FULL_SHARE, including in the quarantine case.
  for (let i = 0; i < 6; i++) files[`tests/other/fill${i}.test.mjs`] = "import test from 'node:test';test('fill',()=>{});\n";
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(repo, name);
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content);
  }
  return repo;
}
const pair = 'tests/pages/a.test.mjs,tests/root.test.mjs';
function workDir() { return fs.mkdtempSync(path.join(tmp, 'work-')); }
function darwinList(work, entries) {
  fs.mkdirSync(path.join(work, 'mac-kit'), { recursive: true });
  fs.writeFileSync(path.join(work, 'mac-kit', 'darwin_tests.json'), JSON.stringify(entries));
}

test('TSPORT Linux child defaults leave HOME empty and create no semaphore', async () => {
  const home = workDir(), repo = miniRepo();
  const r = await child([TS, '--files', pair, '--run', '--no-cache'], {
    cwd: repo, platform: 'linux', env: { HOME: home, USERPROFILE: home },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stderr, /TEST_SELECT_RUN \[pages\+wave7\+mapdata\] 1 tệp, concurrency=mặc định/);
  assert.match(r.stderr, /TEST_SELECT_RUN \[root\+net \(register\)\] 1 tệp, concurrency=1/);
  assert.doesNotMatch(r.stdout + r.stderr, /TEST_SELECT_(?:WAIT|OVERFLOW|QUEUED|FIXEDPORT|DARWIN)/);
  assert.deepEqual(fs.readdirSync(home), []);
  assert.equal(fs.existsSync(path.join(home, '.locks')), false);
});

test('TSPORT darwin child defaults use 4 workers and release slot 1/10', async () => {
  const work = workDir(), repo = miniRepo();
  const r = await child([TS, '--files', pair, '--run', '--no-cache'], {
    cwd: repo, platform: 'darwin', env: { HPW_MAC_WORK: work },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stderr, /TEST_SELECT_WAIT \d+ slot=1\/10/);
  assert.match(r.stderr, /\[pages\+wave7\+mapdata\] 1 tệp, concurrency=4\(env\)/);
  assert.match(fs.readFileSync(path.join(work, 'macq', 'logs', 'testsem.log'), 'utf8'), /slot=1\/10/);
  assert.equal(fs.existsSync(path.join(work, '.locks', 'testrun-1')), false);
});

test('TSPORT darwin child quarantines an unchanged dependent test', async () => {
  const work = workDir(), repo = miniRepo();
  darwinList(work, { quarantine: [{ file: 'tests/pages/a.test.mjs', reason: 'fixture leak', fixJob: 'TSPORT' }], exclusive: [] });
  const r = await child([TS, '--files', 'js/flag.js', '--run', '--no-cache'], {
    cwd: repo, platform: 'darwin', env: { HPW_MAC_WORK: work },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /TEST_SELECT_DARWIN_SKIP tests\/pages\/a\.test\.mjs/);
  assert.doesNotMatch(r.stdout, /TSPORT pages fixture ran/);
  assert.match(r.stdout, /TEST_SELECT pass=0 fail=0 files=0/);
});

test('TSPORT darwin child runs exclusive fixtures under the fixed-port lock without opening ports', async () => {
  const work = workDir(), repo = miniRepo();
  darwinList(work, { quarantine: [], exclusive: [{ file: 'tests/pages/a.test.mjs', reason: 'fixture only', fixJob: 'TSPORT' }] });
  const r = await child([TS, '--files', 'js/flag.js', '--run', '--no-cache'], {
    cwd: repo, platform: 'darwin', env: { HPW_MAC_WORK: work },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stderr, /concurrency=1 exclusive\(fixed-port\)/);
  assert.match(r.stderr, /TEST_SELECT_FIXEDPORT_WAIT \d+ slot=1\/1/);
  assert.match(r.stdout, /TSPORT pages fixture ran/);
  assert.equal(fs.existsSync(path.join(work, '.locks', 'test-fixedport-1')), false);
  assert.equal(fs.existsSync(path.join(work, '.locks', 'testrun-1')), false);
});

test('TSPORT Linux child opts in only through HPW_TEST_CONC and HPW_TEST_SLOTS', async () => {
  const work = workDir(), repo = miniRepo();
  const r = await child([TS, '--files', pair, '--run', '--no-cache'], {
    cwd: repo, platform: 'linux', env: { HPW_MAC_WORK: work, HPW_TEST_CONC: '2', HPW_TEST_SLOTS: '1' },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stderr, /concurrency=2\(env\)/);
  assert.match(r.stderr, /TEST_SELECT_WAIT \d+ slot=1\/1/);
  assert.equal(fs.existsSync(path.join(work, '.locks', 'testrun-1')), false);
});
