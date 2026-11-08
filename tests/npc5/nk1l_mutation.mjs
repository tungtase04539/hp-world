// Re-run NK1l's four boundary/hash mutants against the unchanged base tests.
// Each child must fail the intended subtest; syntax/import failures do not kill.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const arg = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback;
const output = path.resolve(root, arg('--out', 'out/mutation-check.json'));
const evidence = path.resolve(root, arg('--evidence', 'out/nk1l-mutation'));
await fs.mkdir(path.dirname(output), { recursive: true }); await fs.mkdir(evidence, { recursive: true });
const filename = path.join(root, 'js/npc5/assets.js'), original = await fs.readFile(filename, 'utf8');
const hash = source => createHash('sha256').update(source).digest('hex');
const originalHash = hash(original), summary = { ok: false, restored: false, source: 'js/npc5/assets.js', originalHash, mutants: [] };
const gitClean = () => spawnSync('git', ['diff', 'HEAD', '--exit-code'], { cwd: root, encoding: 'utf8' }).status === 0;
const boundary = 'exact resident/payload boundaries reject one byte over and permit equality; live transitions count their union';
const resident = "check(residentBytes + required.bytes <= lim.resident && heroBytes + required.hero <= lim.hero, 'NPC5_TEXTURE_BUDGET');";
const mutations = [
  { name: 'payload-plus-one', from: "check(payloadBytes <= lim.payload, 'NPC5_FIRST_PAYLOAD_BUDGET');",
    to: "check(payloadBytes <= lim.payload + 1, 'NPC5_FIRST_PAYLOAD_BUDGET');", test: boundary },
  { name: 'resident-plus-one', from: resident, to: resident.replace('<= lim.resident', '<= lim.resident + 1'), test: boundary },
  { name: 'resident-strict-boundary', from: resident, to: resident.replace('<= lim.resident', '< lim.resident'), test: boundary },
  { name: 'file-hash-check', from: "check(await npc5Hash(bytes) === descriptor.sha256, 'NPC5_FILE_HASH');",
    to: '// mutation: file hash verification disabled', test: 'a valid GLB with changed vertex bytes still fails its declared content hash' },
];
const run = async name => {
  const args = ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', 'tests/npc5/nk1l.test.mjs'];
  const child = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
  const log = (child.stdout || '') + (child.stderr || '');
  await fs.writeFile(path.join(evidence, name + '.log'), log);
  return { exit: child.status, signal: child.signal, error: child.error?.message, log };
};
try {
  assert.ok(gitClean(), 'Commit tracked changes before mutation-check');
  const baseline = await run('baseline'); summary.baselineExit = baseline.exit;
  assert.equal(baseline.exit, 0, 'Clean baseline suite must pass before mutation');
  for (const mutation of mutations) {
    assert.equal(original.split(mutation.from).length - 1, 1, 'Unique mutation anchor: ' + mutation.name);
    const changed = original.replace(mutation.from, mutation.to);
    let result;
    try { await fs.writeFile(filename, changed); result = await run(mutation.name); }
    finally { await fs.writeFile(filename, original); }
    const restoredHash = hash(await fs.readFile(filename, 'utf8'));
    const intendedFailure = result.log.split('\n').some(line => /^\s*not ok \d+ - /.test(line) && line.includes(mutation.test));
    const killed = result.exit === 1 && !result.signal && !result.error && intendedFailure;
    summary.mutants.push({ name: mutation.name, killed, exit: result.exit, intendedFailure, test: mutation.test,
      mutantHash: hash(changed), restoredHash, restored: restoredHash === originalHash });
    await fs.writeFile(path.join(evidence, 'progress.json'), JSON.stringify(summary, null, 2) + '\n');
    assert.ok(killed, 'Mutant must fail its intended assertion: ' + mutation.name);
    assert.equal(restoredHash, originalHash); console.log('KILLED ' + mutation.name);
  }
  const restored = await run('restored'); summary.restoredExit = restored.exit;
  assert.equal(restored.exit, 0, 'Restored suite must pass');
  summary.ok = summary.mutants.length === 4 && summary.mutants.every(m => m.killed && m.restored);
} catch (error) { summary.error = error.stack; process.exitCode = 1; }
finally {
  await fs.writeFile(filename, original);
  summary.restoredHash = hash(await fs.readFile(filename, 'utf8'));
  summary.gitDiffClean = gitClean(); summary.restored = summary.restoredHash === originalHash && summary.gitDiffClean;
  summary.ok &&= summary.restored;
  if (!summary.ok) process.exitCode = 1;
  await fs.writeFile(output, JSON.stringify(summary, null, 2) + '\n');
}
console.log('MUTATION_CHECK ' + JSON.stringify(summary));
