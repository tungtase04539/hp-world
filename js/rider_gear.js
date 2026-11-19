// HELMET1: moving head sockets share one vehicle-material draw per scene/LOD.
// The owning rig remains the source of seated state and of socket visibility.
import * as THREE from 'three';

const scenes = new WeakMap();
const matrix = new THREE.Matrix4(), inverse = new THREE.Matrix4();

function allocate(batch, capacity) {
  const source = batch.source, geometry = new THREE.BufferGeometry();
  geometry.index = source.geometry.index;
  geometry.attributes = { ...source.geometry.attributes };
  geometry.boundingSphere = source.geometry.boundingSphere;
  geometry.boundingBox = source.geometry.boundingBox;
  geometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1));
  for (const name of ['aShirt', 'aShirt2'])
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3));
  const mesh = new THREE.InstancedMesh(geometry, source.material, capacity);
  mesh.name = 'rider-gear-batch'; mesh.userData.dyn = true; mesh.userData.noCull = true;
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color()); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  batch.mesh?.removeFromParent(); batch.mesh?.dispose(); batch.mesh?.geometry.dispose();
  batch.mesh = mesh; batch.capacity = capacity; batch.scene.add(mesh);
}

function manager(scene) {
  if (scenes.has(scene)) return scenes.get(scene);
  const batches = new Map(), previous = scene.onBeforeRender;
  const ctl = { batches };
  scene.onBeforeRender = function (...args) {
    previous?.apply(this, args);
    const camera = args[2];
    inverse.copy(scene.matrixWorld).invert();
    for (const batch of batches.values()) {
      let count = 0;
      if (batch.rows.size > batch.capacity) allocate(batch, 2 ** Math.ceil(Math.log2(batch.rows.size)));
      for (const row of batch.rows) {
        let parent = row.mesh, visible = true;
        while (parent && parent !== scene) { if (!parent.visible) { visible = false; break; } parent = parent.parent; }
        if (!visible || parent !== scene || (camera && !(row.layers & camera.layers.mask))) continue;
        row.mesh.onBeforeRender(); // preserve reduced-motion/settle behaviour
        matrix.copy(inverse).multiply(row.mesh.matrixWorld);
        batch.mesh.setMatrixAt(count, matrix);
        const color = row.mesh.instanceColor.array, colors = batch.mesh.instanceColor.array, offset = count * 3;
        colors[offset] = color[0]; colors[offset + 1] = color[1]; colors[offset + 2] = color[2];
        count++;
      }
      batch.mesh.count = count; batch.mesh.visible = count > 0;
      batch.mesh.instanceMatrix.needsUpdate = true; batch.mesh.instanceColor.needsUpdate = true;
      batch.mesh.updateMatrixWorld(true);
    }
  };
  scenes.set(scene, ctl); return ctl;
}

export function batchRiderGear(actor, mesh) {
  const row = { mesh, layers: mesh.layers.mask }, watched = new Set();
  let owner = null, batch = null, dead = false;
  function leave() {
    if (!batch) return;
    batch.rows.delete(row);
    if (!batch.rows.size) {
      batch.mesh.removeFromParent(); batch.mesh.dispose(); batch.mesh.geometry.dispose();
      owner.batches.delete(mesh.geometry);
    }
    batch = owner = null; mesh.layers.mask = row.layers;
  }
  function bind() {
    if (dead) return;
    let scene = actor;
    while (scene && !scene.isScene) {
      if (!watched.has(scene)) { watched.add(scene); scene.addEventListener('added', bind); }
      scene = scene.parent;
    }
    if (!scene || batch?.scene === scene) return;
    leave(); owner = manager(scene); batch = owner.batches.get(mesh.geometry);
    if (!batch) {
      batch = { scene, source: mesh, rows: new Set(), capacity: 64, mesh: null };
      allocate(batch, batch.capacity); owner.batches.set(mesh.geometry, batch);
    }
    batch.rows.add(row);
    // Keep the socket/mesh for fit, wardrobe and lifecycle APIs, but render it
    // only through the shared batch (no per-rider draw, no static-culler entry).
    mesh.layers.mask = 0;
  }
  bind();
  return { bind, dispose() { if (dead) return; dead = true; leave(); for (const o of watched) o.removeEventListener('added', bind); watched.clear(); } };
}
