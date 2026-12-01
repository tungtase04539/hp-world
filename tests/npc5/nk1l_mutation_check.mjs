// Run from a clean checkout: node tests/npc5/nk1l_mutation_check.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = path.join(root, 'out');
const evidence = process.env.NK1LFU_EVIDENCE || '/work/evidence/nk1lfu';
const target = path.join(root, 'js/npc5/assets.js');
const original = await fs.readFile(target);
const source = original.toString('utf8');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = args => {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
const clean = () => git(['diff', '--no-ext-diff']).length === 0
  && git(['diff', '--cached', '--no-ext-diff']).length === 0;
assert.ok(clean(), 'Commit tracked changes before mutating the source');
await fs.mkdir(out, { recursive: true });
await fs.mkdir(evidence, { recursive: true });
const testArgs = ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1',
  '--test-reporter=tap', 'tests/npc5/nk1l.test.mjs'];
async function run(name) {
  const r = spawnSync(process.execPath, testArgs, { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8 << 20 });
  const log = (r.stdout || '') + (r.stderr || '');
  await fs.writeFile(path.join(evidence, name + '.log'), log);
  return { exit: r.status, signal: r.signal, error: r.error?.message, log };
}
function replace(from, to, count) {
  assert.equal(source.split(from).length - 1, count, 'Mutation anchor changed: ' + from);
  return source.replaceAll(from, to);
}
const resident = 'residentBytes + required.bytes <= lim.resident';
const mutants = [
  ['payload-plus-one', () => replace('payloadBytes <= lim.payload', 'payloadBytes <= lim.payload + 1', 1),
    'exact resident/payload boundaries reject one byte over and permit equality'],
  ['resident-plus-one', () => replace(resident, resident + ' + 1', 2),
    'exact resident/payload boundaries reject one byte over and permit equality'],
  ['resident-strict-boundary', () => replace(resident, 'residentBytes + required.bytes < lim.resident', 2),
    'exact resident/payload boundaries reject one byte over and permit equality'],
  ['file-hash-check', () => replace("check(await npc5Hash(bytes) === descriptor.sha256, 'NPC5_FILE_HASH');",
    '// Mutation: omit the file SHA-256 check.', 1),
    'a valid GLB with changed vertex bytes still fails its declared content hash'],
];
const result = { ok: false, restored: false, treeClean: false, source: 'js/npc5/assets.js',
  beforeSha256: sha(original), command: [process.execPath, ...testArgs], mutants: {} };
const save = async (final = false) => {
  const json = JSON.stringify(result, null, 2) + '\n';
  // Progress belongs in external evidence: an already committed result file
  // must not make the restoration check fail halfway through a repeated run.
  if (final) await fs.writeFile(path.join(out, 'mutation-check.json'), json);
  await fs.writeFile(path.join(evidence, 'mutation-check.json'), json);
};
try {
  const baseline = await run('mutation-baseline');
  assert.equal(baseline.exit, 0, baseline.log);
  assert.match(baseline.log, /# pass 33\b/);
  for (const [name, mutate, expectedTest] of mutants) {
    const changed = mutate();
    try {
      await fs.writeFile(target, changed);
      const r = await run('mutant-' + name);
      // A syntax/import/environment failure is not a killed behavioral mutant.
      const behavioralFailure = r.log.includes('code: \'ERR_ASSERTION\'')
        || name === 'resident-strict-boundary' && r.log.includes("error: 'NPC5_TEXTURE_BUDGET'");
      const failedTest = r.log.split('\n').some(line => /not ok/.test(line) && line.includes(expectedTest));
      result.mutants[name] = { killed: r.exit === 1 && !r.signal && !r.error && behavioralFailure && failedTest,
        exit: r.exit, expectedTest, sha256: sha(changed), log: 'mutant-' + name + '.log' };
    } finally {
      await fs.writeFile(target, original);
      assert.deepEqual(await fs.readFile(target), original);
      await save();
    }
  }
  const final = await run('mutation-restored');
  result.finalTestsPassed = final.exit === 0 && /# pass 33\b/.test(final.log);
} finally {
  await fs.writeFile(target, original);
  result.afterSha256 = sha(await fs.readFile(target));
  result.treeClean = clean();
  result.restored = result.beforeSha256 === result.afterSha256 && result.treeClean;
  result.ok = result.restored && result.finalTestsPassed === true
    && mutants.every(([name]) => result.mutants[name]?.killed === true);
  await save(true);
  console.log(JSON.stringify(result));
}
assert.ok(result.ok, 'All four behavioral mutants must be killed and the source restored');
