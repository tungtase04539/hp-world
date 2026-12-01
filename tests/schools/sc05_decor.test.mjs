await import('../net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {spawnSync} = await import('node:child_process');
const THREE = await import('three');
const {contentTable} = await import('../../js/shared/ui_text.js');
const {parseCeremonyTable, ceremonyStateAt} = await import('../../js/nq/shared/ceremony.js');
const root = new URL('../../', import.meta.url);
const table = parseCeremonyTable(JSON.parse(fs.readFileSync(new URL('content/nq/ceremony.json', root))));
const vn = s => {
  const [year, month, day, hour, minute, second = 0, ms = 0] = s.split(/\D/).map(Number);
  return Date.UTC(year, month - 1, day, hour, minute, second, ms) - 7 * 3600000;
};
const source = file => {
  const url = new URL(file, root);
  assert.ok(fs.existsSync(url), file + ' must exist');
  return fs.readFileSync(url, 'utf8');
};
async function ownModule(file, stub) {
  const url = new URL(file, root);
  try {return await import(url.href);} catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return stub;
    throw error;
  }
}
const windowApi = await ownModule('js/schools/window.js', {schoolDecorOn: () => false});
const {schoolDecorOn} = windowApi;
async function factories() {
  const decor = await ownModule('js/schools/decor.js', {});
  const flags = await ownModule('js/schools/flags.js', {});
  assert.equal(typeof decor.createDecorLayer, 'function', 'decor factory must exist');
  assert.equal(typeof flags.createFlagLayer, 'function', 'flag factory must exist');
  return {...decor, ...flags};
}
const decorTable = () => contentTable(JSON.parse(source('content/schools/decor.json')), 'content/schools/decor.json');
function canvasRecorder() {
  const canvases = [], texts = [], paths = [];
  function createCanvas(width, height) {
    const target = {font: '', fillText: (...args) => texts.push(args),
      measureText: s => ({width: s.length * (Number.parseFloat(target.font.replace(/^700\s+/, '')) || 64) * .6}),
      moveTo: (...p) => paths.push(['M', ...p]), lineTo: (...p) => paths.push(['L', ...p])};
    const context = new Proxy(target, {get: (o, k) => k in o ? o[k] : () => {}});
    const canvas = {width, height, getContext: () => context};
    canvases.push(canvas); return canvas;
  }
  return {createCanvas, canvases, texts, paths};
}
function fakeDocument() {
  const listeners = new Set();
  return {listeners, addEventListener: (type, fn) => {assert.equal(type, 'visibilitychange'); listeners.add(fn);},
    removeEventListener: (type, fn) => {assert.equal(type, 'visibilitychange'); listeners.delete(fn);},
    show: () => {for (const fn of listeners) fn();}};
}
function fakeFonts(faces = []) {
  const listeners = new Set(), loads = [];
  return {faces, listeners, loads, check: () => true, load: (...args) => {loads.push(args); return Promise.resolve([]);},
    [Symbol.iterator]: () => faces[Symbol.iterator](),
    addEventListener: (type, fn) => {assert.equal(type, 'loadingdone'); listeners.add(fn);},
    removeEventListener: (_type, fn) => listeners.delete(fn),
    emit: () => {for (const fn of listeners) fn();}};
}
const loadedFace = (overrides = {}) => ({family: '"Be Vietnam Pro"', weight: '700', status: 'loaded',
  unicodeRange: 'U+0100-024F, U+1EA0-1EF9', ...overrides});
const gates = n => Array.from({length: n}, (_, i) => ({id: 's' + i, x: i * 19, z: i * -13, th: i * .12, w: 4 + i % 4}));
const flags = n => gates(n).map(({w, ...row}) => row);
const draws = group => {const found = []; group.traverse(o => {if (o.isMesh && o.visible && o.count > 0) found.push(o);}); return found;};
const tris = mesh => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
const texBytes = group => {
  const textures = new Set(); group.traverse(o => {if (o.material?.map) textures.add(o.material.map);});
  return [...textures].reduce((n, t) => n + t.image.width * t.image.height * 4, 0);
};
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < .0001, `${actual} ~= ${expected}`);

test('SC05 red: decor follows the NQ06 window', () => {
  assert.equal(schoolDecorOn(vn('2026-11-13T00:00'), table), true, 'decor must be on at 13/11 00:00 VN');
});

test('SC05 G3: 2000 seeded instants and annual midnight boundaries', () => {
  let seed = 2011;
  const start = vn('2026-11-10T00:00'), span = vn('2026-11-25T00:00') - start;
  for (let i = 0; i < 2000; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const at = start + Math.floor(seed / 2 ** 32 * span);
    assert.equal(schoolDecorOn(at, table), ceremonyStateAt(at, table).decorOn);
  }
  for (const [at, on] of [['2026-11-12T23:59:59.999', false], ['2026-11-13T00:00', true],
    ['2026-11-21T23:59:59.999', true], ['2026-11-22T00:00', false],
    ['2027-11-13T00:00', true], ['2027-11-22T00:00', false]]) assert.equal(schoolDecorOn(vn(at), table), on, at);
});

test('SC05 window uses only the shared wall clock and has inert imports', () => {
  const text = source('js/schools/window.js');
  const imports = [...text.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.deepEqual(imports, ['../nq/shared/ceremony.js']);
  assert.doesNotMatch(text, /activityHour|daynight|gameHour|11-13|11-21/);
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    let accesses = 0;
    for (const key of ['window', 'location', 'document']) Object.defineProperty(globalThis, key, {configurable: true,
      get() {accesses++; throw Error(key);}});
    Date.now = () => {accesses++; throw Error('now');};
    await import(${JSON.stringify(new URL('js/schools/window.js', root).href)});
    console.log(JSON.stringify({accesses}));
  `], {cwd: root, encoding: 'utf8', timeout: 15000});
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.deepEqual(JSON.parse(child.stdout.trim()), {accesses: 0});
});

test('SC05 window throttles ticks, honors exact next edges, and cleans visibility listeners', () => {
  assert.equal(typeof windowApi.createDecorWindow, 'function');
  let now = vn('2026-11-12T23:59'), changes = [];
  const doc = fakeDocument(), window = windowApi.createDecorWindow({table, now: () => now, doc, onChange: b => changes.push(b)});
  assert.deepEqual(changes, [false]);
  for (let i = 0; i < 10000; i++) {now = vn('2026-11-12T23:59') + i * 5; window.tick();}
  assert.ok(window.stats().evaluations <= 2);
  now = vn('2026-11-13T00:00'); window.tick(); window.tick();
  assert.deepEqual(changes, [false, true]); assert.equal(window.on(), true);
  const count = window.stats().evaluations; doc.show(); assert.equal(window.stats().evaluations, count + 1);
  window.dispose(); window.dispose(); assert.equal(doc.listeners.size, 0);
  now = vn('2026-11-22T00:00'); window.tick(); window.evaluate();
  assert.deepEqual(changes, [false, true]);
});

test('SC05 override is flag gated, reports rejection, and evaluates subminute ceremony edges', () => {
  assert.equal(typeof windowApi.createDecorWindow, 'function');
  for (const flagOn of [false, true]) {
    const w = windowApi.createDecorWindow({table, now: () => vn('2026-10-01T00:00'), doc: fakeDocument(),
      search: '?nq2011date=2026-11-20T09:00', flagOn});
    assert.equal(w.on(), flagOn); w.dispose();
  }
  const rejected = windowApi.createDecorWindow({table, now: () => 0, flagOn: true, search: '?nq2011date=bad', doc: null});
  assert.deepEqual(rejected.rejected, [{param: 'nq2011date', reason: 'invalid'}]); rejected.dispose();
  let now = vn('2026-11-20T07:29:50');
  const w = windowApi.createDecorWindow({table, now: () => now, doc: null});
  const n = w.stats().evaluations; now += 9999; w.tick(); assert.equal(w.stats().evaluations, n);
  now++; w.tick(); assert.equal(w.stats().evaluations, n + 1); w.dispose();
});

test('SC05FU decor has readable front/plain back at two calls with tier caps and gate-local placement', async () => {
  const {createDecorLayer} = await factories();
  for (const tier of [0, 1, 2, 3]) {
    const cv = canvasRecorder(), layer = createDecorLayer({tier, table: decorTable(), createCanvas: cv.createCanvas, fontSet: null});
    for (const n of [1, 10, 60]) {
      const rows = gates(n); layer.setGates([...rows, rows[0], {id: 'thptnq'}]); layer.setOn(true);
      const objects = draws(layer.group); assert.equal(objects.length, 2);
      assert.equal(layer.stats().instances, n); assert.equal(layer.stats().calls, 2);
      assert.ok(objects.every(o => o.count === n));
      const banner = objects.find(o => o.name.endsWith('_banner')), bunting = objects.find(o => o.name.endsWith('_bunting'));
      assert.equal(banner.material.side, THREE.FrontSide, 'the text must not show mirrored from behind');
      assert.equal(tris(banner), 4, 'front and plain back share one geometry and material');
      assert.equal(banner.geometry.groups.length, 0, 'the back must not add a material draw');
      const surface = new THREE.Mesh(banner.geometry, banner.material);
      const image = banner.material.map.image;
      for (const [x, y] of [[-.2, -.1], [.2, .1]]) {
        const front = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)).intersectObject(surface)[0];
        const back = new THREE.Raycaster(new THREE.Vector3(x, y, -1), new THREE.Vector3(0, 0, 1)).intersectObject(surface)[0];
        assert.ok(front && back, 'both faces must cover the banner');
        near(front.uv.x, x + .5); near(front.uv.y, y + .5);
        assert.ok(front.face.normal.z > 0 && back.face.normal.z < 0, 'opposite winding must cull the text from behind');
        near(back.uv.x, .5 / image.width); near(back.uv.y, .5 / image.height);
      }
      assert.ok(tris(banner) <= 12); assert.ok(tris(bunting) <= [36, 60, 108, 108][tier]);
      assert.ok(objects.reduce((sum, mesh) => sum + tris(mesh), 0) <= 120);
      assert.equal(layer.stats().tris, objects.reduce((sum, mesh) => sum + tris(mesh) * mesh.count, 0));
      const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), q = new THREE.Quaternion();
      banner.getMatrixAt(0, matrix); matrix.decompose(position, q, scale);
      near(scale.x, rows[0].w + .6); near(scale.y, Math.min(1, Math.max(.6, (rows[0].w + .6) / 8))); near(position.x, rows[0].x);
      near(position.y, 3.2 + .5 + scale.y / 2); near(position.z, rows[0].z);
      const shader = {vertexShader: THREE.ShaderLib.lambert.vertexShader}; bunting.material.onBeforeCompile(shader);
      assert.match(shader.vertexShader, /instanceMatrix\[0\]\.xyz/);
      assert.match(shader.vertexShader, /aSide/);
      const points = bunting.geometry.attributes.position, sides = bunting.geometry.attributes.aSide;
      for (const at of [0, n - 1]) {
        bunting.getMatrixAt(at, matrix); matrix.decompose(position, q, scale);
        near(scale.x, rows[at].w);
        const local = Array.from({length: points.count}, (_, i) =>
          points.getX(i) / scale.x + sides.getX(i) * .5).map(x => x * scale.x);
        near(Math.min(...local), -rows[at].w / 2 - 8); near(Math.max(...local), rows[at].w / 2 + 8);
      }
      for (const mesh of objects) assert.ok([...mesh.instanceMatrix.array].every(Number.isFinite));
      layer.setOn(false); assert.equal(draws(layer.group).length, 0); assert.equal(layer.stats().calls, 0);
      assert.ok(layer.group.children.every(o => !o.visible && o.count === 0));
    }
    layer.dispose(); layer.dispose();
  }
});

test('SC05 toggles and resident updates reuse all render resources and paint', async () => {
  const {createDecorLayer, createFlagLayer} = await factories();
  const cv = canvasRecorder(), layer = createDecorLayer({tier: 3, table: decorTable(), createCanvas: cv.createCanvas, fontSet: null});
  const flag = createFlagLayer({tier: 3, table: decorTable(), createCanvas: cv.createCanvas});
  layer.setGates(gates(10)); flag.setInstances(flags(10));
  const identity = g => g.children.map(o => [o.uuid, o.geometry.uuid, o.material.uuid, o.material.map?.uuid]);
  const ids = identity(layer.group), flagIds = identity(flag.group), painted = cv.texts.length;
  const original = THREE.BufferGeometry.prototype.setAttribute; let attributes = 0;
  THREE.BufferGeometry.prototype.setAttribute = function(...args) {attributes++; return original.apply(this, args);};
  try {
    layer.setOn(false); layer.setOn(true); layer.setGates(gates(60)); flag.setInstances(flags(60));
    assert.equal(attributes, 0); assert.deepEqual(identity(layer.group), ids); assert.deepEqual(identity(flag.group), flagIds);
    assert.equal(cv.texts.length, painted);
  } finally {THREE.BufferGeometry.prototype.setAttribute = original; layer.dispose(); flag.dispose();}
});

test('SC05 canvas texture budgets include mipmaps at every tier', async () => {
  const {createDecorLayer, createFlagLayer} = await factories();
  for (const tier of [0, 1, 2, 3]) {
    const cv = canvasRecorder(), layer = createDecorLayer({tier, table: decorTable(), createCanvas: cv.createCanvas, fontSet: null});
    const flag = createFlagLayer({tier, table: decorTable(), createCanvas: cv.createCanvas});
    const bytes = texBytes(layer.group) + texBytes(flag.group);
    assert.ok(bytes <= (tier >= 2 ? .7 : .2) * 2 ** 20);
    assert.ok(bytes * 4 / 3 <= (tier >= 2 ? .75 : .2) * 2 ** 20);
    assert.equal(layer.stats().texBytes, texBytes(layer.group)); near(layer.stats().texBytesMip, texBytes(layer.group) * 4 / 3);
    const sizes = cv.canvases.map(c => [c.width, c.height]);
    assert.deepEqual(sizes.slice(0, 2), tier >= 2 ? [[1024, 128], [256, 32]] : [[512, 64], [128, 16]]);
    assert.ok(sizes.slice(2).every(([w, h]) => w <= 64 && h <= 64));
    layer.dispose(); flag.dispose();
  }
});

test('SC05 flags have one shared wind uniform and no per-school updater', async () => {
  const {createFlagLayer} = await factories();
  for (const tier of [0, 1, 2, 3]) {
    const updaters = [() => {}], cv = canvasRecorder();
    const layer = createFlagLayer({tier, table: decorTable(), createCanvas: cv.createCanvas, updaters});
    let uniform;
    for (const n of [1, 10, 60]) {
      layer.setInstances(flags(n)); const objects = draws(layer.group);
      assert.equal(objects.length, tier === 0 ? 1 : 2); assert.equal(layer.stats().instances, n);
      assert.ok(objects.reduce((sum, mesh) => sum + tris(mesh), 0) <= [24, 60, 180, 180][tier]);
      assert.equal(objects[0].geometry.parameters.radialSegments, [4, 5, 6, 8][tier]);
      if (tier) {
        const shader = {vertexShader: THREE.ShaderLib.lambert.vertexShader, uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.lambert.uniforms)};
        objects[1].material.onBeforeCompile(shader);
        assert.match(shader.vertexShader, /uTime/); assert.match(shader.vertexShader, /instanceMatrix/);
        if (uniform) assert.equal(shader.uniforms.uTime, uniform); uniform = shader.uniforms.uTime;
        layer.setTime(1.25); assert.equal(uniform.value, 1.25);
      }
    }
    assert.equal(updaters.length, 1); layer.setInstances([]); assert.equal(draws(layer.group).length, 0); layer.dispose();
  }
});

test('SC05 ready requires the loaded Vietnamese 700 face and repaints exactly once', async () => {
  const {createDecorLayer} = await factories(), cv = canvasRecorder();
  const fonts = fakeFonts([loadedFace({unicodeRange: 'U+0000-00FF'}), loadedFace({family: 'fallback'})]);
  let constructs = 0, ready = false; const original = globalThis.FontFace;
  globalThis.FontFace = function() {constructs++; throw Error('unexpected FontFace');};
  const layer = createDecorLayer({tier: 3, table: decorTable(), createCanvas: cv.createCanvas, fontSet: fonts});
  try {
    layer.ready.then(() => {ready = true;}); await Promise.resolve(); await Promise.resolve();
    assert.equal(ready, false); assert.equal(cv.texts.length, 1); assert.equal(fonts.loads.length, 1);
    fonts.faces.push(loadedFace({status: 'loading'})); fonts.emit(); await Promise.resolve(); assert.equal(ready, false);
    fonts.faces.push(loadedFace({weight: '400'})); fonts.emit(); await Promise.resolve(); assert.equal(ready, false);
    fonts.faces.push(loadedFace()); fonts.emit(); await layer.ready;
    assert.equal(cv.texts.length, 2); fonts.emit(); assert.equal(cv.texts.length, 2); assert.equal(constructs, 0);
    assert.equal(cv.texts[1][0], decorTable().banner.vi.normalize('NFC').toLocaleUpperCase('vi'));
    assert.ok(cv.texts[1][0].includes('\u1ec6')); assert.equal(fonts.listeners.size, 0);
  } finally {globalThis.FontFace = original; layer.dispose();}
  const lateFonts = fakeFonts(), late = createDecorLayer({tier: 0, table: decorTable(), createCanvas: cv.createCanvas, fontSet: lateFonts});
  const count = cv.texts.length; late.dispose(); lateFonts.faces.push(loadedFace()); lateFonts.emit();
  await Promise.resolve(); assert.equal(cv.texts.length, count); assert.equal(lateFonts.listeners.size, 0);
  const englishFonts = fakeFonts();
  const english = createDecorLayer({tier: 1, table: decorTable(), lang: 'en', createCanvas: cv.createCanvas, fontSet: englishFonts});
  try {
    assert.match(englishFonts.loads[0][1], /[\u1ea0-\u1ef9]/u, 'English font load must request the Vietnamese subset');
    assert.equal(cv.texts.at(-1)[0], decorTable().banner.en.normalize('NFC').toLocaleUpperCase('vi'));
    englishFonts.faces.push(loadedFace()); englishFonts.emit(); await english.ready;
  } finally {english.dispose();}
});

test('SC05 validates gate inputs atomically, grows buffers, and releases every resource once', async () => {
  const {createDecorLayer, createFlagLayer} = await factories(), cv = canvasRecorder();
  for (const [factory, update, rows] of [[createDecorLayer, 'setGates', gates], [createFlagLayer, 'setInstances', flags]]) {
    const layer = factory({tier: 2, table: decorTable(), capacity: 2, createCanvas: cv.createCanvas, fontSet: null});
    layer[update](rows(2));
    const before = layer.stats();
    for (const field of update === 'setGates' ? ['x', 'z', 'th', 'w', 'y', 'h'] : ['x', 'z', 'th', 'y', 'h']) {
      assert.throws(() => layer[update]([{...rows(1)[0], [field]: Infinity}]), TypeError);
      assert.deepEqual(layer.stats(), before);
    }
    const geometryIds = layer.group.children.map(o => [o.geometry.uuid, o.material.uuid]);
    layer[update](rows(5)); assert.equal(layer.stats().instances, 5);
    assert.ok(layer.group.children.every(o => o.instanceMatrix.count === 8));
    assert.deepEqual(layer.group.children.map(o => [o.geometry.uuid, o.material.uuid]), geometryIds);
    const resources = new Set();
    layer.group.traverse(o => {if(o.isMesh) {resources.add(o); resources.add(o.geometry); resources.add(o.material); if(o.material.map)resources.add(o.material.map);}});
    const disposed = new Map(); for (const resource of resources) resource.addEventListener('dispose', () => disposed.set(resource, (disposed.get(resource) ?? 0) + 1));
    layer.dispose(); layer.dispose();
    assert.ok([...resources].every(resource => disposed.get(resource) === 1));
  }
});

test('SC05FU publication policy, plain imports, names and supplied content stay within contract', async () => {
  const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
  const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
  const {brandHits} = await import('../../tools/ci_brand_grep.mjs');
  const {BRAND_WATCH} = await import('../../js/brands.js');
  const {RULES} = await import('../../js/gfx/subsys.js');
  const {compileRules, checkContent, releaseText, parseSignBaseline} = await import('../../tools/build_pages.mjs');
  const rules = compileRules(JSON.parse(source('tools/pages_manifest.json')));
  rules.signBaseline = parseSignBaseline(JSON.parse(source('tools/pages_sign_baseline.json')));
  for (const file of ['js/schools/window.js', 'js/schools/decor.js', 'js/schools/flags.js']) {
    const text = source(file); assert.deepEqual(scanJsLiterals(text, {file}), []);
    assert.deepEqual(checkContent(file, releaseText(file, text).check, rules, text).errors, [], file + ' publication policy');
    assert.doesNotMatch(text, /[À-ỹ]/u);
    assert.doesNotMatch(text, /<svg|<text|Math\.random|setInterval|\bfetch\b|Google|Street View|audit\//i);
    for (const token of BRAND_WATCH) assert.ok(!text.toUpperCase().includes(token.toUpperCase()), token);
    if (!file.endsWith('window.js')) assert.deepEqual([...text.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m => m[1]),
      file.endsWith('decor.js') ? ['three', '../shared/ui_text.js'] : ['three']);
  }
  assert.deepEqual(scanContentPairs(decorTable(), {file: 'content/schools/decor.json'}), []);
  assert.deepEqual(brandHits(decorTable().banner.vi), []);
  assert.deepEqual(brandHits(decorTable().banner.en), []);
  const {createDecorLayer, createFlagLayer} = await factories();
  for (const factory of [createDecorLayer, createFlagLayer]) {
    const layer = factory({tier: 3, table: decorTable(), createCanvas: canvasRecorder().createCanvas, fontSet: null});
    layer.group.traverse(o => {assert.match(o.name, /^lmp_school_/); assert.equal(RULES.find(([, re]) => re.test(o.name))?.[0], 'landmarks');}); layer.dispose();
  }
  const provided = JSON.parse(source('content/schools/decor.json'));
  for (const lang of ['vi', 'en']) provided.banner[lang] = provided.banner[lang].normalize('NFD') + ' 2026';
  const supplied = contentTable(provided, 'content/schools/decor.json');
  assert.ok(Object.isFrozen(supplied));
  const before = JSON.stringify(supplied);
  for (const lang of ['vi', 'en']) {
    const cv = canvasRecorder(), fonts = fakeFonts();
    const layer = createDecorLayer({tier: 0, table: supplied, lang, createCanvas: cv.createCanvas, fontSet: fonts});
    try {
      const expected = supplied.banner[lang].normalize('NFC').toLocaleUpperCase('vi');
      assert.deepEqual(cv.texts, [[expected, 256, 32]], 'the supplied table must drive exactly one initial draw');
      assert.equal(fonts.loads[0][1], supplied.banner.vi.normalize('NFC'));
      fonts.faces.push(loadedFace()); fonts.emit(); assert.equal(await layer.ready, true);
      assert.deepEqual(cv.texts, [[expected, 256, 32], [expected, 256, 32]]);
      fonts.emit(); assert.equal(cv.texts.length, 2);
    } finally {layer.dispose();}
  }
  assert.equal(JSON.stringify(supplied), before, 'the registered table is passed through unchanged');
  assert.throws(() => createDecorLayer({tier: 0, table: provided, createCanvas: canvasRecorder().createCanvas, fontSet: null}),
    /ui_text_unregistered/, 'raw JSON must be registered at the caller');
});

test('SC05 cost: 100000 steady ticks fit the 200 ms margin', () => {
  assert.equal(typeof windowApi.createDecorWindow, 'function');
  const instant = vn('2026-11-14T10:00');
  const w = windowApi.createDecorWindow({table, now: () => instant, doc: null});
  const start = performance.now(); for (let i = 0; i < 100000; i++) w.tick();
  const ms = performance.now() - start; assert.ok(ms < 200, `tick cost ${ms} ms`); assert.equal(w.stats().evaluations, 1); w.dispose();
});
