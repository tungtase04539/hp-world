import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const supervisor = fileURLToPath(new URL('./supervise.py', import.meta.url));
export const TEST_ARGS = ['--import', './tests/net/register.mjs', '--test', '--test-reporter=tap', '--test-concurrency=1'];
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function summary(tap) {
  return Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key =>
    [key, Number(new RegExp(`^# ${key} (\\d+)$`, 'm').exec(tap)?.[1] ?? NaN)]));
}
export function assertTap(result, {tests, names = [], success = true} = {}) {
  assert.equal(result.spawnError, null, 'target must spawn');
  assert.equal(result.stopReason, null, 'target must finish within its deadline');
  assert.equal(result.signal, null, 'target must exit normally');
  assert.ok(result.summary.tests > 0, `substantive TAP required\n${result.stdout}\n${result.stderr}`);
  for (const key of ['cancelled', 'skipped', 'todo']) assert.equal(result.summary[key], 0, `${key} target cases`);
  assert.doesNotMatch(result.stdout + result.stderr, /ERR_MODULE_NOT_FOUND|Cannot find (?:module|package)|SyntaxError/, 'bootstrap error is not a verdict');
  if (tests !== undefined) assert.equal(result.summary.tests, tests, 'complete TAP population');
  for (const name of names) assert.ok(result.stdout.includes(name), `missing TAP case: ${name}`);
  if (success) {
    assert.equal(result.code, 0, `target failed\n${result.stdout}\n${result.stderr}`);
    assert.equal(result.summary.fail, 0);
    assert.equal(result.summary.pass, result.summary.tests);
  }
}
export async function runProcess({command, out, timeoutMs, signal, env = {}, tmpParent, absoluteDeadline}) {
  const ephemeral = !out;
  out ||= await fs.mkdtemp(path.join(os.tmpdir(), 'nx75-log-'));
  await fs.mkdir(out, {recursive: true});
  // An attempt directory must never overwrite a previous result.
  const configPath = path.join(out, 'command.json');
  const token = `${process.pid}:${out}`;
  const config = {command, cwd: ROOT, out, timeoutMs, tmpParent, absoluteDeadline, token, environmentKeys: Object.keys(env)};
  await fs.writeFile(configPath, JSON.stringify(config, null, 2) + '\n', {flag: 'wx'});
  const child = spawn('python3', [supervisor, configPath], {cwd: ROOT, env: {...process.env, ...env}, stdio: ['ignore', 'pipe', 'pipe']});
  let supervisorOutput = '', supervisorError = '';
  child.stdout.on('data', data => {supervisorOutput += data;});
  child.stderr.on('data', data => {supervisorError += data;});
  let ready = false, requested = false, finished = false;
  const abort = () => {requested = true; if (ready) child.kill('SIGTERM');};
  const handshake = (async () => {
    while (!finished && !ready) {
      try {await fs.access(path.join(out, 'ready.json')); ready = true;}
      catch (error) {if (error.code !== 'ENOENT') throw error;}
      if (!ready) await sleep(10);
    }
    if (ready && requested && !finished) child.kill('SIGTERM');
  })();
  signal?.addEventListener('abort', abort, {once: true});
  if (signal?.aborted) abort();
  let status;
  try {
    status = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, term) => resolve({code, signal: term}));
    });
  } finally {finished = true; signal?.removeEventListener('abort', abort); await handshake;}
  if (status.code !== 0 || status.signal !== null) {
    const error = new Error(`supervisor cleanup failure: ${supervisorOutput}\n${supervisorError}`);
    error.cleanupIncomplete = true;
    try {error.result = JSON.parse(await fs.readFile(path.join(out, 'process.json'), 'utf8'));} catch {}
    throw error;
  }
  const result = JSON.parse(await fs.readFile(path.join(out, 'process.json'), 'utf8'));
  result.stdout = await fs.readFile(path.join(out, 'stdout.tap'), 'utf8');
  result.stderr = await fs.readFile(path.join(out, 'stderr.log'), 'utf8');
  result.summary = summary(result.stdout);
  result.out = out;
  assert.deepEqual(result.remaining, [], 'all owned descendants must be reaped');
  assert.deepEqual(result.cleanupErrors, [], 'cleanup errors are failures');
  assert.equal(result.scratchRemoved, true);
  if (ephemeral) await fs.rm(out, {recursive: true});
  return result;
}
