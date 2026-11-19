import * as THREE from 'three';
import { POLY } from '../site.js';
import { canvasTexture, checkTier, createTracker, mergeParts } from '../kit.js';

// FLAGGAME: shared metric envelope for the animated cloth and static-card lookup.
export const FLAG_WIDTH = 2.4, FLAG_HEIGHT = 1.6, FLAG_TOP_GAP = .15;

// The landmark uses the long axis of the minimum-area OBB. Derive its direction
// from NQ00's polygon, without importing the landmark or its worker closure.
function clothDirection(poly) {
  let best;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const x = (b[0] - a[0]) / length, z = (b[1] - a[1]) / length;
    const u = poly.map(p => p[0] * x + p[1] * z), v = poly.map(p => -p[0] * z + p[1] * x);
    const w = Math.max(...u) - Math.min(...u), d = Math.max(...v) - Math.min(...v);
    if (!best || w * d < best.area) best = { area: w * d, x: w >= d ? x : -z, z: w >= d ? z : x };
  }
  return best.z > 0 ? [-best.x, -best.z] : [best.x, best.z];
}

function paintNationalCloth(ctx, cv) {
  ctx.fillStyle = '#da251d'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#ffff00'; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const r = cv.height * .3 * (i % 2 ? .3819660112501051 : 1);
    const x = cv.width / 2 + Math.cos(angle) * r, y = cv.height / 2 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
}

function twinGeometry(tier) {
  const temporary = createTracker();
  try {
    // Tessellate the kit's two outward box faces; discard the four edge faces.
    const prototype = mergeParts([{t:'box',p:[0,0,0],s:[1,1,.08],m:'matte',c:'#ffffff'}], {}, {tier,tracker:temporary}).children[0].geometry;
    const p = prototype.attributes.position, n = prototype.attributes.normal;
    const nx = [4,6,10,16][tier], ny = [2,3,5,8][tier];
    const positions = [], normals = [], uv = [], sides = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let i = 0; i < p.count; i++) {
      if (Math.abs(n.getZ(i)) < .5) continue;
      const u = (x + p.getX(i) + .5) / nx, v = (y + p.getY(i) + .5) / ny;
      positions.push((u-.5)*FLAG_WIDTH, (v-.5)*FLAG_HEIGHT, p.getZ(i));
      normals.push(0,0,n.getZ(i)); uv.push(u,v); sides.push(n.getZ(i));
    }
    const geo = new THREE.BufferGeometry();
    for (const [key, data, size] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['nqSide',sides,1]])
      geo.setAttribute(key, new THREE.Float32BufferAttribute(data,size));
    geo.userData.sheets = 2;
    geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.boundingSphere.radius += .14;
    return geo;
  } finally { temporary.dispose(); }
}

export function createYardFlag({ tier, site, canvas }) {
  checkTier(tier);
  const tracker = createTracker();
  try {
    const texture = canvasTexture({ width: 768, height: 512, createCanvas: canvas, draw: paintNationalCloth, tracker });
    const material = tracker.own(new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide }));
    const time = { value: 0 };
    material.onBeforeCompile = shader => {
      shader.uniforms.nqTime = time;
      shader.vertexShader = 'uniform float nqTime;\nattribute float nqSide;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += nqSide * 0.119 * uv.x * (0.5 + 0.5 * sin(nqTime * 2.1 + uv.x * 6.283185 + uv.y * 3.141593));`);
    };
    material.customProgramCacheKey = () => 'nq_yard_cloth_v2';
    const mesh = new THREE.Mesh(tracker.own(twinGeometry(tier)), material);
    mesh.name = 'nq_yard_flag'; mesh.castShadow = false; mesh.receiveShadow = false;
    const [tx, tz] = clothDirection(site.poly ?? POLY);
    mesh.rotation.y = Math.atan2(-tz, tx);
    mesh.position.x = site.flagpole.x + tx * FLAG_WIDTH / 2;
    mesh.position.z = site.flagpole.z + tz * FLAG_WIDTH / 2;
    const top = site.flagpole.h - FLAG_TOP_GAP - FLAG_HEIGHT;
    let bottom = top;
    return { mesh, update(state, nowMs) {
      const base=(site.flagpole.base??0)+1.2;
      bottom = state.phase === 'gather' ? base : state.phase === 'flag' ? base + (top - base) * state.tPhase : top;
      mesh.position.y = (site.groundY ?? 2) + bottom + FLAG_HEIGHT / 2;
      time.value = ((nowMs % 60000) + 60000) % 60000 / 1000;
      mesh.updateMatrix();
    }, flagY: () => bottom, dispose: () => tracker.dispose() };
  } catch (error) { tracker.dispose(); throw error; }
}
