await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, selectFiles} = await import('../../tools/build_pages.mjs');

const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const manifestFile = 'tools/pages_manifest.json';
const manifest = read(manifestFile);
// Exact block added by owner commit 3edab3624, merged in e389a58. This is
// independent evidence for the mutations, not a snapshot of candidate bytes.
const culturalInclude = [
  '    {',
  '      "glob": "content/lm/cvhkhu2_signs.json",',
  '      "why": "Viet Tiep cultural-arch sign copy, imported by js/lm/viettiep.js; original procedural landmark artwork."',
  '    },',
  '',
].join('\n');
assert.equal(manifest.split(culturalInclude).length, 2, 'one exact owner-approved include');

// Cache only immutable Git reads. Each original guard still reads the live
// filesystem, walks its real dispatch inventory and compares the real blobs.
const gitCache = new Map();
function gitRead(command, args, options) {
  assert.equal(command, 'git');
  assert.ok(['show', 'ls-tree'].includes(args[0]));
  const key = JSON.stringify([args, options.encoding ?? null]);
  if (!gitCache.has(key)) gitCache.set(key, execFileSync(command, args, options));
  return gitCache.get(key);
}

function guard(file, prefix) {
  const url = new URL(file, root), source = fs.readFileSync(url, 'utf8');
  const ast = parse(source), callbacks = [];
  walk(ast, node => {
    if (node.type === 'CallExpression' && node.callee.name === 'test'
      && node.arguments[0]?.value?.startsWith(prefix)) {
      callbacks.push(source.slice(node.arguments[1].start, node.arguments[1].end));
    }
  });
  assert.equal(callbacks.length, 1, 'replay the existing protected-file callback: ' + file);
  const names = new Set(['root', 'BASE', 'read', 'old', 'sha', 'OWN', 'git']);
  const setup = ast.body.filter(node => node.type === 'VariableDeclaration'
    && node.declarations.some(declaration => names.has(declaration.id.name)))
    .map(node => source.slice(node.start, node.end)).join('\n')
    .replaceAll('import.meta.url', JSON.stringify(url.href));
  const replay = Function('assert', 'fs', 'execFileSync', 'createHash',
    setup + '\nreturn (' + callbacks[0] + ')();');
  return (overrides = {}) => replay(assert, {
    ...fs,
    readFileSync(path, ...args) {
      const value = fs.readFileSync(path, ...args);
      const file = fileURLToPath(path).slice(fileURLToPath(root).length).replaceAll('\\', '/');
      if (!Object.hasOwn(overrides, file)) return value;
      return typeof value === 'string' ? overrides[file] : Buffer.from(overrides[file]);
    },
  }, gitRead, createHash);
}

test('CIFIX116 Pages ships both registered sign tables without accepting another landmark JSON', () => {
  const files = ['content/lm/cvhkhu2_signs.json', 'content/lm/thcsnq_signs.json'];
  const selected = selectFiles([...files, 'content/lm/unreviewed_signs.json'], compileRules(JSON.parse(manifest)));
  assert.deepEqual(selected.files, files);
  const palace = read('js/lm/viettiep.js');
  assert.match(palace, /import SIGNS from '\.\.\/\.\.\/content\/lm\/cvhkhu2_signs\.json'/);
  assert.match(palace, /contentTable\(SIGNS, 'content\/lm\/cvhkhu2_signs\.json'\)/);
});

for (const [slice, prefix] of [
  ['rgclean3b_slice', 'RGCLEAN3b protection pins'],
  ['rgclean3d_slice', 'RGCLEAN3d checker, authority'],
]) {
  const replay = guard('tests/pages/' + slice + '.test.mjs', prefix);

  test(`CIFIX116 ${slice} accepts exactly the reviewed cultural and school includes`, () => {
    replay();
  });

  test(`CIFIX116 ${slice} rejects missing, duplicate, broadened, changed or moved cultural includes and unrelated manifest bytes`, () => {
    replay();
    const mutations = {
      missing: manifest.replace(culturalInclude, ''),
      duplicate: manifest.replace(culturalInclude, culturalInclude + culturalInclude),
      unreviewed: manifest.replace('content/lm/cvhkhu2_signs.json', 'content/lm/unreviewed_signs.json'),
      wildcard: manifest.replace('content/lm/cvhkhu2_signs.json', 'content/lm/*_signs.json'),
      reason: manifest.replace('Viet Tiep cultural-arch sign copy,', 'Unreviewed sign copy,'),
      formatting: manifest.replace(culturalInclude, culturalInclude.replace('    {', '     {')),
      moved: manifest.replace(culturalInclude, '').replace('  "include": [\n', '  "include": [\n' + culturalInclude),
      outside: manifest.replace(culturalInclude, '') + culturalInclude,
      unrelated: manifest + '\n',
      policy: manifest.replace('"deny": [', '"deny": ["content/lm/**",'),
    };
    for (const [name, changed] of Object.entries(mutations)) {
      assert.notEqual(changed, manifest, name + ' changes the real input');
      assert.throws(() => replay({[manifestFile]: changed}), {code: 'ERR_ASSERTION'}, name);
    }
  });

  test(`CIFIX116 ${slice} retains checker, UiText, baseline and default-flag byte guards`, () => {
    replay();
    for (const file of [
      'tools/build_pages.mjs', 'tools/source_text_context.mjs', 'js/shared/ui_text.js',
      'tools/pages_sign_baseline.json', 'js/nq/flag.js', 'js/schools/flag.js', 'js/v2/flag.js',
    ]) {
      assert.throws(() => replay({[file]: read(file) + '\n'}), {code: 'ERR_ASSERTION'}, file);
    }
    // Owner 16/11 release 2 enables NQ sync; owner 19/11/2026 (FB-NQID) enables identity (was off by orchestrator 17/11 R6).
    for (const [file, declaration, replacement] of [
      ['js/nq/flag.js', 'NQ_DEFAULT = true', 'NQ_DEFAULT = false'],
      ['js/schools/flag.js', 'SCHOOLS_DEFAULT = true', 'SCHOOLS_DEFAULT = false'],
      ['js/nq/flag.js', 'NQ_SYNC_DEFAULT = true', 'NQ_SYNC_DEFAULT = false'],
      ['js/nq/flag.js', 'NQ_ID_SYNC_DEFAULT = true', 'NQ_ID_SYNC_DEFAULT = false'],
      ['js/v2/flag.js', 'V2_DEFAULT = false', 'V2_DEFAULT = true'],
    ]) {
      const changed = read(file).replace(declaration, replacement);
      assert.notEqual(changed, read(file));
      assert.throws(() => replay({[file]: changed}), {code: 'ERR_ASSERTION'}, declaration);
    }
  });
}
