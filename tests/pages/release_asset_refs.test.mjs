import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReleaseAssetRefs } from '../../tools/release_asset_refs.mjs';

test('release gate catches runtime images/catalog fetches outside the ESM graph', () => {
  const text = new Map([
    ['js/unreached.js', 'img.src="assets/uikit/absent.svg";fetch("content/absent.json")'],
    ['content/catalog.json', '{"image":"assets/art/missing.webp"}'],
    ['css/a.css', 'body{background:url(assets/missing.png)}'],
  ]);
  const r = checkReleaseAssetRefs(text, new Set());
  assert.equal(r.missing.length, 4);
  assert.ok(r.missing.some(s => s.includes('content/absent.json')));
});
test('split originals, lite files and query/hash URLs resolve against exact release paths', () => {
  const text = new Map([['js/a.js', 'const a="assets/a.glb?v=sha",b="assets_lite/a.glb",c="/assets/icon.svg#x";']]);
  assert.deepEqual(checkReleaseAssetRefs(text, new Set(['assets/a.glb.part0','assets_lite/a.glb','assets/icon.svg'])).missing, []);
  assert.equal(checkReleaseAssetRefs(text, new Set(['assets/a.glb.part0','assets/icon.svg'])).missing.length, 1);
});
test('only explicit blocked models and an internal audio catalog can be deferred', () => {
  const text = new Map([['js/audio_catalog.js', 'const a="assets/removed.glb",b="assets_lite/removed.glb",c="assets/audio/voice/pilot.ogg",d="assets_lite/audio/voice/pilot.ogg";']]);
  const options = { ipRemoved:new Set(['assets/removed.glb']), internalAudio:true };
  const r = checkReleaseAssetRefs(text, new Set(), options);
  assert.deepEqual(r.missing, []); assert.equal(r.deferred.length, 2);
  assert.equal(checkReleaseAssetRefs(text, new Set(), {ipRemoved:options.ipRemoved}).missing.length, 2);
  assert.equal(checkReleaseAssetRefs(new Map([['js/runtime.js','fetch("assets/audio/absent.ogg")']]),new Set(),options).missing.length,1);
});
