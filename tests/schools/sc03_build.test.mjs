await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync, existsSync } = await import('node:fs');
const { createHash } = await import('node:crypto');
const THREE = await import('three');
const { plan } = await import('../../js/schools/plan.js');
const { styleFor, LEVELS } = await import('../../js/schools/styles.js');
const { RULES } = await import('../../js/gfx/subsys.js');
const { BRAND_WATCH } = await import('../../js/brands.js');
const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
const { extract, checkTargets, webgl1Matches } = await import('../../tools/gfx/patch_audit.mjs');
async function ownImport(name) {
  const url = new URL('../../js/schools/' + name + '.js', import.meta.url);
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
    throw error;
  }
}
const B = await ownImport('build'), T = await ownImport('tex'), D = await ownImport('data');
const fixture = JSON.parse(readFileSync(new URL('./fixtures/sc02/schools.json', import.meta.url)));
const SCHOOLS = D.SCHOOLS || fixture.schools;
const polygonSchool = s => s.synth !== 2 && s.poly.length;
const POLYGON_SCHOOL = SCHOOLS.find(polygonSchool) || fixture.schools.find(polygonSchool);
const CAPS = [
  { mass: 8000, calls: 1, detail: 400, dc: 1, MiB: .7, K: 3, ledger: 6 },
  { mass: 15000, calls: 2, detail: 1000, dc: 1, MiB: 1.4, K: 4, ledger: 8 },
  { mass: 24000, calls: 2, detail: 3000, dc: 3, MiB: 5.5, K: 6, ledger: 10 },
  { mass: 30000, calls: 2, detail: 4500, dc: 3, MiB: 5.5, K: 8, ledger: 10 },
];
const cache = new WeakMap();
function planned(s, tier) {
  if (!cache.has(s)) cache.set(s, new Map());
  const tiers = cache.get(s);
  if (!tiers.has(tier)) tiers.set(tier, plan(s, tier));
  return tiers.get(tier);
}
const points = ring => Array.from({ length: ring.length / 2 }, (_, i) => ring.slice(i * 2, i * 2 + 2));
function distance(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
function contained(p, ring, margin = 0) {
  const r = points(ring);
  let yes = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if (distance(p, r[i], r[j]) <= margin + 1e-3) return true;
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function geometry(g) {
  assert.ok(g.position instanceof Float32Array);
  assert.ok(g.normal instanceof Float32Array);
  assert.ok(g.index instanceof Uint16Array || g.index instanceof Uint32Array);
  const count = g.position.length / 3;
  assert.equal(g.normal.length, count * 3);
  assert.equal(g.index.length % 3, 0);
  for (const a of Object.values(g).filter(ArrayBuffer.isView)) for (const n of a) assert.ok(Number.isFinite(n));
  for (let i = 0; i < g.normal.length; i += 3) assert.ok(Math.abs(Math.hypot(...g.normal.subarray(i, i + 3)) - 1) < 1e-4);
  for (const i of g.index) assert.ok(i < count);
  for (let i = 0; i < g.index.length; i += 3) {
    const p = [...g.index.subarray(i, i + 3)].map(v => [...g.position.subarray(v * 3, v * 3 + 3)]);
    const u = p[1].map((v, j) => v - p[0][j]), v = p[2].map((x, j) => x - p[0][j]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const stored = g.normal.subarray(g.index[i] * 3, g.index[i] * 3 + 3);
    assert.ok(n.reduce((sum, x, j) => sum + x * stored[j], 0) > 1e-9, 'winding and nondegenerate triangle');
  }
  for (const key of ['color', 'uv', 'tile']) if (g[key]) assert.equal(g[key].length, count * (key === 'color' ? 3 : 2));
  if (g.vertexCount !== undefined) assert.equal(g.vertexCount, count);
}
const allDetail = d => [...Object.values(d.far), ...Object.values(d.near)];
const tris = groups => groups.reduce((n, g) => n + g.index.length / 3, 0);
function campus(g, s) {
  for (let i = 0; i < g.position.length; i += 3) {
    const p = [g.position[i], g.position[i + 2]];
    if (s.synth === 2) assert.ok(Math.hypot(p[0] - s.gate.x, p[1] - s.gate.z) <= s.gate.w / 2 + 3.001);
    else assert.ok(contained(p, s.poly, 2), s.id + ' vertex outside campus ' + p);
  }
}
function translated(s, i) {
  const dx = i % 10 * 400, dz = Math.floor(i / 10) * 400;
  const ring = r => r.map((v, j) => v + (j % 2 ? dz : dx));
  return { ...s, id: s.id + '_' + i, poly: ring(s.poly), blocks: s.blocks.map(b => ({ ...b, ring: ring(b.ring) })),
    gate: { ...s.gate, x: s.gate.x + dx, z: s.gate.z + dz }, flag: { x: s.flag.x + dx, z: s.flag.z + dz },
    road: s.road.map(([x, z]) => [x + dx, z + dz]), roads: s.roads.map(([x, z, a, b, ...rest]) => [x + dx, z + dz, a + dx, b + dz, ...rest]) };
}
function digest(value) {
  if (ArrayBuffer.isView(value)) return createHash('sha256').update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)).digest('hex');
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, digest(v)]));
  return value;
}
function recorder() {
  const canvases = [], rects = [];
  return { canvases, rects, createCanvas(w, h) {
    const ctx = { fillStyle: '', fillRect(...args) { rects.push([this.fillStyle, ...args]); } };
    const canvas = { width: w, height: h, getContext: kind => { assert.equal(kind, '2d'); return ctx; } };
    canvases.push(canvas); return canvas;
  }, createTexture: canvas => new THREE.Texture(canvas) };
}

test('SC03 city massing fits the T3 budget', () => {
  const m = B.buildMassing?.(SCHOOLS, { tier: 3 });
  const tris = m?.tris ?? NaN;
  assert.ok(tris > 0 && tris <= 30000, 'SC03 T3 massing tris ' + tris);
});

for (const tier of [0, 1, 2, 3]) {
  test('SC03 T' + tier + ' massing, detail, atlas and concurrent ledger', () => {
    const cap = CAPS[tier], mass = B.buildMassing?.(SCHOOLS, { tier, planFn: planned });
    assert.ok(mass?.tris > 0 && mass.tris <= cap.mass, 'SC03 massing cap T' + tier);
    assert.ok(mass.calls <= cap.calls);
    geometry(mass.facade);
    if (mass.roof) geometry(mass.roof);
    assert.equal(mass.tris, tris([mass.facade, ...(mass.roof ? [mass.roof] : [])]));
    assert.equal(mass.perSchool.reduce((n, s) => n + s.tris, 0), mass.tris);
    assert.equal(mass.perSchool.length, SCHOOLS.length);
    assert.equal(!!mass.roof, tier > 0);
    const details = [];
    for (const s of SCHOOLS) {
      const one = B.buildMassing([s], { tier, planFn: planned });
      for (const g of [one.facade, ...(one.roof ? [one.roof] : [])]) { geometry(g); campus(g, s); }
      const d = B.buildDetail(s, { tier, planFn: planned });
      for (const g of allDetail(d)) { geometry(g); campus(g, s); }
      assert.equal(d.tris, tris(allDetail(d)));
      assert.equal(d.trisNear, tris(Object.values(d.near)));
      assert.ok(d.tris <= cap.detail, s.id + ' detail cap ' + d.tris);
      assert.deepEqual(Object.keys(d.far).sort(), tier >= 2 ? ['foliage', 'ground', 'solid'] : ['solid']);
      details.push(d);
    }
    const dense = details.sort((a, b) => b.tris - a.tris).slice(0, cap.K);
    const merged = B.mergeDetail(dense, { tier });
    for (const g of Object.values(merged)) geometry(g);
    assert.equal(tris(Object.values(merged)), dense.reduce((n, d) => n + d.tris, 0));
    assert.ok(tris(Object.values(merged)) <= cap.K * cap.detail);
    assert.ok(Object.keys(merged).length <= cap.dc);
    assert.ok(mass.calls + Object.keys(merged).length + 1 + (tier ? 2 : 1) + 2 <= cap.ledger);
    const far = B.mergeDetail(dense, { tier, includeNear: false });
    assert.equal(tris(Object.values(far)), dense.reduce((n, d) => n + d.tris - d.trisNear, 0));
    const recording = recorder(), budget = T.texBudget(tier);
    const atlas = T.createSchoolAtlas({ tier, ...recording });
    assert.equal(recording.canvases.length, budget.canvases.length);
    assert.deepEqual(recording.canvases.map(c => [c.width, c.height]), budget.canvases.map(c => [c.w, c.h]));
    assert.equal(atlas.texture.generateMipmaps, true);
    assert.equal(budget.bytes, recording.canvases.reduce((n, c) => n + c.width * c.height * 4 * (atlas.texture.generateMipmaps ? 4 / 3 : 1), 0));
    assert.equal(budget.bytes, budget.canvases.reduce((n, c) => n + c.w * c.h * 4 * (c.mips ? 4 / 3 : 1), 0));
    assert.equal(budget.MiB, budget.bytes / 1048576);
    assert.ok(budget.MiB <= cap.MiB);
    assert.ok(budget.MiB + (tier >= 2 ? 4.75 : tier ? 1.2 : 1.2) <= (tier >= 2 ? 12 : tier ? 3 : 2));
    assert.equal(atlas.cellPx, tier >= 2 ? 256 : 128);
    for (const lv of LEVELS) {
      assert.equal(atlas.cells[lv].day.length, 2);
      assert.equal(!!atlas.cells[lv].night, tier >= 1);
    }
    assert.deepEqual(atlas.cells.lc, atlas.cells.thpt);
    assert.equal(atlas.cells.yard.length, 2); assert.equal(atlas.cells.white.length, 2);
    assert.ok(recording.rects.length > 50);
    const mats = B.createSchoolMaterials({ tier, atlas });
    const meshes = [...B.toMeshes(mass, mats), ...B.toMeshes(merged, mats)];
    assert.equal(meshes.length, mass.calls + Object.keys(merged).length);
    for (const mesh of meshes) {
      assert.match(mesh.name, /^lmp_school_/);
      assert.equal(RULES.find(([, re]) => re.test(mesh.name))?.[0], 'landmarks');
      assert.match(mesh.material.name, /^lmp_school_/);
      assert.equal(mesh.geometry.groups.length, 0);
    }
    const ids = meshes.map(m => m.geometry.uuid), versions = meshes.map(m => m.material.version);
    B.setSchoolNight(mats, true); B.setSchoolNight(mats, false);
    assert.deepEqual(meshes.map(m => m.geometry.uuid), ids);
    assert.deepEqual(meshes.map(m => m.material.version), versions);
    let disposed = 0; atlas.texture.addEventListener('dispose', () => disposed++);
    atlas.dispose(); atlas.dispose(); assert.equal(disposed, 1);
    for (const mesh of meshes) mesh.geometry.dispose();
    for (const mat of [mats.facade, mats.roof, ...Object.values(mats.detail)].filter(Boolean)) mat.dispose();
  });
  test('SC03 T' + tier + ' sixty translated schools fit the city cap', () => {
    const sixty = Array.from({ length: 60 }, (_, i) => translated(SCHOOLS[i % SCHOOLS.length], i));
    const m = B.buildMassing(sixty, { tier });
    assert.ok(m.tris > 0 && m.tris <= CAPS[tier].mass);
    assert.ok(m.calls <= CAPS[tier].calls);
    assert.equal(m.perSchool.length, 60);
    geometry(m.facade); if (m.roof) geometry(m.roof);
  });
  test('SC03 T' + tier + ' array hashes and injected canvas commands are deterministic', () => {
    assert.deepEqual(digest(B.buildMassing(SCHOOLS, { tier, planFn: planned })), digest(B.buildMassing(SCHOOLS, { tier, planFn: planned })));
    const s = POLYGON_SCHOOL, before = JSON.stringify(s);
    assert.deepEqual(digest(B.buildDetail(s, { tier, planFn: planned })), digest(B.buildDetail(s, { tier, planFn: planned })));
    assert.equal(JSON.stringify(s), before);
    const a = recorder(), b = recorder();
    T.createSchoolAtlas({ tier, ...a }).dispose(); T.createSchoolAtlas({ tier, ...b }).dispose();
    assert.deepEqual(a.rects, b.rects);
  });
  test('SC03 T' + tier + ' gate gap, explicit post spacing and gate-only campus', () => {
    const s = POLYGON_SCHOOL, p = structuredClone(planned(s, tier));
    const g = p.gate = { x: 30, z: 30, th: .47, w: 6, h: 3.6, kind: 'piersLintel' };
    const u = [Math.cos(g.th), -Math.sin(g.th)], n = [Math.sin(g.th), Math.cos(g.th)];
    const at = x => [g.x + u[0] * x, g.z + u[1] * x];
    p.fence = [{ a: at(-15), b: at(15), h: 2, kind: 'pierRail', post: tier >= 2 ? 2.5 : 0 }];
    p.yard = null; p.trees = [];
    const d = B.buildDetail(s, { tier, planFn: () => p });
    for (const geom of allDetail(d)) for (let i = 0; i < geom.position.length; i += 3) {
      const dx = geom.position[i] - g.x, dz = geom.position[i + 2] - g.z;
      if (geom.position[i + 1] <= 2.001) assert.ok(Math.abs(dx * u[0] + dz * u[1]) >= g.w / 2 - .001 || Math.abs(dx * n[0] + dz * n[1]) > 1.2);
    }
    const noPosts = B.buildDetail(s, { tier, planFn: () => ({ ...p, fence: p.fence.map(f => ({ ...f, post: 0 })) }) });
    assert.equal(noPosts.trisNear, 0);
    if (tier >= 2) assert.ok(d.trisNear > noPosts.trisNear);
    else {
      const fence = d.far.solid, expected = new THREE.Color(styleFor(s.lv).fence.stripColor);
      let vertices = 0;
      for (let i = 0; i < fence.position.length; i += 3) {
        const dx = fence.position[i] - g.x, dz = fence.position[i + 2] - g.z;
        if (Math.abs(dx * u[0] + dz * u[1]) <= g.w / 2 + 1) continue;
        vertices++;
        assert.ok(fence.position[i + 1] <= .901, 'low-tier fence stays below the gate piers');
        for (const [j, channel] of ['r', 'g', 'b'].entries()) assert.ok(Math.abs(fence.color[i + j] - expected[channel]) < 1e-6);
      }
      assert.ok(vertices > 0);
      assert.ok(expected.r > .7 && expected.g > .7 && expected.b > .6, 'cream fence');
    }
    const point = fixture.schools.find(s => s.synth === 2);
    const only = B.buildDetail(point, { tier });
    assert.ok(only.tris > 0 && only.tris <= CAPS[tier].detail);
    assert.equal(only.trisNear, 0);
    for (const geom of allDetail(only)) campus(geom, point);
  });
}

test('SC03 facade patches both Lambert shaders with pre-wrap gradients and stable uniforms', () => {
  for (const tier of [0, 3]) {
    const atlas = T.createSchoolAtlas({ tier, ...recorder() });
    const mats = B.createSchoolMaterials({ tier, atlas }), other = B.createSchoolMaterials({ tier, atlas });
    assert.equal(mats.facade.isMeshLambertMaterial, true);
    const shader = { ...THREE.ShaderLib.lambert, uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.lambert.uniforms) };
    mats.facade.onBeforeCompile(shader);
    assert.notEqual(shader.vertexShader, THREE.ShaderLib.lambert.vertexShader);
    assert.notEqual(shader.fragmentShader, THREE.ShaderLib.lambert.fragmentShader);
    assert.match(shader.vertexShader, /attribute vec2 tile/);
    assert.match(shader.fragmentShader, /textureGrad\(/);
    assert.match(shader.fragmentShader, /uSchoolNight/);
    assert.match(shader.fragmentShader, /dot\(schoolSample\.rgb,\s*vec3\(0\.2126,\s*0\.7152,\s*0\.0722\)\)/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance\s*\+=\s*litMask\s*\*\s*vec3\(1\.0,\s*0\.85,\s*0\.54\)\s*\*\s*0\.6\s*\*\s*uSchoolNight/);
    assert.doesNotMatch(shader.fragmentShader, /texture2D\(/);
    assert.ok(shader.fragmentShader.indexOf('dFdx(') < shader.fragmentShader.indexOf('fract('));
    assert.equal(mats.facade.customProgramCacheKey(), other.facade.customProgramCacheKey());
    const uniform = shader.uniforms.uSchoolNight, version = mats.facade.version;
    B.setSchoolNight(mats, true); assert.equal(uniform.value, tier ? 1 : 0);
    B.setSchoolNight(mats, false); assert.equal(uniform.value, 0);
    assert.equal(mats.facade.version, version);
    if (tier >= 2) assert.equal(mats.detail.ground.polygonOffset, true);
    atlas.dispose();
  }
});

test('SC03 explicit tiers, frozen stream and empty packets', () => {
  assert.deepEqual(B.STREAM, { 3: { R: 300, K: 8, near: 150 }, 2: { R: 260, K: 6, near: 130 }, 1: { R: 180, K: 4, near: 90 }, 0: { R: 120, K: 3, near: 60 } });
  assert.ok(Object.isFrozen(B.STREAM) && Object.values(B.STREAM).every(Object.isFrozen));
  assert.ok(Object.isFrozen(B.SCHOOL_BUDGET) && Object.values(B.SCHOOL_BUDGET).every(Object.isFrozen));
  for (const bad of [-1, 4, 1.5, NaN, Infinity, '2', null, true]) {
    assert.throws(() => T.texBudget(bad), TypeError);
    assert.throws(() => B.buildMassing([], { tier: bad }), TypeError);
    assert.throws(() => B.buildDetail(POLYGON_SCHOOL, { tier: bad }), TypeError);
    assert.throws(() => B.mergeDetail([], { tier: bad }), TypeError);
  }
  for (const tier of [0, 1, 2, 3]) {
    const m = B.buildMassing([], { tier });
    assert.equal(m.tris, 0); assert.equal(m.calls, 0); geometry(m.facade);
    assert.deepEqual(B.mergeDetail([], { tier }), {});
  }
});

test('SC03 all level cells, storey UVs, white roofs and deterministic corridor lights', () => {
  for (const tier of [0, 1, 2, 3]) {
    const recording = recorder(), atlas = T.createSchoolAtlas({ tier, ...recording });
    const { w, h } = T.texBudget(tier).canvases[0];
    assert.equal(w, tier >= 2 ? 1024 : 512);
    assert.equal(h, tier === 0 ? 256 : w);
    const cell = atlas.cellPx;
    for (const lv of LEVELS) {
      const style = styleFor(lv), s = { ...POLYGON_SCHOOL, lv }, height = style.storeyH * style.floors[0];
      const p = { ...planned(POLYGON_SCHOOL, tier), blocks: [{ ring: [10, 10, 48, 10, 48, 20, 10, 20], h: height,
        fl: style.floors[0], roof: style.roof, src: 'fixture' }] };
      const m = B.buildMassing([s], { tier, planFn: () => p });
      const f = m.facade;
      assert.equal(f.uv[2], 0); assert.equal(f.uv[4], 10);
      assert.equal(f.uv[3], style.floors[0]);
      assert.deepEqual([...f.tile.slice(0, 2)], atlas.cells[lv].day);
      if (!tier) {
        let whiteVertices = 0;
        for (let i = 0; i < f.position.length / 3; i++) if (f.normal[i * 3 + 1] > .9) {
          assert.deepEqual([...f.tile.slice(i * 2, i * 2 + 2)], atlas.cells.white); whiteVertices++;
          const expected = new THREE.Color(style.roof.color);
          assert.ok(Math.abs(f.color[i * 3] - expected.r) < 1e-6);
        }
        assert.ok(whiteVertices >= 3);
      } else if (lv !== 'lc') {
        const [x, y] = atlas.cells[lv].night, left = x * w, top = (1 - y) * h - cell;
        const panes = recording.rects.filter(([, px, py, rw, rh]) => px >= left && px < left + cell && py >= top && py < top + cell && Math.abs(rw - cell * .14) < 1e-6 && Math.abs(rh - cell * .19) < 1e-6);
        assert.equal(panes.length, 10);
        assert.equal(panes.filter(([color]) => color === '#ffd98a').length, 3, 'three warm lit panes, independent of trim');
      }
      geometry(f); if (m.roof) geometry(m.roof);
    }
    atlas.dispose();
  }
});

test('SC03 yard holes preserve block footprints and merged indices cross 16-bit capacity', () => {
  const s = SCHOOLS.find(s => polygonSchool(s) && planned(s, 3).yard?.holes.length)
    || fixture.schools.find(s => polygonSchool(s) && planned(s, 3).yard?.holes.length);
  const p = planned(s, 3), detail = B.buildDetail(s, { tier: 3, planFn: () => p });
  assert.ok(p.yard && p.yard.holes.length > 0);
  const ground = detail.far.ground;
  let area = 0;
  for (let i = 0; i < ground.index.length; i += 3) {
    const tri = [...ground.index.slice(i, i + 3)].map(v => [ground.position[v * 3], ground.position[v * 3 + 2]]);
    area += Math.abs((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1])) / 2;
    const center = [tri.reduce((n, q) => n + q[0], 0) / 3, tri.reduce((n, q) => n + q[1], 0) / 3];
    for (const hole of p.yard.holes) assert.equal(contained(center, hole), false);
  }
  assert.ok(Math.abs(area - p.yard.area) < .02);
  const originalCount = detail.far.solid.vertexCount + detail.near.solid.vertexCount;
  const copies = Array(Math.ceil(65536 / originalCount) + 1).fill(detail);
  const merged = B.mergeDetail(copies, { tier: 3 });
  assert.ok(merged.solid.index instanceof Uint32Array);
  assert.ok(Math.max(...merged.solid.index.slice(-120)) > 65535);
  assert.equal(merged.solid.vertexCount, copies.length * originalCount);
  geometry(merged.solid);
});

test('SC03 pathological detail density keeps the gate and caps buffers', () => {
  for (const tier of [0, 1, 2, 3]) {
    const s = POLYGON_SCHOOL, p = structuredClone(planned(s, tier));
    p.fence = Array.from({ length: 2500 }, (_, i) => ({ a: [10, i + 100], b: [30, i + 100], h: 2, kind: 'pierRail', post: .1 }));
    p.trees = []; p.yard = null;
    const detail = B.buildDetail(s, { tier, planFn: () => p });
    assert.ok(detail.tris > 0 && detail.tris <= CAPS[tier].detail);
    for (const g of allDetail(detail)) geometry(g);
    assert.ok(allDetail(detail).reduce((n, g) => n + g.vertexCount, 0) <= CAPS[tier].detail * 3);
  }
  for (const tier of [2, 3]) {
    const s = POLYGON_SCHOOL, p = { ...planned(s, tier), fence: [], yard: null,
      trees: Array.from({ length: 8 }, (_, i) => ({ x: 10 + i * 6, z: 10, r: .4 })) };
    const detail = B.buildDetail(s, { tier, planFn: () => p }), foliage = detail.near.foliage;
    const treeTris = (tier === 3 ? 3 : 2) * 20, colors = new Set();
    assert.equal(foliage.index.length / 3, 6 * treeTris, 'six trees with overlapping detail-0 icosahedra');
    const verticesPerTree = foliage.vertexCount / 6;
    for (let i = 0; i < 6; i++) {
      const at = i * verticesPerTree * 3;
      const color = new THREE.Color().setRGB(...foliage.color.slice(at, at + 3)).getHex();
      colors.add(color);
      for (const shift of [16, 8, 0]) {
        const channel = color >> shift & 255, green = 0x3f7a3a >> shift & 255;
        assert.ok(Math.abs(channel - green) <= green * .08 + 1, 'hashed green canopy palette');
      }
    }
    assert.ok(colors.size > 1, 'per-tree colour variation');
    const trunk = detail.near.solid, verticesPerTrunk = trunk.vertexCount / 6;
    for (let i = 0; i < 6; i++) {
      const positions = trunk.position.slice(i * verticesPerTrunk * 3, (i + 1) * verticesPerTrunk * 3);
      for (const axis of [0, 2]) {
        const values = positions.filter((_, j) => j % 3 === axis);
        assert.ok(Math.max(...values) - Math.min(...values) >= .24, 'trunk radius at least 0.12 m');
      }
    }
    for (const g of allDetail(detail)) geometry(g);
    assert.ok(detail.tris <= CAPS[tier].detail);
  }
});

test('SC03 massing simplifies complex rings, restricts pitched roofs and degrades crowded cities', () => {
  const s = POLYGON_SCHOOL, rectangle = [10, 10, 50, 10, 50, 20, 10, 20];
  const block = { ring: rectangle, fl: 3, h: 10.8, roof: styleFor('th').roof, src: 'fixture' };
  const base = { ...planned(s, 3), blocks: [block] };
  const hip = B.buildMassing([s], { tier: 3, planFn: () => base });
  assert.ok(Math.max(...hip.roof.position.filter((_, i) => i % 3 === 1)) > block.h);
  const flat = B.buildMassing([s], { tier: 0, planFn: () => base });
  assert.equal(Math.max(...flat.facade.position.filter((_, i) => i % 3 === 1)), Math.fround(block.h));
  const circle = Array.from({ length: 256 }, (_, i) => [30 + 15 * Math.cos(i * Math.PI / 128), 30 + 15 * Math.sin(i * Math.PI / 128)]).flat();
  const dense = { ...base, blocks: [{ ...block, ring: circle }] };
  const m = B.buildMassing([s], { tier: 3, planFn: () => dense });
  assert.ok(m.tris < 1000); geometry(m.facade); geometry(m.roof);
  const curvedCity = B.buildMassing(Array.from({ length: 1300 }, (_, i) => ({ ...s, id: 'curved_' + i })), { tier: 3, planFn: () => dense });
  assert.ok(curvedCity.tris <= 30000 && curvedCity.perSchool.every(row => row.tris > 0));
  assert.equal(Math.max(...curvedCity.roof.position.filter((_, i) => i % 3 === 1)), Math.fround(block.h));
  geometry(curvedCity.facade); geometry(curvedCity.roof);
  const many = Array.from({ length: 5000 }, (_, i) => ({ ...s, id: 'crowded_' + i }));
  const crowded = B.buildMassing(many, { tier: 0, planFn: () => base });
  assert.ok(crowded.tris <= 8000 && crowded.tris > 0);
  assert.equal(crowded.perSchool.length, many.length);
  assert.throws(() => B.buildMassing([s], { tier: 0, planFn: () => ({ ...base, blocks: Array(1200).fill(block) }) }), RangeError);
});

test('SC03 school source has no forbidden imports, timers, text or brands; shader anchors match r186', () => {
  for (const name of ['build', 'tex']) {
    const url = new URL('../../js/schools/' + name + '.js', import.meta.url);
    assert.ok(existsSync(url));
    const source = readFileSync(url, 'utf8');
    assert.doesNotMatch(source, /[À-ỹ]/u);
    assert.doesNotMatch(source, /Math\.random\s*\(|Date\.now\s*\(|setInterval\s*\(/);
    assert.doesNotMatch(source, /(?:from\s*|import\s*\()['"][^'"]*(?:school_kit|thptnq|\/nq\/|gfx\/materials)/);
    assert.doesNotMatch(source, /fillText|drawImage|<svg|isWebGL2|derivatives\s*:\s*true/);
    assert.deepEqual(brandHits(source), []);
    for (const brand of BRAND_WATCH) assert.ok(!source.toUpperCase().includes("'" + brand + "'"));
    assert.deepEqual(webgl1Matches(source), []);
    assert.deepEqual(checkTargets(extract(source, 'js/schools/' + name + '.js'), THREE).filter(t => t.status === 'missing'), []);
  }
});
