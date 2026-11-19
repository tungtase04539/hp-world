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
