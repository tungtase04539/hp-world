await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { createHash } = await import('node:crypto');
const { fileURLToPath } = await import('node:url');
const { dispatchRead: baseRead } = await import('./fixtures/entry1or/dispatch_input.mjs');
const { parse, walk } = await import('../tools/gfx/patch_audit.mjs');
const { compileRules, releaseText, checkContent } = await import('../tools/build_pages.mjs');
const { entryError } = await import('../js/ui3/outgame.js');
const { beforeYEAR1 } = await import('./year1_oracle.mjs');

const paths = ['css/ui3/entry_v2.css', 'js/brand.js', 'js/entry.js', 'js/entry_v2.js', 'js/entry_v2_machine.js'];
const read = file => process.env.ENTRY1OR_COMPARE_BASE ? baseRead(file) : fs.readFileSync(file, 'utf8');
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const phrases = source => {
  const values = [];
  walk(parse(source), (node, parent) => {
    if (parent?.type === 'NewExpression' && parent.callee?.name === 'Error') return;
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
      if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value)) {
        assert.ok(!(parent?.type === 'NewExpression' && parent.callee?.name === 'Error'), 'internal error reason: ' + file);
      }
    });
  }
  assert.equal(imports, 1);
  assert.equal(wireValues, 1);
});

test('ENTRY1OR keeps every complete visible provider phrase byte-identical to dispatch', () => {
  for (const file of paths.filter(f => f.endsWith('.js'))) assert.deepEqual(phrases(read(file)), phrases(baseRead(file)), file);
  // ENTRYFIX1FU Task 1: phone name errors must occupy 2–3 unclipped lines.
  const expectedCss = baseRead('css/ui3/entry_v2.css').replaceAll('entry-google', 'entry-idp')
    .replace(' #entryV2 .entry-form{gap:12px}', ' #entryV2 .entry-form{gap:12px}\n #entryV2 #entryV2NameError{max-inline-size:28ch;margin-top:4px}\n #entryV2 .entry-play{height:auto;min-height:56px;padding-block:8px;font-size:20px;line-height:24px}');
  const phoneCss = expectedCss.replace(' #entryV2 .entry-play{height:auto;min-height:56px;padding-block:8px;font-size:20px;line-height:24px}',
    ' #entryV2 .entry-play{height:auto;min-height:56px;padding-block:8px;font-size:20px;line-height:24px}\n /* Unlabelled captcha fallback text has no state; embedded challenges keep their own typography. */\n #entryV2 .u3-captcha{font-size:0;line-height:0}\n #entryV2 .u3-captcha :is([role=status],[role=alert],[aria-label]){font:400 14px/20px var(--font-ui)}');
  // YEAR1 Task 1/3: permit only the exact appended guidance/layout block.
  assert.equal(beforeYEAR1(read('css/ui3/entry_v2.css'), 'css/ui3/entry_v2.css'), phoneCss);
  assert.match(read('js/entry_flag.js'), /ENTRY_V2_DEFAULT = false/);
  for (const lang of ['vi', 'en']) assert.equal(entryError(new Error('idp_unavailable'), lang), entryError(new Error('Google chưa sẵn sàng / Google unavailable'), lang));
});

test('ENTRY1OR authentication policy lists exact full phrases with measured bounds', function entryAuthenticationPolicy() {
  const before = JSON.parse(baseRead('tools/pages_manifest.json'));
  // Only authentication belongs to ENTRY1OR; later content includes have their own guards.
  // DACAU2COR §5 / DACAU2C Task 3: permit exactly the required cosmetic-copy include.
  const shuttleCopy = row => row.glob === 'content/shuttle/copy_c.json';
  assert.deepEqual(manifest.include.filter(shuttleCopy), [{glob:'content/shuttle/copy_c.json',why:'DACAU2C: bilingual cosmetic bag and market suggestion copy registered by shuttle-bag.'}]);
  const unownedAuth = m => m.authenticationAllowed.filter(r => !paths.includes(r.path));
  assert.deepEqual(unownedAuth(manifest), unownedAuth(before), 'pre-existing authentication allowances');
  assert.equal(manifest._authenticationAllowedDoc, before._authenticationAllowedDoc + ' Owner approved 2026-11-16: ENTRY_V2 Google sign-in/link phrases (exact, listed paths).');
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

test('ENTRY1OR existing byte oracles reject an auth token, bound, doc or unrelated policy mutation', () => {
  const repo = new URL('../', import.meta.url);
  const original = read('tools/pages_manifest.json');
  const mutations = [
    original.replace('Đã có nhân vật? Đăng nhập bằng Google', 'entry-google'),
    original.replace('"maxHits": 2', '"maxHits": 3'),
    original.replace('ENTRY_V2 Google sign-in/link phrases (exact, listed paths).', 'unreviewed auth policy'),
    original.replace('"deny": [', '"deny": ["js/**",'),
  ];
  for (const [file, prefix] of [
    ['tests/pages/rgclean3b_slice.test.mjs', 'RGCLEAN3b protection pins'],
    ['tests/pages/rgclean3d_slice.test.mjs', 'RGCLEAN3d checker, authority'],
  ]) {
    const url = new URL(file, repo), source = read(file), ast = parse(source), callbacks = [];
    walk(ast, node => {
      if (node.type === 'CallExpression' && node.callee.name === 'test' && node.arguments[0]?.value?.startsWith(prefix)) callbacks.push(source.slice(node.arguments[1].start, node.arguments[1].end));
    });
    assert.equal(callbacks.length, 1);
    const bindings = new Set(['root', 'BASE', 'read', 'old', 'sha', 'OWN', 'git']);
    const setup = ast.body.filter(node => node.type === 'VariableDeclaration' && node.declarations.some(d => bindings.has(d.id.name)))
      .map(node => source.slice(node.start, node.end)).join('\n').replaceAll('import.meta.url', JSON.stringify(url.href));
    const replay = Function('assert', 'fs', 'execFileSync', 'createHash', setup + '\nreturn (' + callbacks[0] + ')();');
    const run = manifestSource => replay(assert, { ...fs, readFileSync(path, ...args) {
      return fileURLToPath(path) === fileURLToPath(new URL('tools/pages_manifest.json', repo)) ? (args[0] === 'utf8' ? manifestSource : Buffer.from(manifestSource)) : fs.readFileSync(path, ...args);
    } }, execFileSync, createHash);
    run(original);
    for (const mutation of mutations) { assert.notEqual(mutation, original); assert.throws(() => run(mutation), { code: 'ERR_ASSERTION' }, file); }
  }
});
