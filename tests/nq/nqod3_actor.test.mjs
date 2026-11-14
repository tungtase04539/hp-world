await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const { createNqInterior, seatYaw } = await import('../../js/nq/interior/controller.js');
const { host, fixtureRooms, cells } = await import('./fixtures/nq01/rooms.test.mjs');
let actorModule;
try { actorModule = await import('../../js/nq/interior/actor.js'); }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.url?.endsWith('/interior/actor.js')) throw error; actorModule = {}; }
const hsColors = { shirt: '#f7f8fa', lower: '#152d56' }, cnColors = { shirt: '#1f2a55', lower: '#7a1e2a' };

function fixture({ gender = 'female', override = 'nq_hs', outfit = 0, marker = false, look = 'hs', modern = false,
  standDuration = .7, hipsOffset = .08, standTravel = 0 } = {}) {
  const events = [], textures = [], applications = [], constructors = [];
  let disposedGeometry = 0, disposedMaterial = 0, clip = 'Idle', phase = 0, markerOn = marker;
  const sourceMesh = new THREE.Object3D(); sourceMesh.isSkinnedMesh = true;
  sourceMesh.material = [{ customProgramCacheKey: () => markerOn ? 'source-nq-uniform-v1' : 'source' }];
  const source = { gender, group: new THREE.Group(), costumeOverride: () => override, outfitId: () => outfit };
  source.group.add(sourceMesh);
  const state = { look, modern, colors: look === 'cn' ? cnColors : hsColors };
  const outfitControl = () => ({ state: () => state });
  const group = new THREE.Group();
  function newRoot() {
    const root = new THREE.Group(); root.name = 'N1_' + source.gender;
    const hips = new THREE.Bone(); hips.name = 'Hips'; hips.position.set(.01, .61, hipsOffset); root.add(hips);
    const mesh = new THREE.Object3D(); mesh.isSkinnedMesh = true;
    mesh.geometry = { dispose: () => disposedGeometry++ };
    mesh.material = { dispose: () => disposedMaterial++ }; root.add(mesh); return root;
  }
  let root = newRoot(); group.add(root);
  const rig = { group, ready: Promise.resolve(),
    setOutfit(value) { events.push(['outfit', value]); },
    setGender(value) { events.push(['gender', value]); },
    setCostumeOverride(value) { events.push(['override', value]); },
    setNqExtras(value) { events.push(['extras', value]); },
    animate(dt, ratio, time, speed) { events.push(['animate', dt, ratio, time, speed]); },
    sit(on) { events.push(['sit', on]); clip = on ? 'SitDown' : 'Stand'; phase = 0; },
    tickN1(dt, distance) {
      events.push(['tick', dt, distance]); phase += dt;
      if (clip === 'SitDown' && phase >= .6) clip = 'Sit';
      if (clip === 'Stand') {
        const t = Math.min(1, phase / standDuration);
        root.getObjectByName('Hips').position.set(.01, .61 + .35 * t, hipsOffset + standTravel * t);
        if (phase >= standDuration) clip = 'Idle';
      }
    },
    n1Status: () => ({ clip, loaded: true, gender: source.gender, compatibility: false, fallback: false }),
    disposeN1() { events.push(['disposeN1']); }
  };
  const makeN1Player = options => { constructors.push(options); events.push(['make', options]); return rig; };
  const makeTexture = options => {
    const texture = { ...options, width: options.badge ? 256 : 1, height: options.badge ? 96 : 1, disposes: 0, dispose() { this.disposes++; } };
    textures.push(texture); return texture;
  };
  const applyUniform = (root, params) => {
    const row = { root, params, disposes: 0, matching: true };
    const undo = () => { row.disposes++; }; undo.matches = () => row.matching;
    applications.push(row); return undo;
  };
  function make() {
    assert.equal(typeof actorModule.createIndoorActor, 'function', 'indoor N1 adapter is required');
    return actorModule.createIndoorActor({ source, makeN1Player, makeTexture, applyUniform, lookState: () => outfitControl().state(), THREE });
  }
  return { source, state, rig, group, events, textures, applications, constructors, make,
    setOverride: value => { override = value; }, setOutfit: value => { outfit = value; }, setMarker: value => { markerOn = value; },
    setClip: value => { clip = value; },
    swapRoot() { root.removeFromParent(); root = newRoot(); group.add(root); return root; },
    get root() { return root; }, get sharedDisposals() { return [disposedGeometry, disposedMaterial]; }
  };
}
const setters = f => f.events.filter(([name]) => ['outfit', 'gender', 'override', 'extras'].includes(name));
function controllerFixture(data = cells, options = {}) {
  const h = host(), f = fixture(options), rooms = fixtureRooms(data);
  const actor = f.make();
  for (const name of ['legL', 'legR', 'shinL', 'shinR']) actor[name] = { rotation: Object.freeze({ x: 0 }) };
  h.game.player = f.source; f.source.n1Status = f.rig.n1Status;
  const c = createNqInterior(h.game, { ...h.options, ...rooms, makeActor: () => actor });
  return { h, f, c, actor };
}

test('NQOD3 constructs the female override before the first request, then mirrors the outfit', () => {
  const f = fixture({ outfit: 34 }), a = f.make();
  assert.deepEqual(f.constructors, [{ gender: 'female', costumeOverride: 'nq_hs' }]);
  assert.deepEqual(f.events.slice(0, 2), [['make', f.constructors[0]], ['outfit', 34]]);
  assert.equal(a.group, f.rig.group); a.dispose();
});
test('NQOD3 readiness waits for a body and disposes timed-out or failed candidates', async () => {
  assert.equal(typeof actorModule.waitIndoorReady, 'function');
  const f = fixture(), actor = f.make();
  assert.equal(await actorModule.waitIndoorReady(actor, 30), actor); actor.dispose();
  for (const kind of ['timeout', 'not-loaded', 'rejected']) {
    const next = fixture(), a = next.make();
    if (kind === 'timeout') next.rig.ready = new Promise(() => {});
    else if (kind === 'rejected') next.rig.ready = Promise.reject(Error('test_load_failed'));
    else next.rig.n1Status = () => ({ loaded: false });
    await assert.rejects(actorModule.waitIndoorReady(a, 10), /nq_actor_ready_timeout|nq_actor_not_loaded|test_load_failed/);
    assert.equal(next.events.filter(([name]) => name === 'disposeN1').length, 1);
  }
});
test('NQOD3 unchanged ticks have zero setter calls; only a changed primitive calls its setter', () => {
  const f = fixture(), a = f.make(), bones = f.root.getObjectByName('Hips'); f.events.length = 0;
  for (let i = 0; i < 100; i++) a.tick(.01);
  assert.deepEqual(setters(f), []);
  f.setOverride('nq_hsw'); a.tick(.01); a.tick(.01);
  assert.deepEqual(setters(f), [['override', 'nq_hsw']]);
  assert.equal(f.root.getObjectByName('Hips'), bones, 'same gender keeps the existing bones');
  f.setOutfit(35); a.syncLook(); f.source.gender = 'male'; a.syncLook();
  assert.deepEqual(setters(f).filter(([name]) => name !== 'extras'), [['override', 'nq_hsw'], ['outfit', 35], ['gender', 'male']]); a.dispose();
});
test('NQOD3 valid ticks pass distance zero; zero and invalid dt never advance N1', () => {
  const f = fixture(), a = f.make(); f.events.length = 0;
  for (const dt of [0, -1, NaN, Infinity]) a.tick(dt);
  assert.equal(f.events.length, 0); a.tick(.02);
  assert.deepEqual(f.events, [['tick', .02, 0]]); a.dispose();
});
test('NQOD3 seating calls N1 sit and places the root near the floor without procedural leg writes', () => {
  const f = fixture(), a = f.make(), seat = { x: 3, y: .47, z: 4 };
  a.sit(true); a.sit(true); a.placeSeated(seat, 0, Math.PI);
  assert.deepEqual(f.events.filter(([name]) => name === 'sit'), [['sit', true]]);
  assert.notEqual(a.group.position.y, seat.y - .9); assert.ok(Math.abs(a.group.position.y) <= .25);
  a.sit(false); assert.deepEqual(f.events.at(-1), ['sit', false]); a.dispose();
});
test('NQOD3 settles Hips in group-local space and aligns the seat under a rotated rig', () => {
  const f = fixture(), a = f.make(), seat = { x: 3, y: .47, z: 4 };
  a.placeStanding(20, 0, 30, 1); a.sit(true);
  for (let i = 0; i < 50; i++) { a.tick(.03); a.placeSeated(seat, 0, -Math.PI / 2); }
  a.group.updateMatrixWorld(true); const hips = f.root.getObjectByName('Hips').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.hypot(hips.x - seat.x, hips.z - seat.z) < 1e-8);
  assert.ok(Math.abs(hips.y - seat.y - actorModule.HIP_CLEAR) < 1e-8); a.dispose();
});
for (const blocked of [false, true]) test(`NQOD3FFU controller keeps the final Stand root without an Idle glide (blocked=${blocked})`, async () => {
  const { createWalkGrid } = await import('../../js/nq/interior/layout.js');
  const data = structuredClone(cells);
  if (!blocked) data.nq_lop_hoc.rects = data.nq_lop_hoc.rects.filter(row => row.id !== 'class_chair');
  const grid = createWalkGrid(data.nq_lop_hoc), { h, f, c, actor } = controllerFixture(data);
  await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); h.render();
  assert.equal(await c.act('sit:seat_a'), true); h.render(); const seated = actor.group.position.clone();
  assert.equal(await c.act('stand'), true); assert.equal(c.snapshot.player.z, 5);
  assert.deepEqual(actor.group.position, seated); assert.equal(f.rig.n1Status().clip, 'Stand');
  h.advance(100); h.render(); assert.deepEqual(actor.group.position, seated);
  let lastRoot = actor.group.position.clone();
  for (let i = 0; i < 100 && f.rig.n1Status().clip === 'Stand'; i++) {
    h.advance(25); h.render();
    assert.ok(actor.group.position.distanceTo(lastRoot) <= .1, 'the Stand release keeps the frame step bounded'); lastRoot.copy(actor.group.position);
  }
  const released = actor.group.position.clone(); let travel = 0, previous = released.clone();
  for (let i = 0; i < 80; i++) {
    h.advance(25); h.render(); travel += actor.group.position.distanceTo(previous); previous.copy(actor.group.position);
  }
  assert.equal(f.rig.n1Status().clip, 'Idle'); assert.ok(travel <= .1, `Idle root travel ${travel}`);
  const expected = grid.nearestWalkable(released);
  assert.ok(grid.canWalk(c.snapshot.player));
  assert.ok(Math.hypot(c.snapshot.player.x - expected.x, c.snapshot.player.z - expected.z) < 1e-8);
  assert.equal(grid.canWalk(released), !blocked);
  h.key('ArrowDown');
  for (let i = 0; i < 40; i++) {
    h.advance(25); h.render();
    assert.ok(actor.group.position.distanceTo(previous) <= .1, 'walking from the adopted point keeps the frame step bounded');
    previous.copy(actor.group.position);
  }
  h.win.dispatchEvent({ type: 'blur' });
  assert.ok(Math.hypot(actor.group.position.x - c.snapshot.player.x, actor.group.position.z - c.snapshot.player.z) < 1e-6);
  assert.deepEqual(f.events.filter(([name]) => name === 'sit'), [['sit', true], ['sit', false]]); await c.dispose();
});
test('NQOD3 movement cancels the standing hold; a long Stand is never released by a timer', async () => {
  const { h, f, c, actor } = controllerFixture();
  await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); h.render();
  await c.act('sit:seat_a'); await c.act('stand'); const heldZ = actor.group.position.z;
  h.key('ArrowDown'); h.advance(50); h.render();
  assert.ok(actor.group.position.z > heldZ);
  h.win.dispatchEvent({ type: 'blur' }); c.setPosition({ x: 6, z: 5 }); await c.act('sit:seat_a'); await c.act('stand');
  f.rig.tickN1 = () => {};
  for (let i = 0; i < 32; i++) { h.advance(50); h.render(); }
  assert.equal(f.rig.n1Status().clip, 'Stand');
  assert.ok(actor.group.position.distanceTo(new THREE.Vector3(6, 0, 5)) > .1); await c.dispose();
});
for (const hipsOffset of [.08, .6]) test(`NQOD3F long Stand (${hipsOffset} m Hips offset) has no root/hip jump on release`, async () => {
  const { h, f, c, actor } = controllerFixture(cells, { standDuration: 4.7, hipsOffset, standTravel: .6 });
  await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); h.render(); await c.act('sit:seat_a');
  for (let i = 0; i < 80; i++) { h.advance(25); h.render(); }
  const seat = cells.nq_lop_hoc.seats[0], bone = f.root.getObjectByName('Hips');
  const hip = () => { actor.group.updateMatrixWorld(true); return bone.getWorldPosition(new THREE.Vector3()); };
  let lastRoot = actor.group.position.clone(), lastHip = hip(), maxRoot = 0, maxHip = 0, maxDrift = 0, heldPastCap = false;
  await c.act('stand');
  for (let i = 0; i < 320; i++) {
    h.advance(25); h.render();
    const nextRoot = actor.group.position.clone(), nextHip = hip();
    maxRoot = Math.max(maxRoot, nextRoot.distanceTo(lastRoot)); maxHip = Math.max(maxHip, nextHip.distanceTo(lastHip));
    if (f.rig.n1Status().clip === 'Stand') {
      maxDrift = Math.max(maxDrift, Math.hypot(nextHip.x - seat.x, nextHip.z - seat.z));
      if (i > 60) heldPastCap = true;
    }
    lastRoot = nextRoot; lastHip = nextHip;
  }
  assert.ok(heldPastCap, 'the authored Stand lasts longer than the old 1.5 s cap');
  assert.ok(maxRoot <= .1, `maximum root step ${maxRoot}`); assert.ok(maxHip <= .1, `maximum Hips step ${maxHip}`);
  assert.ok(maxDrift <= .1, `held Hips drift ${maxDrift}`);
  assert.equal(f.rig.n1Status().clip, 'Idle');
  assert.ok(Math.hypot(lastRoot.x - c.snapshot.player.x, lastRoot.z - c.snapshot.player.z) < 1e-6);
  await c.dispose();
});
test('NQOD3F moving during a long rise cancels the seat anchor without a release jump', async () => {
  const { h, f, c, actor } = controllerFixture(cells, { standDuration: 6.2, hipsOffset: .6, standTravel: .6 });
  await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); h.render(); await c.act('sit:seat_a');
  for (let i = 0; i < 80; i++) { h.advance(25); h.render(); }
  await c.act('stand'); for (let i = 0; i < 80; i++) { h.advance(25); h.render(); }
  let previous = actor.group.position.clone(); h.key('ArrowDown');
  for (let i = 0; i < 20; i++) { h.advance(25); h.render(); assert.ok(actor.group.position.distanceTo(previous) <= .1); previous.copy(actor.group.position); }
  h.win.dispatchEvent({ type: 'blur' });
  for (let i = 0; i < 100; i++) { h.advance(25); h.render(); }
  assert.equal(f.rig.n1Status().clip, 'Stand', 'the fake long clip is still active');
  assert.ok(actor.group.position.distanceTo(new THREE.Vector3(c.snapshot.player.x, 0, c.snapshot.player.z)) < 1e-6,
    'movement released the seat anchor before the long clip ended');
  await c.dispose();
});
for (const cancel of [false, true]) test(`NQOD3FFU 50 ms frames keep the initial Stand blend below 10 cm per step (moving=${cancel})`, async () => {
  const { h, f, c, actor } = controllerFixture(cells, { standDuration: .3, standTravel: .81 });
  try {
    await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); h.render(); await c.act('sit:seat_a');
    for (let i = 0; i < 80; i++) { h.advance(25); h.render(); }
    const bone = f.root.getObjectByName('Hips'), seat = cells.nq_lop_hoc.seats[0];
    const hip = () => { actor.group.updateMatrixWorld(true); return bone.getWorldPosition(new THREE.Vector3()); };
    await c.act('stand'); let root = actor.group.position.clone(), hips = hip();
    for (let i = 0; i < 40; i++) {
      if (cancel && i === 3) h.key('ArrowDown');
      if (cancel && i === 12) h.win.dispatchEvent({ type: 'blur' });
      h.advance(50); h.render(); const nextHips = hip();
      assert.ok(actor.group.position.distanceTo(root) <= .1, 'root step');
      assert.ok(nextHips.distanceTo(hips) <= .1, 'Hips step');
      if ((!cancel || i < 3) && f.rig.n1Status().clip === 'Stand') assert.ok(Math.hypot(nextHips.x - seat.x, nextHips.z - seat.z) <= .1, 'Hips remain at the seat');
      if (cancel && i === 5) {
        assert.equal(f.rig.n1Status().clip, 'Stand');
        assert.ok(Math.hypot(nextHips.x - seat.x, nextHips.z - seat.z) > .1, 'movement releases the seat anchor before the clip ends');
      }
      root.copy(actor.group.position); hips.copy(nextHips);
    }
    assert.equal(f.rig.n1Status().clip, 'Idle');
  } finally { await c.dispose(); }
});
test('NQOD3 leaving while seated stands before disposing N1 exactly once', async () => {
  const { f, c } = controllerFixture(); await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 });
  await c.act('sit:seat_a'); await c.leave(); await c.dispose();
  assert.deepEqual(f.events.filter(([name]) => name === 'sit' || name === 'disposeN1'), [['sit', true], ['sit', false], ['disposeN1']]);
  assert.deepEqual(f.sharedDisposals, [0, 0]);
});
test('NQOD3 changing rooms while seated releases Sit before relocating the same rig', async () => {
  const { f, c, actor } = controllerFixture(); await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); await c.act('sit:seat_a');
  assert.equal(await c.changeCell('nq_hanh_lang'), true);
  assert.deepEqual(f.events.filter(([name]) => name === 'sit'), [['sit', true], ['sit', false]]);
  assert.equal(actor.group.position.y, 0); assert.equal(f.events.some(([name]) => name === 'disposeN1'), false); await c.dispose();
});
test('NQOD3 uniform marker applies once, follows root/material swaps and releases owned resources', () => {
  const f = fixture({ override: null, marker: true }), a = f.make();
  assert.equal(f.applications.length, 1); assert.equal(f.textures.length, 1);
  for (let i = 0; i < 100; i++) a.tick(.01);
  assert.equal(f.applications.length, 1);
  const root = f.swapRoot(); a.tick(.01);
  assert.equal(f.applications.length, 2); assert.equal(f.applications[1].root, root); assert.equal(f.applications[0].disposes, 1);
  f.applications[1].matching = false; a.tick(.01); assert.equal(f.applications.length, 3);
  f.setMarker(false); a.tick(.01); assert.equal(f.applications[2].disposes, 1); assert.equal(f.textures[0].disposes, 1);
  a.dispose(); a.dispose(); assert.equal(f.events.filter(([name]) => name === 'disposeN1').length, 1);
  assert.deepEqual(f.sharedDisposals, [0, 0]);
});
test('NQOD3 a live override suppresses the procedural uniform', () => {
  const f = fixture({ marker: true }), a = f.make(); assert.equal(f.applications.length, 0);
  f.setOverride(null); a.tick(.01); assert.equal(f.applications.length, 1);
  f.setOverride('nq_hsw'); a.tick(.01); assert.equal(f.applications[0].disposes, 1); a.dispose();
});
test('NQOD3 fake outfitControl cn uses cn colours and a transparent one-pixel badge', () => {
  const f = fixture({ override: null, marker: true, modern: true, look: 'cn' }), a = f.make();
  assert.equal(f.applications[0].params.colors, cnColors);
  assert.equal(f.textures[0].badge, false); assert.equal(f.textures[0].width, 1);
  a.dispose(); assert.equal(f.applications[0].disposes, 1); assert.equal(f.textures[0].disposes, 1);
});
test('NQOD3F controller consumes injected outfitControl and falls back to the saved look', async t => {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { configureN1Assets } = await import('../../js/n1_assets.js');
  const { getNqExtrasFactory, setNqExtrasFactory } = await import('../../js/shared/nq_looks.js');
  const load = GLTFLoader.prototype.loadAsync, factory = getNqExtrasFactory();
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    GLTFLoader.prototype.loadAsync = load; setNqExtrasFactory(factory);
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage); else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => JSON.stringify({ on: true, look: 'hs_bow' })
  } });
  configureN1Assets({ male: 'nqod3f-male', female: 'nqod3f-female' }, s => s, s => s);
  GLTFLoader.prototype.loadAsync = async () => {
    const scene = new THREE.Group(), hips = new THREE.Bone(); hips.name = 'Hips'; scene.add(hips);
    return { scene, animations: [new THREE.AnimationClip('Idle', 1, [])] };
  };
  for (const supplied of [true, false, null]) {
    const seen = []; setNqExtrasFactory((_rig, list) => { seen.push([...list]); return { update() {}, dispose() {} }; });
    const h = host(), f = fixture(), rooms = fixtureRooms(); h.game.player = f.source; f.source.n1Status = f.rig.n1Status;
    let look = 'cn', reads = 0;
    const option = supplied === null ? {} : { outfitControl: () => { reads++; return supplied ? { state: () => ({ look }) } : null; } };
    const c = createNqInterior(h.game, { ...h.options, ...rooms, makeActor: undefined, ...option });
    try {
      assert.equal(await c.enter('nq_lop_hoc'), true); h.render();
      assert.deepEqual(seen.at(-1), supplied === true ? ['cap'] : ['bow']);
      if (supplied === true) { look = 'le'; h.advance(25); h.render(); assert.deepEqual(seen.at(-1), []); }
      assert.equal(reads > 0, supplied !== null);
    } finally { await c.dispose(); }
  }
});
test('NQOD3FFU install wires the live outfit control, including replacement after entry', async t => {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { configureN1Assets } = await import('../../js/n1_assets.js');
  const { makeN1Player } = await import('../../js/n1_character.js');
  const { getNqExtrasFactory, setNqExtrasFactory } = await import('../../js/shared/nq_looks.js');
  const { outfitControl, registerOutfitControl } = await import('../../js/nq/role/outfit.js');
  const { createInstallation } = await import('../../js/nq/glue/install.js');
  const load = GLTFLoader.prototype.loadAsync, factory = getNqExtrasFactory(), seen = [];
  t.after(() => { GLTFLoader.prototype.loadAsync = load; setNqExtrasFactory(factory); });
  configureN1Assets({ male: 'nqod3ffu-male', female: 'nqod3ffu-female' }, s => s, s => s);
  GLTFLoader.prototype.loadAsync = async () => {
    const scene = new THREE.Group(), hips = new THREE.Bone(); hips.name = 'Hips'; scene.add(hips);
    return { scene, animations: [new THREE.AnimationClip('Idle', 1, [])] };
  };
  const h = host(), createElement = h.doc.createElement, canvas = globalThis.document.createElement('canvas');
  h.doc.createElement = tag => {
    const el = createElement(tag);
    if (tag === 'canvas') el.getContext = (...args) => canvas.getContext(...args);
    return el;
  };
  h.win.location = { search: '?qa=1&nq2011=1', hostname: 'localhost' }; h.win.__hp = {};
  h.game.scene = new THREE.Scene(); h.game.player = makeN1Player({ gender: 'female', costumeOverride: 'nq_hs' });
  await h.game.player.ready;
  const values = new Map([['hp3d.nq.role.v1', JSON.stringify({ role: 'alumni', khoa: '1990–1993', name: 'Nguyễn Văn An', share: true, at: Date.parse('2026-11-14T00:00:00Z') })]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  let api, unregister;
  try {
    api = await createInstallation(h.game, { ...h.options, storage, AudioContext: null, THREE }); await api.ready;
    setNqExtrasFactory((rig, list) => { seen.push({ rig, list: [...list] }); return { update() {}, dispose() {} }; });
    const control = outfitControl(); assert.ok(control, 'installation registers the real outfit control');
    control.setLook('cn');
    assert.equal(await api.qa.enter('nq_lop_hoc'), true); h.render();
    const indoor = h.renders.at(-1).scene.getObjectByName('nq-player');
    const extras = () => seen.filter(row => row.rig.group === indoor).at(-1)?.list;
    assert.ok(indoor.getObjectByName('N1_female'), 'install creates the indoor N1 actor');
    assert.deepEqual(extras(), ['cap'], 'the live cn look wins over the saved/default look');
    control.setLook('le'); h.advance(25); h.render(); assert.deepEqual(extras(), []);
    unregister = registerOutfitControl({ state: () => ({ look: 'hs_bow' }) });
    h.advance(25); h.render(); assert.deepEqual(extras(), ['bow'], 'the provider is read again after registration changes');
    unregister(); unregister = null;
    h.advance(25); h.render(); assert.deepEqual(extras(), [], 'disposing the replacement restores the live installation control');
  } finally { unregister?.(); await api?.dispose(); h.game.player.disposeN1(); }
});

for (const gender of ['male', 'female']) test(`NQOD3FFU ${gender} seated and rising soles stay above the room floor`, () => {
  const f = fixture({ gender }), a = f.make(), geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.1, -.11, 0, .1, -.09, 0, 0, -.1, .1], 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  f.root.add(mesh); a.group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([f.root.getObjectByName('Hips')]));
  const sole = () => {
    a.group.updateMatrixWorld(true); let min = Infinity;
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i);
      mesh.applyBoneTransform(i, p); mesh.localToWorld(p); min = Math.min(min, p.y);
    }
    return min;
  };
  try {
    for (const floorY of [0, .8]) {
      const seat = { x: 3, y: floorY + .48, z: 4 };
      a.sit(true); a.placeSeated(seat, floorY, .7);
      assert.ok(sole() >= floorY - 1e-6, `SitDown sole ${sole()} below ${floorY}`);
      for (let i = 0; i < 60; i++) { a.tick(.025); a.placeSeated(seat, floorY, .7); }
      assert.ok(sole() >= floorY - 1e-6, `Sit sole ${sole()} below ${floorY}`);
      a.sit(false);
      for (let i = 0; i < 10; i++) {
        if (i === 4) a.group.position.y -= .12;
        a.tick(.025); a.placeRising(seat, floorY, .7);
        assert.ok(sole() >= floorY - 1e-6, `Stand sole ${sole()} below ${floorY}`);
      }
      const before = a.group.position.y;
      for (let i = 0; i < 20; i++) a.placeRising(seat, floorY, .7);
      assert.ok(Math.abs(a.group.position.y - before) < 1e-6, 'clearance does not accumulate for an unchanged pose');
    }
  } finally { a.dispose(); mesh.skeleton.dispose(); geometry.dispose(); mesh.material.dispose(); }
});
for (const gender of ['male', 'female']) test(`NQOD3 ${gender} hsw mirrors the override and uses hs colours without lettering`, () => {
  const f = fixture({ gender, override: 'nq_hsw', marker: true, modern: true, look: 'hsw' }), a = f.make();
  assert.deepEqual(f.constructors, [{ gender, costumeOverride: 'nq_hsw' }]);
  f.setOverride(null); a.tick(.01); assert.equal(f.applications[0].params.colors, hsColors);
  assert.equal(f.textures[0].badge, false); assert.equal(f.textures[0].width, 1); a.dispose();
});
test('NQOD3 modern badge is limited to female hs and hs_bow; BASE badge remains unchanged', () => {
  for (const gender of ['male', 'female']) for (const look of ['hs', 'hs_bow', 'cn', 'le']) {
    const f = fixture({ gender, override: null, marker: true, modern: true, look }), a = f.make();
    assert.equal(f.textures[0].badge, gender === 'female' && ['hs', 'hs_bow'].includes(look)); a.dispose();
  }
  const f = fixture({ gender: 'male', override: null, marker: true }), a = f.make(); assert.equal(f.textures[0].badge, true); a.dispose();
});
test('NQOD3 extras only change with look/gender: cap, bow and empty lists', () => {
  const f = fixture({ look: 'cn' }), a = f.make(); f.events.length = 0;
  for (let i = 0; i < 100; i++) a.tick(.01); assert.deepEqual(setters(f), []);
  for (const look of ['hs_bow', 'le', 'hsw', 'cn']) { f.state.look = look; a.tick(.01); a.tick(.01); }
  assert.deepEqual(f.events.filter(([name]) => name === 'extras'), [['extras', ['bow']], ['extras', []], ['extras', []], ['extras', ['cap']]]);
  f.source.gender = 'male'; f.state.look = 'hs_bow'; a.tick(.01); assert.deepEqual(f.events.at(-2), ['extras', []]); a.dispose();
});
test('NQOD3 look changes rebuild the owned texture without resending unchanged rig setters', () => {
  const f = fixture({ override: null, marker: true, look: 'hs', modern: true }), a = f.make(); f.events.length = 0;
  f.state.look = 'cn'; f.state.colors = cnColors; a.tick(.01);
  assert.equal(f.applications[0].disposes, 1); assert.equal(f.textures[0].disposes, 1);
  assert.equal(f.applications[1].params.colors, cnColors); assert.equal(f.textures[1].badge, false);
  assert.deepEqual(setters(f), [['extras', ['cap']]]); a.dispose();
});
test('NQOD3 seat yaw accepts authored radians and keeps classroom degrees', () => {
  assert.equal(typeof seatYaw, 'function');
  assert.ok(Math.abs(seatYaw({ yaw: -1.5707963 }) * 180 / Math.PI + 90) < .00001);
  assert.equal(seatYaw({ yaw: 180 }) * 180 / Math.PI, 180);
  assert.equal(seatYaw({ yaw: 0 }), 0);
});
test('NQOD3 controller uses normalized seat yaw for player, standing point and rig', async () => {
  const data = structuredClone(cells); data.nq_lop_hoc.seats[0].yaw = -1.5707963;
  const { c, actor } = controllerFixture(data); await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); await c.act('sit:seat_a');
  assert.ok(Math.abs(c.snapshot.player.yaw + 90) < .00001); assert.equal(actor.group.rotation.y, -1.5707963);
  await c.act('stand'); assert.ok(Math.abs(c.snapshot.player.yaw + 90) < .00001); await c.dispose();
});
test('NQOD3 hosts without player.n1Status retain the cloned procedural actor', async () => {
  const h = host(), rooms = fixtureRooms(), c = createNqInterior(h.game, { ...h.options, ...rooms, makeActor: undefined });
  assert.equal(await c.enter('nq_hanh_lang'), true); h.render();
  const actor = h.renders.at(-1).scene.getObjectByName('nq-player');
  assert.ok(actor.getObjectByName('humanoid')); assert.equal(actor.getObjectByName('N1_male'), undefined); await c.dispose();
});
test('NQOD3 explicit makeActor has priority over a host N1 player', async () => {
  const h = host(), rooms = fixtureRooms(); h.game.player = { n1Status: () => { throw Error('must not inspect'); } };
  const c = createNqInterior(h.game, { ...h.options, ...rooms }); assert.equal(await c.enter('nq_hanh_lang'), true); await c.dispose();
});
test('NQOD3 teardown prefers a bare disposeN1 over traversal disposal', async () => {
  const h = host(), rooms = fixtureRooms(), f = fixture();
  const c = createNqInterior(h.game, { ...h.options, ...rooms, makeActor: () => f.rig });
  await c.enter('nq_hanh_lang'); await c.dispose(); assert.equal(f.events.filter(([name]) => name === 'disposeN1').length, 1); assert.deepEqual(f.sharedDisposals, [0, 0]);
});
test('NQOD3 source ownership keeps N1 disposal and the extras factory behind their public APIs', () => {
  assert.ok(fs.existsSync(new URL('../../js/nq/interior/actor.js', import.meta.url)), 'indoor N1 adapter is required');
  const actor = fs.readFileSync(new URL('../../js/nq/interior/actor.js', import.meta.url), 'utf8');
  const controller = fs.readFileSync(new URL('../../js/nq/interior/controller.js', import.meta.url), 'utf8');
  assert.doesNotMatch(actor, /regalia|nq\/extras|geometry\.dispose|material\.dispose/);
  assert.doesNotMatch(controller, /s\.player\.y - \.9|actor\[name\]\.rotation|s\.actor\?\.\[name\].*rotation/);
  assert.doesNotMatch(controller, /import\([^)]*outfit/);
});

test('NQOD3FFUFU close-out records merged wiring, open outfit gates and Mac-only GPU evidence', () => {
  const report = fs.readFileSync(new URL('../../docs/NQOD3_REPORT.md', import.meta.url), 'utf8');
  const current = report.split('\n## NQOD3F — báo cáo lịch sử\n')[0];
  assert.match(current, /^WIRING DONE: install.js passes outfitControl$/m);
  assert.doesNotMatch(current, /^WIRING NEEDED:|chờ merge|cần cho phép cập nhật oracle/m);
  for (const gap of ['Female Walk soles 4.3 cm', 'T1 36,141 tris', 'G3 Stand re-measure']) {
    assert.ok(current.includes(gap), `close-out retains the known gap: ${gap}`);
  }
  assert.match(current, /Apple GPU\/tier required/);
  assert.match(current, /Mac-only evidence/);
  assert.match(current, /NQOC\/NQOE/);
});
