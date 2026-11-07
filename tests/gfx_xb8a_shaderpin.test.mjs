// XB8a flag-off pin: the legacy horizon building material patch must stay byte-identical.
// Hashes in fixtures/gfx_xb8a/base.json were recorded from the unmodified base (noibo 0325efb1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as THREE from '../lib/three.module.js';
const base = new URL('../js/horizon_city.js', import.meta.url);
let source = await fs.readFile(base, 'utf8');
source = source.replace("import { TIER } from './device.js';", 'const TIER=0;')
  .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';", "const ASSET_SRC='local', ASSETS_SHA='test';")
  .replaceAll("from 'three'", `from '${new URL('../lib/three.module.js', import.meta.url).href}'`)
  .replaceAll("from './horizon_policy.js'", `from '${new URL('../js/horizon_policy.js', import.meta.url).href}'`)
  .replaceAll("from './horizon_silhouette.js'", `from '${new URL('../js/horizon_silhouette.js', import.meta.url).href}'`)
  .replaceAll('import.meta.url', JSON.stringify(base.href));
const { createHorizonCity } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const pinned = JSON.parse(await fs.readFile(new URL('./fixtures/gfx_xb8a/base.json', import.meta.url), 'utf8'));
const sha = s => createHash('sha256').update(s).digest('hex');
const stub = () => ({ uniforms: {}, vertexShader: '#include <common>\nvoid main(){\n#include <worldpos_vertex>\n}', fragmentShader: '#include <common>\nvoid main(){\n#include <alphatest_fragment>\n#include <emissivemap_fragment>\n#include <fog_fragment>\n}' });

test('flag off: legacy building material vertex+fragment source SHA equals the pinned base', () => {
  const captured = [], proto = THREE.Material.prototype, previous = Object.getOwnPropertyDescriptor(proto, 'onBeforeCompile');
  Object.defineProperty(proto, 'onBeforeCompile', { configurable: true, get() { return previous.value; }, set(fn) { captured.push({ fn, mat: this }); } });
  let city;
  try { city = createHorizonCity(new THREE.Scene(), {}); } finally { Object.defineProperty(proto, 'onBeforeCompile', previous); }
  assert.equal(captured.length, 1, 'exactly one legacy building material patch');
  const { fn, mat } = captured[0];
  const out = {};
  const off = stub(); fn.call(mat, off);
  out.off = { v: sha(off.vertexShader), f: sha(off.fragmentShader), key: mat.customProgramCacheKey() };
  city.setCityxHandoff({ uniform: { value: {} }, glsl: 'float cityxNoise(){return 0.;} float cityxFade(vec2 p){return 0.;}\n' });
  const on = stub(); fn.call(mat, on);
  out.cityx = { v: sha(on.vertexShader), f: sha(on.fragmentShader), key: mat.customProgramCacheKey() };
  console.log('PIN ' + JSON.stringify(out));
  assert.deepEqual(out, pinned.legacy);
});
