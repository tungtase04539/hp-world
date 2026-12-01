import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const repo = fileURLToPath(new URL('../../../', import.meta.url));
export const original = 'mac-kit/tests/mackit.test.mjs';
export const regression = 'tests/nx86_mackit_negative_fixture.test.mjs';
const directory = path.dirname(fileURLToPath(import.meta.url));
export const testArgs = file => ['--test', '--test-concurrency=1', '--test-reporter=tap', file];
export function tapSummary(text) {
  const number = key => Number(text.match(new RegExp(`^# ${key} (\\d+)$`, 'm'))?.[1] ?? NaN);
  return {tests:number('tests'), pass:number('pass'), fail:number('fail'), skipped:number('skipped'), todo:number('todo'),
    names:[...text.matchAll(/^(?:not )?ok \d+ - (.+)$/gm)].map(m => m[1]),
    failures:[...text.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1])};
}
function leftovers(root) {
  const result = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
      const p = path.join(dir, e.name);
      if (e.name === 'owner.json' || e.name === '.git') result.push(p);
      if (e.isDirectory()) walk(p);
    }
  };
  walk(root);
  return result;
}
export async function runChild(file, {slots='3', mode='test', deadlineMs=120000, label='child', unsetSlots=false} = {}) {
  const parent = path.resolve(os.tmpdir());
  const scratch = fs.mkdtempSync(path.join(parent, 'nx86-process-'));
  const observations = path.join(scratch, 'observations');
  fs.mkdirSync(observations);
  fs.mkdirSync(path.join(scratch, 'tmp'));
  const env = {...process.env, HPW_WORK:path.join(scratch, 'work'), HPW_REPO:path.join(scratch, 'repo'),
    HPW_MAC_LOCK_ROOT:path.join(scratch, 'locks'), HPW_MAC_GPU_SLOTS:String(slots),
    NX86_SCRATCH:scratch, NX86_OBSERVATIONS:observations,
    TMPDIR:path.join(scratch, 'tmp'), TMP:path.join(scratch, 'tmp'), TEMP:path.join(scratch, 'tmp')};
  delete env.HPW_MAC_GPU_LEASE;
  delete env.MAC_KIT_UNDER_TEST;
  delete env.NODE_OPTIONS;
  // A nested CLI run must not inherit the outer node:test worker marker.
  for (const key of Object.keys(env)) if (key.startsWith('NODE_TEST_')) delete env[key];
  if (unsetSlots) delete env.HPW_MAC_GPU_SLOTS;
  const args = mode === 'test' ? ['--import', path.join(directory, 'observe.mjs'), ...testArgs(file)] : [file, mode];
  const request = {command:[process.execPath, ...args], cwd:repo, env, deadlineMs, nodeVersion:process.version};
  let result;
  try {
    const raw = await new Promise((resolve, reject) => {
      const child = spawn('python3', [path.join(directory, 'supervise.py')], {cwd:repo, stdio:['pipe','pipe','pipe']});
      const stdout = [], stderr = [];
      const abort = () => child.kill('SIGTERM');
      process.once('SIGTERM', abort); process.once('SIGINT', abort);
      child.stdout.on('data', d => stdout.push(d)); child.stderr.on('data', d => stderr.push(d));
      child.once('error', reject);
      child.once('close', code => {
        process.removeListener('SIGTERM', abort); process.removeListener('SIGINT', abort);
        if (code !== 0) reject(Error(`Supervisor exit ${code}: ${Buffer.concat(stderr)}`));
        else resolve(Buffer.concat(stdout).toString());
      });
      child.stdin.end(JSON.stringify(request));
    });
    result = JSON.parse(raw);
    result.file = file; result.mode = mode; result.outerSlots = unsetSlots ? 'default' : String(slots);
    result.observations = fs.readdirSync(observations).map(f => JSON.parse(fs.readFileSync(path.join(observations, f), 'utf8')));
    result.tap = tapSummary(result.stdout);
    result.cleanup.remainingFixtureFiles = leftovers(scratch);
    result.cleanup.remainingFixtureRoots = result.observations.flatMap(o => o.remainingRoots);
    return result;
  } finally {
    assert.ok(scratch.startsWith(parent + path.sep) && path.dirname(scratch) === parent && path.basename(scratch).startsWith('nx86-process-'));
    fs.rmSync(scratch, {recursive:true, force:true});
    if (result) result.cleanup.scratchRemoved = !fs.existsSync(scratch);
    if (result && process.env.NX86_EVIDENCE_DIR) {
      const dest = path.resolve(process.env.NX86_EVIDENCE_DIR);
      fs.mkdirSync(dest, {recursive:true});
      const stem = `${label}-${process.pid}-${Date.now()}`;
      fs.writeFileSync(path.join(dest, stem + '.json'), JSON.stringify(result, null, 2) + '\n');
      fs.writeFileSync(path.join(dest, stem + '.stdout'), result.stdout);
      fs.writeFileSync(path.join(dest, stem + '.stderr'), result.stderr);
    }
  }
}
export function assertClean(result) {
  assert.equal(result.stopReason, null, 'Child must finish within its deadline');
  assert.deepEqual(result.cleanup.descendantsBeforeCleanup.filter(p => p.state !== 'Z'), [], 'Child must stop its own descendants');
  assert.deepEqual(result.cleanup.remainingProcesses, []);
  assert.deepEqual(result.cleanup.remainingFixtureFiles, [], 'No lease or temporary repository may remain');
  assert.deepEqual(result.cleanup.remainingFixtureRoots, []);
  assert.equal(result.cleanup.scratchRemoved, true);
  for (const observation of result.observations.filter(o => o.roots.length)) {
    assert.equal(observation.restored, true, 'Original consumer must restore the exact outer environment');
    assert.equal(observation.remainingReleaseHandles, 0, 'Every fulfilled acquisition needs its release handle');
  }
}
