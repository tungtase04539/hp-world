await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFile } = await import('node:fs/promises');
const THREE = await import('three');
const { BRAND_WATCH } = await import('../../js/brands.js');
const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
const { RULES } = await import('../../js/gfx/subsys.js');
const { contentTable } = await import('../../js/shared/ui_text.js');
const moduleURL = new URL('../../js/schools/signs.js', import.meta.url);
const S = await import(moduleURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === moduleURL.href) return {};
  throw error;
});

const LONG = 'TRƯỜNG TRUNG HỌC PHỔ THÔNG CHUYÊN TRẦN PHÚ';
const NAMES = contentTable({
  A: { vi: LONG, en: '' },
  B: { vi: 'TRƯỜNG MẦM NON', en: '' },
  C: { vi: 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN', en: '' },
  D: { vi: 'TRƯỜNG TIỂU HỌC NGUYỄN TRÃI', en: '' },
  E: { vi: 'TRƯỜNG TRUNG HỌC PHỔ THÔNG LÊ HỒNG PHONG', en: '' },
  F: { vi: 'TRƯỜNG TIỂU HỌC CHU VĂN AN', en: '' },
  G: { vi: 'TRƯỜNG TRUNG HỌC CƠ SỞ NGUYỄN DU', en: '' },
  H: { vi: 'TRƯỜNG MẦM NON HOA PHƯỢNG', en: '' },
  I: { vi: 'TRƯỜNG TRUNG HỌC PHỔ THÔNG KIẾN AN', en: '' },
  J: { vi: 'TRƯỜNG TRUNG HỌC CƠ SỞ HỒNG BÀNG', en: '' },
  brand: { vi: 'TRƯỜNG ' + BRAND_WATCH[0], en: '' },
  decomposed: { vi: LONG.normalize('NFD'), en: '' },
}, 'content/schools/names.json');
const measure = (text, px) => px * [...text].reduce((sum, char) => sum + (char === ' ' ? .3 : .62), 0);
const face = (overrides = {}) => ({ family: '"Be Vietnam Pro"', weight: '700', status: 'loaded', unicodeRange: 'U+0102-0103, U+1EA0-1EF9', ...overrides });
function fonts(faces = [face()]) {
  const set = new Set(faces);
  set.calls = [];
  set.check = () => true;
  set.load = async (...args) => { set.calls.push(args); return [...set]; };
  return set;
}
async function settled() { for (let i = 0; i < 8; i++) await Promise.resolve(); }
function recordingCanvas() {
  const log = [], stack = [];
  let font = '', fillStyle = '', sx = 1;
  const ctx = {
    get font() { return font; },
    set font(value) { font = value; log.push({ op: 'font', value }); },
    get fillStyle() { return fillStyle; },
    set fillStyle(value) { fillStyle = value; log.push({ op: 'fillStyle', value }); },
    measureText(text) {
      const px = Number(/([\d.]+)px/.exec(font)?.[1]);
      return { width: measure(text, px), actualBoundingBoxAscent: px * .78, actualBoundingBoxDescent: px * .18 };
    },
    clearRect(x, y, w, h) { log.push({ op: 'clearRect', x, y, w, h }); },
    fillRect(x, y, w, h) { log.push({ op: 'fillRect', x, y, w, h, fillStyle }); },
    fillText(text, x, y) { log.push({ op: 'fillText', text, x: x * sx, y, font, fillStyle, sx, metrics: ctx.measureText(text) }); },
    save() { stack.push(sx); },
    restore() { sx = stack.pop(); },
    scale(x, y) { assert.equal(y, 1); sx *= x; },
  };
  const canvas = { width: 0, height: 0, getContext(kind) { assert.equal(kind, '2d'); return ctx; } };
  return { canvas, ctx, log };
}
function makeAtlas(t, options = {}) {
  const recording = recordingCanvas();
  let canvases = 0, textures = 0;
  const fontSet = options.fontSet ?? fonts();
  const atlas = S.createSchoolSignAtlas({
    tier: 3, names: NAMES, fontSet,
    createCanvas() { canvases++; return recording.canvas; },
    createTexture(canvas) { textures++; return new THREE.CanvasTexture(canvas); },
    ...options,
  });
  t.after(() => atlas.dispose());
  return { ...recording, atlas, fontSet, counts: () => ({ canvases, textures }) };
}

test('SC04 long name wraps to two lines keeping every character', () => {
  const lay = S.layoutSignText?.(LONG, { width: 1024, height: 128, measure }) ?? { lines: [] };
  assert.equal(lay.lines.length, 2, 'SC04 long sign wraps into ' + lay.lines.length + ' lines');
  assert.equal(lay.lines.map(line => line.text).join(' '), LONG);
});

test('SC04 layout fits both tiers and keeps short labels on one line', () => {
  for (const tier of [3, 2, 1, 0]) {
    const { slotW: width, slotH: height } = S.signProfile(tier);
    const lay = S.layoutSignText(LONG, { width, height, measure });
    assert.equal(lay.lines.length, 2);
    assert.equal(lay.lines.map(line => line.text).join(' '), LONG);
    assert.ok(lay.px >= .24 * height && lay.px <= .4 * height);
    assert.ok(lay.scaleX >= .72 && lay.scaleX <= 1);
    for (const line of lay.lines) {
      assert.ok(measure(line.text, line.px) * line.scaleX <= .88 * width + 1e-9);
      assert.equal(line.x, width / 2);
      assert.ok(line.y >= .12 * height && line.y <= .88 * height);
      assert.equal(line.px, lay.px);
      assert.equal(line.scaleX, lay.scaleX);
    }
    const short = S.layoutSignText(NAMES.B.vi, { width, height, measure });
    assert.equal(short.lines.length, 1);
    assert.equal(short.px, .62 * height);
    assert.equal(short.scaleX, 1);
    assert.equal(short.lines[0].text, NAMES.B.vi);
  }
});

test('SC04 layout chooses the minimum widest word split, shrinks then condenses, and rejects overflow', () => {
  const lay = S.layoutSignText(LONG, { width: 1024, height: 128, measure });
  const widths = [...LONG.matchAll(/ /g)].map(match => Math.max(measure(LONG.slice(0, match.index), lay.px), measure(LONG.slice(match.index + 1), lay.px)));
  assert.equal(Math.max(...lay.lines.map(line => measure(line.text, line.px))), Math.min(...widths));
  const linear = (text, px) => text.length * px;
  const shrink = S.layoutSignText('ABCDEFGH IJKLMNOP', { width: 250, height: 100, measure: linear });
  assert.ok(shrink.px < 40 && shrink.px >= 24);
  assert.equal(shrink.scaleX, 1);
  assert.ok(Math.abs(shrink.px / 40 - .95 ** Math.round(Math.log(shrink.px / 40) / Math.log(.95))) < 1e-9);
  const condense = S.layoutSignText('ABCDEFGHIJ KLMNOPQRS', { width: 200, height: 100, measure: linear });
  assert.equal(condense.px, 24);
  assert.ok(condense.scaleX >= .72 && condense.scaleX < 1);
  assert.ok(condense.lines.every(line => linear(line.text, line.px) * line.scaleX <= 176 + 1e-9));
  assert.throws(() => S.layoutSignText('A'.repeat(80), { width: 64, height: 128, measure }), RangeError);
  assert.throws(() => S.layoutSignText('ABCDEFGHIJK LMNOPQRSTUV', { width: 200, height: 100, measure: linear }), RangeError);
  const spaced = 'TRƯỜNG  MẦM NON';
  assert.equal(S.layoutSignText(spaced, { width: 300, height: 128, measure }).lines.map(line => line.text).join(' '), spaced);
  for (const options of [{ width: 0, height: 128, measure }, { width: 1024, height: NaN, measure }, { width: 1024, height: 128 }, { width: 1024, height: 128, measure: () => NaN }]) {
    assert.throws(() => S.layoutSignText(LONG, options), TypeError);
  }
});

test('SC04 profiles use one page and exactly 4/4/1/1 MiB without mipmaps', t => {
  assert.equal(S.SIGN_SLOTS, 8);
  for (const tier of [3, 2, 1, 0]) {
    const high = tier >= 2, page = high ? 1024 : 512;
    assert.deepEqual(S.signProfile(tier), { page, slotW: page, slotH: page / 8, texMiB: high ? 4 : 1 });
    const { atlas, canvas, counts } = makeAtlas(t, { tier });
    assert.deepEqual(counts(), { canvases: 1, textures: 1 });
    assert.equal(canvas.width, page); assert.equal(canvas.height, page);
    assert.equal(atlas.texture.image, canvas);
    assert.equal(atlas.texture.colorSpace, THREE.SRGBColorSpace);
    assert.equal(atlas.texture.generateMipmaps, false);
    assert.equal(atlas.texture.flipY, true);
    assert.equal(atlas.texture.minFilter, THREE.LinearFilter);
    assert.equal(atlas.texture.magFilter, THREE.LinearFilter);
    assert.equal(atlas.stats().texMiB, high ? 4 : 1);
  }
  for (const tier of [-1, 4, 1.5, NaN, '3', undefined, null]) assert.throws(() => S.signProfile(tier), TypeError);
});

test('SC04 validation accepts only a canonical table row and rejects unsafe or branded rows', () => {
  assert.equal(S.validateSchoolSign('A', NAMES), LONG);
  for (const id of ['unknown', 'toString', '__proto__', LONG, 'brand', 'decomposed']) assert.throws(() => S.validateSchoolSign(id, NAMES));
  for (const vi of ['', '   ', 5, null, 'A'.repeat(81), 'TRƯỜNG <TEXT>', 'TRƯỜNG\nMẦM NON', 'TRƯỜNG & NON', 'TRƯỜNG 🏫']) {
    assert.throws(() => S.validateSchoolSign('row', { row: { vi } }));
  }
  const punctuation = "TRƯỜNG A-1.,(2)/'B";
  assert.equal(S.validateSchoolSign('row', { row: { vi: punctuation } }), punctuation);
  assert.throws(() => S.validateSchoolSign('A', NAMES, { brandCheck: () => true }));
  let checked;
  assert.equal(S.validateSchoolSign('brand', NAMES, { brandCheck: text => { checked = text; return false; } }), NAMES.brand.vi);
  assert.equal(checked, NAMES.brand.vi);
});

test('SC04 font gate ignores fallback check and requires a loaded Vietnamese 700 face in the set', async () => {
  const latin = fonts([face({ unicodeRange: 'U+0000-00FF' })]);
  await assert.rejects(S.schoolSignFontReady(latin));
  assert.equal(latin.check(), true);
  for (const overrides of [{ status: 'unloaded' }, { family: 'serif' }, { weight: '400' }, { unicodeRange: 'U+1EA0-1EF8' }]) await assert.rejects(S.schoolSignFontReady(fonts([face(overrides)])));
  const good = fonts();
  await S.schoolSignFontReady(good);
  assert.deepEqual(good.calls[0], ['700 64px "Be Vietnam Pro"', String.fromCodePoint(0x1EC6, 0x1EE8, 0x1ED8, 0x0110)]);
  await S.schoolSignFontReady(fonts([face({ unicodeRange: 'U+1EA0-1EC0, U+1EC1-1EF9' })]));
  await S.schoolSignFontReady(fonts([face({ unicodeRange: 'u+1E??' })]));
  const impostor = fonts([]); impostor.load = async () => [face()];
  await assert.rejects(S.schoolSignFontReady(impostor));
  await assert.rejects(S.schoolSignFontReady(undefined));
  const failure = fonts(); failure.load = async () => { throw new Error('font unavailable'); };
  await assert.rejects(S.schoolSignFontReady(failure), /font unavailable/);
});

test('SC04 atlas pins references, overflows safely, and evicts B after touching A', t => {
  const { atlas } = makeAtlas(t);
  const keys = 'ABCDEFGH'.split('');
  const handles = keys.map(id => atlas.acquire(id));
  assert.deepEqual(handles.map(handle => handle.slot), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(atlas.stats().resident, 8); assert.equal(atlas.stats().pinned, 8);
  assert.equal(atlas.acquire('I'), null); assert.equal(atlas.stats().overflow, 1);
  keys.forEach(id => atlas.release(id));
  assert.equal(atlas.stats().pinned, 0);
  assert.equal(atlas.touch('A'), true);
  const ninth = atlas.acquire('I');
  assert.equal(ninth.slot, handles[1].slot);
  assert.equal(atlas.stats().evictions, 1);
  assert.equal(atlas.touch('B'), false);
  assert.equal(atlas.acquire('A').slot, handles[0].slot);
  assert.equal(atlas.acquire('A').slot, handles[0].slot);
  assert.equal(atlas.acquire('A').slot, handles[0].slot);
  atlas.release('A'); atlas.release('A');
  assert.equal(atlas.stats().pinned, 2, 'one A reference and the I reference remain pinned');
  atlas.release('A'); atlas.release('A');
  assert.equal(atlas.stats().pinned, 1, 'extra releases cannot create a negative reference');
  assert.equal(atlas.touch('unknown'), false);
  assert.throws(() => atlas.acquire(LONG));
});

test('SC04 atlas paints only after fonts, records slot-local text and numeric palettes, and obeys its budget', async t => {
  const gate = fonts();
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  gate.load = () => promise;
  const { atlas, log, counts } = makeAtlas(t, { fontSet: gate });
  atlas.acquire('A', { bg: 0x8b1e1e, fg: 0xffd700 });
  atlas.acquire('B');
  const before = atlas.texture.version;
  assert.equal(atlas.paintPending(4, () => 0), 0);
  assert.equal(log.filter(row => row.op === 'fillText').length, 0);
  resolve([...gate]); await settled();
  let tick = 0;
  assert.equal(atlas.paintPending(4, () => tick++ * 2), 1);
  assert.equal(atlas.stats().painted, 1); assert.equal(atlas.stats().pending, 1);
  assert.equal(atlas.paintPending(4, () => 0), 1);
  assert.equal(atlas.stats().painted, 2); assert.equal(atlas.stats().pending, 0);
  assert.ok(atlas.texture.version > before);
  assert.deepEqual(counts(), { canvases: 1, textures: 1 });
  assert.deepEqual(log.filter(row => row.op === 'clearRect').map(({ x, y, w, h }) => [x, y, w, h]), [[0, 0, 1024, 128], [0, 128, 1024, 128]]);
  assert.deepEqual(log.filter(row => row.op === 'fillStyle').slice(0, 2).map(row => row.value), ['#8b1e1e', '#ffd700']);
  const texts = log.filter(row => row.op === 'fillText');
  assert.equal(texts.slice(0, 2).map(row => row.text).join(' '), LONG);
  assert.equal(texts[2].text, NAMES.B.vi);
  assert.ok(texts.every(row => /^700 [\d.]+px "Be Vietnam Pro"$/.test(row.font)));
  assert.ok(texts.slice(0, 2).every(row => row.y > 0 && row.y < 128));
  assert.ok(texts[2].y > 128 && texts[2].y < 256);
  assert.equal(atlas.paintPending(0), 0);
});

test('SC04 UVs include a half texel and evicted pending/painted slots get only their new text', async t => {
  for (const tier of [3, 1]) {
    const { atlas, log } = makeAtlas(t, { tier });
    const { page, slotH } = S.signProfile(tier);
    for (let slot = 0; slot < 8; slot++) {
      assert.deepEqual(atlas.uvRect(slot), [.5 / page, 1 - (slot + 1) / 8 + .5 / page, 1 - .5 / page, 1 - slot / 8 - .5 / page]);
    }
    for (const slot of [-1, 8, .5, '0']) assert.throws(() => atlas.uvRect(slot), RangeError);
    const handle = atlas.acquire('A');
    assert.deepEqual(handle.uv, atlas.uvRect(0));
    for (const id of 'BCDEFGH') atlas.acquire(id);
    atlas.release('A');
    assert.equal(atlas.acquire('I').slot, 0);
    await settled(); atlas.paintPending(100, () => 0);
    assert.equal(atlas.stats().painted, 8);
    assert.equal(log.filter(row => row.op === 'fillText' && row.y < slotH).map(row => row.text).join(' '), NAMES.I.vi);
    log.length = 0;
    atlas.release('I'); atlas.acquire('J'); atlas.paintPending(100, () => 0);
    assert.equal(atlas.stats().evictions, 2);
    assert.deepEqual(log.filter(row => row.op === 'clearRect').map(row => row.y), [0]);
    assert.equal(log.filter(row => row.op === 'fillText').map(row => row.text).join(' '), NAMES.J.vi);
  }
});

test('SC04 painted accent ink stays within vertical margins with a clear gap at both tiers', async t => {
  for (const tier of [3, 1]) {
    const { atlas, ctx, log } = makeAtlas(t, { tier });
    ctx.measureText = text => {
      const px = Number(/([\d.]+)px/.exec(ctx.font)[1]);
      return { width: measure(text, px), actualBoundingBoxAscent: px * 1.2, actualBoundingBoxDescent: px * .25 };
    };
    atlas.acquire('A'); await settled(); atlas.paintPending(100, () => 0);
    const { slotH } = S.signProfile(tier), lines = log.filter(row => row.op === 'fillText');
    assert.equal(lines.map(line => line.text).join(' '), LONG);
    assert.equal(lines.length, 2);
    const px = Number(/([\d.]+)px/.exec(lines[0].font)[1]);
    assert.ok(px >= slotH * .24 && px < slotH * .4);
    assert.ok(lines[0].y - lines[0].metrics.actualBoundingBoxAscent >= slotH * .12 - 1e-9);
    assert.ok(lines[1].y + lines[1].metrics.actualBoundingBoxDescent <= slotH * .88 + 1e-9);
    assert.ok(lines[1].y - lines[1].metrics.actualBoundingBoxAscent - lines[0].y - lines[0].metrics.actualBoundingBoxDescent >= slotH * .02 - 1e-9);
  }
});

test('SC04 atlas rejects font failure and invalid palettes without consuming a slot', async t => {
  const { atlas } = makeAtlas(t, { fontSet: fonts([face({ unicodeRange: 'U+0000-00FF' })]) });
  atlas.acquire('A'); await settled(); await new Promise(resolve => setImmediate(resolve));
  // FONT2 19/11: font failure must degrade, not throw — NQVERIFY4 H1
  assert.doesNotThrow(() => atlas.paintPending()); assert.equal(atlas.fontState().ready, false);
  const good = makeAtlas(t);
  for (const pal of [{ bg: -1 }, { fg: 0x1000000 }, { bg: '#fff' }, { fg: 'red' }]) assert.throws(() => good.atlas.acquire('B', pal), TypeError);
  assert.equal(good.atlas.stats().resident, 0);
  good.atlas.acquire('B', { bg: '#8B1E1E', fg: '#FFD700' }); await settled(); good.atlas.paintPending(100, () => 0);
  assert.deepEqual(good.log.filter(row => row.op === 'fillStyle').map(row => row.value), ['#8b1e1e', '#ffd700']);
});

test('SC04 mesh is one Lambert instanced plane, hides pending slots and remaps the shipped shader', async t => {
  const { atlas } = makeAtlas(t);
  const handle = atlas.acquire('A');
  const mesh = S.createSchoolSignMesh(atlas, { maxInstances: 12 });
  t.after(() => mesh.dispose());
  assert.ok(mesh instanceof THREE.InstancedMesh);
  assert.equal(mesh.name, 'lmp_school_signs');
  assert.equal(RULES.find(([, regex]) => regex.test(mesh.name))?.[0], 'landmarks');
  assert.ok(mesh.material instanceof THREE.MeshLambertMaterial);
  assert.equal(Array.isArray(mesh.material), false);
  assert.equal(mesh.material.map, atlas.texture);
  assert.equal(mesh.geometry.parameters.width, 1); assert.equal(mesh.geometry.parameters.height, 1);
  const attribute = mesh.geometry.getAttribute('uvSlot');
  assert.ok(attribute instanceof THREE.InstancedBufferAttribute); assert.equal(attribute.itemSize, 1); assert.equal(attribute.count, 12);
  const scale = index => { const matrix = new THREE.Matrix4(); mesh.getMatrixAt(index, matrix); return new THREE.Vector3().setFromMatrixScale(matrix); };
  const pose = { x: 2, y: 4, z: 6, yaw: Math.PI / 2, w: 5, h: 2, slot: handle.slot };
  mesh.set(0, pose); assert.equal(scale(0).length(), 0);
  mesh.set(1, { ...pose, slot: -1 }); assert.equal(scale(1).length(), 0);
  await settled(); atlas.paintPending(100, () => 0);
  assert.ok(scale(0).distanceTo(new THREE.Vector3(5, 2, 1)) < 1e-6);
  assert.equal(scale(1).length(), 0);
  const matrix = new THREE.Matrix4(); mesh.getMatrixAt(0, matrix);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(matrix).toArray(), [2, 4, 6]);
  const expected = new THREE.Matrix4().compose(new THREE.Vector3(2, 4, 6), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(5, 2, 1));
  assert.ok(matrix.elements.every((value, index) => Math.abs(value - expected.elements[index]) < 1e-6));
  assert.equal(attribute.getX(0), handle.slot);
  const shader = { ...THREE.ShaderLib.lambert, uniforms: { ...THREE.ShaderLib.lambert.uniforms } };
  const original = shader.vertexShader;
  mesh.material.onBeforeCompile(shader);
  assert.notEqual(shader.vertexShader, original);
  assert.ok(shader.vertexShader.includes('attribute float uvSlot;'));
  assert.ok(shader.vertexShader.indexOf('vMapUv = mix(') > shader.vertexShader.indexOf('#include <uv_vertex>'));
  assert.equal(shader.fragmentShader, THREE.ShaderLib.lambert.fragmentShader);
  const other = S.createSchoolSignMesh(atlas); t.after(() => other.dispose());
  assert.equal(mesh.material.customProgramCacheKey(), other.material.customProgramCacheKey());
  assert.throws(() => mesh.set(12, pose), RangeError);
  assert.throws(() => mesh.set(0, { ...pose, slot: 8 }), RangeError);
  assert.throws(() => S.createSchoolSignMesh(atlas, { maxInstances: 0 }), TypeError);
});

test('SC04 slot reuse cannot reveal an old mesh owner, and disposal is idempotent', async t => {
  const { atlas, canvas } = makeAtlas(t);
  let disposals = 0;
  atlas.texture.addEventListener('dispose', () => disposals++);
  const handle = atlas.acquire('A');
  const mesh = S.createSchoolSignMesh(atlas); t.after(() => mesh.dispose());
  mesh.set(0, { x: 0, y: 0, z: 0, yaw: 0, w: 4, h: 1, slot: handle.slot });
  await settled(); atlas.paintPending(100, () => 0);
  for (const id of 'BCDEFGH') atlas.acquire(id);
  atlas.release('A'); atlas.acquire('I');
  const matrix = new THREE.Matrix4(); mesh.getMatrixAt(0, matrix);
  assert.equal(new THREE.Vector3().setFromMatrixScale(matrix).length(), 0);
  atlas.paintPending(100, () => 0); mesh.getMatrixAt(0, matrix);
  assert.equal(new THREE.Vector3().setFromMatrixScale(matrix).length(), 0);
  mesh.set(0, { x: 0, y: 0, z: 0, yaw: 0, w: 4, h: 1, slot: 0 }); mesh.getMatrixAt(0, matrix);
  assert.ok(new THREE.Vector3().setFromMatrixScale(matrix).length() > 0);
  atlas.dispose(); atlas.dispose();
  assert.equal(disposals, 1); assert.equal(canvas.width, 0); assert.equal(canvas.height, 0);
  assert.equal(atlas.stats().resident, 0); assert.equal(atlas.stats().pending, 0);
  mesh.getMatrixAt(0, matrix); assert.equal(new THREE.Vector3().setFromMatrixScale(matrix).length(), 0);
  assert.throws(() => atlas.acquire('A'), /disposed/i);
  assert.equal(atlas.paintPending(), 0);
});

test('SC04 source uses only allowed imports and has no inline names, unsafe drawing, or brand hits', async () => {
  const source = await readFile(moduleURL, 'utf8');
  assert.doesNotMatch(source, /<svg|createElementNS|<text/i);
  assert.doesNotMatch(source, /[À-ỹ]/u);
  assert.doesNotMatch(source, /Math\.random|Date\.now|setInterval|new\s+FontFace/);
  for (const token of BRAND_WATCH) assert.equal(brandHits(source).some(hit => hit.text.toUpperCase() === token.toUpperCase()), false, token);
  assert.deepEqual(brandHits(source), []);
  const imports = [...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(match => match[1]);
  // FONT2 19/11: font failure must degrade, not throw — NQVERIFY4 H1 (shared warn-once/retry guard)
  assert.ok(imports.every(specifier => ['three', '../brands.js', '../device.js', '../shared/ui_text.js', '../shared/font_guard.js'].includes(specifier)));
  assert.doesNotMatch(source, /\bimport\s*\(/);
});

test('SC04FU registered content paints losslessly with zero source-context findings', async t => {
  const source = await readFile(moduleURL, 'utf8');
  const { checkContent, compileRules, parseSignBaseline, releaseText } = await import('../../tools/build_pages.mjs');
  const rules = compileRules(JSON.parse(await readFile(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8')));
  rules.signBaseline = parseSignBaseline(JSON.parse(await readFile(new URL('../../tools/pages_sign_baseline.json', import.meta.url), 'utf8')));
  assert.deepEqual(checkContent('js/schools/signs.js', releaseText('js/schools/signs.js', source).check, rules, source).errors, []);
  assert.doesNotMatch(source, /\.(?:fillText|strokeText)\s*\(/);

  const { default: json } = await import('../../content/schools/names.json', { with: { type: 'json' } });
  const names = contentTable(json, 'content/schools/names.json');
  const id = Object.keys(names)[0];
  for (const unregistered of [json, { ...names }]) {
    const { atlas, log } = makeAtlas(t, { names: unregistered });
    assert.throws(() => atlas.acquire(id), /ui_text_unregistered/);
    assert.equal(atlas.stats().resident, 0);
    assert.equal(atlas.stats().pending, 0);
    assert.equal(log.filter(row => row.op === 'fillText').length, 0);
  }
  for (const tier of [3, 1]) {
    const { atlas, log } = makeAtlas(t, { tier, names });
    await settled();
    for (const [id, row] of Object.entries(names)) {
      atlas.acquire(id);
      assert.equal(atlas.paintPending(100, () => 0), 1);
      assert.equal(log.filter(item => item.op === 'fillText').map(item => item.text).join(' '), row.vi);
      atlas.acquire(id);
      assert.equal(atlas.stats().pending, 0, 'minting the same name must not queue a repaint');
      atlas.release(id); atlas.release(id);
      log.length = 0;
    }
  }
  const spaced = contentTable({ row: { vi: 'TRƯỜNG  MẦM NON TRƯỜNG  MẦM NON' } }, 'content/schools/names.json');
  const { atlas, log } = makeAtlas(t, { names: spaced });
  atlas.acquire('row'); await settled(); atlas.paintPending(100, () => 0);
  assert.equal(log.filter(row => row.op === 'fillText').map(row => row.text).join(' '), spaced.row.vi);
});
