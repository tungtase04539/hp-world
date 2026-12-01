// XB8a flag-off pins: legacy building, terrain and dormant core patches.
// Hashes in fixtures/gfx_xb8a/base.json were recorded from the unmodified base (noibo 0325efb1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as THREE from '../lib/three.module.js';
import {envSkip} from './helpers/env_gate.mjs';
const base = new URL('../js/horizon_city.js', import.meta.url);
async function shaderHarness(base) {
  let source = await fs.readFile(base, 'utf8');
  source = source.replace("import { TIER } from './device.js';", 'const TIER=0;')
    .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';", "const ASSET_SRC='local', ASSETS_SHA='test';")
    .replaceAll("from 'three'", `from '${new URL('../lib/three.module.js', import.meta.url).href}'`)
    .replaceAll("from './horizon_policy.js'", `from '${new URL('./horizon_policy.js', base).href}'`)
    .replaceAll("from './horizon_silhouette.js'", `from '${new URL('./horizon_silhouette.js', base).href}'`)
    .replaceAll('import.meta.url', JSON.stringify(base.href));
  // Expose the existing closure only inside this in-memory fixture. Runtime never
  // calls its core=true branch; pinning that branch does not claim it is rendered.
  assert.equal(source.split('  fadeMaterial(material);').length, 2);
  source = source.replace('  fadeMaterial(material);', '  world.__xb8aLegacyFade = fadeMaterial;\n  fadeMaterial(material);');
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createHorizonCity;
}
const createHorizonCity = await shaderHarness(base);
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

// Terrain/core pins are identical to pre-XB8a noibo 0325efb1: fadeMaterial and
// the shader patches are unchanged between 0325efb1 and a45ffd4e (the diff of
// js/horizon_city.js touches only look/dispose wiring). They were measured at
// dispatch root 4fa5a1fc (which already contains XB8a), same stub and closure
// capture as the building pins above.
// Raw measurements: XB8a report, commands/shader-base-pins-verified.log.
const legacyExtra = {
  terrain: {
    off: { v: '6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279', f: '2c724e829a8b2d10d98db673f3e3fa5c786b252283d979d100e44fc6fae920d4', key: 'horizon-terrain-v1' },
    cityx: { v: '6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279', f: 'd61d1602c8c8691ffa18da0ee7cf1c561aa2ea4eb05cceb380bf622aef3c8364', key: 'horizon-terrain-v1-cityx' },
  },
  core: {
    off: { v: '6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279', f: 'd6edd38f81c21db3ea76ad36104f7f7ebacce1c4d0cf2858c62236ecee98086f', key: 'horizon-core-v1' },
    cityx: { v: '6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279', f: '04472fbb6ec1a3385e26782b165f517338f7b28638473ab44c3eff04fe2a5e8a', key: 'horizon-core-v1-cityx' },
  },
};
for (const kind of ['terrain', 'core']) {
  test(`flag off: legacy ${kind} vertex+fragment source SHA equals the dispatch base`, () => {
    const world = {}, city = createHorizonCity(new THREE.Scene(), world);
    const material = new THREE.MeshLambertMaterial();
    world.__xb8aLegacyFade(material, kind === 'terrain', kind === 'core');
    const out = {};
    try {
      for (const mode of ['off', 'cityx']) {
        if (mode === 'cityx') city.setCityxHandoff({ uniform: { value: {} }, glsl: 'float cityxNoise(){return 0.;} float cityxFade(vec2 p){return 0.;}\n' });
        const shader = stub(); material.onBeforeCompile(shader);
        out[mode] = { v: sha(shader.vertexShader), f: sha(shader.fragmentShader), key: material.customProgramCacheKey() };
      }
      console.log(`PIN ${kind} ${JSON.stringify(out)}`);
      assert.deepEqual(out, legacyExtra[kind]);
    } finally { material.dispose(); city.dispose(); }
  });
}

test('legacy shaders equal immutable pins and any supplied pre-XB8a archive', async t => {
  const { pathToFileURL } = await import('node:url');
  const requested = process.env.XB8A_PRE_BASE !== undefined;
  let pre = null;
  if (!requested) {
    t.diagnostic('XB8A_PRE_BASE: historical parity unrequested; ' + (envSkip('XB8A_PRE_BASE', {missing:['explicit pre-XB8a source tree'], owner:'XB8a', hint:'set XB8A_PRE_BASE to request archive parity'}) || 'ENV XB8A_PRE_BASE: absent opt-in (owner XB8a)'));
  } else {
    assert.ok(process.env.XB8A_PRE_BASE.trim(), 'XB8A_PRE_BASE: empty explicit source path');
    const file = new URL('js/horizon_city.js', pathToFileURL(process.env.XB8A_PRE_BASE.replace(/\/$/, '') + '/'));
    try { pre = await shaderHarness(file); }
    catch (error) { throw Error('XB8A_PRE_BASE/js/horizon_city.js: ' + error.message); }
  }
  function measure(factory, kind) {
    const world = {}, captured = [], proto = THREE.Material.prototype;
    const previous = Object.getOwnPropertyDescriptor(proto, 'onBeforeCompile');
    let city, material, patch;
    if (kind === 'buildings') {
      Object.defineProperty(proto, 'onBeforeCompile', { configurable: true, get() { return previous.value; }, set(fn) { captured.push({ fn, mat: this }); } });
      try { city = factory(new THREE.Scene(), world); } finally { Object.defineProperty(proto, 'onBeforeCompile', previous); }
      assert.equal(captured.length, 1);
      ({ fn: patch, mat: material } = captured[0]);
    } else {
      city = factory(new THREE.Scene(), world);
      material = new THREE.MeshLambertMaterial();
      world.__xb8aLegacyFade(material, kind === 'terrain', kind === 'core');
      patch = material.onBeforeCompile;
    }
    try {
      const out = {};
      for (const mode of ['off', 'cityx']) {
        if (mode === 'cityx') city.setCityxHandoff({ uniform: { value: {} }, glsl: 'float cityxNoise(){return 0.;} float cityxFade(vec2 p){return 0.;}\n' });
        const shader = stub(); patch.call(material, shader);
        out[mode] = { v: sha(shader.vertexShader), f: sha(shader.fragmentShader), key: material.customProgramCacheKey() };
      }
      return out;
    } finally { material.dispose(); city.dispose?.(); }
  }
  for (const kind of ['buildings', 'terrain', 'core']) {
    const candidate = measure(createHorizonCity, kind);
    const expected = kind === 'buildings' ? pinned.legacy : legacyExtra[kind];
    assert.deepEqual(candidate, expected, kind + ': candidate immutable pins');
    if (pre) {
      const actual = measure(pre, kind);
      assert.deepEqual(actual, candidate, kind + ': pre-XB8a vs candidate');
      assert.deepEqual(actual, expected, kind + ': immutable pins');
      console.log('PRE-XB8A PIN ' + kind + ' ' + JSON.stringify(actual));
    }
  }
});
