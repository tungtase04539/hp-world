await import('../net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const {dispatchRead} = await import('../fixtures/entry1or/dispatch_input.mjs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, releaseText, selectFiles} = await import('../../tools/build_pages.mjs');

const root = new URL('../../', import.meta.url);
const manifestFile = 'tools/pages_manifest.json';
const manifest = JSON.parse(fs.readFileSync(new URL(manifestFile, root), 'utf8'));
const source = fs.readFileSync(new URL('tests/entry1_release.test.mjs', root), 'utf8');
const ast = parse(source), callbacks = [];
walk(ast, node => {
  if (node.type === 'CallExpression' && node.callee.name === 'test'
    && node.arguments[0]?.value === 'ENTRY1OR manifest changes only authentication keys and lists exact full phrases with measured bounds') {
    callbacks.push(source.slice(node.arguments[1].start, node.arguments[1].end));
  }
});
assert.equal(callbacks.length, 1, 'replay the actual ENTRY1OR manifest oracle');
const names = new Set(['paths', 'read', 'manifest', 'phrases']);
const setup = ast.body.filter(node => node.type === 'VariableDeclaration'
  && node.declarations.some(declaration => names.has(declaration.id.name)))
  .map(node => source.slice(node.start, node.end)).join('\n');
const run = Function('assert', 'fs', 'baseRead', 'parse', 'walk', 'releaseText',
  setup + '\nreturn (' + callbacks[0] + ')();');
// Only immutable dispatch reads are cached; the oracle still parses each
// candidate manifest and reads the real production entry sources.
const cache = new Map();
const baseRead = file => {
  if (!cache.has(file)) cache.set(file, dispatchRead(file));
  return cache.get(file);
};
const replay = (candidate = manifest) => run(assert, {
  ...fs,
  readFileSync(file, ...args) {
    return file === manifestFile ? JSON.stringify(candidate) : fs.readFileSync(file, ...args);
  },
}, baseRead, parse, walk, releaseText);

test('CIFIX127 ENTRY1OR accepts the approved merged manifest and Pages still ships the sibling copy', () => {
  replay();
  const copy = ['content/shuttle/copy.json', 'content/shuttle/copy_c.json', 'content/match4v4/quick.json'];
  for (const file of copy) assert.ok(fs.existsSync(new URL(file, root)), file);
  const selected = selectFiles([...copy, 'content/unapproved_entry.json'], compileRules(manifest));
  assert.deepEqual(selected.files.slice().sort(), copy.slice().sort());
});

for (const glob of ['content/shuttle/copy.json', 'content/shuttle/copy_c.json', 'content/match4v4/*.json']) {
  test(`CIFIX127 ENTRY1OR rejects missing, duplicate, broadened, changed or moved ${glob}`, () => {
    replay();
    const index = manifest.include.findIndex(row => row.glob === glob);
    assert.ok(index > 0, 'the approved include has its established position');
    const changes = {
      missing: candidate => candidate.include.splice(index, 1),
      duplicate: candidate => candidate.include.splice(index, 0, structuredClone(candidate.include[index])),
      broadened: candidate => { candidate.include[index].glob = glob.replace(/[^/]+$/, '**'); },
      reason: candidate => { candidate.include[index].why += ' unreviewed'; },
      extraField: candidate => { candidate.include[index].unreviewed = true; },
      moved: candidate => candidate.include.unshift(...candidate.include.splice(index, 1)),
    };
    for (const [name, change] of Object.entries(changes)) {
      const candidate = structuredClone(manifest);
      change(candidate);
      assert.notDeepEqual(candidate, manifest, name + ' changes the actual input');
      assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'}, name);
    }
  });
}

test('CIFIX127 ENTRY1OR retains every other include and manifest policy assertion', () => {
  replay();
  for (const change of [
    candidate => candidate.include.push({glob: 'content/unapproved_entry.json', why: 'unreviewed'}),
    candidate => candidate.include.shift(),
    candidate => { candidate.include[0].why += ' unreviewed'; },
    candidate => candidate.include.reverse(),
    candidate => candidate.deny.push('js/**'),
  ]) {
    const candidate = structuredClone(manifest);
    change(candidate);
    assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'});
  }
});

test('CIFIX127 ENTRY1OR retains exact auth phrases, path uniqueness, approval and measured bounds', () => {
  replay();
  for (const change of [
    candidate => candidate.authenticationAllowed.push(structuredClone(candidate.authenticationAllowed[0])),
    candidate => { candidate._authenticationAllowedDoc += ' unreviewed'; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].text = 'entry-google'; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].maxHits++; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].maxHits--; },
  ]) {
    const candidate = structuredClone(manifest);
    change(candidate);
    assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'});
  }
});
