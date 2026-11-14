import * as THREE from 'three';

const DEG = Math.PI / 180;
const PLAYER_SIGHT_SAMPLES = [[0, .15], [0, 1], [0, 1.7], [-.25, 1], [.25, 1]];
export function createInteriorCamera() {
  const camera = new THREE.PerspectiveCamera(43, 16 / 9, .1, 120);
  const target = new THREE.Vector3(), followed = new THREE.Vector3(), offset = new THREE.Vector3(), sight = new THREE.Vector3();
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), faded = new Map();
  let sx, cx, sy, cy, followedCell = null, followedDist = 0, azimuth = 35, pitch = 42, viewX = 0, viewY = 0;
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
    mesh.material = state.original; mesh.castShadow = state.cast; mesh.receiveShadow = state.receive;
    for (const material of state.clones) material.dispose();
    faded.delete(mesh);
  }
  function follow(player, cell, { portrait = false, aspect, insets, focus, dt } = {}) {
    if (disposed) return;
    camera.aspect = aspect ?? camera.aspect;
    const mx = Math.min(1.5, cell.W / 2), mz = Math.min(1.5, cell.D / 2);
    target.set(Math.max(mx, Math.min(cell.W - mx, player.x)), (player.y ?? 0) + 1, Math.max(mz, Math.min(cell.D - mz, player.z)));
    let dist = Math.max(8, Math.min(18, 1.15 * Math.max(cell.W, cell.D))) * (portrait ? 1.2 : 1);
    let fov = 43, fittedX = 0, fittedY = 0;
    // In a narrow corridor, fit a travelling two-thirds window along its
    // length. The near lengthwise view keeps doors and the player readable.
    const lengthFit = portrait && !focus && Math.max(cell.W, cell.D) >= 3 * Math.min(cell.W, cell.D);
    // Only wide displays need the portrait diagonal. Keep smaller boards and
    // the stage at the original azimuth so their lettering stays face-on.
    const fittedAzimuth = lengthFit ? (cell.W >= cell.D ? 78 : 12) : portrait && focus ? 35 + 25 * Math.max(0, Math.min(1, (focus.max.x - focus.min.x - 6) / 4)) : 35;
    const fittedPitch = portrait && (focus || lengthFit) ? 48 : 42;
    sx = Math.sin(fittedAzimuth * DEG); cx = Math.cos(fittedAzimuth * DEG);
    sy = Math.sin(fittedPitch * DEG); cy = Math.cos(fittedPitch * DEG);
    const height = insets?.height ?? globalThis.innerHeight ?? 720, width = insets?.width ?? height * camera.aspect;
    if (focus || lengthFit) {
      if (lengthFit) {
        const alongX = cell.W >= cell.D, length = alongX ? cell.W : cell.D, span = length * 2 / 3;
        const centre = Math.max(span / 2, Math.min(length - span / 2, alongX ? player.x : player.z));
        minX = alongX ? centre - span / 2 : 0; maxX = alongX ? centre + span / 2 : cell.W;
        minZ = alongX ? 0 : centre - span / 2; maxZ = alongX ? cell.D : centre + span / 2;
        minY = player.y ?? 0; maxY = minY + Math.min(cell.H ?? 3, 3);
      } else {
        minX = Math.min(focus.min.x, player.x - 1.5); maxX = Math.max(focus.max.x, player.x + 1.5);
        minY = Math.min(focus.min.y, player.y ?? 0); maxY = Math.max(focus.max.y, (player.y ?? 0) + 2);
        minZ = Math.min(focus.min.z, player.z - 1.5); maxZ = Math.max(focus.max.z, player.z + 1.5);
      }
      target.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      const top = Math.max(0, insets?.top ?? 0), bottom = Math.max(0, insets?.bottom ?? 0), left = Math.max(0, insets?.left ?? 0), right = Math.max(0, insets?.right ?? 0);
      usableX = Math.max(1, width - left - right) / width; usableY = Math.max(1, height - top - bottom) / height;
      const cap = portrait ? 24 : 18, required = fit(43);
      dist = lengthFit ? Math.max(8, required) : Math.max(8, Math.min(cap, Math.max(dist, required)));
      if (!lengthFit && required > cap) {
        let low = 43, high = 65;
        if (cell.W >= 3 * cell.D || cell.D >= 3 * cell.W) high = 46;
        for (let i = 0; i < 32; i++) { const middle = (low + high) / 2; if (fit(middle) > cap) low = middle; else high = middle; }
        fov = high;
        dist = Math.max(dist, fit(fov));
      }
      // Perspective skews a box's projected centre away from its world centre.
      // Keep the eight-corner fit, then centre its actual screen-space union.
      const vertical = Math.tan(fov * DEG / 2), horizontal = vertical * camera.aspect;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        const x = (i & 1 ? maxX : minX) - target.x, y = (i & 2 ? maxY : minY) - target.y, z = (i & 4 ? maxZ : minZ) - target.z;
        const depth = dist - (sx * cy * x + sy * y + cx * cy * z);
        const px = (cx * x - sx * z) / (depth * horizontal), py = (-sx * sy * x + cy * y - cx * sy * z) / (depth * vertical);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      fittedX = (right - left) / 2 + (x0 + x1) * width / 4;
      fittedY = (bottom - top) / 2 - (y0 + y1) * height / 4;
    }
    // Static callers omit dt; the renderer supplies seconds. Entry, room
    // changes and the first standing frame after seated() always snap.
    const blend = followedCell !== cell || dt === undefined ? 1 : -Math.expm1(-Math.max(0, Number.isFinite(dt) ? dt : 0) / .25);
    followedCell = cell;
    followed.lerp(target, blend); followedDist += (dist - followedDist) * blend;
    camera.fov += (fov - camera.fov) * blend; pitch += (fittedPitch - pitch) * blend; azimuth += (fittedAzimuth - azimuth) * blend;
    viewX += (fittedX - viewX) * blend; viewY += (fittedY - viewY) * blend;
    if (focus || lengthFit || Math.abs(viewX) + Math.abs(viewY) > 1e-6) camera.setViewOffset(width, height, viewX, viewY, width, height);
    else camera.clearViewOffset();
    sx = Math.sin(azimuth * DEG); cx = Math.cos(azimuth * DEG); sy = Math.sin(pitch * DEG); cy = Math.cos(pitch * DEG);
    offset.set(sx * cy * followedDist, sy * followedDist, cx * cy * followedDist);
    camera.position.copy(followed).add(offset); camera.lookAt(followed); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  function seated(player) {
    if (disposed) return;
    followedCell = null;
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
      root.updateMatrixWorld(true);
      root.traverseVisible(mesh => {
        if (!mesh.isMesh || !(mesh.userData.nqCutaway || mesh.userData.nqFade)) return;
        const blocksPlayer = box.setFromObject(mesh).containsPoint(camera.position) || PLAYER_SIGHT_SAMPLES.some(([across, y]) => {
          sight.set(player.x + across * camera.matrixWorld.elements[0], (player.y ?? 0) + y, player.z + across * camera.matrixWorld.elements[2]).sub(camera.position);
          ray.near = 0; ray.far = sight.length(); ray.set(camera.position, sight.normalize());
          return ray.intersectObject(mesh, false).some(hit => hit.distance < ray.far - .01);
        });
        if (!blocksPlayer) return;
        occluded.add(mesh);
        if (faded.has(mesh)) return;
        const original = mesh.material, clones = (Array.isArray(original) ? original : [original]).map(material => {
          const copy = material.clone(); copy.opacity = .25; copy.transparent = true; copy.depthWrite = false; copy.needsUpdate = true; return copy;
        });
        faded.set(mesh, { original, clones, cast: mesh.castShadow, receive: mesh.receiveShadow }); mesh.castShadow = mesh.receiveShadow = false; mesh.material = Array.isArray(original) ? clones : clones[0];
      });
    }
    for (const [mesh, state] of faded) if (!occluded.has(mesh)) restore(mesh, state);
  }
  function dispose() { if (disposed) return; disposed = true; for (const [mesh, state] of faded) restore(mesh, state); }
  return Object.freeze({ camera, follow, seated, cutaway, dispose });
}
