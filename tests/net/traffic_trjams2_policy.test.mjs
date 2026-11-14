await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const THREE = await import('three');
const { createTrafficRescue, RESCUE } = await import('../../js/traffic_rescue.js');
const { riderContacts } = await import('../../js/models_kit.js');
function fixture({ x = 10, z = 0, known = true, box = null, frozen = false } = {}) {
  const scene = new THREE.Scene(), geo = new THREE.BoxGeometry(2, 2, 4), mat = new THREE.MeshBasicMaterial(), mesh = new THREE.InstancedMesh(geo, mat, 4);
  mesh.name = 'traffic_car_sedan'; scene.add(mesh);
  const group = { geo, mesh, list: [], cap: 4 }, a = { audioId: 1, type: 'car', kind: 'sedan', grp: group, x, z, y: 2, h: 0, e: 0, dir: 0, s: 50, v: 0, progressAt: 0, next: { blocked: true }, rb: 6, opt: 0, npc4Skinned: undefined };
  const agents = [a]; group.list.push(a);
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 1000); camera.position.set(0, 2, 0); camera.lookAt(0, 2, -100); camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let releases = 0, removals = 0, rebuilds = 0;
  const jc = { state: new Map(box ? [[box, {}]] : []), waitGraph: new Map(), pending: new Map(), reserved: new Map(), release(v) { releases++; jc.pending.delete(v); jc.reserved.clear(); } };
  const world = { groundHeight: () => 2, roadNet: { surfaceAt: () => .11 }, props: { parkedCars: [], stalls: [] } };
  const r = createTrafficRescue({ scene, agents, graph: { edges: [{ L: 100 }] }, junctionControl: jc, world, frozen,
    view: () => ({ known, frustum, observer: camera.position }),
    remove(v) { removals++; agents.splice(agents.indexOf(v), 1); group.list.splice(group.list.indexOf(v), 1); v.kill = true; }, rebuild() { rebuilds++; } });
  r.adopt(a);
  const player = { x: 0, z: 0, y: 2 };
  return { r, scene, a, agents, group, camera, player, world, jc, geo, mat,
    tick(s, dt = .05) { r.tick(s * 1000, dt, player, camera.position, camera); },
    counts: () => ({ releases, removals, rebuilds }) };
}

test('TRJAMS2 constants and 29.95/30/31 deadline retain bodies and reservations until removal', () => {
  assert.deepEqual(RESCUE, { THRESHOLD_S: 30, FADE_S: 1, NEAR_M: 130 }); assert.ok(Object.isFrozen(RESCUE));
  const f = fixture(); f.jc.pending.set(f.a, {}); f.jc.reserved.set('lane', 4);
  const hook = f.scene.onBeforeRender; f.tick(29.95); assert.equal(f.r.snapshot().activations, 0); assert.equal(f.scene.onBeforeRender, hook);
  f.tick(30); assert.equal(f.r.alpha(f.a), 1); assert.equal(f.r.snapshot().activations, 1);
  f.tick(30.5); assert.equal(f.r.alpha(f.a), .5); assert.equal(f.jc.pending.size, 1); assert.equal(f.agents.length, 1);
  f.tick(31); assert.deepEqual(f.counts(), { releases: 1, removals: 1, rebuilds: 1 }); assert.equal(f.jc.pending.size, 0); assert.equal(f.jc.reserved.size, 0);
  f.tick(32); assert.equal(f.counts().removals, 1); assert.equal(f.r.snapshot().pending, 1); assert.equal(f.r.snapshot().completed, 1);
  assert.equal(f.r.cleanup().pending, 1, 'cleanup retains unresolved debt evidence');
});

test('TRJAMS2 zero elapsed and frozen update never activate, advance, or refill', () => {
  const f = fixture(); f.tick(30, 0); assert.equal(f.r.snapshot().activations, 0); f.tick(30); f.tick(31, 0); assert.equal(f.r.alpha(f.a), 1); assert.equal(f.agents.length, 1);
  const g = fixture({ frozen: true }); g.tick(100); assert.equal(g.r.snapshot().activations, 0); assert.equal(g.agents.length, 1);
});

test('TRJAMS2 whole update elapsed reaches one second without a stride exemption', () => {
  const f = fixture(); f.tick(30, .1); for (let i = 1; i <= 10; i++) f.tick(30 + i / 10, .1);
  assert.equal(f.r.snapshot().faded, 1); assert.equal(f.counts().removals, 1);
});

test('TRJAMS2 progress, direction, and newly protected ownership restore fade', () => {
  for (const mutate of [a => { a.progressAt = 30400; a.s += 1.1; }, a => { a.dir = 1; a.progressAt = 30400; }, a => { a.v = 1; }, a => { a.mounted = true; }, a => { a.quest = 'reserved'; }, a => { a.occupants = [123]; }]) {
    const f = fixture(); f.tick(30); f.tick(30.4); assert.ok(f.r.alpha(f.a) < 1); mutate(f.a); f.tick(30.5);
    assert.equal(f.r.alpha(f.a), 1); f.tick(31); assert.equal(f.counts().removals, 0); f.r.cleanup();
  }
});

test('TRJAMS2 red/amber only, moving, walkers, parked, bus, police, and unknown classes are excluded', () => {
  for (const change of [a => { a.holdReason = 'red'; a.next = null; }, a => { a.holdReason = 'amber'; a.next = null; }, a => { a.v = 2; }, a => { a.type = 'walk'; }, a => { a.parked = true; }, a => { a.kind = 'bus'; }, a => { a.kind = 'police'; }, a => { a.type = 'mission'; }, a => { a.unknownOwnership = false; }]) {
    const f = fixture(); change(f.a); f.tick(30); f.tick(31); assert.equal(f.counts().removals, 0); assert.equal(f.r.snapshot().completed, 0); f.r.cleanup();
  }
});

test('TRJAMS2 read-only dependency traversal includes a live walker cycle and ignores dead pointers', () => {
  const f = fixture(); f.a.next = null; const walker = { audioId: 2, type: 'walk', v: 0, x: 12, z: 0, h: 0, kinematicBlocker: f.a };
  f.agents.push(walker); f.a.kinematicBlocker = walker; f.r.adopt(f.a); f.tick(30); assert.equal(f.r.snapshot().activations, 1); assert.ok(f.agents.includes(walker)); f.r.cleanup();
  const g = fixture(); g.a.next = null; g.a.kinematicBlocker = { kill: true, v: 0 }; g.tick(30); assert.equal(g.r.snapshot().activations, 0);
});

test('TRJAMS2 unseen needs full bounds beyond both 130 m boundaries; occlusion and unknown view use fade', () => {
  for (const [options, hidden] of [[{ x: 200 }, true], [{ x: 131 }, false], [{ x: 130 }, false], [{ x: 200, known: false }, false]]) {
    const f = fixture(options); f.tick(30); assert.equal(f.r.snapshot().hidden, Number(hidden)); if (!hidden) assert.equal(f.r.alpha(f.a), 1); f.r.cleanup();
  }
  const f = fixture({ x: 200 }); f.camera.position.x = 100; f.tick(30); assert.equal(f.r.snapshot().hidden, 0, 'camera near even though player is far');
  const edge = fixture({ x: 94, z: -200 }); edge.tick(30); assert.equal(edge.r.snapshot().hidden, 0, 'whole body crosses frustum although centre is outside');
});

test('TRJAMS2 committed body touching a member box fades while its centre is outside', () => {
  const box = { x: 500, z: 500, rad: 500, members: [{ x: 202, z: 0, rad: 1, h: 2 }] };
  const f = fixture({ x: 200, box }); f.a.movement = {}; f.r.adopt(f.a); f.tick(30);
  assert.equal(f.r.snapshot().hidden, 0); f.tick(31); assert.equal(f.r.snapshot().turning, 1); assert.equal(f.r.snapshot().faded, 1);
});

test('TRJAMS2 same-type debt retries only at fill time and rejects walker, swept, parked, near, and visible slots', () => {
  const f = fixture(); f.tick(30); f.tick(31);
  const next = { ...f.a, kill: false, audioId: 10, x: 250, z: 0, renderPose: undefined, progressAt: 31050 };
  assert.equal(f.r.spawnAllowed(next, 0, 0, 31000), false, 'no zero elapsed refill');
  next.x = 10; assert.equal(f.r.spawnAllowed(next, 0, 0, 31050), false); next.x = 250;
  const walker = { audioId: 20, type: 'walk', x: 250, z: 0, h: 0 }; f.agents.push(walker); assert.equal(f.r.spawnAllowed(next, 0, 0, 31050), false); f.agents.pop();
  f.world.props.parkedCars.push({ x: 250, z: 0, heading: 0 }); assert.equal(f.r.spawnAllowed(next, 0, 0, 31050), false); f.world.props.parkedCars.length = 0;
  assert.equal(f.r.spawnAllowed(next, 0, 0, 31050), true); f.r.replacement(next, 31050); assert.equal(f.r.snapshot().pending, 0); assert.equal(f.r.snapshot().replaced, 1); assert.equal(f.r.snapshot().events.at(-1).replacementId, 10);
  const g = fixture(); const moving = { audioId: 21, type: 'walk', x: 240, z: 0, h: 0, v: 1 }; g.agents.push(moving); g.tick(30); g.tick(31); moving.x = 260;
  assert.equal(g.r.spawnAllowed(next, 0, 0, 31050), false, 'birth cannot intersect the retained walker sweep');
});

test('TRJAMS2 lazy vehicle binding composes shaders, preserves neighbours/source buffers, and cleans up', () => {
  const f = fixture(); const compile = f.mat.onBeforeCompile, key = f.mat.customProgramCacheKey, source = f.geo.attributes.position.array, matrix = f.group.mesh.instanceMatrix;
  f.tick(29.95); f.r.renderGroup(f.group, 0, f.a); assert.equal(f.group.mesh.geometry, f.geo); assert.equal(f.mat.onBeforeCompile, compile);
  f.tick(30); f.tick(30.5); f.r.renderGroup(f.group, 0, f.a); f.r.renderGroup(f.group, 1, { audioId: 99, type: 'car' });
  const attr = f.group.mesh.geometry.getAttribute('aTrafficRescueLoss'); assert.equal(attr.getX(0), .5); assert.equal(attr.getX(1), 0); assert.equal(f.geo.getAttribute('aTrafficRescueLoss'), undefined);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <alphatest_fragment>' }; f.mat.onBeforeCompile(shader, {}); assert.match(shader.fragmentShader, /rescueLoss/); const composed = f.mat.customProgramCacheKey(); assert.equal(composed, f.mat.customProgramCacheKey());
  f.r.cleanup(); assert.equal(f.group.mesh.geometry, f.geo); assert.equal(f.geo.attributes.position.array, source); assert.equal(f.group.mesh.instanceMatrix, matrix); assert.equal(f.mat.onBeforeCompile, compile); assert.equal(f.mat.customProgramCacheKey, key);
});

function atlas(f) {
  const root = new THREE.Group(); root.name = 'npc4_local'; f.scene.add(root);
  const geo = new THREE.PlaneGeometry(.68, 1.4), cells = new THREE.InstancedBufferAttribute(new Float32Array(8), 2); geo.setAttribute('aNpcRiderCell', cells);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 4); mesh.name = 'npc4_riders_far'; root.add(mesh); mesh.count = 2;
  f.a.type = 'bike'; f.a.kind = 'scooter'; f.a.audioRole = 'V14'; f.a.npc4Skinned = true; f.a.npc4RiderFar = true; f.a.npc4RiderModel = false; f.a.opt = 1; f.a.renderPose = { x: f.a.x, z: f.a.z, h: 0 }; f.r.adopt(f.a);
  for (const [i, passenger] of [false, true].entries()) {
    const c = riderContacts('scooter', passenger, 0), seed = f.a.audioId + (passenger ? 17 : 0), base = [1, 5, 0][seed % 3];
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(f.a.x, f.a.y + .22, f.a.z + c.seat[2])); cells.setXY(i, 0, 7 - base);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { root, mesh, geo };
}

test('TRJAMS2 NPC4 atlas uses exact rider/passenger IDs, preserves 66 ms cached removed slots, then refreshes away', () => {
  const f = fixture(), a = atlas(f); let calls = 0; f.scene.onBeforeRender = () => calls++;
  f.tick(30); f.tick(30.5); f.scene.onBeforeRender({}, f.scene, f.camera);
  let loss = a.mesh.geometry.getAttribute('aTrafficRescueLoss'); assert.equal(loss.getX(0), .5); assert.equal(loss.getX(1), .5); assert.equal(calls, 1);
  f.tick(31); f.scene.onBeforeRender({}, f.scene, f.camera); loss = a.mesh.geometry.getAttribute('aTrafficRescueLoss'); assert.equal(loss.getX(0), 1); assert.equal(loss.getX(1), 1);
  a.mesh.count = 0; a.mesh.instanceMatrix.needsUpdate = true; f.scene.onBeforeRender({}, f.scene, f.camera); f.r.cleanup(); assert.equal(a.mesh.geometry, a.geo); assert.equal(calls, 3);
});

test('TRJAMS2 late near rider/model swaps bind to the same alpha; malformed atlas binding fails', () => {
  const f = fixture(); f.tick(30); f.tick(30.5);
  const root = new THREE.Group(); root.name = 'npc4_local'; f.scene.add(root);
  const target = new THREE.Group(); target.name = 'rider:1:mesh'; root.add(target); let oldCompile = 0;
  const m = new THREE.MeshBasicMaterial(); m.onBeforeCompile = () => oldCompile++; target.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
  f.scene.onBeforeRender({}, f.scene, f.camera); const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <alphatest_fragment>' }; m.onBeforeCompile(shader, {}); m.onBeforeRender({}, f.scene, f.camera, target.children[0].geometry, target.children[0]);
  assert.equal(oldCompile, 1); assert.equal(shader.uniforms.uTrafficRescueLoss.value, .5);
  const next = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); target.clear(); target.add(next); f.scene.onBeforeRender({}, f.scene, f.camera); assert.match(next.material.customProgramCacheKey(), /trjams2/);
  next.material.onBeforeRender({}, f.scene, f.camera, next.geometry, next);
  const lateShader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <alphatest_fragment>' }; next.material.onBeforeCompile(lateShader, {}); assert.equal(lateShader.uniforms.uTrafficRescueLoss.value, .5, 'first draw after late load already has the current alpha'); f.r.cleanup();
  const g = fixture(), a = atlas(g); g.tick(30); a.mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(999, 999, 999)); a.mesh.instanceMatrix.needsUpdate = true;
  assert.throws(() => g.scene.onBeforeRender({}, g.scene, g.camera), /identity/); assert.equal(g.r.snapshot().bindingFaults, 1); g.r.cleanup();
});

test('TRJAMS2 repeated inputs produce identical rescue events and removal order', () => {
  const run = () => { const f = fixture(); f.tick(29.95); f.tick(30); f.tick(30.5); f.tick(31); return f.r.snapshot(); };
  assert.deepEqual(run(), run());
});

test('TRJAMS2 shared material has one composed shader and survives either owner cleanup order', () => {
  const f = fixture(), g = fixture(), original = f.mat.onBeforeCompile; g.group.mesh.material = f.mat;
  f.tick(30); g.tick(30); f.r.renderGroup(f.group, 0, f.a); g.r.renderGroup(g.group, 0, g.a);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <alphatest_fragment>' }; f.mat.onBeforeCompile(shader, {});
  assert.equal(shader.vertexShader.split('attribute float aTrafficRescueLoss;').length, 2);
  const hook = f.mat.onBeforeCompile; f.r.cleanup(); assert.equal(f.mat.onBeforeCompile, hook); g.r.cleanup(); assert.equal(f.mat.onBeforeCompile, original);
});

test('TRJAMS2 forwards source disposal once and releases only its own binding buffers', () => {
  const f = fixture(); let sourceDisposals = 0, materialDisposals = 0;
  f.geo.addEventListener('dispose', () => sourceDisposals++); f.mat.addEventListener('dispose', () => materialDisposals++);
  const compile = f.mat.onBeforeCompile; f.tick(30); f.r.renderGroup(f.group, 0, f.a);
  assert.notEqual(f.group.mesh.geometry, f.geo); f.geo.dispose(); f.mat.dispose();
  assert.equal(f.group.mesh.geometry, f.geo); assert.equal(f.mat.onBeforeCompile, compile); f.r.cleanup();
  assert.equal(sourceDisposals, 1); assert.equal(materialDisposals, 1);
});
