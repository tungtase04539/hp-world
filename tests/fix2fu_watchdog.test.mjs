import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runWithWatchdog, listProcesses} from '../tools/qa/gfx/xb10_watchdog.mjs';

test('FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run', async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fix2fu-watchdog-')); t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({parity: {pass: null, selfControl: {pass: null}}, fatal: null}));
  const result = await runWithWatchdog({args: ['-e', 'while(true) {}'], out, timeoutMs: 180, idleMs: 5000, graceMs: 30, echo: false});
  assert.equal(result.code, 124); assert.equal(result.timedOut, true); assert.equal(result.pass, false); assert.deepEqual(result.survivors, []);
  const left = listProcesses().get(result.pid); assert.ok(!left || left.state === 'Z');
  const summary = JSON.parse(fs.readFileSync(path.join(out, 'summary.json')));
  assert.match(summary.fatal, /External watchdog timeout/); assert.equal(summary.parity.pass, false); assert.equal(summary.parity.selfControl.pass, false);

  if (process.platform === 'darwin') {
    // Keep the six-test Mac repeat contract while exercising failures after spawn.
    for (const phase of ['poll', 'initial', 'finish', 'transient']) {
      const caseOut = path.join(out, phase), marker = path.join(out, `${phase}.pid`);
      const source = phase === 'poll'
        ? `const {spawn}=require('node:child_process');const p=spawn(process.execPath,['-e','process.on("SIGTERM",()=>{});while(true) {}'],{stdio:'ignore'});require('node:fs').writeFileSync(${JSON.stringify(marker)},String(p.pid));process.on('SIGTERM',()=>{});console.log('ready');while(true) {}`
        : phase === 'finish' ? 'console.log("ready")' : 'console.log("ready");while(true) {}';
      let calls = 0, failures = 0, retries = 0;
      const groupSignals = [], originalKill = process.kill;
      process.kill = function(pid, signal) {
        if (pid < 0 && signal !== 0) groupSignals.push({pid, signal, at: performance.now(), listingFailures: failures});
        return originalKill.call(process, pid, signal);
      };
      let failed;
      try {
        failed = await runWithWatchdog({args: ['-e', source], out: caseOut, timeoutMs: 1800, idleMs: 5000, graceMs: 60, echo: false,
          listProcesses() {
            calls++;
            const ready = fs.existsSync(path.join(caseOut, 'probe.log')) && fs.readFileSync(path.join(caseOut, 'probe.log'), 'utf8').includes('ready');
            if ((phase === 'initial' && calls > 1) || (ready && (phase !== 'transient' || failures === 0))) {
              failures++;
              throw Object.assign(new Error(`injected ps ${phase === 'initial' ? 'timeout' : 'EAGAIN'}`), {code: phase === 'initial' ? 'ETIMEDOUT' : 'EAGAIN'});
            }
            if (failures) retries++;
            return listProcesses();
          }});
      } finally { process.kill = originalKill; }
      assert.equal(failed.status, phase === 'transient' ? 'timeout' : 'failed', `${phase}: listing failure must be handled after spawn`);
      assert.equal(failed.code, phase === 'transient' ? 124 : 1);
      assert.equal(failed.pass, false);
      assert.deepEqual(failed.survivors, []);
      const rows = listProcesses(), root = rows.get(failed.pid);
      assert.ok(!root || root.state === 'Z', `${phase}: child must be dead`);
      if (phase === 'transient') {
        assert.equal(failures, 1); assert.ok(retries > 0, 'transient ps failure must retry and recover');
      } else {
        assert.ok(failures >= 4, `${phase}: each failed listing must retry once`);
        assert.equal(failed.timedOut, false); assert.match(failed.error, /injected ps/);
        const partial = JSON.parse(fs.readFileSync(path.join(caseOut, 'summary.json')));
        assert.equal(partial.pass, false); assert.match(partial.fatal, /External watchdog failed/);
      }
      if (phase === 'poll') {
        assert.deepEqual(groupSignals.map(({pid, signal}) => [pid, signal]), [[-failed.pid, 'SIGTERM'], [-failed.pid, 'SIGKILL']]);
        assert.ok(groupSignals[1].at - groupSignals[0].at >= 60, 'group SIGKILL must respect graceMs');
        assert.equal(groupSignals[1].listingFailures, groupSignals[0].listingFailures, 'failed synchronous ps must not delay group escalation');
        const leaf = rows.get(Number(fs.readFileSync(marker, 'utf8')));
        assert.ok(!leaf || leaf.state === 'Z', 'group cleanup must kill a descendant not seen before ps failed');
      }
    }
  }
});

test('FIX2FU idle watchdog also kills owned descendants with separate process groups', async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fix2fu-idle-')); t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  const marker = path.join(out, 'descendant.json');
  const script = `const {spawn}=require('node:child_process');const p=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{detached:true,stdio:'ignore'});require('node:fs').writeFileSync(${JSON.stringify(marker)},JSON.stringify({pid:p.pid}));setInterval(()=>{},1000);`;
  const result = await runWithWatchdog({args: ['-e', script], out, timeoutMs: 5000, idleMs: 400, graceMs: 50, echo: false});
  assert.equal(result.code, 124); assert.match(result.reason, /idle/); assert.deepEqual(result.survivors, []);
  const {pid} = JSON.parse(fs.readFileSync(marker));
  const row = listProcesses().get(pid); assert.ok(!row || row.state === 'Z');
});

test('FIX2FU watchdog preserves the probe exit and summary on normal completion', async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fix2fu-exit-')); t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  fs.writeFileSync(path.join(out, 'summary.json'), '{"pass":true}\n');
  const result = await runWithWatchdog({args: ['-e', 'console.log("done")'], out, timeoutMs: 5000, idleMs: 1000, graceMs: 50, echo: false});
  assert.equal(result.code, 0); assert.equal(result.pass, true); assert.equal(result.timedOut, false);
  assert.equal(fs.readFileSync(path.join(out, 'summary.json'), 'utf8'), '{"pass":true}\n');
});
