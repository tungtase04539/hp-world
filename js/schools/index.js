import * as THREE from 'three';
import { plan, checkTier } from './plan.js';
import { styleFor } from './styles.js';
import { STREAM as BUILD_STREAM, SCHOOL_BUDGET, buildMassing, buildDetail, createSchoolMaterials } from './build.js';
import { createSchoolAtlas, schoolAtlasLayout } from './tex.js';
import { createSchoolSignAtlas, createSchoolSignMesh } from './signs.js';
import { createFlagLayer } from './flags.js';
import { createDecorLayer } from './decor.js';
import { createDecorWindow } from './window.js';
import { claimPoly } from '../claims.js';

export const STREAM = BUILD_STREAM;
export const CALL_CAP = Object.freeze({ 3: 10, 2: 10, 1: 8, 0: 6 });
export const SLICE_MS = 4;
export const SLICE_VERTS = 12000;
const CHUNK = 128;
const ATTRS = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['tile', 2]];
const required = ['scene', 'tier', 'schools', 'names', 'decorTable', 'ceremonyTable', 'viewer', 'addCollider'];
const byId = (a, b) => a.school.id < b.school.id ? -1 : a.school.id > b.school.id ? 1 : 0;
const distance = (gate, viewer) => Math.hypot(gate.x - viewer.x, gate.z - viewer.z);

function target(parts, material, name) {
  const vertices = parts.reduce((sum, p) => sum + p.raw.position.length / 3, 0);
  const indices = parts.reduce((sum, p) => sum + p.raw.index.length, 0);
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of ATTRS) if (parts.some(p => p.raw[key])) {
    const attribute = new THREE.BufferAttribute(new Float32Array(vertices * size), size);
    attribute.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(key, attribute);
  }
  geometry.setIndex(new THREE.BufferAttribute(vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), 1));
  geometry.index.setUsage(THREE.DynamicDrawUsage); geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.visible = false;
  mesh.castShadow = false;
  // Bounds are accumulated while copying; completing a merge never scans the city.
  geometry.boundingBox = new THREE.Box3(); geometry.boundingSphere = new THREE.Sphere();
  return { mesh, vertexAt: 0, indexAt: 0 };
}

// The SC03 merge layout, copied in bounded vertex and index batches. Each source
// retains its indexed attributes, material class and far/near classification.
function* copyPart(output, part, progressive) {
  const { raw, y } = part, geometry = output.mesh.geometry, offset = output.vertexAt;
  const vertices = raw.position.length / 3, box = geometry.boundingBox;
  for (let at = 0; at < vertices; at += CHUNK) {
    const end = Math.min(at + CHUNK, vertices);
    for (const [key, size] of ATTRS) if (raw[key]) {
      geometry.attributes[key].array.set(raw[key].subarray(at * size, end * size), (offset + at) * size);
    }
    const positions = geometry.attributes.position.array;
    for (let i = offset + at; i < offset + end; i++) {
      const x = positions[i * 3], z = positions[i * 3 + 2];
      const py = positions[i * 3 + 1] += typeof y === 'function' ? y(x, z) : y;
      box.min.x = Math.min(box.min.x, x); box.min.y = Math.min(box.min.y, py); box.min.z = Math.min(box.min.z, z);
      box.max.x = Math.max(box.max.x, x); box.max.y = Math.max(box.max.y, py); box.max.z = Math.max(box.max.z, z);
    }
    yield end - at;
  }
  for (let at = 0; at < raw.index.length; at += CHUNK * 3) {
    const end = Math.min(at + CHUNK * 3, raw.index.length);
    for (let i = at; i < end; i++) geometry.index.array[output.indexAt + i] = raw.index[i] + offset;
    if (progressive) {
      geometry.setDrawRange(0, output.indexAt + end); output.mesh.visible = true;
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true;
      geometry.index.needsUpdate = true; box.getBoundingSphere(geometry.boundingSphere);
    }
    // Index rebasing is charged too, using one vertex per index triplet.
    yield (end - at) / 3;
  }
  output.vertexAt += vertices; output.indexAt += raw.index.length;
}
function finish(output) {
  const geometry = output.mesh.geometry;
  geometry.setDrawRange(0, output.indexAt); output.mesh.visible = output.indexAt > 0;
  for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true;
  geometry.index.needsUpdate = true; geometry.boundingBox.getBoundingSphere(geometry.boundingSphere);
}
function discard(job) {
  if (!job) return;
  job.iterator.return();
  for (const output of job.targets.values()) output.mesh.geometry.dispose();
}
function textureMiB(textures) {
  let bytes = 0;
  for (const texture of textures) bytes += texture.image.width * texture.image.height * 4 * (texture.generateMipmaps ? 4 / 3 : 1);
  return bytes / 1048576;
}

/**
 * Main-thread schools runtime. SC07 loads names.json, decor.json and the NQ06
 * ceremony table (parsed with parseCeremonyTable), then supplies all data here.
 * SC07 passes flagOn = SCHOOLS_ON and registers ONE updater calling tick(dt,time).
 * @param {object} world Static world; optional lmMasses array. No updater is added.
 * @param {object} deps
 * @param {THREE.Scene} deps.scene
 * @param {number} deps.tier Explicit quality tier, integer 0..3.
 * @param {Array} deps.schools School data; planned once per initialization.
 * @param {Array} [deps.anchors=[]] Existing school gates, decoration only.
 * @param {object} deps.names Registered content table of bilingual school names indexed by school ID.
 * @param {string} [deps.lang='vi'] Sign and banner language.
 * @param {object} deps.decorTable Parsed school decoration JSON.
 * @param {object} deps.ceremonyTable Validated NQ06 ceremony table.
 * @param {string} [deps.search=''] Ceremony override search string.
 * @param {boolean} [deps.flagOn=false] Enables permitted ceremony overrides.
 * @param {function} deps.viewer Returns current {x,z}.
 * @param {function} deps.addCollider Static world addCollider(x,z,r) closure.
 * @param {function} [deps.lmSolid] Static world lmSolid(ring,key) closure.
 * @param {function} [deps.groundHeightNoDeck] Terrain height at (x,z).
 * @param {function} [deps.now] Wall-clock milliseconds; defaults to Date.now.
 * @param {function} [deps.clock] Slice clock; defaults to performance.now.
 * @param {Document} [deps.doc] Canvas/font/listener provider; defaults to document.
 * @returns {{tick:function, stats:function, debug:function, resident:function, dispose:function}}
 */
export function initSchools(world, deps) {
  if (!world || typeof world !== 'object') throw new TypeError('schools: missing world');
  for (const key of required) if (deps?.[key] === undefined || deps[key] === null) throw new TypeError('schools: missing ' + key);
  const { scene, tier, schools, names, decorTable, ceremonyTable, viewer, addCollider,
    anchors = [], lang = 'vi', search = '', flagOn = false, lmSolid,
    groundHeightNoDeck = () => 0, now = () => Date.now(), clock = () => performance.now(),
    doc = globalThis.document } = deps;
  checkTier(tier);
  if (!scene?.isObject3D) throw new TypeError('schools: scene');
  if (!Array.isArray(schools)) throw new TypeError('schools: schools');
  if (!Array.isArray(anchors)) throw new TypeError('schools: anchors');
  for (const [key, value] of Object.entries({ viewer, addCollider, groundHeightNoDeck, now, clock })) {
    if (typeof value !== 'function') throw new TypeError('schools: ' + key);
  }
  if (!doc?.createElement) throw new TypeError('schools: missing doc');
  if (lmSolid !== undefined && typeof lmSolid !== 'function') throw new TypeError('schools: lmSolid');
  const plans = new Map();
  for (const school of schools) {
    if (plans.has(school.id)) throw new TypeError('schools: schools duplicate id');
    if (!Object.hasOwn(names, school.id)) throw new TypeError('schools: names ' + school.id);
    plans.set(school.id, plan(school, tier));
  }
  function cachedPlan(school) { return plans.get(school.id); }
  const layout = schoolAtlasLayout(tier, { compact: tier === 1 });
  const firstViewer = viewer();
  const rows = schools.map(school => {
    const planned = cachedPlan(school), y = groundHeightNoDeck(planned.gate.x, planned.gate.z);
    if (!Number.isFinite(y)) throw new TypeError('schools: groundHeightNoDeck');
    return { school, planned, y, dist: distance(planned.gate, firstViewer),
      mass: buildMassing([school], { tier, planFn: cachedPlan, layout }),
      detail: buildDetail(school, { tier, planFn: cachedPlan, layout }),
      gate: { id: school.id, ...planned.gate, y },
      flag: { id: school.id, ...planned.flag, th: planned.gate.th, y } };
  }).sort((a, b) => a.dist - b.dist || byId(a, b));
  const anchorRows = anchors.filter(a => a.id !== 'thptnq').map(a => {
    const gate = a.gate, y = groundHeightNoDeck(gate.x, gate.z);
    return { id: a.id, ...gate, y };
  });
  const createCanvas = (w, h) => { const canvas = doc.createElement('canvas'); canvas.width = w; canvas.height = h; return canvas; };
  const atlas = createSchoolAtlas({ tier, createCanvas, layout });
  const materials = createSchoolMaterials({ tier, atlas });
  const signs = createSchoolSignAtlas({ tier, names, createCanvas, fontSet: doc.fonts, slotCount: tier === 1 ? STREAM[1].K : undefined });
  const signMesh = createSchoolSignMesh(signs, { maxInstances: STREAM[tier].K });
  const flags = createFlagLayer({ tier, table: decorTable, capacity: STREAM[tier].K, createCanvas });
  const decor = createDecorLayer({ tier, table: decorTable, lang, capacity: Math.max(1, STREAM[tier].K + anchorRows.length), createCanvas, fontSet: doc.fonts });
  const window = createDecorWindow({ table: ceremonyTable, now, search, flagOn, doc });
  const root = new THREE.Group(); root.name = 'lmp_school_root';
  root.userData.gfxSys = 'landmarks';
  root.add(signMesh, flags.group, decor.group); scene.add(root);
  root.traverse(object => { object.castShadow = false; });
  decor.setOn(window.on());
  let colliderCount = 0;
  for (const row of rows) {
    const p = row.planned;
    if (row.school.zone === 'core') {
      // Props are built after schools. Mark the entrance as open space so the
      // shared parking planner rejects whole car owners before emitting them.
      const g = p.gate, nx = Math.sin(g.th), nz = Math.cos(g.th), half = g.w / 2 + 1;
      const at = (d, side) => [g.x + nx * d + nz * side, g.z + nz * d - nx * side];
      claimPoly([at(4.5, -half), at(4.5, half), at(-4.5, half), at(-4.5, -half)], 'plaza', 'school_access_' + row.school.id);
    }
    for (const c of p.colliders) if (c.k === 'gate') { addCollider(c.x, c.z, c.r); colliderCount++; }
    // Reserve the circle budget for the entrance and boundary. Building solids
    // use the exact static polygon API; tree/flag visuals add no circle owners.
    let perimeter = 0;
    for (let i = 0; i < row.school.poly.length; i += 2) {
      const j = (i + 2) % row.school.poly.length;
      perimeter += Math.hypot(row.school.poly[i] - row.school.poly[j], row.school.poly[i + 1] - row.school.poly[j + 1]);
    }
    const fence = p.colliders.filter(c => c.k === 'fence'), count = Math.min(fence.length, Math.ceil(perimeter / 3));
    for (let i = 0; i < count; i++) {
      const c = fence[Math.floor((i + .5) * fence.length / count)];
      addCollider(c.x, c.z, 1.25); colliderCount++;
    }
    for (const block of p.blocks) {
      const key = 'school_' + row.school.id, ring = [];
      for (let i = 0; i < block.ring.length; i += 2) ring.push([block.ring[i], block.ring[i + 1]]);
      lmSolid?.(ring, key); world.lmMasses?.push({ key, ring, h: block.h });
    }
  }
  const textures = new Set([atlas.texture, signs.texture]);
  root.traverse(object => { for (const value of Object.values(object.material ?? {})) if (value?.isTexture) textures.add(value); });
  const texMiB = textureMiB(textures);
  let disposed = false, built = 0, merges = 0, sliceVertsMax = 0, sliceMsMax = 0;
  let active = [], activeKey = '', pending = null, detailMeshes = [], decorKey = '';
  const slots = new Map();
  const massTargets = new Map();
  // Normal city data retains per-school install boundaries. For oversized data,
  // defer to SC03's city-wide simplification/admission before allocating buffers.
  const overCap = rows.reduce((sum, row) => sum + row.mass.tris, 0) > SCHOOL_BUDGET[tier].massingTris;
  const massRows = overCap ? [{ y: groundHeightNoDeck, mass: buildMassing(rows.map(r => r.school), { tier, planFn: cachedPlan, layout }) }] : rows;
  for (const cls of ['facade', 'roof']) {
    const parts = massRows.filter(row => row.mass[cls]?.index.length).map(row => ({ raw: row.mass[cls], y: row.y }));
    if (parts.length) {
      const output = target(parts, materials[cls], cls === 'facade' ? 'lmp_school_massing' : 'lmp_school_roof');
      massTargets.set(cls, output); root.add(output.mesh);
    }
  }
  function* installMassing() {
    const remaining = massRows.slice();
    while (remaining.length) {
      if (!overCap) {
        const position = viewer();
        remaining.sort((a, b) => distance(a.planned.gate, position) - distance(b.planned.gate, position) || byId(a, b));
      }
      const row = remaining.shift();
      for (const cls of ['facade', 'roof']) if (row.mass[cls]?.index.length) yield* copyPart(massTargets.get(cls), { raw: row.mass[cls], y: row.y }, true);
      built += overCap ? rows.length : 1;
    }
    for (const output of massTargets.values()) finish(output);
  }
  let massJob = { iterator: installMassing(), targets: massTargets };

  function queue(selected, key) {
    discard(pending);
    const targets = new Map(), partsByClass = new Map();
    for (const cls of Object.keys(materials.detail)) {
      const parts = [];
      for (const row of selected) {
        for (const packet of row.near ? [row.detail.far, row.detail.near] : [row.detail.far]) {
          if (packet[cls]?.index.length) parts.push({ raw: packet[cls], y: row.y });
        }
      }
      if (parts.length) partsByClass.set(cls, parts);
    }
    function* merge() {
      for (const [cls, parts] of partsByClass) {
        const output = target(parts, materials.detail[cls], 'lmp_school_detail_' + cls); targets.set(cls, output);
        yield 0;
        for (const part of parts) yield* copyPart(output, part, false);
        finish(output); yield 0;
      }
    }
    pending = { iterator: merge(), targets, selected, key };
  }
  function commitDetail(job) {
    const next = job.selected, ids = new Set(next.map(row => row.school.id));
    for (const [id] of slots) if (!ids.has(id)) { signs.release(id); slots.delete(id); }
    for (const row of next) if (!slots.has(row.school.id)) slots.set(row.school.id, signs.acquire(row.school.id, styleFor(row.school.lv).sign).slot);
    for (const mesh of detailMeshes) { root.remove(mesh); mesh.geometry.dispose(); }
    detailMeshes = [...job.targets.values()].map(output => output.mesh);
    if (detailMeshes.length) root.add(...detailMeshes);
    active = next; activeKey = job.key; merges++;
    signMesh.count = 0;
    for (let i = 0; i < active.length; i++) {
      const row = active[i], g = row.planned.gate;
      signMesh.set(i, { x: g.x, y: row.y + g.h + .1, z: g.z, yaw: g.th, w: g.w, h: .7, slot: slots.get(row.school.id) });
    }
    flags.setInstances(active.map(row => row.flag));
    decorKey = '';
  }
  function runSlice() {
    if (!pending && !massJob && !signs.stats().pending) return;
    const start = clock(); let vertices = 0;
    while (vertices + CHUNK * 3 <= SLICE_VERTS && clock() - start < SLICE_MS - .75) {
      const job = pending ?? massJob;
      if (!job) break;
      const result = job.iterator.next();
      if (result.done) {
        if (job === pending) { commitDetail(job); pending = null; }
        else massJob = null;
      } else vertices += result.value;
    }
    const remaining = Math.max(0, SLICE_MS - .75 - (clock() - start));
    signs.paintPending(remaining, clock);
    sliceVertsMax = Math.max(sliceVertsMax, vertices); sliceMsMax = Math.max(sliceMsMax, clock() - start);
  }
  function publish() {
    const hp = globalThis.__hp;
    if (hp && typeof hp === 'object' && !('schools' in hp) && Object.isExtensible(hp)) {
      Object.defineProperty(hp, 'schools', { configurable: true, enumerable: true, get: stats });
    }
  }
  function tick(dt, time) {
    if (disposed) return;
    // The shared world freeze enables opaque casters after initialization.
    // Reassert the school owner's policy before the renderer builds its roster.
    root.traverse(object => { object.castShadow = false; });
    const position = viewer(), previous = new Set(active.map(row => row.school.id)), limits = STREAM[tier];
    const selected = [];
    for (const row of rows) {
      const dist = distance(row.planned.gate, position);
      if (dist <= limits.R + (previous.has(row.school.id) ? 20 : 0)) selected.push({ ...row, dist, near: dist <= limits.near });
    }
    selected.sort((a, b) => a.dist - b.dist || byId(a, b)); selected.length = Math.min(selected.length, limits.K); selected.sort(byId);
    const key = selected.map(row => row.school.id + ':' + Number(row.near)).join('|');
    if (key === activeKey) { discard(pending); pending = null; }
    else if (key !== pending?.key) queue(selected, key);
    runSlice();
    const gates = active.map(row => row.gate);
    for (const gate of anchorRows) if (distance(gate, position) <= limits.R) gates.push(gate);
    const nextDecorKey = gates.map(gate => gate.id).join('|');
    if (decorKey !== nextDecorKey) { decor.setGates(gates); decorKey = nextDecorKey; }
    flags.setTime(time); decor.setOn(window.tick()); publish();
  }
  function stats() {
    let calls = 0, tris = 0;
    if (!disposed) root.traverseVisible(object => {
      if (!object.isMesh || object.material.visible === false) return;
      const instances = object.isInstancedMesh ? object.count : 1;
      const count = Math.min(object.geometry.drawRange.count, (object.geometry.index?.count ?? object.geometry.attributes.position?.count ?? 0) - object.geometry.drawRange.start);
      if (instances <= 0 || count <= 0) return;
      calls++; tris += count / 3 * instances;
    });
    return { built, resident: active.length, calls, tris, texMiB: disposed ? 0 : texMiB };
  }
  function debug() { return { sliceVertsMax, sliceMsMax, merges, colliders: colliderCount, signSlots: disposed ? 0 : signs.stats().resident }; }
  function resident() { return active.map(row => row.school.id); }
  function dispose() {
    if (disposed) return;
    disposed = true; window.dispose();
    for (const [id] of slots) signs.release(id);
    slots.clear(); discard(pending); pending = null;
    // Mass targets remain under the root, even while their install is pending.
    massJob?.iterator.return(); massJob = null;
    for (const output of massTargets.values()) output.mesh.geometry.dispose();
    for (const mesh of detailMeshes) mesh.geometry.dispose();
    signMesh.dispose(); signs.dispose(); flags.dispose(); decor.dispose(); atlas.dispose();
    materials.facade.dispose(); materials.roof?.dispose();
    for (const material of Object.values(materials.detail)) material.dispose();
    root.removeFromParent(); root.clear(); active = []; detailMeshes = [];
  }
  return { tick, stats, debug, resident, dispose };
}
