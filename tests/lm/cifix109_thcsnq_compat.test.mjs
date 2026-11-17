await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {default: path} = await import('node:path');
const {createHash} = await import('node:crypto');
const {createRequire} = await import('node:module');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const worker = await import('../../js/lm/idle_build.js');
const {LM_MODULES} = await import('../../js/lm/registry.js');
const {releaseText} = await import('../../tools/build_pages.mjs');
const {beforeCvhFlagRegistry} = await import('../cvhflag1_oracles.mjs');

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const {buildSync} = createRequire(new URL('../../tools/qa/package.json', import.meta.url))('esbuild');
function oracle(file, title) {
  const source = read(file), nodes = [];
  walk(parse(source), node => nodes.push(node));
  const callbacks = nodes.filter(node => node.type === 'CallExpression' && node.callee.name === 'test' &&
    node.arguments[0]?.value === title);
  assert.equal(callbacks.length, 1, title);
  return {nodes, callback: callbacks[0].arguments[1], text: node => source.slice(node.start, node.end)};
}

test('CIFIX109 real M2L5 source guards accept the approved school budget and reject protected-source drift', () => {
  const {nodes, callback, text} = oracle('tests/lm/m2l5_ben_nghieng.test.mjs',
    'flags off stays at frozen BASE and no production file imports the new landmark');
  const pins = nodes.find(node => node.type === 'VariableDeclarator' && node.id.name === 'BASE_CODE_SHA');
  const expected = Function('return ' + text(pins.init))();
  assert.deepEqual(Object.keys(expected).sort(), ['js/lm/index.js', 'js/lm/registry.js']);
  const guards = callback.body.body.filter(node => node.type === 'ForOfStatement' &&
    text(node).includes('Object.entries(BASE_CODE_SHA)'));
  assert.equal(guards.length, 1, 'execute the original whole-file hash assertion');
  const guard = Function('assert', 'BASE_CODE_SHA', 'createHash', 'read', 'beforeCvhFlagRegistry', text(guards[0]));
  const check = input => guard(assert, expected, createHash, input, beforeCvhFlagRegistry);
  check(read);
  const registry = read('js/lm/registry.js');
  const mutations = [
    registry.replace('thcsnq: { 3: 2048, 1: 768, calls: 6 }', 'thcsnq: { 3: 114, 1: 114, calls: 5 }'),
    registry.replace('thcsnq: { 3: 2048, 1: 768, calls: 6 }', 'thcsnq: { 3: 2049, 1: 768, calls: 6 }'),
    registry.replace('340000', '340001'),
    registry.replace("'thcsnq', 'thcstp'", "'thcstp'"),
  ];
  for (const changed of mutations) {
    assert.notEqual(changed, registry, 'mutation reaches the protected source');
    assert.throws(() => check(file => file === 'js/lm/registry.js' ? changed : read(file)), {code: 'ERR_ASSERTION'});
  }
  for (const file of Object.keys(expected)) {
    assert.throws(() => check(input => read(input) + (input === file ? '\n// unapproved drift' : '')),
      {code: 'ERR_ASSERTION'}, file);
  }
});

test('CIFIX109 real REL1 closure compares JSON and UiText edges and replacement offsets in source and release ESM', () => {
  const {callback, text} = oracle('tests/rel1_worker_imports.test.mjs',
    'REL1 static worker imports match esbuild on every source and release closure file');
  const compare = Function('assert', 'worker', 'LM_MODULES', 'buildSync', 'root', 'fs', 'path', 'releaseText', 'console',
    'return (' + text(callback) + ')();');
  const run = (scanner = worker, transform = releaseText) => {
    let inputs;
    compare(assert, scanner, LM_MODULES, options => {
      const result = buildSync(options); inputs = Object.keys(result.metafile.inputs); return result;
    }, root, fs, path, transform, {log() {}});
    assert.ok(inputs.includes('js/lm/thcsnq_materials.js'));
    assert.ok(inputs.includes('content/lm/thcsnq_signs.json'));
    assert.ok(inputs.includes('js/shared/ui_text.js'));
  };
  run();
  for (const specifier of ['../../content/lm/thcsnq_signs.json', '../shared/ui_text.js']) {
    assert.throws(() => run({...worker, workerImportSpecifiers: source =>
      worker.workerImportSpecifiers(source).filter(row => row.spec !== specifier)}), {code: 'ERR_ASSERTION'});
  }
  assert.throws(() => run({...worker, workerImportSpecifiers: source =>
    worker.workerImportSpecifiers(source).map(row => ({...row, start: row.start + 1}))}), {code: 'ERR_ASSERTION'});
  assert.throws(() => run(worker, (file, source) => {
    const result = releaseText(file, source);
    return file === 'js/lm/thcsnq_materials.js' ? {...result, out: result.out.replace('thcsnq_signs.json', 'missing.json')} : result;
  }), {code: 'ERR_ASSERTION'});
});

test('CIFIX109 real generic-campus parity keeps twelve cases at each tier after the THCS caller is replaced', () => {
  const file = 'tests/pages/rgclean3h_slice.test.mjs';
  const {nodes, callback, text} = oracle(file,
    'RGCLEAN3hF T1/T3 x VI/EN real paint, buffers, geometry, cache and RNG match independent BASE');
  const value = name => {
    const node = nodes.find(node => node.type === 'VariableDeclarator' && node.id.name === name);
    return node ? Function('return ' + text(node.init))() : '';
  };
  const reconstruct = nodes.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'legacySchoolSource');
  const legacySchoolSource = Function('assert', 'createHash', 'REGISTERED_IMPORTS', 'REGISTERED_CALL', 'LEGACY_CALL',
    text(reconstruct) + '; return legacySchoolSource;')(
    assert, createHash, value('REGISTERED_IMPORTS'), value('REGISTERED_CALL'), value('LEGACY_CALL'));
  const captureProgram = value('CAPTURE_PROGRAM'), caller = value('LEGACY_THCSNQ_SOURCE');
  const capture = (executable, args, options) => {
    const result = spawnSync(executable, args, options);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const compare = Function('assert', 'execFileSync', 'process', 'CAPTURE_PROGRAM', 'fileURLToPath', 'root',
    'legacySchoolSource', 'read', 'FILE', 'LEGACY_THCSNQ_SOURCE',
    'return (' + text(callback).replaceAll('import.meta.url', JSON.stringify(new URL('../../' + file, import.meta.url).href)) + ')();');
  const run = fixture => compare(assert, capture, process, captureProgram, fileURLToPath, new URL('../../', import.meta.url),
    legacySchoolSource, read, 'js/lm/school_kit.js', fixture);
  run(caller);
  assert.equal(createHash('sha256').update(caller).digest('hex'),
    'e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a', 'original complete dispatch caller');
  assert.throws(() => run(caller.replace('depth: 8', 'depth: 9')), {code: 'ERR_ASSERTION'}, 'fixture drift must fail');
});

test('CIFIX109 school module waits for all three vendored Vietnamese font subsets before exposing its synchronous painter',
  {timeout: 10000}, async () => {
    const file = 'js/lm/thcsnq_materials.js', fontURL = new URL('../../css/ui3/fonts.css', import.meta.url);
    const built = buildSync({entryPoints: [file], absWorkingDir: root, bundle: true, write: false,
      format: 'esm', logLevel: 'silent', define: {'import.meta.url': JSON.stringify(new URL('../../' + file, import.meta.url).href)}});
    const saved = [[globalThis, 'FontFace'], [globalThis, 'fetch'], [document, 'fonts']]
      .map(([object, key]) => [object, key, Object.getOwnPropertyDescriptor(object, key)]);
    const loads = [], added = [], started = Promise.withResolvers();
    let exposed = false;
    try {
      globalThis.FontFace = class {
        constructor(family, source, descriptors) { Object.assign(this, {family, source, descriptors}); }
        load() {
          return new Promise(resolve => {
            loads.push(() => resolve(this));
            if (loads.length === 3) started.resolve();
          });
        }
      };
      document.fonts = {add: face => added.push(face)};
      globalThis.fetch = async url => {
        assert.equal(url.href, fontURL.href, 'same-origin vendored declarations only');
        return {ok: true, text: async () => fs.readFileSync(fontURL, 'utf8')};
      };
      const pending = import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'))
        .then(module => { exposed = true; return module; });
      await Promise.race([started.promise, pending.then(() => assert.fail('painter exposed before font loading starts'))]);
      await new Promise(setImmediate);
      assert.equal(exposed, false);
      loads[0](); loads[1]();
      await new Promise(setImmediate);
      assert.equal(exposed, false, 'two subsets are insufficient');
      loads[2]();
      const module = await pending;
      assert.equal(typeof module.schoolMaterials, 'function');
      assert.equal(added.length, 3);
      assert.equal(new Set(added.map(face => face.source)).size, 3);
      for (const face of added) {
        assert.equal(face.family, 'Be Vietnam Pro');
        assert.equal(face.descriptors.weight, '700');
        assert.ok(face.descriptors.unicodeRange);
      }
    } finally {
      for (const release of loads) release();
      for (const [object, key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(object, key, descriptor);
        else delete object[key];
      }
    }
  });
