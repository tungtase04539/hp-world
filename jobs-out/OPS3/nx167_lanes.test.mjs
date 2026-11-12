// NX167: exercise the self-contained OPS3 runner; phaseD is read as text only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { EventEmitter } from 'node:events';
import { loadConsumer, suiteResult } from '../../tests/fixtures/nx89/consumer.mjs';
import { buildFixtures } from '../../tests/fixtures/nx167/build.mjs';

const source = new URL('./noibo_ci.next.mjs', import.meta.url);
const fixtureDir = new URL('../../tests/fixtures/nx167/', import.meta.url);
const text = () => fs.readFileSync(source, 'utf8').replaceAll('\r\n', '\n');
function plannerText(s) {
  const found = s.replaceAll('\r\n', '\n').match(/^export function planMemoryLanes\([^]*?^\}/m);
  assert.ok(found, 'OPS3 must export planMemoryLanes');
  return found[0];
}
async function withRunner(t, run, memory = '5120') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx167-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const saved = process.env.CI_MEMORY_MB;
  try {
    process.env.CI_MEMORY_MB = memory;
    const { M } = await loadConsumer(source, root);
    return await run(M, root);
  } finally {
    if (saved === undefined) delete process.env.CI_MEMORY_MB;
    else process.env.CI_MEMORY_MB = saved;
  }
}
const planFixture = {
  files: ['tests/nx167_normal.test.mjs', 'server/test/nx167_server.test.js', 'tests/pages/nx167_browser.test.mjs', 'tests/nx167_serial.test.mjs'],
  browser: new Set(['tests/pages/nx167_browser.test.mjs']),
  serial: { serialOnly: ['tests/nx167_serial.test.mjs'], strict: [], notBrowser: [], browserConc: 2 },
};

test('NX167 planMemoryLanes has identical source and outputs to the read-only planner', async (t) => {
  const actual = plannerText(text());
  const reference = plannerText(fs.readFileSync(new URL('../../phaseD/noibo_ci.mjs', import.meta.url), 'utf8'));
  assert.equal(actual, reference);
  // Evaluate only the extracted pure function, never the phaseD module entry point.
  const original = vm.runInNewContext(`(${reference.replace(/^export /, '')})`);
  await withRunner(t, (M) => {
    for (const memoryMiB of [1100, 5120, 8192]) for (const n of [1, 8, 16]) {
      const args = { memoryMiB, requested: { normal: n, server: n, browser: n } };
      const p = M.planMemoryLanes(args);
      assert.deepEqual(p, JSON.parse(JSON.stringify(original(args))));
      const available = memoryMiB - 1024;
      assert.deepEqual([p.normal, p.server, p.browser, p.serial], [1024, 1024, 1536].map((lane) => Math.min(n, Math.max(1, Math.floor(available / lane)))).concat(1));
    }
  });
});

test('NX167 remote request 16 produces a 5120 MiB plan and real Docker memory arguments', (t) => withRunner(t, async (M, root) => {
  assert.equal(typeof M.planMemoryLanes, 'function', 'OPS3 requires planMemoryLanes');
  const requested = vm.runInNewContext(text().match(/^const REMOTE_CONC = (.+);$/m)[1], { process: { env: { CI_CONCURRENCY: '16' } } });
  assert.equal(requested, 16);
  const p = M.nx89Witness.extras().makeSuitePlan('1'.repeat(40), {}, { conc: requested }, planFixture);
  assert.deepEqual([p.conc, p.serverConc, p.browserConc, p.memoryMiB], [4, 4, 2, 5120]);
  assert.deepEqual(p.memoryLanes, M.planMemoryLanes({ memoryMiB: 5120, requested: { normal: 16, server: 4, browser: 2 } }));
  const dir = path.join(root, 'docker'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(p));
  // Execute the unchanged container function with owned fake process IO. No Docker invocation.
  let argv;
  const container = vm.runInNewContext(`(${M.nx89Witness.container})`, {
    fs, path, process: { pid: process.pid }, WORKER: false, SELF: '/ci/noibo_ci.mjs',
    CONC: 8, REMOTE_CONC: requested, AGENT_UID: 10001, WVOL: 'nx167-owned', REPO_GIT: '/fixture.git',
    GIT_ENV: [], IMAGE: 'fixture', RUNFILE: path.join(dir, 'owned-running'), RUN_TIMEOUT_MIN: 1,
    s7: (s) => s.slice(0, 7), setTimeout, clearTimeout,
    docker: () => assert.fail('fake container must not invoke Docker'),
    spawn: (cmd, args) => {
      assert.equal(cmd, 'docker'); argv = args;
      const child = new EventEmitter(); queueMicrotask(() => child.emit('exit', 0)); return child;
    },
  });
  assert.equal((await container(p.sha, dir, [])).code, 0);
  assert.equal(argv[argv.indexOf('--memory') + 1], '5120m');
  assert.equal(argv[argv.indexOf('--memory-swap') + 1], '5120m');
  assert.ok(argv.join(' ').includes('--memory 5120m'));
}));

test('NX167 suite and runner reject invalid memory before file IO and clamp incoming plans', async (t) => {
  await withRunner(t, async (M, root) => {
    assert.equal(typeof M.planMemoryLanes, 'function');
    const make = M.nx89Witness.extras().makeSuitePlan;
    const p = make('1'.repeat(40), {}, { conc: 1 }, planFixture);
    assert.deepEqual([p.conc, p.serverConc, p.browserConc], [1, 1, 1]);
    const file = path.join(root, 'plan.json');
    for (const memoryMiB of [null, 0, 1024, '5120']) {
      fs.writeFileSync(file, JSON.stringify({ ...p, memoryMiB }));
      await assert.rejects(M.nx89Witness.runner(file, { runFile: () => assert.fail('invalid plan ran a file'), exit: () => assert.fail('invalid plan exited') }), /CI memory:/);
      assert.equal(fs.existsSync(path.join(root, 'DONE')), false);
    }
    const phases = ['normal', 'server', 'browser', 'serial'];
    const entries = phases.flatMap((phase) => Array.from({ length: 9 }, () => ({ phase, cwd: phase === 'server' ? '/w/server' : '/w', browser: phase === 'browser', serial: phase === 'serial' })));
    fs.writeFileSync(file, JSON.stringify({ ...p, conc: 16, serverConc: 16, browserConc: 16, entries }));
    let exit; const active = {}, maxima = {}, order = [];
    await M.nx89Witness.runner(file, { runFile: async (e) => {
      active[e.phase] = (active[e.phase] || 0) + 1; maxima[e.phase] = Math.max(maxima[e.phase] || 0, active[e.phase]); order.push(e.phase);
      assert.equal(Object.values(active).filter(Boolean).length, 1);
      await new Promise((resolve) => setTimeout(resolve, 2)); active[e.phase]--;
    }, exit: (code) => { exit = code; } });
    assert.equal(exit, 0);
    assert.deepEqual(maxima, { normal: 4, server: 4, browser: 2, serial: 1 });
    assert.deepEqual([...new Set(order)], phases);
  });
  for (const [memory, caps] of [['1100', [1, 1, 1]], ['8192', [7, 4, 2]]]) await withRunner(t, (M) => {
    const p = M.nx89Witness.extras().makeSuitePlan('1'.repeat(40), {}, { conc: 16 }, planFixture);
    assert.deepEqual([p.conc, p.serverConc, p.browserConc], caps); assert.equal(p.memoryMiB, Number(memory));
  }, memory);
  for (const memory of ['0', '1024', 'bad', '5120.5']) await withRunner(t, (M) => {
    assert.throws(() => M.nx89Witness.extras().makeSuitePlan('1'.repeat(40), {}, {}, planFixture), /CI memory:/);
  }, memory);
});

for (const [run, failed, rerunCount, oomCount, ordinaryCount] of [['40289c8', 62, 37, 30, 7], ['74072bc', 67, 40, 31, 9]]) {
  test(`NX167 replay ${run}: ${oomCount} OOM / ${ordinaryCount} ordinary rerun ids remain separate in cycle`, (t) => withRunner(t, async (M, root) => {
    const bytes = fs.readFileSync(new URL(`run${run}.json`, fixtureDir));
    assert.ok(bytes.length <= 200_000); assert.equal(bytes.includes(13), false);
    const fixture = JSON.parse(bytes);
    assert.equal(fixture.entries.length, failed); assert.equal(fixture.rerunIds.length, rerunCount);
    assert.equal(new Set(fixture.entries.map((e) => e.id)).size, failed);
    const classify = (e) => M.classifyResourceOutcome({ result: { code: e.code, signal: e.signal, timedOut: e.timedOut }, failures: e.failures });
    const by = new Map(fixture.entries.map((e) => [e.id, e]));
    const oom = fixture.rerunIds.filter((id) => classify(by.get(id))?.kind === 'OOM').sort();
    const ordinary = fixture.rerunIds.filter((id) => classify(by.get(id)) === null).sort();
    assert.deepEqual([oom.length, ordinary.length], [oomCount, ordinaryCount], JSON.stringify({ oom, ordinary }));
    assert.equal(classify(by.get('tests/j12b_spots.test.mjs')), null, 'ordinary assertion must stay ordinary');
    const deadline = by.get('tests/gfx_xb2c_health.test.mjs');
    assert.ok(deadline.ms >= fixture.fileTimeoutS * 1000); assert.equal(deadline.timedOut, true);
    assert.deepEqual(classify(deadline), { kind: 'TIMEOUT', source: 'deadline', confidence: 'confirmed' });
    assert.equal(fixture.rerunIds.includes(deadline.id), false);
    // Retain all 62/67 failures. Non-rerun failures are already known; the historical
    // passing rows are represented by owned controls to avoid a false mass-failure gate.
    const failures = fixture.entries.map((e) => ({ ...e, status: 'fail', ...(classify(e) ? { resource: classify(e) } : {}) }));
    const passing = Array.from({ length: failed + 1 }, (_, n) => ({ id: `tests/nx167_control_${n}.test.mjs`, status: 'pass', code: 0, pass: 1, fail: 0, failures: [] }));
    const info = [...failures, ...passing];
    const entries = M.buildPlan(info.map((e) => e.id));
    const previous = Object.fromEntries(info.map((e) => [e.id, e.status]));
    for (const id of fixture.rerunIds) previous[id] = 'pass';
    M._test.setSandbox(path.join(root, 'sandbox'));
    const calls = [];
    M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => {
      calls.push({ sha, opts });
      if (calls.length === 1) return suiteResult(M, structuredClone(info), entries);
      assert.ok(opts.only.every((id) => fixture.rerunIds.includes(id)));
      return suiteResult(M, opts.only.map((id) => ({ id, status: 'pass', code: 0, pass: 1, fail: 0, failures: [] })), entries.filter((e) => opts.only.includes(e.id)));
    });
    const st = { tested: 'a'.repeat(40), results: previous, pending: [] };
    await M.nx89Witness.cycle(fixture.sha, st);
    assert.equal(calls.length, 3);
    const resourceCall = calls.find((c) => c.opts.only?.some((id) => oom.includes(id)));
    assert.deepEqual([...resourceCall.opts.only].sort(), oom); assert.equal(resourceCall.opts.conc, 1); assert.equal(resourceCall.opts.byId, true);
    const ordinaryCall = calls.find((c) => c.opts.only?.some((id) => ordinary.includes(id)));
    assert.deepEqual([...ordinaryCall.opts.only].sort(), ordinary);
    const log = fs.readFileSync(M._test.paths().L, 'utf8');
    const oomLine = log.split('\n').find((s) => s.startsWith(`CI_OOM ${run} `));
    assert.ok(oomLine); assert.match(log, new RegExp(`^CI_TIMEOUT ${run} `, 'm'));
    for (const id of oom) {
      assert.ok(oomLine.split(' ').includes(id), id); assert.equal(st.resource[id], 'OOM');
      assert.equal(st.results[id], 'fail'); assert.equal(st.flakeSeen?.[id], undefined);
    }
    const flaky = log.split('\n').filter((s) => s.startsWith('CI_FLAKY '));
    assert.equal(flaky.length, 1); assert.match(flaky[0], new RegExp(`^CI_FLAKY ${run} ${ordinaryCount} `));
    for (const id of oom) assert.equal(flaky.some((s) => s.includes(id)), false, id);
    assert.deepEqual(Object.keys(st.flakeSeen).sort(), ordinary); assert.deepEqual(st.pending, []);
    t.diagnostic(JSON.stringify({ run, oom: oom.length, ordinary: ordinary.length, oomIds: oom, ordinaryIds: ordinary }));
  }));
}

test('NX167 fixture builder preserves source hashes, trims only classifier fields and derives deadlines', async (t) => {
  // A minimal owned source exercises builder provenance without requiring the attachment in CI.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx167-build-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const run of ['40289c8', '74072bc']) {
    const dir = path.join(root, 'runs', run); fs.mkdirSync(path.join(dir, 'rerun'), { recursive: true });
    const entries = [{ id: 'tests/nx167_deadline.test.mjs', status: 'fail', code: null, signal: 'SIGKILL', why: 'deadline', ms: 900001, failures: [], discard: 'unused' }, { id: 'tests/nx167_pass.test.mjs', status: 'pass' }];
    fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify({ sha: run.padEnd(40, '0'), entries }));
    fs.writeFileSync(path.join(dir, 'rerun/summary.json'), JSON.stringify({ entries: [] }));
  }
  fs.writeFileSync(path.join(root, 'runs/40289c8/plan.json'), JSON.stringify({ fileTimeoutS: 900 }));
  const fixtures = buildFixtures(root);
  for (const p of Object.values(fixtures)) {
    assert.equal(p.entries.length, 1); assert.equal(p.entries[0].timedOut, true);
    assert.equal(p.entries[0].ms, 900001); assert.equal(p.entries[0].discard, undefined);
    assert.match(p.source.summarySha256, /^[a-f0-9]{64}$/);
  }
});
