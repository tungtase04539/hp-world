import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from '../lib/three.module.js';
import {programSourcesInit} from '../tools/qa/gfx/xb10_programs.mjs';

const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const guard = main.match(/const _parityWarmup = ([^;]+);/)[0];
const start = main.indexOf('const _parityWarmupState =');
const startup = main.slice(start, main.indexOf('// MẤT NGỮ CẢNH', start));

test('FIX2FUFU binds the scene target before async startup only behind all three QA gates', async () => {
  assert.ok(start < main.indexOf('await buildWorld('));
  assert.ok(start < main.indexOf('initTourCamera({'));
  assert.ok(start < main.indexOf('  initAssets('));
  for (const allowed of [false, true]) for (const qa of ['0', '1']) for (const parityActive of [false, true]) {
    let target = null, time = 100;
    const renderer = {info: {programs: []}, properties: {get: () => ({})},
      getRenderTarget: () => target, setRenderTarget: value => {target = value;},
      compileAsync: object => Promise.resolve(object), renderBufferDirect() {},
      outputColorSpace: 'srgb', toneMapping: 5};
    const sceneRT = {width: 320, height: 180, texture: {colorSpace: 'srgb-linear'}};
    const context = vm.createContext({renderer, scenePass: {sceneRT}, params: new URLSearchParams({qa}),
      qaAllowed: () => allowed, performance: {now: () => time++}});
    context.window = context;
    context.__xb10NativeClock = {parityActive, now: () => time++};
    vm.runInContext('(' + programSourcesInit.toString() + ')()', context);
    context.__xb10ObserveRenderer(renderer);
    const state = vm.runInContext(guard + startup + '\n_parityWarmupState', context);
    const enabled = allowed && qa === '1' && parityActive;
    assert.equal(target, enabled ? sceneRT : null);
    if (!enabled) {assert.equal(state, null); context.__xb10ProgramAudit.release(); continue;}
    assert.equal(state.targetBoundAtMs, 100);
    const ordinary = new THREE.Group(); await renderer.compileAsync(ordinary);
    assert.equal(state.firstGlbCompile, null);
    const glb = new THREE.Group(); glb.userData.lodKey = 'assets/lechan.glb';
    const pending = renderer.compileAsync(glb);
    const first = state.firstGlbCompile;
    assert.equal(first.state, 'pending'); assert.equal(first.target.kind, 'sceneRT');
    assert.equal(first.target.colorSpace, 'srgb-linear'); assert.equal(first.startedAtMs, 101);
    await pending;
    assert.equal(first.state, 'complete'); assert.equal(first.completedAtMs, 102);
    renderer.setRenderTarget(null); await renderer.compileAsync(glb);
    assert.equal(state.firstGlbCompile, first); assert.equal(state.glbCompiles.length, 2);
    assert.equal(state.glbCompiles[1].target.kind, 'screen', 'trace reports the actual target without masking a mismatch');
    context.__xb10ProgramAudit.release();
  }
});

test('FIX2FUFU direct landmark idle release resolves once without publishing boot readiness', async () => {
  const lm = fs.readFileSync(new URL('../js/lm/index.js', import.meta.url), 'utf8');
  const begin = lm.indexOf('  let release;');
  const gate = lm.slice(begin, lm.indexOf('  state.pending=', begin));
  const context = vm.createContext({state: {}, performance: {mark: name => marks.push(name)},
    addEventListener: (name, listener) => {assert.equal(name, 'hp3d:boot-ready'); registered = listener;},
    removeEventListener: (name, listener) => {assert.equal(name, 'hp3d:boot-ready'); assert.equal(listener, registered); removals++;},
    dispatchEvent: () => {throw Error('must not publish boot readiness');}});
  const marks = []; let registered, removals = 0;
  const ready = vm.runInContext(gate + '\nready', context);
  assert.equal(typeof context.state.releaseIdle, 'function');
  const parity = main.slice(main.indexOf('if (_parityWarmup) {\n  _parityWarmupState.stage'), main.indexOf('const _warmup = warmupScene('));
  assert.ok(parity.includes('world.lmProc?.releaseIdle?.()'));
  assert.ok(!parity.includes('dispatchEvent'));
  context.state.releaseIdle(); await ready;
  registered(); context.state.releaseIdle();
  assert.deepEqual(marks, ['lm:idle-start']); assert.equal(removals, 1);
});
