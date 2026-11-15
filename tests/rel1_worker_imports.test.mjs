import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import * as worker from '../js/lm/idle_build.js';
import { LM_MODULES } from '../js/lm/registry.js';
import { releaseText } from '../tools/build_pages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { buildSync } = createRequire(new URL('../tools/qa/package.json', import.meta.url))('esbuild');

test('REL1 static worker imports match esbuild on every source and release closure file', () => {
  assert.equal(typeof worker.workerImportSpecifiers, 'function');
  const entries = ['js/lm/index.js', 'js/lm/kit.js', 'js/terrain.js', 'js/roadnet.js',
    ...Object.values(LM_MODULES).filter(Boolean).map(file => 'js/lm/' + file)];
  // The shipped closure is ESM, including THCSNQ2's font-loading top-level await.
  const meta = buildSync({ absWorkingDir: root, entryPoints: entries, bundle: true, metafile: true,
    format: 'esm', write: false, outdir: 'unused-rel1-output', external: ['three', 'three/addons/*'], logLevel: 'silent' }).metafile;
  for (const [file, info] of Object.entries(meta.inputs)) {
    // esbuild 0.28 represents index.js's import('./' + file) as an external
    // synthetic glob edge. It has no source specifier; pin it independently.
    const synthetic = info.imports.filter(edge => edge.external && !edge.original && edge.path.includes('*'));
    assert.deepEqual(synthetic, file === 'js/lm/index.js' ? [{ path: './**/*', kind: 'import-statement', external: true }] : []);
    const expected = info.imports.filter(edge => edge.kind === 'import-statement' && !synthetic.includes(edge)).map(edge => edge.original ?? edge.path).sort();
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [kind, text] of [['source', source], ['release', releaseText(file, source).out]]) {
      const matches = worker.workerImportSpecifiers(text);
      assert.deepEqual(matches.map(match => match.spec).sort(), expected, `${file} (${kind})`);
      for (const match of matches) assert.equal(text.slice(match.start, match.end), match.spec, `${file}: replacement offsets`);
    }
  }
  console.log(`REL1 worker closure: ${Object.keys(meta.inputs).length} files, source + minified`);
});

test('REL1 worker scanner accepts compact static forms and skips dynamic import and import.meta', () => {
  const source = `import d from"a";import*as n from'b';import{x as y}from"c";import"d";export{x}from"e";export*from"f";export*as g from"g";import('dynamic');import.meta.url;`;
  assert.deepEqual(worker.workerImportSpecifiers(source).map(match => match.spec), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
});

test('REL1 worker scanner ignores import-like strings, templates, comments and regex literals', () => {
  const source = 'const a = "import x from \'string\'"; const b = \'export*from"string"\';\n'
    + 'const c = `import"template" ${`export*from"nested"`} import("dynamic")`;\n'
    + '// import"line"\n/* export*from"block" */\n'
    + 'const re = /import"regex";export.*from"regex"/;\n'
    + 'const arrow = () => /import"arrow"/; if (true) /import"control"/.test("x");\n'
    + 'const obj = {import(){return "x";}, export: "value"}; obj.import(); import("./dynamic.js"); import.meta.url;';
  assert.deepEqual(worker.workerImportSpecifiers(source), []);
  assert.deepEqual(worker.workerImportSpecifiers('const t = `fake ${/`/.test("x")} import"tail"`; import"actual";').map(match => match.spec), ['actual']);
});

test('REL1 released font CSS preserves all three Be Vietnam Pro 700 subsets', () => {
  const source = fs.readFileSync(path.join(root, 'css/ui3/fonts.css'), 'utf8'), url = 'http://127.0.0.1:18260/css/ui3/fonts.css';
  const faces = worker.landmarkFontFaces(source, url);
  assert.equal(faces.length, 3);
  assert.deepEqual(worker.landmarkFontFaces(releaseText('css/ui3/fonts.css', source).out, url), faces);
});

test('REL1 worker moduleURL rewrites transitive Three.js addon imports', async () => {
  const scheduler = fs.readFileSync(path.join(root, 'js/lm/idle_build.js'), 'utf8');
  // Exercise the actual worker closure with local files and captured Blob URLs.
  const body = scheduler.slice(scheduler.indexOf('  const moduleURL=async url=>{'), scheduler.indexOf('  async function initialize('))
    .replaceAll('import.meta.url', 'idleURL');
  const origin = 'http://127.0.0.1:18260/', idleURL = origin + 'js/lm/idle_build.js';
  for (const released of [false, true]) {
    const blobs = new Map(), visited = new Set();
    class WorkerURL extends URL {
      static createObjectURL(blob) { const id = 'blob:rel1/' + blobs.size; blobs.set(id, blob.text()); return id; }
    }
    const fetchSource = async url => {
      const file = new URL(url).pathname.slice(1), source = fs.readFileSync(path.join(root, file), 'utf8');
      return released ? releaseText(file, source).out : source;
    };
    const moduleURL = runInNewContext(body + '\nmoduleURL', {
      idleURL, base: new URL('../', idleURL), urls: new Map(), state: { tier: 3 },
      URL: WorkerURL, Blob, fetchSource, workerImportSpecifiers: worker.workerImportSpecifiers,
    });
    const visit = async url => {
      if (visited.has(url)) return;
      visited.add(url);
      const source = await (blobs.get(url) ?? fetchSource(url));
      for (const { spec } of worker.workerImportSpecifiers(source)) {
        // HTTP modules have a base URL, so native relative imports such as
        // three.module.js -> ./three.core.js resolve without worker rewriting.
        // Blob modules have no hierarchical base and must still contain only
        // absolute HTTP or captured Blob imports. Bare imports never resolve.
        const relative = /^(?:\.\.?\/|\/)/.test(spec);
        const httpParent = url.startsWith(origin);
        assert.ok(spec.startsWith(origin) || blobs.has(spec) || (httpParent && relative),
          `${released ? 'release' : 'source'} ${url}: unresolved ${spec}`);
        const resolved = relative ? new URL(spec, url).href : spec;
        assert.ok(resolved.startsWith(origin) || blobs.has(resolved), `${url}: foreign import ${resolved}`);
        await visit(resolved);
      }
    };
    // The banner painter imports BufferGeometryUtils, whose own bare 'three'
    // must be rewritten too; workers have no document import map.
    await visit(await moduleURL(origin + 'js/opera_banners.js'));
    assert.ok(visited.has(origin + 'lib/three.module.js'));
    assert.ok(visited.has(origin + 'lib/three.core.js'), 'HTTP-relative split core is traversed');
    assert.ok(blobs.size >= 2, 'The addon must also become a rewritten Blob');
  }
});
