import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRemoteAvatars } from '../../js/net/remote_avatars.js';
import { MODE } from '../../js/shared/constants.js';
import { packState } from '../../js/shared/quant.js';

test('avatar, shadow and nametag ranges survive queued frames and renderer consumption', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 3000);
  camera.position.set(0, 4, 15); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  const buffers = new Map(), rotated = new Map();
  ra.names([{ netId: 1, name: 'Nguyễn#1001' }, { netId: 2, name: 'Lê#1002' }]);
  for (let id = 1; id <= 2; id++) {
    ra.enter(id, { x: id === 1 ? -2 : 2, z: 0, y: 2, yaw: 0, spd: 0,
      state: packState(MODE.MOTO, 0) }, null, 0);
  }
  try {
    for (let f = 0; f < 48; f++) {
      ra.hide(2, Math.floor(f / 6) % 2 === 1);
      ra.frame(1 / 60, 120 + f * (1000 / 60), camera.position);
      ra.tags.mesh.onBeforeRender({ copyTextureToTexture() {} });
      assert.equal(ra.stats().errors || 0, 0);
      const check = (key, attr, count) => {
        assert.ok(count > 0 && count <= attr.array.length, key);
        assert.deepEqual(attr.updateRanges, [{ start: 0, count }], key);
        const previous = buffers.get(attr);
        if (previous) {
          assert.equal(attr.updateRanges, previous.ranges, `${key}: reuse queue`);
          assert.equal(attr.updateRanges[0], previous.range, `${key}: reuse range`);
          assert.ok(attr.version > previous.version, `${key}: dirty for upload`);
        }
        buffers.set(attr, { ranges: attr.updateRanges, range: attr.updateRanges[0], version: attr.version });
        if (!rotated.has(key)) rotated.set(key, new Set());
        rotated.get(key).add(attr);
        // Three clears this public queue after uploading. Also exercise frames
        // without consumption (hidden/skipped rendering) and all three buffers.
        if (f >= 12 && (f < 24 || f % 2 === 0)) attr.clearUpdateRanges();
      };
      for (const mesh of scene.children) {
        if (!mesh.visible) continue;
        if (mesh === ra.tags.mesh) {
          const vertices = mesh.geometry.drawRange.count / 6 * 4;
          for (const key of ['position', 'uv']) {
            const attr = mesh.geometry.attributes[key];
            check(`tags:${key}`, attr, vertices * attr.itemSize);
          }
        } else if (mesh.instanceMatrix?.data?.hpUpdateRange) {
          const buffer = mesh.instanceMatrix.data;
          check(mesh.name, buffer, mesh.count * buffer.stride);
        }
      }
    }
    assert.deepEqual([...rotated.keys()].sort(), ['mp_bike', 'mp_shadow', 'tags:position', 'tags:uv']);
    for (const [key, seen] of rotated) assert.equal(seen.size, 3, `${key}: all rotating buffers`);
  } finally { ra.dispose(); }
});
