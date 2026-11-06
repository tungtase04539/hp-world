import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import * as THREE from '../lib/three.module.js';
import {programSourcesInit} from '../tools/qa/gfx/xb10_programs.mjs';
import {parityProgramSources} from '../tools/qa/gfx/xb10_probe.mjs';

function fixture() {
  const scene = new THREE.Scene(), properties = new WeakMap(), cache = new Map();
  const props = material => {if (!properties.has(material)) properties.set(material, {programs: new Map()}); return properties.get(material);};
  const renderer = {info: {programs: []}, properties: {get: props},
    compileAsync(object) {
      object.traverse(o => {if (o.material) {
        const key = o.material.userData.key || 'shared';
        if (!cache.has(key)) {const p = {program: {}}; cache.set(key, p); renderer.info.programs.push(p);}
        props(o.material).programs.set(key, cache.get(key));
      }});
      return object.userData.failure ? Promise.reject(object.userData.failure) : Promise.resolve();
    },
    renderBufferDirect(_c, _s, _g, material) {props(material).currentProgram = [...props(material).programs.values()][0]; return 42;}};
  const context = vm.createContext({}); context.window = context;
  vm.runInContext('(' + programSourcesInit.toString() + ')()', context); context.__xb10ObserveRenderer(renderer);
  const root = (glb = true, key = 'shared') => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    if (glb) o.userData.lodKey = 'assets/test.glb'; o.material.userData.key = key; scene.add(o); return o;
  };
  return {scene, renderer, root, audit: context.__xb10ProgramAudit, context, first: () => renderer.info.programs[0]};
}

test('FIX2FU only cancelled GLB owners without a live owner or submitted draw are excluded', async () => {
  for (const mode of ['removed', 'abort', 'live-hidden', 'drawn', 'retained', 'shared', 'ordinary-error', 'unknown']) {
    const f = fixture(), o = f.root(mode !== 'unknown');
    if (mode === 'abort' || mode === 'ordinary-error') o.userData.failure = Object.assign(Error('compile cancelled'), {name: mode === 'abort' ? 'AbortError' : 'Error'});
    await f.renderer.compileAsync(o).catch(() => {});
    if (mode === 'drawn') assert.equal(f.renderer.renderBufferDirect(null, null, null, o.material), 42);
    if (mode === 'retained') f.audit.retain(new Set([o.material]));
    if (mode === 'shared') {const shared = f.root(false); await f.renderer.compileAsync(shared); shared.removeFromParent();}
    if (mode === 'live-hidden') o.visible = false;
    else o.removeFromParent();
    const row = f.audit.snapshot(f.scene).get(f.first());
    assert.equal(row.excluded, ['removed', 'abort'].includes(mode), mode);
    assert.equal(row.reason, row.excluded ? 'cancelled-glb-only-no-live-owner-or-draw' : null);
    f.audit.release(); assert.equal(f.context.__xb10ProgramAudit, undefined);
  }
});

test('FIX2FU orphan GLSL stays in raw evidence; another live program with identical source protects the hash', async () => {
  const stages = {vertex: ['vertex'], fragment: ['fragment']}, cancelled = {...stages, ownership: {excluded: true, reason: 'cancelled', owners: []}};
  const kept = {...stages, ownership: {excluded: false}}, other = {vertex: ['other'], fragment: ['fragment']};
  let result = await parityProgramSources({evaluate: async () => [cancelled, other]});
  assert.equal(result.rawPrograms.length, 2); assert.equal(result.programs.length, 1); assert.equal(result.audit.excluded.length, 1);
  result = await parityProgramSources({evaluate: async () => [cancelled, kept, other]});
  assert.equal(result.rawPrograms.length, 2); assert.equal(result.programs.length, 2); assert.equal(result.audit.excluded.length, 0);
  await assert.rejects(parityProgramSources({evaluate: async () => [cancelled]}), /No eligible/);
});

test('FIX2FU unrelated programs created inside GLB compilation retain unknown ownership', async () => {
  const f = fixture(), o = f.root();
  // A synchronous nested renderer compilation can create an environment helper
  // without assigning it to any of the GLB's materials.
  f.audit.release();
  const compile = f.renderer.compileAsync;
  const helper = {program: {}};
  f.renderer.compileAsync = function(object, ...args) {
    const pending = compile.call(this, object, ...args);
    this.info.programs.push(helper); return pending;
  };
  vm.runInContext('(' + programSourcesInit.toString() + ')()', f.context);
  f.context.__xb10ObserveRenderer(f.renderer);
  await f.renderer.compileAsync(o); o.removeFromParent();
  const rows = f.context.__xb10ProgramAudit.snapshot(f.scene);
  assert.equal(rows.get(f.first()).excluded, true, 'the actual cancelled GLB material is eligible');
  assert.equal(rows.get(helper).excluded, false, 'an unrelated new program has no proven GLB owner');
  assert.equal(rows.get(helper).owners.length, 0);
  f.context.__xb10ProgramAudit.release();
});
