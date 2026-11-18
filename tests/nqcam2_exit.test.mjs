await import('./net/register.mjs');
// NQCAM2 18/11/2026 — rời phòng (ô nội thất) phải về ĐÚNG chỗ đã bước vào, đúng tầng, camera như trước khi vào.
// Lỗi gốc: controller luôn game.place(SITE.d1) — vào cửa L2 ở hiên tầng 2 dãy D8 (hoặc L1 ở dãy D7) rồi "Rời phòng"
// là bị đưa về cửa sân khấu D1 dưới sân, cách ~50 m, camera quay hướng khác.
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { host, fixtureRooms } = await import('./nq/fixtures/nq01/rooms.test.mjs');
const { createNqInterior } = await import('../js/nq/interior/controller.js');
const W = await import('../js/nq/world/interactions.js');
const { SITE } = await import('../js/nq/site.js');
const { anchorsFrom } = await import('../js/nq/world/entrances.js');
const site = await import('../js/nq/site.js');
const strings = JSON.parse(fs.readFileSync(new URL('../content/nq/interior.json', import.meta.url), 'utf8'));
const worldStrings = JSON.parse(fs.readFileSync(new URL('../content/nq/world.json', import.meta.url), 'utf8'));
const DEG = Math.PI / 180;

// Host như main.js: place = placePlayer (đặt ở MẶT ĐẤT, camera vòng ra sau lưng), cam + surfaceY trong gameCtx.
function game() {
  const h = host(), placed = [];
  delete h.game.teleport;
  h.game.pState.pos = { x: 0, y: 2, z: 0 }; h.game.pState.mounted = null;
  h.game.cam = { yaw: 0, snap: false };
  h.game.surfaceY = (x, z, ref) => ref > 5 ? 6.13 : 2.08;
  h.game.place = (x, z, yaw) => { placed.push([x, z, yaw]); Object.assign(h.game.pState.pos, { x, y: 2, z }); h.game.pState.yaw = yaw; h.game.cam.yaw = yaw + Math.PI; h.game.cam.snap = true; };
  const c = createNqInterior(h.game, { ...h.options, rooms: fixtureRooms().rooms, strings });
  return { h, c, placed };
}

test('NQCAM2 leaving a room returns the player to the door they entered: same spot, same floor, camera where it was', async () => {
  const { h, c, placed } = game(), L2 = SITE.doors.L2;
  const from = { x: L2.x + .9, y: 6.13, z: L2.z + .4 };
  Object.assign(h.game.pState.pos, from); h.game.cam.yaw = 1.234;
  assert.equal(await c.enter('nq_hanh_lang', { exit: { ...from, yaw: L2.yaw } }), true);
  h.game.cam.yaw = 1.234;                                   // the room has its own camera: the world one is untouched
  await c.leave();
  assert.deepEqual(placed, [[from.x, from.z, L2.yaw * DEG]], 'placed at the entry spot, facing out of the door');
  assert.equal(h.game.pState.pos.y, 6.13, 'back on the upper deck, not at grade under it');
  assert.equal(h.game.cam.yaw, 1.234, 'camera yaw as it was when walking in');
  assert.equal(h.game.cam.snap, true);
  // A second visit from the ground-floor door uses its own pose, not the previous one.
  const g = { x: SITE.doors.L1.x, y: 2.08, z: SITE.doors.L1.z + 1 };
  h.game.cam.yaw = -2; assert.equal(await c.enter('nq_hanh_lang', { exit: { ...g, yaw: SITE.doors.L1.yaw } }), true); await c.leave();
  assert.deepEqual(placed[1], [g.x, g.z, SITE.doors.L1.yaw * DEG]); assert.equal(h.game.pState.pos.y, 2.08); assert.equal(h.game.cam.yaw, -2);
  await c.dispose();
});

test('NQCAM2 entries without a door pose (QA, old callers) still leave at the stage door, camera behind the player', async () => {
  const { h, c, placed } = game();
  for (const opts of [undefined, {}, { exit: null }, { exit: { x: NaN, z: 3 } }]) {
    h.game.cam.yaw = .5; assert.equal(await c.enter('nq_hanh_lang', opts), true); await c.leave();
    assert.deepEqual(placed.at(-1), [SITE.d1.x, SITE.d1.z, SITE.d1.yaw * DEG]);
    assert.equal(h.game.cam.yaw, SITE.d1.yaw * DEG + Math.PI, 'place() keeps its camera-behind rule');
    assert.equal(h.game.pState.pos.y, 2);
  }
  await c.dispose();
});

test('NQCAM2 door prompts and walk-in entries hand the controller their outdoor pose', () => {
  const anchors = anchorsFrom(site), calls = [];
  const controller = { enter(id, opts) { calls.push([id, opts]); return Promise.resolve(true); } };
  const w = W.createNqInteractions({ enabled: true, anchors, strings: worldStrings, controller });
  const L2 = anchors.namesakeClassrooms, r = L2.yaw * DEG, inward = { x: -Math.sin(r), z: -Math.cos(r) };
  // walk in along the upper veranda, facing the door
  const pState = { yaw: Math.atan2(inward.x, inward.z) };
  let last;
  for (const d of [5, 4, 3, 2, 1.5, 1, .6]) { last = { x: L2.x - inward.x * d, y: L2.y, z: L2.z - inward.z * d }; w.step(.1, last, pState); if (calls.length) break; }
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][1], { exit: { x: last.x, z: last.z, y: L2.y, yaw: L2.yaw } });
  assert.ok(Math.hypot(last.x - L2.x, last.z - L2.z) <= W.DOOR_WALK_RADIUS);
  // E prompt: the pose is read when the prompt runs (live player position), per door
  for (const [kind, anchor, y] of [['nq:l1', anchors.classroom, 2.08], ['nq:d1', anchors.d1, 2.8], ['nq:l2', L2, L2.y]]) {
    const pos = { x: anchor.x + 1, y, z: anchor.z + .5 }, ctx = { pState: { pos } };
    const item = w.provider(pos, ctx).find(i => i.kind === kind); assert.ok(item, kind);
    pos.x += .25; item.run();
    // NQQA1: the classroom door also names the room it serves, so the corridor spawns the player at that room's door.
    assert.deepEqual(calls.at(-1)[1], { exit: { x: pos.x, z: pos.z, y, yaw: anchor.yaw }, ...(kind === 'nq:l1' ? { via: 'nq_lop_hoc' } : {}) }, kind);
  }
  assert.equal(W.doorExit({ anchor: {} }, { x: 1, z: 2 }).yaw, undefined);
  assert.equal(W.doorExit({ anchor: { yaw: 3 } }, null), undefined);
  w.dispose();
});
