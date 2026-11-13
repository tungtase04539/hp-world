await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('../lib/three.module.js');
const {read, workerHarness, fetchFixture, settle, flush} = await import('./fixtures/doson_m1c/harness.mjs');
const module = () => import('../js/doson.js');
const p = {x: 13510, y: 2, z: 13510};

test('M1c disabled and manifest 404 are clean null without worker creation', async () => {
  const {createDoson} = await module(); let fetches = 0, workers = 0;
  const opts = {scene: new THREE.Scene(), world: {}, tier: 3, camera: p, fetchImpl: async () => {fetches++; return {status: 404, ok: false};}, workerFactory: () => {workers++;}};
  assert.equal(await createDoson({...opts, search: ''}), null); assert.equal(fetches, 0);
  assert.equal(await createDoson({...opts, search: '?doson=1'}), null); assert.equal(fetches, 1); assert.equal(workers, 0);
});

test('M1c manifest 500 and budget 404 throw before allocating resources', async () => {
  const {createDoson} = await module(); const scene = new THREE.Scene(); let workers = 0;
  const opts = {scene, world: {}, tier: 3, search: '?doson=1', workerFactory: () => workers++};
  await assert.rejects(createDoson({...opts, fetchImpl: async () => ({status: 500, ok: false})}), /manifest.*500/);
  await assert.rejects(createDoson({...opts, fetchImpl: async url => String(url).endsWith('budget.json') ? {status: 404, ok: false} : {status: 200, ok: true, json: async () => read('manifest.json')}}), /budget.*404/);
  assert.equal(workers, 0); assert.equal(scene.children.length, 0);
});

test('M1c real CITYX worker builds shared grey meshes, zone and owned disposal', async () => {
  const {createDoson} = await module(), scene = new THREE.Scene(), workers = workerHarness(), calls = [];
  const original = () => 1, world = {decks: {yAt: original}};
  const api = await createDoson({scene, world, tier: 3, camera: p, search: '?doson=1', fetchImpl: fetchFixture(calls), workerFactory: workers.workerFactory});
  try {
    assert.deepEqual(calls, ['content/doson/manifest.json', 'content/doson/budget.json']);
    const group = scene.getObjectByName('doson'); assert.ok(group);
    assert.equal(world.decks.yAt, original); assert.equal(api.groundAt(p.x, p.z, 2), null);
    await settle(api, p); assert.equal(api.stats().resident, 3);
    assert.equal(workers.instances[0].options.type, 'module'); assert.match(String(workers.instances[0].url), /cityx_worker\.js$/);
    assert.ok(workers.instances[0].sent.filter(m => m.url).every(m => m.url.includes('content/doson/cells/')));
    const materials = new Map(), geometryEvents = [], materialEvents = [];
    group.traverse(o => {if (!o.isMesh) return; const kind = o.name.replace('doson_', '');
      if (materials.has(kind)) assert.equal(o.material, materials.get(kind)); else materials.set(kind, o.material);
      o.geometry.addEventListener('dispose', () => geometryEvents.push(o.geometry.uuid));
    });
    for (const material of materials.values()) material.addEventListener('dispose', () => materialEvents.push(material.uuid));
    assert.equal(materials.size, 3); assert.equal(api.stats().geometries, 9); assert.equal(api.stats().materials, 3); assert.equal(api.stats().textures, 0);
    assert.ok(Math.abs(api.groundAt(13510, 13510, 2) - 2.06) < 1e-5);
    assert.equal(api.topAt(13610, 13610), 12); assert.equal(api.topAt(13510, 13510), -1);
    const zone = api.zone(); assert.equal(zone.id, 'doson'); assert.equal(zone.schema, 'hp.zone/1');
    assert.equal(zone.contains(13500, 13500), true); assert.equal(zone.contains(14850, 13500), false);
    assert.equal(zone.roads(), null); assert.equal(zone.groundAt(13510, 13510, 2), api.groundAt(13510, 13510, 2));
    const inside = {...p}; assert.equal(zone.clamp(inside), false);
    const outside = {x: 15000, z: 14000}; assert.equal(zone.clamp(outside), true); assert.equal(zone.contains(outside.x, outside.z), true);
    for (const ring of [false, true]) { const pos = {x: ring ? 13610 : 13599.7, y: 2, z: 13610};
      assert.equal(zone.collide(pos, .5), true); assert.ok(pos.x < 13600 || pos.x > 13620 || pos.z < 13600 || pos.z > 13620);
    }
    assert.equal(api.collide({x: 13610, y: 20, z: 13610}, .5), false);
    const detach = api.attachGround(); assert.notEqual(world.decks.yAt, original);
    assert.equal(world.decks.yAt(13510, 13510, 2), api.groundAt(13510, 13510, 2)); detach(); assert.equal(world.decks.yAt, original);
    api.attachGround(); api.dispose(); api.dispose(); assert.equal(world.decks.yAt, original);
    assert.equal(workers.instances[0].terminated, 1); assert.equal(scene.children.length, 0);
    assert.equal(geometryEvents.length, 9); assert.equal(materialEvents.length, 3);
    for (const key of ['resident', 'triangles', 'calls', 'bytes', 'geometries', 'materials', 'textures']) assert.equal(api.stats()[key], 0, key);
  } finally {api.dispose();}
});

test('M1c unload and dispose cancel worker requests without publishing late meshes', async () => {
  const {createDoson} = await module(), sent = []; let terminated = 0;
  const worker = {postMessage: m => sent.push(m), terminate: () => terminated++};
  const api = await createDoson({scene: new THREE.Scene(), world: {}, tier: 3, camera: p, search: '?doson=1', fetchImpl: fetchFixture(), workerFactory: () => worker});
  api.update(p, p, false, 0); await flush(); assert.equal(sent.filter(m => m.url).length, 1);
  api.update({x: -10000, z: -10000}, {x: -10000, z: -10000}, false, 0); await flush();
  assert.equal(sent.filter(m => m.cancel).length, 1); assert.equal(api.stats().pending, null);
  api.dispose(); api.dispose(); assert.equal(terminated, 1); assert.equal(api.stats().geometries, 0);
});

test('M1c worker errors reach the loader fatal path and default Worker is a module', async () => {
  const {createDoson} = await module(), previous = globalThis.Worker; let worker;
  globalThis.Worker = class {constructor(url, options) {worker = this; this.url = url; this.options = options;} postMessage() {} terminate() {this.terminated = true;}};
  let api;
  try {
    api = await createDoson({scene: new THREE.Scene(), world: {}, tier: 0, camera: p, search: '?doson=1', fetchImpl: fetchFixture()});
    api.update(p, p, false, 0); await flush(); worker.onerror({message: 'worker crashed'}); await flush();
    assert.equal(worker.options.type, 'module'); assert.equal(api.stats().disabled, true); assert.match(api.stats().fatal, /worker crashed/);
  } finally {api?.dispose(); if (previous === undefined) delete globalThis.Worker; else globalThis.Worker = previous;}
});

test('M1c ground attachment preserves deck receiver and a later caller wrapper', async () => {
  const {createDoson} = await module(), workers = workerHarness();
  const world = {decks: {height: 8, yAt() {return this.height;}}};
  const original = world.decks.yAt;
  const api = await createDoson({scene: new THREE.Scene(), world, tier: 3, search: '?doson=1', fetchImpl: fetchFixture(), workerFactory: workers.workerFactory});
  try {
    await settle(api, p);
    const detach = api.attachGround(); assert.equal(api.attachGround(), detach);
    assert.equal(world.decks.yAt(p.x, p.z, 2), 8);
    assert.equal(world.decks.yAt(-1, -1, 2), 8);
    const later = () => 12; world.decks.yAt = later; detach(); assert.equal(world.decks.yAt, later);
    world.decks.yAt = original;
  } finally {api.dispose();}
});

test('M1c real builder frees partially allocated geometries on cancellation and malformed input', async () => {
  const {buildDosonCell, createDosonResources} = await module();
  const {createProbeDecoder} = await import('../tools/doson/m1c_probe.mjs');
  const {fixture} = await import('./fixtures/doson_m1c/harness.mjs');
  const {fileURLToPath} = await import('node:url');
  const tile = read('manifest.json').cells[0], decode = createProbeDecoder(fileURLToPath(fixture)), resources = createDosonResources();
  try {
    const data = await decode(tile), iterator = buildDosonCell(tile, data, 3, resources);
    iterator.next(); assert.ok(resources.stats().geometries > 0); iterator.return(); assert.equal(resources.stats().geometries, 0);
    data.meshes.unexpected = data.meshes.ground;
    const failed = buildDosonCell(tile, data, 3, resources);
    assert.throws(() => {while (!failed.next().done) {}}, /unknown mesh unexpected/);
    assert.equal(resources.stats().geometries, 0);
  } finally {resources.dispose();}
  assert.deepEqual(resources.stats(), {geometries: 0, materials: 0, textures: 0});
});
