await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { gitHas } = await import('./helpers/env_gate.mjs');
const { parse, walk } = await import('../tools/gfx/patch_audit.mjs');
const { compileRules, releaseText, checkContent } = await import('../tools/build_pages.mjs');

const BASE = 'bd85b535998e413a082c9355950ed7ecb3432d6c';
const paths = ['css/ui3/entry_v2.css', 'js/brand.js', 'js/entry.js', 'js/entry_v2.js', 'js/entry_v2_machine.js'];
const baseRead = file => {
  const spec = BASE + ':' + file;
  assert.ok(gitHas(spec), 'ENTRY1OR requires its immutable dispatch input: ' + spec);
  return execFileSync('git', ['show', spec], { encoding: 'utf8', timeout: 30000 });
};
const read = file => process.env.ENTRY1OR_COMPARE_BASE ? baseRead(file) : fs.readFileSync(file, 'utf8');
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const phrases = source => {
  const values = [];
  walk(parse(source), node => {
    if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value) && /\s/.test(node.value)) values.push(node.value);
  });
  return values.sort();
};

test('ENTRY1OR internal names are neutral; the external import and fixed SDK wire value stay at one boundary', () => {
  let imports = 0, wireValues = 0;
  for (const file of paths) {
    const source = read(file);
    if (file.endsWith('.css')) { assert.doesNotMatch(source, /google/i, file); continue; }
    walk(parse(source), (node, parent) => {
      if (node.type === 'Identifier' && /google/i.test(node.name)) {
        assert.equal(file, 'js/entry.js');
        assert.equal(parent.type, 'Property');
        assert.equal(parent.key, node);
        assert.equal(node.name, 'googleLink');
        assert.equal(parent.value.name, 'linkIdp');
        imports++;
      }
      if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value) && !/\s/.test(node.value)) {
        assert.equal(file, 'js/entry.js');
        assert.equal(parent.type, 'Property');
        assert.equal(parent.key.name, 'provider');
        assert.equal(node.value, 'google');
        wireValues++;
      }
    });
  }
  assert.equal(imports, 1);
  assert.equal(wireValues, 1);
});

test('ENTRY1OR keeps every complete visible provider phrase byte-identical to dispatch', () => {
  for (const file of paths.filter(f => f.endsWith('.js'))) assert.deepEqual(phrases(read(file)), phrases(baseRead(file)), file);
  assert.match(read('js/entry_flag.js'), /ENTRY_V2_DEFAULT = false/);
});

test('ENTRY1OR manifest changes only authentication keys and lists exact full phrases with measured bounds', () => {
  const before = JSON.parse(baseRead('tools/pages_manifest.json'));
  for (const key of Object.keys(before).filter(k => !['authenticationAllowed', '_authenticationAllowedDoc'].includes(k))) assert.deepEqual(manifest[key], before[key], key);
  assert.equal(new Set(manifest.authenticationAllowed.map(r => r.path)).size, manifest.authenticationAllowed.length);
  assert.ok(manifest._authenticationAllowedDoc.endsWith('Owner approved 2026-11-16: ENTRY_V2 Google sign-in/link phrases (exact, listed paths).'));
  for (const file of paths) {
    const source = read(file), shipped = releaseText(file, source).check;
    const expected = file.endsWith('.js') ? phrases(source) : [];
    if (file === 'js/entry.js') expected.push('googleLink');
    const tokens = manifest.authenticationAllowed.find(r => r.path === file)?.tokens || [];
    assert.deepEqual(tokens.map(t => t.text).sort(), [...new Set(expected)].sort(), file);
    for (const token of tokens) assert.equal(token.maxHits, shipped.split(token.text).length - 1, file + ': ' + token.text);
  }
});

test('ENTRY1OR real release guard accepts UI, rejects internal names, excess phrases and another path', () => {
  const rules = compileRules(manifest);
  for (const file of paths) {
    const source = read(file);
    assert.deepEqual(checkContent(file, releaseText(file, source).check, rules, source).errors, [], file);
  }
  const file = 'js/entry_v2.js', phrase = 'Đã có nhân vật? Đăng nhập bằng Google';
  const text = releaseText(file, read(file)).check;
  assert.match(checkContent(file, text + ';const internalName="entry-google";', rules).errors.join('\n'), /còn chữ/);
  assert.match(checkContent(file, text + ';void ' + JSON.stringify(phrase), rules).errors.join('\n'), /maxHits/);
  assert.match(checkContent('js/unapproved_entry.js', JSON.stringify(phrase), rules).errors.join('\n'), /còn chữ/);
});

test('ENTRY1OR production OAuth adapter preserves exact SDK parameters and error identity', async () => {
  const { signInIdp } = await import('../js/entry.js');
  const calls = [], result = { error: { code: 'fixture-oauth-error' } };
  const client = { auth: { signInWithOAuth: options => { calls.push(options); return Promise.resolve(result); } } };
  assert.equal(await signInIdp(client, 'http://127.0.0.1/callback'), result);
  assert.deepEqual(calls, [{ provider: 'google', options: { redirectTo: 'http://127.0.0.1/callback' } }]);
});
