import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Matrix4, HalfFloatType, FloatType, RGBAFormat, LinearFilter, NearestFilter } from 'three';
import { createSsrLite, edgeFade } from '../js/gfx/weather/ssr_lite.js';

function fixture(t, { profile = 'T2', cube = false, mip = false, old = { sentinel: 1 } } = {}) {
  let target = old, face = 3, level = 2, draws = 0, completed = 0, mesh;
  const faults = {}, calls = [], validity = [];
  const color = { image: { width: 64, height: 64 } }, depth = {};
  const camera = new PerspectiveCamera(60, 1, .1, 1000);
  camera.position.set(1, 2, 3);
  camera.updateMatrixWorld();
  const renderer = {
    getDrawingBufferSize: v => v.set(color.image.width, color.image.height),
    getRenderTarget: () => target,
    setRenderTarget(next, nextFace = 0, nextLevel = 0) {
      calls.push([next, nextFace, nextLevel]);
      target = next; face = nextFace; level = nextLevel;
      const stage = next === old ? 'restore' : 'bind';
      validity.push([stage, s.uniforms.gfx4d_historyValid.value]);
      faults[stage]?.();
    },
    render(object) {
      draws++; mesh = object;
      validity.push(['render', s.uniforms.gfx4d_historyValid.value]);
      faults.render?.();
      completed++;
    },
  };
  if (cube) renderer.getActiveCubeFace = () => face;
  if (mip) renderer.getActiveMipmapLevel = () => level;
  const s = createSsrLite({ renderer, profile });
  t.after(() => s.dispose());
  return {
    s, color, depth, camera, renderer, faults, calls, validity, old,
    capture: scale => s.capture(color, depth, camera, scale),
    state: () => ({ target, face, level, draws, completed, mesh }),
  };
}

function published(s) {
  const u = s.uniforms;
  return {
    color: u.gfx4d_historyColor.value, depth: u.gfx4d_historyDepth.value,
    scale: u.gfx4d_historyScale.value.toArray(),
    matrices: ['gfx4d_prevView', 'gfx4d_prevVP', 'gfx4d_projection', 'gfx4d_currentView']
      .map(key => u[key].value.toArray()),
  };
}

function assertCamera(s, camera, scale) {
  const u = s.uniforms;
  assert.equal(u.gfx4d_historyValid.value, 1);
  assert.equal(s.info().historyValid, true);
  assert.equal(u.gfx4d_historyColor.value, s.historyTarget.textures[0]);
  assert.equal(u.gfx4d_historyDepth.value, s.historyTarget.textures[1]);
  assert.deepEqual(u.gfx4d_historyScale.value.toArray(), scale);
  const expected = {
    gfx4d_prevView: camera.matrixWorldInverse,
    gfx4d_prevVP: new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    gfx4d_projection: camera.projectionMatrix,
    gfx4d_currentView: camera.matrixWorldInverse,
  };
  for (const [key, matrix] of Object.entries(expected)) {
    for (let i = 0; i < 16; i++) {
      assert.ok(Math.abs(u[key].value.elements[i] - matrix.elements[i]) <= 1e-12, `${key}[${i}]`);
    }
  }
}

function moveCamera(camera) {
  camera.position.set(-7, 5, 11);
  camera.lookAt(2, -1, 0);
  camera.aspect = 2; camera.fov = 43; camera.near = .25; camera.far = 700;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

test('NX282 resized history is invalid after a throwing redraw and recovers', t => {
  const f = fixture(t), { s } = f;
  f.capture();
  assertCamera(s, f.camera, [1, 1]);
  const before = published(s);
  f.color.image.width = 128;
  moveCamera(f.camera);
  const error = new Error('nx282-render');
  f.faults.render = () => { throw error; };
  assert.throws(() => f.capture([.625, .75]), e => e === error);
  assert.equal(s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(s.info().captures, 1);
  assert.equal(f.state().target, f.old);
  assert.equal(f.state().completed, 1);
  assert.deepEqual(published(s), before);
  delete f.faults.render;
  f.capture([.625, .75]);
  assertCamera(s, f.camera, [.625, .75]);
  assert.equal(s.info().captures, 2);
  assert.equal(f.state().draws, 3);
  assert.equal(f.state().completed, 2);
  assert.equal(f.state().target, f.old);
  assert.deepEqual(s.historyTarget.viewport.toArray(), [0, 0, 80, 48]);
});

test('NX282 same-size draw failure invalidates the single reused history texture', t => {
  const f = fixture(t), { s } = f;
  f.capture([.75, .5]);
  const target = s.historyTarget, color = s.historyTexture, depth = target.textures[1];
  const before = published(s), error = new Error('nx282-same-size');
  moveCamera(f.camera);
  f.faults.render = () => { throw error; };
  f.validity.length = 0;
  assert.throws(() => f.capture([.5, .75]), e => e === error);
  assert.equal(s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(s.info().historyValid, false);
  assert.equal(s.info().captures, 1);
  assert.deepEqual(published(s), before);
  assert.deepEqual(f.validity, [['bind', 0], ['render', 0], ['restore', 0]]);
  assert.equal(s.historyTarget, target);
  assert.equal(s.historyTexture, color);
  assert.equal(target.textures[1], depth);
  assert.equal(f.state().target, f.old);
  delete f.faults.render;
  f.capture([.5, .75]);
  assertCamera(s, f.camera, [.5, .75]);
  assert.equal(s.historyTarget, target);
  assert.equal(s.historyTexture, color);
  assert.equal(target.textures[1], depth);
  assert.equal(f.state().draws, 3);
  assert.equal(s.info().captures, 2);
});

test('NX282 history is invalid before a resize reallocates and throws', t => {
  const f = fixture(t), { s } = f;
  f.capture([.75, .5]);
  const target = s.historyTarget, before = published(s), error = new Error('nx282-resize');
  const resize = target.setSize;
  let validDuringResize;
  target.setSize = function (...args) {
    validDuringResize = s.uniforms.gfx4d_historyValid.value;
    resize.apply(this, args);
    throw error;
  };
  f.color.image.width = 128;
  moveCamera(f.camera);
  assert.throws(() => f.capture([.5, .75]), e => e === error);
  assert.equal(validDuringResize, 0);
  assert.equal(s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(s.info().captures, 1);
  assert.equal(f.state().draws, 1);
  assert.equal(f.state().target, f.old);
  assert.deepEqual(published(s), before);
  target.setSize = resize;
  f.capture([.5, .75]);
  assertCamera(s, f.camera, [.5, .75]);
  assert.equal(s.info().captures, 2);
  assert.equal(s.historyTarget, target);
});

for (const initial of [false, true]) {
  for (const stage of ['bind', 'render', 'restore']) {
    test(`NX282 ${initial ? 'initial' : 'subsequent'} ${stage} failure cannot publish history`, t => {
      const f = fixture(t), { s } = f;
      if (!initial) f.capture([.75, .5]);
      const before = published(s), captures = s.info().captures, draws = f.state().draws;
      const error = new Error(`nx282-${stage}`);
      moveCamera(f.camera);
      f.faults[stage] = () => { throw error; };
      f.validity.length = 0;
      assert.throws(() => f.capture([.5, .75]), e => e === error);
      assert.equal(s.uniforms.gfx4d_historyValid.value, 0);
      assert.equal(s.info().historyValid, false);
      assert.equal(s.info().captures, captures);
      assert.deepEqual(published(s), before);
      assert.ok(f.validity.every(([, value]) => value === 0));
      assert.equal(f.state().target, f.old);
      assert.equal(f.state().draws - draws, stage === 'bind' ? 0 : 1);
      delete f.faults[stage];
      f.capture([.5, .75]);
      assertCamera(s, f.camera, [.5, .75]);
      assert.equal(s.info().captures, captures + 1);
    });
  }
}

for (const [cube, mip] of [[true, true], [true, false], [false, true]]) {
  test(`NX282 restores exposed target subresources cube=${cube} mip=${mip}`, t => {
    const f = fixture(t, { cube, mip });
    const expected = [f.old, cube ? 3 : 0, mip ? 2 : 0];
    f.capture();
    assert.deepEqual(f.calls.at(-1), expected);
    const error = new Error('nx282-subresource-render');
    f.faults.render = () => { throw error; };
    assert.throws(() => f.capture(), e => e === error);
    assert.deepEqual(f.calls.at(-1), expected);
    assert.equal(f.state().target, f.old);
    assert.equal(f.state().face, expected[1]);
    assert.equal(f.state().level, expected[2]);
    delete f.faults.render;
    f.faults.bind = () => { throw error; };
    assert.throws(() => f.capture(), e => e === error);
    assert.deepEqual(f.calls.at(-1), expected);
  });
}

test('NX282 failed draw restores the default render target', t => {
  const f = fixture(t, { old: null });
  f.capture();
  const error = new Error('nx282-default-target');
  f.faults.render = () => { throw error; };
  assert.throws(() => f.capture(), e => e === error);
  assert.equal(f.state().target, null);
  assert.equal(f.s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(f.s.info().captures, 1);
});

test('NX282 simultaneous draw and restore failures preserve the primary error and restoration detail', t => {
  const f = fixture(t, { cube: true, mip: true });
  f.capture();
  const before = published(f.s), cause = new Error('nx282-existing-cause');
  const primary = new Error('nx282-render', { cause }), restore = new Error('nx282-restore');
  f.faults.render = () => { throw primary; };
  f.faults.restore = () => { throw restore; };
  assert.throws(() => f.capture(), e => e === primary);
  assert.equal(primary.cause, cause);
  assert.equal(primary.ssrRestoreError, restore);
  assert.equal(f.s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(f.s.info().captures, 1);
  assert.deepEqual(published(f.s), before);
  assert.deepEqual(f.calls.at(-1), [f.old, 3, 2]);
  delete f.faults.render; delete f.faults.restore;
  f.capture();
  assertCamera(f.s, f.camera, [1, 1]);
  assert.equal(f.s.info().captures, 2);
});

test('NX282 falsy and frozen draw errors still propagate when restoration fails', t => {
  const f = fixture(t);
  f.capture();
  const frozen = Object.freeze(new Error('nx282-frozen'));
  for (const primary of [undefined, null, false, 0, '', frozen]) {
    f.faults.render = () => { throw primary; };
    f.faults.restore = () => { throw new Error('nx282-secondary'); };
    assert.throws(() => f.capture(), e => Object.is(e, primary));
    assert.equal(f.s.uniforms.gfx4d_historyValid.value, 0);
    assert.equal(f.s.info().captures, 1);
  }
});

test('NX282 successful captures retain formats, rectangles, one draw and texture identities', t => {
  const f = fixture(t, { profile: 'T3' }), { s } = f;
  f.color.image.width = 101; f.color.image.height = 67;
  f.capture({ x: .75, y: .5 });
  const target = s.historyTarget, textures = [...target.textures];
  assert.equal(target.textures.length, 2);
  assert.equal(target.depthBuffer, false);
  assert.deepEqual(target.textures.map(x => x.type), [HalfFloatType, FloatType]);
  assert.deepEqual(target.textures.map(x => x.format), [RGBAFormat, RGBAFormat]);
  assert.deepEqual(target.textures.map(x => x.minFilter), [LinearFilter, NearestFilter]);
  assert.deepEqual(target.textures.map(x => x.magFilter), [LinearFilter, NearestFilter]);
  assert.deepEqual(target.viewport.toArray(), [0, 0, 75, 33]);
  assert.deepEqual(target.scissor.toArray(), target.viewport.toArray());
  assert.equal(target.scissorTest, true);
  assertCamera(s, f.camera, [75 / 101, 33 / 67]);
  assert.deepEqual(s.material.uniforms.gfx4d_captureScale.value.toArray(), [75 / 101, 33 / 67]);
  assert.deepEqual(s.material.uniforms.gfx4d_captureTexel.value.toArray(), [1 / 101, 1 / 67]);
  assert.equal(s.material.uniforms.gfx4d_sceneColor.value, f.color);
  assert.equal(s.material.uniforms.gfx4d_sceneDepth.value, f.depth);
  f.capture([.5, .75]);
  assert.equal(s.historyTarget, target);
  for (let i = 0; i < 2; i++) assert.equal(target.textures[i], textures[i]);
  assert.equal(f.state().draws, 2);
  assert.equal(f.state().completed, 2);
  assert.deepEqual(s.info(), { profile: 'T3', enabled: true, steps: 16, resolutionScale: 1, qaOn: false,
    captures: 2, drawCallsPerCapture: 1, width: 101, height: 67, historyValid: true });
});

test('NX282 profile gates, edge fade and disposed captures retain their contracts', t => {
  const loc = globalThis.location, saved = { search: loc.search, hostname: loc.hostname };
  t.after(() => Object.assign(loc, saved));
  loc.search = ''; loc.hostname = 'localhost';
  const poison = new Proxy({}, { get() { throw new Error('nx282-disabled-renderer'); } });
  for (const profile of ['T2M', 'T1', 'T0']) {
    const s = createSsrLite({ renderer: poison, profile });
    assert.equal(s.enabled, false);
    s.capture(null, null, null); s.dispose(); s.dispose(); s.capture(null, null, null);
    assert.equal(s.material, null); assert.equal(s.historyTarget, null);
    assert.equal(s.info().captures, 0); assert.equal(s.info().steps, 0);
    assert.equal(s.uniforms.gfx4d_historyValid.value, 0);
  }
  const f = fixture(t);
  assert.equal(f.s.info().steps, 8);
  f.capture();
  let targets = 0, materials = 0, quads = 0;
  f.s.historyTarget.addEventListener('dispose', () => targets++);
  f.s.material.addEventListener('dispose', () => materials++);
  const geometry = f.state().mesh.geometry, onDispose = () => quads++;
  geometry.addEventListener('dispose', onDispose);
  t.after(() => geometry.removeEventListener('dispose', onDispose));
  f.s.dispose(); f.s.dispose(); f.s.capture(null, null, null);
  assert.deepEqual([targets, materials, quads], [1, 1, 1]);
  assert.equal(f.s.uniforms.gfx4d_historyValid.value, 0);
  assert.equal(f.s.uniforms.gfx4d_historyColor.value, null);
  assert.equal(f.s.uniforms.gfx4d_historyDepth.value, null);
  assert.equal(f.state().draws, 1); assert.equal(f.s.info().captures, 1);
  loc.search = '?ssr=on';
  const qa = fixture(t, { profile: 'T2M' });
  assert.equal(qa.s.enabled, true); assert.equal(qa.s.info().steps, 4);
  qa.capture([.75, .5]);
  assert.equal(qa.s.historyTarget.width, 32); assert.equal(qa.s.historyTarget.height, 32);
  assertCamera(qa.s, qa.camera, [.75, .5]);
  loc.hostname = 'public.invalid';
  const off = createSsrLite({ renderer: poison, profile: 'T2M' });
  assert.equal(off.enabled, false); off.capture(null, null, null); off.dispose();
  for (const x of [0, .04, .08, .92, .96, 1]) assert.equal(edgeFade([x, .5]), 0);
  assert.equal(edgeFade([.16, .5]), 1);
  assert.equal(edgeFade([.5, .5]), 1);
});
