import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { consumers, makeTasks, canvasFixture, profiles, materialIds, drawables, census } from './fixtures/nx18/inputs.mjs';
import { createMaterialLibrary } from '../../js/gfx/materials/library.js';
import { createPortMaterialPort } from '../../js/jobs4/port/material_port.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { initialWeldState } from '../../js/shared/v2/jobs/port/weld_physics.js';
import { snapshot, fingerprint, updateCase, shaderFor, bytes } from './fixtures/nx18/snapshot.mjs';
import { setup, drain, syntheticInputs, capacities } from './fixtures/nx18/library.mjs';

const jobs = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json', import.meta.url)));
const tasks = makeTasks(jobs);
const build = (name, options = {}) => consumers[name]({ profile: 'T1', task: tasks[name], bays: tasks.truck,
  canvasFactory: canvasFixture, ...options });
const catalog = JSON.parse(fs.readFileSync(new URL('../../content/gfx/materials.json', import.meta.url)));
const legacy = JSON.parse(fs.readFileSync(new URL('./fixtures/nx18/legacy.json', import.meta.url)));
const commonNames = Object.keys(consumers).filter(n => n !== 'truck');
const active = library => library.stats().pools.filter(p => p.used).map(p => [p.key, p.used]);
function evidence(file, value) {
  if (!process.env.NX18_EVIDENCE) return;
  fs.mkdirSync(process.env.NX18_EVIDENCE, { recursive: true });
  fs.writeFileSync(new URL(file, 'file://' + process.env.NX18_EVIDENCE.replace(/\/$/, '') + '/'), JSON.stringify(value, null, 2) + '\n');
}
function observed(port, records, before = () => {}) {
  return { version: 1, profile: port.profile, dispose() { assert.fail('consumer disposed its caller port'); }, bind(mesh, descriptor) {
    before(mesh, descriptor);
    assert.equal(mesh.parent, null);
    assert.equal(descriptor.profile, port.profile);
    assert.equal(descriptor.token, PORT_DESIGN.materials[descriptor.id]);
    const binding = port.bind(mesh, descriptor);
    records.push({ mesh, descriptor, binding, geometry: mesh.geometry,
      attributes: { ...mesh.geometry.attributes }, arrays: Object.fromEntries(Object.entries(mesh.geometry.attributes).map(([k, a]) => [k, bytes(a.array)])) });
    return binding;
  } };
}
function allocations() {
  const geometries = new Set(), materials = new Set(), disposed = new Map(), original = [];
  const patch = (prototype, key, fn) => { const prior = prototype[key]; original.push(() => prototype[key] = prior); prototype[key] = fn(prior); };
  patch(THREE.BufferGeometry.prototype, 'setAttribute', prior => function(...args) { geometries.add(this); return prior.apply(this, args); });
  patch(THREE.Material.prototype, 'setValues', prior => function(...args) { materials.add(this); return prior.apply(this, args); });
  for (const prototype of [THREE.BufferGeometry.prototype, THREE.Material.prototype, THREE.Texture.prototype, THREE.InstancedMesh.prototype]) {
    patch(prototype, 'dispose', prior => function(...args) { disposed.set(this, (disposed.get(this) ?? 0) + 1); return prior.apply(this, args); });
  }
  return { geometries, materials, disposed, restore() { original.reverse().forEach(f => f()); },
    released() {
      for (const g of geometries) assert.equal(disposed.get(g), 1, 'each allocated geometry released once');
      for (const m of materials) assert.equal(disposed.get(m), 1, 'each owned allocation released once');
    } };
}

// Run these against the pinned dispatch before changing any production file.
// Every fixture boots real constructors; the red proof is ignored port behavior.
for (const name of Object.keys(consumers)) test(`NX18 ${name} consumes or validates a supplied ready port`, () => {
  const seen = [], released = [], borrowed = new THREE.MeshStandardMaterial({ vertexColors: true });
  const port = { version: 1, bind(mesh, descriptor) {
    assert.equal(mesh.parent, null);
    assert.ok(Object.isFrozen(descriptor));
    seen.push({ mesh, descriptor });
    return { material: borrowed, route: 'converted', release() { released.push(mesh); } };
  }, dispose() { assert.fail('borrowed port disposed'); } };
  if (name === 'truck') {
    assert.throws(() => build(name, { materialPort: port, materialFactory: () => ({ material: borrowed }) }), /exclusive_material_ports/);
    const props = build(name, { materialPort: port });
    try {
      assert.equal(props.stats().materialCoverage.converted, 0);
      assert.ok(props.stats().materialCoverage.unsupported.includes('bay-lane-paint'));
      assert.equal(seen.length, 0, 'painted Basic stripes have no V1 route');
    } finally { props.dispose(); borrowed.dispose(); }
    return;
  }
  const props = build(name, { materialPort: port });
  try {
    assert.ok(seen.length > 0, `${name}: real constructor ignored materialPort.bind`);
    for (const { mesh } of seen) assert.equal(mesh.material, borrowed);
    assert.equal(props.stats().materialCoverage.bindings, seen.length);
    assert.equal(props.stats().materialCoverage.converted, seen.length);
  } finally { props.dispose(); props.dispose(); borrowed.dispose(); }
  assert.equal(released.length, seen.length);
});

// Keep each path and regex verbatim: exports alone do not prove composition.
export const REQUIRES = [
  ['js/jobs4/port/material_port.js', /export const PORT_MATERIAL_PORT_VERSION\s*=\s*1\b/],
  ['js/jobs4/port/material_port.js', /export async function createPortMaterialPort\(/],
  ['js/jobs4/port/props.js', /createPortProps\s*=\s*Object\.freeze\(\(\{[^}]*\bmaterialPort\b/],
  ['docs/v2/NX03_PORT_MATERIAL.md', /^NX03_PORT_MATERIAL_V1\s*$/m],
  ['js/gfx/materials/library.js', /export\s+(?:async\s+)?(?:function|const)\s+createMaterialLibrary\b/],
  ['js/jobs4/port/stevedore_props.js', /export const createStevedoreProps\b/],
  ['js/jobs4/port/crane_props.js', /export const createCraneProps\b/],
  ['js/jobs4/port/pilot_props.js', /export const createPilotProps\b/],
  ['js/jobs4/port/welder_props.js', /export const createWelderProps\b/],
  ['js/jobs4/port/truck_props.js', /export const createTruckProps\b/],
  ['js/shared/v2/jobs/port/design.js', /export const PORT_DESIGN\b/],
];
export const PROVIDES = [
  ['js/jobs4/port/stevedore_props.js', /export const PORT_CONSUMER_MATERIAL_VERSION\s*=\s*1\b/],
  ['js/jobs4/port/crane_props.js', /export const PORT_CONSUMER_MATERIAL_VERSION\s*=\s*1\b/],
  ['js/jobs4/port/pilot_props.js', /export const PORT_CONSUMER_MATERIAL_VERSION\s*=\s*1\b/],
  ['js/jobs4/port/welder_props.js', /export const PORT_CONSUMER_MATERIAL_VERSION\s*=\s*1\b/],
  ['js/jobs4/port/truck_props.js', /export const PORT_CONSUMER_MATERIAL_VERSION\s*=\s*1\b/],
  ['docs/v2/NX18_PORT_CONSUMERS.md', /^NX18_PORT_CONSUMERS_V1\s*$/m],
];
for (const [gate, checks] of [['REQUIRES', REQUIRES], ['Provides', PROVIDES]]) {
  for (const [file, regex] of checks) test(`NX18 ${gate} ${file} ${regex}`, () => {
    assert.match(fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'), regex);
  });
}

test('NX18 pinned no-port identity on all constructors/profiles: bytes, transforms, sockets, maps, hooks and budgets; zero binds/acquires/listeners', async () => {
  const log = [];
  for (const profile of profiles) {
    const { library, port, ledger } = await setup(catalog, profile); drain(library);
    let listeners = 0;
    const targetAdd = EventTarget.prototype.addEventListener, threeAdd = THREE.EventDispatcher.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function(...args) { listeners++; return targetAdd.apply(this, args); };
    THREE.EventDispatcher.prototype.addEventListener = function(...args) { listeners++; return threeAdd.apply(this, args); };
    try {
      for (const name of Object.keys(consumers)) {
        const props = build(name, { profile });
        try {
          updateCase(name, props, tasks[name]);
          const actual = fingerprint(snapshot(props));
          assert.deepEqual(actual, legacy[profile][name], profile + ':' + name);
          const coverage = props.stats().materialCoverage;
          assert.equal(coverage.version, 1); assert.equal(coverage.bindings, 0); assert.equal(coverage.converted, 0);
          assert.equal(coverage.local.bindings, 0); assert.equal(coverage.local.surfaces, census(props.root).calls);
          assert.equal(ledger.acquisitions, 1); assert.equal(port.stats().bindings, 0); assert.equal(listeners, 0);
          log.push({ profile, name, ...actual, binds: 0, newAcquires: 0, listeners });
        } finally { props.dispose(); }
      }
    } finally {
      EventTarget.prototype.addEventListener = targetAdd; THREE.EventDispatcher.prototype.addEventListener = threeAdd;
      port.dispose(); library.dispose();
    }
  }
  evidence('no-port-identity.json', log);
});

test('NX18 real library + V1 adapter + all five consumers compose on T0/T1/T2M/T2/T3 with an explicit upload barrier', async () => {
  const log = [];
  for (const profile of profiles) {
    const { library, port, ledger, inputs } = await setup(catalog, profile), records = [], props = [];
    const pending = library.stats().pendingUploads;
    assert.ok(pending > 0, 'the real acquire must queue authored texture uploads');
    const slices = drain(library); assert.equal(library.stats().pendingUploads, 0);
    assert.ok(inputs.uploads.length > 0); assert.ok(inputs.sources.every(s => s.disposed === 1));
    const sourceMaterials = new Set(Object.values(materialIds).map(uid => { const p = library.place(uid); return library.material(p.poolKey, p.kind); }));
    try {
      for (const name of Object.keys(consumers)) {
        const before = records.length, p = build(name, { profile, materialPort: observed(port, records) }); props.push(p);
        updateCase(name, p, tasks[name]);
        const ownRecords = records.slice(before), coverage = p.stats().materialCoverage;
        assert.equal(coverage.bindings, ownRecords.length); assert.equal(coverage.converted, ownRecords.length);
        assert.equal(coverage.local.bindings, 0);
        assert.equal(coverage.local.surfaces, census(p.root).calls - ownRecords.length);
        assert.ok(coverage.unsupported.length > 0);
        if (name === 'truck') { assert.equal(ownRecords.length, 0); assert.deepEqual(coverage.unsupported, ['bay-lane-paint']); }
        else assert.ok(ownRecords.length > 0);
        for (const r of ownRecords) {
          const { mesh, descriptor } = r, g = mesh.geometry, placement = library.place(materialIds[descriptor.id]);
          assert.equal(g, r.geometry); assert.equal(mesh.material, r.binding.material);
          assert.ok(Object.isFrozen(descriptor) && Object.isFrozen(descriptor.instances));
          for (const row of descriptor.instances) assert.ok(Object.isFrozen(row) && Object.isFrozen(row.offset));
          for (const [key, a] of Object.entries(r.attributes)) {
            assert.equal(g.attributes[key], a, `${name}: bound attribute identity ${key}`);
            assert.equal(bytes(a.array), r.arrays[key], `${name}: bound attribute contents ${key}`);
          }
          for (const [key, size] of [['gfxLayer', 1], ['gfxTint', 3], ['gfxAux', 4]]) {
            assert.equal(g.attributes[key].itemSize, size);
            assert.equal(g.attributes[key].count, mesh.isInstancedMesh ? mesh.count : g.attributes.position.count);
          }
          for (let i = 0; i < g.attributes.gfxLayer.count; i++) assert.equal(g.attributes.gfxLayer.getX(i), placement.layer);
          assert.equal(mesh.instanceColor ?? null, null);
          const source = library.material(placement.poolKey, placement.kind);
          if (descriptor.id === 'prop.container_paint') {
            assert.notEqual(mesh.material, source); assert.equal(mesh.material.userData.gfx, source.userData.gfx);
            assert.equal(mesh.material.map, descriptor.map); assert.equal(descriptor.map.colorSpace, THREE.SRGBColorSpace);
            assert.equal(Boolean(mesh.material.normalMap), ['T2M', 'T2', 'T3'].includes(profile));
            assert.equal(mesh.material.normalMap, descriptor.normalMap);
            const shader = shaderFor(mesh.material);
            assert.equal(shader.uniforms.gfxWet, library.wet.uniform);
            assert.match(shader.vertexShader, /gfxLayer/); assert.match(shader.fragmentShader, /nx03PaintBase/);
            assert.equal(source.map, null); assert.equal(source.normalMap, null);
          } else assert.equal(mesh.material, source);
        }
        for (const mesh of drawables(p.root).filter(m => !ownRecords.some(r => r.mesh === m))) {
          assert.ok(!sourceMaterials.has(mesh.material), `${name}: unsupported own surfaces stay local`);
          assert.ok(!mesh.geometry.attributes.gfxLayer, `${name}: no false V1 attribute on ${mesh.name}`);
        }
        const s = p.stats().used ?? p.stats(), actual = census(p.root);
        assert.deepEqual({ calls: s.calls, tris: s.tris }, actual);
        for (const key of ['calls', 'tris', 'texMiB', 'lights', 'particles']) assert.ok(s[key] <= PORT_DESIGN.budgets.classes.outdoor[key][profile]);
        if (name === 'crane') {
          const high = ['T2M', 'T2', 'T3'].includes(profile), guides = p.root.getObjectByName('crane-cell-guides');
          assert.equal(Boolean(guides), high);
          if (high) {
            const quay = ownRecords.find(r => r.descriptor.id === 'ground.concrete_yard');
            assert.equal(quay.geometry.attributes.position.count, 48);
            assert.equal(quay.descriptor.instances.length, 48);
            assert.equal(guides.geometry.index.count / 3, 48);
            assert.equal(s.calls, legacy[profile].crane.stats.calls + 1);
            assert.equal(s.tris, legacy[profile].crane.stats.tris);
            assert.ok(coverage.unsupported.includes('crane-cell-guides'));
          }
        }
        log.push({ profile, name, pendingBeforeBarrier: pending, pendingBeforeDraw: library.stats().pendingUploads,
          slices, qaExtraMipSkip: inputs.extraMipSkip, coverage, costs: actual,
          routes: ownRecords.map(r => r.descriptor.id), materials: new Set(drawables(p.root).map(m => m.material)).size });
      }
      assert.equal(port.stats().bindings, records.length); assert.equal(ledger.acquisitions, 1); assert.equal(ledger.releases, 0);
      log.push({ profile, port: port.stats(), library: library.stats(), capacities, materialIds, ledger: { ...ledger } });
    } finally {
      for (const p of props) { p.dispose(); p.dispose(); assert.deepEqual(p.stats().materialCoverage,
        { version: 1, bindings: 0, converted: 0, local: { bindings: 0, surfaces: 0, routes: [] }, unsupported: [] }); }
      assert.equal(port.stats().bindings, 0); assert.equal(ledger.releases, 0); port.dispose(); port.dispose();
      assert.equal(ledger.releases, 1); assert.deepEqual(active(library), []); library.dispose();
    }
  }
  evidence('node-composition.json', log);
});

test('NX18 validates every option before geometry/material allocation, including empty truck and a wrong-profile real port', async () => {
  const { library, port } = await setup(catalog, 'T3'); drain(library);
  const malformed = [false, 1, '', {}, { version: 2, bind() {}, dispose() {} }, Promise.resolve({ version: 1 }),
    { version: 1, bind() {} }, { version: 1, bind: 0, dispose() {} }, { version: 1, bind() {}, dispose() {}, then() {} }];
  try {
    for (const name of Object.keys(consumers)) {
      for (const materialPort of malformed) {
        const capture = allocations();
        try { assert.throws(() => build(name, { materialPort, bays: [] }), /invalid_material_port/); assert.equal(capture.geometries.size + capture.materials.size, 0); }
        finally { capture.restore(); }
      }
      for (const materialPort of [port, { version: 1, profile: undefined, bind() {}, dispose() {} }]) {
        const capture = allocations();
        try { assert.throws(() => build(name, { materialPort, bays: [] }), /material_port_profile/); assert.equal(capture.geometries.size + capture.materials.size, 0); }
        finally { capture.restore(); }
      }
      for (const materialFactory of [false, 0, () => assert.fail('factory called before conflict validation')]) {
        const capture = allocations();
        try { assert.throws(() => build(name, { materialPort: { version: 1, bind() {}, dispose() {} }, materialFactory, bays: [] }), /exclusive_material_ports/); assert.equal(capture.geometries.size + capture.materials.size, 0); }
        finally { capture.restore(); }
      }
    }
  } finally { port.dispose(); library.dispose(); }
});

test('NX18 shared port lifetime, closing with live users, borrowed identity and exact-once releases survive repeated entry', async () => {
  const log = [];
  for (const profile of ['T1', 'T3']) {
    const { library, port, ledger } = await setup(catalog, profile); drain(library);
    const poolMaterials = new Set(Object.values(materialIds).map(uid => { const p = library.place(uid); return library.material(p.poolKey, p.kind); }));
    let borrowedDisposals = 0; for (const m of poolMaterials) m.addEventListener('dispose', () => borrowedDisposals++);
    for (let cycle = 0; cycle < 4; cycle++) {
      for (const name of Object.keys(consumers)) {
        const a = build(name, { profile, materialPort: port }), b = build(name, { profile, materialPort: port });
        const bindings = b.stats().materialCoverage.bindings, before = port.stats().released;
        const bState = fingerprint(snapshot(b));
        a.dispose(); a.dispose();
        assert.equal(port.stats().bindings, bindings); assert.equal(port.stats().released, before + bindings);
        assert.deepEqual(fingerprint(snapshot(b)), bState); assert.equal(borrowedDisposals, 0); assert.equal(ledger.releases, 0);
        b.dispose(); b.dispose(); assert.equal(port.stats().bindings, 0);
      }
    }
    const a = build('stevedore', { profile, materialPort: port }), b = build('pilot', { profile, materialPort: port });
    const bCount = b.stats().materialCoverage.bindings;
    a.dispose(); port.dispose(); port.dispose();
    assert.equal(port.stats().closing, true); assert.equal(port.stats().disposed, false); assert.equal(port.stats().bindings, bCount);
    assert.equal(ledger.releases, 0); assert.equal(borrowedDisposals, 0);
    for (const name of commonNames) assert.throws(() => build(name, { profile, materialPort: port }), /nx03_port_disposed/);
    updateCase('pilot', b, tasks.pilot); b.dispose(); b.dispose();
    assert.equal(ledger.releases, 1); assert.equal(ledger.libraryDisposals, 0); assert.equal(borrowedDisposals, 0);
    assert.equal(port.stats().bound, port.stats().released); assert.equal(port.stats().bindings, 0); assert.deepEqual(active(library), []);
    log.push({ profile, port: port.stats(), ledger: { ...ledger } }); library.dispose();
  }
  evidence('shared-lifetime.json', log);
});

test('NX18 different real ports isolate leases and materials across shared and different libraries', async () => {
  const first = await setup(catalog), second = await setup(catalog), other = await createPortMaterialPort({ library: first.library, profile: 'T1', materialIds });
  drain(first.library); drain(second.library);
  const a = build('stevedore', { materialPort: first.port }), b = build('welder', { materialPort: other }), c = build('pilot', { materialPort: second.port });
  try {
    const quayMaterial = p => { let m; p.root.getObjectByName('port-quay').traverse(o => { if (o.isMesh) m = o.material; }); return m; };
    assert.equal(quayMaterial(a), quayMaterial(b)); assert.notEqual(quayMaterial(a), quayMaterial(c));
    first.port.dispose(); a.dispose(); assert.equal(first.ledger.releases, 1); assert.equal(other.stats().bindings, 1);
    assert.ok(second.port.stats().bindings > 0); assert.ok(active(first.library).length > 0);
  } finally { a.dispose(); b.dispose(); c.dispose(); other.dispose(); first.port.dispose(); second.port.dispose(); first.library.dispose(); second.library.dispose(); }
});

test('NX18 binding failures roll back all new local/common resources without changing live siblings', async () => {
  for (const name of commonNames) for (const phase of ['bind', 'feed', 'factory']) {
    const { library, port } = await setup(catalog); drain(library);
    const sibling = build('pilot', { materialPort: port }), before = fingerprint(snapshot(sibling)), count = port.stats().bindings;
    const capture = allocations(), originalFeed = library.setInstance;
    let n = 0;
    try {
      const factoryFailure = name === 'stevedore' || name === 'pilot' ? 3 : 2;
      const options = phase === 'factory' ? { materialFactory() {
        if (++n === factoryFailure) throw Error('nx18_injected_factory');
        return { material: new THREE.MeshStandardMaterial({ vertexColors: true }), owned: true };
      } } : { materialPort: observed(port, [], () => { if (phase === 'bind' && ++n === (name === 'welder' ? 1 : 2)) throw Error('nx18_injected_bind'); }) };
      if (phase === 'feed') library.setInstance = (...args) => { const result = originalFeed(...args); if (++n === 2) throw Error('nx18_injected_feed'); return result; };
      assert.throws(() => build(name, options), /nx18_injected/);
      capture.released(); assert.equal(port.stats().bindings, count); assert.deepEqual(fingerprint(snapshot(sibling)), before);
    } finally { capture.restore(); library.setInstance = originalFeed; sibling.dispose(); port.dispose(); library.dispose(); }
  }
  const capture = allocations();
  try { assert.throws(() => build('truck', { materialFactory() { throw Error('nx18_injected_factory'); } }), /nx18_injected_factory/); capture.released(); }
  finally { capture.restore(); }
});

test('NX18 malformed/thenable binding results release once and keep unrelated users intact', async () => {
  for (const name of commonNames) for (const kind of ['missing', 'route', 'material', 'thenable', 'thenable-material']) {
    const { library, port } = await setup(catalog); drain(library);
    const sibling = build('welder', { materialPort: port }), count = port.stats().bindings;
    let releases = 0;
    const capture = allocations();
    try {
      assert.throws(() => build(name, { materialPort: { version: 1, bind(mesh, descriptor) {
        if (kind === 'missing') return null;
        const binding = port.bind(mesh, descriptor), result = { ...binding, release() { releases++; binding.release(); } };
        if (kind === 'route') result.route = 'invented';
        if (kind === 'material') result.material = null;
        if (kind === 'thenable-material') result.material = { isMaterial: true, then() {} };
        return kind === 'thenable' ? Promise.resolve(result) : result;
      }, dispose() { assert.fail('caller port disposed'); } } }), /invalid_material_binding|async_material_binding/);
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(releases, kind === 'missing' ? 0 : 1); assert.equal(port.stats().bindings, count);
      capture.released();
    } finally { capture.restore(); sibling.dispose(); port.dispose(); library.dispose(); }
  }
});

test('NX18 cleanup detaches roots before releases, tries every resource after errors, and is idempotent', async () => {
  for (const name of Object.keys(consumers)) {
    const { library, port, ledger } = await setup(catalog); drain(library);
    const scene = new THREE.Scene(), events = []; let p;
    const recording = { version: 1, bind(mesh, descriptor) {
      const binding = port.bind(mesh, descriptor);
      return { ...binding, release() {
        assert.equal(p.root.parent, null); assert.equal(p.root.children.length, 0);
        let ancestor = mesh; while (ancestor.parent) ancestor = ancestor.parent;
        assert.notEqual(ancestor, scene);
        events.push('release'); binding.release(); throw Error('nx18_release_error');
      } };
    }, dispose() { assert.fail('caller port disposed'); } };
    const capture = allocations();
    try {
      p = build(name, { materialPort: recording }); scene.add(p.root);
      const bindings = p.stats().materialCoverage.bindings, resources = new Set();
      for (const mesh of drawables(p.root)) {
        resources.add(mesh.geometry);
        if (!mesh.geometry.attributes.gfxLayer) {
          resources.add(mesh.material);
          for (const t of [mesh.material.map, mesh.material.normalMap]) if (t) resources.add(t);
        }
      }
      let first = true;
      for (const resource of resources) resource.addEventListener('dispose', () => {
        if (bindings) assert.equal(events.filter(e => e === 'release').length, bindings);
        events.push('local'); if (first) { first = false; throw Error('nx18_local_dispose_error'); }
      });
      assert.throws(() => p.dispose(), AggregateError); p.dispose();
      capture.released(); assert.equal(port.stats().bindings, 0); assert.equal(ledger.releases, 0);
      assert.equal(p.root.parent, null); assert.equal(scene.children.length, 0);
    } finally { capture.restore(); port.dispose(); library.dispose(); }
  }
});

test('NX18 local V1 routes and no-port borrowed factories report honest coverage and preserve material ownership', () => {
  for (const name of Object.keys(consumers)) {
    const source = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .73 });
    let disposed = 0, releases = 0, binds = 0; source.addEventListener('dispose', () => disposed++);
    const legacyProps = build(name, { materialFactory: () => ({ material: source, owned: false }) });
    legacyProps.dispose(); legacyProps.dispose(); assert.equal(disposed, 0);
    const local = build(name, { materialPort: { version: 1, bind(mesh) { binds++; return {
      material: mesh.material, route: 'local', release() { releases++; },
    }; }, dispose() { assert.fail('caller port disposed'); } } });
    const s = local.stats().materialCoverage;
    assert.equal(s.bindings, binds); assert.equal(s.converted, 0); assert.equal(s.local.bindings, binds);
    assert.equal(s.local.surfaces + s.local.bindings, census(local.root).calls);
    assert.ok(s.unsupported.length > 0);
    for (const mesh of drawables(local.root).filter(m => m.isInstancedMesh && ['iso-shells', ''].includes(m.name))) assert.ok(mesh.instanceColor);
    local.dispose(); local.dispose(); assert.equal(releases, binds); assert.equal(disposed, 0); source.dispose();
  }
});

test('NX18 mixed converted/local bindings count once and name each unconverted common route', async () => {
  for (const name of ['stevedore', 'crane', 'pilot']) {
    const { library, port } = await setup(catalog); drain(library);
    const localIds = new Set(); let calls = 0, localReleases = 0;
    const p = build(name, { materialPort: { version: 1, bind(mesh, descriptor) {
      if (++calls % 2) return port.bind(mesh, descriptor);
      localIds.add(descriptor.id);
      return { material: mesh.material, route: 'local', release() { localReleases++; } };
    }, dispose() { assert.fail('borrowed port disposed'); } } });
    try {
      const s = p.stats().materialCoverage;
      assert.equal(s.bindings, calls); assert.equal(s.converted, port.stats().bindings);
      assert.equal(s.bindings, s.converted + s.local.bindings);
      assert.equal(s.local.surfaces + s.bindings, census(p.root).calls);
      for (const id of localIds) assert.ok(s.unsupported.includes(id));
    } finally { p.dispose(); assert.equal(localReleases, Math.floor(calls / 2)); port.dispose(); library.dispose(); }
  }
});

test('NX18 asynchronous releases report protocol errors after releasing every real binding and local resource', async () => {
  for (const name of commonNames) {
    const { library, port, ledger } = await setup(catalog); drain(library);
    const capture = allocations(); let released = 0;
    try {
      const p = build(name, { materialPort: { version: 1, bind(mesh, descriptor) {
        const binding = port.bind(mesh, descriptor);
        return { ...binding, release() { binding.release(); released++; return Promise.resolve(); } };
      }, dispose() { assert.fail('borrowed port disposed'); } } });
      const count = p.stats().materialCoverage.bindings;
      const messages = error => [error.message, ...(error.errors ?? []).flatMap(messages)];
      assert.throws(() => p.dispose(), error => error instanceof AggregateError && messages(error).includes('async_material_release'));
      p.dispose(); await new Promise(resolve => setImmediate(resolve));
      assert.equal(released, count); assert.equal(port.stats().bindings, 0); assert.equal(ledger.releases, 0); capture.released();
    } finally { capture.restore(); port.dispose(); library.dispose(); }
  }
});

test('NX18 late construction errors release prior completed bindings and all local allocations', async () => {
  for (const name of ['stevedore', 'pilot', 'welder']) {
    const { library, port } = await setup(catalog); drain(library);
    const sibling = build('welder', { materialPort: port }), count = port.stats().bindings;
    const capture = allocations(); let canvases = 0;
    try {
      const options = { materialPort: port, canvasFactory() {
        if (++canvases === (name === 'pilot' ? 2 : 1)) throw Error('nx18_late_canvas'); return canvasFixture();
      } };
      if (name === 'welder') options.task = { ...tasks.welder, get seams() { throw Error('nx18_late_task'); } };
      assert.throws(() => build(name, options), /nx18_late/);
      assert.equal(port.stats().bindings, count); capture.released();
    } finally { capture.restore(); sibling.dispose(); port.dispose(); library.dispose(); }
  }
});

test('NX18 borrowed welder uniforms/hooks remain private across update/dispose and source attributes stay unchanged', () => {
  const source = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .73 });
  const sharedUniform = { value: .5 }, gfx = { uniforms: { sample: sharedUniform } };
  const render = function() {}, compile = function(shader) { shader.uniforms.source = sharedUniform; assert.equal(this.roughness, .73); };
  source.onBeforeCompile = compile; source.onBeforeRender = render; source.customProgramCacheKey = () => 'nx18-borrowed'; source.userData.gfx = gfx;
  let disposals = 0; source.addEventListener('dispose', () => disposals++);
  const a = build('welder', { materialFactory: () => ({ material: source, owned: false }) }), b = build('welder', { materialFactory: () => ({ material: source, owned: false }) });
  try {
    const ma = a.root.getObjectByName('rig').material, mb = b.root.getObjectByName('rig').material;
    assert.notEqual(ma, mb); assert.notEqual(ma, source); assert.notEqual(mb, source);
    assert.equal(ma.onBeforeRender, render); assert.equal(mb.onBeforeRender, render); assert.equal(ma.userData.gfx, gfx);
    const sa = shaderFor(ma), sb = shaderFor(mb), state = initialWeldState(tasks.welder);
    a.update(state, { arc: true, gameHour: 21 }); b.update(state, { arc: false, gameHour: 12 });
    const bState = fingerprint(snapshot(b));
    assert.equal(sa.uniforms.hpWeldArc.value, 1); assert.equal(sb.uniforms.hpWeldArc.value, 0);
    assert.equal(sa.uniforms.hpWeldNight.value, 1); assert.equal(sb.uniforms.hpWeldNight.value, 0);
    assert.notEqual(sa.uniforms.hpWeldTip, sb.uniforms.hpWeldTip); assert.equal(sharedUniform.value, .5);
    assert.equal(source.onBeforeCompile, compile); assert.equal(source.onBeforeRender, render); assert.equal(source.customProgramCacheKey(), 'nx18-borrowed');
    a.dispose(); assert.equal(disposals, 0); assert.equal(sb.uniforms.hpWeldArc.value, 0);
    assert.deepEqual(fingerprint(snapshot(b)).geometry, bState.geometry);
  } finally { a.dispose(); b.dispose(); assert.equal(disposals, 0); source.dispose(); }
});

test('NX18 budgets, omitted quay, empty truck and guide cuts never invent V1 binds', async () => {
  for (const profile of profiles) {
    const { library, port } = await setup(catalog, profile); drain(library);
    try {
      for (const name of ['stevedore', 'crane']) {
        const records = [], p = build(name, { profile, materialPort: observed(port, records), remainingBudget: { calls: 0, tris: 0, texMiB: 0 } });
        assert.deepEqual(census(p.root), { calls: 0, tris: 0 }); assert.equal(records.length, 0); assert.equal(p.stats().materialCoverage.bindings, 0); p.dispose();
        const q = build(name, { profile, materialPort: port, alreadyPresentQuay: true, quayAlreadyPresent: true });
        assert.ok(!q.root.getObjectByName('port-quay')); assert.ok(!q.root.getObjectByName('crane-cell-guides')); q.dispose();
      }
      const truck = build('truck', { profile, materialPort: port, bays: [] });
      assert.equal(truck.stats().materialCoverage.local.surfaces, 0); assert.deepEqual(truck.stats().materialCoverage.unsupported, []); truck.dispose();
      if (['T2M', 'T2', 'T3'].includes(profile)) {
        const p = build('crane', { profile, materialPort: port, remainingBudget: { calls: 7 } });
        assert.equal(census(p.root).calls, 7); assert.equal(p.root.getObjectByName('crane-cell-guides'), undefined);
        assert.ok(p.stats().cutProps.includes('ship_cell_guides')); assert.equal(p.stats().tris, legacy[profile].crane.stats.tris - 48); p.dispose();
      }
    } finally { assert.equal(port.stats().bindings, 0); port.dispose(); library.dispose(); }
  }
});

test('NX18 real library pre-abort and in-flight acquisition cancellation release late leases without constructing users', async () => {
  const log = [];
  for (const phase of ['before', 'ready', 'acquire']) {
    const inputs = syntheticInputs(catalog, 'T1'), library = createMaterialLibrary({ profile: 'T1', catalog, capacities,
      ...inputs, renderer: inputs.uploadSink }); await library.ready;
    const controller = new AbortController(), signal = controller.signal;
    let resolve, acquisitions = 0, releases = 0; const listeners = new Set();
    const gate = new Promise(r => resolve = r), acquire = library.acquire, release = library.release;
    const add = signal.addEventListener.bind(signal), remove = signal.removeEventListener.bind(signal);
    signal.addEventListener = (...args) => { listeners.add(args[1]); return add(...args); };
    signal.removeEventListener = (...args) => { listeners.delete(args[1]); return remove(...args); };
    library.release = lease => { releases++; return release(lease); };
    library.acquire = async ids => { acquisitions++; const lease = await acquire(ids); if (phase === 'acquire') await gate; return lease; };
    if (phase === 'before') controller.abort();
    if (phase === 'ready') library.ready = gate;
    const pending = createPortMaterialPort({ library, profile: 'T1', materialIds, signal });
    if (phase !== 'before') { await new Promise(r => setImmediate(r)); controller.abort(); }
    await assert.rejects(pending, { name: 'AbortError' }); resolve(); await new Promise(r => setImmediate(r)); drain(library);
    assert.equal(acquisitions, phase === 'acquire' ? 1 : 0); assert.equal(releases, acquisitions); assert.equal(listeners.size, 0);
    assert.deepEqual(active(library), []); assert.equal(library.stats().pendingUploads, 0);
    log.push({ phase, acquisitions, releases, listeners: listeners.size, pendingUploads: 0 }); library.dispose();
  }
  evidence('cancellation.json', log);
});
