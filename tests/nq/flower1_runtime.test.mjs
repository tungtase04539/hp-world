await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {createCampusGestures} = await import('../../js/nq/shared/gesture_runtime.js');
const Q = await import('../../js/nq/world/bouquet.js');
const canvas = () => document.createElement('canvas');

// FLOWER1: the game runtime (not needed by the film modules) chooses the design for each gift.
test('FLOWER1 consecutive gifts by one player use different bouquets', () => {
  const scene = new THREE.Scene(), player = makeHumanoid({hat: null}); scene.add(player.group);
  const game = {scene, player, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
  let now = 0;
  const layer = createCampusGestures({THREE, game, tier: 1, now: () => now, inCampus: () => true, getPhase: () => 'show', makeHumanoid, canvas});
  const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; receiver.group.rotation.y = Math.PI; scene.add(receiver.group);
  const designs = [], start = layer.state().gifts;
  for (let gift = 0; gift < 4; gift++) {
    assert.equal(layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})}), true);
    designs.push(layer.state().flowers.design);
    now += 900; layer.tick(); assert.equal(layer.state().gifts, start + gift + 1, 'counted at the hand-over');
    now += 2000; layer.tick(); assert.equal(layer.busy(), false);
  }
  for (let i = 1; i < designs.length; i++) assert.notEqual(designs[i], designs[i - 1]);
  assert.equal(new Set(designs).size, 4); for (const key of designs) assert.ok(Q.BOUQUET_DESIGNS.some(d => d.key === key));
  // A refused gift does not use up a design.
  layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: false})});
  const refused = layer.state().flowers.design; now += 900; layer.tick(); assert.equal(layer.state().gifts, start + 4);
  now += 3000; layer.tick();
  layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})});
  assert.equal(layer.state().flowers.design, refused); layer.dispose();
});

test('FLOWER1 a new visit on the next day starts on the next bouquet, without any new storage key', async () => {
  const {readFileSync} = await import('node:fs');
  const source = readFileSync(new URL('../../js/nq/shared/gesture_runtime.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/, 'the storage contract (five hp3d.nq keys) is unchanged');
  const first = at => {
    const scene = new THREE.Scene(), player = makeHumanoid({hat: null}); scene.add(player.group);
    const game = {scene, player, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
    const layer = createCampusGestures({THREE, game, tier: 1, now: () => at, inCampus: () => true, getPhase: () => 'show', makeHumanoid, canvas});
    const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; receiver.group.rotation.y = Math.PI; scene.add(receiver.group);
    layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})});
    const design = layer.state().flowers.design; layer.dispose(); return design;
  };
  const day = Date.UTC(2026, 10, 20, 3), keys = Q.BOUQUET_DESIGNS.map(d => d.key);
  assert.equal(first(day), first(day + 3600000), 'same day, same first bouquet');
  const week = [0, 1, 2, 3, 4, 5].map(d => first(day + d * 86400000));
  assert.equal(new Set(week).size, 6, 'six days, six bouquets');
  for (let d = 1; d < 6; d++) assert.equal(keys.indexOf(week[d]), (keys.indexOf(week[d - 1]) + 1) % 6);
  // 17:00 UTC on the 19th is already the 20th in Viet Nam.
  assert.equal(first(Date.UTC(2026, 10, 19, 17, 30)), first(day));
});

test('FLOWER1R a receiver with its own clip (the ao dai teacher) is handed the designed bouquet', () => {
  const scene = new THREE.Scene(), player = makeHumanoid({hat: null}); scene.add(player.group);
  const game = {scene, player, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
  let now = Date.UTC(2026, 10, 20, 3), calls = 0, released = 0;
  const layer = createCampusGestures({THREE, game, tier: 2, now: () => now, inCampus: () => true, getPhase: () => 'show', makeHumanoid, canvas});
  const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; receiver.group.rotation.y = Math.PI; scene.add(receiver.group);
  const own = {update: (_time, target) => { calls++; return {centre: target.slice(), palms: {L: target, R: target}, weight: 1}; }, dispose: () => { released++; }};
  const give = receiverGesture => layer.give({receiver, scene, receiverGesture, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})});
  assert.equal(give(() => own), true);
  const first = layer.state().flowers.design, mesh = scene.getObjectByName('nq_gesture_bouquet');
  assert.equal(first, Q.BOUQUET_DESIGNS[Q.pickBouquetDesign('local', Math.floor((now + 7 * 3600000) / 86400000))].key);
  assert.equal(mesh.geometry.attributes.position.count / 3, Q.buildBouquetGeometry(first, 2).triangles, 'the designed full mesh, not the old 123-triangle one');
  assert.equal(mesh.material.forceSinglePass, true);
  now += 900; layer.tick(); assert.equal(layer.state().flowers.owner, 'receiver'); assert.ok(calls >= 2);
  assert.deepEqual(layer.state().flowers.bouquet, layer.state().flowers.target, 'the bouquet follows the custom receiver');
  now += 2000; layer.tick(); assert.equal(released, 1); assert.equal(scene.getObjectByName('nq_gesture_bouquet'), undefined);
  // A receiver factory that throws falls back to the standard pose and still gets the next design.
  assert.equal(give(() => { throw new Error('model not ready'); }), true);
  assert.notEqual(layer.state().flowers.design, first); layer.dispose();
});
