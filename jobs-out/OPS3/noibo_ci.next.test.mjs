// node --test noibo_ci.next.test.mjs; no network/docker/real queue writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const M = await import(process.env.OPS3_CI_MODULE ? pathToFileURL(path.resolve(process.env.OPS3_CI_MODULE)).href : import.meta.url.replace(/\.test\.mjs$/, '.mjs'));
const SHA = '1'.repeat(40), IID = `sha256:${'2'.repeat(64)}`;
const SECRET = 'OPS3_FAKE_SECRET_DO_NOT_LOG_8675309';
const tmp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ops3-ci-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const xml = (pass, fail = 0, skipped = 0) => `<testsuites><testsuite><testcase name="example">${fail ? '<failure message="fixture failure">details</failure>' : ''}</testcase></testsuite><!-- tests ${pass + fail + skipped} --><!-- pass ${pass} --><!-- fail ${fail} --><!-- skipped ${skipped} --><!-- todo 0 --><!-- cancelled 0 --></testsuites>`;
function plan() {
  return { sha: SHA, conc: 16, browserConc: 2, serverConc: 4, fileTimeoutS: 900,
    entries: M.buildPlan(['tests/pass.test.mjs', 'tests/fail.test.mjs', 'tests/skip.test.mjs', 'server/test/tap.test.js', 'tests/gone.test.mjs', 'tests/timeout.test.mjs']) };
}
function fixture(p) {
  const files = { 'DONE': 'fixture done\n', 'container.log': 'fixture container\n' }, records = [];
  for (const e of p.entries) {
    const kind = path.basename(e.file).split('.')[0];
    if (kind === 'gone') { records.push({ n: e.n, id: e.id, missing: true }); continue; }
    const fail = kind === 'fail' || kind === 'tap', timeout = kind === 'timeout';
    records.push({ n: e.n, id: e.id, code: timeout ? null : fail ? 1 : 0, signal: timeout ? 'SIGKILL' : null, timedOut: timeout, ms: 11 });
    files[`j/${e.n}.xml`] = kind === 'tap' || timeout ? '<testsuites>' : xml(1, +fail, +(kind === 'skip'));
    files[`f/${e.n}.log`] = `TAP version 13\n${fail ? "not ok 1 - fixture\n  ---\n  error: 'fixture failure'\n  failureType: 'testCodeFailure'\n  ..." : 'ok 1 - fixture'}\n# tests 1\n# pass ${fail ? 0 : 1}\n# fail ${fail ? 1 : 0}\n# skipped 0\n`;
  }
  files['results.ndjson'] = records.map((r) => JSON.stringify(r)).join('\n') + '\n';
  return files;
}
function wire(p, files = fixture(p), container = { code: 0 }) {
  return [JSON.stringify({ meta: { sha: p.sha, imageId: IID, deps: {}, container } }),
    ...Object.entries(files).map(([name, data]) => JSON.stringify({ name, data: Buffer.from(data).toString('base64') })), JSON.stringify({ end: p.sha })].join('\n') + '\n';
}
function harness(t, { outcomes = [], at = 'worker', transform = (x) => x, ...overrides } = {}) {
  const d = tmp(t), calls = [], logs = [], p = plan(); let failures = 0, locals = 0;
  const fakeExec = async (cmd, args, opts = {}) => {
    const command = args.at(-1); calls.push({ cmd, args, opts });
    const stage = cmd === 'git' || command.includes('cat-file') ? 'git' : opts.input ? 'upload' : opts.stdoutFile ? 'download' : command.includes('--remote-worker') ? 'worker' : 'cleanup';
    if (stage === at && failures < outcomes.length) {
      const code = outcomes[failures++]; if (code !== 0) return { code, stdout: SECRET, stderr: SECRET, error: new Error(SECRET) };
    }
    if (opts.stdoutFile) fs.writeFileSync(opts.stdoutFile, transform(wire(p)));
    return { code: 0, stdout: command.includes('cat-file') ? 'HPCI_PRESENT\n' : '' };
  };
  const runner = M.createRemoteRunner({ requested: 'vps2', exec: fakeExec, plan: () => p, files: () => ({ 'noibo_ci.mjs': 'trusted runner' }),
    logLine: (l) => logs.push(l), recordFile: path.join(d, 'running'), resourceCheck: () => null,
    local: async () => { locals++; return 'local-result'; }, ...overrides });
  return { d, p, runner, calls, logs, locals: () => locals };
}

test('remote host contract: CI_HOST=vps2 exposes the remote runner (fails on base)', () => {
  assert.equal(typeof M.createRemoteRunner, 'function', 'CI_HOST=vps2 must select a remote runner, not laptop Docker');
  assert.equal(typeof M.ciExec, 'function');
});

test('remote fixtures: same parser, skip regression, TAP fallback, timeout and raw bytes as local', async (t) => {
  const h = harness(t), dir = path.join(h.d, 'remote'), st = { counts: { 'tests/skip.test.mjs': { ran: 1, skipped: 0 } } };
  const r = await h.runner.run(SHA, dir, st);
  const localDir = path.join(h.d, 'local'); fs.mkdirSync(localDir);
  for (const [name, data] of Object.entries(fixture(h.p))) { const f = path.join(localDir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
  const l = M._test.finishSuite(SHA, localDir, structuredClone(st), h.p.entries, { code: 0 }, 16, Date.now());
  assert.deepEqual(r.info, l.info); assert.deepEqual(r.status, l.status);
  assert.equal(r.status['tests/skip.test.mjs'], 'skip'); assert.equal(r.info.find((x) => x.file.includes('gone')).status, 'missing');
  assert.match(r.info.find((x) => x.file.includes('timeout')).why, /quá 900s/);
  assert.deepEqual(fs.readFileSync(`${dir}/raw.log.gz`), fs.readFileSync(`${localDir}/raw.log.gz`));
  assert.deepEqual(h.logs, []); assert.equal(h.locals(), 0); assert.equal(st.imageId, IID);
});

test('transport pins exact SHA, keeps command flags/pools/timeouts, sends only trusted files and result artifacts', async (t) => {
  const h = harness(t); await h.runner.run(SHA, path.join(h.d, 'run'), {});
  const pin = h.calls.find((c) => c.args.at(-1).includes('cat-file'));
  assert.match(pin.args.at(-1), new RegExp(`${SHA}\\^\\{commit\\}`)); assert.match(pin.args.at(-1), /update-ref.*refs\/heads\/hp-ci\/hp-ci-/);
  assert.ok(h.calls.every((c) => !c.args.includes('push'))); assert.ok(pin.args.includes('6032')); assert.ok(pin.args.some((a) => a.endsWith('hp_vps_ed25519')));
  const upload = JSON.parse(h.calls.find((c) => c.opts.input).opts.input), p = JSON.parse(upload['out/plan.json']);
  assert.equal(p.conc, 16); assert.equal(p.serverConc, 4); assert.equal(p.browserConc, 2); assert.equal(p.fileTimeoutS, 900);
  assert.deepEqual(p.entries, h.p.entries); assert.deepEqual(Object.keys(upload).sort(), ['noibo_ci.mjs', 'out/plan.json']);
  const worker = h.calls.find((c) => c.args.at(-1).includes('--remote-worker'));
  assert.match(worker.args.at(-1), /flock/); assert.match(worker.args.at(-1), /CI_RUN_TIMEOUT_MIN=240/);
  assert.ok(h.calls.every((c) => c.opts.timeout > 0));
  const names = fs.readdirSync(path.join(h.d, 'run')); assert.ok(!names.includes('remote-artifacts.ndjson')); assert.ok(!names.includes('node_modules'));
  assert.equal(fs.existsSync(path.join(h.d, 'running')), false);
});

for (const at of ['git', 'upload', 'worker', 'download']) test(`two ${at} failures: one redacted fallback, then latch laptop for rerun/bisect`, async (t) => {
  const code = at === 'worker' ? 71 : 255, h = harness(t, { at, outcomes: [code, code] });
  assert.equal(await h.runner.run(SHA, path.join(h.d, 'run'), {}), 'local-result');
  assert.equal(h.runner.host, 'laptop'); assert.equal(h.locals(), 1); assert.equal(h.logs.length, 1);
  assert.match(h.logs[0], /^CI_HOST_FALLBACK vps2 -> laptop failures=2 stage=/); assert.ok(!h.logs.join('').includes(SECRET));
  const before = h.calls.length;
  assert.equal(await h.runner.run('3'.repeat(40), path.join(h.d, 'bisect'), {}, { only: ['tests/pass.test.mjs'], byId: true, conc: 1 }), 'local-result');
  assert.equal(h.calls.length, before); assert.equal(h.locals(), 2); assert.equal(h.logs.length, 1);
});

test('one SSH failure then success: retry same SHA, no fallback, unique scratch refs and dirs', async (t) => {
  const h = harness(t, { outcomes: [255, 0] }); const r = await h.runner.run(SHA, path.join(h.d, 'run'), {});
  assert.equal(r.status['tests/pass.test.mjs'], 'pass'); assert.deepEqual(h.logs, []); assert.equal(h.runner.host, 'vps2');
  const pins = h.calls.filter((c) => c.args.at(-1).includes('cat-file')); assert.equal(pins.length, 2); assert.notEqual(pins[0].args.at(-1), pins[1].args.at(-1));
});

test('test failures/timeout are results: never retry transport or fallback', async (t) => {
  const h = harness(t); const r = await h.runner.run(SHA, path.join(h.d, 'run'), {});
  assert.equal(r.status['tests/fail.test.mjs'], 'fail'); assert.equal(r.status['tests/timeout.test.mjs'], 'fail');
  assert.equal(h.calls.filter((c) => c.args.at(-1).includes('cat-file')).length, 1); assert.deepEqual(h.logs, []);
});

for (const [name, transform] of [
  ['missing terminator', (s) => s.slice(0, s.lastIndexOf('{"end"'))],
  ['wrong SHA', (s) => s.replaceAll(SHA, '4'.repeat(40))],
  ['path traversal', (s) => s.replace('container.log', '../escaped.log')],
  ['unexpected file', (s) => s.replace('container.log', 'credentials.env')],
  ['malformed stream', () => SECRET],
]) test(`reject ${name} twice and fall back without printing transport payload`, async (t) => {
  const h = harness(t, { transform }); assert.equal(await h.runner.run(SHA, path.join(h.d, 'run'), {}), 'local-result');
  assert.equal(h.logs.length, 1); assert.ok(!h.logs.join('').includes(SECRET)); assert.equal(fs.existsSync(path.join(h.d, 'escaped.log')), false);
});

test('mode off: no SSH/git push; local runner gets exact options; fallback obeys laptop RAM limit', async (t) => {
  let received = null;
  const h = harness(t, { requested: '', local: async (...a) => { received = a; return 'local'; } });
  const st = {}, opts = { conc: 1, only: ['tests/pass.test.mjs'], byId: true };
  assert.equal(await h.runner.run(SHA, path.join(h.d, 'run'), st, opts), 'local'); assert.deepEqual(h.calls, []);
  assert.equal(received[2], st); assert.equal(received[3], opts);
  const denied = harness(t, { outcomes: [255, 255], resourceCheck: () => 'RAM fixture insufficient' });
  await assert.rejects(denied.runner.run(SHA, path.join(denied.d, 'run'), {}), /RAM fixture insufficient/); assert.equal(denied.locals(), 0);
});

test('remote mode ignores laptop RAM/15 GB worktree reserve, retains 1 GB result reserve and local/worker limits', () => {
  const statfs = () => ({ bavail: 2, bsize: 2 ** 30 });
  assert.equal(M._test.resourcesFor('vps2', { freeMb: 128, statfs }), null);
  assert.match(M._test.resourcesFor('laptop', { freeMb: 128, statfs }), /RAM/);
  assert.match(M._test.resourcesFor('worker', { freeMb: 128, statfs }), /RAM/);
  assert.match(M._test.resourcesFor('vps2', { freeMb: 128, statfs: () => ({ bavail: 0, bsize: 1 }) }), /1 — chờ/);
});

test('ciExec drops stderr secrets, bounds runtime and output, reports missing executables safely', { timeout: 8000 }, async (t) => {
  const r = await M.ciExec(process.execPath, ['-e', `process.stderr.write('${SECRET}');process.stdout.write('ok')`], { timeout: 2000 });
  assert.equal(r.stdout, 'ok'); assert.ok(!JSON.stringify(r).includes(SECRET));
  const timeout = await M.ciExec(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { timeout: 100 }); assert.equal(timeout.timedOut, true);
  const over = await M.ciExec(process.execPath, ['-e', 'process.stdout.write("x".repeat(10000))'], { timeout: 2000, maxBytes: 20 }); assert.equal(over.over, true);
  const missing = await M.ciExec(path.join(tmp(t), 'missing-executable'), [], { timeout: 2000 }); assert.notEqual(missing.code, 0);
});

test('bisect sends every tested SHA through VPS2 and preserves culprit grouping', async (t) => {
  const h = harness(t), visited = [];
  const runner = M.createRemoteRunner({ requested: 'vps2', exec: async (cmd, args, o = {}) => {
    if (args.at(-1).includes('cat-file')) visited.push(args.at(-1).match(/([0-9a-f]{40})\^\{commit\}/)[1]);
    if (o.stdoutFile) { const p = { ...h.p, sha: visited.at(-1) }; fs.writeFileSync(o.stdoutFile, wire(p)); }
    return { code: 0, stdout: args.at(-1).includes('cat-file') ? 'HPCI_PRESENT\n' : '' };
  }, plan: (sha) => ({ ...h.p, sha }), files: () => ({}), recordFile: null, resourceCheck: () => null, logLine: () => assert.fail('fallback') });
  const groups = await M.bisect(8, ['a', 'b'], async (i) => {
    await runner.run(String(i + 1).repeat(40), path.join(h.d, `b${i}`), {}, { only: ['tests/pass.test.mjs'], byId: true });
    return ['a', 'b'].filter((f) => i >= (f === 'a' ? 2 : 6));
  });
  assert.deepEqual(groups, [{ index: 2, files: ['a'] }, { index: 6, files: ['b'] }]); assert.ok(visited.length >= 3);
});

test('cold mirror fetches a bundle containing the exact SHA without any git push or source ref write', { timeout: 15000 }, async (t) => {
  const d = tmp(t), repo = path.join(d, 'source'), mirror = path.join(d, 'mirror');
  const git = async (...args) => { const r = await M.ciExec('git', args, { timeout: 3000 }); assert.equal(r.code, 0); return r.stdout.trim(); };
  await git('init', '-q', repo);
  fs.writeFileSync(path.join(repo, 'file'), 'old'); await git('-C', repo, 'add', 'file');
  await git('-C', repo, '-c', 'user.name=OPS3 test', '-c', 'user.email=ops3@example.invalid', 'commit', '-qm', 'old');
  const anchor = await git('-C', repo, 'rev-parse', 'HEAD'); await git('clone', '-q', '--bare', repo, mirror);
  fs.writeFileSync(path.join(repo, 'file'), 'new'); await git('-C', repo, 'add', 'file');
  await git('-C', repo, '-c', 'user.name=OPS3 test', '-c', 'user.email=ops3@example.invalid', 'commit', '-qm', 'new');
  const sha = await git('-C', repo, 'rev-parse', 'HEAD'), before = await git('-C', repo, 'show-ref');
  let planSent, bundleFetched = false;
  const runner = M.createRemoteRunner({ requested: 'vps2', repo, recordFile: null, files: () => ({}), plan: () => ({ ...plan(), sha }),
    local: () => assert.fail('must use remote'), logLine: () => assert.fail('must not fallback'),
    exec: async (cmd, args, o = {}) => {
      assert.ok(!args.includes('push'));
      if (cmd === 'git') return M.ciExec(cmd, args, o);
      if (args.at(-1).includes('cat-file')) return { code: 0, stdout: anchor + '\n' };
      if (o.input) planSent = JSON.parse(JSON.parse(o.input)['out/plan.json']);
      if (o.stdinFile) {
        const ref = (await git('-C', repo, 'bundle', 'list-heads', o.stdinFile)).split(' ')[1];
        await git('-C', mirror, 'fetch', '-q', '--no-tags', o.stdinFile, `${ref}:${ref}`);
        assert.equal(await git('-C', mirror, 'rev-parse', ref), sha); bundleFetched = true;
      }
      if (o.stdoutFile) fs.writeFileSync(o.stdoutFile, wire(planSent));
      return { code: 0, stdout: '' };
    } });
  const result = await runner.run(sha, path.join(d, 'out'), {});
  assert.equal(result.status['tests/pass.test.mjs'], 'pass'); assert.equal(bundleFetched, true);
  assert.equal(await git('-C', repo, 'show-ref'), before);
});

test('remote plan clamps concurrency to 16 and forwards filtered rerun options', async (t) => {
  let options;
  const h = harness(t, { plan: (sha, st, opts) => { options = opts; return { ...plan(), conc: opts.conc }; } });
  await h.runner.run(SHA, path.join(h.d, 'run'), {}, { conc: 99, byId: true, only: ['tests/pass.test.mjs'] });
  assert.deepEqual(options, { conc: 16, byId: true, only: ['tests/pass.test.mjs'] });
});

test('local and remote fixtures emit identical CI_FAIL/CI_SKIP/CI_OK and CIFIX protocol text', async (t) => {
  const d = tmp(t), h = harness(t), original = console.log, stdout = [];
  const OriginalDate = Date, stamp = Date.now();
  globalThis.Date = class extends OriginalDate { constructor(...a) { super(...(a.length ? a : [stamp])); } static now() { return stamp; } };
  console.log = (line) => stdout.push(line); t.after(() => { console.log = original; globalThis.Date = OriginalDate; M._test.setRunner(null); });
  async function cycle(mode) {
    const root = path.join(d, 'protocol'); fs.rmSync(root, { recursive: true, force: true }); M._test.setSandbox(root);
    const local = async (sha, dir, st) => {
      fs.mkdirSync(dir, { recursive: true }); const p = plan();
      for (const [name, data] of Object.entries(fixture(p))) { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
      return M._test.finishSuite(sha, dir, st, p.entries, { code: 0 }, 16, Date.now());
    };
    const r = mode === 'local' ? M.createRemoteRunner({ requested: '', local, resourceCheck: () => null }) : h.runner;
    M._test.setRunner(r);
    const st = { tested: '5'.repeat(40), results: Object.fromEntries(plan().entries.map((e) => [e.id, 'pass'])), counts: { 'tests/skip.test.mjs': { ran: 1, skipped: 0 } } };
    await M._test.cycle(SHA, st);
    await M._test.cycle(SHA, st);
    const lines = fs.readFileSync(M._test.paths().L, 'utf8');
    const fix = { k: 7, tag: 'OPS3', merge: SHA, n: 1, now: '12:00' };
    return { lines, job: M.jobText(fix), spec: M.specText({ ...fix, tip: SHA, prev: '5'.repeat(40), entries: [] }) };
  }
  const local = await cycle('local'), remote = await cycle('remote');
  assert.equal(remote.lines, local.lines); assert.match(remote.lines, /^CI_FAIL /m); assert.match(remote.lines, /^CI_SKIP /m); assert.match(remote.lines, /^CI_TIMEOUT /m); assert.doesNotMatch(remote.lines, /^CI_OK /m);
  assert.equal(remote.job, local.job); assert.equal(remote.spec, local.spec);
  M._test.setRunner(null);
});

test('local and remote cycles without resource failures still emit CI_OK', async (t) => {
  const d = tmp(t), p = { ...plan(), entries: plan().entries.filter((e) => e.file === 'tests/pass.test.mjs') };
  const h = harness(t, { plan: () => p, transform: () => wire(p) });
  t.after(() => M._test.setRunner(null));
  for (const mode of ['local', 'remote']) {
    M._test.setSandbox(path.join(d, mode));
    const local = async (sha, dir, st) => {
      for (const [name, data] of Object.entries(fixture(p))) { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
      return M._test.finishSuite(sha, dir, st, p.entries, { code: 0 }, 16, Date.now());
    };
    M._test.setRunner(mode === 'local' ? M.createRemoteRunner({ requested: '', local, resourceCheck: () => null }) : h.runner);
    const st = { tested: '5'.repeat(40), results: { 'tests/pass.test.mjs': 'pass' } };
    await M._test.cycle(SHA, st);
    await M._test.cycle(SHA, st);
    const lines = fs.readFileSync(M._test.paths().L, 'utf8');
    assert.match(lines, /^CI_OK /m); assert.doesNotMatch(lines, /^CI_(?:OOM|TIMEOUT) /m);
  }
});

test('CI_COVERED retains pending failures while a sent follow-up is open, without allocating any CIFIX', (t) => {
  const d = tmp(t); M._test.setSandbox(d); const p = M._test.paths();
  fs.writeFileSync(path.join(p.QV2, '09-OPS3PFU.sent'), 'fixture');
  const st = { results: { 'tests/fail.test.mjs': 'fail' }, pending: [{ tag: 'OPS3P', ids: ['tests/fail.test.mjs'], merge: SHA, tip: SHA, prev: SHA }] };
  M._test.flushPending(st, ''); M._test.flushPending(st, '');
  assert.equal(st.pending.length, 1); assert.equal(Object.keys(st.cifix || {}).length, 0);
  const text = fs.readFileSync(p.L, 'utf8'); assert.equal((text.match(/^CI_COVERED /gm) || []).length, 1);
  assert.match(text, /^CI_COVERED OPS3P: vòng sửa 09-OPS3PFU.sent đang chạy\/chờ — chưa mở CIFIX, CI lượt sau xét lại \d\d:\d\d$/m);
  assert.deepEqual(fs.readdirSync(p.QV2), ['09-OPS3PFU.sent']);
});
