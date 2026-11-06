import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const source = fs.readFileSync(process.env.WORLD_FIX2_SOURCE || new URL('../js/world.js', import.meta.url), 'utf8');
const sha = text => createHash('sha256').update(text).digest('hex');
const helper = source.match(/function lightboxSign\([\s\S]*?\n\}(?=\nexport function texCacheStats)/)?.[0];
function fixture() {
  assert.ok(helper, 'lightboxSign helper must exist');
  const commands = [];
  const ctx = {};
  for (const op of ['fillRect', 'translate', 'scale', 'fillText']) ctx[op] = function (...args) {
    commands.push({ op, args, fillStyle: this.fillStyle, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline });
  };
  const document = { createElement: tag => { assert.equal(tag, 'canvas'); return { getContext: () => ctx }; } };
  class CanvasTexture { constructor(image) { this.image = image; this.repeat = { set: (x, y) => { this.rep = [x, y]; } }; this.offset = { set: (x, y) => { this.off = [x, y]; } }; } dispose() { this.disposed = true; } }
  class Color { constructor(css) { this.css = css; } multiplyScalar(scale) { this.scale = scale; return this; } }
  const build = vm.runInNewContext('(' + helper + ')', { document, THREE: { CanvasTexture, Color } });
  const scene = {}, parent = { parent: scene }, world = {};
  const uv = { count: 4, getX: i => [.125, .375, .125, .375][i], getY: i => [.5, .5, .25, .25][i] };
  const map = { image: { width: 2048, height: 1024 }, colorSpace: 'srgb', anisotropy: 8 };
  const original = { map, clone() {
    const listeners = {};
    return { map, addEventListener: (key, fn) => { listeners[key] = fn; }, dispose: () => listeners.dispose() };
  } };
  const mesh = () => ({ parent, material: original, geometry: { attributes: { uv } } });
  return { commands, build, scene, parent, world, original, mesh };
}

test('FIX2 masks paint black background and white text in the existing atlas layout', () => {
  for (const [text, fg, px, inset, name] of [
    ['CÔNG TY VẬN TẢI BIỂN', '#ffffff', 50, 26, 'bcSign'],
    ['ATM', '#f6e7c1', 60, 24, 'cbSign'],
    ['BỆNH VIỆN QUỐC TẾ', '#f6e7c1', 46, 26, 'tbSign'],
  ]) {
    const f = fixture(), mesh = f.mesh();
    f.build(mesh, text, fg, px, inset, f.world, f.scene);
    const [bg, scale, letters] = f.commands;
    assert.deepEqual([bg.op, bg.fillStyle, ...bg.args], ['fillRect', '#000000', 0, 0, 1024, 168]);
    assert.deepEqual(scale.args, [2, 2]);
    assert.deepEqual([mesh.material.emissiveMap.rep, mesh.material.emissiveMap.off], [[4, 4], [-.5, -1]], 'mask UV maps the sign rect of the atlas');
    assert.equal(letters.fillStyle, '#ffffff');
    // Compare the actual original callback's text command, not a second layout formula.
    const definition = source.match(new RegExp('const ' + name + ' = _cells.memo\\([\\s\\S]*?\\n\\}\\)\\);'))[0];
    const draw = definition.match(/map: makeTex\(512, 84, (\(g, w, h\) => \{[\s\S]*?\n  \})/)[1];
    const calls = [], g = { fillRect() {}, fillText(...args) { calls.push({ args, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline }); } };
    vm.runInNewContext('(' + draw + ')', { txt: text, bg: '#000000', fg, px })(g, 512, 84);
    assert.deepEqual({ args: letters.args, font: letters.font, textAlign: letters.textAlign, textBaseline: letters.textBaseline }, calls[0]);
    assert.equal(mesh.material.map, f.original.map);
    assert.equal(mesh.material.emissiveIntensity, 0, 'daytime has no extra radiance');
    assert.equal(f.original.emissiveMap, undefined, 'memoised material is immutable');
  }
});

test('FIX2 sign registry unregisters disposed materials across 100 cell reloads', () => {
  const f = fixture();
  for (let reload = 0; reload < 100; reload++) {
    const batch = Array.from({ length: 3 }, () => f.mesh());
    for (const mesh of batch) f.build(mesh, 'ATM', '#f6e7c1', 60, 24, f.world, f.scene);
    assert.equal(f.world.signMats.length, 3);
    for (const mesh of batch) { mesh.material.dispose(); assert.equal(mesh.material.emissiveMap.disposed, true); }
    assert.equal(f.world.signMats.length, 0, 'no retained registration after disposal');
  }
  f.parent.parent = null;
  f.build(f.mesh(), 'ATM', '#f6e7c1', 60, 24, f.world, f.scene);
  assert.equal(f.world.signMats.length, 0, 'removed cell is never registered');
});

test('FIX2 preserves every byte of the three memoised sign helpers and keys', () => {
  for (const [name, hash] of Object.entries({
    bcSign: 'eda6b82ab86c5d970c29617528cfd5a2c85a3ea427c913a60312a4222365b2ba',
    cbSign: '84418fa667212e673e446cd95ae0d687e3c1959aba937b3705a0e72764fe9660',
    tbSign: '67173c09c9458266a1bb0b2e1abb59a978c80c68c63cd29aa52d733a609e24cd',
  })) {
    const definition = source.match(new RegExp('const ' + name + ' = _cells.memo\\([\\s\\S]*?\\n\\}\\)\\);'));
    assert.ok(definition, name + ' anchor moved');
    assert.equal(sha(definition[0]), hash, name + ' memo body/key changed');
  }
});

test('FIX2 only the three target meshes enter the existing signMats hook after packing', () => {
  assert.ok(helper, 'lightboxSign helper must exist');
  const registrations = [...source.matchAll(/signLightboxes\.push\(\[\w+, '([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(registrations, ['CÔNG TY VẬN TẢI BIỂN', 'BỆNH VIỆN QUỐC TẾ', 'ATM']);
  assert.ok(source.indexOf('for (const args of signLightboxes)') > source.indexOf('world.cellSink = _cells.commit('));
  assert.match(helper, /world\.signMats/);
  assert.doesNotMatch(helper, /facadeMats|Math\.random/);
});
