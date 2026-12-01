await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the private product uploader and the vendored Three cache verbatim.
// Only the GL boundary is fake; duplicating pixelStorei would hide this regression.
const assets = fs.readFileSync(new URL('../js/assets.js', import.meta.url), 'utf8');
const three = fs.readFileSync(new URL('../lib/three.module.js', import.meta.url), 'utf8');
const split = assets.slice(assets.indexOf('function stepSplit() {'), assets.indexOf('let _bigGap ='));
const cache = three.match(/\tfunction pixelStorei\( name, value \) \{[\s\S]*?\n\t\}/)?.[0];
assert.ok(split.startsWith('function stepSplit() {') && cache, 'real upload/cache functions must exist');

function fixture({ fail = false, lost = false } = {}) {
  const actual = new Map(), parameters = {}, uploads = [], warnings = [], bindings = [];
  let mipmaps = 0;
  const gl = {
    TEXTURE_2D: 0x0de1, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, NONE: 0,
    UNPACK_FLIP_Y_WEBGL: 0x9240, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241,
    UNPACK_COLORSPACE_CONVERSION_WEBGL: 0x9243, BROWSER_DEFAULT_WEBGL: 0x9244,
    UNPACK_ALIGNMENT: 0x0cf5, UNPACK_SKIP_ROWS: 0x0cf3,
    pixelStorei(name, value) { actual.set(name, value); },
    isContextLost() { return lost; },
    texSubImage2D(...args) {
      uploads.push({ args, state: new Map(actual) });
      if (fail) throw new Error('upload failed');
    },
    generateMipmap() { mipmaps++; },
  };
  const state = {
    bindTexture(...args) { bindings.push(args); },
    unbindTexture() { bindings.push(null); },
  };
  const texture = { image: {}, premultiplyAlpha: true, unpackAlignment: 1, generateMipmaps: true };
  const strip = { t: texture, y: 0, W: 64, H: 96, rows: 32 };
  const context = vm.createContext({
    gl, parameters, _strip: strip, NearestFilter: 1003, LinearFilter: 1006,
    console: { warn(...args) { warnings.push(args); } },
    _renderer: { state, getContext: () => gl, properties: { get: () => ({ __webglTexture: 'texture' }) } },
  });
  state.pixelStorei = vm.runInContext(`(${cache})`, context);
  vm.runInContext(split, context);
  const expected = [
    [gl.UNPACK_FLIP_Y_WEBGL, true], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false],
    [gl.UNPACK_ALIGNMENT, 8], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL],
    [gl.UNPACK_SKIP_ROWS, 0],
  ];
  const nextUpload = () => { for (const [name, value] of expected) state.pixelStorei(name, value); };
  nextUpload();
  return { gl, actual, parameters, uploads, warnings, bindings, strip, context, expected,
    nextUpload, step: () => vm.runInContext('stepSplit()', context), mipmaps: () => mipmaps };
}

test('split upload cannot suppress the next Three flipY=true upload', () => {
  const f = fixture();
  f.step();
  assert.equal(f.uploads[0].state.get(f.gl.UNPACK_FLIP_Y_WEBGL), false);
  f.nextUpload();
  assert.equal(f.actual.get(f.gl.UNPACK_FLIP_Y_WEBGL), true, 'next Three upload must restore flipY=true');
  for (const [name, value] of f.expected) assert.equal(f.actual.get(name), value, `next upload state ${name}`);
});

test('interleaved Three uploads retain strip rows, alpha, alignment and colorspace through completion', () => {
  const f = fixture();
  for (const y of [0, 32, 64]) {
    f.step();
    const upload = f.uploads.at(-1);
    assert.deepEqual(upload.args, [f.gl.TEXTURE_2D, 0, 0, y, 64, 32, f.gl.RGBA, f.gl.UNSIGNED_BYTE, f.strip.t.image]);
    for (const [name, value] of [[f.gl.UNPACK_FLIP_Y_WEBGL, false],
      [f.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true], [f.gl.UNPACK_ALIGNMENT, 1],
      [f.gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, f.gl.NONE], [f.gl.UNPACK_SKIP_ROWS, y]]) {
      assert.equal(upload.state.get(name), value, `strip state ${name}`);
    }
    assert.equal(f.actual.get(f.gl.UNPACK_SKIP_ROWS), 0);
    f.nextUpload();
    for (const [name, value] of f.expected) assert.equal(f.actual.get(name), value, `interleaved upload state ${name}`);
  }
  assert.equal(f.context._strip, null);
  assert.equal(f.mipmaps(), 1);
  assert.equal(f.bindings.length, 6);
  assert.equal(f.bindings.at(-1), null);
});

test('failed strip upload resets skipped rows and leaves the next upload coherent', () => {
  const f = fixture({ fail: true });
  f.strip.y = 32;
  f.step();
  assert.equal(f.warnings.length, 1);
  assert.equal(f.actual.get(f.gl.UNPACK_SKIP_ROWS), 0);
  assert.equal(f.bindings.at(-1), null);
  f.nextUpload();
  for (const [name, value] of f.expected) assert.equal(f.actual.get(name), value, `upload after failure state ${name}`);
});

test('lost context abandons the strip without issuing an upload', () => {
  const f = fixture({ lost: true });
  f.step();
  assert.equal(f.context._strip, null);
  assert.equal(f.uploads.length, 0);
  assert.equal(f.mipmaps(), 0);
  for (const [name, value] of f.expected) assert.equal(f.actual.get(name), value);
});
