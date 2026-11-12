import * as THREE from 'three';

const DEG = Math.PI / 180;
export function createInteriorCamera() {
  const camera = new THREE.PerspectiveCamera(43, 16 / 9, .1, 120);
  const target = new THREE.Vector3(), offset = new THREE.Vector3(), sight = new THREE.Vector3();
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), faded = new Map();
  let disposed = false;
  function restore(mesh, state) {
    mesh.material = state.original;
    for (const material of state.clones) material.dispose();
    faded.delete(mesh);
  }
  function follow(player, cell, { portrait = false } = {}) {
    if (disposed) return;
    const mx = Math.min(1.5, cell.W / 2), mz = Math.min(1.5, cell.D / 2);
    target.set(Math.max(mx, Math.min(cell.W - mx, player.x)), (player.y ?? 0) + 1, Math.max(mz, Math.min(cell.D - mz, player.z)));
    const dist = Math.max(8, Math.min(18, 1.15 * Math.max(cell.W, cell.D))) * (portrait ? 1.2 : 1);
    offset.set(Math.sin(35 * DEG) * Math.cos(42 * DEG) * dist, Math.sin(42 * DEG) * dist, Math.cos(35 * DEG) * Math.cos(42 * DEG) * dist);
    camera.fov = 43; camera.position.copy(target).add(offset); camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  function seated(player) {
    if (disposed) return;
    const yaw = (player.yaw ?? 0) * DEG;
    camera.fov = 55; camera.position.set(player.x, (player.y ?? 0) + 1.15, player.z);
    target.set(player.x + Math.sin(yaw) * 2, camera.position.y, player.z + Math.cos(yaw) * 2);
    camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  function cutaway(root, player) {
    if (disposed) return;
    const occluded = new Set();
    if (root && player) {
      root.updateMatrixWorld(true); sight.set(player.x, (player.y ?? 0) + 1, player.z).sub(camera.position);
      ray.near = 0; ray.far = sight.length(); ray.set(camera.position, sight.normalize());
      root.traverseVisible(mesh => {
        if (!mesh.isMesh || !(mesh.userData.nqCutaway || mesh.userData.nqFade)) return;
        if (!box.setFromObject(mesh).containsPoint(camera.position) && !ray.intersectObject(mesh, false).some(hit => hit.distance < ray.far - .01)) return;
        occluded.add(mesh);
        if (faded.has(mesh)) return;
        const original = mesh.material, clones = (Array.isArray(original) ? original : [original]).map(material => {
          const copy = material.clone(); copy.opacity = .25; copy.transparent = true; copy.depthWrite = false; copy.needsUpdate = true; return copy;
        });
        faded.set(mesh, { original, clones }); mesh.material = Array.isArray(original) ? clones : clones[0];
      });
    }
    for (const [mesh, state] of faded) if (!occluded.has(mesh)) restore(mesh, state);
  }
  function dispose() { if (disposed) return; disposed = true; for (const [mesh, state] of faded) restore(mesh, state); }
  return Object.freeze({ camera, follow, seated, cutaway, dispose });
}
