import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import * as hooks from '../../js/gamehooks.js';
import { installDOM, cameraHost, boundedVehicle, elementKit, transportTable } from './fixtures/nx25/host.mjs';
import { checkContracts, requires, provides } from './fixtures/nx25/contracts.mjs';

// Keep this test runnable on the untouched base: the optional producer claim
// must expose the behavior gap, rather than fail on a missing adapter import.
test('NX25 C1: real pressInteract(false) dispatches once without a world interaction edge', async () => {
  const { input, pressInteract, consumeInteract, releaseKeys } = await import('../../js/input.js');
  releaseKeys();
  let calls = 0;
  const release = input.claimContextActions?.({ C1: () => calls++, C2: () => {} });
  try {
    pressInteract(false);
    assert.deepEqual({ calls, worldInteract: consumeInteract() }, { calls: 1, worldInteract: false });
  } finally { release?.(); releaseKeys(); }
});

const root = new URL('../../', import.meta.url);
const chase = () => ({ ...transportTable.defaults.frame.cameras['cam.chase_vehicle'], ...transportTable.transportDetails.xe_om.camera.override });
const distance = (a, b) => Math.hypot(...a.map((n, i) => n - b[i]));
const near = (actual, expected, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
async function modules() {
  const [controls, camera, observation, frame, input] = await Promise.all([
    import('../../js/jobs4/transport/control_port.js'), import('../../js/jobs4/transport/camera_port.js'),
    import('../../js/jobs4/transport/vehicle_observation.js'), import('../../js/jobs4/transport/frame.js'), import('../../js/input.js'),
  ]);
  return { ...controls, ...camera, ...observation, ...frame, ...input };
}
async function setup(t, options = {}) {
  const dom = installDOM(); t.after(() => dom.restore());
  const m = await modules(), host = cameraHost({ vehicle: boundedVehicle(), ...options });
  const { game } = host; game.input = m.input; game.ui = { isAnyModalOpen: () => !!dom.doc.modal };
  const blocked = () => !dom.doc.focused || !!dom.doc.modal;
  m.setBindings(); m.releaseKeys();
  const offInput = m.initInput(); t.after(() => { offInput(); m.releaseKeys(); m.setBindings(); m.onChatKey(null); });
  const controls = m.createTransportControlPort(game, { isInputBlocked: blocked, ...options.controls });
  const camera = m.createTransportCameraPort(game, { table: transportTable, ...options.camera });
  t.after(() => { controls.dispose(); camera.dispose(); });
  const actions = [];
  const framePorts = { kit: elementKit(dom.doc), table: transportTable, jobId: 'xe_om',
    controls, camera, settings: { touch: false, reducedMotion: false },
    isInputBlocked: blocked, actions: { C1: () => actions.push('C1'), C2: () => actions.push('C2') } };
  const frame = m.createTransportFrame(dom.host, framePorts); t.after(() => frame.dispose());
  return { ...dom, dom, ...host, ...m, controls, cameraPort: camera, frame, framePorts, actions };
}

test('NX25 concrete REQUIRES and every Provides regex, producer versions are 1', async () => {
  for (const result of checkContracts(root, requires)) assert.equal(result.pass, true, JSON.stringify(result));
  for (const result of checkContracts(root, provides)) assert.equal(result.pass, true, JSON.stringify(result));
  const m = await modules();
  for (const key of ['TRANSPORT_CONTROL_PORT_VERSION', 'TRANSPORT_CAMERA_PORT_VERSION', 'TRANSPORT_OBSERVATION_VERSION']) assert.equal(m[key], 1);
  assert.equal(m.claimContextActions, m.input.claimContextActions, 'receiver and named entry are the same producer');
});

test('NX25 import/factory creation is inert, no default consumer/lease is installed', async t => {
  const dom = installDOM(); t.after(() => dom.restore());
  const h = cameraHost(), before = structuredClone({ cam: h.cam, matrix: h.camera.matrixWorld.toArray(), fov: h.camera.fov });
  const m = await modules(), count = dom.count(), saves = dom.saves, children = dom.doc.body.children.length;
  const a = m.createTransportControlPort({ input: m.input }), b = m.createTransportCameraPort(h.game, { table: transportTable }), c = m.createTransportVehicleObservation(h.game);
  h.frames(5); a.dispose(); b.dispose(); c.dispose();
  assert.equal(dom.count(), count); assert.equal(dom.saves, saves); assert.equal(dom.doc.body.children.length, children);
  assert.deepEqual({ cam: h.cam, matrix: h.camera.matrixWorld.toArray(), fov: h.camera.fov }, before);
  for (const file of ['js/main.js', 'js/v2/registry.js']) assert.doesNotMatch(fs.readFileSync(new URL(file, root), 'utf8'), /(?:control_port|camera_port|vehicle_observation)\.js/);
  for (const file of ['control_port.js', 'camera_port.js', 'vehicle_observation.js']) assert.doesNotMatch(fs.readFileSync(new URL(`js/jobs4/transport/${file}`, root), 'utf8'), /requestAnimationFrame|setInterval|setTimeout|localStorage|sessionStorage|addEventListener\(['"]key/);
});

test('NX25 no-lease input retains saved bindings, ordinary edges, driving axes and vehicle target', async t => {
  const s = await setup(t);
  assert.equal(s.saveBindings({ jump: 'KeyJ', interact: 'KeyK' }), true);
  const saved = s.storage.get('hp3d.ui3.display');
  s.key('w', 'KeyW'); assert.equal(s.input.forward, 1);
  s.key('j', 'KeyJ'); assert.equal(s.consumeJump(), true); assert.equal(s.consumeJump(), false);
  s.key('k', 'KeyK'); assert.equal(s.consumeInteract(true), 'context');
  s.key('Enter', 'Enter'); assert.equal(s.consumeInteract(), true);
  s.key('k', 'KeyK', { repeat: true }); assert.equal(s.consumeInteract(), false);
  s.pressInteract(true); assert.equal(s.consumeInteract(true), 'vehicle');
  s.pressInteract(false); assert.equal(s.consumeInteract(true), 'context');
  s.pressJump(); assert.equal(s.consumeJump(), true);
  const input = s.doc.createElement('input'); s.doc.body.append(input); input.focus();
  s.key('k', 'KeyK'); assert.equal(s.consumeInteract(), false);
  s.doc.body.focus(); s.keyup('KeyW'); s.setJoystick(.4, .2); s.setThrottle(.3);
  const axes = [s.input.forward, s.input.right, s.input.run];
  s.pressJump(); s.pressInteract();
  const release = s.controls.claimContextActions({ C1() {}, C2() {} });
  assert.equal(s.consumeJump(), false); assert.equal(s.consumeInteract(), false);
  release(); assert.deepEqual([s.input.forward, s.input.right, s.input.run], axes);
  assert.equal(s.storage.get('hp3d.ui3.display'), saved);
  s.loadSavedBindings(); s.key('j', 'KeyJ'); assert.equal(s.consumeJump(), true);
});

test('NX25 controls are exclusive across ports, receiver calls, stale/double release, dispose and re-entry', async t => {
  const s = await setup(t), second = s.createTransportControlPort(s.game), calls = [];
  t.after(() => second.dispose());
  const original = { C1: () => calls.push('old1'), C2: () => calls.push('old2') };
  const old = s.controls.claimContextActions(original); original.C1 = () => calls.push('mutated');
  assert.throws(() => second.claimContextActions({ C1() {}, C2() {} }), /input_context_busy/);
  assert.throws(() => s.input.claimContextActions({ C1() {}, C2() {} }), /input_context_busy/);
  s.pressInteract(); s.pressJump(); assert.deepEqual(calls, ['old1', 'old2']);
  old(); old();
  const release = second.claimContextActions({ C1: () => calls.push('new'), C2() {} });
  old(); s.controls.dispose(); s.pressInteract(); assert.equal(calls.at(-1), 'new');
  release(); release();
  assert.throws(() => s.controls.claimContextActions({ C1() {}, C2() {} }), /disposed/);
  assert.throws(() => s.input.claimContextActions({ C1() {} }), /actions_required/);
  assert.throws(() => s.createTransportControlPort({ input: { claimContextActions() {} } }), /host_input_required/);
  s.pressInteract(); assert.equal(s.consumeInteract(), true);
});

test('NX25 REAL G5 frame dispatches PC once at document capture, touch once via producer, no legacy bubble', async t => {
  const s = await setup(t), phases = [];
  s.doc.addEventListener('keydown', event => phases.push(['document', event.eventPhase]), true);
  s.win.addEventListener('keydown', event => phases.push(['window', event.eventPhase]));
  s.frame.mount();
  assert.equal(s.key('e', 'KeyE').defaultPrevented, true);
  assert.deepEqual(phases, [['document', 1]], 'G5 stops propagation before initInput window bubble');
  assert.deepEqual(s.actions, ['C1']); assert.equal(s.consumeInteract(), false);
  s.key('Tab', 'Tab'); assert.deepEqual(s.actions, ['C1', 'C2']);
  s.pressInteract(false); s.pressJump(); assert.deepEqual(s.actions, ['C1', 'C2', 'C1', 'C2']);
  assert.equal(s.consumeInteract(), false); assert.equal(s.consumeJump(), false);
  s.pressInteract(true); assert.equal(s.consumeInteract(true), 'vehicle'); assert.equal(s.actions.length, 4);
  s.key(' ', 'Space'); s.key('Enter', 'Enter');
  assert.equal(s.consumeJump(), false); assert.equal(s.consumeInteract(), false); assert.equal(s.actions.length, 4);
  assert.ok(phases.some(([where, phase]) => where === 'window' && phase === 3), 'unhandled keys really reach the legacy bubble handler');
  s.frame.dispose(); s.frames(40);
  s.key('e', 'KeyE'); assert.equal(s.consumeInteract(), true); assert.equal(s.actions.length, 4);
});

test('NX25 rebound jump/interact and Enter are suppressed without a second PC translator', async t => {
  const s = await setup(t); s.saveBindings({ jump: 'KeyJ', interact: 'KeyK' }); const saved = s.storage.get('hp3d.ui3.display');
  s.frame.mount();
  for (const [key, code] of [['j', 'KeyJ'], ['k', 'KeyK'], ['Enter', 'Enter'], [' ', 'Space']]) {
    s.key(key, code); assert.equal(s.consumeJump(), false); assert.equal(s.consumeInteract(), false);
  }
  assert.deepEqual(s.actions, []);
  s.key('e', 'KeyE'); s.key('Tab', 'Tab'); assert.deepEqual(s.actions, ['C1', 'C2']);
  s.frame.dispose(); s.frames(40);
  s.key('j', 'KeyJ'); assert.equal(s.consumeJump(), true);
  s.key('k', 'KeyK'); assert.equal(s.consumeInteract(), true);
  assert.equal(s.storage.get('hp3d.ui3.display'), saved);
});

test('NX25 REAL G5 truck Enter/F primary and legacy E suppression', async t => {
  const s = await setup(t); s.frame.dispose();
  const frame = s.createTransportFrame(s.host, { ...s.framePorts, jobId: 'xe_tai' }); t.after(() => frame.dispose()); frame.mount();
  s.key('Enter', 'Enter'); s.key('f', 'KeyF'); s.key('e', 'KeyE');
  assert.deepEqual(s.actions, ['C1', 'C1']); assert.equal(s.consumeInteract(), false);
});

test('NX25 editable ancestors, SELECT, chat/modal, repeats/modifiers, blur and focused buttons', async t => {
  const s = await setup(t); s.frame.mount();
  for (const tag of ['input', 'textarea', 'select', 'div']) {
    const el = s.doc.createElement(tag); if (tag === 'div') { el.isContentEditable = true; el.setAttribute('contenteditable', 'true'); }
    s.doc.body.append(el); el.focus(); s.key('e', 'KeyE'); s.key('Enter', 'Enter'); s.key(' ', 'Space'); s.pressInteract(); s.pressJump();
    assert.deepEqual(s.actions, []); assert.equal(s.consumeInteract(), false); assert.equal(s.consumeJump(), false);
    if (tag === 'div') {
      const child = s.doc.createElement('span'); child.isContentEditable = true; el.append(child); child.focus(); s.key('e', 'KeyE');
      assert.deepEqual(s.actions, []);
    }
  }
  s.doc.body.focus();
  for (const extra of [{ repeat: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
    s.key('e', 'KeyE', extra); s.key(' ', 'Space', extra); s.key('Enter', 'Enter', extra);
  }
  assert.deepEqual(s.actions, []); assert.equal(s.consumeInteract(), false); assert.equal(s.consumeJump(), false);
  s.key('Shift', 'ShiftLeft', { shiftKey: true }); s.key('W', 'KeyW', { shiftKey: true });
  assert.equal(s.input.forward, 1); assert.equal(s.input.run, true, 'context lease leaves modified driving input with the host');
  s.keyup('KeyW'); s.keyup('ShiftLeft');
  for (const model of [{ chatOpen: true }, { chatOpen: false, modalOpen: true }, { modalOpen: false, focused: false }]) {
    s.frame.update(model); s.key('e', 'KeyE'); s.pressInteract(); s.pressJump(); assert.deepEqual(s.actions, []);
  }
  s.frame.update({ focused: true }); s.doc.modal = true;
  s.key('e', 'KeyE'); s.pressInteract(); s.pressJump(); assert.deepEqual(s.actions, []);
  s.doc.modal = false; s.frame.slot('leave').focus(); s.key('Tab', 'Tab'); assert.deepEqual(s.actions, [], 'Tab remains button focus navigation');
  s.doc.body.focus(); let chat = 0; s.onChatKey(() => { chat++; return true; }); s.key('t', 'KeyT'); assert.equal(chat, 1);
  s.pressInteract(true); s.pressJump(); s.lifecycle('blur');
  assert.equal(s.consumeInteract(), false); assert.equal(s.consumeJump(), false);
  const before = s.actions.length; s.pressInteract(); s.pressJump(); s.key('e', 'KeyE'); assert.equal(s.actions.length, before);
  s.lifecycle('focus'); s.pressInteract(); assert.equal(s.actions.at(-1), 'C1');
});

test('NX25 abort/page teardown removes control callbacks and permits same-job re-entry without held replay', async t => {
  const s = await setup(t), controller = new AbortController(), baseline = s.count();
  const port = s.createTransportControlPort(s.game, { signal: controller.signal }); let n = 0;
  const old = port.claimContextActions({ C1: () => n++, C2: () => n++ });
  s.pressInteract(); controller.abort(); old(); port.dispose(); assert.equal(s.count(), baseline);
  s.pressJump(); assert.equal(s.consumeJump(), true); assert.equal(n, 1);
  const release = s.controls.claimContextActions({ C1: () => n++, C2() {} });
  assert.equal(s.consumeJump(), false); s.lifecycle('pagehide'); release();
  const again = s.controls.claimContextActions({ C1: () => n++, C2() {} }); s.pressInteract(); again();
  assert.equal(n, 2); assert.equal(s.consumeInteract(), false); assert.equal(s.count(), baseline);
});

test('NX25 actual host chase applies +0.3/+0.5 once, supports fit/aspect and converts D5 pitch sign', async t => {
  const s = await setup(t), baseline = { dist: s.cam.dist, pitch: s.cam.pitch, matrix: s.game.camera.matrixWorld.toArray(), fov: s.game.camera.fov, aspect: s.game.camera.aspect };
  const lease = s.cameraPort.acquire('xe_om'); t.after(() => lease.release());
  lease.apply(chase(), { blendMs: 350, aspect: baseline.aspect }); s.frames(240);
  near(s.cam.dist, baseline.dist + .5); near(Math.sin(s.cam.pitch) * s.cam.dist, Math.sin(baseline.pitch) * baseline.dist + .3);
  assert.notDeepEqual(s.game.camera.matrixWorld.toArray(), baseline.matrix);
  for (let i = 0; i < 5; i++) { lease.apply(chase(), { reducedMotion: true }); s.frames(2); }
  near(s.cam.dist, 13.5); near(Math.sin(s.cam.pitch) * s.cam.dist, Math.sin(.34) * 13 + .3);
  lease.apply({ ...chase(), pitchDeg: -10, fovV: 50 }, { reducedMotion: true, fitDistanceM: 17, aspect: .6 }); s.frames(3);
  near(s.cam.pitch, Math.PI / 18); near(s.cam.dist, 17); near(s.game.camera.fov, 50); near(s.game.camera.aspect, .6);
  assert.ok(s.game.camera.getWorldDirection(new THREE.Vector3()).y < 0, 'negative D5 angle looks down');
  assert.notEqual(s.game.camera.projectionMatrix.elements[0], new THREE.PerspectiveCamera(60, 16 / 9).projectionMatrix.elements[0]);
  lease.release(); s.frames(3);
  near(s.cam.dist, baseline.dist); near(s.cam.pitch, baseline.pitch); near(s.game.camera.fov, baseline.fov); near(s.game.camera.aspect, baseline.aspect);
  assert.deepEqual(s.game.camera.matrixWorld.toArray(), baseline.matrix);
});

test('NX25 per-frame chase acquire/release trace is bounded, exact final restore and no post-release writes', async t => {
  const s = await setup(t), baseline = s.step(), listenerCount = s.count();
  const lease = s.cameraPort.acquire('xe_om'); lease.apply(chase(), { blendMs: 350 }); s.frames(45);
  lease.release(); s.frames(45); assert.equal(lease.state, 'released');
  const trace = s.trace.slice(1);
  for (let i = 1; i < trace.length; i++) assert.ok(distance(trace[i].position, trace[i - 1].position) < .08, `camera discontinuity at ${i}`);
  assert.deepEqual(s.trace.at(-1), baseline); assert.equal(s.count(), listenerCount);
  s.cam.dist = 19; s.cam.pitch = .6; s.game.camera.fov = 73;
  hooks.emit('camera', s.game.camera, s.pState.mounted, 1 / 60); hooks.emit('frame', 1 / 60);
  assert.equal(s.cam.dist, 19); assert.equal(s.cam.pitch, .6); assert.equal(s.game.camera.fov, 73);
  s.cameraPort.dispose();
});

test('NX25 chase retains real host boom and surface protection', async t => {
  const s = await setup(t, { boom: () => 4, surfaceY: () => 7 });
  const lease = s.cameraPort.acquire('xe_om'); lease.apply(chase(), { reducedMotion: true }); s.frames(5);
  assert.equal(s.cam.cur, 4); assert.equal(s.cam.occlude, true); assert.ok(s.game.camera.position.y >= 8.2);
  lease.release(); s.frames(3); assert.equal(s.cam.cur, 4); assert.ok(s.game.camera.position.y >= 8.2);
});

test('NX25 default chase leaves unlisted host fields and live speed FOV unowned', async t => {
  const s = await setup(t);
  let hostLens = 63;
  const off = hooks.on('camera', camera => { camera.fov = hostLens; camera.updateProjectionMatrix(); });
  t.after(off);
  const lease = s.cameraPort.acquire('xe_om');
  const defaultChase = transportTable.defaults.frame.cameras['cam.chase_vehicle'];
  lease.apply(defaultChase, { reducedMotion: true }); s.step();
  near(s.game.camera.fov, 63, 1e-10);
  s.cam.dist = 17; s.cam.pitch = .52; s.game.camera.aspect = 1.2; hostLens = 69;
  s.step();
  near(s.cam.dist, 17); near(s.cam.pitch, .52); near(s.game.camera.aspect, 1.2); near(s.game.camera.fov, 69);
  assert.equal(lease.state, 'active', 'unowned host changes do not displace the lease');
  lease.release(); s.frames(2);
  near(s.cam.dist, 17); near(s.cam.pitch, .52); near(s.game.camera.aspect, 1.2); near(s.game.camera.fov, 69);
  const next = s.cameraPort.acquire('xe_om');
  next.apply({ ...defaultChase, fovV: 51 }, { reducedMotion: true }); s.step(); near(s.game.camera.fov, 51);
  hostLens = 72;
  next.apply(defaultChase, { blendMs: 200 }); s.frames(20);
  near(s.game.camera.fov, 72);
  hostLens = 75; s.step(); near(s.game.camera.fov, 75);
  next.release(); s.frames(2); near(s.game.camera.fov, 75);
});

test('NX25 capabilities explicitly reject unpublished anchors, positive default chase preflight', async t => {
  const s = await setup(t), caps = s.cameraPort.capabilities;
  assert.deepEqual(caps.anchors, { 'vehicle.driverEye': false, 'trailer.rear': false, 'task.door': false });
  assert.deepEqual(caps.missingAnchors, ['vehicle.driverEye', 'trailer.rear', 'task.door']);
  assert.equal(caps.preflight('xe_om').ok, true);
  for (const jobId of ['taxi', 'giao_hang', 'xe_tai']) assert.equal(caps.preflight(jobId).ok, false, jobId);
  const lease = s.cameraPort.acquire('taxi'), matrix = s.game.camera.matrixWorld.toArray();
  for (const id of ['cam.cockpit', 'cam.door', 'cam.reverse_high']) assert.throws(() => lease.apply(transportTable.defaults.frame.cameras[id]), /anchor_missing/);
  s.frames(3); assert.deepEqual(s.game.camera.matrixWorld.toArray(), matrix); lease.release();
  assert.equal(caps.preflight('taxi', ['cam.chase_vehicle']).ok, true, 'caller can preflight the actual rank-specific preset set');
});

test('NX25 live anchors follow REAL createVehicles transforms, THREE camera matrices/FOV change on main event', async t => {
  const s = await setup(t), { createVehicles } = await import('../../js/vehicles.js');
  const world = createVehicles(new THREE.Scene(), () => 2, () => -2, [{ type: 'motorbike', x: 10, z: 20, heading: .4 }], null);
  const vehicle = world.vehicles[0]; vehicle.mounted = true; s.pState.mounted = vehicle; s.game.vehicles = world.vehicles;
  // Explicit authored fixture anchors. These offsets are NOT product defaults.
  const anchors = Object.fromEntries(['vehicle.driverEye', 'trailer.rear', 'task.door'].map((name, i) => {
    const anchor = new THREE.Object3D(); anchor.position.set(i, 1.8, -i); vehicle.mesh.add(anchor); return [name, anchor];
  }));
  const port = s.createTransportCameraPort(s.game, { table: transportTable, anchors: Object.fromEntries(Object.entries(anchors).map(([name, anchor]) => [name, () => anchor])) });
  t.after(() => port.dispose()); assert.deepEqual(port.capabilities.missingAnchors, []);
  const lease = port.acquire('taxi'); lease.apply(transportTable.defaults.frame.cameras['cam.cockpit'], { reducedMotion: true }); s.step();
  const firstMatrix = s.game.camera.matrixWorld.toArray(); near(s.game.camera.fov, 62);
  near(distance(s.game.camera.position.toArray(), anchors['vehicle.driverEye'].getWorldPosition(new THREE.Vector3()).toArray()), 0);
  for (let i = 0; i < 35; i++) { world.update(vehicle, 1 / 30, .7, .4, i / 30); s.step(1 / 30); }
  near(distance(s.game.camera.position.toArray(), anchors['vehicle.driverEye'].getWorldPosition(new THREE.Vector3()).toArray()), 0);
  assert.notDeepEqual(s.game.camera.matrixWorld.toArray(), firstMatrix);
  assert.ok(s.game.camera.getWorldDirection(new THREE.Vector3()).y < 0);
  lease.apply(transportTable.defaults.frame.cameras['cam.reverse_high'], { reducedMotion: true }); s.step(); near(s.game.camera.fov, 50);
  const rear = anchors['trailer.rear'], q = rear.getWorldQuaternion(new THREE.Quaternion());
  const expected = rear.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 12, -9).applyQuaternion(q));
  near(distance(s.game.camera.position.toArray(), expected.toArray()), 0, 1e-9);
  lease.apply(transportTable.defaults.frame.cameras['cam.door'], { reducedMotion: true, fitDistanceM: 5, aspect: .75 }); s.step();
  const door = anchors['task.door'];
  const doorExpected = door.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.6, 5).applyQuaternion(door.getWorldQuaternion(new THREE.Quaternion())));
  near(distance(s.game.camera.position.toArray(), doorExpected.toArray()), 0, 1e-9);
  lease.release(); s.frames(30); near(s.cam.dist, 13); near(s.game.camera.fov, 60);
});

test('NX25 camera ownership excludes overlapping factories and preserves newer owners on stale release/dispose', async t => {
  const s = await setup(t), second = s.createTransportCameraPort(s.game, { table: transportTable }); t.after(() => second.dispose());
  const old = s.cameraPort.acquire('xe_om'); old.apply(chase(), { reducedMotion: true }); s.frames(3);
  assert.throws(() => second.acquire('xe_om'), /camera_busy/);
  s.cam.dist = 41; s.game.camera.fov = 77;
  old.release(); old.release(); s.cameraPort.dispose();
  assert.equal(s.cam.dist, 41); assert.equal(s.game.camera.fov, 77);
  const next = second.acquire('xe_om'); next.apply(chase(), { reducedMotion: true }); s.frames(2);
  old.release(); near(s.cam.dist, 41.5);
  assert.throws(() => old.apply(chase()), /lease_released/);
  next.release(); s.frames(3); near(s.cam.dist, 41); near(s.game.camera.fov, 77);
});

test('NX25 live vehicle anchors reject stale providers after switch/removal and never fall back to cockpit', async t => {
  const s = await setup(t), original = s.pState.mounted;
  const eye = new THREE.Object3D(); eye.position.y = 2; original.mesh.add(eye);
  const port = s.createTransportCameraPort(s.game, { table: transportTable, anchors: { 'vehicle.driverEye': () => eye } });
  t.after(() => port.dispose());
  const lease = port.acquire('taxi'); lease.apply(transportTable.defaults.frame.cameras['cam.cockpit'], { reducedMotion: true }); s.step();
  assert.equal(port.capabilities.anchors['vehicle.driverEye'], true);
  const newer = boundedVehicle(4, 7); s.game.vehicles.push(newer); s.pState.mounted = newer;
  s.step(); assert.equal(port.capabilities.anchors['vehicle.driverEye'], false); assert.equal(lease.state, 'displaced');
  assert.equal(port.capabilities.preflight('taxi').ok, false); lease.release();
  const next = port.acquire('taxi'); assert.throws(() => next.apply(transportTable.defaults.frame.cameras['cam.cockpit']), /anchor_missing/); next.release();
  s.pState.mounted = original; s.game.vehicles.splice(s.game.vehicles.indexOf(original), 1);
  assert.equal(port.capabilities.anchors['vehicle.driverEye'], false);
});

test('NX25 photo/tour/cinematic/first-person owners suspend/refuse, then resume without accumulating deltas', async t => {
  const s = await setup(t);
  for (const owner of ['photoMode', 'tourCamera', 'cine', 'fpv']) {
    s.game[owner] = owner === 'photoMode' ? { camera: new THREE.PerspectiveCamera(85) } : { active: true, selected: owner === 'fpv' };
    assert.throws(() => s.cameraPort.acquire('xe_om'), /owner_busy/);
    s.game[owner] = owner === 'cine' ? { active: false } : null;
  }
  const lease = s.cameraPort.acquire('xe_om'); lease.apply(chase(), { blendMs: 350 }); s.frames(40);
  for (const owner of ['photoMode', 'tourCamera', 'cine', 'fpv']) {
    const other = new THREE.PerspectiveCamera(85), before = other.projectionMatrix.toArray();
    s.game[owner] = owner === 'photoMode' ? { camera: other } : { active: true, selected: owner === 'fpv' };
    hooks.emit('frame', 1 / 60); assert.equal(lease.state, 'suspended'); near(s.cam.dist, 13);
    s.game.camera.fov = 81; s.game.camera.position.set(100, 101, 102);
    hooks.emit('camera', s.game.camera, s.pState.mounted, 1 / 60);
    assert.equal(s.game.camera.fov, 81); assert.deepEqual(s.game.camera.position.toArray(), [100, 101, 102]); assert.deepEqual(other.projectionMatrix.toArray(), before);
    s.game[owner] = owner === 'cine' ? { active: false } : null;
    s.frames(45); near(s.cam.dist, 13.5); assert.equal(lease.state, 'active');
  }
  lease.release(); s.frames(40); near(s.cam.dist, 13); near(s.game.camera.fov, 81);
});

test('NX25 camera abort/page teardown/disposal restores owned fields and stops all later hooks', async t => {
  const s = await setup(t), controller = new AbortController(), baseline = s.count();
  const port = s.createTransportCameraPort(s.game, { table: transportTable, signal: controller.signal });
  const lease = port.acquire('xe_om'); lease.apply({ ...chase(), fovV: 52 }, { reducedMotion: true }); s.frames(3);
  controller.abort(); lease.release(); port.dispose(); assert.equal(s.count(), baseline);
  near(s.cam.dist, 13); near(s.game.camera.fov, 60);
  const next = s.cameraPort.acquire('xe_om'); next.apply(chase(), { reducedMotion: true }); s.frames(2); s.lifecycle('pagehide');
  near(s.cam.dist, 13); assert.equal(next.state, 'released');
  s.cam.dist = 21; s.game.camera.fov = 88; hooks.emit('camera', s.game.camera, s.pState.mounted, .1);
  assert.equal(s.cam.dist, 21); assert.equal(s.game.camera.fov, 88); assert.equal(s.count(), baseline);
  assert.throws(() => port.acquire('xe_om'), /disposed/);
});

test('NX25 observations bind mounted identity/roster, are frozen detached metres/m/s/radians, no config acceleration', async t => {
  const s = await setup(t); let at = 100000;
  const observer = s.createTransportVehicleObservation(s.game, { nowMs: () => at });
  const first = s.pState.mounted; Object.assign(first, { vel: -2, heading: .8, accel: 999 }); first.pos.set(11, 4, 22);
  const pose = observer.observe(); assert.deepEqual(pose, { x: 11, z: 22, v: -2, h: .8 }); assert.equal(Object.isFrozen(pose), true);
  first.pos.x = 44; assert.equal(pose.x, 11);
  const snapshot = observer.snapshot(); assert.equal(snapshot.valid, true); assert.equal(snapshot.sampledAtMs, 100000); assert.equal(Object.isFrozen(snapshot), true);
  const second = boundedVehicle(1, 2); s.game.vehicles.push(second); s.pState.mounted = second; at++;
  const switched = observer.snapshot(); assert.notEqual(switched.mountedId, snapshot.mountedId); assert.equal(switched.pose.x, 1);
  s.game.vehicles.splice(s.game.vehicles.indexOf(second), 1); assert.equal(observer.observe(), null); assert.equal(observer.snapshot().code, 'vehicle_unavailable');
  s.pState.mounted = null; assert.equal(observer.observe(), null); assert.equal(observer.snapshot().mountedId, null);
  s.pState.mounted = first; first.vel = NaN; assert.equal(observer.observe(), null); first.vel = 0; first.heading = Infinity; assert.equal(observer.observe(), null);
  first.heading = 0; first.pos.z = NaN; assert.equal(observer.observe(), null);
  observer.dispose(); first.pos.z = 0; assert.equal(observer.snapshot().code, 'disposed');
});

test('NX25 monotonic clock regressions/nonfinite samples reject and reset measured derivatives on vehicle/validity changes', async t => {
  const s = await setup(t); let at = 4000;
  const observer = s.createTransportVehicleObservation(s.game, { nowMs: () => at, measureAcceleration: true });
  assert.equal(observer.observe().a, undefined); s.pState.mounted.vel = 3; at += 500; near(observer.observe().a, 6);
  at = 4499; const backward = observer.snapshot(); assert.equal(backward.code, 'clock_regression'); assert.equal(backward.sampledAtMs, null); assert.equal(backward.pose, null);
  at = NaN; assert.equal(observer.snapshot().code, 'clock_nonfinite'); at = Infinity; assert.equal(observer.observe(), null);
  at = 5000; assert.equal(observer.observe().a, undefined, 'no catch-up derivative across an unavailable interval');
  const other = boundedVehicle(); other.vel = 9; s.game.vehicles.push(other); s.pState.mounted = other; at = 6000; assert.equal(observer.observe().a, undefined);
  assert.equal(observer.observe().a, undefined, 'duplicate time never fabricates a dt'); at = 6500; other.vel = 7; near(observer.observe().a, -4);
  other.vel = undefined; assert.equal(observer.observe(), null); at = 7000; other.vel = 0; assert.equal(observer.observe().a, undefined);
});

test('NX25 real G5 mount/readPose validates producer wire DTO, retains cadence/task timestamps, rejects invalid vehicle', async t => {
  const s = await setup(t), { mountXeOm } = await import('../../js/jobs4/transport/xe_om.js');
  const { telemetryMetrics } = await import('../../js/shared/v2/jobs/transport/common.js');
  let elapsed = 0, sampled = 120000; const emitted = [];
  const observation = s.createTransportVehicleObservation(s.game, { nowMs: () => sampled });
  const task = { jobId: 'xe_om', rank: 'hoc_viec', role: 'tai_xe', vehicleKind: 'motorbike', passengerId: 'p1',
    initialObservation: { atMs: 0, ...observation.observe() }, weather: { rain: false },
    route: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 2000 },
    pickup: { id: 'pickup', x: 0, z: 0 }, destination: { id: 'destination', x: 0, z: 2000 }, potholes: [],
    etaS: 350, shiftSeconds: [240, 480], convoy: { size: 1, gapM: [6, 20] } };
  const mount = mountXeOm(s.host, { ...s.framePorts, task, vehicle: observation, clock: { now: () => elapsed },
    emit: event => emitted.push(event), scene: { acquire: () => ({ update() {}, dispose() {} }) } });
  t.after(() => mount.dispose());
  const cadence = mount.state.cadenceMs;
  elapsed = cadence - 1; sampled += elapsed; mount.update(); assert.equal(emitted.length, 0);
  elapsed = cadence; sampled++; mount.update(); assert.equal(emitted.length, 1);
  assert.deepEqual(Object.keys(emitted[0].payload).sort(), ['h', 'v', 'x', 'z']);
  assert.equal(emitted[0].atMs, cadence); assert.ok(sampled > emitted[0].atMs + 100000);
  const result = telemetryMetrics(emitted, task, transportTable); assert.equal(result.ok, true, JSON.stringify(result));
  s.pState.mounted.pos.z += 1; s.pState.mounted.vel = 1; elapsed += 1000; sampled += 1000; mount.update();
  assert.equal(mount.state.error, null); assert.equal(emitted.at(-1).payload.z, 1);
  s.pState.mounted = null; elapsed += 1000; sampled += 1000; mount.update();
  assert.equal(mount.state.error, 'observation_invalid');
  mount.dispose(); s.frames(40); s.pressInteract(); assert.equal(s.consumeInteract(), true);
});

test('NX25 Esc still closes modal/cine while a blocked lease is held', async t => {
  const s = await setup(t); s.frame.mount(); s.consumeEscape();
  s.doc.modal = true; s.key('Escape', 'Escape'); assert.equal(s.consumeEscape(), true); assert.equal(s.consumeEscape(), false);
  s.frame.update({ chatOpen: true }); s.key('Escape', 'Escape'); assert.equal(s.consumeEscape(), true);
  s.key('Escape', 'Escape', { repeat: true }); assert.equal(s.consumeEscape(), false);
  s.doc.modal = false; s.frame.update({ chatOpen: false, focused: true });
  const el = s.doc.createElement('input'); s.doc.body.append(el); el.focus(); s.key('Escape', 'Escape'); assert.equal(s.consumeEscape(), false, 'typing in a field keeps Esc with the field');
  assert.deepEqual(s.actions, []);
});
