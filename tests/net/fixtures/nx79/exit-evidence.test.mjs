import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = process.env.NX190_EXIT_ROOT || fileURLToPath(new URL('../../../../', import.meta.url));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { if (error.code === 'ESRCH') return false; throw error; } };
const send = (pid, signal) => { try { process.kill(pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; } };

test('NX190 exit evidence: cancellation records the real signal before publishing its result', {timeout: 180_000, skip: process.platform === 'win32' ? 'POSIX process groups/signals (Mac/Linux CI only)' : false}, async t => {
  const parent = process.env.NX190_EXIT_OUT || os.tmpdir();
  fs.mkdirSync(parent, {recursive: true});
  const session = fs.mkdtempSync(path.join(parent, 'nx190-exit-'));
  const events = () => {
    const file = path.join(session, 'events.jsonl');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  };
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS'));
  const command = [process.execPath, '--import', pathToFileURL(fileURLToPath(new URL('./exit-fault.mjs', import.meta.url))).href,
    path.join(root, 'tests/net/fixtures/nx79/driver.mjs')];
  const child = spawn(command[0], command.slice(1), {cwd: root, detached: true,
    env: {...env, NX79_SESSION: session, NX79_SCHEDULE: 'abort', NX79_FAULT: '', TMPDIR: session},
    stdio: ['ignore', 'ignore', 'pipe']});
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({code, signal}));
  });
  const timer = setTimeout(() => send(-child.pid, 'SIGKILL'), 170_000);
  try {
    assert.deepEqual(await closed, {code: 0, signal: null}, stderr);
    const result = JSON.parse(fs.readFileSync(path.join(session, 'result.json'), 'utf8'));
    const journal = result.events;
    const kills = journal.filter(event => event.type === 'nx190-regression-kill');
    assert.equal(result.cancelled, true, 'real cancellation completed');
    assert.ok(journal.some(event => event.type === 'barrier'), 'fault follows the real capture barrier');
    assert.equal(kills.length, 1, 'exactly one worker lost its self-exit writer');
    assert.equal(journal.some(event => ['exit', 'self-exit'].includes(event.type) && event.pid === kills[0].pid && event.source !== 'parent'), false,
      'the killed worker did not supply its own exit evidence');
    const exits = journal.filter(event => event.type === 'exit' && event.pid === kills[0].pid);
    const observedAt = Date.now();
    const observation = {root, session, observedAt, killedPid: kills[0].pid,
      missing: journal.filter(event => event.type === 'start' && !journal.some(exit => exit.type === 'exit' && exit.pid === event.pid))
        .map(start => ({pid: start.pid, role: start.role, startedAt: start.at,
          lastEventAt: journal.filter(event => event.pid === start.pid).at(-1)?.at,
          observedAt, elapsedMs: observedAt - start.at, signal: start.pid === kills[0].pid ? 'SIGKILL' : null,
          signalKnown: start.pid === kills[0].pid, alive: alive(start.pid)})), exits};
    fs.writeFileSync(path.join(session, 'observation.json'), JSON.stringify(observation, null, 2) + '\n');
    t.diagnostic('NX190_EXIT_OBSERVATION ' + JSON.stringify(observation));
    assert.equal(exits.length, 1, 'the parent records one exit for a worker killed before self-exit');
    assert.equal(exits[0].source, 'parent');
    assert.equal(exits[0].signal, 'SIGKILL');
    assert.equal(exits[0].code, null);
    assert.ok(exits[0].at >= kills[0].at, 'OS exit observation follows the kill');
    for (const start of journal.filter(event => event.type === 'start')) {
      assert.equal(journal.filter(event => event.type === 'exit' && event.pid === start.pid && event.source === 'parent').length, 1,
        'each started worker has exactly one authoritative parent exit');
      assert.equal(alive(start.pid), false, 'result follows worker reaping');
    }
    assert.deepEqual(result.live, []);
    assert.deepEqual(result.scratch, []);
  } finally {
    clearTimeout(timer);
    // Only this invocation's process group; no historical PID is signalled.
    send(-child.pid, 'SIGKILL');
    await closed;
    const journal = events();
    const until = Date.now() + 3000;
    while (journal.some(event => event.type === 'start' && alive(event.pid)) && Date.now() < until) {
      await new Promise(resolve => setImmediate(resolve));
    }
    for (const start of journal.filter(event => event.type === 'start')) assert.equal(alive(start.pid), false, 'failure cleanup reaped the worker');
    if (!process.env.NX190_EXIT_OUT) fs.rmSync(session, {recursive: true, force: true});
  }
});
