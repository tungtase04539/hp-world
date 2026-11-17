import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import defaultFXData, {FX_DATA} from '../js/act3d/fx-data.js';

const dir = new URL('../js/act3d/', import.meta.url);
const source = readFileSync(new URL('fx-data.js', dir), 'utf8');
const fixtureBytes = readFileSync(new URL('./fixtures/nx39/fx-data.base.json', import.meta.url));
const reference = JSON.parse(fixtureBytes);
const provenance = JSON.parse(readFileSync(new URL('./fixtures/nx39/provenance.json', import.meta.url), 'utf8'));

function sameOrderedValue(actual, expected, at = 'FX_DATA') {
  assert.equal(typeof actual, typeof expected, at + ' type');
  if (expected === null || typeof expected !== 'object') {
    assert.ok(Object.is(actual, expected), at + ' value');
    return;
  }
  assert.notEqual(actual, null, at);
  assert.equal(Array.isArray(actual), Array.isArray(expected), at + ' array');
  assert.deepEqual(Object.keys(actual), Object.keys(expected), at + ' keys/order');
  if (Array.isArray(expected)) assert.equal(actual.length, expected.length, at + ' length');
  for (const key of Object.keys(expected)) sameOrderedValue(actual[key], expected[key], at + '.' + key);
}

test('NX39: existing chess source payload remains strictly below 220 KiB', t => {
  // Keep the exact direct-file scope and UTF-8/stat accounting of j13a_allocation.
  let bytes = 0;
  for (const file of readdirSync(dir).filter(file => file.endsWith('.js') && !['shuttle.js','shuttle_anim.js','shuttle_skin.js','shuttle_net.js','shuttle_duo.js'].includes(file))) {
    bytes += Buffer.byteLength(readFileSync(new URL(file, dir), 'utf8'));
  }
  bytes += statSync(new URL('../css/ui3/board3d.css', import.meta.url)).size;
  t.diagnostic('chess source bytes ' + bytes);
  assert.ok(bytes < 220*1024, 'chess source payload ' + bytes + ' must be strictly < ' + 220*1024);
});

test('NX39: named FX_DATA declaration is preserved', () => {
  assert.match(source, /^export const FX_DATA\b/m);
});

test('NX39: default FX_DATA declaration preserves export identity', () => {
  assert.match(source, /^export default FX_DATA;/m);
  assert.strictEqual(defaultFXData, FX_DATA);
});

test('NX39: immutable BASE fixture records the original source', () => {
  assert.equal(provenance.baseCommit, 'dca77711e1e69b6be718d6d58dff08bdc3a9f11c');
  assert.equal(provenance.source.path, 'js/act3d/fx-data.js');
  assert.equal(provenance.source.bytes, 9567);
  assert.equal(provenance.source.sha256, '49f9ed2dc20f0bdb1f2179d19216a9e58d8b83df14c9a956f97d4ba4848ea6df');
  assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'), provenance.serializedSha256);
});

test('NX39: FX_DATA exactly preserves every BASE value and key/array order', () => {
  sameOrderedValue(FX_DATA, reference);
});
