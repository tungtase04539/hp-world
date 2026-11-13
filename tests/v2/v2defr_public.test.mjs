await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: path } = await import('node:path');
const { fileURLToPath } = await import('node:url');
const { compileRules, selectFiles } = await import('../../tools/build_pages.mjs');

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const publicManifest = json('tools/pages_manifest.json');
const overlay = json('tools/v2/i1_internal_manifest.json');
const closurePath = file => /^(?:content\/v2\/|assets\/v2\/|css\/v2\/)/.test(file) ||
  file === 'content/gfx/street_kit.json' || /^lib\/.*\.wasm$/.test(file);

// The NX46 source-export walk, without Git or a child process.
function trackedFiles(dir = '') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true })
    .filter(entry => !['.git', 'node_modules'].includes(entry.name))
    .flatMap(entry => {
      const file = path.posix.join(dir, entry.name);
      return entry.isDirectory() ? trackedFiles(file) : entry.isFile() ? [file] : [];
    });
}

test('V2DEFR public manifest selects the complete authored v2 runtime closure', () => {
  const files = trackedFiles();
  const overlayRules = compileRules({ ...publicManifest, include: overlay.include });
  const closure = new Set([...overlay.required,
    ...selectFiles(files, overlayRules).files.filter(closurePath)]);
  const result = selectFiles(files, compileRules(publicManifest));
  const selected = new Set(result.files);
  const refused = new Set(result.refused.map(row => row.path));
  const missing = [...closure].filter(file => !selected.has(file) || refused.has(file));
  assert.equal(missing.length, 0,
    `V2DEFR public closure missing ${missing.length}: ${missing.slice(0, 12).join(', ')}`);
});

test('V2DEFR public v2 rows retain authored provenance', () => {
  for (const row of publicManifest.include.filter(row => closurePath(row.glob))) {
    assert.equal(typeof row.why, 'string', row.glob);
    assert.ok(row.why.trim(), row.glob);
    assert.doesNotMatch(row.why, /internal/i, row.glob);
  }
});

test('V2DEFR server image ships the import-free shared flag resolver', () => {
  assert.match(read('server/Dockerfile'), /^COPY js\/v2\/flag\.js \/app\/js\/v2\/flag\.js$/m);
  assert.match(read('server/Dockerfile.dockerignore'), /^!js\/v2\/flag\.js$/m);
  assert.doesNotMatch(read('js/v2/flag.js'), /^\s*import\b|\bimport\s*\(/m);
});
