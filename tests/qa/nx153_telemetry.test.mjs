import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pathHas } from '../helpers/env_gate.mjs';

const repo = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const modulePath = path.join(repo, 'tools/qa/ci_test_telemetry.mjs');
// Native Windows literals below describe owned virtual fixtures, never host inputs.
// Missing local behavior is an assertion failure; no environment skip hides it.
const api = pathHas(modulePath) ? await import(pathToFileURL(modulePath)) : null;
const base = '63f855fcbf65622f42e717c4e9eb816a7bc91f84';
const sha = 'a'.repeat(40), imageId = `sha256:${'b'.repeat(64)}`;
const config = { imageId, cpus: 2, memoryLimitBytes: 1073741824 };
const requireApi = () => {
  assert.ok(api, 'missing behavior: bounded CI telemetry reader and persisted fake-exec launcher must exist');
  for (const name of ['readCiTestTelemetry', 'validateTargetedReruns', 'launchTargetedRerun']) {
    assert.equal(typeof api[name], 'function', `missing behavior: ${name}`);
  }
  return api;
};
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const cleanups = new WeakMap();
function after(t, cleanup) {
  if (!cleanups.has(t)) {
    const stack = []; cleanups.set(t, stack);
    t.after(async () => {
      const errors = [];
      for (const close of stack.reverse()) try { await close(); } catch (e) { errors.push(e); }
      if (errors.length) throw new AggregateError(errors, 'NX153 cleanup failed');
    });
  }
  cleanups.get(t).push(cleanup);
}
function scratch(t) {
  const parent = process.env.NX153_TEST_TMP || os.tmpdir();
  fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(parent), 'nx153-'));
  after(t, () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
async function runNode(t, argv, extra = {}) {
  const child = spawn(process.execPath, argv, { timeout: 5000, killSignal: 'SIGKILL',
    signal: t.signal, windowsHide: true, ...extra });
  let stdout = '', stderr = '';
  child.stdout.setEncoding('utf8').on('data', data => { stdout += data; });
  child.stderr.setEncoding('utf8').on('data', data => { stderr += data; });
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
  after(t, async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed.catch(() => {});
  });
  return closed;
}
function runScript(t, source, argv = []) {
  // Keep generated hook/module source out of Windows' command-line length limit.
  const script = path.join(scratch(t), 'child.mjs');
  fs.writeFileSync(script, source);
  return runNode(t, [script, ...argv]);
}
function holdExec(t, launch) {
  const started = Promise.withResolvers(), release = Promise.withResolvers();
  const running = launch(async () => { started.resolve(); await release.promise; return { code: 0 }; });
  // Observe validation/reservation rejection as well as entry to exec. Polling for
  // entry alone used to spin forever when Windows rejected a native path first.
  const ready = Promise.race([started.promise, running.then(() => assert.fail('launcher completed without exec'))]);
  after(t, async () => { release.resolve(); await running.catch(() => {}); });
  return { ready, running, release: release.resolve };
}
function entry(overrides = {}) {
  return { n: 0, id: 'tests/example.test.mjs', file: 'tests/example.test.mjs', group: 'net',
    cwd: '/w', rel: 'tests/example.test.mjs', args: ['--import', './tests/net/register.mjs'],
    strict: false, ...overrides };
}
function command(e) {
  return `${e.cwd === '/w' ? '' : 'cd server && '}${e.strict ? 'HP_TEST_STRICT=1 ' : ''}node ${e.args.length ? e.args.join(' ') + ' ' : ''}--test --test-concurrency=1 ${e.rel}`;
}
function fixture(t, { entries = [entry()], results, summaries, metadata = {}, done = true, container = '' } = {}) {
  const root = scratch(t), artifacts = path.join(root, 'run');
  fs.mkdirSync(artifacts);
  const write = (name, value) => {
    const target = path.join(artifacts, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, typeof value === 'string' ? value : JSON.stringify(value) + '\n');
  };
  write('plan.json', { sha, ...metadata, entries });
  write('summary.json', { sha, at: '2026-11-08T00:00:00.000Z', seconds: 9, conc: 8, imageId,
    ...metadata, entries: summaries || entries.map(e => ({ ...e, cmd: command(e), status: 'pass', ms: 12,
      code: 0, signal: null, tests: 1, pass: 1, fail: 0, cancelled: 0 })) });
  const rows = results || entries.map(e => ({ n: e.n, id: e.id, ...(e.attempt ? { attempt: e.attempt } : {}),
    code: 0, signal: null, timedOut: false, ms: 12 }));
  write('results.ndjson', rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  write('container.log', container);
  if (done) write('DONE', 'completed\n');
  return { root, artifacts, write };
}
function request(attempt = 'a1', overrides = {}) {
  return { attempt, file: 'tests/v2/g11_property.test.mjs', group: 'v2', deadlineMs: 1000,
    cwd: '/w', argv: ['node', '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1',
      'tests/v2/g11_property.test.mjs'], ...overrides };
}
const manifest = (attempts = [request()], overrides = {}) => ({ sourceSha: base, config, attempts, ...overrides });
const options = extra => ({ repo, sourceSha: base, config, ...extra });
const read = f => requireApi().readCiTestTelemetry({ artifacts: f.artifacts });

test('NX153: bounded telemetry API exists and has the versioned contract', { timeout: 15_000 }, () => {
  assert.equal(requireApi().CI_TEST_TELEMETRY_VERSION, 'ci-test-telemetry/1');
});

test('NX153: summary metadata, provenance and unmeasured memory survive missing optional raw logs', { timeout: 15_000 }, async t => {
  const f = fixture(t), before = hash(fs.readFileSync(path.join(f.artifacts, 'summary.json')));
  const out = await read(f), r = out.rows[0];
  assert.equal(r.sourceSha, sha); assert.equal(r.attempt, null); assert.equal(r.runAt, '2026-11-08T00:00:00.000Z');
  assert.equal(r.runConcurrency, 8); assert.equal(r.runSeconds, 9); assert.equal(r.durationMs, 12);
  assert.equal(r.failureCategory, 'pass'); assert.equal(r.status, 'pass');
  assert.equal(r.peakRssBytes, null); assert.equal(r.peakSource, 'UNMEASURED');
  assert.equal(r.cpus, null); assert.equal(r.memoryLimitBytes, null);
  assert.match(r.artifactSha256, /^[a-f0-9]{64}$/);
  assert.ok(r.provenance.some(p => p.path === 'summary.json' && p.sha256 === before));
  assert.ok(r.missingEvidence.includes('j/0.xml'));
  assert.deepEqual(r.commandIdentity.argv, ['node', '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', 'tests/example.test.mjs']);
  assert.equal(before, hash(fs.readFileSync(path.join(f.artifacts, 'summary.json'))));
});

test('NX153: joins retain overlapping file/n groups, source runs and explicit attempts', { timeout: 15_000 }, async t => {
  const a = entry({ file: 'tests/wave7_sample.test.mjs', id: 'tests/wave7_sample.test.mjs', rel: 'tests/wave7_sample.test.mjs', attempt: 'first' });
  const b = { ...a, id: `${a.file}#pages`, group: 'pages', args: [] };
  const c = { ...a, attempt: 'second' };
  const f = fixture(t, { entries: [a, b, c] });
  const out = await read(f);
  assert.equal(out.rows.length, 3); assert.equal(new Set(out.rows.map(r => r.identity)).size, 3);
  assert.deepEqual(out.rows.map(r => [r.group, r.attempt]), [['net', 'first'], ['pages', 'first'], ['net', 'second']]);
  const other = fixture(t, { metadata: { sha: 'c'.repeat(40), runId: 'another-run' } });
  assert.notEqual((await read(other)).rows[0].identity, out.rows[0].identity);
});

test('NX153: corrupted join identity is rejected even with unchanged plausible totals', { timeout: 15_000 }, async t => {
  requireApi();
  for (const corrupt of [{ id: 'tests/other.test.mjs' }, { file: 'tests/other.test.mjs' }, { group: 'pages' },
    { sourceSha: 'd'.repeat(40) }, { attempt: 'invented' }, { n: 1 }, { runId: 'other' }]) {
    const f = fixture(t, { results: [{ n: 0, id: entry().id, code: 0, ms: 12, ...corrupt }] });
    await assert.rejects(read(f), /identity|join|attempt|run/i);
  }
});

test('NX153: missing results, cancelled runs, contradictions and partial raw evidence cannot pass', { timeout: 15_000 }, async t => {
  requireApi();
  const missing = fixture(t); missing.write('results.ndjson', '');
  assert.equal((await read(missing)).rows[0].failureCategory, 'incomplete');
  const cancelled = fixture(t, { metadata: { cancelled: true } });
  assert.equal((await read(cancelled)).rows[0].failureCategory, 'incomplete');
  const unfinished = fixture(t, { done: false });
  assert.equal((await read(unfinished)).rows[0].failureCategory, 'incomplete');
  const conflict = fixture(t, { results: [{ n: 0, id: entry().id, code: 1, ms: 12 }, { n: 0, id: entry().id, code: 0, ms: 12 }] });
  const r = (await read(conflict)).rows[0];
  assert.equal(r.observations.results.length, 2); assert.ok(r.contradictions.length); assert.notEqual(r.status, 'pass');
  const partial = fixture(t); partial.write('j/0.xml', '<?xml version="1.0"?><testsuites>\n');
  assert.equal((await read(partial)).rows[0].failureCategory, 'incomplete');
});

test('NX153: deadline wins, structured signals differ from assertion text, and OOM confidence is retained', { timeout: 15_000 }, async t => {
  requireApi();
  const cases = [
    [{ code: 0, signal: null }, { status: 'pass' }, 'pass', null],
    [{ code: 1, signal: null }, { status: 'fail', failures: [{ type: 'testCodeFailure', message: 'assertion mentions SIGKILL' }] }, 'assertion', null],
    [{ code: null, signal: 'SIGKILL', timedOut: true }, { status: 'fail' }, 'deadline', 'confirmed'],
    [{ code: null, signal: 'SIGTERM' }, { status: 'fail' }, 'signal-kill', 'confirmed'],
    [{ code: null, signal: 'SIGKILL' }, { status: 'fail' }, 'oom-suspected', 'suspected'],
    [{ code: null, signal: 'SIGKILL', oomKilled: true }, { status: 'fail' }, 'oom-confirmed', 'confirmed'],
    [{ code: 1, signal: null }, { status: 'fail', failures: [{ type: 'testCodeFailure', message: 'test failed', code: 'ERR_TEST_FAILURE', exitCode: null, signal: 'SIGKILL' }] }, 'oom-suspected', 'suspected'],
    [{ code: 0, signal: null }, { status: 'skip', skipped: 1, pass: 0 }, 'skipped', null],
  ];
  for (const [result, summary, category, confidence] of cases) {
    const f = fixture(t, { results: [{ n: 0, id: entry().id, ms: 12, ...result }],
      summaries: [{ ...entry(), cmd: command(entry()), ms: 12, tests: 1, ...result, ...summary }] });
    const r = (await read(f)).rows[0];
    assert.equal(r.failureCategory, category); assert.equal(r.resourceOutcome?.confidence ?? null, confidence);
  }
});

test('NX153: all peak sources retain units and whole-container scope without inferring limits', { timeout: 15_000 }, async t => {
  requireApi();
  for (const memory of [
    { source: 'gnu-time-maxrss', value: 123, unit: 'KiB' },
    { source: 'cgroup-memory.peak', value: 456789, unit: 'bytes', freshContainer: true },
    { source: 'process-tree-sample', value: 123456, unit: 'bytes' },
  ]) {
    const f = fixture(t, { results: [{ n: 0, id: entry().id, code: 0, ms: 12, memory }],
      container: JSON.stringify({ type: 'container-config', sourceSha: sha, ...config }) + '\n' });
    const r = (await read(f)).rows[0];
    assert.equal(r.peakSource, memory.source); assert.equal(r.peakRssBytes, memory.value * (memory.unit === 'KiB' ? 1024 : 1));
    assert.equal(r.measurements[0].unit, memory.unit); assert.equal(r.cpus, 2); assert.equal(r.memoryLimitBytes, config.memoryLimitBytes);
    if (memory.source === 'cgroup-memory.peak') assert.equal(r.measurements[0].scope, 'whole-fresh-container');
  }
  const stale = fixture(t, { results: [{ n: 0, id: entry().id, code: 0, memory: { source: 'cgroup-memory.peak', value: 1, unit: 'bytes' } }] });
  await assert.rejects(read(stale), /fresh container/i);
  const timed = fixture(t); timed.write('f/0.log', 'Maximum resident set size (kbytes): 15\n');
  assert.equal((await read(timed)).rows[0].peakRssBytes, 15360);
});

test('NX153: byte/file/record bounds, truncated JSON, hostile paths/commands/XML and links fail closed', { timeout: 15_000 }, async t => {
  requireApi();
  const f = fixture(t);
  for (const limits of [{ maxBytes: 1 }, { maxFiles: 1 }, { maxRecords: 1 }, { maxFileBytes: 1 }, { maxLineBytes: 2 }]) {
    await assert.rejects(api.readCiTestTelemetry({ artifacts: f.artifacts, limits }), /bound|limit/i);
  }
  for (const name of ['../escape.test.mjs', '/absolute.test.mjs', 'tests/*.test.mjs', 'tests/x;echo.test.mjs', 'tests\\x.test.mjs']) {
    await assert.rejects(read(fixture(t, { entries: [entry({ file: name })] })), /path|target|identity/i);
  }
  const hostile = fixture(t); const s = JSON.parse(fs.readFileSync(path.join(hostile.artifacts, 'summary.json')));
  s.entries[0].cmd += '; touch forbidden'; hostile.write('summary.json', s);
  await assert.rejects(read(hostile), /command/i);
  const xml = fixture(t); xml.write('j/0.xml', '<!DOCTYPE testsuites [<!ENTITY external SYSTEM "file:///forbidden">]><testsuites></testsuites>');
  await assert.rejects(read(xml), /entity|declaration/i);
  const brokenXml = fixture(t); brokenXml.write('j/0.xml', '<testsuites><testcase></testsuites>');
  await assert.rejects(read(brokenXml), /XML/i);
  const broken = fixture(t); broken.write('results.ndjson', '{"n":0');
  await assert.rejects(read(broken), /truncated|record|JSON/i);
  const noNewline = fixture(t); noNewline.write('results.ndjson', '{"n":0,"id":"tests/example.test.mjs","code":0}');
  await assert.rejects(read(noNewline), /truncated/i);
  const link = fixture(t); fs.symlinkSync(f.artifacts, path.join(link.artifacts, 'linked'), 'junction');
  await assert.rejects(read(link), /link/i);
  await assert.rejects(api.readCiTestTelemetry({ artifacts: `${f.artifacts}${path.sep}..${path.sep}run` }), /path|traversal/i);
  const excluded = fixture(t); excluded.write('raw.log.gz', 'not gzip'); excluded.write('rerun-any/summary.json', 'not JSON');
  assert.equal((await read(excluded)).rows.length, 1);
});

test('NX153: import and invalid CLI argv perform no artifact IO, lazy runner import or spawn', { timeout: 15_000 }, async t => {
  requireApi();
  const root = scratch(t), sentinel = path.join(root, 'sentinel');
  const source = fs.readFileSync(modulePath, 'utf8'), moduleUrl = pathToFileURL(modulePath).href;
  const script = `import fs from 'node:fs'; import cp from 'node:child_process'; import {syncBuiltinESMExports,registerHooks} from 'node:module';
    registerHooks({load(u,c,n){return u===${JSON.stringify(moduleUrl)}?{format:'module',source:${JSON.stringify(source)},shortCircuit:true}:n(u,c)},
      resolve(s,c,n){if(s.includes('noibo_ci.mjs'))throw Error('forbidden runner import');return n(s,c)}});
    const fail=()=>{throw Error('forbidden side effect')};
    for(const k of ['readFileSync','writeFileSync','mkdirSync','readdirSync','lstatSync']) fs[k]=fail;
    for(const k of ['spawn','spawnSync','execFileSync','execSync','exec']) cp[k]=fail;
    syncBuiltinESMExports();
    const m=await import(${JSON.stringify(pathToFileURL(modulePath).href)});
    if(process.argv.includes('--runner')) await m.readCiTestTelemetry({artifacts:${JSON.stringify(root)}}).then(()=>{throw Error('ambient runner accepted')},e=>{if(!/ambient|runner/.test(e.message))throw e});`;
  for (const argv of [[], ['--runner', 'x']]) {
    const r = await runScript(t, script, argv);
    assert.equal(r.status, 0, r.stderr);
  }
  const hook = path.join(root, 'hook.mjs');
  fs.writeFileSync(hook, `import fs from 'node:fs'; import cp from 'node:child_process'; import {registerHooks,syncBuiltinESMExports} from 'node:module';
    registerHooks({resolve(s,c,n){if(s.includes('phaseD/noibo_ci.mjs')){fs.writeFileSync(${JSON.stringify(sentinel)},'import');throw Error('runner import')}return n(s,c)}});
    cp.spawn=cp.spawnSync=cp.execFileSync=()=>{fs.writeFileSync(${JSON.stringify(sentinel)},'spawn');throw Error('spawn')};syncBuiltinESMExports();`);
  for (const argv of [['--runner', 'x'], ['--unknown'], ['--artifacts', root, '--out', root, '--unknown'], ['--artifacts', root], ['--validate-reruns', 'x', '--out', root]]) {
    const r = await runNode(t, ['--import', pathToFileURL(hook).href, modulePath, ...argv]);
    assert.equal(r.status, 2, r.stderr); assert.equal(fs.existsSync(sentinel), false);
  }
});

test('NX153: targeted manifests match pinned tracked files and trusted argv/cwd with exact config', { timeout: 15_000 }, async () => {
  requireApi();
  const out = await api.validateTargetedReruns(manifest(), options());
  assert.equal(out.attempts.length, 1); assert.equal(out.attempts[0].deadlineMs, 1000);
  for (const invalid of [
    manifest([request('a', { file: 'tests/v2/*.test.mjs' })]),
    manifest([request('a', { file: 'tests/v2' })]),
    manifest([request('a', { file: '../tests/a.test.mjs' })]),
    manifest([request('a', { file: 'tests/untracked_example.test.mjs' })]),
    manifest([request('a', { argv: ['node', '--test'] })]),
    manifest([request('a', { argv: [...request().argv, ';', 'echo'] })]),
    manifest([request('a', { cwd: '/w/server' })]),
    manifest([request('a', { deadlineMs: undefined })]),
    manifest([request('a', { deadlineMs: 1800001 })]),
    manifest([request('a', { deadlineMs: 1.5 })]),
    manifest([request(), request()]),
    manifest([request()], { sourceSha: 'b'.repeat(40) }),
    manifest([request()], { config: { ...config, cpus: 3 } }),
    manifest([request()], { config: { ...config, memoryLimitBytes: config.memoryLimitBytes + 1 } }),
    manifest([request()], { config: { ...config, imageId: `sha256:${'c'.repeat(64)}` } }),
    manifest([request()], { full: true }),
    manifest(Array.from({ length: 21 }, (_, i) => request(`a${i}`))),
  ]) await assert.rejects(api.validateTargetedReruns(invalid, options()));
});

test('NX153: rejected manifests and missing injected exec record zero fake calls', { timeout: 15_000 }, async t => {
  requireApi(); const root = scratch(t); let calls = 0;
  const exec = async () => { calls++; return { code: 0 }; };
  for (const bad of [manifest([request('a', { file: 'tests/*' })]), manifest([request('a', { deadlineMs: undefined })]), manifest([request()], { fullSuite: true })]) {
    await assert.rejects(api.launchTargetedRerun(bad, options({ ledgerPath: path.join(root, 'ledger.json'), attempt: 'a', exec })));
  }
  await assert.rejects(api.launchTargetedRerun(manifest(), options({ ledgerPath: path.join(root, 'ledger.json'), attempt: 'a1' })), /injected exec/i);
  assert.equal(calls, 0); assert.equal(fs.existsSync(path.join(root, 'ledger.json')), false);
});

test('NX153: atomic ledger consumes twenty total starts across manifests/restarts and refuses the twenty-first', { timeout: 15_000 }, async t => {
  requireApi(); const root = scratch(t), ledgerPath = path.join(root, 'ledger.json'); let calls = 0;
  const exec = async job => { calls++; assert.ok(fs.readFileSync(ledgerPath, 'utf8').includes(job.attempt)); return { code: 0 }; };
  for (let i = 0; i < 20; i++) await api.launchTargetedRerun(manifest([request(`a${i}`)]), options({ ledgerPath, attempt: `a${i}`, exec }));
  const persisted = JSON.parse(fs.readFileSync(ledgerPath));
  assert.equal(persisted.reservations.length, 20); assert.equal(calls, 20);
  const restarted = await import(`${pathToFileURL(modulePath).href}?restart=1`);
  await assert.rejects(restarted.launchTargetedRerun(manifest([request('a20')]), options({ ledgerPath, attempt: 'a20', exec })), /20|budget/i);
  await assert.rejects(restarted.launchTargetedRerun(manifest([request('a0')]), options({ ledgerPath, attempt: 'a0', exec })), /duplicate|reserved/i);
  assert.equal(calls, 20);
});

test('NX153: concurrent duplicate, failed-start and crashed reservations never restore credit or relaunch', { timeout: 15_000 }, async t => {
  requireApi(); const root = scratch(t), ledgerPath = path.join(root, 'ledger.json'); let calls = 0;
  const held = holdExec(t, exec => api.launchTargetedRerun(manifest(), options({ ledgerPath, attempt: 'a1',
    exec: async job => { calls++; return exec(job); } })));
  await held.ready;
  await assert.rejects(api.launchTargetedRerun(manifest(), options({ ledgerPath, attempt: 'a1', exec: async () => { calls++; } })), /duplicate|reserved/i);
  held.release(); await held.running;
  await assert.rejects(api.launchTargetedRerun(manifest([request('failed')]), options({ ledgerPath, attempt: 'failed', exec: async () => { calls++; throw Error('fake start failure'); } })), /fake start failure/);
  const before = JSON.parse(fs.readFileSync(ledgerPath)); assert.equal(before.reservations.length, 2);
  const crashedPath = path.join(root, 'crashed.json');
  const child = `import {launchTargetedRerun} from ${JSON.stringify(pathToFileURL(modulePath).href)};
    await launchTargetedRerun(${JSON.stringify(manifest([request('crashed')]))},${JSON.stringify(options({ ledgerPath: crashedPath, attempt: 'crashed' })) .replace(/}$/, ',exec:async()=>process.exit(17)}')});`;
  const r = await runScript(t, child);
  assert.equal(r.status, 17, r.stderr);
  assert.equal(JSON.parse(fs.readFileSync(crashedPath)).reservations[0].state, 'reserved');
  await assert.rejects(api.launchTargetedRerun(manifest([request('crashed')]), options({ ledgerPath: crashedPath, attempt: 'crashed', exec: async () => { calls++; } })), /duplicate|reserved/i);
  fs.mkdirSync(crashedPath + '.lock');
  await assert.rejects(api.launchTargetedRerun(manifest([request('next')]), options({ ledgerPath: crashedPath, attempt: 'next', exec: async () => { calls++; } })), /lock|busy/i);
  assert.equal(calls, 2);
  fs.rmdirSync(crashedPath + '.lock');
});

test('NX153: independent process contenders share one reservation and ledger corruption fails closed', { timeout: 15_000 }, async t => {
  requireApi(); const root = scratch(t), ledgerPath = path.join(root, 'ledger.json');
  // Two isolated module instances model distinct callers; neither owns an alternate budget.
  const second = await import(`${pathToFileURL(modulePath).href}?contender=2`);
  let calls = 0;
  const runOptions = options({ ledgerPath, attempt: 'a1', exec: async () => { calls++; return { code: 0 }; } });
  const settled = await Promise.allSettled([api.launchTargetedRerun(manifest(), runOptions), second.launchTargetedRerun(manifest(), runOptions)]);
  assert.equal(settled.filter(r => r.status === 'fulfilled').length, 1); assert.equal(calls, 1);
  fs.writeFileSync(ledgerPath, '{"reservations":[]');
  await assert.rejects(api.launchTargetedRerun(manifest([request('next')]), { ...runOptions, attempt: 'next' }), /ledger|JSON/i);
  assert.equal(calls, 1);
});

test('NX153F: pre-exec path rejection settles readiness without polling or spending credit', { timeout: 5000 }, async t => {
  requireApi(); const root = scratch(t), ledgerPath = path.join(root, 'ledger.json'); let calls = 0;
  const held = holdExec(t, exec => api.launchTargetedRerun(manifest(), options({
    repo: `${repo}${path.sep}..`, ledgerPath, attempt: 'a1', exec: async job => { calls++; return exec(job); },
  })));
  await assert.rejects(held.ready, /path|traversal/i);
  assert.equal(calls, 0); assert.equal(fs.existsSync(ledgerPath), false);
});

test('NX153F: native paths with spaces and Unicode round-trip through the reader CLI and refuse linked ancestors', { timeout: 10_000 }, async t => {
  requireApi(); const f = fixture(t), input = path.join(f.root, 'hồ sơ CI'), out = path.join(f.root, 'kết quả');
  fs.renameSync(f.artifacts, input);
  const before = hash(fs.readFileSync(path.join(input, 'summary.json')));
  const r = await runNode(t, [modulePath, '--artifacts', input, '--out', out]);
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^NX153_TELEMETRY_EVIDENCE:/);
  const telemetry = JSON.parse(fs.readFileSync(path.join(out, 'telemetry.json'), 'utf8'));
  assert.deepEqual(telemetry.counts, { pass: 1 }); assert.equal(telemetry.rerunsExecuted, 0);
  assert.equal(hash(fs.readFileSync(path.join(input, 'summary.json'))), before);
  fs.symlinkSync(f.root, path.join(f.root, 'linked'), 'junction');
  await assert.rejects(api.readCiTestTelemetry({ artifacts: path.join(f.root, 'linked', 'hồ sơ CI') }), /link/i);
  for (const target of [input, path.join(input, 'nested'), f.root]) {
    const refused = await runNode(t, [modulePath, '--artifacts', input, '--out', target]);
    assert.equal(refused.status, 1, refused.stderr); assert.match(refused.stderr, /separate/i);
  }
});

test('NX153F: Windows drive, UNC and mixed separators preserve traversal, junction and durable-ledger guards', { timeout: 10_000 }, async t => {
  requireApi(); const f = fixture(t);
  fs.symlinkSync(f.root, path.join(f.root, 'linked'), 'junction');
  // Run the public APIs with Node's real win32 path implementation. Only the
  // filesystem/Git boundary maps the virtual drive/share onto this owned fixture.
  // This also works on POSIX; it is not a claim of native Windows execution.
  const script = `
    import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
    import cp from 'node:child_process'; import {registerHooks} from 'node:module';
    const realRoot=${JSON.stringify(f.root)}, moduleUrl=${JSON.stringify(pathToFileURL(modulePath).href)};
    const drive='C:\\\\NX153 hồ sơ', share='\\\\\\\\host\\\\share\\\\NX153 hồ sơ', win=path.win32, operations=[];
    function native(value) {
      if(typeof value!=='string')return value;
      for(const root of [drive,share]) {
        const rel=win.relative(root,value);
        if(!rel||(!win.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+win.sep)))
          return path.join(realRoot,...rel.split(win.sep).filter(Boolean));
      }
      return process.platform!=='win32'&&value.startsWith('\\\\')&&!value.startsWith('\\\\\\\\')?value.replaceAll('\\\\','/'):value;
    }
    const mapped={...fs};
    for(const key of ['lstatSync','existsSync','opendirSync','mkdirSync','readdirSync','rmSync','rmdirSync'])
      mapped[key]=(value,...args)=>fs[key](native(value),...args);
    mapped.openSync=(value,...args)=>{
      const target=native(value);
      if(fs.existsSync(target)&&fs.statSync(target).isDirectory())throw Object.assign(Error('Windows directory open refused'),{code:'EISDIR'});
      return fs.openSync(target,...args);
    };
    mapped.fsyncSync=fd=>{assert.ok(fs.fstatSync(fd).isFile());operations.push('file-flush');return fs.fsyncSync(fd)};
    mapped.renameSync=(a,b)=>{operations.push('rename');return fs.renameSync(native(a),native(b))};
    globalThis.nx153Boundary={fs:mapped,path:win,execFileSync:(command,args,options)=>{
      assert.equal(command,'git');assert.equal(args[0],'-C');
      return cp.execFileSync(command,[args[0],native(args[1]),...args.slice(2)],options);
    }};
    const shims={
      'node:fs':'export default globalThis.nx153Boundary.fs',
      'node:path':'export default globalThis.nx153Boundary.path',
      'node:child_process':'export const execFileSync=globalThis.nx153Boundary.execFileSync'
    };
    registerHooks({resolve(s,c,n){
      if(c.parentURL?.startsWith(moduleUrl)&&shims[s])return {url:'data:text/javascript,'+encodeURIComponent(shims[s]),shortCircuit:true};
      return n(s,c);
    }});
    const m=await import(moduleUrl+'?win32-api');
    for(const root of [drive,share,drive.replaceAll('\\\\','/')]) {
      const read=await m.readCiTestTelemetry({artifacts:win.join(root,'run')});
      assert.deepEqual(read.counts,{pass:1});assert.equal(read.rerunsExecuted,0);
    }
    for(const bad of [drive+'\\\\..\\\\run',drive+'/../run',drive+'\\\\x/../run',drive+'\\\\run\\0',
      'C:relative','\\\\\\\\?\\\\C:\\\\run',drive+'\\\\run:stream',drive+'\\\\run.'])
      await assert.rejects(m.readCiTestTelemetry({artifacts:bad}),/unsafe|path/i);
    await assert.rejects(m.readCiTestTelemetry({artifacts:win.join(drive,'linked','run')}),/link/i);
    let calls=0;const ledgerPath=win.join(drive,'ledger.json');
    const result=await m.launchTargetedRerun(${JSON.stringify(manifest())},{
      ...${JSON.stringify(options())},ledgerPath,attempt:'a1',exec:async()=>{
        calls++;assert.equal(JSON.parse(fs.readFileSync(native(ledgerPath),'utf8')).reservations[0].state,'reserved');return {code:0};
      }
    });
    assert.equal(calls,1);assert.equal(result.reserved,true);
    assert.equal(JSON.parse(fs.readFileSync(native(ledgerPath),'utf8')).reservations[0].state,'completed');
    assert.deepEqual(operations,['file-flush','rename','file-flush','rename']);
    process.argv=[process.execPath,${JSON.stringify(modulePath)},'--artifacts',win.join(drive,'run'),'--out',win.join(drive.toLowerCase(),'RUN','nested')];
    await import(moduleUrl+'?win32-cli');assert.equal(process.exitCode,1);process.exitCode=0;
    assert.equal(fs.existsSync(path.join(realRoot,'run','nested')),false);
    console.log('win32 boundary PASS: drive/UNC/mixed, traversal/NUL/junction, flush-before-rename, case-insensitive containment');
  `;
  const r = await runScript(t, script);
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /win32 boundary PASS/);
});
