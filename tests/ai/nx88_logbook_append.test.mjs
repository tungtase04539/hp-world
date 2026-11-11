import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixture, scenarioResult, errorInfo } from './fixtures/nx88/process.mjs';
import { LEGACY_DESTINATION } from './fixtures/nx88/fs-sandbox.mjs';

const HEADING = '## 6. Hộp chờ duyệt';
const DAY = '2026-11-10';
const PREFIX = Buffer.from('# Sổ thử\r\n' + HEADING + '\r\nĐã có: giữ nguyên.  \t\r\n\r\n  \t');
const line = (task, from, text) => `- [${DAY} · ${from} · ${task}] ${text}`;
const bytes = r => r.bytes === null ? null : Buffer.from(r.bytes, 'base64');
const occurrences = (s, part) => s.split(part).length - 1;
const success = (r, count) => {
  assert.equal(r.invoked, true, 'actual exported consumer was invoked');
  assert.equal(r.call.error, null, `consumer must succeed: ${JSON.stringify(r.call.error)}`);
  assert.equal(r.call.value, count, 'synchronous integer lesson count');
  assert.ok(Number.isInteger(r.call.value));
  assert.deepEqual(r.trace.denied, [], 'all destination accesses stayed inside the owned fixture');
};
const unchangedPrefix = (actual, prefix = PREFIX) => assert.deepEqual(actual.subarray(0, prefix.length), prefix, 'original prefix is byte-identical');
const noLockLeft = root => assert.deepEqual(fs.readdirSync(root).filter(p => p.includes('.lock')), [], 'no owned lock residue');
const failure = (r, code) => {
  assert.equal(r.invoked, true, 'actual exported consumer was invoked');
  assert.equal(r.call.value, null, 'failed invocation did not return success');
  assert.equal(r.call.error?.code, code, `filesystem error propagates: ${JSON.stringify(r.call)}`);
};

test('NX88-01 stale snapshot preserves both real appenders exactly once', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('race'));
  success(r, 1);
  assert.equal(r.fired, true, 'filesystem adapter interleaved the competing actual consumer');
  assert.equal(r.deferred, false, 'safe boundary completed without a lock deadlock');
  assert.equal(r.competitor?.error, null);
  assert.equal(r.competitor?.value, 1);
  const actual = bytes(r).toString();
  assert.deepEqual({ peer: occurrences(actual, line('peer', 'fixture', 'competing lesson')),
    self: occurrences(actual, line('self', 'fixture', 'own lesson')), prefix: bytes(r).subarray(0, PREFIX.length).toString('base64') },
  { peer: 1, self: 1, prefix: PREFIX.toString('base64') }, 'both real appenders survive exactly once and original prefix is byte-identical');
  noLockLeft(f.root);
});

test('NX88-02 legacy three-argument caller preserves CRLF trailing blanks and absent newline', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('append', { lessons: ['legacy lesson'] }));
  success(r, 1);
  assert.equal(r.logbook, LEGACY_DESTINATION, 'existing exported default is preserved');
  unchangedPrefix(bytes(r));
  assert.equal(bytes(r).subarray(PREFIX.length).toString().replaceAll('\r\n', '\n'), '\n' + line('task', 'fixture', 'legacy lesson') + '\n');
  assert.ok(r.trace.calls.some(c => c.redirected), 'three-argument default was redirected into scratch');
});

test('NX88-03 explicit API destination has isolation and synchronous count', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('append', { legacy: false, lessons: ['explicit lesson'] }));
  success(r, 1);
  unchangedPrefix(bytes(r));
  assert.equal(occurrences(bytes(r).toString(), line('task', 'fixture', 'explicit lesson')), 1);
  assert.ok(r.trace.calls.some(c => c.path === f.file));
  noLockLeft(f.root);
});

test('NX88-04 normalization eight lessons and 400 character limits remain intact', async t => {
  const prefix = Buffer.from(HEADING + '\n');
  const f = fixture(t, prefix);
  const lessons = [' \t first\n lesson\r\n ', '', 'x'.repeat(420), 42, null, false, 'six', 'seven', 'eight', 'discard ninth', 'discard tenth'];
  const r = await scenarioResult(f.scenario('append', { lessons }));
  success(r, 8);
  unchangedPrefix(bytes(r), prefix);
  const added = bytes(r).subarray(prefix.length).toString().split(/\r?\n/).filter(Boolean);
  assert.deepEqual(added, ['first lesson', 'x'.repeat(400), '42', 'null', 'false', 'six', 'seven', 'eight'].map(s => line('task', 'fixture', s)));
  assert.equal(occurrences(bytes(r).toString(), 'discard'), 0);
});

test('NX88-05 single non-array input uses the original normalization', async t => {
  const f = fixture(t, Buffer.from(HEADING + '\n'));
  const r = await scenarioResult(f.scenario('append', { lessons: ' \t scalar\n lesson  ' }));
  success(r, 1);
  assert.equal(occurrences(bytes(r).toString(), line('task', 'fixture', 'scalar lesson')), 1);
});

for (const [id, lessons] of [['array', []], ['whitespace', [' ', '\n\t', '']], ['scalar', ' \r\n\t ']]) {
  test(`NX88-06-${id} empty input returns zero without modifying bytes`, async t => {
    const f = fixture(t, PREFIX);
    const r = await scenarioResult(f.scenario('append', { lessons }));
    success(r, 0);
    assert.deepEqual(bytes(r), PREFIX);
    assert.deepEqual(r.trace.calls, [], 'empty normalized lessons do not access any destination');
    noLockLeft(f.root);
  });
}

test('NX88-07 missing file returns zero and never creates a handbook', async t => {
  const f = fixture(t, PREFIX, { exists: false });
  const r = await scenarioResult(f.scenario('append', { legacy: false }));
  success(r, 0);
  assert.equal(r.bytes, null);
  assert.deepEqual(fs.readdirSync(f.root), []);
});

test('NX88-08 missing inbox heading returns zero and preserves every byte', async t => {
  const prefix = Buffer.from('# Không có mục nhận\r\n \t');
  const f = fixture(t, prefix);
  const r = await scenarioResult(f.scenario('append'));
  success(r, 0);
  assert.deepEqual(bytes(r), prefix);
  noLockLeft(f.root);
});

for (const [id, prefixText] of [
  ['LF', HEADING + '\n- có sẵn\n'],
  ['CRLF', HEADING + '\r\n- có sẵn\r\n\r\n'],
  ['no-newline', HEADING + '\ncuối tệp'],
  ['trailing-space', HEADING + '\ncuối tệp \t'],
]) {
  test(`NX88-09-${id} append never trims or replaces original bytes`, async t => {
    const prefix = Buffer.from(prefixText);
    const f = fixture(t, prefix);
    const r = await scenarioResult(f.scenario('append'));
    success(r, 1);
    unchangedPrefix(bytes(r), prefix);
    const tail = bytes(r).subarray(prefix.length).toString().replaceAll('\r\n', '\n');
    assert.equal(tail, (prefixText.endsWith('\n') ? '' : '\n') + line('task', 'fixture', 'one lesson') + '\n');
  });
}

test('NX88-10 independent child writers cross one start barrier with intact invocations', async t => {
  const f = fixture(t, PREFIX);
  const count = 4;
  const lessonLists = Array.from({ length: count }, (_, i) => Array.from({ length: 8 }, (_, j) => `writer ${i} lesson ${j}: ` + 'n'.repeat(340)));
  const writers = lessonLists.map((lessons, id) => f.scenario('writer', { id, lessons }));
  const ready = await Promise.all(writers.map(c => c.ready));
  assert.equal(new Set(ready.map(r => r.pid)).size, count, 'four independent processes reached the IPC barrier');
  assert.ok(ready.every(r => r.file === f.file));
  await Promise.all(writers.map(c => c.send({ type: 'go' })));
  const results = await Promise.all(writers.map(scenarioResult));
  const actual = fs.readFileSync(f.file);
  const issues = [];
  for (let id = 0; id < count; id++) {
    try { success(results[id], 8); } catch (e) { issues.push({ id, error: errorInfo(e) }); }
    const block = lessonLists[id].map(s => line(`writer-${id}`, 'fixture', s)).join('\n');
    const normalized = actual.toString().replaceAll('\r\n', '\n');
    if (occurrences(normalized, block) !== 1) issues.push({ id, error: 'multi-line invocation missing, duplicated or interleaved' });
    for (const lesson of lessonLists[id]) if (occurrences(normalized, line(`writer-${id}`, 'fixture', lesson)) !== 1) issues.push({ id, lesson, error: 'unique lesson did not survive exactly once' });
  }
  unchangedPrefix(actual);
  assert.deepEqual(issues, [], 'all barrier writers retain each entire payload once');
  noLockLeft(f.root);
});

test('NX88-11 filesystem read errors propagate and release owned resources', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('append', { fault: { stage: 'read' } }));
  failure(r, 'EIO');
  assert.equal(r.trace.injected, true);
  assert.deepEqual(bytes(r), PREFIX);
  noLockLeft(f.root);
});

test('NX88-12 filesystem write errors propagate without returning a count', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('append', { fault: { stage: 'write' } }));
  failure(r, 'EIO');
  assert.equal(r.trace.injected, true);
  assert.deepEqual(bytes(r), PREFIX);
  noLockLeft(f.root);
});

test('NX88-13 short appends retain the complete payload without replaying its prefix', async t => {
  const f = fixture(t, PREFIX);
  const lessons = Array.from({ length: 8 }, (_, i) => `short ${i} ` + 's'.repeat(380));
  const r = await scenarioResult(f.scenario('append', { shortWrite: true, lessons }));
  success(r, 8);
  unchangedPrefix(bytes(r));
  const text = bytes(r).toString().replaceAll('\r\n', '\n');
  assert.equal(occurrences(text, lessons.map(s => line('task', 'fixture', s)).join('\n')), 1);
});

test('NX88-14 partial write errors are not retried as a duplicate whole payload', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('append', { fault: { stage: 'partial' }, lessons: ['p'.repeat(400)] }));
  failure(r, 'EIO');
  assert.equal(r.trace.injected, true);
  unchangedPrefix(bytes(r));
  assert.ok(bytes(r).length > PREFIX.length, 'a real partial write occurred');
  assert.ok(bytes(r).length < PREFIX.length + 407, 'failed payload was not replayed after the partial write');
  assert.equal(occurrences(bytes(r).subarray(PREFIX.length).toString(), '- ['), 1);
  noLockLeft(f.root);
});

test('NX88-15 live destination lock is never stolen and contention is bounded', async t => {
  const f = fixture(t, PREFIX);
  const holder = f.scenario('holder');
  const ready = await holder.ready;
  const waiter = f.scenario('append', { legacy: false });
  const r = await scenarioResult(waiter);
  const held = fs.readFileSync(ready.lock, 'utf8');
  await holder.send({ type: 'release' });
  const released = await scenarioResult(holder);
  assert.equal(held, ready.marker, 'live owner lock bytes remain intact even with an old mtime');
  assert.equal(released.intact, true);
  assert.equal(released.released, true);
  failure(r, 'ETIMEDOUT');
  assert.ok(waiter.observation.durationMs < 20000, 'bounded consumer contention precedes its child deadline');
  assert.deepEqual(bytes(r), PREFIX);
  noLockLeft(f.root);
});

test('NX88-16 lessonsFromText keeps the existing parser behavior without file IO', async t => {
  const f = fixture(t, PREFIX);
  const values = ['prefix {"lessons":["a","b"]} suffix', 'no object', '{"lessons":}', '{"lessons":null}', '{"lessons":"scalar"}', null, '{"other":[]}'];
  const r = await scenarioResult(f.scenario('parse', { values }));
  assert.equal(r.invoked, true);
  assert.deepEqual(r.values, [['a', 'b'], [], [], [], 'scalar', [], []]);
  assert.deepEqual(r.trace.calls, []);
  assert.deepEqual(r.trace.denied, []);
  assert.deepEqual(bytes(r), PREFIX);
});

test('NX88-17 isolation negative rejects outside paths and the unredirected default', async t => {
  const f = fixture(t, PREFIX);
  const r = await scenarioResult(f.scenario('guard-negative', { legacy: false }));
  assert.equal(r.invoked, true);
  assert.equal(r.deniedDefault.error?.code, 'NX88_DESTINATION_DENIED');
  assert.equal(r.deniedRead.error?.code, 'NX88_DESTINATION_DENIED');
  assert.equal(r.denied.error?.code, 'NX88_DESTINATION_DENIED');
  assert.equal(r.trace.denied.length, 3, 'all three negative controls were stopped before filesystem access');
  assert.deepEqual(bytes(r), PREFIX);
});

for (const position of ['before', 'after']) {
  test(`NX88-18-${position} CLI add removes --file from payload with spaces`, async t => {
    const f = fixture(t, PREFIX);
    const flags = ['--from', 'fixture', '--task', 'cli task'];
    const args = position === 'before' ? ['add', '--file', f.file, ...flags, 'cli lesson'] : ['add', ...flags, 'cli lesson', '--file', f.file];
    const observed = await f.cli(args).done;
    const trace = JSON.parse(fs.readFileSync(path.join(f.root, 'cli-trace.json'), 'utf8'));
    assert.equal(observed.signal, null);
    assert.equal(observed.timedOut, false);
    assert.equal(observed.exit, 0, observed.stderr);
    assert.deepEqual(JSON.parse(observed.stdout), { added: 1 });
    assert.deepEqual(trace.trace.denied, []);
    assert.deepEqual(trace.trace.openDescriptors, []);
    assert.deepEqual(trace.trace.locks, []);
    const actual = fs.readFileSync(f.file);
    unchangedPrefix(actual);
    assert.equal((actual.toString().match(/ · fixture · cli task\] cli lesson/g) || []).length, 1);
    noLockLeft(f.root);
  });

  test(`NX88-19-${position} CLI inbox honors --file around the JSON payload path`, async t => {
    const f = fixture(t, PREFIX);
    const source = path.join(f.root, 'result with spaces.json');
    fs.writeFileSync(source, JSON.stringify({ result: { result: '{"lessons":["inbox lesson","second lesson"]}' } }));
    const args = position === 'before' ? ['inbox', '--file', f.file, source, '--task', 'inbox task'] : ['inbox', source, '--task', 'inbox task', '--file', f.file];
    const observed = await f.cli(args, [source]).done;
    assert.equal(observed.signal, null);
    assert.equal(observed.timedOut, false);
    assert.equal(observed.exit, 0, observed.stderr);
    assert.deepEqual(JSON.parse(observed.stdout), { added: 2 });
    const trace = JSON.parse(fs.readFileSync(path.join(f.root, 'cli-trace.json'), 'utf8'));
    assert.deepEqual(trace.trace.denied, []);
    const actual = fs.readFileSync(f.file);
    unchangedPrefix(actual);
    assert.equal((actual.toString().match(/ · deepseek · inbox task\] inbox lesson/g) || []).length, 1);
    assert.equal((actual.toString().match(/ · deepseek · inbox task\] second lesson/g) || []).length, 1);
    noLockLeft(f.root);
  });
}

test('NX88-20 CLI size uses --file and leaves original bytes intact', async t => {
  const prefix = Buffer.from('# Size\r\n' + HEADING + '\r\n- [known] lesson\r\n' + 'n'.repeat(42000) + '  \t');
  const f = fixture(t, prefix);
  const observed = await f.cli(['size', '--file', f.file]).done;
  assert.equal(observed.signal, null);
  assert.equal(observed.timedOut, false);
  assert.equal(observed.exit, 0, observed.stderr);
  assert.deepEqual(JSON.parse(observed.stdout), { kb: Math.round(prefix.length / 1024), over: true, inbox: 1 });
  assert.deepEqual(fs.readFileSync(f.file), prefix);
  const trace = JSON.parse(fs.readFileSync(path.join(f.root, 'cli-trace.json'), 'utf8'));
  assert.deepEqual(trace.trace.denied, []);
});

test('NX88-21 CLI filesystem and JSON failures are explicit deterministic errors', async t => {
  const f = fixture(t, PREFIX, { exists: false });
  const absent = await f.cli(['size', '--file', f.file]).done;
  const source = path.join(f.root, 'invalid result.json');
  fs.writeFileSync(source, '{"result":');
  const invalid = await f.cli(['inbox', source, '--file', f.file], [source]).done;
  assert.equal(absent.signal, null);
  assert.equal(absent.timedOut, false);
  assert.notEqual(absent.exit, 0);
  assert.match(absent.stderr, /ENOENT/);
  assert.doesNotMatch(absent.stderr, /NX88_DESTINATION_DENIED/);
  assert.equal(invalid.signal, null);
  assert.equal(invalid.timedOut, false);
  assert.notEqual(invalid.exit, 0);
  assert.match(invalid.stderr, /SyntaxError/);
  assert.equal(fs.existsSync(f.file), false);
});

for (const [id, args] of [['missing-file-value', ['add', 'lesson', '--file']], ['missing-payload', ['add', '--file']], ['unknown-option', ['add', 'lesson', '--unknown', 'x']]]) {
  test(`NX88-22-${id} CLI rejects malformed operands before destination IO`, async t => {
    const f = fixture(t, PREFIX);
    const actualArgs = id === 'missing-payload' ? [...args, f.file] : id === 'unknown-option' ? [...args, '--file', f.file] : ['add', '--file', f.file, 'lesson', '--file'];
    const observed = await f.cli(actualArgs).done;
    assert.equal(observed.signal, null);
    assert.equal(observed.timedOut, false);
    assert.notEqual(observed.exit, 0);
    assert.match(observed.stderr, /--file|--unknown|payload|lesson|bài học|thiếu|usage/i);
    assert.doesNotMatch(observed.stderr, /NX88_DESTINATION_DENIED/);
    assert.deepEqual(fs.readFileSync(f.file), PREFIX);
    const trace = JSON.parse(fs.readFileSync(path.join(f.root, 'cli-trace.json'), 'utf8'));
    assert.deepEqual(trace.trace.calls, [], 'invalid CLI does not read or write the destination');
    assert.deepEqual(trace.trace.denied, []);
  });
}

test('NX88-23 CLI add to a missing explicit destination returns zero', async t => {
  const f = fixture(t, PREFIX, { exists: false });
  const observed = await f.cli(['add', 'lesson', '--file', f.file]).done;
  assert.equal(observed.signal, null);
  assert.equal(observed.timedOut, false);
  assert.equal(observed.exit, 0, observed.stderr);
  assert.deepEqual(JSON.parse(observed.stdout), { added: 0 });
  assert.equal(fs.existsSync(f.file), false);
  const trace = JSON.parse(fs.readFileSync(path.join(f.root, 'cli-trace.json'), 'utf8'));
  assert.deepEqual(trace.trace.denied, []);
  assert.deepEqual(trace.trace.openDescriptors, []);
  assert.deepEqual(trace.trace.locks, []);
});
