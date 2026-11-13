await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {default: os} = await import('node:os');
const {default: path} = await import('node:path');
const {runTest, originals} = await import('./fixtures/nx83/nx83_lifetime.mjs');

function evidence(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cifix70-inventory-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
}

test('CIFIX70 NX83 accepts the complete current REL2 consumer inventory', async t => {
  const file = 'tests/pages/rel2_release_blockers.test.mjs';
  const row = await runTest(file, originals[file], {evidence: evidence(t), observe: false});
  assert.equal(row.code, 0, 'the complete original consumer must pass');
  assert.equal(row.ok, true, JSON.stringify({
    issues: row.issues, expected: originals[file], observed: row.inventory,
  }, null, 2));
});

test('CIFIX70 NX83 retains exact name, count and skip checks', async t => {
  const root = evidence(t), file = path.join(root, 'consumer.mjs');
  const expected = [{name: 'CIFIX70 inventory control', skip: null}];
  fs.writeFileSync(file, "import test from 'node:test';\ntest('CIFIX70 inventory control', () => {});\n");
  const run = (names, name) => runTest(file, names, {
    evidence: path.join(root, name), observe: false,
  });
  assert.equal((await run(expected, 'complete')).ok, true);
  const mutations = {
    missing: [],
    extra: [...expected, {name: 'CIFIX70 absent control', skip: null}],
    renamed: [{name: 'CIFIX70 renamed control', skip: null}],
    skipped: [{...expected[0], skip: 'CIFIX70 unexpected skip'}],
  };
  for (const [name, names] of Object.entries(mutations)) {
    const row = await run(names, name);
    assert.equal(row.code, 0, 'negative inventory control must finish successfully');
    assert.equal(row.ok, false, name + ' inventory must be refused');
    assert.ok(row.issues.includes('named-test/skip inventory mismatch'), name);
    assert.equal(row.abortReason, undefined, name + ' must fail without timing out');
    assert.deepEqual(row.leaks, [], name + ' must leave no owned processes');
  }
});
