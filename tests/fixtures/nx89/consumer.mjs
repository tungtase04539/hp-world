// NX89: repo-only harness for the real private consumers; no historical input or env lookup.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
// Exactly one appended line, identical on the original and candidate of each runner.
export const trackedSeam = '\nexport const nx89Witness = { collect, cycle, container, cleanupStale, runner, replaceSuite: fn => { suite = fn; }, extras: () => ({ ...(typeof makeSuitePlan === "function" ? { makeSuitePlan } : {}), ...(typeof finishSuite === "function" ? { finishSuite } : {}) }) };\n';
export const liveSeam = trackedSeam.replace('suite = fn;', 'suiteRunner = { run: fn };');

export async function loadConsumer(source, root) {
  const dir = path.join(root, 'consumer'); fs.mkdirSync(dir, { recursive: true });
  const bytes = fs.readFileSync(source), live = /const suite = \(\.\.\.args\)/.test(bytes.toString());
  const seam = live ? liveSeam : trackedSeam;
  fs.writeFileSync(path.join(dir, 'consumer.mjs'), Buffer.concat([bytes, Buffer.from(seam)]));
  for (const name of ['env.mjs', 'sys.mjs']) fs.copyFileSync(new URL(`../../../phaseD/${name}`, import.meta.url), path.join(dir, name));
  const M = await import(pathToFileURL(path.join(dir, 'consumer.mjs')).href);
  return { M, sourceHash: hash(bytes), seamHash: hash(seam), loadedHash: hash(fs.readFileSync(path.join(dir, 'consumer.mjs'))), live };
}

export function suiteResult(M, info, entries, dir = '') {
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

export function assertFailureSplit(info, expected) {
  assert.deepEqual(['structured', 'textOnly', 'timeout', 'otherFailures'].map((k) => expected[k].length), [33, 2, 1, 12]);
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

export async function cycleFailures(M, root, info, expected) {
  M._test.setSandbox(path.join(root, 'sandbox'));
  const calls = [];
  M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => {
    calls.push({ sha, opts });
    if (calls.length === 1) return suiteResult(M, structuredClone(info), expected.entries);
    const wanted = new Set(opts.only);
    return writePassingRun(M, dir, expected.entries.filter((e) => wanted.has(e.id)));
  });
  const st = { tested: 'a'.repeat(40), results: Object.fromEntries(info.map((x) => [x.id, 'pass'])), pending: [] };
  await M.nx89Witness.cycle(expected.sha, st);
  const log = fs.readFileSync(M._test.paths().L, 'utf8');
  return { st, log, calls };
}

export function assertResourceCycle({ st, log, calls }, expected) {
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
  assert.match(log, new RegExp(`^CI_OOM ${expected.sha.slice(0, 7)} n=33 confirmed=0:`, 'm'));
  assert.match(log, new RegExp(`^CI_TIMEOUT ${expected.sha.slice(0, 7)} n=1 confirmed=1:`, 'm'));
  const resourceCall = calls.find((c) => c.opts.only?.includes(expected.structured[0]));
  assert.equal(resourceCall.opts.conc, 1); assert.equal(resourceCall.opts.byId, true);
  assert.equal(Object.keys(st.flakeSeen || {}).length, 14, 'ordinary failures retain their flaky controls');
}
