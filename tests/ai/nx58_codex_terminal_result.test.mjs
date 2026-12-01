import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { recoverUsageJournal } from '../../tools/ai/codex_usage_journal.mjs';
import { boot, turn, recover, terminals, durableTerminals, assertResult, MemoryFS, json } from './fixtures/nx58/runner_harness.mjs';

test('NX58 failed event plus exit0 and last stays failed', () => {
  const r = boot(); r.emit(turn()); r.emit({ type: 'turn.failed' }); r.last();
  r.child.emit('close', 0);
  assert.equal(terminals(r)[0].state, 'failed');
  assertResult(r, { state: 'failed' });
});

test('NX58 timeout plus exit0 and last stays aborted', () => {
  const r = boot(); r.emit(turn()); r.last(); r.tick(180 * 60000);
  r.child.emit('close', 0);
  assert.equal(terminals(r)[0].state, 'aborted');
  assertResult(r, { state: 'aborted' });
});

test('NX58 spend failure precedes terminal classification', () => {
  const r = boot(); r.emit(turn()); r.last();
  r.io.fault = (op, name) => op === 'append' && name.endsWith('codex_spend.jsonl');
  r.child.emit('close', 0);
  assert.equal(r.logs[0].ok, false);
  assert.equal(r.process.exitCode, 1);
  assert.equal(terminals(r)[0].state, 'failed', 'spend failure cannot leave a completed terminal');
  assert.equal(recover(r).complete, false);
  assertResult(r, { state: 'failed', spendPresent: false });
  assert.match(r.logs[0].stderrTail, /legacy spend append failed/);
  assert.doesNotMatch(r.logs[0].stderrTail, /synthetic private IO detail/);
});

test('NX58 normal completion control', () => {
  const r = boot(); r.emit(turn()); r.last(); r.child.emit('close', 0);
  assertResult(r, { state: 'completed', ok: true });
});

test('NX58 observed zero usage and absent usage preserve their distinct legacy objects', () => {
  const zero = boot(); zero.emit(turn({ usage: { input_tokens: 0, output_tokens: 0 } })); zero.last(); zero.child.emit('close', 0);
  assertResult(zero, { state: 'completed', ok: true, usage: { input_tokens: 0, output_tokens: 0 } });
  assert.deepEqual(recover(zero).known, { input_tokens: 0, output_tokens: 0 });
  const absent = boot(); absent.last(); absent.child.emit('close', 0);
  assertResult(absent, { state: 'completed', ok: true, usage: null, complete: false });
  assert.deepEqual(recover(absent).known, {});
  assert.ok(recover(absent).unknownCauses.includes('usage_missing'));
});

test('NX58 failed then completed and later usage cannot clear failure', async t => {
  let executed = 0;
  for (const finalNewline of [true, false]) await t.test(`final newline ${finalNewline}`, () => {
    executed++;
    const r = boot(); r.emit({ type: 'turn.failed' });
    r.emit(turn());
    const latest = { input_tokens: 7, output_tokens: 2, fixture_unknown: { retained: true } };
    r.emit({ type: 'usage.delta', thread_id: 'thread-a', turn_id: 'turn-a', event_id: 'event-a', usage: latest }, finalNewline);
    r.last('failure answer'); r.child.emit('close', 0);
    const result = assertResult(r, { state: 'failed', usage: latest });
    assert.match(result.stderrTail, /\[oa_codex\] turn failed/);
    assert.ok(recover(r).unknownCauses.includes('turn_failed'));
    assert.equal(terminals(r)[0].code, 0);
  });
  assert.equal(executed, 2, 'both nested precedence tests executed');
});

test('NX58 cancellation is latched across completed and usage events', async t => {
  let executed = 0;
  for (const mode of ['timeout', 'exit-signal', 'close-signal']) await t.test(mode, () => {
    executed++;
    const r = boot(); r.emit(turn()); r.last();
    if (mode === 'timeout') r.tick(180 * 60000);
    if (mode === 'exit-signal') r.child.emit('exit', 0, 'SIGTERM');
    r.emit({ type: 'turn.failed' }); r.emit(turn());
    r.child.emit('close', 0, mode === 'close-signal' ? 'SIGTERM' : undefined);
    const result = assertResult(r, { state: 'aborted' });
    if (mode === 'timeout') assert.match(result.stderrTail, /hết giờ — dừng/);
    else assert.match(result.stderrTail, /cancelled/);
    assert.equal(terminals(r)[0].code, 0);
    if (mode === 'timeout') {
      assert.deepEqual(json(r.treeKills[0]), ['taskkill', ['/T', '/F', '/PID', '58'], { windowsHide: true, timeout: 10000 }]);
      assert.equal(r.child.killCount, 1);
    }
  });
  assert.equal(executed, 3);
});

test('NX58 child exit and last-file matrix preserves codes and frozen keys', async t => {
  const cases = [
    { code: 7, last: true, state: 'failed', resultCode: 7 },
    { code: 7, last: false, state: 'failed', resultCode: 7 },
    { code: 0, last: false, state: 'failed', resultCode: 1 },
    { code: 0, last: '', state: 'failed', resultCode: 1 },
    { code: null, last: true, state: 'unknown', resultCode: null },
    { code: null, last: false, state: 'unknown', resultCode: null },
  ];
  let executed = 0;
  for (const c of cases) await t.test(`${c.code}/${JSON.stringify(c.last)}`, () => {
    executed++;
    const r = boot(); r.emit(turn());
    if (c.last !== false) r.last(c.last === true ? 'synthetic last' : c.last);
    r.child.emit('close', c.code);
    assertResult(r, { state: c.state, code: c.resultCode, spendCode: c.code });
    assert.equal(terminals(r)[0].code, c.code);
  });
  assert.equal(executed, cases.length);
});

test('NX58 spawn error has one unknown result even with duplicate close', () => {
  const r = boot(); r.child.emit('error', new Error('synthetic private spawn detail'));
  assertResult(r, { state: 'unknown', code: null, spendCode: null, usage: null });
  assert.match(r.logs[0].stderrTail, /child spawn failed/);
  assert.doesNotMatch(r.logs[0].stderrTail, /private spawn detail/);
  r.child.emit('close', null); r.child.emit('exit', null); r.tick(10000);
  assert.equal(r.logs.length, 1); assert.equal(terminals(r).length, 1);
});

test('NX58 stuck completion rewrite requires a clean attempt and a last file', async t => {
  let executed = 0;
  for (const mode of ['clean', 'failed', 'aborted', 'journal-failed', 'no-last']) {
    for (const childCode of [1, null]) await t.test(`${mode}/${childCode}`, () => {
      executed++;
      const r = boot(); r.emit(turn());
      if (mode !== 'no-last') r.last();
      if (mode === 'failed') r.emit({ type: 'turn.failed' });
      if (mode === 'aborted') r.tick(180 * 60000);
      if (mode === 'journal-failed') {
        r.io.fault = (op, name) => op === 'append' && name.endsWith('.usage.jsonl');
        r.emit(turn({ turn_id: 'turn-b' }));
      }
      r.tick(120000); r.child.emit('close', childCode, 'SIGKILL');
      const ok = mode === 'clean';
      const state = ok ? 'completed' : mode === 'aborted' ? 'aborted' : mode === 'journal-failed' ? 'incomplete'
        : mode === 'no-last' && childCode === null ? 'unknown' : 'failed';
      assertResult(r, { state, ok, code: ok ? undefined : childCode,
        spendCode: ok ? 0 : childCode, terminal: mode !== 'journal-failed' });
      assert.equal(r.treeKills.every(call => call[0] === 'taskkill' && json(call[1]).join(' ') === '/T /F /PID 58'), true);
      assert.ok(r.child.killCount >= 1);
      if (mode !== 'journal-failed') assert.equal(terminals(r)[0].code, ok ? 0 : childCode);
    });
  }
  assert.equal(executed, 10, 'all nested stuck-path cases executed');
});

test('NX58 exit before final data drains a partial failed line at close or bounded fallback', async t => {
  let executed = 0;
  for (const ending of ['close', 'fallback', 'stdout-end']) await t.test(ending, () => {
    executed++;
    const r = boot(); r.emit(turn()); r.last(); r.child.emit('exit', 0);
    assert.equal(r.logs.length, 0, 'exit must allow queued data');
    r.data('{"type":"turn.fa'); r.data('iled"}');
    if (ending === 'stdout-end') r.child.stdout.emit('end');
    if (ending === 'fallback') r.tick(10000); else r.child.emit('close', 0);
    assertResult(r, { state: 'failed' });
    if (ending === 'fallback') {
      assert.equal(r.child.stdout.destroyed, true); assert.equal(r.child.stderr.destroyed, true);
    }
    const prefix = Buffer.from(r.io.prefix());
    r.emit(turn({ usage: { input_tokens: 999 } })); r.child.emit('close', 0); r.tick(10000);
    assert.deepEqual(r.io.prefix(), prefix, 'post-drain events cannot append or correct a terminal');
    assert.equal(r.logs.length, 1); assert.equal(r.io.rawEnds, 1);
  });
  assert.equal(executed, 3);
});

test('NX58 partial invalid final line keeps valid-prefix observations and bounded drain', () => {
  const r = boot(); r.emit(turn()); r.last(); r.data('{"type":'); r.child.emit('exit', 0);
  r.tick(10000);
  assertResult(r, { state: 'completed', ok: true, complete: false });
  assert.ok(r.io.rows('.usage.jsonl').some(row => row.code === 'incomplete_event'));
  assert.deepEqual(recover(r).known, turn().usage);
});

test('NX58 latest usage and tail bounds survive chunked UTF8 and failure', () => {
  const r = boot(); r.emit(turn());
  const latest = { input_tokens: 0, output_tokens: 0, fixture_text: 'synthetic café' };
  const bytes = Buffer.from(JSON.stringify({ type: 'turn.completed', thread_id: 'thread-a', turn_id: 'turn-b', usage: latest }) + '\n');
  const split = bytes.indexOf(Buffer.from('é')) + 1;
  r.data(bytes.subarray(0, split)); r.data(bytes.subarray(split));
  r.child.stderr.emit('data', Buffer.from('x'.repeat(2000)));
  r.emit({ type: 'turn.failed' }, false); r.last('z'.repeat(2400)); r.child.emit('close', 0);
  const result = assertResult(r, { state: 'failed', usage: latest });
  assert.equal(result.last.length, 1500); assert.equal(result.stderrTail.length, 800);
  assert.match(result.stderrTail, /turn failed/);
});

test('NX58 duplicate finish never appends twice and scheduled process exit agrees', () => {
  const r = boot(); r.emit(turn()); r.last(); r.child.emit('close', 0);
  const prefix = Buffer.from(r.io.prefix());
  r.child.emit('close', 1); r.child.emit('error', new Error('late synthetic error')); r.child.emit('exit', 1, 'SIGTERM'); r.tick(10000);
  assertResult(r, { state: 'completed', ok: true });
  assert.deepEqual(r.io.prefix(), prefix); assert.equal(r.io.rawEnds, 1);
  assert.equal([...r.timers].some(timer => timer.ms === 180 * 60000 || timer.ms === 120000), false);
  assert.equal([...r.timers].find(timer => timer.ms === 3000).unrefed, true);
  assert.throws(() => r.tick(3000), { exitCode: 0 }); assert.deepEqual(r.exits, [0]);
  const failed = boot(); failed.emit({ type: 'turn.failed' }); failed.last(); failed.child.emit('close', 0);
  assert.throws(() => failed.tick(3000), { exitCode: 1 }); assert.deepEqual(failed.exits, [1]);
});

test('NX58 start persistence faults prevent spawning and preserve one fallback result', async t => {
  let executed = 0;
  for (const operation of ['open', 'append', 'fsync']) await t.test(operation, () => {
    executed++;
    const io = new MemoryFS(); io.fault = (op, name) => op === operation && name.endsWith('.usage.jsonl');
    const r = boot({ io });
    assert.equal(r.spawns.length, 0); assert.equal(r.child.input, undefined); assert.equal(r.treeKills.length, 0);
    assertResult(r, { state: 'incomplete', code: null, spendCode: null, usage: null, terminal: false });
    assert.match(r.logs[0].stderrTail, /usage journal failed \(persistence\)/);
    assert.doesNotMatch(r.logs[0].stderrTail, /private IO detail/);
  });
  assert.equal(executed, 3);
});

test('NX58 observe persistence faults preserve acknowledged prefix and latest usage', async t => {
  let executed = 0;
  for (const operation of ['append', 'fsync']) await t.test(operation, () => {
    executed++;
    const r = boot(); r.emit(turn()); const prefix = Buffer.from(r.io.prefix());
    r.io.fault = (op, name) => op === operation && name.endsWith('.usage.jsonl');
    const latest = { input_tokens: 9, output_tokens: 2, fixture_unknown: true };
    r.emit(turn({ turn_id: 'turn-b', usage: latest })); r.last(); r.child.emit('close', 0);
    assertResult(r, { state: 'incomplete', spendCode: 1, usage: latest, terminal: false });
    assert.deepEqual(r.io.prefix(), prefix); assert.deepEqual(recover(r).known, turn().usage);
    assert.equal(r.child.killCount, 1); assert.equal(durableTerminals(r).length, 0);
    assert.match(r.logs[0].stderrTail, /usage journal failed/);
  });
  assert.equal(executed, 2);
});

test('NX58 terminal append and fsync faults leave spend0 and incomplete durable recovery', async t => {
  let executed = 0;
  for (const operation of ['append', 'fsync']) await t.test(operation, () => {
    executed++;
    const r = boot(); r.emit(turn()); r.last(); const prefix = Buffer.from(r.io.prefix());
    r.io.fault = (op, name) => op === operation && name.endsWith('.usage.jsonl');
    r.child.emit('close', 0);
    assertResult(r, { state: 'incomplete', spendCode: 0, terminal: false });
    assert.deepEqual(r.io.prefix(), prefix); assert.deepEqual(recover(r).known, turn().usage);
    assert.equal(terminals(r).length, operation === 'fsync' ? 1 : 0, 'unacknowledged bytes are not durable evidence');
    if (operation === 'fsync') {
      const liveBytes = [...r.io.files].find(([name]) => name.endsWith('.usage.jsonl'))[1];
      assert.equal(recoverUsageJournal({ bytes: liveBytes }).state, 'completed',
        'readable unacknowledged terminal bytes can survive a failed fsync; recovery cannot infer that failure');
    }
    const attempts = r.io.operations.filter(op => op.op === 'append' && op.data?.includes('"kind":"terminal"'));
    assert.equal(attempts.length, 1);
    r.child.emit('close', 0); r.child.emit('exit', 0); r.tick(10000);
    assert.equal(r.logs.length, 1); assert.deepEqual(r.io.prefix(), prefix);
  });
  assert.equal(executed, 2);
});

test('NX58 spend attempt precedes the only terminal append and later usage remains latest', () => {
  const r = boot(); r.emit(turn()); r.last(); r.child.emit('close', 0);
  const appends = r.io.operations.filter(op => op.op === 'append');
  const spendAt = appends.findIndex(op => op.name.endsWith('codex_spend.jsonl'));
  const terminalAt = appends.findIndex(op => JSON.parse(op.data).kind === 'terminal');
  assert.ok(spendAt >= 0 && terminalAt > spendAt, 'spend before terminal');
  assertResult(r, { state: 'completed', ok: true });
});

test('NX58 simultaneous journal and spend faults still return one bounded failure', () => {
  const r = boot(); r.emit(turn()); const prefix = Buffer.from(r.io.prefix());
  r.io.fault = op => op === 'append';
  r.emit(turn({ turn_id: 'turn-b' })); r.last(); r.child.emit('close', 0);
  assertResult(r, { state: 'incomplete', spendPresent: false, terminal: false });
  assert.deepEqual(r.io.prefix(), prefix);
  assert.match(r.logs[0].stderrTail, /usage journal failed/);
  assert.match(r.logs[0].stderrTail, /legacy spend append failed/);
  assert.doesNotMatch(r.logs[0].stderrTail, /private IO detail/);
  r.child.emit('close', 0); r.child.emit('exit', 0); r.tick(10000);
  assert.equal(r.logs.length, 1);
});

test('NX58 terminal descriptor close failure preserves the already fsynced terminal', () => {
  // Existing journal API: close happens after terminal fsync and cannot roll it back.
  const r = boot(); r.emit(turn()); r.last();
  r.io.fault = (op, name) => op === 'close' && name.endsWith('.usage.jsonl');
  r.child.emit('close', 0);
  assertResult(r, { state: 'completed', complete: true });
  assert.equal(terminals(r)[0].code, 0); assert.match(r.logs[0].stderrTail, /usage journal failed/);
  r.child.emit('close', 0); assert.equal(terminals(r).length, 1);
});

test('NX58 cleanup addresses only owned Windows PID or detached POSIX group', () => {
  for (const pid of [undefined, null, 0, 1, -5, NaN, 2.5]) {
    const r = boot({ pid }); r.child.pid = pid; r.tick(180 * 60000);
    assert.equal(r.treeKills.length, 0); assert.equal(r.child.killCount, 0);
    r.child.emit('close', null);
  }
  const r = boot({ platform: 'linux', pid: 58 }); r.tick(180 * 60000);
  assert.deepEqual(r.treeKills, [['posix', [-58, 'SIGKILL']]]);
  assert.equal(r.spawns[0].options.detached, true); r.child.emit('close', null);
});

test('NX58 native Windows subprocess executes both smoke tests without a loader shim', { skip: process.platform !== 'win32', timeout: 65000 }, () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/^(?:NODE_TEST_CONTEXT$|NODE_OPTIONS$|CODEX_|OPENAI_|ANTHROPIC_|CLAUDE|DEEPSEEK)/i.test(key)));
  const evidence = path.resolve(env.EVIDENCE || path.join(os.tmpdir(), `nx58-evidence-${process.pid}`));
  env.EVIDENCE = evidence;
  const fixture = fileURLToPath(new URL('./fixtures/nx58/native_smoke.mjs', import.meta.url));
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', fixture],
    { encoding: 'utf8', timeout: 62000, windowsHide: true, env });
  fs.mkdirSync(evidence, { recursive: true });
  fs.writeFileSync(`${evidence}/nx58-native.tap`, result.stdout || '');
  fs.writeFileSync(`${evidence}/nx58-native.stderr`, result.stderr || '');
  fs.writeFileSync(`${evidence}/nx58-native.exit`, String(result.status) + '\n');
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /# tests 2\r?\n/);
  assert.match(result.stdout, /# pass 2\r?\n/);
  assert.match(result.stdout, /# fail 0\r?\n/);
  assert.match(result.stdout, /ok 1 - NX58 native Windows failed actual process exit/);
  assert.match(result.stdout, /ok 2 - NX58 native Windows normal actual process exit/);
});
