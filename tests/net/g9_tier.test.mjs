// Uses the existing Three/world/device test loader. Buffer evidence is not a
// substitute for the host's real-GPU shader/frames/draw-call gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRemoteAvatars, decodeAppearance, encodeAppearance} from '../../js/net/remote_avatars.js';
import {BIKE_PAINT} from '../../js/models_kit.js';
import {TIERS, withVehicleTier} from '../../js/shared/economy.js';
import {MODE, SFLAG} from '../../js/shared/constants.js';
import {packState} from '../../js/shared/quant.js';

function render(paint, vehicleTier = 0, {v2 = true, flags = 0, far = false} = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16/9, .3, 3000);
  camera.position.set(0, 10, 30); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({scene, camera, tier: 3, surfaceY: () => 0, v2});
  const appearance = withVehicleTier(encodeAppearance({seed: 7, paint}), vehicleTier);
  ra.enter(1, {x: far ? 80 : 0, z: 0, y: 0, yaw: 0, spd: 0, state: packState(MODE.MOTO, flags)}, appearance, 0);
  for (let i = 0; i < 10; i++) ra.frame(1/60, 200 + i * 16.7, camera.position);
  const mesh = ra.meshes.find(mesh => mesh.name === (flags ? 'mp_car' : far ? 'mp_bike_far' : 'mp_bike'));
  assert.ok(mesh?.count, 'vehicle actually entered the buffer under test');
  const color = [0,1,2].map(i => mesh.instanceColor.data.array[16+i]);
  const style = mesh.geometry.getAttribute('aFleetTier')?.getX(0);
  const result = {color, style, draws: ra.stats().drawCalls, material: mesh.material};
  ra.dispose(); return result;
}
const close = (a,b) => a.forEach((n,i) => assert.ok(Math.abs(n-b[i]) < 1e-6, `${a} != ${b}`));

test('G9FU tier 0 equals legacy paint for all 12 BIKE_PAINT entries, in both paint paths and far LOD', () => {
  assert.equal(BIKE_PAINT.length, 12);
  for (let paint = 0; paint < BIKE_PAINT.length; paint++) {
    const bytes = withVehicleTier(encodeAppearance({paint}), 0);
    assert.equal(decodeAppearance(bytes, {v2: true}).paint, BIKE_PAINT[paint]);
    for (const path of [{}, {far: true}, {flags: SFLAG.CARGO}]) {
      const legacy = render(paint, 0, {...path, v2: false}), enabled = render(paint, 0, path);
      close(enabled.color, legacy.color);
      const c = new THREE.Color(BIKE_PAINT[paint]); close(enabled.color, [c.r,c.g,c.b]);
      assert.equal(enabled.style, -1, 'tier 0 never overrides metalness/emissive');
      assert.equal(enabled.draws, legacy.draws, 'same instance groups on the CPU');
    }
  }
});

test('G9FU high bits preserve six paint bits; positive tiers change only the vehicle instance style', () => {
  for (const tier of [1,2,3]) for (const path of [{}, {far: true}, {flags: SFLAG.CARGO}]) {
    const rendered = render(7, tier, path), c = new THREE.Color(TIERS[tier].color);
    close(rendered.color, [c.r,c.g,c.b]); assert.equal(rendered.style, tier);
  }
  const bytes = withVehicleTier(encodeAppearance({paint: 11}), 2);
  assert.equal(decodeAppearance(bytes, {v2: true}).paint, BIKE_PAINT[11]);
  assert.equal(decodeAppearance(bytes, {v2: true}).vehicleTier, 2);
  assert.equal(decodeAppearance(bytes, {v2: false}).vehicleTier, 0);
  assert.equal(render(7, 0, {v2: false}).style, undefined);
});
