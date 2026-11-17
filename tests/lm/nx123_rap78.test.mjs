// NX123 owns this fixture and its fresh-tier harness; no other NX12x test is imported.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Nested suites also run without CLI preload in test_select's "other" group.
// Resolve browser dependencies only AFTER the real loader has registered.
await import('../net/register.mjs');
const THREE = await import('three');
const { makeCtx, obbOf } = await import('../../js/lm/index.js');
const { Builder, HI, initKit } = await import('../../js/lm/kit.js');
const { hydrateGeometry, validGeometryPacket, workerImportSpecifiers } = await import('../../js/lm/idle_build.js');
const { convertLandmarkBuffers } = await import('../../js/gfx/lm/convert.js');
const { LM_FACE, LM_SIZE } = await import('../../js/mapdata.js');
const { LM_POLY } = await import('../../js/landmark_polys.js');
const { groundHeightNoDeck } = await import('../../js/terrain.js');

const root = new URL('../../', import.meta.url);
const target = { key: 'rap78', title: 'Rạp Tháng Tám' };
const title = 'RẠP THÁNG TÁM';
// GBFXc added only localRandom(0x52415038) to the facade speckle call.
// The five legacy meshes remain identical; see docs/CIFIX29_REPORT.md for proof.
const sourceSHA = '7d351cbd675ab28cd92f1dbcb9cee9f880a1bdcbdca22547d6819c08165fa80f';
const sha = s => createHash('sha256').update(s).digest('hex');
const read = p => fs.readFileSync(new URL(p, root), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, eps = 1e-7) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const obb = obbOf(LM_POLY.rap78);
const legacyAngle = Math.atan2(LM_FACE.rap78[0], LM_FACE.rap78[1]);

function guardedSource() {
  const source = read('js/world.js');
  const begin = source.indexOf('// Rạp Tháng Tám —');
  const end = source.indexOf('// CVHFLAG1: nguyên nhánh release 1, kể cả biển và collider.', begin);
  assert.ok(begin >= 0 && end > begin, 'locate immutable fixture by text anchors');
  const block = source.slice(begin, end);
  assert.equal(sha(block), sourceSHA, 'legacy reconstruction must be reviewed if the source changes');
  assert.equal((block.match(/new THREE\.BoxGeometry\(/g) || []).length, 5);
  assert.deepEqual(LM_SIZE.rap78, [59, 19]);
  assert.deepEqual(LM_FACE.rap78, [-1, 0.024]);
  assert.deepEqual(LM_POLY.rap78, [[47.4, -45.8], [106.4, -46.9], [106.8, -27.9], [47.8, -26.8]],
    'immutable dispatch footprint used to place and measure the legacy fixture');
  return block;
}

// These are the SAME five constructors/positions as the SHA-guarded reviewed block.
// Importing world.js would measure the Node loader's stub, not these legacy meshes.
function legacyCinema() {
  guardedSource();
  const RW = 19, RD = 59, fz = RD / 2 - 1.2;
  const mat = color => new THREE.MeshLambertMaterial({ color });
  const g = new THREE.Group();
  const hall = new THREE.Mesh(new THREE.BoxGeometry(RW - 2, 10, RD - 2.4), mat(0xe8dbb8));
  hall.position.set(0, 5, -1.2); g.add(hall);
  const front = new THREE.Mesh(new THREE.BoxGeometry(RW, 12.5, 2.4),
    [mat(0xefe6c8), mat(0xefe6c8), mat(0xf7f1de), mat(0xefe6c8),
      new THREE.MeshLambertMaterial(), mat(0xefe6c8)]);
  front.position.set(0, 6.25, fz); g.add(front);
  const tw1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 2.6), mat(0xf7f1de));
  tw1.position.set(0, 13.6, fz); g.add(tw1);
  const tw2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.6, 2.7), mat(0xefe6c8));
  tw2.position.set(0, 15.5, fz); g.add(tw2);
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(RW - 4, 0.55, 3.6), mat(0x8a2f26));
  marquee.position.set(0, 4.1, fz + 2.4); g.add(marquee);
  g.position.set(obb.cx, 2, obb.cz);
  g.rotation.y = legacyAngle;
  g.updateMatrixWorld(true);
  return g;
}

function inventory(group) {
  let triangles = 0, meshCalls = 0, materialGroupDraws = 0;
  group.traverse(o => {
    if (!o.isMesh) return;
    meshCalls++;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    // A single-material BoxGeometry is ONE renderer draw despite its six groups.
    materialGroupDraws += Array.isArray(o.material)
      ? o.geometry.groups.filter(g => g.count && o.material[g.materialIndex]?.visible).length : 1;
  });
  return { triangles, meshCalls, materialGroupDraws };
}

function pointsOf(group) {
  const points = [];
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      points.push([v.x, v.y, v.z]);
    }
  });
  return points;
}

function hull(points) {
  const sorted = [...new Map(points.map(p => [p.join(','), p])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = list => {
    const h = [];
    for (const p of list) {
      while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

function distance([x, z], polygon) {
  let inside = false, closest = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[j], [bx, bz] = polygon[i], dx = bx - ax, dz = bz - az;
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    closest = Math.min(closest, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return inside ? 0 : closest;
}

function sampledRing(ring) {
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length];
    return Array.from({ length: 41 }, (_, j) => [a[0] + (b[0] - a[0]) * j / 40, a[1] + (b[1] - a[1]) * j / 40]);
  });
}

function context(roadNet = null) {
  const world = { lmMasses: [], facadeMats: [], roadNet };
  initKit(world);
  return { ...makeCtx('rap78', target, { world, LAND_H: 2, groundHeightNoDeck }, null), world };
}

// Record real draw instructions; the supplied Node canvas does NOT rasterize.
function recordCanvases() {
  globalThis.ImageData ||= class ImageData {
    constructor(data, width, height) { Object.assign(this, { data, width, height }); }
  };
  const create = document.createElement.bind(document);
  document.createElement = (...args) => {
    const cv = create(...args), get = cv.getContext.bind(cv), state = {}, ops = [];
    cv.nx123Ops = ops;
    const g = new Proxy({}, {
      get(_, key) {
        if (key in state) return state[key];
        const value = get('2d')[key];
        if (typeof value !== 'function') return value;
        return (...a) => {
          if (!['getImageData', 'createImageData', 'measureText'].includes(key)) ops.push([key, ...a]);
          return value.apply(get('2d'), a);
        };
      },
      set(_, key, value) { state[key] = value; ops.push(['set', key, value]); return true; },
    });
    cv.getContext = () => g;
    return cv;
  };
}

function snapshot(pend, info) {
  return {
    info: structuredClone(info), solids: structuredClone(pend.solids), colliders: structuredClone(pend.colliders),
    buffers: pend.builders.flatMap(B => [...B.bufs].map(([key, b]) => ({ key, ...structuredClone(b) }))),
    materials: pend.builders.flatMap(B => [...B.custom].map(([key, { m }]) => ({
      key, type: m.type, color: m.color.toArray(), emissive: m.emissive.toArray(),
      emissiveIntensity: m.emissiveIntensity,
      maps: ['map', 'emissiveMap'].map(slot => m[slot] ? {
        slot, width: m[slot].image.width, height: m[slot].image.height, ops: m[slot].image.nx123Ops,
      } : null),
    }))),
  };
}

function buildWithoutTicks(mod, ctx) {
  const saved = new Map();
  for (const key of ['requestAnimationFrame', 'requestIdleCallback', 'setInterval', 'setTimeout']) {
    saved.set(key, globalThis[key]);
    globalThis[key] = () => { throw new Error(`builder scheduled ${key}`); };
  }
  try { return mod.build(ctx.k); }
  finally { for (const [key, value] of saved) globalThis[key] = value; }
}

function checkSuppression(suppress, legacy) {
  assert.deepEqual(Object.keys(suppress).sort(), ['circles', 'groups', 'masses']);
  assert.equal(suppress.masses, 'all');
  assert.deepEqual(suppress.circles, [], 'the dispatch base already removed the old circular colliders');
  assert.equal(typeof suppress.groups, 'function');
  const tagged = legacy.clone(true); tagged.name = 'lmp_rap78';
  const named = legacy.clone(true); named.name = 'nearby_pavilion';
  const shifted = legacy.clone(true); shifted.position.x += 0.1;
  const altered = legacy.clone(true); altered.children.pop();
  const otherBoxes = legacy.clone(true);
  otherBoxes.children[0].geometry = new THREE.BoxGeometry(1, 1, 1);
  const singleFront = legacy.clone(true); singleFront.children[1].material = new THREE.MeshLambertMaterial();
  const wrongHeight = legacy.clone(true); wrongHeight.position.y += 1;
  const wrongHeading = legacy.clone(true); wrongHeading.rotation.y += 0.1;
  const newChild = legacy.clone(true); newChild.children[0].name = 'lmp_other';
  const wrongChildPosition = legacy.clone(true); wrongChildPosition.children[0].position.x += 1;
  const empty = new THREE.Group(); empty.position.copy(legacy.position);
  const scene = new THREE.Scene();
  scene.add(legacy, tagged, named, shifted, altered, otherBoxes, singleFront, wrongHeight,
    wrongHeading, newChild, wrongChildPosition, empty, new THREE.Mesh(new THREE.BoxGeometry()));
  assert.deepEqual(scene.children.filter(o => suppress.groups(o)), [legacy], 'only the complete unnamed cinema Group is selected');
}

// Reproduce the immutable worker's material/buffer wire shape, then use its REAL
// validator and hydrator. This CPU test cannot certify worker execution or pixels.
function packetFor(ctx, info) {
  const materials = [], buffers = [], seen = new Map();
  const slots = ['map', 'emissiveMap'];
  for (const B of ctx.pend.builders) for (const b of B.bufs.values()) {
    if (!b.i.length) continue;
    assert.ok(B.custom.has(b.mk) || b.mk === 'stucco', 'prefer the kit stucco bucket');
    let m = B.custom.get(b.mk)?.m;
    // The only shared bucket in this builder is kit:stucco.
    if (!m) m = ctx.kitStucco;
    let id = seen.get(m);
    if (id === undefined) {
      id = materials.length; seen.set(m, id);
      const copy = m.clone(), textures = {};
      for (const slot of slots) if (copy[slot]) {
        const t = copy[slot], cv = t.image;
        textures[slot] = {
          width: cv.width, height: cv.height, pixels: cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data,
          props: Object.fromEntries(['mapping', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'format', 'type',
            'colorSpace', 'generateMipmaps', 'premultiplyAlpha', 'flipY', 'unpackAlignment', 'rotation'].map(k => [k, t[k]])),
          repeat: t.repeat.toArray(), offset: t.offset.toArray(), center: t.center.toArray(),
        };
        copy[slot] = null;
      }
      materials.push({ id, key: B.custom.has(b.mk) ? `rap78:${b.mk}` : `kit:${b.mk}`,
        json: copy.toJSON(), textures, night: ctx.world.facadeMats.includes(m) });
    }
    buffers.push({ ...b, p: new Float32Array(b.p), n: new Float32Array(b.n), c: new Float32Array(b.c),
      u: new Float32Array(b.u), i: new Uint16Array(b.i), material: id, frame: B.f, nearR: B.nearR,
      sphere: [obb.cx, 10, obb.cz, 40] });
  }
  return { name: 'rap78', materials, buffers, tris: buffers.reduce((n, b) => n + b.i.length / 3, 0),
    plan: { solids: ctx.pend.solids, colliders: ctx.pend.colliders, plants: ctx.pend.plants, info } };
}

function checkNight(materials, world) {
  const lamps = materials.filter(m => m.emissiveMap);
  assert.equal(lamps.length, 1, 'only the name sign emits');
  const sign = lamps[0];
  assert.ok(world.facadeMats.includes(sign), 'sign uses the kit facadeMats night path, including hydration');
  assert.ok(sign.emissive.toArray().some(v => v > 0));
  // Execute the existing day/night write, not a newly invented landmark tick.
  const source = read('js/daynight.js');
  const loop = source.match(/for \(const m of world\.facadeMats\) m\.emissiveIntensity = glow \* [0-9.]+;/)?.[0];
  assert.ok(loop, 'existing facade night controller is present');
  const applyNight = new Function('world', 'glow', loop);
  applyNight(world, 0); near(sign.emissiveIntensity, 0);
  const emissionEnergy = () => Math.hypot(...sign.emissive.toArray()) * sign.emissiveIntensity;
  const day = emissionEnergy();
  applyNight(world, 1);
  assert.ok(emissionEnergy() > day + 0.1,
    'night changes actual emissive material energy');
  applyNight(world, 0);
}

async function tierProbe() {
  const tier = Number(process.env.HP_TIER);
  assert.ok([3, 1].includes(tier));
  assert.equal(HI, tier === 3, 'tier must bind in a fresh process');
  const legacy = legacyCinema(), old = inventory(legacy), legacyPoints = pointsOf(legacy);
  assert.deepEqual(old, { triangles: 60, meshCalls: 5, materialGroupDraws: 10 });
  console.log('NX123_LEGACY ' + JSON.stringify({ tier, sourceSHA, ...old }));
  recordCanvases();
  const module = await import('../../js/lm/rap78.js');
  const moduleSource = read('js/lm/rap78.js');
  const imports = workerImportSpecifiers(moduleSource).map(row => row.spec);
  assert.ok(imports.length > 0 && imports.every(s => s.startsWith('./') || s.startsWith('../') || s === 'three'));
  assert.doesNotMatch(moduleSource, /\bimport\s*\(/, 'landmark entry imports stay static for the worker');
  const mod = module.default;
  assert.equal(typeof module.build, 'function');
  assert.equal(mod.build, module.build);
  assert.deepEqual(Object.keys(mod).sort(), ['build', 'suppress']);
  checkSuppression(mod.suppress, legacy);
  const first = context(), second = context();
  const info = buildWithoutTicks(mod, first), info2 = buildWithoutTicks(mod, second);
  assert.deepEqual(snapshot(first.pend, info), snapshot(second.pend, info2), 'two deterministic builds including canvas instructions');
  assert.deepEqual(JSON.parse(JSON.stringify(info)), info, 'layout is plain serializable data');
  assert.ok(first.pend.builders.length >= 1);
  for (const B of first.pend.builders) assert.ok(B instanceof Builder, 'use the real kit Builder');
  assert.ok(first.pend.solids.length >= 1, 'real makeCtx solid queue is populated');
  assert.ok(Math.hypot(first.k.F.ox - obb.cx, first.k.F.oz - obb.cz) <= 0.5, 'OBB center within 0.5m');
  const frontage = [Math.sin(first.k.F.th), Math.cos(first.k.F.th)];
  assert.ok(frontage[0] * LM_FACE.rap78[0] + frontage[1] * LM_FACE.rap78[1] > 0.999,
    'short-edge frontage faces the verified LM_FACE');
  const xAxis = [Math.cos(first.k.F.th), -Math.sin(first.k.F.th)];
  near(Math.abs(xAxis[0] * obb.vx + xAxis[1] * obb.vz), 1);
  assert.ok(info.frontage > 18 && info.frontage <= 19 && info.depth > 58 && info.depth <= 59);
  assert.equal(info.signText, title);
  const buffers = first.pend.builders.flatMap(B => [...B.bufs.values()].filter(b => b.i.length));
  const counts = { triangles: buffers.reduce((n, b) => n + b.i.length / 3, 0), meshCalls: buffers.length };
  assert.ok(counts.triangles > 0 && counts.triangles <= old.triangles, '60 triangle replacement ceiling');
  assert.ok(counts.meshCalls <= old.meshCalls, 'five A11 mesh calls, not ten material-group draws');
  assert.deepEqual(info.budget, { triangles: counts.triangles, meshCalls: counts.meshCalls });
  const P = [], envelope = hull(legacyPoints.map(p => [p[0], p[2]]));
  let vertices = 0, far = 0, maxDistance = 0;
  for (const b of buffers) {
    for (const a of [b.p, b.n, b.c, b.u, b.i, ...(b.e ? [b.e] : [])]) assert.ok(a.every(Number.isFinite));
    const n = b.p.length / 3;
    assert.equal(b.n.length, n * 3); assert.equal(b.c.length, n * 3); assert.equal(b.u.length, n * 2);
    assert.ok(b.i.every(i => Number.isInteger(i) && i >= 0 && i < n));
    for (let i = 0; i < n; i++) {
      const p = b.p.slice(i * 3, i * 3 + 3), xz = [p[0], p[2]];
      P.push(p); vertices++;
      near(Math.hypot(...b.n.slice(i * 3, i * 3 + 3)), 1, 0.02);
      const d = distance(xz, first.k.poly); maxDistance = Math.max(maxDistance, d);
      if (d > 15) far++;
      assert.ok(distance(xz, envelope) < 1e-5, 'no larger than the measured immutable legacy envelope');
      assert.ok(p[1] >= 2 - 1e-6 && p[1] <= 18.3 + 1e-6, 'preserve legacy base and stepped-tower height');
    }
  }
  assert.ok(far / vertices <= 0.02);
  const structural = [];
  for (const solid of first.pend.solids) {
    assert.ok(Number.isFinite(solid.h) && solid.h > 0 && solid.h <= 16.3);
    assert.ok(solid.ring.length >= 4 && solid.ring.every(p => p.length === 2 && p.every(Number.isFinite)));
    structural.push(...sampledRing(solid.ring));
  }
  const structuralOutside = Math.max(...structural.map(p => distance(p, LM_POLY.rap78)));
  assert.ok(structuralOutside <= 0.5, 'structural footprint/collision stays within LM_POLY + 0.5m');
  assert.ok(structural.every(p => distance(p, envelope) < 1e-5));
  // At walking height the real wall vertices stay covered by the structural solid.
  for (const p of P.filter(p => p[1] <= 5.5)) {
    assert.ok(first.pend.solids.some(s => distance([p[0], p[2]], s.ring) <= 0.5));
  }
  const overhang = P.filter(p => distance([p[0], p[2]], LM_POLY.rap78) > 0.5);
  assert.ok(overhang.length > 0, 'marquee deliberately projects beyond the structural footprint');
  assert.ok(overhang.every(p => p[1] >= 5.825 - 1e-6 && p[1] <= 6.375 + 1e-6), 'only the raised marquee overhangs');
  const top = P.filter(p => p[1] > 17.4);
  assert.ok(top.length > 0 && top.every(p => Math.abs(first.k.toLocal(p[0], p[2])[0]) <= 2.3 + 1e-7),
    'highest tower stage remains narrow');
  const maxLegacyDistance = Math.max(...legacyPoints.map(p => distance([p[0], p[2]], LM_POLY.rap78)));
  assert.ok(maxDistance <= maxLegacyDistance + 1e-6);
  const materialRows = first.pend.builders.flatMap(B => [...B.custom].map(([mk, { m }]) => ({ mk, m })));
  assert.deepEqual(materialRows.map(r => r.mk).sort(), ['r78_facade', 'r78_sign']);
  const sign = materialRows.find(r => r.mk === 'r78_sign').m;
  for (const slot of ['map', 'emissiveMap']) {
    const image = sign[slot]?.image;
    assert.ok(image && image.width >= 512 && image.height >= 64, 'retain name-sign resolution on both tiers');
    assert.ok(image.nx123Ops.some(op => op[0] === 'fillText' && op[1] === title), 'actual sign canvas writes the same full place name');
  }
  const facade = materialRows.find(r => r.mk === 'r78_facade').m.map.image;
  assert.ok(facade.nx123Ops.some(op => op[0] === 'fillText' && op[1] === 'THÁNG'));
  assert.ok(facade.nx123Ops.some(op => op[0] === 'fillText' && op[1] === '8'));
  checkNight(materialRows.map(r => r.m), first.world);
  // Resampling one polygon edge moves its arithmetic vertex mean, not its OBB.
  const resampled = context(), [a, b] = LM_POLY.rap78;
  resampled.k.poly = [a, ...[0.15, 0.3, 0.45, 0.6, 0.75].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), ...LM_POLY.rap78.slice(1)];
  resampled.k.obb = obbOf(resampled.k.poly);
  resampled.k.centroid = [obb.cx + 50, obb.cz - 40]; resampled.k.lm = [...resampled.k.centroid];
  const frameOBB = resampled.k.frameOBB;
  let frames = 0;
  resampled.k.frameOBB = options => { frames++; assert.equal(options?.long, false); return frameOBB(options); };
  resampled.k.frameFace = () => { throw new Error('do not place at a vertex centroid'); };
  buildWithoutTicks(mod, resampled);
  assert.equal(frames, 1);
  assert.ok(Math.hypot(resampled.k.F.ox - obb.cx, resampled.k.F.oz - obb.cz) <= 0.5,
    'resampling and a wrong centroid do not move the OBB origin');
  // Zero road samples is a fixed finite set and cannot trigger a third worker pass.
  const roadSamples = [];
  for (const value of [0, 9, -7]) {
    const calls = [], ctx = context({ surfaceAt(x, z) { calls.push([x, z]); return value; } });
    buildWithoutTicks(mod, ctx); roadSamples.push(calls);
  }
  assert.deepEqual(roadSamples, [[], [], []]);
  assert.deepEqual(first.pend.colliders, []);
  const { material } = await import('../../js/lm/kit.js');
  first.kitStucco = material('stucco');
  const packet = packetFor(first, info);
  assert.equal(validGeometryPacket(packet), true);
  const converted = convertLandmarkBuffers(packet.buffers, { v: 1, rows: {} });
  assert.equal(converted.buffers.length, buffers.length, 'unmapped custom buckets survive XB9 unchanged');
  assert.deepEqual(converted.converted, { verts: 0, tris: 0 });
  const hydratedWorld = { facadeMats: [] }, iterator = hydrateGeometry(packet, THREE, new Map(), hydratedWorld);
  let step;
  do { step = iterator.next(); } while (!step.done);
  const hydrated = step.value;
  checkNight(hydrated.map(m => m.material), hydratedWorld);
  assert.deepEqual(inventory({ traverse: f => hydrated.forEach(f) }), {
    triangles: counts.triangles, meshCalls: counts.meshCalls, materialGroupDraws: counts.meshCalls,
  });
  const scene = new THREE.Scene();
  const flushed = first.pend.builders.flatMap(B => B.flush(scene, 'lmp_rap78').meshes);
  checkNight(flushed.map(m => m.material), first.world);
  assert.equal(scene.children.filter(o => mod.suppress.groups(o)).length, 0);
  console.log('NX123_RESULT ' + JSON.stringify({ tier, legacy: old, candidate: inventory(scene),
    center: [first.k.F.ox, first.k.F.oz], frontage: info.frontage, depth: info.depth,
    vertices, far, maxDistance, maxLegacyDistance, structuralOutside,
    deterministicBuilds: 2, signText: info.signText, signSize: [sign.map.image.width, sign.map.image.height],
    facadeSize: [facade.width, facade.height], roadSamples, custom: materialRows.map(r => r.mk),
    geometrySHA: sha(JSON.stringify(snapshot(second.pend, info2))), nightHydrated: true }));
}

if (process.env.NX123_CHILD === '1') {
  await tierProbe();
} else {
  test('NX123: SHA-guarded immutable legacy has 60 tris, five meshes, ten material-group draws', () => {
    assert.deepEqual(inventory(legacyCinema()), { triangles: 60, meshCalls: 5, materialGroupDraws: 10 });
  });
  for (const tier of [3, 1]) test(`NX123: real makeCtx/Builder, site, deterministic buffers, suppression and night path at HP_TIER=${tier}`, () => {
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(fileURLToPath(new URL('tests/net/register.mjs', root))).href,
      fileURLToPath(import.meta.url)], {
      cwd: fileURLToPath(root), env: { ...process.env, NX123_CHILD: '1', HP_TIER: String(tier) },
      encoding: 'utf8', timeout: 110000, maxBuffer: 4 << 20,
    });
    if (result.stdout) process.stdout.write(result.stdout);
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const line = result.stdout.split('\n').find(s => s.startsWith('NX123_RESULT '));
    assert.ok(line, 'child completed all behavioral checks');
    assert.equal(JSON.parse(line.slice('NX123_RESULT '.length)).tier, tier);
  });
}
