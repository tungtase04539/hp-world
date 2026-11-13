import * as THREE from 'three';

const DEG = Math.PI / 180;
export function createInteriorCamera() {
  const camera = new THREE.PerspectiveCamera(43, 16 / 9, .1, 120);
  const target = new THREE.Vector3(), offset = new THREE.Vector3(), sight = new THREE.Vector3();
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), faded = new Map();
  const sx = Math.sin(35 * DEG), cx = Math.cos(35 * DEG), sy = Math.sin(42 * DEG), cy = Math.cos(42 * DEG);
  // Allocate Three's view descriptor once, rather than on the first fitted frame.
  camera.setViewOffset(1280, 720, 0, 0, 1280, 720); camera.clearViewOffset();
  let minX, minY, minZ, maxX, maxY, maxZ, usableX, usableY;
  function fit(vfov) {
    const vertical = Math.tan(vfov * DEG / 2), horizontal = vertical * camera.aspect;
    let distance = 0;
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? maxX : minX) - target.x, y = (i & 2 ? maxY : minY) - target.y, z = (i & 4 ? maxZ : minZ) - target.z;
      const right = cx * x - sx * z, up = -sx * sy * x + cy * y - cx * sy * z;
      const back = sx * cy * x + sy * y + cx * cy * z;
      distance = Math.max(distance, back + Math.abs(right) / (horizontal * usableX), back + Math.abs(up) / (vertical * usableY), back + camera.near);
    }
    return distance;
  }
  let disposed = false;
  function restore(mesh, state) {
    mesh.material = state.original;
    for (const material of state.clones) material.dispose();
    faded.delete(mesh);
  }
  function follow(player, cell, { portrait = false, aspect, insets, focus } = {}) {
    if (disposed) return;
    camera.aspect = aspect ?? camera.aspect;
    const mx = Math.min(1.5, cell.W / 2), mz = Math.min(1.5, cell.D / 2);
    target.set(Math.max(mx, Math.min(cell.W - mx, player.x)), (player.y ?? 0) + 1, Math.max(mz, Math.min(cell.D - mz, player.z)));
    let dist = Math.max(8, Math.min(18, 1.15 * Math.max(cell.W, cell.D))) * (portrait ? 1.2 : 1);
    camera.fov = 43; camera.clearViewOffset();
    if (focus) {
      minX = Math.min(focus.min.x, player.x - 1.5); maxX = Math.max(focus.max.x, player.x + 1.5);
      minY = Math.min(focus.min.y, player.y ?? 0); maxY = Math.max(focus.max.y, (player.y ?? 0) + 2);
      minZ = Math.min(focus.min.z, player.z - 1.5); maxZ = Math.max(focus.max.z, player.z + 1.5);
      target.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      const height = insets?.height ?? globalThis.innerHeight ?? 720, width = insets?.width ?? height * camera.aspect;
      const top = Math.max(0, insets?.top ?? 0), bottom = Math.max(0, insets?.bottom ?? 0), left = Math.max(0, insets?.left ?? 0), right = Math.max(0, insets?.right ?? 0);
      usableX = Math.max(1, width - left - right) / width; usableY = Math.max(1, height - top - bottom) / height;
      // A full-size view with a shifted principal point centres the usable area.
      camera.setViewOffset(width, height, (right - left) / 2, (bottom - top) / 2, width, height);
      const cap = portrait ? 21.6 : 18, required = fit(43);
      dist = Math.max(8, Math.min(cap, Math.max(dist, required)));
      if (required > cap) {
        let low = 43, high = 65;
        for (let i = 0; i < 32; i++) { const middle = (low + high) / 2; if (fit(middle) > cap) low = middle; else high = middle; }
        camera.fov = high;
      }
    }
    offset.set(Math.sin(35 * DEG) * Math.cos(42 * DEG) * dist, Math.sin(42 * DEG) * dist, Math.cos(35 * DEG) * Math.cos(42 * DEG) * dist);
    camera.position.copy(target).add(offset); camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  function seated(player) {
    if (disposed) return;
    camera.clearViewOffset();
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
