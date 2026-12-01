import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNameTags } from '../../js/net/nametags.js';

test('numeric and argument-block frame times match across camera projection changes', () => {
  const numeric = createNameTags(), block = createNameTags();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.3, 3000);
  const renderer = { copyTextureToTexture() {} };
  for (const c of [camera, ortho]) {
    c.position.set(0, 2, 10); c.lookAt(0, 2, 0); c.updateMatrixWorld();
  }
  try {
    for (let f = 0; f < 150; f++) {
      // Both cached inputs, aspect, orientation and camera kind change after
      // initial visibility; stale projection values change emitted geometry.
      camera.fov = f < 30 ? 55 : 70;
      camera.zoom = f < 60 ? 1 : 1.4;
      camera.aspect = f < 90 ? 16 / 9 : 1;
      camera.rotation.y = f < 120 ? 0 : 0.1;
      camera.updateMatrixWorld();
      const c = f >= 100 && f < 110 ? ortho : camera;
      const dt = [1 / 60, 1 / 30, 0, -0.1, 0.2][f % 5];
      numeric.begin(c, dt);
      block.args[6] = dt; block.begin(c, block.args);
      for (const nt of [numeric, block]) {
        nt.tag(1, 'Nguyễn#1001', 0, 0, 2, 0, 10, false, 17, 25);
        nt.tag(2, 'Lê#1002', 0, 0.5, 2, 0, 10, false, 17, 25);
        nt.end(); nt.mesh.onBeforeRender(renderer);
      }
      const a = numeric.mesh.geometry, b = block.mesh.geometry;
      assert.deepEqual(a.drawRange, b.drawRange);
      assert.deepEqual(a.attributes.position.array, b.attributes.position.array, `frame ${f}`);
      assert.deepEqual(a.attributes.uv.array, b.attributes.uv.array, `UV frame ${f}`);
      assert.equal(numeric.tagCount(), block.tagCount());
    }
  } finally { numeric.dispose(); block.dispose(); }
});

test('projection cache invalidates for fov, zoom and a return from orthographic', () => {
  const nt = createNameTags();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.3, 3000);
  for (const c of [camera, ortho]) {
    c.position.set(0, 2, 10); c.lookAt(0, 2, 0); c.updateMatrixWorld();
  }
  const settle = c => {
    let shown;
    for (let f = 0; f < 45; f++) {
      nt.args[6] = 1 / 60; nt.begin(c, nt.args);
      shown = nt.tag(1, 'Mép Trên#1001', 0, 0, 7.5, 0, 10, false, 17, 25);
      nt.end(); nt.mesh.onBeforeRender({ copyTextureToTexture() {} });
    }
    return shown;
  };
  try {
    assert.equal(settle(camera), false);
    camera.fov = 70;
    assert.equal(settle(camera), true, 'wider fov reveals the tag');
    camera.zoom = 2;
    assert.equal(settle(camera), false, 'zoom hides the tag');
    assert.equal(settle(ortho), true, 'orthographic path does not declutter');
    assert.equal(settle(camera), false, 'perspective projection is restored');
    camera.zoom = 1;
    assert.equal(settle(camera), true);
  } finally { nt.dispose(); }
});
