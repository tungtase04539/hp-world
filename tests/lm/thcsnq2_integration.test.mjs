await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.argv.includes('--probe')) {
  const q = await import('../../tools/qa/thcsnq2.mjs'), a = await q.schoolSnapshot();
  q.assertArchitecture(a);
  assert.deepEqual(Object.keys(a.mod.default).sort(), ['build', 'suppress']);
  assert.equal(a.mod.default.build, a.mod.build);
  const second = a.index.makeCtx('thcsnq', a.index.TARGETS.thcsnq, {
    world: { lmMasses: [], facadeMats: [], roadNet: null }, LAND_H: 2, groundHeightNoDeck: a.terrain.groundHeightNoDeck,
  }, null);
  assert.deepEqual(await a.mod.build(second.k), a.info, 'deterministic serializable metadata');
  assert.deepEqual(a.info, JSON.parse(JSON.stringify(a.info)));
  assert.deepEqual([...second.pend.builders[0].bufs], [...a.buffers], 'same actual buffers on warm material cache');
  assert.deepEqual(second.pend.solids, a.pend.solids);
  // Reproduce the production worker's metadata-only builder before tessellation.
  const planning = a.index.makeCtx('thcsnq', a.index.TARGETS.thcsnq, {
    world: { lmMasses: [], facadeMats: [], roadNet: null }, LAND_H: 2, groundHeightNoDeck: a.terrain.groundHeightNoDeck,
  }, null), fullBuilder = planning.k.builder;
  planning.k.builder = opt => {
    const B = fullBuilder(opt);
    for (const method of ['poly','quad','flatPoly','box','box2','prism','lathe','cyl','sweep','tube','loft','wall','flatPolyZ']) B[method] = function() { return this; };
    return B;
  };
  assert.deepEqual(await a.mod.build(planning.k), a.info, 'metadata-only worker plan equals tessellated plan');
  assert.deepEqual(planning.pend.solids, a.pend.solids);
  const registry = await import(new URL('../../js/lm/registry.js', new URL('file://' + q.PRODUCT_ROOT + '/tools/qa/')));
  assert.deepEqual(registry.LM_BUDGETS.thcsnq, { 3: 2048, 1: 768, calls: 6 });
  assert.deepEqual(registry.LM_TOTAL_BUDGETS, { 3: 340000, 1: 142000 }, 'dispatch caps frozen');
  assert.ok(registry.LM_OPT_IN.includes('thcsnq'));
  // Execute the production suppressor and installer on an actual Three scene.
  const index = q.source('js/lm/index.js');
  const s0 = index.indexOf('function suppress(name, T, extra, deps, scene) {');
  const s1 = index.indexOf('  return rep;\n}', s0) + '  return rep;\n}'.length;
  const p0 = index.indexOf('  function installPlan(e, p) {'), p1 = index.indexOf('  // The fallback', p0);
  assert.ok(s0 >= 0 && s1 > s0 && p0 >= 0 && p1 > p0);
  const suppress = new Function('return (' + index.slice(s0, s1) + ')')();
  const scene = new a.T.Scene(), old = new a.T.Mesh(new a.T.BoxGeometry(2, 3, 2)); old.name = 'lm_thcsnq'; scene.add(old);
  const gate = new a.T.Group();
  const sizes = [[.9, 3.6, .9], [.9, 3.6, .9], [7.8, 1.2, 1], [14, 1.4, .4], [14, 1.4, .4]];
  const places = [[-4.4, 1.8, 0], [4.4, 1.8, 0], [0, 3.9, 0], [-11.5, .7, 0], [11.5, .7, 0]];
  sizes.forEach((size, i) => { const mesh = new a.T.Mesh(new a.T.BoxGeometry(...size)); mesh.position.set(...places[i]); gate.add(mesh); });
  gate.position.set(...[q.SURVEY.decorGate[0], 2, q.SURVEY.decorGate[1]]);
  gate.rotation.y = Math.atan2(a.k.face[0], a.k.face[1]); scene.add(gate);
  const retained = ['pole', 'flag', 'world-tree', 'external-shop'].map(name => { const mesh = new a.T.Mesh(new a.T.BoxGeometry()); mesh.name = name; scene.add(mesh); return mesh; });
  const ring = a.k.poly.slice(0, 3), neighbor = { key: 'neighbor', ring: a.k.poly.slice(3, 6), h: 4 };
  const world = { lmMasses: [{ key: 'thcsnq', ring, h: 7.2 }, neighbor], updaters: [] };
  const colliders = a.mod.default.suppress.circles().map(([x, z, r]) => ({ x, z, r })), lmSolids = [{ key: 'thcsnq', ring }], plants = [];
  const deps = { world, lmSolids, colliders, lmSolid: (ring, key) => lmSolids.push({ ring, key }),
    addCollider: (x, z, r) => colliders.push({ x, z, r }), veg: { plant: (...p) => plants.push(p) } };
  const state = { planned: {}, layout: {} };
  const install = new Function('suppress', 'state', 'deps', 'scene', 'world', 'performance', 'return (' + index.slice(p0, p1) + ')')
    (suppress, state, deps, scene, world, { now: () => 0, measure() {} });
  const entry = { name: 'thcsnq', target: a.index.TARGETS.thcsnq, mod: a.mod.default };
  install(entry, { ...a.pend, info: a.info });
  assert.equal(old.parent, null); assert.equal(gate.parent, null);
  assert.ok(retained.every(m => m.parent === scene)); assert.ok(world.lmMasses.includes(neighbor));
  assert.equal(world.lmMasses.filter(m => m.key === 'thcsnq').length, a.pend.solids.length);
  assert.equal(lmSolids.filter(m => m.key === 'thcsnq').length, a.pend.solids.length);
  assert.ok(colliders.slice(0, 2).every(c => c.x === 1e7)); assert.equal(plants.length, 0);
  const meshResult = a.B.flush(scene, 'lmp_thcsnq');
  assert.equal(meshResult.meshes.length, 5); assert.ok(scene.children.includes(retained[0]));
  assert.equal(scene.getObjectByName('lm_thcsnq'), undefined);
  const installed = { ...a, buffers: new Map(meshResult.meshes.map(m => [m.name, {
    p: Array.from(m.geometry.attributes.position.array), n: Array.from(m.geometry.attributes.normal.array),
    c: Array.from(m.geometry.attributes.color.array), u: Array.from(m.geometry.attributes.uv.array), i: Array.from(m.geometry.index.array),
  }])) };
  assert.equal(q.assertBuffers(installed), a.info.budget.triangles, 'installed indexed scene, not only metadata');
  const material = meshResult.meshes.find(m => m.material.name === 'thcsnq_blue_canopy').material;
  assert.ok(material.transparent && material.opacity === .58 && !material.depthWrite);
  // Same production material JSON codec and hydrator, with typed arrays/cache clone.
  const idle = q.source('js/lm/idle_build.js');
  const fields = new Function('return ' + /const textureFields = (\[[^;]+\]);/.exec(idle)[1])();
  const slots = new Function('return ' + /const textureSlots = (\[[^;]+\]);/.exec(idle)[1])();
  const start = idle.indexOf('  function serializeMaterial('), end = idle.indexOf('  async function build(', start);
  const serialize = new Function('textureSlots', 'textureFields', 'return (' + idle.slice(start, end).trim() + ')')(slots, fields);
  const materials = meshResult.meshes.map((mesh, id) => serialize(mesh.material, id, 'thcsnq:' + id, a.world.facadeMats.includes(mesh.material)));
  const packet = { name: 'thcsnq', tris: a.info.budget.triangles, materials, plan: { solids: a.pend.solids, colliders: a.pend.colliders, plants: [], info: a.info },
    buffers: meshResult.meshes.map((m, material) => ({ p: m.geometry.attributes.position.array, n: m.geometry.attributes.normal.array,
      c: m.geometry.attributes.color.array, u: m.geometry.attributes.uv.array, i: m.geometry.index.array, material,
      mk: [...installed.buffers.keys()][material], bk: 'core', frame: a.k.F, sphere: [...m.geometry.boundingSphere.center.toArray(), m.geometry.boundingSphere.radius] })) };
  const { validGeometryPacket, hydrateGeometry } = await import(new URL('../../js/lm/idle_build.js', new URL('file://' + q.PRODUCT_ROOT + '/tools/qa/')));
  assert.ok(validGeometryPacket(packet)); const cold = structuredClone(packet), warm = structuredClone(cold);
  globalThis.ImageData ||= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const hydrated = [];
  for (const p of [cold, warm]) {
    const iterator = hydrateGeometry(p, a.T, new Map(), { facadeMats: [] }); let step;
    do { step = iterator.next(); } while (!step.done);
    hydrated.push(step.value);
  }
  for (const meshes of hydrated) {
    assert.equal(meshes.length, 5);
    meshes.forEach((m, i) => assert.deepEqual(m.geometry.index.array, meshResult.meshes[i].geometry.index.array));
    const roof = meshes.find(m => m.material.name === 'thcsnq_blue_canopy').material;
    assert.ok(roof.transparent && roof.opacity === .58 && !roof.depthWrite);
  }
  assert.deepEqual(cold.plan, warm.plan, 'cold/warm cache plans identical');
  // The existing schools owner supplies exactly one date-controlled decor layer.
  const product = file => new URL(file, 'file://' + q.PRODUCT_ROOT + '/');
  const [{ initSchools }, { SCHOOL_ANCHORS }, { parseCeremonyTable }, { contentTable }] = await Promise.all([
    import(product('js/schools/index.js')), import(product('js/schools/data.js')),
    import(product('js/nq/shared/ceremony.js')), import(product('js/shared/ui_text.js')),
  ]);
  const decorTable = contentTable(JSON.parse(q.source('content/schools/decor.json')), 'content/schools/decor.json');
  const ceremonyTable = parseCeremonyTable(JSON.parse(q.source('content/nq/ceremony.json')));
  const anchor = SCHOOL_ANCHORS.find(row => row.id === 'thcsnq'), anchorBefore = structuredClone(anchor);
  assert.ok(Math.hypot(anchor.gate.x - q.SURVEY.decorGate[0], anchor.gate.z - q.SURVEY.decorGate[1]) < .001);
  assert.equal(anchor.gate.th, -2.937136); /* THCSNQ1: retained decor anchor, independent of the new street gate */ assert.equal(anchor.gate.w, 7.8);
  const permanent = JSON.stringify([...installed.buffers]), decorScene = scene;
  let now = Date.parse('2026-11-01T10:00:00+07:00');
  const schools = initSchools(world, { scene: decorScene, tier: a.tier, schools: [], anchors: [anchor], names: {},
    decorTable, ceremonyTable, viewer: () => ({ x: anchor.gate.x, z: anchor.gate.z }),
    addCollider() { throw Error('decor added collider'); }, groundHeightNoDeck: a.terrain.groundHeightNoDeck, now: () => now,
    doc: { createElement: document.createElement.bind(document), fonts: document.fonts, addEventListener() {}, removeEventListener() {} } });
  schools.tick(0, 0);
  const layers = decorScene.getObjectsByProperty('name', 'lmp_school_decor');
  assert.equal(layers.length, 1); assert.equal(layers[0].visible, false);
  now = Date.parse('2026-11-20T10:00:00+07:00'); schools.tick(0, 0);
  // NQTRIBUTE1 owner decision: the dedicated tribute replaces this generic THCS gate layer.
  assert.equal(layers[0].visible, false); assert.equal(layers[0].children[0].count, 0);
  assert.equal(decorScene.getObjectsByProperty('name', 'lmp_school_decor').length, 1);
  assert.equal(JSON.stringify([...installed.buffers]), permanent, 'permanent facade identical off/on');
  assert.deepEqual(anchor, anchorBefore, 'decor anchor remains owned by existing schools table'); schools.dispose();
  console.log('THCSNQ2_INTEGRATION ' + JSON.stringify({ tier: a.tier, installed: meshResult.meshes.length,
    plants: plants.length, solids: a.pend.solids.length, codec: 'production serializer + hydrator, structuredClone cache' }));
} else for (const tier of [0, 1, 2, 3]) test(`THCSNQ2 T${tier}: installed replacement, preserved owners and cold/warm material codec`, () => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--probe'], {
    env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 60000, maxBuffer: 8 << 20,
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
