import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {terminateProcessGroup} from '../../tools/qa/proc_tree.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const fixture = new URL('./fixtures/nx79/', import.meta.url);
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS'));
const inventory = JSON.parse(fs.readFileSync(new URL('inventory.json', fixture)));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; } };

async function exercise(schedule, fault = process.env.NX79_FAULT) {
  const parent = process.env.NX79_OUT || os.tmpdir();
  fs.mkdirSync(parent, {recursive: true});
  const session = fs.mkdtempSync(path.join(parent, 'nx79-' + schedule + '-'));
  const command = [fileURLToPath(new URL('driver.mjs', fixture))];
  const child = spawn(process.execPath, command, {cwd: root, detached: true,
    env: {...cleanEnv(), NX79_SESSION: session, NX79_SCHEDULE: schedule, NX79_FAULT: fault}, stdio: ['ignore', 'pipe', 'pipe']});
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  child.stdout.resume();
  let deadline = false, killTimer;
  const timer = setTimeout(() => {
    deadline = true;
    try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    killTimer = setTimeout(() => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }, 2000);
  }, 180_000);
  let result;
  try {
    const exit = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (code, signal) => resolve({code, signal})); });
    assert.equal(deadline, false, 'owned driver deadline is a failure');
    assert.deepEqual(exit, {code: 0, signal: null}, stderr);
    result = JSON.parse(fs.readFileSync(path.join(session, 'result.json')));
    result.session = session;
    result.command = [process.execPath, ...command];
    assert.deepEqual(result.live, [], 'all real capture descendants must settle after owner cancellation');
    assert.deepEqual(result.scratch, [], 'owned scratch inputs must disappear');
    for (const command of result.events.filter(e => e.type === 'nested-command' && e.directory)) {
      assert.equal(fs.existsSync(command.directory), false, 'nested owner inputs removed before original exit');
    }
    for (const event of result.events.filter(e => e.type === 'nested-spawn')) {
      assert.ok(result.events.some(e => e.type === 'nested-close' && e.childPid === event.childPid), 'controller close is awaited');
      assert.equal(alive(event.childPid), false, 'nested controller is reaped');
    }
    const started = result.events.filter(e => e.type === 'start');
    for (const event of started) assert.ok(result.events.some(e => e.type === 'exit' && e.pid === event.pid), 'started worker records exit');
    if (schedule === 'success') {
      assert.deepEqual(result.names, inventory['tests/net/nx37_road_scope.test.mjs'], 'full original named-test inventory');
      assert.deepEqual(result.failures, []);
      const tap = fs.readFileSync(path.join(session, 'original.tap'), 'utf8');
      assert.match(tap, /# tests 42\b/);
      assert.match(tap, /# skipped 0\b/);
      const consumer = fs.readFileSync(path.join(session, 'consumer.tap'), 'utf8');
      assert.match(consumer, /# tests 3\b/);
      assert.match(consumer, /# skipped 0\b/);
      const childNames = [...consumer.matchAll(/^ok \d+ - (.+)$/gm)].map(m => m[1]);
      assert.deepEqual(childNames, inventory['tests/net/traffic_cd12c_mapdata_scope.test.mjs']);
      assert.ok(result.childResults.every(row => !fs.existsSync(row.directory)), 'successful child inputs removed');
    } else {
      assert.equal(result.cancelled, true);
      assert.ok(result.events.some(e => e.type === 'barrier'), 'cancellation reaches the real producer');
    }
    return result;
  } finally {
    clearTimeout(timer); clearTimeout(killTimer);
    // Only release/terminate this invocation's recorded processes on failure.
    // Such cleanup never changes its recorded regression result into a pass.
    try {
      fs.writeFileSync(path.join(session, 'release'), 'cleanup\n');
      let events = [];
      try { events = fs.readFileSync(path.join(session, 'events.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse); } catch {}
      for (const e of events.filter(e => e.type === 'start').reverse()) if (alive(e.pid)) process.kill(e.pid, 'SIGTERM');
      const until = Date.now() + 3000;
      while (events.some(e => e.type === 'start' && alive(e.pid)) && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 10));
      const remaining = events.filter(e => e.type === 'start' && alive(e.pid));
      for (const e of remaining) process.kill(e.pid, 'SIGKILL');
      const reapUntil = Date.now() + 1000;
      while (remaining.some(e => alive(e.pid)) && Date.now() < reapUntil) await new Promise(resolve => setTimeout(resolve, 10));
      assert.equal(remaining.some(e => alive(e.pid)), false, 'failure cleanup also awaits worker exit');
    } finally {
      await terminateProcessGroup(child.pid);
    }
    if (!process.env.NX79_OUT) fs.rmSync(session, {recursive: true, force: true});
  }
}

test('NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers', {timeout: 230_000}, async t => {
  const first = await exercise('success');
  t.diagnostic(`Full original and E3 TAP: ${first.session}`);
  const cancelled = await exercise('abort');
  assert.notEqual(first.session, cancelled.session, 'a second run owns an independent fixture');
  // The same child runner used by NX37 must reject every terminal failure.
  // Base replay reaches the real orphan assertion above, before this import.
  const {runRoadScopeChild} = await import('../helpers/nx37_road_scope.mjs');
  const observed = [];
  const onResult = row => observed.push(row);
  for (const mode of ['assertion', 'early', 'empty', 'late']) {
    await assert.rejects(() => runRoadScopeChild({args: [fileURLToPath(new URL('capture-controller.mjs', fixture)), '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', fileURLToPath(new URL('probe.mjs', fixture))], env: {NX79_CHILD_MODE: mode, NODE_TEST_NAME_PATTERN: 'should never reach child', NODE_OPTIONS: '--test-name-pattern=should-not-reach-child'}, expectedNames: ['NX79 owned child assertion'], onResult}),
      mode === 'assertion' ? /substantive child assertion/ : mode === 'early' ? /exit.*7/s : mode === 'late' ? /exit.*9/s : /named.test|TAP|inventory/s);
  }
  assert.equal(observed.length, 4, 'every negative child produced an owned close result');
  for (const row of observed) {
    assert.equal(row.forced, false, 'negative child must settle without a forced kill');
    assert.equal(fs.existsSync(row.directory), false, 'error path removes only its own inputs');
    assert.equal(alive(row.pid), false, 'negative child is reaped before rejection');
    for (const worker of row.workers.filter(e => e.type === 'start')) assert.equal(alive(worker.pid), false);
    t.diagnostic('NX79_NEGATIVE ' + JSON.stringify(row));
  }
  assert.equal(new Set(observed.map(row => row.directory)).size, 4, 'each error child owns a fresh fixture');
  const delayed = await exercise('abort', 'delay-self-exit');
  assert.ok(delayed.events.some(row => row.type === 'self-exit-delayed' && row.delayMs === 200), 'deferred worker exit write was reached');
  const killed = await exercise('abort', 'sigkill');
  const injection = killed.events.find(row => row.type === 'kill-injected');
  assert.ok(injection, 'a started worker was killed during cancellation');
  assert.ok(killed.events.some(row => row.type === 'exit' && row.pid === injection.pid && row.signal === 'SIGKILL' && row.source === 'parent'),
    'parent records the real SIGKILL exit');
  await assert.rejects(() => exercise('abort', 'leak-worker'), /all real capture descendants must settle|owned workers still awaiting exit/,
    'a deliberately live worker remains a lifetime failure');
});
