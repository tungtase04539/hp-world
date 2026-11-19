await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {createFishMeshes} = await import('../../js/hobby/fish_mesh.js');
const {FISHING_SPOTS} = await import('../../js/shared/fish_spots.js');
const {createKiteSession} = await import('../../js/hobby/kite_session.js');

test('GESTURE1 fishing suppresses the broken full-body morph, including LOD swaps during a cast', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  let lod = 'full', grip = null;
  const game = {scene, tier: 3, camera: new THREE.PerspectiveCamera(), cam: {reduceMotion: true}, world: {},
    player: {group, n1Status: () => ({lod}), setHold: s => {grip = s?.grip;}, palmWorld: (_s, v) => v.set(0, 1.2, 0)}};
  const m = createFishMeshes(game);
  try {
    m.start(FISHING_SPOTS[0]); assert.equal(grip, 0);
    const state = {active: true, phase: 'floating', elapsed: 1, progress: 0, tension: 0};
    for (const next of ['lite', 'full', 'lite']) {lod = next; m.update(state, .016, 1, false); assert.equal(grip, next === 'full' ? 0 : 1);}
  } finally {m.destroy();}
});
test('GESTURE1 kite suppresses the broken full-body morph and retains lite finger curl', () => {
  let lod = 'full', grip = null;
  const game = {pState: {pos: {x: 0, y: 0, z: 0}, yaw: 0}, input: {forward: 0, right: 0}, cam: {yaw: 0, pitch: .3, dist: 5},
    weather: {current: {wind: .4, precipitation: 0}}, dayNight: {hours: 12}, player: {n1Status: () => ({lod}), setHold: s => {grip = s?.grip;}, animate() {}},
    releaseKeys() {}, net: {online: false}, life2: {}};
  const io = {hand: v => {v.x = 0; v.y = 1.3; v.z = 0;}, ground: () => 0, obstacle: () => -Infinity,
    show() {}, hide() {}, showHud() {}, removeHud() {}, addPose() {}, releasePose() {}, draw() {}, updateHud() {}, message() {}, adjustWind: w => {w.ms = 5;}};
  const s = createKiteSession(game, io);
  try {
    assert.equal(s.start({id: 'test', x: 0, z: 0, r: 30, kind: 'park'}, 'life2_kite_phuong'), true); assert.equal(grip, 0);
    for (const next of ['lite', 'full', 'lite']) {lod = next; s.update(.016, 1); assert.equal(grip, next === 'full' ? 0 : .9);}
  } finally {s.destroy();}
});
