// NX89: real private consumers; raw historical artifacts remain outside the repository.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';

export const expected = JSON.parse(fs.readFileSync(new URL('./witness.json', import.meta.url), 'utf8'));
export const input = process.env.NX89_INPUT || '/work/attach/NX89-in';
export const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
// Exactly one appended line, identical on the original and candidate of each runner.
export const trackedSeam = '\nexport const nx89Witness = { collect, cycle, container, cleanupStale, runner, replaceSuite: fn => { suite = fn; }, extras: () => ({ ...(typeof makeSuitePlan === "function" ? { makeSuitePlan } : {}), ...(typeof finishSuite === "function" ? { finishSuite } : {}) }) };\n';
export const liveSeam = trackedSeam.replace('suite = fn;', 'suiteRunner = { run: fn };');

export function verifyInputs() {
  for (const row of expected.inputs) {
    const bytes = fs.readFileSync(path.join(input, row.path));
    assert.equal(bytes.length, row.bytes, row.path);
    assert.equal(hash(bytes), row.sha256, row.path);
  }
  const plan = JSON.parse(fs.readFileSync(path.join(input, 'ecdbef7/plan.json'), 'utf8'));
  assert.deepEqual(plan.entries, expected.entries, 'n/id/cwd/args and original schedule are frozen');
  assert.equal(plan.entries.length, 118);
  assert.equal(expected.inputs.filter((x) => /\/j\/.*\.xml$/.test(x.path)).length, 118);
  assert.equal(expected.inputs.filter((x) => /\/f\/.*\.log$/.test(x.path)).length, 48);
  return plan;
}

export async function loadConsumer(source, root) {
  const dir = path.join(root, 'consumer'); fs.mkdirSync(dir, { recursive: true });
  const bytes = fs.readFileSync(source), live = /const suite = \(\.\.\.args\)/.test(bytes.toString());
  const seam = live ? liveSeam : trackedSeam;
  fs.writeFileSync(path.join(dir, 'consumer.mjs'), Buffer.concat([bytes, Buffer.from(seam)]));
  for (const name of ['env.mjs', 'sys.mjs']) fs.copyFileSync(new URL(`../../../phaseD/${name}`, import.meta.url), path.join(dir, name));
  const M = await import(pathToFileURL(path.join(dir, 'consumer.mjs')).href);
  return { M, sourceHash: hash(bytes), seamHash: hash(seam), loadedHash: hash(fs.readFileSync(path.join(dir, 'consumer.mjs'))), live };
}

export function suiteResult(M, info, entries = expected.entries, dir = '') {
  return { info, entries, dir, seconds: 0, status: M.judgeSkips(info), resource: Object.fromEntries(info.filter((x) => x.resource).map((x) => [x.id, x.resource])) };
}

export function writePassingRun(M, dir, entries) {
  fs.mkdirSync(path.join(dir, 'j'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'f'), { recursive: true });
  const records = [];
  for (const e of entries) {
    records.push({ n: e.n, id: e.id, code: 0, signal: null, timedOut: false, ms: 1 });
    fs.writeFileSync(path.join(dir, `j/${e.n}.xml`), '<testsuites><testcase name="control"/><!-- tests 1 --><!-- pass 1 --><!-- fail 0 --><!-- skipped 0 --><!-- todo 0 --><!-- cancelled 0 --></testsuites>\n');
  }
  fs.writeFileSync(path.join(dir, 'results.ndjson'), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return suiteResult(M, M.nx89Witness.collect(dir, entries), entries, dir);
}

export function historicalCollect(M) {
  verifyInputs();
  return M.nx89Witness.collect(path.join(input, 'ecdbef7'), expected.entries);
}

export function assertHistorical(info) {
  assert.equal(info.filter((x) => x.status === 'fail' && x.resource?.kind === 'OOM').length, 33, '33 structured kills must remain fail with OOM evidence');
  assert.equal(info.filter((x) => x.status === 'pass').length, 70);
  assert.equal(info.filter((x) => x.status === 'fail').length, 48);
  const by = Object.fromEntries(info.map((x) => [x.id, x]));
  for (const id of expected.structured) assert.deepEqual(by[id].resource, { kind: 'OOM', source: 'node-test-signal', confidence: 'suspected' }, id);
  for (const id of [...expected.textOnly, ...expected.otherFailures]) { assert.equal(by[id].status, 'fail', id); assert.equal(by[id].resource, undefined, id); }
  const timeout = by[expected.timeout[0]];
  assert.equal(timeout.ms, 900009); assert.equal(timeout.status, 'fail');
  assert.deepEqual(timeout.resource, { kind: 'TIMEOUT', source: 'deadline', confidence: 'confirmed' });
}

export async function historicalCycle(M, root) {
  M._test.setSandbox(path.join(root, 'sandbox'));
  const info = historicalCollect(M), calls = [];
  M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => {
    calls.push({ sha, opts });
    if (calls.length === 1) return suiteResult(M, structuredClone(info));
    const wanted = new Set(opts.only);
    return writePassingRun(M, dir, expected.entries.filter((e) => wanted.has(e.id)));
  });
  const st = { tested: 'a'.repeat(40), results: Object.fromEntries(info.map((x) => [x.id, 'pass'])), pending: [] };
  await M.nx89Witness.cycle(expected.sha, st);
  const log = fs.readFileSync(M._test.paths().L, 'utf8');
  return { st, log, calls };
}

export function assertResourceCycle({ st, log, calls }) {
  for (const id of expected.structured) {
    assert.equal(st.results[id], 'fail', `successful rerun must not erase ${id}`);
    assert.equal(st.resource?.[id], 'OOM', id);
    assert.equal(st.flakeSeen?.[id], undefined, id);
    assert.ok(!st.pending.some((p) => p.ids.includes(id)), id);
  }
  assert.equal(st.results[expected.timeout[0]], 'fail');
  assert.equal(st.resource[expected.timeout[0]], 'TIMEOUT');
  assert.equal(st.pending.length, 0);
  assert.ok(!/^CI_OK /m.test(log));
  assert.match(log, /^CI_OOM ecdbef7 n=33 confirmed=0:/m);
  assert.match(log, /^CI_TIMEOUT ecdbef7 n=1 confirmed=1:/m);
  const resourceCall = calls.find((c) => c.opts.only?.includes(expected.structured[0]));
  assert.equal(resourceCall.opts.conc, 1); assert.equal(resourceCall.opts.byId, true);
  assert.equal(Object.keys(st.flakeSeen || {}).length, 14, 'ordinary failures retain their flaky controls');
}

async function main() {
  const args = process.argv.slice(2), get = (name) => args[args.indexOf(name) + 1];
  assert.ok(args.includes('--source') && args.includes('--out'), '--source and --out required');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-replay-'));
  const out = { source: path.resolve(get('--source')), inputs: expected.inputs, checks: [] };
  try {
    const loaded = await loadConsumer(out.source, root), { M, ...provenance } = loaded;
    Object.assign(out, provenance);
    out.info = historicalCollect(M);
    const run = async (name, fn) => { try { await fn(); out.checks.push({ name, pass: true }); } catch (e) { out.checks.push({ name, pass: false, error: e.message }); } };
    await run('33/2/1/12 raw collect split', () => assertHistorical(out.info));
    out.cycle = await historicalCycle(M, root);
    await run('successful reruns preserve resource failures', () => assertResourceCycle(out.cycle));
    out.pass = out.checks.every((x) => x.pass);
    process.exitCode = out.pass ? 0 : 1;
  } finally {
    fs.writeFileSync(get('--out'), JSON.stringify(out, null, 2) + '\n');
    fs.rmSync(root, { recursive: true, force: true });
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
