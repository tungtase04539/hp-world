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
