import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkReleaseAssetRefs } from '../../tools/release_asset_refs.mjs';

test('RG2F XD6 prose ending at the keyframe asset token defers visibly', () => {
  const from = 'content/gfx/design_src/XD6/data/xd6_look.json', to = 'assets/keyframe_sheet.svg';
  const source = fs.readFileSync(new URL('../../' + from, import.meta.url), 'utf8');
  assert.ok(JSON.parse(source).lut.referenceFrames.endsWith(to), 'use the real terminal-token prose');
  const result = checkReleaseAssetRefs(new Map([[from, source]]), new Set([from]));
  assert.deepEqual(result.missing, []);
  assert.ok(result.deferred.includes(to), 'the omitted design asset must remain visible as deferred');
});

test('RG2F an XD6 string exactly equal to the asset token remains missing', () => {
  const from = 'content/gfx/design_src/XD6/data/xd6_look.json', to = 'assets/keyframe_sheet.svg';
  const source = JSON.stringify({lut: {referenceFrames: to}});
  const result = checkReleaseAssetRefs(new Map([[from, source]]), new Set([from]));
  assert.deepEqual(result.missing, [from + ' → ' + to + ' không có trong bản dựng']);
  assert.deepEqual(result.deferred, []);
});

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

test('NPCM never defers a ready body, an unplanned body catalog, a removed guard or another caller', () => {
  const bridge='js/npc80/npcm_bridge.js',bodies='content/v2/npcm/bodies.json',assets='content/v2/npcm/assets.json';
  const guard="if(!bodies.bodies.some(row=>row.status==='ready')){status='no-assets';return;}";
  const source=`async function boot(){${guard}const assets=await rawRead('${assets}');}`;
  const check=(rows,paths,code=source,extra=[])=>checkReleaseAssetRefs(new Map([[bridge,code],[bodies,JSON.stringify({schema:'npcm-bodies/1',bodies:rows})],...extra]),new Set(paths));
  for(const result of [
    check([{status:'ready'}],[bridge,bodies]),
    check([], [bridge]),
    check([], [bridge,bodies],source.replace(guard,'')),
    check([], [bridge,bodies],source,[['js/other.js',`fetch('${assets}')`]]),
  ]) {
    assert.ok(result.missing.some(e=>e.startsWith(bridge+' → '+assets)));
    assert.ok(!result.deferred.includes(assets));
  }
});
