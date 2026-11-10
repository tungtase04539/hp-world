import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const worker = fileURLToPath(new URL('./fixtures/nx35/lease_worker.mjs', import.meta.url));
const helper = new URL('../tools/qa/gpulock.mjs', import.meta.url).href;
const cases = [
  ['release keeps replacement B after A loses its generation', 'release'],
  ['heartbeat cannot refresh a replacement generation', 'heartbeat'],
  ['all 7 public exports and private paths preserve their contracts', 'contracts'],
  ['48 repeated releases restore exactly the owned process listeners', 'listeners'],
  ['reaping revalidates a delayed observation before retiring a directory', 'reap-race'],
  ['reaping rechecks the heartbeat age after claiming an observed generation', 'reap-refresh'],
  ['dead, expired live and malformed owners are reaped; fresh live owners wait', 'reap-policy'],
  ['supplied stale tokens and same-PID replacements cannot inherit', 'tokens'],
  ['simultaneous contenders serialize in each GPU slot', 'contenders'],
  ['both GPUs, slot 2 and the safety downgrade preserve serialization', 'slots'],
  ['nested sequential descendants and concurrent siblings use child generations', 'children'],
  ['a disappearing parent during child acquisition falls back safely', 'parent-race'],
  ['a queued child never switches to a replacement parent generation', 'parent-wait'],
  ['a lost child cannot delete a replacement parent or its child', 'child-release'],
  ['server-live wait, stale markers and timeout retain their behavior', 'server'],
  ['stale or unparseable gate entries expire and never wedge acquire or release', 'stale-gate'],
  ['exit and both signal handlers clean up only their own generation', 'exits'],
  ['CLI forwards generation metadata and preserves nested child exit codes', 'cli'],
];

for (const [name, scenario] of cases) {
  test(`GPU lease: ${name}`, { timeout: 24000 }, async () => {
    // The test runner never imports the helper: each import happens after the
    // child has its own complete temp/inheritance environment.
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx35-lease-'));
    const absolute = path.resolve(root);
    assert.equal(path.dirname(absolute), path.resolve(os.tmpdir()));
    assert.match(path.basename(absolute), /^nx35-lease-/);
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
      if (/^HPWORLD_GPU_LOCK|^HPW_GPU|^HPWORLD_ALLOW_GPU_WHILE_LIVE$|^(?:TMP|TEMP|TMPDIR|LOCALAPPDATA)$|^NX35_/i.test(key)) delete env[key];
    }
    Object.assign(env, {
      TMP: root, TEMP: root, TMPDIR: root, LOCALAPPDATA: root,
      HPW_GPU: 'igpu', HPW_GPU_SLOTS: '1', HPW_GPU_WAIT_POLL_MS: '250',
      NX35_ROOT: root, NX35_HELPER: helper,
    });
    let child;
    try {
      const result = await new Promise((resolve, reject) => {
        child = spawn(process.execPath, [worker, scenario], {
          cwd, env, timeout: 20000, windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let stdout = '', stderr = '';
        child.stdout.on('data', x => { stdout += x; });
        child.stderr.on('data', x => { stderr += x; });
        child.on('error', reject);
        child.on('close', (code, signal) => resolve({ code, signal, stdout, stderr }));
      });
      assert.equal(result.code, 0, `${scenario}: ${result.signal || ''}\n${result.stdout}\n${result.stderr}`);
      assert.match(result.stdout, /ISOLATION PASS/);
      console.log(result.stdout.trim());
    } finally {
      if (child && child.exitCode === null && child.signalCode === null) child.kill();
      // Only this exact, verified mkdtemp child is removed, including on Windows.
      assert.equal(path.dirname(path.resolve(root)), path.resolve(os.tmpdir()));
      assert.match(path.basename(root), /^nx35-lease-/);
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}
