await import('../net/register.mjs');
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const THREE = await import('three');
const {ROOM_BUDGETS} = await import('../../js/shared/interior.js');
const oracle = JSON.parse(fs.readFileSync(new URL('./fixtures/nx52/d3_retail.json', import.meta.url), 'utf8'));
const builderURL = new URL('../../js/interior/shop4_retail.js', import.meta.url);
const dataURL = new URL('../../js/shared/shop4_retail_data.js', import.meta.url);
const generatorURL = new URL('../../tools/v2/gen_shop_retail.mjs', import.meta.url);
let createShopKit;
try {
  ({createShopKit} = await import('../../js/interior/shop4_retail.js'));
} catch (error) {
  // Only the missing builder itself may use the old scene. Broken dependencies
  // and constructor errors must reach the test runner unchanged.
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== builderURL.href) throw error;
  const {createShop4Scene} = await import('../../js/interior/shop4.js');
  createShopKit = ({shopType, tier = 1} = {}) => {
    const view = createShop4Scene({shopType}, tier);
    return {...view, root: view.scene};
  };
}
const types = ['tap_hoa', 'sap_cho', 'quan_ao'];
const DEG = Math.PI / 180;
const rows = [], matrices = [];
const hash = value => createHash('sha256').update(value).digest('hex');
const active = (o, level) => (o?.level ?? 1) <= level;
const rect = ([id, prop, x, z, w, d, o, key]) => ({id, prop, x, z, w, d, o, ...(key ? {key} : {})});
const point = ([id, act, x, z, yaw, o]) => ({id, act, x, y: o.y ?? 0, z, yaw, o});
const recipes = {san_men_60: 'ceramic', san_xi_mang: 'concrete', san_da_mai: 'terrazzo'};
function expectedLayout(shopType, level) {
  const s = oracle.shops[shopType], [W, D, H] = s.room;
  const rects = s.rects.map(rect).filter(r => active(r.o, level));
  const points = s.points.map(point).filter(p => active(p.o, level));
  const finish = id => oracle.furniture.find(r => r.id === id);
  return {version: 1, units: 'm', yaw: 'deg', shopType, designType: shopType, level,
    room: {W, D, H}, bounds: {min: [-2, 0, 0], max: [W, H, D]},
    entry: points.find(p => p.act === 'enter'), points, seats: s.levels[level].seatList,
    rects, walls: s.walls.filter(w => active(w[7], level)),
    solids: rects.filter(r => r.prop !== 'decor' && !['seats', 'zone'].includes(r.o.kind) && oracle.parts[r.key]?.some(p => p.m !== 'decal'))
      .map(r => ({id: r.id, x: r.x, z: r.z, w: r.w, d: r.d, yaw: r.o.rot ?? 0})),
    finish: {wall: finish(s.wallFinish), floor: {...finish(s.floorFinish), recipe: recipes[s.floorFinish]}}, light: s.light};
}
function frozen(value) {
  if (!value || typeof value !== 'object') return;
  assert.ok(Object.isFrozen(value), 'all DTO objects and arrays must be frozen');
  for (const child of Object.values(value)) frozen(child);
}
function traverseCounts(root) {
  let calls = 0, triangles = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    calls++;
    const g = o.geometry;
    triangles += (g.index ? g.index.array.length : g.getAttribute('position').array.length / 3) / 3 * (o.isInstancedMesh ? o.count : 1);
  });
  return {calls, triangles};
}
function instances(root) {
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse(o => {
    if (!o.isInstancedMesh) return;
    for (let i = 0; i < o.count; i++) {
      const m = new THREE.Matrix4();
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
      const c = new THREE.Color(); if (o.instanceColor) o.getColorAt(i, c);
      out.push({batch: o.name, matrix: m.toArray(), colour: c.toArray(), taper: o.geometry.getAttribute('g23Taper')?.getX(i), mesh: o});
    }
  });
  return out;
}
// Analytic centre rotation is deliberately independent of production rectMatrix.
function partMatrix(p, r) {
  const yaw = (r?.o.rot ?? 0) * DEG, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const dx = p.p[0] - (r?.w ?? 0) / 2, dz = p.p[2] - (r?.d ?? 0) / 2;
  const position = new THREE.Vector3((r?.x ?? 0) + (r?.w ?? 0) / 2 + cs * dx + sn * dz,
    (r?.o.y ?? 0) + p.p[1], (r?.z ?? 0) + (r?.d ?? 0) / 2 - sn * dx + cs * dz);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((p.rx ?? 0) * DEG, (p.ry ?? 0) * DEG, (p.rz ?? 0) * DEG)));
  const scale = p.t === 'c' ? [p.s[1], p.s[2], p.s[1]] : p.t === 'p' ? [...p.s, 1] : p.s;
  return new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(...scale)).toArray();
}
const closeMatrix = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 3e-5);
const box = (p, s, m, c) => ({t: 'b', p, s, m, c});
function shellParts(layout) {
  const {W, D, H} = layout.room, wall = layout.finish.wall.flags.colour;
  return [box([W / 2, H / 2, -.12], [W, H, .24], 'matte', wall),
    box([W, .15, D / 2], [.18, .3, D], 'matte', wall),
    box([W / 2, .15, D], [W, .3, .18], 'matte', wall),
    box([-1, -.08, D / 2], [2, .16, D], 'matte', 'f.concrete'),
    box([-2, .15, D / 2], [.18, .3, D], 'matte', wall),
    box([0, H - .18, D / 2], [.38, .36, D], 'metal', 'm.alu')];
}
function wallParts(layout) {
  const out = [];
  for (const [, kind, wall, u0, u1, y0, y1] of layout.walls) {
    if (kind !== 'wall_mirror') continue;
    assert.equal(wall, 'B');
    const cx = (u0 + u1) / 2, cy = (y0 + y1) / 2, w = u1 - u0, h = y1 - y0;
    out.push({t: 'p', p: [cx, cy, .035], s: [w, h], m: 'glass', c: 'g.clear'},
      box([cx, y0, .02], [w, .035, .04], 'metal', 'm.alu'),
      box([cx, y1, .02], [w, .035, .04], 'metal', 'm.alu'),
      box([u0, cy, .02], [.035, h, .04], 'metal', 'm.alu'),
      box([u1, cy, .02], [.035, h, .04], 'metal', 'm.alu'));
  }
  return out;
}
function expectedParts(layout, tier) {
  const parts = [...shellParts(layout), ...wallParts(layout)].map(p => ({p}));
  for (const r of layout.rects) if (r.key && r.prop !== 'decor' && !['zone', 'seats'].includes(r.o.kind)) {
    for (const p of oracle.parts[r.key]) if (p.m !== 'decal') parts.push({p, r});
  }
  return parts.filter(({p}) => tier > 1 || !p.note?.includes('T>=2')).map(({p, r}) => ({
    batch: `d3:${p.t}:${p.m ?? 'matte'}`, matrix: partMatrix(p, r),
    colour: new THREE.Color(oracle.materials.colours[p.m === 'glass' && tier <= 1 ? 'g.tint' : p.c ?? 'paper'] ?? p.c).toArray(),
    taper: p.t === 'c' ? p.s[0] / p.s[1] : 1,
  }));
}
async function dataModule() {
  assert.ok(fs.existsSync(dataURL), 'the pure D3 data module must be present');
  return import('../../js/shared/shop4_retail_data.js');
}
after(() => {
  if (!process.env.NX52_EVIDENCE_DIR) return;
  fs.mkdirSync(process.env.NX52_EVIDENCE_DIR, {recursive: true});
  fs.writeFileSync(path.join(process.env.NX52_EVIDENCE_DIR, 'counts.json'), JSON.stringify(rows, null, 2) + '\n');
  fs.writeFileSync(path.join(process.env.NX52_EVIDENCE_DIR, 'matrices.json'), JSON.stringify(matrices) + '\n');
});

test('tap_hoa authored sf1-sf6 at 180 degrees and asymmetric cooler at 270 degrees emit centre-rotated instance matrices', () => {
  const kit = createShopKit({shopType: 'tap_hoa', level: 4, tier: 3});
  try {
    const actual = instances(kit.root), layout = expectedLayout('tap_hoa', 4);
    for (const id of ['sf1', 'sf2', 'sf3', 'sf4', 'sf5', 'sf6', 'cooler']) {
      const r = layout.rects.find(r => r.id === id);
      // The shelf back panel is asymmetric in z; the cooler's lit face is
      // asymmetric in x/z and checks the 270-degree normal as well as position.
      const p = oracle.parts[r.key][id === 'cooler' ? 1 : 0];
      const expected = partMatrix(p, r);
      assert.ok(actual.some(a => closeMatrix(a.matrix, expected)), `${id}: actual authored part matrix missing: ${JSON.stringify(expected)}`);
    }
  } finally { kit.dispose(); }
});

test('all 48 retail rows preserve authored IDs/options/points/finishes and every actual instance, with actor budget headroom', () => {
  for (const shopType of types) for (let level = 1; level <= 4; level++) for (let tier = 0; tier <= 3; tier++) {
    const args = Object.freeze({shopType, level, tier}), kit = createShopKit(args);
    try {
      const expected = expectedLayout(shopType, level), before = JSON.stringify(expected);
      const actual = instances(kit.root), wanted = expectedParts(expected, tier);
      assert.equal(actual.length, wanted.length, `${shopType} L${level} T${tier}: exact authored part count (no filler slots)`);
      const remaining = [...actual];
      for (const p of wanted) {
        const i = remaining.findIndex(a => a.batch === p.batch && closeMatrix(a.matrix, p.matrix));
        assert.notEqual(i, -1, `${shopType} L${level} T${tier}: missing ${p.batch} ${JSON.stringify(p.matrix)}`);
        const [found] = remaining.splice(i, 1);
        assert.ok(found.colour.every((n, j) => Math.abs(n - p.colour[j]) < 1e-6), 'authored colour / opaque glass tint');
        assert.ok(Math.abs(found.taper - p.taper) < 1e-6, 'authored cylinder taper');
      }
      assert.deepEqual(kit.layout, expected);
      assert.equal(JSON.stringify(expected), before, 'oracle inputs are unchanged');
      assert.equal(kit.version, 1); assert.equal(kit.shopType, shopType); assert.equal(kit.designType, shopType);
      assert.equal(kit.level, level); assert.equal(kit.tier, tier);
      assert.ok(kit.root.isGroup); assert.equal(kit.root.parent, null);
      frozen(kit.layout);
      kit.root.traverse(o => {
        assert.ok(!o.isLight && !o.isScene && !o.isCamera && !o.isSprite, 'detached static geometry only');
        assert.equal(o.userData.text, undefined, 'no labels');
        if (o.geometry?.parameters.radialSegments) assert.equal(o.geometry.parameters.radialSegments, [6, 8, 10, 12][tier]);
        if (o.name.endsWith(':glass')) assert.equal(o.material.transparent, tier >= 2);
      });
      const floors = kit.root.children.filter(o => o.isMesh && !o.isInstancedMesh);
      assert.equal(floors.length, 1, 'one kit.floor; all fixtures/shell are batches');
      const floor = floors[0];
      assert.equal(floor.geometry.parameters.width, expected.room.W);
      assert.equal(floor.geometry.parameters.height, expected.room.D);
      assert.ok(Math.abs(floor.rotation.x + Math.PI / 2) < 1e-10);
      assert.deepEqual(floor.position.toArray(), [expected.room.W / 2, 0, expected.room.D / 2]);
      assert.equal(floor.material.color.getHexString(), oracle.materials.colours[expected.finish.floor.flags.colour].slice(1).toLowerCase());
      assert.ok(floor.material.map?.isCanvasTexture, 'floor recipe uses owned procedural map');
      const counts = traverseCounts(kit.root);
      assert.deepEqual(kit.counts, counts);
      assert.ok(counts.calls <= ROOM_BUDGETS[tier].calls * .75);
      assert.ok(counts.triangles <= ROOM_BUDGETS[tier].triangles * .75);
      rows.push({shopType, level, tier, ...counts, maxCalls: ROOM_BUDGETS[tier].calls * .75, maxTriangles: ROOM_BUDGETS[tier].triangles * .75});
      matrices.push({shopType, level, tier, instances: actual.map(({mesh, ...a}) => a)});
      // These three approved retail templates have no waiting-seat/group rows.
      // Do not turn a clearance area or a generic scene chair into a keyed seat.
      assert.deepEqual(kit.layout.seats, []);
      assert.deepEqual(oracle.seatGroups, {});
      assert.ok(expected.solids.every(s => !/^d\d/.test(s.id)));
      if (level > 1) {
        const previous = expectedLayout(shopType, level - 1);
        for (const field of ['rects', 'points', 'solids']) for (const p of previous[field]) assert.ok(kit.layout[field].some(n => n.id === p.id), `${field} level inclusion`);
        for (const w of previous.walls) assert.ok(kit.layout.walls.some(n => n[0] === w[0]), 'wall level inclusion');
      }
    } finally { kit.dispose(); kit.dispose(); }
  }
  assert.equal(rows.length, 48);
  console.log(`NX52_ROWS ${rows.length} CPU geometry/count rows; no rendering claim`);
});

test('pure data exports are real, deeply frozen and importable without DOM; all D3 part recipes and source hashes survive', async () => {
  const mod = await dataModule();
  assert.deepEqual(mod.SHOP_KIT_DTO, {version: 1, units: 'm', yaw: 'deg', ownership: 'kit'});
  assert.deepEqual(mod.SHOP_KIT_TYPES, types);
  assert.equal(typeof mod.getShopKitLayout, 'function'); assert.equal(typeof createShopKit, 'function');
  frozen(mod.SHOP_KIT_DTO); frozen(mod.SHOP_KIT_TYPES); frozen(mod.KIT_DATA);
  assert.deepEqual(Object.keys(mod.KIT_DATA).sort(), ['materials', 'props', 'budgets', 'lights', 'camera', 'sourceHashes'].sort());
  assert.deepEqual(mod.KIT_DATA.props, {parts: oracle.parts});
  assert.deepEqual(mod.KIT_DATA.materials, oracle.materials);
  assert.deepEqual(mod.KIT_DATA.sourceHashes, oracle.sourceHashes);
  assert.deepEqual(mod.KIT_DATA.budgets, {cyl: oracle.cyl});
  assert.deepEqual(mod.KIT_DATA.lights, oracle.lights); assert.deepEqual(mod.KIT_DATA.camera, oracle.camera);
  const before = JSON.stringify(mod.KIT_DATA);
  for (const shopType of types) for (let level = 1; level <= 4; level++) {
    const layout = mod.getShopKitLayout(shopType, level); frozen(layout);
    assert.deepEqual(layout, expectedLayout(shopType, level));
    assert.throws(() => { layout.rects[0].o.rot = 90; }, TypeError);
    const args = Object.freeze({shopType, level, tier: 0});
    const a = createShopKit(args); a.dispose();
    assert.deepEqual(mod.getShopKitLayout(shopType, level), layout);
  }
  assert.equal(JSON.stringify(mod.KIT_DATA), before, 'builder cannot mutate generated recipes');
  const source = fs.readFileSync(dataURL, 'utf8');
  assert.doesNotMatch(source, /\bimport\s*(?:\(|[{'"*])/);
  assert.doesNotMatch(source, /\.svg\b|assets\/plans|\/Users\/|[A-Z]:[\\/]/);
  const probe = spawnSync(process.execPath, ['--input-type=module', '-e', `delete globalThis.document;delete globalThis.window;const m=await import(${JSON.stringify(dataURL.href)});if(m.getShopKitLayout('sap_cho',4).room.W!==8)throw Error('DTO import');console.log('NX52_PURE_IMPORT_OK')`], {encoding: 'utf8', timeout: 30000});
  assert.equal(probe.status, 0, probe.stderr); assert.match(probe.stdout, /NX52_PURE_IMPORT_OK/);
});

test('floor maps execute the selected finish recipe on their own canvas', () => {
  const original = document.createElement;
  const traces = new WeakMap();
  document.createElement = function (...args) {
    const canvas = original.apply(this, args), getContext = canvas.getContext;
    const calls = []; traces.set(canvas, calls);
    canvas.getContext = function (...contextArgs) {
      const ctx = getContext.apply(this, contextArgs);
      return new Proxy(ctx, {get(target, key) {
        const value = Reflect.get(target, key);
        if (typeof value !== 'function') return value;
        return (...a) => { calls.push([key, ...a]); return value.apply(target, a); };
      }});
    };
    return canvas;
  };
  try {
    for (const shopType of types) {
      const kit = createShopKit({shopType, level: 1, tier: 1});
      try {
        const floor = kit.root.children.find(o => o.isMesh && !o.isInstancedMesh && o.geometry.type === 'PlaneGeometry');
        assert.ok(floor?.material.map?.image, 'kit floor owns a recipe canvas');
        const fill = traces.get(floor.material.map.image).filter(c => c[0] === 'fillRect');
        if (shopType === 'quan_ao') {
          assert.equal(fill.length, 262, 'terrazzo background, 260 speckles, brass strip');
          assert.deepEqual(fill.at(-1), ['fillRect', 0, 0, 1, 128]);
        } else {
          assert.equal(fill.length, 151, 'kit ceramic/concrete background and 150 neutral speckles');
        }
      } finally { kit.dispose(); }
    }
  } finally { document.createElement = original; }
});

test('invalid type/level/tier and material ports use the shared errors', async () => {
  const {getShopKitLayout} = await dataModule();
  for (const shopType of [undefined, null, 'tiem_anh', 'chup_anh', 'sua_xe', 'market', '__proto__', 'constructor', {}, 1]) {
    assert.throws(() => getShopKitLayout(shopType, 1), {name: 'TypeError', message: 'invalid_shop_kit'});
    assert.throws(() => createShopKit({shopType, level: 1}), {name: 'TypeError', message: 'invalid_shop_kit'});
  }
  for (const level of [undefined, null, 0, 5, 1.1, '1', NaN, Infinity]) {
    assert.throws(() => getShopKitLayout('tap_hoa', level), {name: 'TypeError', message: 'invalid_shop_kit'});
    assert.throws(() => createShopKit({shopType: 'tap_hoa', level}), {name: 'TypeError', message: 'invalid_shop_kit'});
  }
  assert.throws(() => createShopKit(), {name: 'TypeError', message: 'invalid_shop_kit'});
  for (const tier of [-1, 4, 1.5, '1', null, NaN, Infinity]) assert.throws(() => createShopKit({shopType: 'tap_hoa', level: 1, tier}), {name: 'TypeError', message: 'invalid_tier'});
  for (const materialPort of [{}, {version: 2, bind() {}}, {version: 1}, {version: 1, bind() {}, then() {}}]) assert.throws(() => createShopKit({shopType: 'tap_hoa', level: 1, materialPort, cellId: 'retail'}), {name: 'TypeError', message: 'invalid_special_material_port'});
  for (const cellId of [undefined, '', 3]) assert.throws(() => createShopKit({shopType: 'tap_hoa', level: 1, materialPort: {version: 1, bind() {}}, cellId}), {name: 'TypeError', message: 'invalid_special_material_port'});
});

function borrowedPort({failAt = Infinity, releaseThrows = false} = {}) {
  const records = [], materials = [], events = [], live = new Set(), observed = new Set();
  let binds = 0, portDisposals = 0, borrowedDisposals = 0, failedRoot;
  const failure = Error('nth_bind_failure');
  const port = {version: 1, dispose() { portDisposals++; }, bind(mesh, descriptor) {
    binds++;
    const owned = new Set([mesh.geometry, mesh.material, mesh.material.map, mesh.material.normalMap].filter(Boolean));
    // A class material can serve both box and cylinder batches. Observe its
    // disposal once, rather than adding one listener per binding of that input.
    for (const resource of owned) if (!observed.has(resource)) {
      observed.add(resource);
      resource.addEventListener('dispose', () => { events.push({event: 'dispose', resource, live: live.size}); });
    }
    if (binds === failAt) { failedRoot = records[0]?.mesh.parent; throw failure; }
    const material = new THREE.MeshBasicMaterial(); material.userData.gfx = true; materials.push(material);
    material.addEventListener('dispose', () => { borrowedDisposals++; });
    for (const name of ['gfxLayer', 'gfxTint', 'gfxAux']) mesh.geometry.setAttribute(name, new THREE.Float32BufferAttribute([0, 0, 0, 0], 4));
    const record = {mesh, descriptor, owned, released: 0}; records.push(record); live.add(record);
    return {material, route: 'converted', release() { record.released++; live.delete(record); events.push({event: 'release', record}); if (releaseThrows) throw Error('release_failure'); }};
  }};
  return {port, records, live, events, failure, get failedRoot() { return failedRoot; }, get portDisposals() { return portDisposals; }, get borrowedDisposals() { return borrowedDisposals; }, cleanup() { for (const m of materials) m.dispose(); }};
}
test('two concurrent kits borrow one port; either can be removed and disposed twice while the sibling remains usable', () => {
  for (const first of ['a', 'b']) {
    const p = borrowedPort(), parent = new THREE.Group();
    const kits = {a: createShopKit({shopType: 'tap_hoa', level: 4, tier: 3, materialPort: p.port, cellId: 'a'}),
      b: createShopKit({shopType: 'quan_ao', level: 4, tier: 1, materialPort: p.port, cellId: 'b'})};
    try {
      const other = first === 'a' ? 'b' : 'a'; parent.add(kits.a.root, kits.b.root);
      assert.ok(p.records.length > 4, 'the optional material port must actually bind the kit');
      for (const r of p.records) {
        assert.equal(r.descriptor.tier, r.descriptor.cellId === 'a' ? 3 : 1);
        assert.ok(['a', 'b'].includes(r.descriptor.cellId));
      }
      const before = instances(kits[other].root).map(({mesh, ...r}) => r);
      kits[first].dispose(); kits[first].dispose();
      assert.equal(kits[first].root.parent, null); assert.equal(kits[first].root.children.length, 0);
      assert.equal(parent.children.length, 1);
      assert.deepEqual(instances(kits[other].root).map(({mesh, ...r}) => r), before);
      assert.deepEqual(traverseCounts(kits[other].root), kits[other].counts);
      assert.ok(p.records.filter(r => r.descriptor.cellId === first).every(r => r.released === 1));
      assert.ok(p.records.filter(r => r.descriptor.cellId === other).every(r => r.released === 0));
      const survivingInputs = new Set(p.records.filter(r => r.descriptor.cellId === other).flatMap(r => [...r.owned]));
      assert.ok(p.events.filter(e => e.event === 'dispose').every(e => !survivingInputs.has(e.resource)), 'sibling inputs remain live');
      assert.equal(p.portDisposals, 0);
      assert.equal(p.borrowedDisposals, 0, 'port-owned converted materials survive kit disposal');
      kits[other].dispose(); kits[other].dispose();
      assert.equal(parent.children.length, 0); assert.equal(p.live.size, 0);
      assert.ok(p.records.every(r => r.released === 1));
      for (const id of ['a', 'b']) {
        const mine = p.records.filter(r => r.descriptor.cellId === id), resources = new Set(mine.flatMap(r => [...r.owned]));
        for (const resource of resources) assert.equal(p.events.filter(e => e.event === 'dispose' && e.resource === resource).length, 1);
        const lastRelease = Math.max(...mine.map(r => p.events.findIndex(e => e.event === 'release' && e.record === r)));
        const firstDispose = p.events.findIndex(e => e.event === 'dispose' && resources.has(e.resource));
        assert.ok(lastRelease < firstDispose, 'all bindings release before their borrowed inputs');
      }
      assert.equal(p.portDisposals, 0);
      assert.equal(p.borrowedDisposals, 0);
    } finally { for (const kit of Object.values(kits)) kit.dispose(); p.cleanup(); }
  }
});

test('Nth bind failure cleans partial root and releases prior bindings before every owned resource; disposal errors still clear root', () => {
  for (const failAt of [2, 4, 7]) {
    const p = borrowedPort({failAt}), disposals = [], patches = [];
    for (const proto of [THREE.Texture.prototype, THREE.Material.prototype, THREE.BufferGeometry.prototype, THREE.InstancedMesh.prototype]) {
      const original = proto.dispose;
      proto.dispose = function (...args) { disposals.push({resource: this, live: p.live.size}); return original.apply(this, args); };
      patches.push(() => { proto.dispose = original; });
    }
    try {
      assert.throws(() => createShopKit({shopType: 'tap_hoa', level: 4, tier: 3, materialPort: p.port, cellId: 'failure'}), e => e === p.failure);
      assert.equal(p.records.length, failAt - 1); assert.equal(p.live.size, 0);
      assert.ok(p.records.every(r => r.released === 1));
      assert.ok(disposals.length > p.records.length, 'partial geometry, materials and texture resources are released');
      assert.ok(disposals.every(e => e.live === 0), 'no resources released before bindings');
      assert.ok(p.failedRoot?.isGroup); assert.equal(p.failedRoot.children.length, 0); assert.equal(p.failedRoot.parent, null);
      assert.equal(p.portDisposals, 0);
      assert.equal(p.borrowedDisposals, 0);
    } finally { for (const restore of patches.reverse()) restore(); p.cleanup(); }
  }
  const p = borrowedPort({releaseThrows: true});
  const kit = createShopKit({shopType: 'sap_cho', level: 4, tier: 2, materialPort: p.port, cellId: 'throwing'});
  const parent = new THREE.Group(); parent.add(kit.root);
  try {
    assert.throws(() => kit.dispose(), /release_failure/);
    assert.equal(kit.root.children.length, 0); assert.equal(kit.root.parent, null); assert.equal(parent.children.length, 0);
    assert.equal(p.live.size, 0); assert.equal(p.portDisposals, 0); kit.dispose();
    assert.equal(p.borrowedDisposals, 0);
  } finally { p.cleanup(); }
});

function fixtureSource() {
  const shops = Object.fromEntries(types.map(id => {
    const s = oracle.shops[id], [W, D, H] = s.room;
    return [id, {type: id, W, D, H, wallFinish: s.wallFinish, floorFinish: s.floorFinish, light: s.light,
      walls: s.walls, rects: s.rects.map(rect), points: s.points.map(([id, act, x, z, yaw, o]) => ({id, act, x, z, yaw, o})), levels: s.levels}];
  }));
  return structuredClone({layouts: {shops, camera: oracle.camera, lights: oracle.lights, budgets: {cyl: oracle.cyl}},
    props: {parts: oracle.parts, seatGroups: oracle.seatGroups}, materials: oracle.materials, furniture: {version: 1, items: oracle.furniture}});
}
test('generator is deterministic, reads this family only, and validates malformed input before touching output', async () => {
  assert.ok(fs.existsSync(generatorURL), 'the retail generator must be present');
  const dir = fs.mkdtempSync(path.join(process.env.NX52_EVIDENCE_DIR ?? os.tmpdir(), 'nx52-gen-'));
  const sourceDir = path.join(dir, 'D3'), dataDir = path.join(sourceDir, 'data'), output = path.join(dir, 'data.mjs');
  fs.mkdirSync(dataDir, {recursive: true});
  const write = source => { for (const [name, value] of Object.entries(source)) fs.writeFileSync(path.join(dataDir, name + '.json'), JSON.stringify(value)); };
  const generate = () => spawnSync(process.execPath, [fileURLToPath(generatorURL), '--source-dir', sourceDir, '--out', output], {encoding: 'utf8', timeout: 30000});
  try {
    const source = fixtureSource();
    source.layouts.shops.unrelated = {malformed: true}; source.props.parts.unrelated = [null]; source.furniture.items.push({id: 'unrelated', parts: [null]});
    write(source); let run = generate(); assert.equal(run.status, 0, run.stderr);
    const first = fs.readFileSync(output); run = generate(); assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(fs.readFileSync(output), first);
    const mod = await import(pathToFileURL(output).href);
    assert.deepEqual(mod.SHOP_KIT_TYPES, types); assert.deepEqual(mod.KIT_DATA.props.parts, oracle.parts);
    assert.equal(mod.KIT_DATA.props.parts.unrelated, undefined);
    for (const type of types) for (let level = 1; level <= 4; level++) assert.deepEqual(mod.getShopKitLayout(type, level), expectedLayout(type, level));
    for (const name of ['layouts', 'props', 'materials', 'furniture']) assert.equal(mod.KIT_DATA.sourceHashes[`data/${name}.json`], hash(fs.readFileSync(path.join(dataDir, `${name}.json`))));
    const bad = [
      s => { delete s.props.parts['cooler@0.7x1.2']; },
      s => { s.props.parts['cooler@0.7x1.2'][0].p = [0, 1]; },
      s => { s.props.parts['cooler@0.7x1.2'][0].s[0] = -1; },
      s => { s.props.parts['cooler@0.7x1.2'][0].m = 'unknown'; },
      s => { s.props.parts['cooler@0.7x1.2'][0].c = 'unknown'; },
      s => { s.materials.colours['p.white'] = 'not-a-colour'; },
      s => { s.layouts.shops.tap_hoa.type = 'chup_anh'; },
      s => { delete s.layouts.shops.sap_cho; },
      s => { delete s.layouts.shops.tap_hoa.levels[3]; },
      s => { s.layouts.shops.tap_hoa.rects[0].o.level = 5; },
      s => { s.layouts.shops.tap_hoa.points[0].o.level = 0; },
      s => { s.layouts.shops.tap_hoa.rects[2].o.rot = 17; },
      s => { s.layouts.shops.tap_hoa.rects[1].id = s.layouts.shops.tap_hoa.rects[0].id; },
      s => { s.layouts.shops.tap_hoa.points.find(p => p.act === 'enter').act = 'browse'; },
      s => { s.furniture.items.find(r => r.id === 'san_da_mai').flags.colour = 'bad'; },
    ];
    for (const corrupt of bad) {
      const s = fixtureSource(); corrupt(s); write(s); fs.writeFileSync(output, 'unchanged sentinel');
      run = generate(); assert.notEqual(run.status, 0, 'malformed input must fail');
      assert.equal(fs.readFileSync(output, 'utf8'), 'unchanged sentinel', 'no partial output');
    }
    write(fixtureSource()); fs.writeFileSync(path.join(dataDir, 'props.json'), '{'); fs.rmSync(output);
    run = generate(); assert.notEqual(run.status, 0); assert.equal(fs.existsSync(output), false);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
