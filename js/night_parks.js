import * as THREE from 'three';
import { GARDENS, PARKS } from './mapdata.js';
import { lakeSD } from './terrain.js';
import { TIER } from './device.js';
import { clearRoadDecoration } from './clearance.js'; // ROADCLEAR1

// All decoration is instanced emissive geometry; no dynamic lights or shadows.
const hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const inside = (x, z, p) => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++)
  if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  return hit; };
const dummy = new THREE.Object3D();
function mesh(scene, name, geo, mat, list, phases, omitted = null) {
  // ROADCLEAR1: GARDENS rectangles cross real streets; validate the whole emitted footprint.
  if (/^night_parks_(posts|edges)_/.test(name)) {
    geo.computeBoundingBox(); const b = geo.boundingBox;
    list = list.filter(p => {
      const fits = clearRoadDecoration(p.x, p.z, Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) * (p.sx || 1), Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) * (p.sz || 1));
      if (!fits) omitted?.add(p.x + ',' + p.z);
      return fits;
    });
  }
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(phases ? geo.clone() : geo, mat, list.length);
  m.name = name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
  m.userData.dyn = true; // freezeStatic must preserve day/night visibility and shadow flags
  list.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z); dummy.scale.set(p.sx || 1, p.sy || 1, p.sz || 1); dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, new THREE.Color(p.c || 0xffd49a));
  });
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  if (phases) m.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(list.map((p, i) => hash(i + p.x * .17 + p.z * .37) * 6.283)), 1));
  m.visible = false; scene.add(m); return m;
}
function radial() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(.3, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
export function createNightParks(scene, trees, groundHeight) {
  const zones = [0, 1].map(() => ({ dots: [], posts: [], edges: [], pools: [] }));
  const garden = (x, z) => GARDENS.some(g => Math.abs(x - g.x) < g.w / 2 - 4 && Math.abs(z - g.z) < g.d / 2 - 4);
  const park = (x, z) => PARKS.some(p => inside(x, z, p));
  const candidates = trees.recs.filter(r => (r.park && (garden(r.x, r.z) || park(r.x, r.z)))
    || (r.x < -350 && lakeSD(r.x, r.z) > 0 && lakeSD(r.x, r.z) < 24));
  const cap = TIER >= 3 ? 90 : TIER === 2 ? 65 : 34;
  const eligible = candidates.filter((r, i) => hash(i * 11 + r.x) < (TIER <= 1 ? .4 : .7));
  // Reserve trees in every named garden, at Le Chan, and on the lake walk.
  const chosen = [], seen = new Set();
  const take = (list, n) => { for (const r of list) { if (chosen.length >= cap || n <= 0) break;
    if (seen.has(r)) continue; seen.add(r); chosen.push(r); n--;
  } };
  for (const g of GARDENS) take(eligible.filter(r => Math.abs(r.x - g.x) < g.w / 2 && Math.abs(r.z - g.z) < g.d / 2), TIER <= 1 ? 3 : 8);
  take(eligible.filter(r => Math.hypot(r.x + 234, r.z - 166) < 75), TIER <= 1 ? 4 : 10);
  for (let x = -1200; x < -400; x += 200)
    take(eligible.filter(r => r.x >= x && r.x < x + 200), TIER <= 1 ? 2 : 5);
  take(eligible, cap - chosen.length);
  for (const [i, r] of chosen.entries()) {
    const b = zones[r.x < -400 ? 1 : 0], y = r.y + .22, n = TIER <= 1 ? 3 : 8;
    for (let q = 0; q < n; q++) {
      const a = q * 2.4 + i, h = .7 + q * .37, s = q % 3 === 0 ? .12 : .075;
      b.dots.push({ x: r.x + Math.cos(a) * .24, y: y + h, z: r.z + Math.sin(a) * .24, sx: s, sy: s, sz: s,
        c: q % 7 === 0 && i % 5 === 0 ? 0xffe6c5 : 0xffd493 });
    }
    b.pools.push({ x: r.x, y: r.y + .035, z: r.z, sx: 3.5, sy: 3.5, sz: 3.5, c: 0xffc277 });
    if (TIER >= 2) for (let q = 0; q < 3; q++) {
      const a = q * 2.09 + i, h = Math.min(r.h || 8, 9) * .65;
      b.dots.push({ x: r.x + Math.cos(a) * 1.4, y: y + h, z: r.z + Math.sin(a) * 1.4, sx: .085, sy: .085, sz: .085, c: 0xffedbd });
    }
  }
  // Posts and low border lights remain seven metres inside the mapped gardens.
  for (const g of GARDENS) {
    const b = zones[g.x < -400 ? 1 : 0], w = g.w / 2 - 7, d = g.d / 2 - 7, step = TIER <= 1 ? 18 : 11;
    for (let x = -w; x <= w; x += step) for (const z of [-d, d]) {
      const px = g.x + x, pz = g.z + z, y = groundHeight(px, pz);
      b.posts.push({ x: px, y: y + .5, z: pz, sx: .12, sy: .9, sz: .12, c: 0xffd99b });
      b.edges.push({ x: px, y: y + .095, z: pz, sx: Math.min(step - .7, w * 2 - x + step) / 2, sy: .025, sz: .06, c: 0xffc786 });
    }
    // Pair of unobtrusive bollards beside the main longitudinal path.
    for (let x = -w; x <= w; x += step) for (const z of [-3.6, 3.6]) {
      const px = g.x + x, pz = g.z + z, y = groundHeight(px, pz);
      b.posts.push({ x: px, y: y + .48, z: pz, sx: .11, sy: .86, sz: .11, c: 0xffdfa8 });
      b.edges.push({ x: px, y: y + .09, z: pz, sx: (step - .8) / 2, sy: .022, sz: .045, c: 0xffc98d });
      b.pools.push({ x: px, y: y + .04, z: pz, sx: 1.7, sy: 1, sz: .48, c: 0xffc58a });
    }
  }
  // Le Chan plaza sits west of the named GARDENS strip; keep the central axis clear.
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * Math.PI / 4, x = -234 + 16 * Math.cos(a), z = 166 + 16 * Math.sin(a);
    const y = groundHeight(x, z);
    zones[0].posts.push({ x, y: y + .48, z, sx: .11, sy: .86, sz: .11, c: 0xffdfa8 });
    zones[0].pools.push({ x, y: y + .04, z, sx: 1.3, sy: 1, sz: .6, c: 0xffc58a });
  }
  // A sparse run of small lanterns follows the existing white pergola in park #8.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, x = 600 + 80 * t, z = -320 - 90 * t, y = groundHeight(x, z) + 3.1;
    if (!park(x, z)) continue;
    zones[0].dots.push({ x, y, z, sx: .18, sy: .18, sz: .18,
      c: i === 2 ? 0xd6c7ff : i === 6 ? 0xbddfed : 0xffdb9c });
  }
  const clock = { value: 0 };
  const dotsMat = new THREE.MeshBasicMaterial({ color: 0xffe3b0, toneMapped: false });
  if (TIER >= 2) {
    dotsMat.onBeforeCompile = s => {
      s.uniforms.uParkTime = clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPhase; varying float vParkPhase;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvParkPhase = aPhase;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uParkTime; varying float vParkPhase;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.95 + 0.05 * sin(uParkTime * 1.2 + vParkPhase);');
    };
    dotsMat.customProgramCacheKey = () => 'night-parks-phase-v1';
  }
  const postMat = new THREE.MeshBasicMaterial({ color: 0xffd394, toneMapped: false, vertexColors: true });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xc6a06a, toneMapped: false });
  const dotBase = dotsMat.color.clone(), postBase = postMat.color.clone(), edgeBase = edgeMat.color.clone();
  const poolMat = new THREE.MeshBasicMaterial({ map: radial(), transparent: true, opacity: .16, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false, side: THREE.DoubleSide });
  poolMat.forceSinglePass = true;
  const sphere = new THREE.SphereGeometry(1, 5, 4), post = new THREE.CylinderGeometry(.9, .65, 1, 6), strip = new THREE.BoxGeometry(2, 1, 2);
  const pc = new Float32Array(post.attributes.position.count * 3);
  for (let i = 0; i < post.attributes.position.count; i++) {
    const v = post.attributes.position.getY(i) > .25 ? 1 : .13;
    pc[i * 3] = v; pc[i * 3 + 1] = v; pc[i * 3 + 2] = v;
  }
  post.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const plane = new THREE.PlaneGeometry(2, 2); plane.rotateX(-Math.PI / 2);
  const all = [];
  for (let i = 0; i < 2; i++) {
    const b = zones[i], omittedPosts = new Set(); // ROADCLEAR1: remove only orphan light pools; valid light may spill onto roads.
    all.push(mesh(scene, 'night_parks_dots_' + i, sphere, dotsMat, b.dots, TIER >= 2));
    all.push(mesh(scene, 'night_parks_posts_' + i, post, postMat, b.posts, undefined, omittedPosts)); // ROADCLEAR1
    all.push(mesh(scene, 'night_parks_edges_' + i, strip, edgeMat, b.edges));
    all.push(mesh(scene, 'night_parks_wash_' + i, plane, poolMat, b.pools.filter(p => !omittedPosts.has(p.x + ',' + p.z)))); // ROADCLEAR1
  }
  // Water shader has no local reflection input; translucent ellipses suggest ripples near lit banks.
  const glints = [];
  for (let i = 0; i < 60; i++) {
    const t = (i + .5) / 60, x = -1160 + 730 * t, z = 329 - 130 * t;
    if (lakeSD(x, z) < -1) glints.push({ x, y: .09, z, sx: 2 + hash(i) * 3, sy: 2, sz: .28, c: 0xffd09a });
  }
  const waterMat = poolMat.clone(); waterMat.opacity = .14; waterMat.forceSinglePass = true;
  all.push(mesh(scene, 'night_parks_water', plane, waterMat, glints));
  const meshes = all.filter(Boolean), camPt = new THREE.Vector3();
  return { meshes, treeCount: chosen.length, treeZones: [chosen.filter(r => r.x >= -400).length, chosen.filter(r => r.x < -400).length],
    treeByGarden: GARDENS.map(g => [g.n, chosen.filter(r => Math.abs(r.x - g.x) < g.w / 2 && Math.abs(r.z - g.z) < g.d / 2).length]),
    drawCalls: meshes.length, update(night, rain, camera, now) {
    const on = 1 - (1 - Math.max(0, Math.min(1, night))) ** 3;
    clock.value = now * .001; dotsMat.color.copy(dotBase).multiplyScalar(on);
    postMat.color.copy(postBase).multiplyScalar(on); edgeMat.color.copy(edgeBase).multiplyScalar(on);
    poolMat.opacity = .16 * on * (rain ? 1.5 : 1); waterMat.opacity = .14 * on;
    for (const m of meshes) {
      const lake = m.name.endsWith('_1') || m.name === 'night_parks_water';
      camPt.set(lake ? -800 : 300, camera?.position.y || 0, lake ? 235 : -200);
      const radius = lake ? 540 : 900;
      m.visible = night > .03 && (!camera || camera.position.distanceToSquared(camPt) < (radius + (TIER <= 1 ? 170 : 320)) ** 2);
    }
  } };
}
