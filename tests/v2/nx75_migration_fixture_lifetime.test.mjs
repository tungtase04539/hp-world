import './fixtures/nx07/wasm.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {runProcess, TEST_ARGS, assertTap, sleep} from './fixtures/nx75/process.mjs';

const E = process.env.NX07_EVIDENCE_DIR;
const observer = fileURLToPath(new URL('./fixtures/nx75/observe.mjs', import.meta.url));
async function events(dir) {
  try {return (await fs.readFile(path.join(dir, 'events.ndjson'), 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);}
  catch (error) {if (error.code === 'ENOENT') return []; throw error;}
}
async function waitFor(dir, predicate, message) {
  const end = Date.now() + 35000;
  while (Date.now() < end) {
    const rows = await events(dir);
    const found = rows.find(predicate);
    if (found) return found;
    await sleep(10);
  }
  assert.fail(message);
}
async function caseRoot(label) {
  const parent = E || os.tmpdir();
  await fs.mkdir(parent, {recursive: true});
  return fs.mkdtemp(path.join(parent, `nx75-${label}-`));
}

test('NX75 lifetime: actual NX07 target cancellation drains startup before the next target', {timeout: 180000}, async () => {
  // Resolve the live consumer import. Before the repair this is the unchanged
  // NX07 helper; the identical regression follows the repaired boundary later.
  const consumer = new URL('./nx07_migration_scope.test.mjs', import.meta.url);
  const source = await fs.readFile(consumer, 'utf8');
  const specifier = /import \{runTarget\} from '([^']+)';/.exec(source)?.[1];
  assert.ok(specifier, 'original NX07 runTarget import required');
  const {runTarget} = await import(new URL(specifier, consumer));
  const dir = await caseRoot('targets');
  const control = path.join(dir, 'control');
  await fs.mkdir(control);
  const saved = Object.fromEntries(['NODE_OPTIONS', 'NX75_CONTROL_DIR', 'NX75_LABEL', 'NX07_EVIDENCE_DIR'].map(key => [key, process.env[key]]));
  const controller = new AbortController();
  const attempts = [];
  let first, second, violation;
  try {
    process.env.NODE_OPTIONS = `${saved.NODE_OPTIONS || ''} --import=${observer}`.trim();
    process.env.NX75_CONTROL_DIR = control;
    process.env.NX75_LABEL = 'first';
    process.env.NX07_EVIDENCE_DIR = path.join(dir, 'first-evidence');
    first = runTarget({file: 'tests/v2/migration_220.test.mjs', label: 'target-220', signal: controller.signal})
      .then(value => ({kind: 'resolved', value}), error => ({kind: 'rejected', error, value: error.result}));
    await waitFor(control, row => row.kind === 'startup-held' && row.label === 'first', 'real migration 220 startup must be held');
    controller.abort(new DOMException('controlled original-target cancellation', 'AbortError'));
    process.env.NX75_LABEL = 'second';
    process.env.NX07_EVIDENCE_DIR = path.join(dir, 'second-evidence');
    second = runTarget({file: 'server/test/fleet_running.test.js', pattern: '^G9r migration 240', label: 'target-240'})
      .then(value => ({kind: 'resolved', value}), error => ({kind: 'rejected', error, value: error.result}));
    const winner = await Promise.race([
      first.then(result => ({kind: 'first-settled', result})),
      waitFor(control, row => row.kind === 'db-enter' && row.label === 'second', 'second target must reach real DB startup').then(row => ({kind: 'second-started', row})),
    ]);
    if (winner.kind === 'second-started') violation = 'second target entered createDb while the first startup and its temporary root were still owned';
    await fs.writeFile(path.join(control, 'release'), 'release\n');
    const [a, b] = await Promise.all([first, second]);
    attempts.push({kind: a.kind, error: a.error?.message, result: a.value}, {kind: b.kind, error: b.error?.message, result: b.value});
    const rows = await events(control);
    await fs.writeFile(path.join(dir, 'boundary.json'), JSON.stringify({specifier, violation, attempts, events: rows}, null, 2) + '\n');
    assert.equal(violation, undefined, violation);
    assert.equal(a.kind, 'rejected', 'caller cancellation must reject only after teardown');
    assert.equal(a.error.name, 'AbortError');
    assert.equal(a.value.scratchRemoved, true);
    assert.deepEqual(a.value.remaining, []);
    assert.ok(rows.some(row => row.kind === 'db-closed' && row.label === 'first'), 'partially acquired DB must close');
    const next = rows.find(row => row.kind === 'db-enter' && row.label === 'second');
    assert.ok(next.at >= a.value.ended * 1000, 'second DB startup must follow completed first process/root cleanup');
    assert.equal(b.kind, 'resolved', b.error?.message);
    assertTap(b.value, {tests: 3});
  } finally {
    await fs.writeFile(path.join(control, 'release'), 'release\n');
    await Promise.all([first, second].filter(Boolean));
    for (const [key, value] of Object.entries(saved)) {if (value === undefined) delete process.env[key]; else process.env[key] = value;}
    if (!E) await fs.rm(dir, {recursive: true});
  }
});

test('NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts', {timeout: 90000}, async () => {
  const dir = await caseRoot('schema');
  const control = path.join(dir, 'control');
  await fs.mkdir(control);
  try {
    const result = await runProcess({command: [process.execPath, ...TEST_ARGS, 'tests/v2/g7_schema.test.mjs'], out: path.join(dir, 'runner'), timeoutMs: 75000,
      env: {NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import=${observer}`.trim(), NX75_CONTROL_DIR: control,
        NX75_LABEL: 'first', NX75_SCHEMA_CANCEL: '1', NX07_EVIDENCE_DIR: path.join(dir, 'nested')}});
    const rows = await events(control);
    await fs.writeFile(path.join(dir, 'boundary.json'), JSON.stringify({events: rows, result}, null, 2) + '\n');
    assertTap(result, {tests: 2});
    const closed = rows.findIndex(row => row.kind === 'db-closed');
    const settled = rows.findIndex(row => row.kind === 'schema-first-settled');
    const starts = rows.map((row, index) => row.kind === 'db-enter' ? index : -1).filter(index => index >= 0);
    assert.equal(starts.length, 2, 'one real boot per public/game lifecycle');
    assert.ok(closed >= 0 && closed < settled && settled < starts[1], 'close and cancellation settlement must precede the next schema boot');
  } finally {if (!E) await fs.rm(dir, {recursive: true});}
});

test('NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection', {timeout: 10000}, async () => {
  const {FixtureLifetime} = await import('./fixtures/nx75/lifetime.mjs');
  const lifetime = new FixtureLifetime();
  const hooks = [], order = [];
  const controller = new AbortController();
  const t = {signal: controller.signal, after: fn => hooks.push(fn)};
  let acquired;
  const pendingDb = new Promise(resolve => {acquired = resolve;});
  const first = lifetime.withDb(t, () => assert.fail('cancelled startup must not enter assertions'), {create: () => pendingDb});
  const firstRejected = assert.rejects(first, {name: 'AbortError'});
  await sleep(0);
  controller.abort(new DOMException('controlled pending acquisition', 'AbortError'));
  const second = lifetime.run(() => {order.push('second');});
  acquired({async close() {await sleep(0); order.push('closed');}});
  await Promise.all([firstRejected, second, ...hooks.map(fn => fn())]);
  assert.deepEqual(order, ['closed', 'second']);

  const bodyError = new Error('controlled assertion rejection');
  let closed = false;
  await assert.rejects(lifetime.withDb(null, () => {throw bodyError;}, {create: async () => ({async close() {closed = true;}})}), error => error === bodyError);
  assert.equal(closed, true, 'assertion rejection must await DB close');
  const initError = new Error('controlled acquisition rejection');
  await assert.rejects(lifetime.withDb(null, () => assert.fail('failed acquisition'), {create: async () => {throw initError;}}), error => error === initError);

  const broken = new FixtureLifetime(), closeError = new Error('controlled close rejection');
  await assert.rejects(broken.withDb(null, async () => {}, {create: async () => ({async close() {throw closeError;}})}), error => error === closeError);
  await assert.rejects(broken.run(() => assert.fail('cleanup failure must block another fixture')), error => error === closeError);
  const dir = await caseRoot('spawn-fault');
  try {
    const result = await runProcess({command: [path.join(dir, 'intentionally-absent-executable')], out: path.join(dir, 'runner'), timeoutMs: 1000});
    assert.equal(result.spawnError.type, 'FileNotFoundError');
    assert.equal(result.scratchRemoved, true);
    assert.deepEqual(result.remaining, []);
  } finally {if (!E) await fs.rm(dir, {recursive: true});}
});

test('NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal', {timeout: 15000}, async () => {
  const straggler = fileURLToPath(new URL('./fixtures/nx75/straggler.mjs', import.meta.url));
  const dir = await caseRoot('descendants');
  try {
    for (const mode of ['parent-exit', 'deadline']) {
      const command = [process.execPath, straggler, ...(mode === 'deadline' ? ['--descendant'] : [])];
      const result = await runProcess({command, out: path.join(dir, mode), timeoutMs: mode === 'deadline' ? 250 : 5000});
      assert.equal(result.stopReason, mode === 'deadline' ? 'deadline' : 'descendants-after-parent');
      assert.ok(result.signalsAndReaps.some(row => row.signal === 'SIGTERM'));
      assert.ok(result.signalsAndReaps.some(row => row.signal === 'SIGKILL'));
      assert.ok(result.owned.length >= 1);
      assert.deepEqual(result.remaining, []);
      assert.equal(result.scratchRemoved, true);
      for (const owner of result.owned) {
        await assert.rejects(fs.access(`/proc/${owner.pid}`), {code: 'ENOENT'}, 'recorded owner must be reaped');
      }
    }
  } finally {if (!E) await fs.rm(dir, {recursive: true});}
});
