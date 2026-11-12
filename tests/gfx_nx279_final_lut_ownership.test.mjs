import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Data3DTexture, Texture, GLSL3 } from 'three';
import { createFinalPass2, finalVariants } from '../js/gfx/finalpass.js';
import { createLutDriver } from '../js/gfx/lut.js';

const sha = value => createHash('sha256').update(value).digest('hex');
// Shader bytes captured before the ownership change; no historical Git input.
const VERTEX_SHA = 'e7fefc0b4e91d76980f8d542988b4f3203e605a8af4e712fcf7b8ce3ee6e8d64';
const FRAGMENT_SHA = '4f3329b2b8dfcd61e16e389b43b51cbd9d7abb000fc577d8d2198caab469c171';
const identities = new WeakMap();
let nextIdentity = 0;
function identity(value) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value;
  if (!identities.has(value)) identities.set(value, ++nextIdentity);
  return identities.get(value);
}

function watchDriver(driver) {
  const textures = [...new Set(Object.values(driver.textures))];
  const events = textures.map(() => 0);
  textures.forEach((texture, i) => texture.addEventListener('dispose', () => events[i]++));
  const dispose = driver.dispose;
  let calls = 0;
  driver.dispose = function () { calls++; return dispose.call(this); };
  return { driver, textures, events, get calls() { return calls; } };
}

function fixtureDriver(taps = 1, mix = .3, weatherWeight = .6) {
  const textures = Object.fromEntries(['a', 'b', 'weather'].map((name, i) => {
    const texture = new Data3DTexture(new Uint8Array([i + 1, 20, 30, 255]), 1, 1, 1);
    texture.needsUpdate = true;
    return [name, texture];
  }));
  return { textures, taps, mix, weatherWeight, dispose() { for (const texture of Object.values(textures)) texture.dispose(); } };
}

function rendererFixture() {
  return {
    toneMappingExposure: 1.75, draws: [], targets: [],
    setRenderTarget(target) { this.targets.push(target); },
    render(mesh, camera) { this.draws.push({ mesh, camera, material: mesh.material }); },
  };
}

function passSnapshot(pass) {
  return {
    lut: identity(pass.lut), ownsLut: pass.ownsLut, material: identity(pass.material), quadMaterial: identity(pass.fsQuad.material),
    fxaa: pass.fxaa, manualSharpen: pass.manualSharpen,
    variants: [...pass.variants].map(([key, material]) => ({
      key, material: identity(material), vertex: material.vertexShader, fragment: material.fragmentShader,
      defines: { ...material.defines }, version: material.version,
      uniforms: Object.fromEntries(Object.entries(material.uniforms).map(([name, uniform]) => [
        name, uniform.value?.isVector2 ? uniform.value.toArray() : identity(uniform.value),
      ])),
    })),
  };
}

function assertShader(material, fxaa, taps) {
  assert.equal(sha(material.vertexShader), VERTEX_SHA);
  assert.equal(sha(material.fragmentShader), FRAGMENT_SHA);
  assert.deepEqual(material.defines, { FXAA_ENABLED: fxaa ? 1 : 0, LUT_TAPS: taps });
  assert.equal(material.glslVersion, GLSL3);
  assert.equal(material.name, `X0d.final.${fxaa ? 'fxaa' : 'none'}.lut${taps}`);
  assert.equal(material.customProgramCacheKey(), 'onBeforeCompile( /* shaderobject, renderer */ ) {}');
  assert.equal(material.depthTest, false);
  assert.equal(material.depthWrite, false);
  assert.equal(material.toneMapped, true);
}

test('NX279 replacement releases the default owned LUT immediately and preserves an external identity driver', t => {
  const pass = createFinalPass2({ profile: 'T1' });
  const owned = watchDriver(pass.lut);
  const borrowed = watchDriver(createLutDriver({ identity: true }));
  t.after(() => { pass.dispose(); owned.driver.dispose(); borrowed.driver.dispose(); });
  pass.setLut(borrowed.driver);
  const immediate = { ownedCalls: owned.calls, ownedTextures: [...owned.events], borrowedCalls: borrowed.calls };
  pass.dispose();
  pass.dispose();
  t.diagnostic(JSON.stringify({ immediate, finalOwnedCalls: owned.calls, finalBorrowedCalls: borrowed.calls, borrowedTextures: borrowed.events }));
  assert.equal(immediate.ownedCalls, 1, 'the replaced owned driver must be released immediately');
  assert.deepEqual(immediate.ownedTextures, [1], 'the observable old identity texture must be released once');
  assert.equal(immediate.borrowedCalls, 0);
  assert.equal(owned.calls, 1);
  assert.equal(borrowed.calls, 0, 'the pass must never dispose its borrowed replacement');
  assert.deepEqual(borrowed.events, [0]);
  assert.equal(pass.lut, borrowed.driver);
  assert.equal(pass.ownsLut, false);
});

test('NX279 constructor-borrowed drivers survive replacement, same-driver calls and final disposal', t => {
  const first = watchDriver(fixtureDriver(1));
  const second = watchDriver(fixtureDriver(3));
  const pass = createFinalPass2({ profile: 'T3', lut: first.driver });
  t.after(() => { pass.dispose(); first.driver.dispose(); second.driver.dispose(); });
  pass.warmMaterials();
  const before = passSnapshot(pass);
  pass.setLut(first.driver);
  assert.deepEqual(passSnapshot(pass), before);
  pass.setLut(second.driver);
  assert.equal(pass.lut, second.driver);
  assert.equal(pass.ownsLut, false);
  pass.setLut(first.driver);
  pass.dispose();
  pass.dispose();
  assert.equal(first.calls, 0);
  assert.equal(second.calls, 0);
  assert.deepEqual(first.events, [0, 0, 0]);
  assert.deepEqual(second.events, [0, 0, 0]);
});

test('NX279 same owned driver is a strict no-op and retains one final release', t => {
  const pass = createFinalPass2({ profile: 'T3', sharpen: .17 });
  const owned = watchDriver(pass.lut);
  t.after(() => { pass.dispose(); owned.driver.dispose(); });
  pass.warmMaterials();
  pass.setSize(320, 180);
  const before = passSnapshot(pass);
  pass.setLut(owned.driver);
  pass.setLut(owned.driver);
  assert.deepEqual(passSnapshot(pass), before);
  assert.equal(pass.ownsLut, true);
  assert.equal(owned.calls, 0);
  pass.dispose();
  pass.dispose();
  assert.equal(owned.calls, 1);
  assert.deepEqual(owned.events, [1]);
});

test('NX279 invalid replacements are atomic across the current driver, cached materials and all uniforms', t => {
  const pass = createFinalPass2({ profile: 'T3', sharpen: .19 });
  const owned = watchDriver(pass.lut);
  const valid = fixtureDriver(3);
  const rejected = watchDriver(valid);
  t.after(() => { pass.dispose(); owned.driver.dispose(); valid.dispose(); });
  pass.warmMaterials();
  pass.setSize(128, 72);
  pass.material.uniforms.uUvScale.value.set(.8, .7);
  pass.render(rendererFixture(), {}, { texture: new Texture(), width: 128, height: 72 });
  const invalid = [
    undefined, null, false, {},
    { ...valid, textures: null },
    ...['a', 'b', 'weather'].map(name => ({ ...valid, textures: { ...valid.textures, [name]: null } })),
    ...[NaN, Infinity, -Infinity, '0', undefined].map(mix => ({ ...valid, mix })),
    ...[NaN, Infinity, -Infinity, '0', undefined].map(weatherWeight => ({ ...valid, weatherWeight })),
    ...[0, 2, 4, '1', '3', NaN, undefined].map(taps => ({ ...valid, taps })),
  ];
  for (const [index, driver] of invalid.entries()) {
    const before = passSnapshot(pass);
    assert.throws(() => pass.setLut(driver), TypeError, `invalid replacement ${index}`);
    assert.deepEqual(passSnapshot(pass), before, `rejected replacement ${index} mutated the pass`);
    assert.equal(owned.calls, 0);
    assert.equal(rejected.calls, 0);
    assert.deepEqual(owned.events, [0]);
    assert.deepEqual(rejected.events, [0, 0, 0]);
  }
  // The same atomic guarantee also applies when the current driver is borrowed.
  pass.setLut(valid);
  const before = passSnapshot(pass);
  assert.throws(() => pass.setLut({ ...valid, taps: 2 }), TypeError);
  assert.deepEqual(passSnapshot(pass), before);
  assert.equal(owned.calls, 1);
  assert.equal(rejected.calls, 0);
});

test('NX279 constructor validates the driver interface while borrowed disposal is optional', t => {
  const driver = fixtureDriver(1);
  t.after(() => driver.dispose());
  for (const lut of [false, {}, { ...driver, textures: {} }, { ...driver, mix: NaN }, { ...driver, weatherWeight: Infinity }, { ...driver, taps: 2 }]) {
    assert.throws(() => createFinalPass2({ lut }), TypeError);
  }
  const withoutDispose = { ...driver, dispose: undefined };
  const pass = createFinalPass2({ lut: withoutDispose });
  t.after(() => pass.dispose());
  const noDisposeRead = { ...driver, taps: 3 };
  Object.defineProperty(noDisposeRead, 'dispose', { get() { throw new Error('borrowed disposal must not be read'); } });
  pass.setLut(noDisposeRead);
  pass.dispose();
  assert.equal(pass.lut, noDisposeRead);
});

test('NX279 a missing owned disposer rejects replacement before mutating the pass', t => {
  const pass = createFinalPass2();
  const driver = pass.lut;
  const dispose = driver.dispose;
  const replacement = fixtureDriver(3);
  t.after(() => { driver.dispose = dispose; pass.dispose(); driver.dispose(); replacement.dispose(); });
  driver.dispose = undefined;
  const before = passSnapshot(pass);
  assert.throws(() => pass.setLut(replacement), TypeError);
  assert.deepEqual(passSnapshot(pass), before);
});

test('NX279 driver taps and AA switches reuse all cached variants and preserve render state and texture bytes', t => {
  const pass = createFinalPass2({ profile: 'T3', sharpen: .18 });
  const one = watchDriver(fixtureDriver(1));
  const three = watchDriver(fixtureDriver(3, .7, .2));
  t.after(() => { pass.dispose(); one.driver.dispose(); three.driver.dispose(); });
  const materials = pass.warmMaterials();
  assert.equal(materials.length, 4);
  const variants = new Map(pass.variants);
  const renderer = rendererFixture(), read = { texture: new Texture(), width: 160, height: 90 }, write = {};
  const textures = [...one.textures, ...three.textures];
  const bytes = textures.map(texture => sha(texture.image.data));
  const versions = textures.map(texture => texture.version);
  pass.setSize(read.width, read.height);
  pass.material.uniforms.uUvScale.value.set(.8, .6);
  pass.render(renderer, write, read);
  for (const driver of [one.driver, three.driver, one.driver, three.driver]) {
    pass.setLut(driver);
    for (const fxaa of [true, false, true, false]) {
      pass.setFxaa(fxaa);
      const material = pass.material, u = material.uniforms;
      assert.equal(material, variants.get(`${fxaa}/${driver.taps}`));
      assert.equal(pass.fsQuad.material, material);
      assertShader(material, fxaa, driver.taps);
      assert.equal(u.uSharpen.value, .18);
      assert.deepEqual(u.uSourceTexel.value.toArray(), [1 / read.width, 1 / read.height]);
      assert.deepEqual(u.uUvScale.value.toArray(), [.8, .6]);
      assert.equal(u.tDiffuse.value, read.texture);
      assert.equal(u.toneMappingExposure.value, renderer.toneMappingExposure);
      renderer.toneMappingExposure += .125;
      driver.mix += .01;
      driver.weatherWeight -= .01;
      pass.renderToScreen = fxaa;
      pass.render(renderer, write, read);
      assert.equal(renderer.targets.at(-1), fxaa ? null : write);
      assert.equal(renderer.draws.at(-1).material, material);
      assert.equal(u.tDiffuse.value, read.texture);
      assert.equal(u.toneMappingExposure.value, renderer.toneMappingExposure);
      assert.equal(u.uLutA.value, driver.textures.a);
      assert.equal(u.uLutB.value, driver.textures.b);
      assert.equal(u.uLutWeather.value, driver.textures.weather);
      assert.equal(u.uTimeMix.value, driver.mix);
      assert.equal(u.uWeatherWeight.value, driver.weatherWeight);
      assert.equal(pass.variants.size, 4);
    }
  }
  assert.deepEqual(pass.warmMaterials(), materials);
  assert.deepEqual(textures.map(texture => sha(texture.image.data)), bytes);
  assert.deepEqual(textures.map(texture => texture.version), versions);
  assert.equal(one.calls, 0);
  assert.equal(three.calls, 0);
  pass.dispose();
  assert.deepEqual(one.events, [0, 0, 0]);
  assert.deepEqual(three.events, [0, 0, 0]);
});

test('NX279 lazy variants preserve source texels, automatic and manual sharpen and the existing program inputs', t => {
  const pass = createFinalPass2({ profile: 'T1' });
  const three = fixtureDriver(3);
  t.after(() => { pass.dispose(); three.dispose(); });
  const original = pass.material;
  pass.setSize(200, 100);
  pass.autoSharpen(.16);
  pass.setLut(three);
  assert.equal(pass.variants.size, 2);
  assertShader(pass.material, true, 3);
  assert.equal(pass.material.uniforms.uSharpen.value, .16);
  assert.deepEqual(pass.material.uniforms.uSourceTexel.value.toArray(), [.005, .01]);
  pass.setSharpen(.9);
  pass.autoSharpen(0);
  pass.setFxaa(false);
  assert.equal(pass.material.uniforms.uSharpen.value, .25);
  assertShader(pass.material, false, 3);
  pass.setFxaa(true);
  pass.setLut({ ...three, taps: 1 });
  assert.equal(pass.material, original);
  assert.equal(pass.material.uniforms.uSharpen.value, .25);
  assert.equal(pass.variants.size, 3);
});

test('NX279 full-screen geometry is owned per pass and disposal leaves another live pass intact', t => {
  const first = createFinalPass2({ profile: 'T1' }), second = createFinalPass2({ profile: 'T1' });
  t.after(() => { first.dispose(); second.dispose(); });
  const renderer = rendererFixture(), read = { texture: new Texture(), width: 32, height: 16 };
  first.render(renderer, {}, read);
  second.render(renderer, {}, read);
  const [a, b] = renderer.draws.map(draw => draw.mesh.geometry);
  let firstEvents = 0, secondEvents = 0;
  a.addEventListener('dispose', () => firstEvents++);
  b.addEventListener('dispose', () => secondEvents++);
  assert.ok(a !== b, 'each pass must own the geometry it releases');
  assert.deepEqual([...a.attributes.position.array], [-1, 3, 0, -1, -1, 0, 3, -1, 0]);
  assert.deepEqual([...a.attributes.uv.array], [0, 2, 0, 0, 2, 0]);
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
  assert.deepEqual(a.attributes.uv.array, b.attributes.uv.array);
  first.dispose();
  first.dispose();
  assert.equal(firstEvents, 1);
  assert.equal(secondEvents, 0);
  second.render(renderer, {}, read);
  assert.equal(renderer.draws.length, 3);
  assert.equal(renderer.draws.at(-1).mesh.geometry, b);
  assert.equal(second.material.uniforms.uLutA.value, second.lut.textures.a);
  second.dispose();
  second.dispose();
  assert.equal(secondEvents, 1);
});

test('NX279 disposal releases every owned material once and all stale mutators are inert', t => {
  for (const borrowed of [false, true]) {
    const external = watchDriver(fixtureDriver(3));
    const pass = createFinalPass2({ profile: 'T3', ...(borrowed ? { lut: external.driver } : {}) });
    const current = borrowed ? external : watchDriver(pass.lut);
    t.after(() => { pass.dispose(); external.driver.dispose(); if (!borrowed) current.driver.dispose(); });
    const materials = pass.warmMaterials(), events = materials.map(() => 0);
    materials.forEach((material, i) => material.addEventListener('dispose', () => events[i]++));
    const renderer = rendererFixture(), read = { texture: new Texture(), width: 64, height: 32 };
    pass.render(renderer, {}, read);
    const geometry = renderer.draws[0].mesh.geometry;
    let geometryEvents = 0;
    geometry.addEventListener('dispose', () => geometryEvents++);
    pass.dispose();
    const before = passSnapshot(pass);
    const unreadable = { get textures() { throw new Error('stale replacement must not be read'); } };
    pass.setLut(unreadable);
    pass.setLut(external.driver);
    pass.setLut(current.driver);
    pass.setFxaa(!pass.fxaa);
    assert.deepEqual(pass.warmMaterials(), []);
    pass.setSharpen(.24);
    pass.autoSharpen(.12);
    pass.setSize(512, 256);
    pass.render(renderer, {}, read);
    pass.dispose();
    assert.deepEqual(passSnapshot(pass), before);
    assert.equal(pass.variants.size, 0);
    assert.deepEqual(events, [1, 1, 1, 1]);
    assert.equal(geometryEvents, 1);
    assert.equal(current.calls, borrowed ? 0 : 1);
    assert.equal(external.calls, 0);
    assert.equal(renderer.draws.length, 1);
    assert.equal(renderer.targets.length, 1);
  }
});

test('NX279 Provides exports and all profile variant policies remain compatible', () => {
  const source = readFileSync(new URL('../js/gfx/finalpass.js', import.meta.url), 'utf8');
  for (const name of ['createFinalPass2', 'finalVariants']) {
    assert.match(source, new RegExp(`export (?:async )?function ${name}\\(`, 'm'));
  }
  for (const profile of ['T0', 'T1', 'T2M', 'T2', 'T3']) {
    const expected = (profile === 'T2' || profile === 'T3' ? [1, 3] : [1])
      .flatMap(taps => [{ fxaa: false, taps }, { fxaa: true, taps }]);
    assert.deepEqual(finalVariants(profile), expected);
    assert.deepEqual(finalVariants({ id: profile }), expected);
    const pass = createFinalPass2({ profile });
    try {
      assert.equal(pass.isPass, true);
      const materials = pass.warmMaterials();
      assert.equal(materials.length, expected.length);
      for (const variant of expected) assertShader(pass.variants.get(`${variant.fxaa}/${variant.taps}`), variant.fxaa, variant.taps);
    } finally { pass.dispose(); }
  }
});
