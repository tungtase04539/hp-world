import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

// A nested node --test process must be a standalone runner, not inherit the
// parent's NODE_TEST_CONTEXT (which otherwise suppresses/changes its verdict).
export async function runTarget({file, pattern, label, timeoutMs = 75000}) {
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const parent = await fs.realpath(os.tmpdir());
  const childRoot = await fs.mkdtemp(path.join(parent, 'nx07-child-'));
  env.TMPDIR = childRoot;
  const args = ['--import', './tests/v2/fixtures/nx07/wasm.mjs', '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap'];
  if (pattern) args.push(`--test-name-pattern=${pattern}`);
  args.push(file);
  let result;
  try {result = await new Promise((resolve, reject) => {
    const grouped = process.platform !== 'win32';
    const child = spawn(process.execPath, args, {cwd: ROOT, env, detached: grouped, stdio: ['ignore', 'pipe', 'pipe']});
    let stdout = '', stderr = '', timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // node --test starts an isolated target process: bound the whole owned
      // group so a timed-out runner cannot leave its PGlite child behind.
      try {if (grouped) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL');}
      catch (error) {if (error.code !== 'ESRCH') child.kill('SIGKILL');}
    }, timeoutMs);
    child.stdout.on('data', data => {stdout += data;});
    child.stderr.on('data', data => {stderr += data;});
    child.once('error', error => {clearTimeout(timer); reject(error);});
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      const summary = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key =>
        [key, Number(new RegExp(`^# ${key} (\\d+)$`, 'm').exec(stdout)?.[1] ?? NaN)]));
      resolve({file, args, code, signal, timedOut, stdout, stderr, summary});
    });
  });} finally {
    // The parent owns this root, including fixtures left by a native child
    // failure. Remove it only after the entire child group has closed.
    const stat = await fs.lstat(childRoot);
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink());
    assert.equal(path.dirname(await fs.realpath(childRoot)), parent);
    assert.ok(path.basename(childRoot).startsWith('nx07-child-'));
    await fs.rm(childRoot, {recursive: true, force: true});
  }
  await record(label, result);
  assert.equal(result.timedOut, false, `${label}: bounded child timed out`);
  assert.ok(result.summary.tests > 0, `${label}: no tests executed\n${result.stdout}\n${result.stderr}`);
  for (const key of ['cancelled', 'skipped', 'todo']) assert.equal(result.summary[key], 0, `${label}: ${key} target cases`);
  assert.doesNotMatch(result.stdout + result.stderr, /ERR_MODULE_NOT_FOUND|Cannot find (?:module|package)|SyntaxError/, `${label}: bootstrap failure is not a behavioral verdict`);
  return result;
}

export async function record(label, value) {
  const dir = process.env.NX07_EVIDENCE_DIR;
  if (!dir) return;
  await fs.mkdir(dir, {recursive: true});
  await fs.writeFile(path.join(dir, `${label}.json`), JSON.stringify(value, null, 2) + '\n');
  if (value.stdout !== undefined) await fs.writeFile(path.join(dir, `${label}.tap`), value.stdout);
}
