import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const identities = records => records.map(({ x, z, sp, kit }) => [x, z, sp, kit]);

function runA9(captureFile, preload) {
  const env = { ...process.env, NX36A_CAPTURE_FILE: captureFile };
  delete env.NODE_TEST_CONTEXT; // A new runner must not inherit its parent's test worker.
  return spawnSync(process.execPath, [
    ...(preload ? ['--import', preload] : []),
    '--test', '--test-reporter=tap', '--test-concurrency=1', '--test-name-pattern=J5 corridor sites',
    'tests/a9_trees.test.mjs',
  ], { cwd: root, env, timeout: 240000, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}

function assertChildPassed(child) {
  assert.ifError(child.error);
  assert.equal(child.signal, null, 'A9 child completes within its finite timeout');
  assert.equal(child.status, 0, `real A9 placement contract rejected reviewed inputs:\n${child.stdout}\n${child.stderr}`);
  assert.match(child.stdout, /ok \d+ - J5 corridor sites/);
}

function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

test('NX36a: reviewed current inputs pass the real A9 J5 corridor/cost contract', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx36a-'));
  try {
    const firstFile = path.join(dir, 'first.json');
    const first = runA9(firstFile);
    // BASE must fail here, at the real historical-hash rejection. No helper, new
    // fixture or capture is imported/read until that behavioral assertion passes.
    assertChildPassed(first);
    const { assertTreeContract } = await import('./helpers/nx36a_tree_contract.mjs');
    const historical = JSON.parse(fs.readFileSync(new URL('./fixtures/nx36a/history.json', import.meta.url), 'utf8'));
    const approvedChange = JSON.parse(fs.readFileSync(new URL('./fixtures/nx36a/approved-change.json', import.meta.url), 'utf8'));
    const capture = JSON.parse(fs.readFileSync(firstFile, 'utf8'));
    const { cost, ...actual } = capture;
    const input = freeze({ ...actual, historical, approvedChange });
    const check = actual => assertTreeContract({ ...input, ...actual });
    assert.deepEqual(check({}), cost);
    t.diagnostic(`live diagnostics only: sites=${digest(input.sites)} records=${digest(identities(input.records))}; counterfactual=${cost.counterfactual} indexed=${cost.triangles} cap=${cost.cap}`);

    await t.test('Provides: assertTreeContract export and real A9 invocation are enforced', () => {
      const helperURL = new URL('./helpers/nx36a_tree_contract.mjs', import.meta.url);
      const helperSource = fs.readFileSync(helperURL, 'utf8');
      assert.match(helperSource, /^export function assertTreeContract\b/m);
      const a9Source = fs.readFileSync(new URL('./a9_trees.test.mjs', import.meta.url), 'utf8');
      assert.match(a9Source, /import\s*\{\s*assertTreeContract\s*\}\s*from\s*'\.\/helpers\/nx36a_tree_contract\.mjs'/);
      assert.match(a9Source, /const cost = assertTreeContract\(\{ sites, records:sys\.recs, kitCosts, baseKitCosts:BASE_TRIS, historical, approvedChange \}\)/);
      // Wrap the SAME helper in the real A9 child. The sentinel is thrown only
      // after its original checker accepts real production sites/records/costs.
      const sentinel = 'NX36a original checker accepted production A9 input';
      const wrapped = `import { assertTreeContract as original } from ${JSON.stringify(helperURL.href + '?original')};\n` +
        `export function assertTreeContract(input) { original(input); throw new Error(${JSON.stringify(sentinel)}); }`;
      const loader = `export async function load(url, context, next) {\n` +
        `if (url === ${JSON.stringify(helperURL.href)}) return { format: 'module', shortCircuit: true, source: ${JSON.stringify(wrapped)} };\n` +
        `return next(url, context); }`;
      const preload = path.join(dir, 'witness.mjs');
      fs.writeFileSync(preload, `import { register } from 'node:module';\nregister(${JSON.stringify('data:text/javascript;base64,' + Buffer.from(loader).toString('base64'))}, import.meta.url);\n`);
      const child = runA9(path.join(dir, 'witness.json'), preload);
      assert.ifError(child.error);
      assert.equal(child.signal, null);
      assert.equal(child.status, 1, 'the real A9 test must fail when its checker throws');
      assert.match(child.stdout, /not ok \d+ - J5 corridor sites/);
      assert.ok(child.stdout.includes(sentinel), `${child.stdout}\n${child.stderr}`);
    });

    await t.test('fresh processes reproduce sites, record identities/attributes and indexed costs', () => {
      const secondFile = path.join(dir, 'second.json');
      assertChildPassed(runA9(secondFile));
      const second = JSON.parse(fs.readFileSync(secondFile, 'utf8'));
      assert.deepEqual(second, capture);
      t.diagnostic('two processes, each with two fresh module contexts; no queued trees or trunk grid inherited');
    });

    await t.test('reviewed replacement and multiset reordering pass without mutating inputs', () => {
      const before = JSON.stringify(input);
      assert.deepEqual(check({ sites: [...input.sites].reverse(), records: [...input.records].reverse() }), cost);
      assert.equal(JSON.stringify(input), before);
      for (const label of ['sites', 'records']) {
        const fields = label === 'sites' ? ['x', 'z', 'r'] : ['x', 'z', 'sp', 'kit'];
        const same = (a, b) => fields.every(field => a[field] === b[field]);
        assert.equal(input[label].filter(row => same(row, approvedChange[label].removed[0])).length, 0);
        assert.equal(input[label].filter(row => same(row, approvedChange[label].added[0])).length, 1);
      }
      assert.equal(approvedChange.provenance.sourceCommit, 'ade204bedaaea8790917a6f375a5a8a31c52f6b3');
      assert.equal(approvedChange.provenance.merge, '9f3b0e41c');
    });

    const protectedRoot = input.records[0];
    const protectedSite = input.sites.findIndex(p => p.x === protectedRoot.x && p.z === protectedRoot.z);
    assert.ok(protectedSite >= 0, 'mutation target is a captured, retained street root');
    const mutate = (label, edit, expected) => t.test(label, () => {
      const actual = structuredClone({ sites: input.sites, records: input.records, kitCosts: input.kitCosts });
      edit(actual);
      assert.throws(() => check(actual), expected);
    });
    await mutate('reject removal of a protected final root', a => { a.records.shift(); }, /record multiset differs: missing/);
    await mutate('reject removal of a protected site', a => { a.sites.splice(protectedSite, 1); }, /site multiset differs: missing/);
    await mutate('reject an unreviewed move with record count unchanged', a => { a.records[0].x += .25; }, /record multiset differs: missing.*unexpected/);
    await mutate('reject a second site move even next to the reviewed replacement', a => {
      const old = approvedChange.sites.added[0];
      a.sites.find(p => p.x === old.x && p.z === old.z).x += 1e-10;
    }, /site multiset differs: missing.*unexpected/);
    await mutate('reject unreviewed species and kit identity despite a valid species/kit mapping', a => {
      a.records[0].sp = input.kitCosts[0].sp;
      a.records[0].kit = 0;
    }, /record multiset differs: missing.*unexpected/);
    await mutate('reject a kit from the wrong species', a => { a.records[0].kit = 0; }, /species\/kit: record\[0\]/);
    await mutate('reject an unreviewed kit variant of the same species', a => {
      const record = a.records.find(r => r.kit === 0);
      record.kit = 1;
    }, /record multiset differs: missing.*unexpected/);
    await mutate('reject replacing a protected tree elsewhere while both counts stay fixed', a => {
      const removedSite = a.sites.splice(protectedSite, 1)[0];
      a.sites.push({ ...removedSite, x: removedSite.x + 301, z: removedSite.z + 137 });
      const removedRecord = a.records.shift();
      a.records.push({ ...removedRecord, x: removedRecord.x + 301, z: removedRecord.z + 137 });
      assert.equal(a.sites.length, input.sites.length);
      assert.equal(a.records.length, input.records.length);
    }, /site multiset differs: missing.*unexpected/);
    await mutate('reject a duplicate root even when record count is preserved', a => { a.records[1] = { ...a.records[0] }; }, /record multiset differs: missing.*unexpected/);
    await mutate('reject an appended duplicate root rather than collapse multiplicity', a => { a.records.push({ ...a.records[0] }); }, /record multiset differs: missing none; unexpected/);
    await mutate('reject site radius drift', a => { a.sites[0].r += .01; }, /site multiset differs: missing.*unexpected/);

    for (const [label, field, value] of [
      ['NaN site coordinate', 'x', NaN], ['infinite site coordinate', 'z', Infinity], ['infinite site radius', 'r', -Infinity],
    ]) await mutate(`reject ${label}`, a => { a.sites[0][field] = value; }, new RegExp(`site\\[0\\]\\.${field}: expected a finite number`));
    for (const [label, field, value] of [
      ['NaN root coordinate', 'x', NaN], ['infinite root coordinate', 'z', Infinity], ['NaN fullness', 'full', NaN],
      ['infinite shape attribute', 'sy', Infinity],
    ]) await mutate(`reject ${label}`, a => { a.records[0][field] = value; }, new RegExp(`record\\[0\\]\\.${field}: expected a finite number`));
    await mutate('reject nonfinite indexed kit cost', a => { a.kitCosts[0].triangles = Infinity; }, /cost: kit 0 indexed triangles/);

    await t.test('the original 1.05 cap admits its integer boundary and rejects boundary plus one', () => {
      const counts = input.kitCosts.map((_, kit) => input.records.filter(r => r.kit === kit).length);
      const singleton = counts.indexOf(1);
      assert.ok(singleton >= 0, 'use an actual kit retained exactly once to test the exact total boundary');
      const boundary = Math.floor(cost.counterfactual * 1.05), kitCosts = structuredClone(input.kitCosts);
      kitCosts[singleton].triangles += boundary - cost.triangles;
      assert.equal(check({ kitCosts }).triangles, boundary);
      kitCosts[singleton].triangles++;
      assert.throws(() => check({ kitCosts }), new RegExp(`cost: ${boundary + 1} indexed triangles exceed 1\\.05 \\* ${cost.counterfactual}`));
      t.diagnostic(`cost boundary=${boundary}; rejected=${boundary + 1}; live old-kit baseline comes from the same ${input.records.length} records`);
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
