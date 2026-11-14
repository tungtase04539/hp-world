await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs/promises');
const own = async name => {
  const url = new URL('../../tools/char/nqocq3/' + name + '.mjs', import.meta.url);
  try { return await import(url); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === url.href) return {}; throw e; }
};
const geometry = await own('geometry'), texture = await own('texture'), audit = await own('audit');
const { sha256, jsonBytes } = await import('../../tools/char/nqocq2/bundle.mjs');
const fixture = JSON.parse(await fs.readFile(new URL('./fixtures/nqocq3_witnesses.json', import.meta.url), 'utf8'));
const required = (module, key) => { assert.equal(typeof module[key], 'function', 'required BASE verifier: ' + key); return module[key]; };

test('NQOCQ3 identity-mask program preserves data despite the game unlit exposure multiplier', async () => {
  let html;
  if (process.env.NQOCQ3_TEST_BASE) {
    assert.match(process.env.NQOCQ3_TEST_BASE, /^[a-f0-9]{40}$/);
    const { execFileSync } = await import('node:child_process');
    html = execFileSync('git', ['show', process.env.NQOCQ3_TEST_BASE + ':tools/char/nqocq2/preview.html'],
      { cwd: new URL('../..', import.meta.url), timeout: 30000, encoding: 'utf8' });
  } else {
    try { html = await fs.readFile(new URL('../../tools/char/nqocq3/preview.html', import.meta.url), 'utf8'); }
    catch (e) {
      if (e.code !== 'ENOENT') throw e;
      html = await fs.readFile(new URL('../../tools/char/nqocq2/preview.html', import.meta.url), 'utf8');
    }
  }
  const THREE = { MeshBasicMaterial: class { constructor(options) { Object.assign(this, options); } onBeforeCompile() {} } };
  const source = html.match(/^function identityMaskMaterial\(labelMap, side\) \{[\s\S]*?^\}/m)?.[0];
  let material;
  if (source) material = new Function('THREE', source + '\nreturn identityMaskMaterial(null, 2);')(THREE);
  else {
    // Execute the BASE mask's actual material expression. Absence of the new
    // file/module is not the failure: its old shader still multiplies IDs.
    const expression = html.match(/if\(mode==='mask'\)\{[\s\S]*?const mat=(new THREE\.MeshBasicMaterial\([^;]+\));/)?.[1];
    assert.ok(expression, 'known BASE mask material');
    material = new Function('THREE', 'labelMap', 'm', 'return ' + expression)(THREE, null, { material: { side: 2 } });
  }
  const shader = { fragmentShader: '#include <common>\nvec3 outgoingLight=vec3(0.);\noutgoingLight *= HP_UNLIT_K;\n#include <opaque_fragment>' };
  material.onBeforeCompile(shader);
  assert.equal(shader.fragmentShader.includes('outgoingLight *= HP_UNLIT_K;'), false,
    'mask values must survive the game display multiplier: BASE [32,96,160,224] becomes [34,101,168,235]');
  assert.equal(material.toneMapped, false);
  assert.match(material.customProgramCacheKey(), /identity-mask/);
  assert.throws(() => material.onBeforeCompile({ fragmentShader: 'changed upstream shader' }), /unknown identity-mask shader/);
});

test('NQOCQ3 frozen R1 edge identities survive candidate influence reclassification', () => {
  const map = required(geometry, 'mapFrozenEdges'), { frozen, candidate } = fixture.edge;
  assert.equal(map(frozen, candidate).coverage, 1);
  const reclassified = structuredClone(candidate), hips = candidate.names.indexOf('Hips');
  for (let i = 0; i < candidate.positions.length / 3; i++) {
    reclassified.joints.splice(i * 4, 4, hips, 0, 0, 0);
    reclassified.weights.splice(i * 4, 4, 1, 0, 0, 0);
  }
  const result = map(frozen, reclassified);
  assert.equal(result.coverage, 1); assert.equal(result.mapped.length, frozen.edges.length);
  const measured = required(geometry, 'measureFrozenPose')(frozen, reclassified, fixture.edge.posed);
  assert.equal(measured.coverage, 1);
  assert.equal(measured.regions.sleeves.edges, 1);
});

test('NQOCQ3 missing original edges and altered UV identities fail coverage', () => {
  const map = required(geometry, 'mapFrozenEdges'), { frozen, candidate } = fixture.edge;
  const removed = structuredClone(candidate); removed.indices = [0, 0, 0];
  assert.equal(map(frozen, removed).pass, false);
  assert.ok(map(frozen, removed).missing.length > 0);
  const uv = structuredClone(candidate);
  for (const i of frozen.edges[0].vertices) uv.uv[i * 2] += .01;
  assert.equal(map(frozen, uv).coverage, 0);
});

test('NQOCQ3 frozen bind lengths and identity preimages reject tampering', () => {
  const verify = required(geometry, 'verifyFrozenIdentities'), frozen = structuredClone(fixture.edge.frozen);
  frozen.edges[0].bindLengthM *= 1.01;
  assert.throws(() => verify(frozen), /hash mismatch/);
  const { identitiesSha256, ...payload } = frozen;
  frozen.identitiesSha256 = sha256(jsonBytes(payload));
  assert.throws(() => verify(frozen), /invalid frozen bind edge/);
});

function restoreNative(row) {
  const rgba = Buffer.alloc(1280 * 720 * 4);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  const [x, y, width, height] = row.sourceRect, crop = Buffer.from(row.rgbaBase64, 'base64');
  assert.equal(sha256(crop), row.rawSha256);
  assert.equal(crop.length, width * height * 4);
  for (let j = 0; j < height; j++) crop.copy(rgba, ((y + j) * 1280 + x) * 4, j * width * 4, (j + 1) * width * 4);
  return { rgba, width: 1280, height: 720 };
}

test('NQOCQ3 compact native owner glyph witnesses reproduce the real failed ideal', () => {
  const measure = required(texture, 'nativeGlyphMetrics');
  assert.equal(fixture.native.length, 8);
  for (const row of fixture.native) {
    const result = measure(restoreNative(row), fixture.glyphs);
    assert.deepEqual(result.glyphs, row.expected);
    assert.deepEqual(result.missing, row.missing);
    assert.equal(result.pass, row.pass);
  }
  assert.equal(fixture.native.filter(r => r.missing.length).length, 6);
});

test('NQOCQ3 healthy native glyph support passes while deletion and zoom measurements fail', () => {
  const measure = required(texture, 'nativeGlyphMetrics'), image = { rgba: Buffer.alloc(1280 * 720 * 4), width: 1280, height: 720 };
  for (const g of fixture.glyphs) for (let y = 100; y < 106; y++) for (let x = 100 + g.id * 10; x < 104 + g.id * 10; x++)
    image.rgba.set([...texture.glyphColour(g.id), 255], (y * 1280 + x) * 4);
  assert.equal(measure(image, fixture.glyphs).pass, true);
  for (let y = 100; y < 106; y++) for (let x = 110; x < 114; x++) image.rgba.fill(0, (y * 1280 + x) * 4, (y * 1280 + x) * 4 + 4);
  assert.equal(measure(image, fixture.glyphs).pass, false);
  assert.throws(() => measure({ ...image, width: 2560 }, fixture.glyphs), /native 1280x720/);
});

test('NQOCQ3 BASE controls freeze numeric thresholds without relaxing an inseparable detector', () => {
  const freeze = required(texture, 'freezeThreshold');
  const controls = { area: 2000, healthy: [[0, .0005, 0]], defects: [[.004, .004, .004]] };
  const result = freeze(controls);
  assert.equal(result.pass, true); assert.equal(result.threshold, .0005); assert.equal(result.mad, 0);
  assert.equal(freeze({ ...controls, defects: [[0, .0005, 0]] }).pass, false);
  assert.equal(freeze({ ...controls, healthy: [[.006, .006, .006]] }).pass, false);
  assert.throws(() => freeze({ ...controls, healthy: [[0, 0]] }), /three BASE repeats/);
});

test('NQOCQ3 residual acceptance is per crop and requires every witness to disappear', () => {
  const gate = required(texture, 'residualGate');
  const row = { baseline: .02, final: .004, threshold: .005, witnesses: 0, healthyDelta: .0001, noise: .0001 };
  assert.equal(gate(row).pass, true);
  assert.equal(gate({ ...row, witnesses: 1 }).pass, false);
  assert.equal(gate({ ...row, final: .005 }).pass, false);
  assert.equal(gate({ ...row, healthyDelta: .0002 }).pass, false);
  assert.equal(gate({ ...row, baseline: undefined }).pass, false);
});

test('NQOCQ3 quality red requires five assertions and rejects setup errors or skips', () => {
  const verify = required(audit, 'verifyRed');
  assert.equal(typeof audit.auditRelease2, 'function', 'required independent verifier export');
  const tap = audit.QUALITY_ASSERTIONS.map((name, i) => `not ok ${i + 1} - ${name}\n  code: 'ERR_ASSERTION'\n`).join('');
  assert.equal(verify(tap, 1).pass, true);
  assert.throws(() => verify(tap, 0), /exit 1/);
  assert.throws(() => verify(tap.replace('NQOCQ3 anatomy', 'setup'), 1), /five named/);
  assert.throws(() => verify(tap + '\nERR_MODULE_NOT_FOUND\n', 1), /setup\/environment\/skip/);
  assert.throws(() => verify(tap + '\n# skipped 1\n', 1), /setup\/environment\/skip/);
});
