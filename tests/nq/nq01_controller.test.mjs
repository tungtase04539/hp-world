await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { ownModule, enterVia } = await import('./fixtures/nq01/rooms.test.mjs');
const { host, descend } = await import('./fixtures/nq01/rooms.test.mjs');
const { cells, fixtureRooms } = await import('./fixtures/nq01/rooms.test.mjs');
const mod = await ownModule('controller');
const stringsURL = new URL('../../content/nq/interior.json', import.meta.url);
const strings = fs.existsSync(stringsURL) ? JSON.parse(fs.readFileSync(stringsURL, 'utf8')) : {};
function setup(extra = {}, data) {
  assert.equal(typeof mod.createNqInterior, 'function');
  const h = host(), fixture = fixtureRooms(data);
  const c = mod.createNqInterior(h.game, { ...h.options, rooms: fixture.rooms, strings, ...extra });
  return { h, c, ...fixture };
}

test('NQ01 enter runs transition then adopt', async () => {
  const h = host(), fixture = fixtureRooms();
  await enterVia(mod, h, 'nq_hanh_lang', { rooms: fixture.rooms, strings });
  assert.deepEqual(h.calls.slice(0, 4), ['transition', 'dismount', 'release', 'adopt']);
  assert.ok(Object.isFrozen(h.controller)); assert.equal(h.controller.active, true);
  assert.equal(h.controller.cell, 'nq_hanh_lang'); await h.controller.dispose();
});
test('NQ01 leave tears down all resources and listeners, and permits re-entry', async () => {
  const { h, c, counts } = setup(), baseline = h.baseline();
  for (let i = 0; i < 2; i++) {
    assert.equal(await c.enter('nq_hanh_lang'), true); h.render();
    assert.equal(h.body.children.length, 1); assert.equal(h.renders.at(-1).scene.isScene, true);
    assert.ok(h.renders.at(-1).scene.children.some(child => child.isLight));
    const adapter = h.adapter;
    await Promise.all([c.leave(), adapter.leave()]);
    assert.equal(c.active, false); assert.equal(c.snapshot, null); assert.deepEqual(h.baseline(), baseline);
    assert.equal(h.timers.size, 0);
  }
  assert.equal(h.calls.filter(call => call === 'adopt').length, 2);
  assert.equal(h.calls.filter(call => call === 'teleport').length, 2);
  assert.equal(counts.builds, counts.disposes); assert.ok(h.actors.every(actor => actor.disposed === 1));
  await c.dispose(); await c.dispose(); assert.equal(await c.enter('nq_hanh_lang'), false);
});
test('NQ01 changeCell uses transition, reciprocal entry and disposes the previous room', async () => {
  const { h, c, counts } = setup({ roomOpts: { nq_lop_hoc: { marker: 'class_options' } } });
  await c.enter('nq_hanh_lang'); h.render(); const old = h.renders.at(-1).scene.children.find(child => child.name === 'nq_hanh_lang');
  assert.equal(await c.changeCell('nq_lop_hoc', 'nq_hanh_lang'), true);
  assert.equal(h.calls.filter(call => call === 'transition').length, 2); assert.equal(counts.disposes, 1);
  assert.equal(old.parent, null); assert.equal(c.cell, 'nq_lop_hoc');
  assert.ok(Math.hypot(c.snapshot.player.x - 0.5, c.snapshot.player.z - 4) < 1);
  assert.equal(counts.options.at(-1).tier, 1); assert.equal(counts.options.at(-1).marker, 'class_options');
  await c.leave();
});
test('NQ01 WASD and arrows move 1.6 metres per second with axis sliding and blur release', async () => {
  const { h, c } = setup(); await c.enter('nq_hanh_lang'); c.setPosition({ x: 3.5, z: 1.5 });
  h.key('d'); for (let i = 0; i < 10; i++) c.step(0.05);
  assert.ok(Math.abs(c.snapshot.player.x - 4.3) < 1e-7);
  h.win.dispatchEvent({ type: 'keyup', key: 'd', preventDefault() {}, stopImmediatePropagation() {} });
  c.setPosition({ x: 3.5, z: 2.5 }); h.key('d'); h.key('s');
  for (let i = 0; i < 10; i++) c.step(0.05);
  assert.ok(c.snapshot.player.x <= 3.7 + 1e-7); assert.ok(c.snapshot.player.z > 2.9);
  h.win.dispatchEvent({ type: 'blur' }); const p = c.snapshot.player; c.step(0.05); assert.deepEqual(c.snapshot.player, p);
  c.setPosition({ x: 2, z: 4 }); h.key('ArrowUp'); h.render(); h.advance(1000); h.render();
  assert.ok(Math.abs(c.snapshot.player.z - 3.92) < 1e-7, 'render dt is capped at .05');
  await c.dispose();
});
test('NQ01 keyboard capture preserves text inputs and E triggers only once per press', async () => {
  let reads = 0; const { h, c } = setup({ handlers: { read: () => reads++ } }); await c.enter('nq_lop_hoc');
  c.setPosition({ x: 2, z: 1.5 }); const ignored = h.key('d', { target: { tagName: 'INPUT' } }); c.step(0.05);
  assert.equal(ignored.prevented, undefined); assert.equal(c.snapshot.player.x, 2);
  h.key('e'); h.key('e', { repeat: true }); await Promise.resolve(); assert.equal(reads, 1);
  await c.dispose();
});
test('NQ01 Escape and adapter.leave leave exactly once and teleport to the supplied exit', async () => {
  const { h, c } = setup({ exitTo: { x: 7, z: 8, yaw: 9 } }); await c.enter('nq_hanh_lang'); const adapter = h.adapter;
  const event = h.key('Escape'); await adapter.leave(); await c.leave();
  assert.equal(event.stopped, true); assert.equal(h.calls.filter(call => call === 'adopt(null)').length, 1);
  assert.equal(h.calls.filter(call => call === 'teleport').length, 1);
  assert.deepEqual(h.game.pState.pos, { x: 7, y: 0, z: 8, yaw: 9 }); await c.dispose();
});
test('NQ01 the real host placement adapter receives radians at the exit', async () => {
  const { h, c } = setup({ exitTo: { x: 7, z: 8, yaw: 180 } }), placed = [];
  delete h.game.teleport; h.game.place = (...args) => placed.push(args);
  await c.enter('nq_hanh_lang'); await c.leave();
  assert.deepEqual(placed, [[7, 8, Math.PI]]); await c.dispose();
});
test('NQ01 default strings and lazy humanoid build work without injected substitutes', async () => {
  const { h, c } = setup({ makeActor: undefined, strings: undefined }), baseline = h.baseline();
  assert.equal(h.body.children.length, 0); assert.equal(await c.enter('nq_hanh_lang'), true); h.render();
  const actor = h.renders.at(-1).scene.children.find(child => child.name === 'nq-player');
  assert.ok(actor); let skin; actor.traverse(mesh => { if (mesh.isSkinnedMesh) skin = mesh; }); assert.ok(skin);
  const { makeHumanoid } = await import('../../js/character.js'), street = makeHumanoid();
  assert.notEqual(skin.material, street.mesh.material); assert.notEqual(skin.customDepthMaterial, street.mesh.customDepthMaterial);
  let skinDisposed = 0, sharedDisposed = 0; skin.material.addEventListener('dispose', () => skinDisposed++);
  const listener = () => sharedDisposed++; street.mesh.material.addEventListener('dispose', listener);
  try {
    await c.dispose(); assert.equal(skinDisposed, 1); assert.equal(sharedDisposed, 0); assert.deepEqual(h.baseline(), baseline);
  } finally {
    street.mesh.material.removeEventListener('dispose', listener);
    street.disposeHelmet?.(); street.mesh.skeleton.dispose();
    const resources = new Set(); street.group.traverse(mesh => { if (mesh.geometry) resources.add(mesh.geometry); if (mesh.material && !mesh.isSkinnedMesh) resources.add(mesh.material); });
    for (const resource of resources) resource.dispose(); street.group.clear();
  }
});
test('NQ01 actions filter by range and handlers, and route links and exits', async () => {
  const { c } = setup(); await c.enter('nq_hanh_lang');
  assert.equal(await c.act('hall_class'), false);
  c.setPosition({ x: 9, z: 3 }); assert.ok(c.actions().some(action => action.id === 'hall_class'));
  assert.equal(await c.act('hall_class'), true); assert.equal(c.cell, 'nq_lop_hoc');
  c.setPosition({ x: 2, z: 1.5 }); assert.equal(c.actions().some(action => action.act === 'read'), false);
  c.setPosition({ x: 1, z: 4 }); assert.equal(await c.act('class_hall'), true);
  c.setPosition({ x: 1, z: 5 }); assert.equal(await c.act('hall_exit'), true); assert.equal(c.active, false);
  await c.dispose();
});
test('NQ01 injected action receives its point and live context with localized text', async () => {
  const received = [], { h, c } = setup({ handlers: { read: (point, ctx) => received.push({ point, ctx }) } });
  h.doc.documentElement.lang = 'en'; await c.enter('nq_lop_hoc'); c.setPosition({ x: 2, z: 1.5 });
  assert.equal(c.actions().find(action => action.id === 'class_read').text, 'Read a note');
  assert.equal(await c.act(), true); assert.equal(received.length, 1); assert.equal(received[0].point.id, 'class_read');
  assert.equal(received[0].ctx.cell, 'nq_lop_hoc'); assert.equal(received[0].ctx.game, h.game);
  assert.equal(typeof received[0].ctx.setShowState, 'function'); await c.dispose();
});
test('NQ01 seat approach is required, emits one seat event and restores standing position', async () => {
  const { h, c } = setup(); await c.enter('nq_lop_hoc');
  assert.equal(await c.act('sit:seat_a'), false); c.setPosition({ x: 6, z: 5 });
  assert.equal(await c.act('sit:seat_a'), true); assert.equal(c.snapshot.seated, 'seat_a');
  assert.deepEqual(h.events, [{ type: 'seat', detail: { cell: 'nq_lop_hoc', seatId: 'seat_a' } }]);
  assert.equal(await c.act('sit:seat_a'), false); h.render();
  assert.equal(h.renders.at(-1).camera.fov, 55);
  assert.ok(Math.abs(h.renders.at(-1).camera.position.y - (0.48 + 1.15 + .38)) < 1e-8); // NQCAM3 item 4: seated eye clears own head
  assert.equal(await c.act('stand'), true); assert.equal(c.snapshot.seated, null);
  assert.deepEqual(c.snapshot.player, { x: 6, z: 5, y: 0, yaw: 0 });
  await c.dispose();
});
test('NQ01 occupied seats are absent and show state survives changing cells', async () => {
  const data = structuredClone(cells); data.nq_lop_hoc.seats[0].o.occupied = true;
  const { c, counts } = setup({}, data); c.setShowState('preshow'); await c.enter('nq_hanh_lang');
  c.setShowState('show'); await c.changeCell('nq_lop_hoc');
  assert.deepEqual(counts.states.map(x => x.state), ['preshow', 'show', 'show']);
  assert.equal(c.snapshot.showState, 'show'); assert.throws(() => c.setShowState('bogus'), TypeError);
  c.setPosition({ x: 6, z: 5 }); assert.equal(c.actions().some(action => action.act === 'sit'), false);
  await c.dispose();
});
test('NQ01 show state changes during a lazy actor load are applied before adoption', async () => {
  let resolveActor;
  const { h, c, counts } = setup({ makeActor: () => new Promise(resolve => { resolveActor = resolve; }) });
  const pending = c.enter('nq_hanh_lang');
  for (let i = 0; i < 20 && !resolveActor; i++) await Promise.resolve();
  assert.equal(typeof resolveActor, 'function'); c.setShowState('show'); resolveActor(h.options.makeActor());
  assert.equal(await pending, true); assert.equal(counts.states.at(-1).state, 'show');
  await c.dispose();
});
test('NQ01 missing or invalid rooms fail with one toast and no leaked host state', async () => {
  const h = host(), baseline = h.baseline();
  assert.equal(typeof mod.createNqInterior, 'function');
  const c = mod.createNqInterior(h.game, { ...h.options, strings, loadRoom: async () => { throw Error('missing_room'); } });
  assert.equal(await c.enter('nq_missing'), false); assert.equal(h.toasts.length, 1); assert.deepEqual(h.baseline(), baseline);
  await c.dispose();
  const bad = setup({ rooms: { nq_bad: { cellData: () => ({}), buildCell: () => { throw Error('must_not_build'); } } } });
  assert.equal(await bad.c.enter('nq_bad'), false); assert.equal(bad.h.toasts.length, 1); assert.equal(bad.counts.builds, 0);
  await bad.c.dispose();
});
test('NQ01 leaving while a room loads prevents late adoption and re-entry still works', async () => {
  const fixture = fixtureRooms(); let release;
  const { h, c } = setup({ rooms: {}, loadRoom: () => new Promise(resolve => { release = resolve; }) });
  const pending = c.enter('nq_hanh_lang'); await Promise.resolve(); await c.leave(); release(fixture.rooms.nq_hanh_lang);
  assert.equal(await pending, false); assert.equal(h.adapter, null); assert.equal(fixture.counts.builds, 0);
  const next = c.enter('nq_hanh_lang'); await Promise.resolve(); release(fixture.rooms.nq_hanh_lang);
  assert.equal(await next, true); await c.dispose();
});
test('NQ01 leaving during a held transition prevents late room creation', async () => {
  const { h, c, counts } = setup(); let release;
  h.game.interior.transition = fn => new Promise(resolve => { release = () => resolve(fn()); });
  const pending = c.enter('nq_hanh_lang');
  for (let i = 0; i < 10 && !release; i++) await Promise.resolve();
  assert.equal(typeof release, 'function'); await c.leave(); release();
  assert.equal(await pending, false); assert.equal(counts.builds, 0); assert.equal(h.body.children.length, 0); await c.dispose();
});
test('NQ01 a late build is disposed once after cancellation, and a failed change keeps the current room', async () => {
  const fixture = fixtureRooms(), module = fixture.rooms.nq_hanh_lang; let resolveBuild;
  const room = { ...module, buildCell: options => new Promise(resolve => { resolveBuild = () => resolve(module.buildCell(options)); }) };
  const { h, c } = setup({ rooms: { nq_hanh_lang: room } }), baseline = h.baseline();
  const pending = c.enter('nq_hanh_lang');
  for (let i = 0; i < 10 && !resolveBuild; i++) await Promise.resolve();
  assert.equal(typeof resolveBuild, 'function'); await c.leave(); resolveBuild();
  assert.equal(await pending, false); assert.equal(fixture.counts.builds, 1); assert.equal(fixture.counts.disposes, 1);
  assert.deepEqual(h.baseline(), baseline); assert.equal(h.actors.length, 0); await c.dispose();
  const active = setup({ loadRoom: async () => { throw Error('missing'); } });
  await active.c.enter('nq_hanh_lang'); const adapter = active.h.adapter;
  assert.equal(await active.c.changeCell('nq_missing'), false); assert.equal(active.c.cell, 'nq_hanh_lang');
  assert.equal(active.h.adapter, adapter); assert.equal(active.h.toasts.length, 1); assert.equal(active.counts.disposes, 0);
  await active.c.dispose();
});
test('NQ01 disposing an old pending entry preserves movement in a newer session', async () => {
  let resolveOld, actors = 0;
  const { h, c, counts } = setup({ makeActor: () => ++actors === 1 ? new Promise(resolve => { resolveOld = resolve; }) : h.options.makeActor() });
  const oldEntry = c.enter('nq_hanh_lang');
  for (let i = 0; i < 20 && !resolveOld; i++) await Promise.resolve();
  assert.equal(typeof resolveOld, 'function'); await c.leave();
  assert.equal(await c.enter('nq_lop_hoc'), true); c.setPosition({ x: 2, z: 4 }); h.key('d');
  resolveOld(h.options.makeActor()); assert.equal(await oldEntry, false); c.step(.05);
  assert.ok(c.snapshot.player.x > 2); await c.dispose(); assert.equal(counts.builds, counts.disposes);
});
test('NQ01 the default event adapter emits the shared seat payload', async () => {
  const { h, c } = setup({ emit: undefined }), events = [];
  const listener = event => events.push(event.detail); h.win.addEventListener('hp3d:nq', listener);
  await c.enter('nq_lop_hoc'); c.setPosition({ x: 6, z: 5 }); await c.act('sit:seat_a');
  assert.deepEqual(events, [{ cell: 'nq_lop_hoc', seatId: 'seat_a', type: 'seat' }]);
  await c.dispose(); h.win.removeEventListener('hp3d:nq', listener);
});
test('NQ01 fallback actor teardown releases shared resources once, even when a room disposer fails', async () => {
  const THREE = await import('three'), geometry = new THREE.BoxGeometry(), material = new THREE.MeshBasicMaterial(), group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material));
  let geometries = 0, materials = 0; geometry.addEventListener('dispose', () => geometries++); material.addEventListener('dispose', () => materials++);
  const fixture = fixtureRooms(), original = fixture.rooms.nq_hanh_lang.buildCell;
  fixture.rooms.nq_hanh_lang.buildCell = options => { const built = original(options); return { ...built, dispose() { built.dispose(); throw Error('injected_dispose_failure'); } }; };
  const { h, c } = setup({ rooms: fixture.rooms, makeActor: () => ({ group }) }), baseline = h.baseline();
  await c.enter('nq_hanh_lang'); await c.leave(); await c.dispose();
  assert.deepEqual(h.baseline(), baseline); assert.equal(geometries, 1); assert.equal(materials, 1);
  assert.equal(fixture.counts.builds, fixture.counts.disposes); assert.equal(h.calls.filter(x => x === 'teleport').length, 1);
});
test('NQ01 pointer cancellation stops controller movement', async () => {
  const { h, c } = setup(); await c.enter('nq_hanh_lang'); c.setPosition({ x: 2, z: 4 });
  const right = descend(h.body).find(node => node.dataset.direction === 'ArrowRight');
  right.dispatchEvent({ type: 'pointerdown', pointerId: 1, preventDefault() {} }); c.step(0.05);
  assert.ok(c.snapshot.player.x > 2); right.dispatchEvent({ type: 'pointercancel', pointerId: 1 });
  const before = c.snapshot.player; c.step(0.05); assert.deepEqual(c.snapshot.player, before); await c.dispose();
});
test('NQ01 fifty complete lifecycles leave listeners, body and timers at baseline', async () => {
  const { h, c, counts } = setup(), baseline = h.baseline();
  const original = { setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
  let serial = 0, scheduled = 0;
  for (const name of ['setInterval', 'setTimeout', 'requestAnimationFrame']) globalThis[name] = (...args) => { scheduled++; h.timers.set(++serial, args); return serial; };
  for (const name of ['clearInterval', 'clearTimeout', 'cancelAnimationFrame']) globalThis[name] = id => h.timers.delete(id);
  try {
    for (let i = 0; i < 50; i++) {
      assert.equal(await c.enter('nq_lop_hoc'), true);
      assert.equal(await c.changeCell('nq_hanh_lang'), true);
      assert.equal(await c.changeCell('nq_lop_hoc'), true); c.setPosition({ x: 6, z: 5 });
      assert.equal(await c.act('sit:seat_a'), true); assert.equal(await c.act('stand'), true); h.render(); await c.leave();
      assert.deepEqual(h.baseline(), baseline); assert.equal(h.timers.size, 0); assert.equal(counts.builds, counts.disposes);
    }
    assert.equal(scheduled, 0); assert.ok(h.actors.every(actor => actor.disposed === 1));
    if (process.env.NQ01_SOAK_OUT) fs.writeFileSync(process.env.NQ01_SOAK_OUT, JSON.stringify({ cycles: 50, builds: counts.builds, disposes: counts.disposes, actors: h.actors.length, seatEvents: h.events.length, scheduled, timers: h.timers.size, baseline, final: h.baseline() }, null, 2) + '\n');
  } finally { for (const [name, value] of Object.entries(original)) { if (value === undefined) delete globalThis[name]; else globalThis[name] = value; } await c.dispose(); }
});
