// js/potholes.js — D1-23: vệt ổ gà quanh người chơi — MỘT InstancedMesh, 1 draw call, không đổ bóng.
import * as THREE from 'three';
import { ROADS_DT, ELEVATED_RI } from './terrain.js';
import { createRoadProbe } from './roadprobe.js';
import { ROAD_TOP } from './xsection.js';
import { on } from './gamehooks.js';

let pr, mesh, t = 0, out = [], M, P, S, Q, Y;
// MỘT road probe cho cả game (vehfx dùng chung) — vehicles.js không dựng lưới thứ hai.
export function probe() { return pr || (pr = createRoadProbe(ROADS_DT, { skip: ELEVATED_RI })); }

export function init(ctx) {
  if (!ctx?.scene?.add) return;
  probe();   // dựng lưới MỘT lần lúc init, khung đầu không khựng
  const cap = ctx.tier <= 1 ? 32 : 64, g = new THREE.CircleGeometry(1, 12);
  g.rotateX(-Math.PI / 2);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  const c0 = new THREE.Color(0x2a2a2d), c1 = new THREE.Color(0x4a4a4f);   // nhựa sẫm ở tâm, viền sáng hơn
  for (let i = 0; i < n; i++) (i ? c1 : c0).toArray(col, i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), cap);
  mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.visible = false;
  ctx.scene.add(mesh);
  M = new THREE.Matrix4(); P = new THREE.Vector3(); S = new THREE.Vector3(); Q = new THREE.Quaternion(); Y = new THREE.Vector3(0, 1, 0);
  on('frame', (dt) => {
    if ((t += dt) < 0.5) return;
    t = 0;
    const pos = ctx.pState.pos, c = Math.min(cap, probe().potholesNear(pos.x, pos.z, 60, out));
    for (let i = 0; i < c; i++) {
      const h = out[i];
      P.set(h.x, ctx.surfaceY(h.x, h.z) + ROAD_TOP + 0.004, h.z); S.set(h.r, 1, h.r * 0.72);
      Q.setFromAxisAngle(Y, (h.x * 7.1 + h.z * 3.7) % 6.283);   // méo + xoay theo chỗ: không giống nắp cống tròn
      M.compose(P, Q, S); mesh.setMatrixAt(i, M);
    }
    mesh.count = c; mesh.visible = c > 0; mesh.instanceMatrix.needsUpdate = true;
  });
}
