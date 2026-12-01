await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('three');
const hooks = await import('../js/gamehooks.js');
const { init } = await import('../js/ui/stand_seat.js');
const { makeHumanoid } = await import('../js/character.js');
const { seatFromPose } = await import('../js/ui/bench.js');
const { updateHorizon } = await import('../js/horizon.js');
const { footprintIndex } = await import('../js/footprints.js');
const { makeDeckIndex } = await import('../js/bridges.js');
const { makeCtx, TARGETS } = await import('../js/lm/index.js');
const { groundHeightNoDeck } = await import('../js/terrain.js');
const stadium = await import('../js/lm/svd_lachtray.js');
const i18n = await import('../js/i18n.js');
const inputModule = await import('../js/input.js');
const {HP_DRIVE2} = await import('../js/drive2/flag.js');
const {driveDrag} = await import('../js/ui/touchmath.js');

const originalDocument = globalThis.document;
// A small event propagation boundary: real production listeners are installed
// on it, including capture before the earlier chase's bubble listeners.
class Hub {
  constructor(parent = null) { this.parent = parent; this.events = new Map(); this.style = {}; this.children = []; this.hidden = false; this.attrs = {}; this.tagName = 'DIV'; this.classList = { contains: () => false, add() {}, remove() {}, toggle() {} }; }
  addEventListener(type, fn, options) { const list = this.events.get(type) || []; list.push({ fn, capture: options === true || !!options?.capture }); this.events.set(type, list); }
  removeEventListener(type, fn, options) { const c = options === true || !!options?.capture; this.events.set(type, (this.events.get(type) || []).filter(e => e.fn !== fn || e.capture !== c)); }
  dispatchEvent(e) {
    const target = this, path = []; for (let p = this; p; p = p.parent) path.push(p);
    const event = { ...e, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = this.immediate = true; } };
    const call = (p, capture) => { for (const h of [...(p.events.get(event.type) || [])]) { if (h.capture === capture) h.fn(event); if (event.immediate) break; } };
    for (const p of [...path].reverse()) { call(p, true); if (event.stopped) return event; }
    for (const p of path) { call(p, false); if (event.stopped) break; }
    return event;
  }
  appendChild(e) { e.parent = this; this.children.push(e); return e; }
  remove() { if (this.parent?.children) this.parent.children = this.parent.children.filter(c => c !== this); }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; }
  closest() { return null; }
  count() { return [...this.events.values()].reduce((n, a) => n + a.length, 0); }
}
const source = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
function body(start, end) { const at = source.indexOf(start); assert.ok(at >= 0, start); const stop = source.indexOf(end, at); assert.ok(stop > at, end); return source.slice(at, stop); }
const chaseSource = body('function updateCamera(dt) {', '\ncamera.position.set(SPAWN.x');
const poseSource = body('function applyPose(p) {', '\nfunction clearPose()');
const pointerSource = body('const cam = { yaw:', '// vector tạm').replace(/^const cam = .*\n/, '');

const world = { decks: makeDeckIndex([]), lmMasses: [], facadeMats: [], camSlabs: stadium.camSlabs };
const { k, pend } = makeCtx('svd_lachtray', TARGETS.svd_lachtray, { world, LAND_H: 2, groundHeightNoDeck }, null);
await stadium.default.build(k);
for (const t of pend.terraces) world.decks.addTerrace(t);
const slots = stadium.seats.flatMap(row => {
  const length = Math.hypot(row.b[0] - row.a[0], row.b[1] - row.a[1]);
  return Array.from({ length: Math.floor((length + 1e-8) / row.pitch) + 1 }, (_, slot) => ({ row, slot,
    x: row.a[0] + (row.b[0] - row.a[0]) * slot * row.pitch / length,
    z: row.a[1] + (row.b[1] - row.a[1]) * slot * row.pitch / length }));
});
const top = slots.filter(s => s.row.stand === 'W').sort((a, b) => b.row.y - a.row.y)[0];

function cameraState(c) {
  return Object.fromEntries(['position', 'quaternion', 'rotation', 'scale', 'up', 'matrix', 'matrixWorld', 'matrixWorldInverse', 'projectionMatrix', 'projectionMatrixInverse',
    'near', 'far', 'fov', 'aspect', 'zoom', 'focus', 'filmGauge', 'filmOffset', 'matrixAutoUpdate', 'matrixWorldAutoUpdate', 'matrixWorldNeedsUpdate']
    .map(key => [key, c[key]?.toArray ? c[key].toArray() : c[key]]));
}
function fixture({ install = true, realInput = false, list = stadium.seats } = {}) {
  const oldWindow = globalThis.window, oldDocument = globalThis.document;
  const win = new Hub(); win.PointerEvent = class { constructor(type, values) { this.type = type; Object.assign(this, values); } };
  const canvas = new Hub(win), body = new Hub();
  const doc = { body, documentElement: {}, hasFocus: () => true, activeElement: null,
    createElement: tag => tag === 'canvas' ? originalDocument.createElement('canvas') : Object.assign(new Hub(), { tagName: tag.toUpperCase() }),
    querySelector: () => null, querySelectorAll: () => [], getElementById: id => body.children.find(e => e.id === id) };
  globalThis.window = win; globalThis.document = doc;
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 6000), scene = new THREE.Scene();
  const player = makeHumanoid(), pState = { pos: new THREE.Vector3(top.x, top.row.y, top.z), yaw: 0, mounted: null, ride: null, sit: false, vy: 0, onGround: true };
  scene.add(player.group);
  const input = realInput ? inputModule.input : { forward: 0, right: 0, jump: false, interact: false };
  const cam = { yaw: .7, pitch: .34, dist: 13, cur: 13, snap: true, occlude: true, lastDrag: -1e9 };
  const ctx = { camera, scene, player, pState, cam, input, renderer: { domElement: canvas },
    world: { ...world, lmProc: { seats: { svd_lachtray: list } } }, interior: { active: false }, home: { active: false } };
  const surfaceY = (x, z, ref) => Math.max(2, world.decks.yAt(x, z, ref));
  const update = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt=new THREE.Vector3(),_tgtS=new THREE.Vector3(),_des=new THREE.Vector3();
    const wrapPI=a=>Math.atan2(Math.sin(a),Math.cos(a)); ${chaseSource}; return updateCamera;
  `)(THREE, pState, camera, cam, footprintIndex(world), surfaceY, hooks);
  const applyPose = new Function('pState', 'player', 'surfaceY', 'footSurfaceY', 'seatFromPose', `let _poseActive=false,_poseOwnY=false; ${poseSource};return applyPose;`)(pState, player, surfaceY, surfaceY, seatFromPose);
  // HOTFIX-K2 (18/11, c69c286cf): the pointer block reads main.js's TIER import for the phone zoom-out cap
  // (CAM_MAX = TIER <= 1 ? 90 : 640). This fixture is the desktop host, as before the hotfix: TIER 3 ⇒ 640.
  new Function('canvas','window','cam','TIER','pState','HP_DRIVE2','IS_MOBILE','driveDrag',pointerSource)(canvas,win,cam,3,pState,HP_DRIVE2,false,driveDrag);
  const stopInput = realInput ? inputModule.initInput() : () => {};
  const stop = install ? init(ctx) : () => {};
  function tick() {
    const p = hooks.pose(ctx); if (p) applyPose(p);
    player.animate(1 / 30, 0, 1); update(1 / 30);
    hooks.emit('frame', 1 / 30, 1, ctx);
    updateHorizon(camera, scene, () => 2, null, true);
    scene.updateMatrixWorld(true); camera.updateMatrixWorld();
    return cameraState(camera);
  }
  function render(check, r = ctx.renderer, c = camera) {
    scene.onBeforeRender(r, scene, c, null);
    try { check?.(c); } finally { scene.onAfterRender(r, scene, c); }
    hooks.emit('rendered');
  }
  function sit(s = top) {
    pState.pos.set(s.x, s.row.y, s.z); pState.sit = false; Object.assign(input, { forward: 0, right: 0, jump: false, interact: false });
    const offer = hooks.interactions(pState.pos, ctx).find(o => o.kind === 'stand-seat'); assert.ok(offer, 'real stand offer'); offer.run(ctx); return tick();
  }
  function stand() { hooks.interactions(pState.pos, ctx).find(o => o.kind === 'stand-seat-up')?.run(ctx); }
  const key = values => win.dispatchEvent({ type: 'keydown', code: 'KeyC', ...values });
  function close() { stop(); stopInput(); inputModule.releaseKeys(); globalThis.window = oldWindow; globalThis.document = oldDocument; }
  return { ctx, win, doc, canvas, camera, player, cam, tick, render, sit, stand, key, close, stop, applyPose };
}
// Independently authored eye point: skull ellipsoid eye latitude and face depth
// from models_kit. This never calls the controller or uses a chase target.
function eyeOracle(rig) { return rig.head.localToWorld(new THREE.Vector3(0, 1.610 - 1.450, .012 + .098 * .8 + .005)); }
function assertEye(f) {
  const c = f.camera, distance = c.position.distanceTo(eyeOracle(f.ctx.player));
  assert.ok(distance <= .10, 'LTSTADFP3 eye distance ' + distance.toFixed(6));
  assert.equal(c.near, .08); assert.equal(f.ctx.player.group.visible, false);
  const direction = c.getWorldDirection(new THREE.Vector3()), expected = new THREE.Vector3(727.33, 2, 627.805).sub(c.position).normalize();
  assert.ok(direction.angleTo(expected) * 180 / Math.PI <= 1, 'pitch aim');
}

test('LTSTADFP3 stand sit enters seated-eye view', () => {
  const f = fixture(); try {
    const chase = f.sit(); assert.equal(f.camera.near, .3);
    f.render(() => assertEye(f));
    assert.deepEqual(cameraState(f.camera), chase, 'all chase state restored at scene completion');
    assert.equal(f.player.group.visible, true);
  } finally { f.close(); }
});

test('LTSTADFP3 every row and slot preserves the exact accepted pose and enters render-local FP', () => {
  const f = fixture(); try {
    const counts = {};
    for (const s of slots) {
      const chase = f.sit(s); counts[s.row.stand] = (counts[s.row.stand] || 0) + 1;
      assert.equal(f.ctx.pState.pos.y, s.row.y + .42 - .86); assert.equal(f.ctx.pState.yaw, s.row.yaw);
      f.render(() => assertEye(f)); assert.deepEqual(cameraState(f.camera), chase); f.stand();
    }
    assert.deepEqual(counts, { W: 5928, E: 4294, NW: 2020, SE: 2002 });
  } finally { f.close(); }
});

test('LTSTADFP3 frame/camera hooks and early consumers see chase, including FIRST TP and standing', () => {
  const f = fixture(); try {
    let chase = f.sit(); f.render(() => assertEye(f));
    const before = cameraState(f.camera); hooks.emit('camera', f.camera, null, .1); hooks.emit('frame', .1, 1, f.ctx);
    assert.deepEqual(cameraState(f.camera), before); assert.equal(f.player.group.visible, true);
    f.key(); chase = f.tick(); f.render(() => { assert.deepEqual(cameraState(f.camera), chase); assert.equal(f.player.group.visible, true); });
    f.tick(); f.render(c => assert.equal(c.near, .3));
    f.stand(); chase = f.tick(); f.render(() => assert.deepEqual(cameraState(f.camera), chase));
    f.sit(); f.render(() => assertEye(f));
  } finally { f.close(); }
});

test('LTSTADFP3 restores nondefault camera projection, scale/up, matrices and flags exactly', () => {
  const f = fixture(); try {
    f.sit(); f.camera.scale.set(1.2, .9, 1.1); f.camera.up.set(.01, 1, .02);
    Object.assign(f.camera, { near: .77, far: 4900, fov: 53, aspect: .8, zoom: 1.15 }); f.camera.updateProjectionMatrix(); f.camera.updateMatrixWorld(true);
    f.camera.matrixAutoUpdate = false; f.camera.matrixWorldAutoUpdate = false; f.camera.matrixWorldNeedsUpdate = true;
    const chase = cameraState(f.camera); f.render(c => {
      assert.equal(c.near, .08); assert.equal(c.fov, 53); assert.equal(c.far, 4900);
      const renderedEye = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
      assert.ok(renderedEye.distanceTo(eyeOracle(f.player)) <= .10, 'disabled matrix flags still publish the seated view');
      const expected = new THREE.Vector3(727.33, 2, 627.805).sub(renderedEye).normalize();
      const forward = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld);
      assert.ok(forward.angleTo(expected) * 180 / Math.PI <= 1);
      assert.ok(renderedEye.clone().applyMatrix4(c.matrixWorldInverse).length() < 1e-9);
      const viewTarget = new THREE.Vector3(727.33, 2, 627.805).applyMatrix4(c.matrixWorldInverse);
      assert.ok(viewTarget.z < 0 && Math.atan2(Math.hypot(viewTarget.x, viewTarget.y), -viewTarget.z) * 180 / Math.PI <= 1);
    });
    assert.deepEqual(cameraState(f.camera), chase);
  } finally { f.close(); }
});

test('LTSTADFP3 FIRST TP/standing matches an independent unmodified chase including smoothing', () => {
  const f = fixture(), reference = fixture({ install: false });
  try {
    f.sit(); reference.applyPose(hooks.pose(f.ctx)); reference.tick();
    for (let i = 0; i < 8; i++) {
      assert.deepEqual(cameraState(f.camera), cameraState(reference.camera));
      f.render(() => assertEye(f)); f.tick(); reference.tick();
    }
    f.key(); f.tick(); reference.tick();
    f.render(() => assert.deepEqual(cameraState(f.camera), cameraState(reference.camera), 'FIRST TP'));
    f.stand(); reference.ctx.pState.pos.copy(f.ctx.pState.pos); reference.player.group.position.copy(f.ctx.pState.pos);
    reference.ctx.pState.sit = false; reference.player.sit(false);
    f.tick(); reference.tick();
    f.render(() => assert.deepEqual(cameraState(f.camera), cameraState(reference.camera), 'FIRST standing'));
    assert.deepEqual(f.cam, reference.cam);
  } finally { reference.close(); f.close(); }
});

test('LTSTADFP3 editable/chat/modal/unfocused input cannot toggle', () => {
  const f = fixture(); try {
    f.sit();
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      f.doc.activeElement = { tagName }; f.key(); f.render(() => assertEye(f));
    }
    f.doc.activeElement = { isContentEditable: true }; f.key(); f.render(() => assertEye(f)); f.doc.activeElement = null;
    f.doc.querySelector = () => ({}); f.key(); f.render(() => assertEye(f)); f.doc.querySelector = () => null;
    f.doc.querySelectorAll = () => [{ hidden: false, getClientRects: () => [1] }]; f.key(); f.render(() => assertEye(f)); f.doc.querySelectorAll = () => [];
    const get = f.doc.getElementById; f.doc.getElementById = () => ({ classList: { contains: () => true } }); f.key(); f.render(() => assertEye(f)); f.doc.getElementById = get;
    f.doc.hasFocus = () => false; f.key(); f.render(() => assertEye(f));
  } finally { f.close(); }
});

test('LTSTADFP3 other registry seats and late/off rows stay TP until a new eligible sit', () => {
  const f = fixture(); try {
    f.ctx.world.lmProc.seats = { other: stadium.seats }; f.sit(); f.render(c => assert.equal(c.near, .3)); f.stand();
    f.ctx.world.lmProc.seats = {}; assert.equal(hooks.interactions(f.ctx.pState.pos, f.ctx).length, 0);
    f.ctx.world.lmProc.seats = { svd_lachtray: stadium.seats }; f.sit(); f.render(() => assertEye(f));
    f.ctx.world.lmProc.seats.svd_lachtray = stadium.seats.map(r => ({ ...r }));
    hooks.emit('frame', 0, 1, f.ctx); f.render(c => assert.equal(c.near, .3));
    assert.equal(f.ctx.pState.sit, false);
  } finally { f.close(); }
});

test('LTSTADFP3 late scaled N1 publication and root replacement resolve only the new head', () => {
  const f = fixture(); try {
    f.sit(); f.render(() => assertEye(f));
    for (const gender of ['male', 'female']) {
      const root = new THREE.Group(); root.name = 'N1_' + gender; root.scale.setScalar(.01);
      const head = new THREE.Bone(); head.name = 'Head'; head.position.set(0, 150, 0); root.add(head);
      f.player.mesh.visible = false; f.player.group.add(root);
      let searches = 0; const find = root.getObjectByName.bind(root); root.getObjectByName = n => { searches++; return find(n); };
      f.render(c => { assert.equal(c.near, .08); assert.ok(c.position.distanceTo(head.localToWorld(new THREE.Vector3(0, 16, 8))) < .1); });
      for (let i = 0; i < 10; i++) f.render(c => assert.equal(c.near, .08));
      assert.equal(searches, 1); f.player.group.remove(root);
    }
  } finally { f.close(); }
});

test('LTSTADFP3 foreign cameras/renderers and nested renders preserve callbacks and the outer view', () => {
  const f = fixture(); try {
    let before = 0, after = 0;
    f.ctx.scene.onBeforeRender = () => before++; f.ctx.scene.onAfterRender = () => after++;
    const chase = f.sit(), foreign = new THREE.PerspectiveCamera(), fs = cameraState(foreign);
    f.render(() => { assert.deepEqual(cameraState(foreign), fs); assert.deepEqual(cameraState(f.camera), chase); }, {}, foreign);
    assert.deepEqual(cameraState(f.camera), chase);
    f.render(() => {
      assertEye(f); const fp = cameraState(f.camera), foreignRenderer = {};
      f.ctx.scene.onBeforeRender(foreignRenderer, f.ctx.scene, f.camera);
      assert.deepEqual(cameraState(f.camera), chase); assert.equal(f.player.group.visible, true);
      f.ctx.scene.onAfterRender(foreignRenderer, f.ctx.scene, f.camera);
      assert.deepEqual(cameraState(f.camera), fp); assert.equal(f.player.group.visible, false);
    });
    f.sit(); const r = {};
    f.render(() => { const fp = cameraState(f.camera); f.ctx.scene.onBeforeRender(r, f.ctx.scene, foreign); assert.equal(f.player.group.visible, true);
      f.ctx.scene.onAfterRender(r, f.ctx.scene, foreign); assert.deepEqual(cameraState(f.camera), fp); assert.equal(f.player.group.visible, false); });
    assert.ok(before >= 4 && after >= 4);
    f.stand(); const oldBefore = before; f.ctx.scene.onBeforeRender(); assert.equal(before, oldBefore + 1);
  } finally { f.close(); }
});

test('LTSTADFP3 pre-sit drag +50px and FP pointer/pinch/wheel never mutate chase preferences', () => {
  const f = fixture(); try {
    f.canvas.dispatchEvent({ type: 'pointerdown', pointerId: 4, clientX: 10, clientY: 10 });
    f.sit(); const preferences = { ...f.cam };
    f.win.dispatchEvent({ type: 'pointermove', pointerId: 4, clientX: 60, clientY: 10 });
    assert.deepEqual(f.cam, preferences, 'pre-seat drag must be cancelled');
    f.canvas.dispatchEvent({ type: 'pointerdown', pointerId: 5, clientX: 10, clientY: 10 });
    f.win.dispatchEvent({ type: 'pointermove', pointerId: 5, clientX: 100000, clientY: -100000 });
    f.render(c => { const dir = c.getWorldDirection(new THREE.Vector3()); const centre = new THREE.Vector3(727.33, 2, 627.805).sub(c.position); const y = Math.atan2(dir.x, dir.z), cy = Math.atan2(centre.x, centre.z); assert.ok(Math.abs(Math.atan2(Math.sin(y - cy), Math.cos(y - cy))) <= 75 * Math.PI / 180 + 1e-10); });
    f.canvas.dispatchEvent({ type: 'pointerdown', pointerId: 6, clientX: 20, clientY: 20 });
    f.win.dispatchEvent({ type: 'pointermove', pointerId: 6, clientX: 200, clientY: 200 });
    f.canvas.dispatchEvent({ type: 'wheel', deltaY: 1000 });
    assert.deepEqual(f.cam, preferences);
    f.win.dispatchEvent({ type: 'blur' }); f.key(); f.win.dispatchEvent({ type: 'focus' });
    for (const type of ['pointerup', 'pointercancel']) f.win.dispatchEvent({ type, pointerId: 5 });
    f.key(); f.render(c => assert.equal(c.near, .3));
  } finally { f.close(); }
});

test('LTSTADFP3 keyboard guards, real translation/remapping, live labels and touch destination semantics', () => {
  const f = fixture({ realInput: true }); try {
    f.sit();
    for (const values of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) { f.key(values); f.render(() => assertEye(f)); }
    for (const action of ['forward', 'back', 'left', 'right', 'interact', 'jump']) {
      inputModule.setBindings({ [action]: 'KeyC' }); f.key(); assert.ok(f.ctx.input.forward || f.ctx.input.right || f.ctx.input.jump || f.ctx.input.interact, action);
      inputModule.releaseKeys(); inputModule.setBindings();
    }
    f.tick(); const b = f.doc.getElementById('standFirstPerson'); assert.equal(b.getAttribute('aria-pressed'), 'true'); assert.equal(b.getAttribute('aria-label'), 'Góc nhìn thứ ba (C)');
    i18n.setLang('en'); f.tick(); assert.equal(b.getAttribute('aria-label'), 'Third-person view (C)');
    b.dispatchEvent({ type: 'click' }); assert.equal(b.getAttribute('aria-pressed'), 'false'); assert.equal(b.getAttribute('aria-label'), 'First-person view (C)');
    assert.ok(parseInt(b.style.minHeight) >= 44 && parseInt(b.style.minWidth) >= 44);
    f.stand(); assert.equal(b.hidden, true); f.sit(); assert.equal(b.getAttribute('aria-pressed'), 'true');
  } finally { i18n.setLang('vi'); f.close(); }
});

test('LTSTADFP3 hard exits restore immediately at the current destination', () => {
  for (const exit of ['stand', 'move', 'jump', 'mount', 'ride', 'teleport', 'respawn', 'interior', 'home', 'rows', 'module', 'dispose']) {
    const f = fixture(); try {
      f.sit(); f.render(() => assertEye(f));
      if (exit === 'stand') f.stand();
      if (exit === 'move') f.ctx.input.forward = 1;
      if (exit === 'jump') f.ctx.input.jump = true;
      if (exit === 'mount') { f.ctx.pState.mounted = {}; hooks.emit('mount', {}); }
      if (exit === 'ride') f.ctx.pState.ride = {};
      if (exit === 'teleport') f.ctx.pState.pos.set(1, 2, 3);
      if (exit === 'respawn') f.ctx.pState.pos.y = 2;
      if (exit === 'interior') { f.ctx.interior.active = true; f.win.dispatchEvent({ type: 'hp3d:interior:entered' }); }
      if (exit === 'home') f.ctx.home.active = true;
      if (exit === 'rows') f.ctx.world.lmProc.seats.svd_lachtray = [];
      if (exit === 'module') f.ctx.world.lmProc = null;
      if (exit === 'dispose') f.stop();
      hooks.pose(f.ctx); hooks.emit('frame', 0, 1, f.ctx);
      const state = cameraState(f.camera); f.render(c => assert.equal(c.near, .3, exit)); assert.deepEqual(cameraState(f.camera), state);
      assert.equal(f.ctx.pState.sit, false, exit); assert.equal(f.player.group.visible, true, exit);
      if (exit === 'teleport') assert.deepEqual(f.ctx.pState.pos.toArray(), [1, 2, 3]);
    } finally { f.close(); }
  }
});

test('LTSTADFP3 home entry clears through the real resident signal while outdoor hooks are bypassed', () => {
  const resident = readFileSync(new URL('../js/coach/runtime.js', import.meta.url), 'utf8');
  const start = resident.indexOf('function signal(event,');
  const end = resident.indexOf('// UI signals describe', start);
  assert.ok(start >= 0 && end > start);
  // The real signal must still emit when the guide has not started/was paused.
  const signal = new Function('emit', `const started=false; ${resident.slice(start, end)}; return signal;`)(hooks.emit);
  const f = fixture(); try {
    f.sit(); const chase = cameraState(f.camera);
    signal('home:entered'); assert.equal(f.ctx.pState.sit, true, 'foreign home signal ignored');
    f.ctx.home.active = true;
    signal('home:placed'); assert.equal(f.ctx.pState.sit, true, 'unrelated resident signals ignored');
    // Production home.render returns before pose/frame/rendered outdoor hooks.
    signal('home:entered');
    assert.equal(f.ctx.pState.sit, false);
    assert.equal(f.ctx.pState.pos.y, top.row.y);
    assert.equal(f.doc.getElementById('standFirstPerson').hidden, true);
    assert.deepEqual(cameraState(f.camera), chase, 'home clears without changing the chase');
    f.ctx.home.active = false;
    f.tick(); f.render(c => assert.equal(c.near, .3, 'leaving home cannot resume a stale seat'));
    f.sit(); f.render(() => assertEye(f));
  } finally { f.close(); }
});

test('LTSTADFP3 modes suspend before rendering and resume only the same valid session', () => {
  const f = fixture(); try {
    for (const mode of ['photo', 'cine', 'aerial', 'overview']) {
      f.sit();
      if (mode === 'photo') f.ctx.photoMode = { camera: new THREE.PerspectiveCamera() };
      if (mode === 'cine') f.win.__cine = { active: true };
      if (mode === 'aerial') f.win.__hp = { _aerialCam: new THREE.OrthographicCamera() };
      if (mode === 'overview') f.cam.dist = 140;
      // No frame hook between native mode entry and render.
      f.render(c => { assert.equal(c.near, .3); assert.equal(f.player.group.visible, true); });
      f.ctx.photoMode = null; f.win.__cine = null; f.win.__hp = null; f.cam.dist = 13;
      f.tick(); f.render(() => assertEye(f)); f.stand();
    }
  } finally { f.close(); }
});

test('LTSTADFP3 local merged skin restores pre-hidden children and late rigs without touching remote assets', () => {
  const f = fixture(); try {
    const child = new THREE.Group(); child.visible = false; f.player.group.add(child);
    const remote = makeHumanoid(); f.ctx.scene.add(remote.group);
    f.sit(); f.render(() => { assert.equal(remote.group.visible, true); assert.equal(child.visible, false); });
    assert.equal(child.visible, false); f.player.group.visible = false;
    f.render(() => assert.equal(f.player.group.visible, false)); assert.equal(f.player.group.visible, false);
    f.player.group.visible = true; const next = makeHumanoid(); next.group.position.copy(f.ctx.pState.pos); next.group.rotation.y = f.ctx.pState.yaw; next.sit(true);
    f.ctx.scene.add(next.group); f.ctx.player = next; f.tick(); f.render(() => assertEye(f));
    assert.equal(next.group.visible, true); assert.equal(f.player.group.visible, true);
  } finally { f.close(); }
});

test('LTSTADFP3 inactive, other seat and foreign context hooks have zero setters/traversals', () => {
  const f = fixture(); try {
    let writes = 0, traversals = 0; const saved = f.camera.near;
    Object.defineProperty(f.camera, 'near', { get: () => saved, set: () => writes++, configurable: true });
    for (const object of [f.player.group, f.player.head]) {
      let visible = object.visible;
      Object.defineProperty(object, 'visible', { get: () => visible, set: value => { writes++; visible = value; }, configurable: true });
    }
    for (const key of ['position', 'quaternion', 'scale', 'up', 'matrix', 'matrixWorld', 'matrixWorldInverse', 'projectionMatrix', 'projectionMatrixInverse']) {
      const object = f.camera[key];
      for (const method of ['set', 'copy', 'identity']) if (object[method]) {
        const original = object[method]; object[method] = function (...args) { writes++; return original.apply(this, args); };
      }
    }
    for (const obj of [f.player.group, f.player.head]) for (const method of ['traverse', 'getObjectByName', 'updateWorldMatrix']) obj[method] = () => { traversals++; };
    for (let i = 0; i < 100; i++) { hooks.emit('camera', f.camera, null, .1); hooks.emit('frame', .1, 1, f.ctx); }
    f.ctx.pState.sit = true;
    for (let i = 0; i < 100; i++) { hooks.emit('frame', .1, 1, f.ctx); hooks.emit('frame', .1, 1, {}); }
    assert.equal(writes, 0); assert.equal(traversals, 0);
    f.sit(); writes = traversals = 0;
    for (let i = 0; i < 100; i++) hooks.emit('frame', .1, 1, {});
    assert.equal(writes, 0, 'foreign context while a valid FP session exists'); assert.equal(traversals, 0);
  } finally { f.close(); }
});

test('LTSTADFP3 other registries preserve an existing chase drag with no steady pointer clears', () => {
  const f = fixture(); const mapClear = Map.prototype.clear, setClear = Set.prototype.clear;
  try {
    f.ctx.world.lmProc.seats = { other: stadium.seats };
    f.canvas.dispatchEvent({ type: 'pointerdown', pointerId: 51, clientX: 100, clientY: 100, button: 0 });
    f.sit(); const yaw = f.cam.yaw;
    f.win.dispatchEvent({ type: 'pointermove', pointerId: 51, clientX: 150, clientY: 100 });
    assert.equal(f.cam.yaw, yaw - 50 * .0052, 'an unrelated seat retains the normal chase pointer');
    let clears = 0;
    Map.prototype.clear = function () { clears++; return mapClear.call(this); };
    Set.prototype.clear = function () { clears++; return setClear.call(this); };
    for (let i = 0; i < 100; i++) hooks.emit('frame', .1, 1, f.ctx);
    assert.equal(clears, 0, 'no transient FP session or pointer iterator path');
  } finally { Map.prototype.clear = mapClear; Set.prototype.clear = setClear; f.close(); }
});

test('LTSTADFP3 twenty init/sit/toggle/stand/dispose cycles release listeners, DOM and callbacks', () => {
  for (let i = 0; i < 20; i++) {
    const f = fixture(); const baselineListeners = 3; // three production chase window listeners
    f.sit(); f.render(() => assertEye(f)); f.key(); f.tick(); f.render(c => assert.equal(c.near, .3)); f.stand(); f.stop();
    assert.equal(f.doc.body.children.length, 0); assert.equal(f.win.count(), baselineListeners);
    assert.equal(f.canvas.count(), 2, 'only the production chase pointerdown/wheel listeners remain');
    assert.equal(Object.hasOwn(f.ctx.scene, 'onBeforeRender'), false); assert.equal(Object.hasOwn(f.ctx.scene, 'onAfterRender'), false); f.close();
  }
});
