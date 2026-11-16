// Independent CPU skinning and outward ray parity, following NPCIDLE2's
// hand/body gate. No renderer, network, source-clip assumptions or pose solver.
import * as THREE from '../../lib/three.module.js';
import { pinnedAsset } from './extract_n1_idle.mjs';
import { readGlb } from '../lib/glb_io.mjs';
import { accessorData } from '../npc4_lite_geom.mjs';
const cache = new Map();
async function geometry(file) {
  if (!cache.has(file)) cache.set(file, (async () => {
    const glb = readGlb(pinnedAsset(file)), j = glb.json, primitive = j.meshes[0].primitives[0], skin = j.skins[0];
    const [positions, indices, joints, weights, ibm] = await Promise.all([
      primitive.attributes.POSITION, primitive.indices, primitive.attributes.JOINTS_0, primitive.attributes.WEIGHTS_0,
      skin.inverseBindMatrices,
    ].map(k => accessorData(glb, k)));
    const names = skin.joints.map(k => j.nodes[k].name), body = new Float64Array(positions.length / 3), hands = [[], []], tri = [];
    for (let i = 0; i < body.length; i++) {
      let bw = 0, l = 0, r = 0, sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = weights[i * 4 + k], name = names[joints[i * 4 + k]]; sum += w;
        if (!/Arm|Hand|Shoulder|Head|neck|head/.test(name)) bw += w;
        if (name === 'LeftHand') l += w; if (name === 'RightHand') r += w;
      }
      body[i] = bw / sum;
      if (l / sum > .8) hands[0].push(i); if (r / sum > .8) hands[1].push(i);
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      if (body[a] > .7 && body[b] > .7 && body[c] > .7) tri.push(a, b, c);
    }
    if (!hands.every(h => h.length > 50) || tri.length < 300) throw Error('idle_geometry_missing_surface:' + file);
    return { positions, joints, weights, ibm, names, body, hands, tri };
  })());
  return cache.get(file);
}

export async function handBodyProbe(g, clip, file, samples = 16) {
  const { positions, joints, weights, ibm, names, body, hands, tri } = await geometry(file);
  const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(clip).play();
  const mats = names.map(() => new THREE.Matrix4()), bind = names.map((n, i) => new THREE.Matrix4().fromArray(ibm, i * 16));
  const point = new THREE.Vector3(), transformed = new THREE.Vector3(), world = new Float64Array(positions.length), rows = [];
  for (let sample = 0; sample <= samples; sample++) {
    const time = clip.duration * sample / samples; mixer.setTime(time); g.scene.updateMatrixWorld(true); world.fill(0);
    names.forEach((n, k) => mats[k].copy(g.scene.getObjectByName(n).matrixWorld).multiply(bind[k]));
    for (let i = 0; i < body.length; i++) {
      point.fromArray(positions, i * 3); let sum = 0;
      for (let k = 0; k < 4; k++) sum += weights[i * 4 + k];
      for (let k = 0; k < 4; k++) {
        const w = weights[i * 4 + k] / sum; if (!w) continue;
        transformed.copy(point).applyMatrix4(mats[joints[i * 4 + k]]);
        world[i * 3] += transformed.x * w; world[i * 3 + 1] += transformed.y * w; world[i * 3 + 2] += transformed.z * w;
      }
    }
    const inside = hands.map((vertices, side) => {
      let count = 0;
      for (const index of vertices) {
        const x = world[index * 3], y = world[index * 3 + 1], z = world[index * 3 + 2], hits = [];
        for (let k = 0; k < tri.length; k += 3) {
          const ia = tri[k] * 3, ib = tri[k + 1] * 3, ic = tri[k + 2] * 3;
          const ay = world[ia + 1], az = world[ia + 2], by = world[ib + 1], bz = world[ib + 2], cy = world[ic + 1], cz = world[ic + 2];
          if (y < Math.min(ay, by, cy) || y > Math.max(ay, by, cy) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
          const dy = by - ay, dz = bz - az, ey = cy - ay, ez = cz - az, det = dy * ez - ey * dz;
          if (Math.abs(det) < 1e-12) continue;
          const u = ((y - ay) * ez - ey * (z - az)) / det, v = (dy * (z - az) - (y - ay) * dz) / det;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const hx = world[ia] + u * (world[ib] - world[ia]) + v * (world[ic] - world[ia]);
          if ((hx - x) * (side ? -1 : 1) > .002) hits.push(hx);
        }
        hits.sort((a, b) => a - b);
        if (hits.filter((h, i) => !i || Math.abs(h - hits[i - 1]) > .00001).length % 2) count++;
      }
      return count;
    });
    rows.push({ time, inside });
  }
  mixer.stopAllAction(); mixer.uncacheRoot(g.scene);
  return { file, vertices: hands.map(h => h.length), rows };
}
